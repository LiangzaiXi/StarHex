import type { ArenaState, CompiledModule, CompiledSpell, CompiledWire, ElementType, FormType, GlyphId, HexEdge, HexPoint, PayloadSpec, SlotKey, SparkVisual, SpellCastEvent, SpellData, SpellPouch } from './types'
import { buildOrientedTemplates, canonicalEdge, edgeKey, GLYPH_LIST, GLYPH_MAP, hexDir, hexKey, hexToCartesian, resolveFusion, stepHex } from './glyphs'
export { hexDir, hexKey }
const MAX_SPARKS_PER_THREAD = 8
const CHORDED_TEMPLATES = GLYPH_LIST.filter((g) => !g.isHollowForm)
    .sort((a, b) => b.previewEdges.length - a.previewEdges.length)
    .map((def) => ({ def, templates: buildOrientedTemplates(def.previewEdges, def.diodeIn, def.diodeOut) }))
export function createEmptyPouch(): SpellPouch {
    return {
        elements: [],
        split: 1,
        pierce: 0,
        homing: false,
        amp: 1
    }
}
function clonePouch(p: SpellPouch): SpellPouch {
    return {
        elements: [...p.elements],
        split: p.split,
        pierce: p.pierce,
        homing: p.homing,
        amp: p.amp
    }
}
function computeCentroid(pts: HexPoint[]): { x: number; y: number } {
    let sx = 0
    let sy = 0
    for (const [q, r] of pts) {
        const c = hexToCartesian(q, r)
        sx += c.x
        sy += c.y
    }
    const n = Math.max(1, pts.length)
    return { x: sx / n, y: sy / n }
}
function angleDiff(a: number, b: number): number {
    let d = a - b
    while (d > Math.PI) d -= Math.PI * 2
    while (d < -Math.PI) d += Math.PI * 2
    return d
}
function buildAdj(edges: HexEdge[]): Map<string, string[]> {
    const adj = new Map<string, string[]>()
    for (const [a, b] of edges) {
        const ak = hexKey(a[0], a[1])
        const bk = hexKey(b[0], b[1])
        if (!adj.has(ak)) adj.set(ak, [])
        if (!adj.has(bk)) adj.set(bk, [])
        if (!adj.get(ak)!.includes(bk)) adj.get(ak)!.push(bk)
        if (!adj.get(bk)!.includes(ak)) adj.get(bk)!.push(ak)
    }
    return adj
}
function extractOuterCycle(edges: HexEdge[], vertexCoords: Map<string, HexPoint>): HexPoint[] {
    const adj = buildAdj(edges)
    const verts = Array.from(adj.keys())
    if (verts.length < 3) return []
    let start = verts[0]
    let startPt = vertexCoords.get(start)!
    for (const vk of verts) {
        const p = vertexCoords.get(vk)!
        if (p[0] < startPt[0] || (p[0] === startPt[0] && p[1] < startPt[1])) {
            start = vk
            startPt = p
        }
    }
    const cycle: HexPoint[] = [startPt]
    let cur = start
    let prevAngle = Math.PI
    const limit = verts.length + 4
    for (let step = 0; step < limit; step++) {
        const curPt = vertexCoords.get(cur)!
        const curC = hexToCartesian(curPt[0], curPt[1])
        const nbrs = adj.get(cur) ?? []
        let best = ''
        let bestTurn = Infinity
        for (const nk of nbrs) {
            const nPt = vertexCoords.get(nk)!
            const nC = hexToCartesian(nPt[0], nPt[1])
            const ang = Math.atan2(nC.y - curC.y, nC.x - curC.x)
            let turn = ang - (prevAngle + Math.PI)
            while (turn <= 0) turn += Math.PI * 2
            while (turn > Math.PI * 2) turn -= Math.PI * 2
            if (turn < bestTurn) {
                bestTurn = turn
                best = nk
            }
        }
        if (!best) break
        const nextPt = vertexCoords.get(best)!
        const nextC = hexToCartesian(nextPt[0], nextPt[1])
        prevAngle = Math.atan2(nextC.y - curC.y, nextC.x - curC.x)
        cycle.push(nextPt)
        cur = best
        if (cur === start) break
    }
    return cycle
}
interface ModuleExit {
    kind: 'wire' | 'touch'
    fromKey: string
    toKey: string
    touchModId?: string
    dirAngle: number
}
function collectModuleExits(
    spell: CompiledSpell,
    mod: CompiledModule,
    entryKey: string,
    prevKey: string | null,
    blockedModIds: Set<string>
): { all: ModuleExit[]; main: ModuleExit[]; payload: ModuleExit[] } {
    const vc = spell.vertexCoords
    if (mod.isDiode) {
        if (entryKey !== mod.diodeInKey || !mod.diodeOutKey) {
            return { all: [], main: [], payload: [] }
        }
        const outKey = mod.diodeOutKey
        const outPt = vc.get(outKey)!
        const outC = hexToCartesian(outPt[0], outPt[1])
        const diodeExits: ModuleExit[] = []
        for (const nbr of spell.wireAdj.get(outKey) ?? []) {
            if (outKey === entryKey && nbr === prevKey) continue
            if (mod.vertexKeys.has(nbr)) continue
            const nbrMods = spell.modulesByVertex.get(nbr) ?? []
            if (nbrMods.some((m) => blockedModIds.has(m.id))) continue
            const nPt = vc.get(nbr)!
            const nC = hexToCartesian(nPt[0], nPt[1])
            diodeExits.push({
                kind: 'wire',
                fromKey: outKey,
                toKey: nbr,
                dirAngle: Math.atan2(nC.y - outC.y, nC.x - outC.x)
            })
        }
        for (const other of spell.modulesByVertex.get(outKey) ?? []) {
            if (other.id === mod.id || blockedModIds.has(other.id)) continue
            if (other.isDiode && outKey !== other.diodeInKey) continue
            diodeExits.push({
                kind: 'touch',
                fromKey: outKey,
                toKey: outKey,
                touchModId: other.id,
                dirAngle: Math.atan2(other.centroid.y - outC.y, other.centroid.x - outC.x)
            })
        }
        return { all: diodeExits, main: diodeExits, payload: [] }
    }
    const entryPt = vc.get(entryKey)!
    const entryC = hexToCartesian(entryPt[0], entryPt[1])
    let inAngle = Math.atan2(mod.centroid.y - entryC.y, mod.centroid.x - entryC.x)
    if (prevKey && vc.has(prevKey)) {
        const prevPt = vc.get(prevKey)!
        const prevC = hexToCartesian(prevPt[0], prevPt[1])
        inAngle = Math.atan2(entryC.y - prevC.y, entryC.x - prevC.x)
    }
    const farExits: ModuleExit[] = []
    const entryExits: ModuleExit[] = []
    const pushExit = (src: string, ex: ModuleExit): void => {
        if (src === entryKey) entryExits.push(ex)
        else farExits.push(ex)
    }
    for (const vk of mod.vertexKeys) {
        const vPt = vc.get(vk)!
        const vC = hexToCartesian(vPt[0], vPt[1])
        for (const nbr of spell.wireAdj.get(vk) ?? []) {
            if (vk === entryKey && nbr === prevKey) continue
            if (mod.vertexKeys.has(nbr)) continue
            const nbrMods = spell.modulesByVertex.get(nbr) ?? []
            if (nbrMods.some((m) => blockedModIds.has(m.id))) continue
            const nPt = vc.get(nbr)!
            const nC = hexToCartesian(nPt[0], nPt[1])
            pushExit(vk, {
                kind: 'wire',
                fromKey: vk,
                toKey: nbr,
                dirAngle: Math.atan2(nC.y - vC.y, nC.x - vC.x)
            })
        }
        for (const other of spell.modulesByVertex.get(vk) ?? []) {
            if (other.id === mod.id || blockedModIds.has(other.id)) continue
            if (other.isDiode && vk !== other.diodeInKey) continue
            pushExit(vk, {
                kind: 'touch',
                fromKey: vk,
                toKey: vk,
                touchModId: other.id,
                dirAngle: Math.atan2(other.centroid.y - vC.y, other.centroid.x - vC.x)
            })
        }
    }
    const chosen = farExits.length > 0 ? farExits : entryExits
    const rankByAngle = (list: ModuleExit[]): ModuleExit[] => {
        return [...list].sort((a, b) => {
            const aPt = vc.get(a.fromKey)!
            const bPt = vc.get(b.fromKey)!
            const aC = hexToCartesian(aPt[0], aPt[1])
            const bC = hexToCartesian(bPt[0], bPt[1])
            const aPosAng = a.fromKey === entryKey ? a.dirAngle : Math.atan2(aC.y - entryC.y, aC.x - entryC.x)
            const bPosAng = b.fromKey === entryKey ? b.dirAngle : Math.atan2(bC.y - entryC.y, bC.x - entryC.x)
            const da = Math.abs(angleDiff(aPosAng, inAngle)) * 0.7 + Math.abs(angleDiff(a.dirAngle, inAngle)) * 0.3
            const db = Math.abs(angleDiff(bPosAng, inAngle)) * 0.7 + Math.abs(angleDiff(b.dirAngle, inAngle)) * 0.3
            return da - db
        })
    }
    const ordered = rankByAngle(chosen)
    if (mod.triggerKind) {
        if (ordered.length <= 1) {
            return { all: ordered, main: [], payload: ordered }
        }
        return { all: ordered, main: [ordered[0]], payload: ordered.slice(1) }
    }
    return { all: ordered, main: ordered, payload: [] }
}
function bfsDistances(adj: Map<string, string[]>, start: string): Map<string, number> {
    const dist = new Map<string, number>()
    dist.set(start, 0)
    const q: string[] = [start]
    while (q.length > 0) {
        const u = q.shift()!
        const du = dist.get(u)!
        for (const v of adj.get(u) ?? []) {
            if (!dist.has(v)) {
                dist.set(v, du + 1)
                q.push(v)
            }
        }
    }
    return dist
}
function findFarthestVertex(mod: CompiledModule, entryKey: string, vertexCoords: Map<string, HexPoint>): string {
    const dMap = bfsDistances(mod.adj, entryKey)
    const ePt = vertexCoords.get(entryKey)!
    const eC = hexToCartesian(ePt[0], ePt[1])
    let best = entryKey
    let bestScore = -1
    for (const vk of mod.vertexKeys) {
        if (vk === entryKey) continue
        const gd = dMap.get(vk) ?? 0
        const p = vertexCoords.get(vk)!
        const c = hexToCartesian(p[0], p[1])
        const cd = Math.hypot(c.x - eC.x, c.y - eC.y)
        const sc = gd * 10 + cd
        if (sc > bestScore) {
            bestScore = sc
            best = vk
        }
    }
    return best
}
function findBipolarOrder(verts: string[], adj: Map<string, string[]>, s: string, t: string): string[] | null {
    if (s === t) return null
    const mid = verts.filter((v) => v !== s && v !== t)
    const dS = bfsDistances(adj, s)
    const dT = bfsDistances(adj, t)
    const sortedMid = [...mid].sort((a, b) => {
        const sa = (dS.get(a) ?? 99) - (dT.get(a) ?? 99)
        const sb = (dS.get(b) ?? 99) - (dT.get(b) ?? 99)
        if (sa !== sb) return sa - sb
        const da = dS.get(a) ?? 99
        const db = dS.get(b) ?? 99
        if (da !== db) return da - db
        return a < b ? -1 : 1
    })
    const check = (ord: string[]): boolean => {
        const rk = new Map<string, number>()
        for (let i = 0; i < ord.length; i++) rk.set(ord[i], i)
        for (let i = 1; i < ord.length - 1; i++) {
            const v = ord[i]
            const rv = rk.get(v)!
            let hasLow = false
            let hasHigh = false
            for (const u of adj.get(v) ?? []) {
                const ru = rk.get(u)
                if (ru === undefined) continue
                if (ru < rv) hasLow = true
                if (ru > rv) hasHigh = true
            }
            if (!hasLow || !hasHigh) return false
        }
        return true
    }
    const initial = [s, ...sortedMid, t]
    if (check(initial)) return initial
    const placed = new Set<string>([s])
    const result: string[] = [s]
    let calls = 0
    const dfs = (): boolean => {
        if (++calls > 600) return false
        if (result.length === verts.length - 1) {
            result.push(t)
            if (check(result)) return true
            result.pop()
            return false
        }
        for (const v of sortedMid) {
            if (placed.has(v)) continue
            const nbrs = adj.get(v) ?? []
            let hasLow = false
            let hasHigh = false
            for (const u of nbrs) {
                if (placed.has(u)) hasLow = true
                else hasHigh = true
            }
            if (!hasLow || !hasHigh) continue
            placed.add(v)
            result.push(v)
            if (dfs()) return true
            result.pop()
            placed.delete(v)
        }
        return false
    }
    if (dfs()) return result
    return initial
}
interface FloodEdge {
    from: HexPoint
    to: HexPoint
    startTime: number
    endTime: number
}
function buildFloodSchedule(
    mod: CompiledModule,
    entryKey: string,
    exitKey: string,
    vertexCoords: Map<string, HexPoint>
): { edges: FloodEdge[]; duration: number } {
    if (entryKey === exitKey) {
        if (mod.isHollow && mod.cycle.length >= 4) {
            const verts = mod.cycle.slice(0, mod.cycle.length - 1)
            let idx = 0
            for (let i = 0; i < verts.length; i++) {
                if (hexKey(verts[i][0], verts[i][1]) === entryKey) {
                    idx = i
                    break
                }
            }
            const edges: FloodEdge[] = []
            for (let i = 0; i < verts.length; i++) {
                edges.push({
                    from: verts[(idx + i) % verts.length],
                    to: verts[(idx + i + 1) % verts.length],
                    startTime: i,
                    endTime: i + 1
                })
            }
            return { edges, duration: verts.length }
        }
        const sNbrs = mod.adj.get(entryKey) ?? []
        for (const uIn of sNbrs) {
            const vAdj = new Map<string, string[]>()
            const vList: string[] = ['__SOUT__', '__SIN__']
            for (const vk of mod.vertexKeys) {
                if (vk !== entryKey) vList.push(vk)
            }
            const addV = (a: string, b: string): void => {
                if (!vAdj.has(a)) vAdj.set(a, [])
                if (!vAdj.has(b)) vAdj.set(b, [])
                if (!vAdj.get(a)!.includes(b)) vAdj.get(a)!.push(b)
                if (!vAdj.get(b)!.includes(a)) vAdj.get(b)!.push(a)
            }
            const vEdges: Array<[string, string]> = []
            for (const [pa, pb] of mod.edges) {
                const ak = hexKey(pa[0], pa[1])
                const bk = hexKey(pb[0], pb[1])
                let ma = ak
                let mb = bk
                if (ak === entryKey) ma = bk === uIn ? '__SIN__' : '__SOUT__'
                if (bk === entryKey) mb = ak === uIn ? '__SIN__' : '__SOUT__'
                addV(ma, mb)
                vEdges.push([ma, mb])
            }
            const ord = findBipolarOrder(vList, vAdj, '__SOUT__', '__SIN__')
            if (!ord) continue
            const rk = new Map<string, number>()
            for (let i = 0; i < ord.length; i++) rk.set(ord[i], i)
            const outMap = new Map<string, string[]>()
            for (const [a, b] of vEdges) {
                const from = rk.get(a)! < rk.get(b)! ? a : b
                const to = rk.get(a)! < rk.get(b)! ? b : a
                if (!outMap.has(from)) outMap.set(from, [])
                outMap.get(from)!.push(to)
            }
            const arr = new Map<string, number>()
            arr.set('__SOUT__', 0)
            const scheduled: FloodEdge[] = []
            let maxT = 0
            const ptOf = (k: string): HexPoint => vertexCoords.get(k === '__SOUT__' || k === '__SIN__' ? entryKey : k)!
            for (const u of ord) {
                const tu = arr.get(u)
                if (tu === undefined) continue
                for (const v of outMap.get(u) ?? []) {
                    scheduled.push({ from: ptOf(u), to: ptOf(v), startTime: tu, endTime: tu + 1 })
                    if (tu + 1 > maxT) maxT = tu + 1
                    const prev = arr.get(v)
                    if (prev === undefined || tu + 1 < prev) arr.set(v, tu + 1)
                }
            }
            if (scheduled.length === mod.edges.length && maxT > 0) {
                return { edges: scheduled, duration: maxT }
            }
        }
        const far = findFarthestVertex(mod, entryKey, vertexCoords)
        if (far !== entryKey) {
            return buildFloodSchedule(mod, entryKey, far, vertexCoords)
        }
        return { edges: [], duration: 0.5 }
    }
    const verts = Array.from(mod.vertexKeys)
    const ord = findBipolarOrder(verts, mod.adj, entryKey, exitKey) ?? [entryKey, ...verts.filter((v) => v !== entryKey && v !== exitKey), exitKey]
    const rk = new Map<string, number>()
    for (let i = 0; i < ord.length; i++) rk.set(ord[i], i)
    const outMap = new Map<string, string[]>()
    for (const [pa, pb] of mod.edges) {
        const ak = hexKey(pa[0], pa[1])
        const bk = hexKey(pb[0], pb[1])
        const from = (rk.get(ak) ?? 0) < (rk.get(bk) ?? 0) ? ak : bk
        const to = (rk.get(ak) ?? 0) < (rk.get(bk) ?? 0) ? bk : ak
        if (!outMap.has(from)) outMap.set(from, [])
        outMap.get(from)!.push(to)
    }
    const arr = new Map<string, number>()
    arr.set(entryKey, 0)
    const scheduled: FloodEdge[] = []
    let maxT = 0
    for (const u of ord) {
        const tu = arr.get(u) ?? 0
        for (const v of outMap.get(u) ?? []) {
            scheduled.push({
                from: vertexCoords.get(u)!,
                to: vertexCoords.get(v)!,
                startTime: tu,
                endTime: tu + 1
            })
            if (tu + 1 > maxT) maxT = tu + 1
            const prev = arr.get(v)
            if (prev === undefined || tu + 1 < prev) arr.set(v, tu + 1)
        }
    }
    return { edges: scheduled, duration: Math.max(1, maxT) }
}
export function compileSpell(spell: SpellData): CompiledSpell {
    const edgeMap = new Map<string, HexEdge>()
    const vertexCoords = new Map<string, HexPoint>()
    for (const raw of spell.edges) {
        if (hexDir(raw[0], raw[1]) === -1) continue
        const e = canonicalEdge(raw[0], raw[1])
        const k = edgeKey(e[0], e[1])
        edgeMap.set(k, e)
        vertexCoords.set(hexKey(e[0][0], e[0][1]), e[0])
        vertexCoords.set(hexKey(e[1][0], e[1][1]), e[1])
    }
    const edgeSet = new Set(edgeMap.keys())
    const usedModuleEdges = new Set<string>()
    const modules: CompiledModule[] = []
    const moduleMap = new Map<string, CompiledModule>()
    const modulesByVertex = new Map<string, CompiledModule[]>()
    const allVerts = Array.from(vertexCoords.values()).sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]))
    const registerModule = (
        glyph: GlyphId,
        size: number,
        edges: HexEdge[],
        cycle: HexPoint[],
        diodeInKey: string | null = null,
        diodeOutKey: string | null = null
    ): boolean => {
        const eKeys = new Set<string>()
        const vKeys = new Set<string>()
        const uniqueVerts: HexPoint[] = []
        for (const [a, b] of edges) {
            const ek = edgeKey(a, b)
            if (!edgeSet.has(ek) || usedModuleEdges.has(ek)) return false
            eKeys.add(ek)
            for (const p of [a, b]) {
                const pk = hexKey(p[0], p[1])
                if (!vKeys.has(pk)) {
                    vKeys.add(pk)
                    uniqueVerts.push(p)
                }
            }
        }
        for (let i = 0; i < uniqueVerts.length; i++) {
            for (let j = i + 1; j < uniqueVerts.length; j++) {
                if (hexDir(uniqueVerts[i], uniqueVerts[j]) !== -1) {
                    const ek = edgeKey(uniqueVerts[i], uniqueVerts[j])
                    if (edgeSet.has(ek) && !usedModuleEdges.has(ek) && !eKeys.has(ek)) {
                        return false
                    }
                }
            }
        }
        for (const ek of eKeys) usedModuleEdges.add(ek)
        const def = GLYPH_MAP[glyph]
        const mod: CompiledModule = {
            id: `m${modules.length}`,
            glyph,
            category: def.category,
            form: def.form ?? null,
            triggerKind: def.triggerKind ?? null,
            isGate: Boolean(def.isGate),
            isDiode: Boolean(def.isDiode),
            diodeInKey,
            diodeOutKey,
            isHollow: def.isHollowForm,
            size,
            cycle: cycle.length >= 4 ? cycle : extractOuterCycle(edges, vertexCoords),
            edges,
            edgeKeys: eKeys,
            vertexKeys: vKeys,
            adj: buildAdj(edges),
            centroid: computeCentroid(uniqueVerts),
            reachable: false
        }
        modules.push(mod)
        moduleMap.set(mod.id, mod)
        for (const vk of vKeys) {
            if (!modulesByVertex.has(vk)) modulesByVertex.set(vk, [])
            modulesByVertex.get(vk)!.push(mod)
        }
        return true
    }
    for (const { def, templates } of CHORDED_TEMPLATES) {
        for (const anchor of allVerts) {
            for (const tpl of templates) {
                const mappedEdges: HexEdge[] = []
                let ok = true
                for (const [a, b] of tpl.edges) {
                    const pa: HexPoint = [anchor[0] + a[0], anchor[1] + a[1]]
                    const pb: HexPoint = [anchor[0] + b[0], anchor[1] + b[1]]
                    const ek = edgeKey(pa, pb)
                    if (!edgeSet.has(ek) || usedModuleEdges.has(ek)) {
                        ok = false
                        break
                    }
                    mappedEdges.push(canonicalEdge(pa, pb))
                }
                if (ok) {
                    const inKey = tpl.inPt ? hexKey(anchor[0] + tpl.inPt[0], anchor[1] + tpl.inPt[1]) : null
                    const outKey = tpl.outPt ? hexKey(anchor[0] + tpl.outPt[0], anchor[1] + tpl.outPt[1]) : null
                    registerModule(def.id, 1, mappedEdges, [], inKey, outKey)
                }
            }
        }
    }
    const traceHollow = (start: HexPoint, legs: Array<[number, number]>): { edges: HexEdge[]; cycle: HexPoint[] } | null => {
        const cycle: HexPoint[] = [start]
        const visited = new Set<string>([hexKey(start[0], start[1])])
        const edges: HexEdge[] = []
        const localEdges = new Set<string>()
        let cur = start
        for (let li = 0; li < legs.length; li++) {
            const [dir, len] = legs[li]
            for (let s = 0; s < len; s++) {
                const nxt = stepHex(cur, dir)
                const ek = edgeKey(cur, nxt)
                if (!edgeSet.has(ek) || usedModuleEdges.has(ek) || localEdges.has(ek)) return null
                localEdges.add(ek)
                edges.push(canonicalEdge(cur, nxt))
                const isFinal = li === legs.length - 1 && s === len - 1
                const nk = hexKey(nxt[0], nxt[1])
                if (isFinal) {
                    if (nxt[0] !== start[0] || nxt[1] !== start[1]) return null
                } else {
                    if (visited.has(nk)) return null
                    visited.add(nk)
                }
                cycle.push(nxt)
                cur = nxt
            }
        }
        return { edges, cycle }
    }
    for (const sz of [3, 2, 1]) {
        for (const v of allVerts) {
            for (let d = 0; d < 6; d++) {
                const legs: Array<[number, number]> = []
                for (let k = 0; k < 6; k++) legs.push([(d + k) % 6, sz])
                const res = traceHollow(v, legs)
                if (res) registerModule('FORM_NOVA', sz, res.edges, res.cycle)
            }
        }
    }
    for (const v of allVerts) {
        for (let d = 0; d < 6; d++) {
            for (const flip of [1, -1]) {
                const legs: Array<[number, number]> = [
                    [d, 1],
                    [(d + flip + 6) % 6, 1],
                    [(d + flip * 2 + 6) % 6, 1],
                    [(d + flip * 4 + 6) % 6, 1],
                    [(d + flip * 3 + 6) % 6, 1],
                    [(d + flip * 5 + 6) % 6, 1]
                ]
                const res = traceHollow(v, legs)
                if (res) registerModule('FORM_DASH', 1, res.edges, res.cycle)
            }
        }
    }
    for (const w of [3, 2]) {
        for (const v of allVerts) {
            for (let d = 0; d < 6; d++) {
                for (const flip of [1, -1]) {
                    const legs: Array<[number, number]> = [
                        [d, w],
                        [(d + flip + 6) % 6, 1],
                        [(d + 3) % 6, w],
                        [(d + flip + 9) % 6, 1]
                    ]
                    const res = traceHollow(v, legs)
                    if (res) registerModule('FORM_BEAM', w - 1, res.edges, res.cycle)
                }
            }
        }
    }
    for (const sz of [2, 1]) {
        for (const v of allVerts) {
            for (let d = 0; d < 6; d++) {
                for (const flip of [1, -1]) {
                    const legs: Array<[number, number]> = [
                        [d, 2 * sz],
                        [(d + flip * 2 + 6) % 6, sz],
                        [(d + flip * 3 + 6) % 6, sz],
                        [(d + flip * 4 + 6) % 6, sz]
                    ]
                    const res = traceHollow(v, legs)
                    if (res) registerModule('FORM_TRAP', sz, res.edges, res.cycle)
                }
            }
        }
    }
    for (const sz of [2, 1]) {
        for (const v of allVerts) {
            for (let d = 0; d < 6; d++) {
                const res = traceHollow(v, [[d, sz], [(d + 1) % 6, sz], [(d + 3) % 6, sz], [(d + 4) % 6, sz]])
                if (res) registerModule('FORM_SHIELD', sz, res.edges, res.cycle)
            }
        }
    }
    for (const sz of [3, 2, 1]) {
        for (const v of allVerts) {
            for (let d = 0; d < 6; d++) {
                const res = traceHollow(v, [[d, sz], [(d + 2) % 6, sz], [(d + 4) % 6, sz]])
                if (res) registerModule('FORM_BOLT', sz, res.edges, res.cycle)
            }
        }
    }
    const wireAdj = new Map<string, string[]>()
    const wireList: CompiledWire[] = []
    const wireMap = new Map<string, CompiledWire>()
    for (const [ek, e] of edgeMap) {
        if (usedModuleEdges.has(ek)) continue
        const aKey = hexKey(e[0][0], e[0][1])
        const bKey = hexKey(e[1][0], e[1][1])
        if (!wireAdj.has(aKey)) wireAdj.set(aKey, [])
        if (!wireAdj.has(bKey)) wireAdj.set(bKey, [])
        wireAdj.get(aKey)!.push(bKey)
        wireAdj.get(bKey)!.push(aKey)
        const w: CompiledWire = {
            key: ek,
            a: e[0],
            b: e[1],
            aKey,
            bKey,
            reachable: false,
            flowDir: 0,
            isTriggerEdge: false,
            isDashed: false
        }
        wireList.push(w)
        wireMap.set(ek, w)
    }
    const startKeyCandidate = spell.start ? hexKey(spell.start[0], spell.start[1]) : null
    const startKey = startKeyCandidate && vertexCoords.has(startKeyCandidate) ? startKeyCandidate : (allVerts[0] ? hexKey(allVerts[0][0], allVerts[0][1]) : null)
    const compiled: CompiledSpell = {
        startKey,
        modules,
        moduleMap,
        modulesByVertex,
        wires: wireList,
        wireAdj,
        vertexCoords,
        edgeSet,
        hasLoop: false,
        inkCost: 0
    }
    if (startKey) {
        const visited = new Set<string>()
        const mainGraph = new Map<string, Set<string>>()
        const makeSid = (v: string, prev: string | null, inMod: string | null, inTrig: boolean): string => `${v}|${prev ?? ''}|${inMod ?? ''}|${inTrig ? 1 : 0}`
        const addMainEdge = (u: string, v: string): void => {
            if (!mainGraph.has(u)) mainGraph.set(u, new Set())
            mainGraph.get(u)!.add(v)
        }
        const queue: Array<{ v: string; prev: string | null; inMod: string | null; inTrig: boolean; blocked: string[] }> = [
            { v: startKey, prev: null, inMod: null, inTrig: false, blocked: [] }
        ]
        const orderWireNbrs = (vk: string, prev: string | null, nbrs: string[]): string[] => {
            if (nbrs.length <= 1) return nbrs
            const uc = hexToCartesian(vertexCoords.get(vk)![0], vertexCoords.get(vk)![1])
            let refAngle = 0
            if (prev && vertexCoords.has(prev)) {
                const pc = hexToCartesian(vertexCoords.get(prev)![0], vertexCoords.get(prev)![1])
                refAngle = Math.atan2(uc.y - pc.y, uc.x - pc.x)
            }
            return [...nbrs].sort((x, y) => {
                const xc = hexToCartesian(vertexCoords.get(x)![0], vertexCoords.get(x)![1])
                const yc = hexToCartesian(vertexCoords.get(y)![0], vertexCoords.get(y)![1])
                const ax = Math.abs(angleDiff(Math.atan2(xc.y - uc.y, xc.x - uc.x), refAngle))
                const ay = Math.abs(angleDiff(Math.atan2(yc.y - uc.y, yc.x - uc.x), refAngle))
                return ax - ay
            })
        }
        while (queue.length > 0) {
            const cur = queue.shift()!
            const sid = makeSid(cur.v, cur.prev, cur.inMod, cur.inTrig)
            if (visited.has(sid)) continue
            visited.add(sid)
            const blockedSet = new Set(cur.blocked)
            const modsHere = (modulesByVertex.get(cur.v) ?? []).filter((m) => m.id !== cur.inMod && !blockedSet.has(m.id) && !(m.isDiode && cur.v !== m.diodeInKey))
            if (modsHere.length > 0) {
                for (const m of modsHere) {
                    m.reachable = true
                    const exits = collectModuleExits(compiled, m, cur.v, cur.prev, blockedSet)
                    for (let i = 0; i < exits.main.length; i++) {
                        const ex = exits.main[i]
                        if (ex.kind === 'wire') {
                            const ek = edgeKey(vertexCoords.get(ex.fromKey)!, vertexCoords.get(ex.toKey)!)
                            const w = wireMap.get(ek)
                            if (w) {
                                w.reachable = true
                                if (cur.inTrig) w.isTriggerEdge = true
                                if (w.flowDir === 0) w.flowDir = w.aKey === ex.fromKey ? 1 : -1
                                if (m.isGate && i >= 1) w.isDashed = true
                            }
                            const nsid = makeSid(ex.toKey, ex.fromKey, null, cur.inTrig)
                            if (!cur.inTrig) addMainEdge(sid, nsid)
                            queue.push({ v: ex.toKey, prev: ex.fromKey, inMod: null, inTrig: cur.inTrig, blocked: cur.blocked })
                        } else {
                            const nsid = makeSid(ex.fromKey, cur.v, m.id, cur.inTrig)
                            if (!cur.inTrig) addMainEdge(sid, nsid)
                            queue.push({ v: ex.fromKey, prev: cur.v, inMod: m.id, inTrig: cur.inTrig, blocked: cur.blocked })
                        }
                    }
                    for (const ex of exits.payload) {
                        const nextBlocked = [...cur.blocked, m.id]
                        if (ex.kind === 'wire') {
                            const ek = edgeKey(vertexCoords.get(ex.fromKey)!, vertexCoords.get(ex.toKey)!)
                            const w = wireMap.get(ek)
                            if (w) {
                                w.reachable = true
                                w.isTriggerEdge = true
                                if (w.flowDir === 0) w.flowDir = w.aKey === ex.fromKey ? 1 : -1
                            }
                            queue.push({ v: ex.toKey, prev: ex.fromKey, inMod: null, inTrig: true, blocked: nextBlocked })
                        } else {
                            queue.push({ v: ex.fromKey, prev: cur.v, inMod: m.id, inTrig: true, blocked: nextBlocked })
                        }
                    }
                }
                continue
            }
            const rawNbrs = (wireAdj.get(cur.v) ?? []).filter((n) => n !== cur.prev && !(modulesByVertex.get(n) ?? []).some((m) => blockedSet.has(m.id)))
            const chosen = orderWireNbrs(cur.v, cur.prev, rawNbrs)
            for (const nxt of chosen) {
                const ek = edgeKey(vertexCoords.get(cur.v)!, vertexCoords.get(nxt)!)
                const w = wireMap.get(ek)
                if (w) {
                    w.reachable = true
                    if (cur.inTrig) w.isTriggerEdge = true
                    if (w.flowDir === 0) w.flowDir = w.aKey === cur.v ? 1 : -1
                }
                const nsid = makeSid(nxt, cur.v, null, cur.inTrig)
                if (!cur.inTrig) addMainEdge(sid, nsid)
                queue.push({ v: nxt, prev: cur.v, inMod: null, inTrig: cur.inTrig, blocked: cur.blocked })
            }
        }
        const color = new Map<string, number>()
        const dfsLoop = (u: string): boolean => {
            color.set(u, 1)
            for (const v of mainGraph.get(u) ?? []) {
                const c = color.get(v) ?? 0
                if (c === 1) return true
                if (c === 0 && dfsLoop(v)) return true
            }
            color.set(u, 2)
            return false
        }
        for (const u of mainGraph.keys()) {
            if ((color.get(u) ?? 0) === 0 && dfsLoop(u)) {
                compiled.hasLoop = true
                break
            }
        }
    }
    let inkCost = 0
    for (const m of modules) {
        if (m.reachable) inkCost += GLYPH_MAP[m.glyph].ink * m.size
    }
    for (const w of wireList) {
        if (w.reachable) inkCost += 2
    }
    compiled.inkCost = inkCost
    return compiled
}
export function hasSpellLoop(spell: CompiledSpell): boolean {
    return spell.hasLoop
}
type FloodDone =
    | { kind: 'wireArrive'; vk: string; prevKey: string }
    | { kind: 'modDone'; modId: string; entryKey: string; prevKey: string | null; exits: ModuleExit[]; enterSimTrigger: boolean }
interface ActiveFlood {
    edges: FloodEdge[]
    elapsed: number
    duration: number
    onDone: FloodDone
}
interface SparkRunner {
    activeFlood: ActiveFlood | null
    inSimTrigger: boolean
    mainVisited: Set<string>
    blockedModIds: Set<string>
    simElements: ElementType[]
    stack: number[]
    mem: Map<number, number>
    pouch: SpellPouch
    alive: boolean
}
export class SpellThread {
    slot: SlotKey
    spell: CompiledSpell
    edgesPerSec: number
    simulateTriggers: boolean
    isSubThread: boolean
    inheritedElements: ElementType[]
    sparks: SparkRunner[]
    active: boolean
    pulseCount: number
    maxPulses: number
    lastCast: SpellCastEvent | null
    lastStack: number[]
    lastPouch: SpellPouch
    private initialized: boolean
    private entryKey: string | null
    private entryFromKey: string | null
    private immediate: boolean
    constructor(
        slot: SlotKey,
        spell: CompiledSpell,
        edgesPerSec = 20,
        simulateTriggers = false,
        entryKey?: string | null,
        entryFromKey?: string | null,
        inheritedElements?: ElementType[],
        maxPulses = 0,
        immediate = true
    ) {
        this.slot = slot
        this.spell = spell
        this.edgesPerSec = edgesPerSec
        this.simulateTriggers = simulateTriggers
        this.isSubThread = Boolean(entryKey)
        this.inheritedElements = inheritedElements ? [...inheritedElements] : []
        this.sparks = []
        this.entryKey = entryKey ?? spell.startKey
        this.entryFromKey = entryFromKey ?? null
        this.immediate = immediate
        this.initialized = false
        this.active = Boolean(this.entryKey && spell.vertexCoords.has(this.entryKey))
        this.pulseCount = 0
        this.maxPulses = maxPulses
        this.lastCast = null
        this.lastStack = []
        this.lastPouch = createEmptyPouch()
    }
    getSparkStates(): SparkVisual[] {
        const out: SparkVisual[] = []
        for (const sp of this.sparks) {
            if (!sp.alive || !sp.activeFlood) continue
            const fl = sp.activeFlood
            for (const e of fl.edges) {
                if (fl.elapsed >= e.startTime && fl.elapsed <= e.endTime) {
                    const span = Math.max(0.001, e.endTime - e.startTime)
                    out.push({
                        from: e.from,
                        to: e.to,
                        progress: Math.min(1, Math.max(0, (fl.elapsed - e.startTime) / span))
                    })
                }
            }
        }
        return out
    }
    get stack(): number[] {
        return this.sparks[0]?.stack ?? this.lastStack
    }
    get pouch(): SpellPouch {
        return this.sparks[0]?.pouch ?? this.lastPouch
    }
    init(state: ArenaState, emit: (ev: SpellCastEvent) => void, onPulse?: (id: string, pt: HexPoint) => void): void {
        if (this.initialized || !this.active || !this.entryKey) return
        this.initialized = true
        const blocked = new Set<string>()
        let prevKey = this.entryFromKey
        if (this.entryFromKey && this.entryFromKey.startsWith('MOD:')) {
            blocked.add(this.entryFromKey.slice(4))
            prevKey = null
        } else if (this.entryFromKey) {
            for (const m of this.spell.modulesByVertex.get(this.entryFromKey) ?? []) {
                if (m.triggerKind) blocked.add(m.id)
            }
        }
        const seed: SparkRunner = {
            activeFlood: null,
            inSimTrigger: false,
            mainVisited: new Set(),
            blockedModIds: blocked,
            simElements: [],
            stack: [],
            mem: new Map(),
            pouch: createEmptyPouch(),
            alive: true
        }
        this.sparks.push(seed)
        if (this.isSubThread && !this.immediate && prevKey && this.spell.vertexCoords.has(prevKey)) {
            seed.activeFlood = {
                edges: [{ from: this.spell.vertexCoords.get(prevKey)!, to: this.spell.vertexCoords.get(this.entryKey)!, startTime: 0, endTime: 1 }],
                elapsed: 0,
                duration: 1,
                onDone: { kind: 'wireArrive', vk: this.entryKey, prevKey }
            }
        } else {
            this.arriveAtVertex(seed, this.entryKey, prevKey, null, state, emit, onPulse)
        }
        this.pruneSparks()
    }
    step(dt: number, state: ArenaState, emit: (ev: SpellCastEvent) => void, onPulse?: (id: string, pt: HexPoint) => void): void {
        if (!this.active) return
        if (!this.initialized) {
            this.init(state, emit, onPulse)
            if (!this.active) return
        }
        const advance = dt * this.edgesPerSec
        const snapshot = [...this.sparks]
        for (const sp of snapshot) {
            if (!sp.alive) continue
            let rem = advance
            let guard = 0
            while (sp.alive && sp.activeFlood && rem > 0 && guard < 16) {
                guard++
                const need = sp.activeFlood.duration - sp.activeFlood.elapsed
                if (rem >= need) {
                    rem -= need
                    const done = sp.activeFlood.onDone
                    sp.activeFlood = null
                    this.handleDone(sp, done, state, emit, onPulse)
                } else {
                    sp.activeFlood.elapsed += rem
                    rem = 0
                }
            }
        }
        this.pruneSparks()
    }
    stepOnce(state: ArenaState, emit: (ev: SpellCastEvent) => void, onPulse?: (id: string, pt: HexPoint) => void): void {
        if (!this.active) return
        if (!this.initialized) {
            this.init(state, emit, onPulse)
            return
        }
        const snapshot = [...this.sparks]
        for (const sp of snapshot) {
            if (!sp.alive || !sp.activeFlood) continue
            const done = sp.activeFlood.onDone
            sp.activeFlood = null
            this.handleDone(sp, done, state, emit, onPulse)
        }
        this.pruneSparks()
    }
    private handleDone(sp: SparkRunner, done: FloodDone, state: ArenaState, emit: (ev: SpellCastEvent) => void, onPulse?: (id: string, pt: HexPoint) => void): void {
        if (done.kind === 'wireArrive') {
            this.arriveAtVertex(sp, done.vk, done.prevKey, null, state, emit, onPulse)
            return
        }
        const mod = this.spell.moduleMap.get(done.modId)
        if (!mod) {
            sp.alive = false
            return
        }
        if (!mod.form && !mod.triggerKind && !mod.isGate && !mod.isDiode) {
            this.executeNonFormModule(sp, mod, state, onPulse)
        }
        if (done.exits.length === 0) {
            sp.alive = false
            return
        }
        const spawnForExit = (runner: SparkRunner, ex: ModuleExit): void => {
            if (done.enterSimTrigger) {
                runner.inSimTrigger = true
                runner.blockedModIds.add(mod.id)
            }
            if (ex.kind === 'wire') {
                runner.activeFlood = {
                    edges: [{
                        from: this.spell.vertexCoords.get(ex.fromKey)!,
                        to: this.spell.vertexCoords.get(ex.toKey)!,
                        startTime: 0,
                        endTime: 1
                    }],
                    elapsed: 0,
                    duration: 1,
                    onDone: { kind: 'wireArrive', vk: ex.toKey, prevKey: ex.fromKey }
                }
            } else {
                this.arriveAtVertex(runner, ex.fromKey, done.entryKey, mod.id, state, emit, onPulse)
            }
        }
        spawnForExit(sp, done.exits[0])
        for (let i = 1; i < done.exits.length; i++) {
            if (this.sparks.length >= MAX_SPARKS_PER_THREAD) break
            const clone: SparkRunner = {
                activeFlood: null,
                inSimTrigger: sp.inSimTrigger,
                mainVisited: new Set(sp.mainVisited),
                blockedModIds: new Set(sp.blockedModIds),
                simElements: [...sp.simElements],
                stack: [...sp.stack],
                mem: new Map(sp.mem),
                pouch: clonePouch(sp.pouch),
                alive: true
            }
            this.sparks.push(clone)
            spawnForExit(clone, done.exits[i])
        }
    }
    private pruneSparks(): void {
        const aliveList: SparkRunner[] = []
        for (const sp of this.sparks) {
            if (!sp.alive || !sp.activeFlood) {
                sp.alive = false
                continue
            }
            let merged = false
            const d1 = sp.activeFlood.onDone
            for (const other of aliveList) {
                const d2 = other.activeFlood!.onDone
                if (d1.kind === d2.kind && Math.abs(sp.activeFlood.elapsed - other.activeFlood!.elapsed) < 0.25) {
                    if (d1.kind === 'wireArrive' && d2.kind === 'wireArrive' && d1.vk === d2.vk && d1.prevKey === d2.prevKey) {
                        merged = true
                        break
                    }
                    if (d1.kind === 'modDone' && d2.kind === 'modDone' && d1.modId === d2.modId && d1.entryKey === d2.entryKey) {
                        merged = true
                        break
                    }
                }
            }
            if (!merged && aliveList.length < MAX_SPARKS_PER_THREAD) {
                aliveList.push(sp)
            }
        }
        this.sparks = aliveList
        if (this.sparks.length > 0) {
            this.lastStack = [...this.sparks[0].stack]
            this.lastPouch = clonePouch(this.sparks[0].pouch)
        } else {
            this.active = false
        }
    }
    private executeNonFormModule(sp: SparkRunner, mod: CompiledModule, state: ArenaState, onPulse?: (id: string, pt: HexPoint) => void): void {
        const g = mod.glyph
        const def = GLYPH_MAP[g]
        if (onPulse) onPulse(mod.id, mod.edges[0][0])
        if (def.element) {
            if (sp.pouch.elements.length < 4) sp.pouch.elements.push(def.element)
            return
        }
        if (g === 'MOD_SPLIT') {
            const count = sp.stack.length > 0 ? Math.round(sp.stack.pop()!) : 3
            sp.pouch.split = Math.max(1, Math.min(9, count))
        } else if (g === 'MOD_PIERCE') {
            const count = sp.stack.length > 0 ? Math.round(sp.stack.pop()!) : 2
            sp.pouch.pierce = Math.max(0, Math.min(8, count))
        } else if (g === 'MOD_HOMING') {
            sp.pouch.homing = true
        } else if (g === 'MOD_AMP') {
            const mult = sp.stack.length > 0 ? sp.stack.pop()! : 2
            sp.pouch.amp = Math.max(0.5, Math.min(5, sp.pouch.amp * Math.max(0.5, mult)))
        } else if (g === 'SEN_ANGLE') {
            this.pushVal(sp, state.nearestEnemyAngle)
        } else if (g === 'SEN_DIST') {
            this.pushVal(sp, state.nearestEnemyDist)
        } else if (g === 'SEN_SELF') {
            this.pushVal(sp, state.hp)
        } else if (g === 'SEN_COUNT') {
            this.pushVal(sp, state.nearbyEnemyCount)
        } else if (g === 'OP_PUSH') {
            this.pushVal(sp, 1)
        } else if (g === 'OP_DUP') {
            if (sp.stack.length >= 1) this.pushVal(sp, sp.stack[sp.stack.length - 1])
        } else if (g === 'OP_SWAP') {
            if (sp.stack.length >= 2) {
                const b = sp.stack.pop()!
                const a = sp.stack.pop()!
                this.pushVal(sp, b)
                this.pushVal(sp, a)
            }
        } else if (g === 'OP_ADD') {
            if (sp.stack.length >= 2) {
                const b = sp.stack.pop()!
                const a = sp.stack.pop()!
                this.pushVal(sp, a + b)
            }
        } else if (g === 'OP_SUB') {
            if (sp.stack.length >= 2) {
                const b = sp.stack.pop()!
                const a = sp.stack.pop()!
                this.pushVal(sp, a - b)
            } else if (sp.stack.length === 1) {
                this.pushVal(sp, -sp.stack.pop()!)
            }
        } else if (g === 'OP_MUL') {
            if (sp.stack.length >= 2) {
                const b = sp.stack.pop()!
                const a = sp.stack.pop()!
                this.pushVal(sp, a * b)
            }
        } else if (g === 'OP_POP') {
            if (sp.stack.length >= 1) sp.stack.pop()
        } else if (g === 'OP_MEM') {
            if (sp.stack.length >= 1) {
                const addr = Math.trunc(sp.stack.pop()!)
                if (addr >= 0) {
                    this.pushVal(sp, sp.mem.get(addr) ?? 0)
                } else if (sp.stack.length >= 1) {
                    sp.mem.set(-addr, sp.stack.pop()!)
                }
            }
        }
    }
    private pushVal(sp: SparkRunner, val: number): void {
        sp.stack.push(val)
        if (sp.stack.length > 256) sp.stack.shift()
    }
    private collectAttachedPayloads(formMod: CompiledModule, prevKey: string | null, blocked: Set<string>): PayloadSpec[] {
        const out: PayloadSpec[] = []
        const seen = new Set<string>()
        const scanTrigger = (trigMod: CompiledModule, trigEntry: string, trigPrev: string | null): void => {
            if (!trigMod.triggerKind || blocked.has(trigMod.id)) return
            const localBlock = new Set(blocked)
            localBlock.add(formMod.id)
            const exits = collectModuleExits(this.spell, trigMod, trigEntry, trigPrev, localBlock)
            for (const ex of exits.payload) {
                const immediate = ex.kind === 'touch'
                const entryKey = immediate ? ex.fromKey : ex.toKey
                const fromKey = immediate ? `MOD:${trigMod.id}` : ex.fromKey
                const pk = `${trigMod.triggerKind}|${entryKey}|${fromKey}`
                if (seen.has(pk)) continue
                seen.add(pk)
                out.push({ kind: trigMod.triggerKind, entryKey, fromKey, immediate })
            }
        }
        for (const vk of formMod.vertexKeys) {
            for (const other of this.spell.modulesByVertex.get(vk) ?? []) {
                if (other.id !== formMod.id && other.triggerKind) {
                    scanTrigger(other, vk, prevKey)
                }
            }
            for (const firstNbr of this.spell.wireAdj.get(vk) ?? []) {
                if (firstNbr === prevKey || formMod.vertexKeys.has(firstNbr)) continue
                let cur = firstNbr
                let prev = vk
                for (let step = 0; step < 6; step++) {
                    const mods = (this.spell.modulesByVertex.get(cur) ?? []).filter((m) => m.id !== formMod.id && !blocked.has(m.id))
                    if (mods.length > 0) {
                        for (const m of mods) {
                            if (m.triggerKind) scanTrigger(m, cur, prev)
                        }
                        break
                    }
                    const nexts = (this.spell.wireAdj.get(cur) ?? []).filter((n) => n !== prev)
                    if (nexts.length !== 1) break
                    prev = cur
                    cur = nexts[0]
                }
            }
        }
        return out
    }
    private arriveAtVertex(
        sp: SparkRunner,
        vk: string,
        prevKey: string | null,
        fromModId: string | null,
        state: ArenaState,
        emit: (ev: SpellCastEvent) => void,
        onPulse?: (id: string, pt: HexPoint) => void
    ): void {
        if (sp.inSimTrigger) {
            if (sp.mainVisited.has(vk)) {
                sp.alive = false
                return
            }
        } else {
            sp.mainVisited.add(vk)
        }
        const modsHere = (this.spell.modulesByVertex.get(vk) ?? []).filter((m) => m.id !== fromModId && !sp.blockedModIds.has(m.id) && !(m.isDiode && vk !== m.diodeInKey))
        if (modsHere.length > 0) {
            const formsHere = modsHere.filter((m) => m.form !== null)
            if (formsHere.length > 0) {
                this.enterForms(sp, vk, prevKey, formsHere, state, emit, onPulse)
                return
            }
            this.enterNonForm(sp, vk, prevKey, modsHere[0], onPulse)
            return
        }
        const rawNbrs = (this.spell.wireAdj.get(vk) ?? []).filter((n) => n !== prevKey && !(this.spell.modulesByVertex.get(n) ?? []).some((m) => sp.blockedModIds.has(m.id)))
        if (rawNbrs.length === 0) {
            sp.alive = false
            return
        }
        const uc = hexToCartesian(this.spell.vertexCoords.get(vk)![0], this.spell.vertexCoords.get(vk)![1])
        let refAngle = 0
        if (prevKey && this.spell.vertexCoords.has(prevKey)) {
            const pc = hexToCartesian(this.spell.vertexCoords.get(prevKey)![0], this.spell.vertexCoords.get(prevKey)![1])
            refAngle = Math.atan2(uc.y - pc.y, uc.x - pc.x)
        }
        const ordered = [...rawNbrs].sort((x, y) => {
            const xc = hexToCartesian(this.spell.vertexCoords.get(x)![0], this.spell.vertexCoords.get(x)![1])
            const yc = hexToCartesian(this.spell.vertexCoords.get(y)![0], this.spell.vertexCoords.get(y)![1])
            const ax = Math.abs(angleDiff(Math.atan2(xc.y - uc.y, xc.x - uc.x), refAngle))
            const ay = Math.abs(angleDiff(Math.atan2(yc.y - uc.y, yc.x - uc.x), refAngle))
            return ax - ay
        })
        const fromPt = this.spell.vertexCoords.get(vk)!
        sp.activeFlood = {
            edges: [{ from: fromPt, to: this.spell.vertexCoords.get(ordered[0])!, startTime: 0, endTime: 1 }],
            elapsed: 0,
            duration: 1,
            onDone: { kind: 'wireArrive', vk: ordered[0], prevKey: vk }
        }
        for (let i = 1; i < ordered.length; i++) {
            if (this.sparks.length >= MAX_SPARKS_PER_THREAD) break
            this.sparks.push({
                activeFlood: {
                    edges: [{ from: fromPt, to: this.spell.vertexCoords.get(ordered[i])!, startTime: 0, endTime: 1 }],
                    elapsed: 0,
                    duration: 1,
                    onDone: { kind: 'wireArrive', vk: ordered[i], prevKey: vk }
                },
                inSimTrigger: sp.inSimTrigger,
                mainVisited: new Set(sp.mainVisited),
                blockedModIds: new Set(sp.blockedModIds),
                simElements: [...sp.simElements],
                stack: [...sp.stack],
                mem: new Map(sp.mem),
                pouch: clonePouch(sp.pouch),
                alive: true
            })
        }
    }
    private enterNonForm(sp: SparkRunner, vk: string, prevKey: string | null, mod: CompiledModule, onPulse?: (id: string, pt: HexPoint) => void): void {
        if (mod.isDiode) {
            if (vk !== mod.diodeInKey || !mod.diodeOutKey) {
                sp.alive = false
                return
            }
            if (onPulse) onPulse(mod.id, this.spell.vertexCoords.get(vk)!)
        }
        const exitsInfo = collectModuleExits(this.spell, mod, vk, prevKey, sp.blockedModIds)
        let chosenExits: ModuleExit[] = exitsInfo.main
        let enterSimTrigger = false
        if (mod.isGate && exitsInfo.main.length >= 2) {
            const cond = sp.stack.length > 0 ? sp.stack.pop()! : 0
            chosenExits = [cond > 0 ? exitsInfo.main[0] : exitsInfo.main[1]]
            if (onPulse) onPulse(mod.id, this.spell.vertexCoords.get(vk)!)
        } else if (mod.triggerKind) {
            if (onPulse) onPulse(mod.id, this.spell.vertexCoords.get(vk)!)
            if (exitsInfo.main.length > 0) {
                chosenExits = exitsInfo.main
            } else if (this.simulateTriggers && exitsInfo.payload.length > 0 && !sp.inSimTrigger) {
                chosenExits = [exitsInfo.payload[0]]
                enterSimTrigger = true
            } else {
                chosenExits = []
            }
        }
        const targetExitKey = mod.isDiode && mod.diodeOutKey
            ? mod.diodeOutKey
            : (chosenExits.length > 0 ? chosenExits[0].fromKey : (exitsInfo.payload[0]?.fromKey ?? findFarthestVertex(mod, vk, this.spell.vertexCoords)))
        const sched = buildFloodSchedule(mod, vk, targetExitKey, this.spell.vertexCoords)
        sp.activeFlood = {
            edges: sched.edges,
            elapsed: 0,
            duration: sched.duration,
            onDone: { kind: 'modDone', modId: mod.id, entryKey: vk, prevKey, exits: chosenExits, enterSimTrigger }
        }
    }
    private enterForms(
        sp: SparkRunner,
        vk: string,
        prevKey: string | null,
        forms: CompiledModule[],
        state: ArenaState,
        emit: (ev: SpellCastEvent) => void,
        onPulse?: (id: string, pt: HexPoint) => void
    ): void {
        const vPt = this.spell.vertexCoords.get(vk)!
        const vCart = hexToCartesian(vPt[0], vPt[1])
        let usedElements: ElementType[] = []
        if (sp.pouch.elements.length > 0) {
            usedElements = [...sp.pouch.elements]
        } else if (this.isSubThread && this.inheritedElements.length > 0) {
            usedElements = [...this.inheritedElements]
        } else if (sp.inSimTrigger && sp.simElements.length > 0) {
            usedElements = [...sp.simElements]
        }
        if (!sp.inSimTrigger && usedElements.length > 0) {
            sp.simElements = [...usedElements]
        }
        const fused = resolveFusion(usedElements)
        const dirAngles = forms.map((fm) => Math.atan2(fm.centroid.y - vCart.y, fm.centroid.x - vCart.x))
        let meanX = 0
        let meanY = 0
        for (const a of dirAngles) {
            meanX += Math.cos(a)
            meanY += Math.sin(a)
        }
        const fallbackAngle = Math.hypot(meanX, meanY) > 0.05 ? Math.atan2(meanY, meanX) : 0
        let inAngle = fallbackAngle
        if (prevKey && this.spell.vertexCoords.has(prevKey)) {
            const pPt = this.spell.vertexCoords.get(prevKey)!
            const pCart = hexToCartesian(pPt[0], pPt[1])
            inAngle = Math.atan2(vCart.y - pCart.y, vCart.x - pCart.x)
        }
        const meanAngle = Math.hypot(meanX, meanY) > 0.05 ? Math.atan2(meanY, meanX) : inAngle
        const hasStackAngle = sp.stack.length > 0
        const stackAngle = hasStackAngle ? sp.stack.pop()! : 0
        let primaryForm = forms[0]
        for (let i = 0; i < forms.length; i++) {
            const fm = forms[i]
            if (fm.edges.length > primaryForm.edges.length) primaryForm = fm
            if (onPulse) onPulse(fm.id, vPt)
            const baseAngle = hasStackAngle ? stackAngle : (fm.form === 'dash' ? state.moveAngle : state.aimAngle)
            let offset = 0
            if (forms.length > 1) {
                offset = angleDiff(dirAngles[i], meanAngle)
            } else {
                const dev = angleDiff(dirAngles[i], inAngle)
                if (Math.abs(dev) > 1.95) offset = Math.PI
            }
            const payloads = this.collectAttachedPayloads(fm, prevKey, sp.blockedModIds)
            const sizePower = 1 + (fm.size - 1) * 0.65
            const sizeArea = 1 + (fm.size - 1) * 0.45
            const ev: SpellCastEvent = {
                form: fm.form as FormType,
                size: fm.size,
                elements: usedElements,
                fusion: fused.fusion,
                angle: baseAngle + offset,
                split: sp.pouch.split,
                pierce: sp.pouch.pierce + (fm.form === 'bolt' && fm.size >= 2 ? fm.size - 1 : 0),
                homing: sp.pouch.homing,
                power: Number((sp.pouch.amp * fused.powerMult * sizePower).toFixed(2)),
                area: Number((fused.areaMult * sizeArea).toFixed(2)),
                payloads
            }
            this.lastCast = ev
            this.pulseCount++
            emit(ev)
        }
        sp.pouch = createEmptyPouch()
        if (this.maxPulses > 0 && this.pulseCount >= this.maxPulses) {
            sp.alive = false
            return
        }
        const exitsInfo = collectModuleExits(this.spell, primaryForm, vk, prevKey, sp.blockedModIds)
        const targetExitKey = exitsInfo.main.length > 0 ? exitsInfo.main[0].fromKey : findFarthestVertex(primaryForm, vk, this.spell.vertexCoords)
        const sched = buildFloodSchedule(primaryForm, vk, targetExitKey, this.spell.vertexCoords)
        sp.activeFlood = {
            edges: sched.edges,
            elapsed: 0,
            duration: sched.duration,
            onDone: { kind: 'modDone', modId: primaryForm.id, entryKey: vk, prevKey, exits: exitsInfo.main, enterSimTrigger: false }
        }
    }
}