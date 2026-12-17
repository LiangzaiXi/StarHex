import type { CompiledModule, CompiledSpell, CompiledWire, FocusSnapshot, GlyphId, HexEdge, HexPoint, LastActionLog, SlotKey, SparkVisual, SpellData, WorldBridge } from './types'
import { buildOrientedTemplates, canonicalEdge, edgeKey, GLYPH_LIST, GLYPH_MAP, hexDir, hexKey, hexToCartesian, stepHex } from './glyphs'
export { hexDir, hexKey }
const CHORDED_TEMPLATES = GLYPH_LIST.filter((g) => !g.isHollowForm)
    .sort((a, b) => b.previewEdges.length - a.previewEdges.length)
    .map((def) => ({ def, templates: buildOrientedTemplates(def.previewEdges, def.diodeIn, def.diodeOut) }))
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
function collectModuleExits(spell: CompiledSpell, mod: CompiledModule, entryKey: string, prevKey: string | null): ModuleExit[] {
    const vc = spell.vertexCoords
    if (mod.isDiode) {
        if (entryKey !== mod.diodeInKey || !mod.diodeOutKey) return []
        const outKey = mod.diodeOutKey
        const outPt = vc.get(outKey)!
        const outC = hexToCartesian(outPt[0], outPt[1])
        const inPt = vc.get(entryKey)!
        const inC = hexToCartesian(inPt[0], inPt[1])
        const refAngle = Math.atan2(outC.y - inC.y, outC.x - inC.x)
        const diodeExits: ModuleExit[] = []
        for (const nbr of spell.wireAdj.get(outKey) ?? []) {
            if (outKey === entryKey && nbr === prevKey) continue
            if (mod.vertexKeys.has(nbr)) continue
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
            if (other.id === mod.id) continue
            if (other.isDiode && outKey !== other.diodeInKey) continue
            diodeExits.push({
                kind: 'touch',
                fromKey: outKey,
                toKey: outKey,
                touchModId: other.id,
                dirAngle: Math.atan2(other.centroid.y - outC.y, other.centroid.x - outC.x)
            })
        }
        return diodeExits.sort((a, b) => Math.abs(angleDiff(a.dirAngle, refAngle)) - Math.abs(angleDiff(b.dirAngle, refAngle)))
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
            if (other.id === mod.id) continue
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
    return [...chosen].sort((a, b) => {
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
function buildFloodSchedule(mod: CompiledModule, entryKey: string, exitKey: string, vertexCoords: Map<string, HexPoint>): { edges: FloodEdge[]; duration: number } {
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
    const registerModule = (glyph: GlyphId, size: number, edges: HexEdge[], cycle: HexPoint[], diodeInKey: string | null = null, diodeOutKey: string | null = null): boolean => {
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
            isEntity: def.category === 'entity',
            isPhysics: def.category === 'physics',
            isSensor: def.category === 'sensor',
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
                if (res) registerModule('ENT_RELEASE', sz, res.edges, res.cycle)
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
                if (res) registerModule('PHY_FORCE', 1, res.edges, res.cycle)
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
                    if (res) registerModule('ENT_FOCUS', sz, res.edges, res.cycle)
                }
            }
        }
    }
    for (const sz of [2, 1]) {
        for (const v of allVerts) {
            for (let d = 0; d < 6; d++) {
                const res = traceHollow(v, [[d, sz], [(d + 1) % 6, sz], [(d + 3) % 6, sz], [(d + 4) % 6, sz]])
                if (res) registerModule('ENT_HOME', sz, res.edges, res.cycle)
            }
        }
    }
    for (const sz of [3, 2, 1]) {
        for (const v of allVerts) {
            for (let d = 0; d < 6; d++) {
                const res = traceHollow(v, [[d, sz], [(d + 2) % 6, sz], [(d + 4) % 6, sz]])
                if (res) registerModule('ENT_CORE', sz, res.edges, res.cycle)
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
        const makeSid = (v: string, prev: string | null, inMod: string | null): string => `${v}|${prev ?? ''}|${inMod ?? ''}`
        const addMainEdge = (u: string, v: string): void => {
            if (!mainGraph.has(u)) mainGraph.set(u, new Set())
            mainGraph.get(u)!.add(v)
        }
        const queue: Array<{ v: string; prev: string | null; inMod: string | null }> = [{ v: startKey, prev: null, inMod: null }]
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
            const sid = makeSid(cur.v, cur.prev, cur.inMod)
            if (visited.has(sid)) continue
            visited.add(sid)
            const modsHere = (modulesByVertex.get(cur.v) ?? []).filter((m) => m.id !== cur.inMod && !(m.isDiode && cur.v !== m.diodeInKey))
            if (modsHere.length > 0) {
                const m = modsHere[0]
                m.reachable = true
                const exits = collectModuleExits(compiled, m, cur.v, cur.prev)
                const takeCount = m.isGate ? Math.min(2, exits.length) : Math.min(1, exits.length)
                for (let i = 0; i < takeCount; i++) {
                    const ex = exits[i]
                    if (ex.kind === 'wire') {
                        const ek = edgeKey(vertexCoords.get(ex.fromKey)!, vertexCoords.get(ex.toKey)!)
                        const w = wireMap.get(ek)
                        if (w) {
                            w.reachable = true
                            if (w.flowDir === 0) w.flowDir = w.aKey === ex.fromKey ? 1 : -1
                            if (m.isGate && i === 1) w.isDashed = true
                        }
                        const nsid = makeSid(ex.toKey, ex.fromKey, null)
                        addMainEdge(sid, nsid)
                        queue.push({ v: ex.toKey, prev: ex.fromKey, inMod: null })
                    } else {
                        const nsid = makeSid(ex.fromKey, cur.v, m.id)
                        addMainEdge(sid, nsid)
                        queue.push({ v: ex.fromKey, prev: cur.v, inMod: m.id })
                    }
                }
                continue
            }
            const rawNbrs = (wireAdj.get(cur.v) ?? []).filter((n) => n !== cur.prev)
            const chosen = orderWireNbrs(cur.v, cur.prev, rawNbrs)
            if (chosen.length > 0) {
                const nxt = chosen[0]
                const ek = edgeKey(vertexCoords.get(cur.v)!, vertexCoords.get(nxt)!)
                const w = wireMap.get(ek)
                if (w) {
                    w.reachable = true
                    if (w.flowDir === 0) w.flowDir = w.aKey === cur.v ? 1 : -1
                }
                const nsid = makeSid(nxt, cur.v, null)
                addMainEdge(sid, nsid)
                queue.push({ v: nxt, prev: cur.v, inMod: null })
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
interface PreviewCore {
    id: number
    distToEnemy: number
    speed: number
    vitality: number
    contacts: number
    hitOnce: boolean
    heat: number
    charge: number
    density: number
    alive: boolean
}
export class PreviewWorldBridge implements WorldBridge {
    private nextId: number
    private wizardHeat: number
    private wizardCharge: number
    private wizardDensity: number
    private wizardContacts: number
    private enemyVitality: number
    private enemyHeat: number
    private enemyCharge: number
    private enemyDensity: number
    private enemyContacts: number
    private cores: Map<number, PreviewCore>
    constructor() {
        this.nextId = 1
        this.wizardHeat = 0
        this.wizardCharge = 0
        this.wizardDensity = 0
        this.wizardContacts = 0
        this.enemyVitality = 60
        this.enemyHeat = 0
        this.enemyCharge = 0
        this.enemyDensity = 0
        this.enemyContacts = 0
        this.cores = new Map()
    }
    reset(): void {
        this.nextId = 1
        this.wizardHeat = 0
        this.wizardCharge = 0
        this.wizardDensity = 0
        this.wizardContacts = 0
        this.enemyVitality = 60
        this.enemyHeat = 0
        this.enemyCharge = 0
        this.enemyDensity = 0
        this.enemyContacts = 0
        this.cores.clear()
    }
    tick(dt: number): void {
        for (const c of this.cores.values()) {
            if (!c.alive) continue
            c.vitality = Math.max(0, c.vitality - dt)
            if (c.speed > 0.2) {
                c.distToEnemy = Math.max(0, c.distToEnemy - c.speed * dt)
                if (!c.hitOnce && c.distToEnemy <= 0.8) {
                    c.hitOnce = true
                    c.contacts += 1
                    c.speed *= 0.25
                }
            }
            if (c.vitality <= 0) c.alive = false
        }
    }
    getFocus(focusId: number): FocusSnapshot {
        if (focusId === -1) {
            return {
                id: -1,
                kind: 'enemy',
                alive: this.enemyVitality > 0,
                nearestEnemyAngle: 0.72,
                nearestEnemyDist: 0,
                nearbyEnemyCount: 3,
                aimAngle: 0,
                moveAngle: 0,
                vitality: Number(this.enemyVitality.toFixed(1)),
                contacts: this.enemyContacts,
                heat: this.enemyHeat,
                charge: this.enemyCharge,
                density: this.enemyDensity
            }
        }
        const core = this.cores.get(focusId)
        if (core) {
            return {
                id: core.id,
                kind: 'core',
                alive: core.alive,
                nearestEnemyAngle: 0.72,
                nearestEnemyDist: Number(core.distToEnemy.toFixed(2)),
                nearbyEnemyCount: 3,
                aimAngle: 0,
                moveAngle: 0,
                vitality: core.alive ? Number(core.vitality.toFixed(2)) : 0,
                contacts: core.contacts,
                heat: core.heat,
                charge: core.charge,
                density: core.density
            }
        }
        return {
            id: 0,
            kind: 'wizard',
            alive: true,
            nearestEnemyAngle: 0.72,
            nearestEnemyDist: 6.5,
            nearbyEnemyCount: 3,
            aimAngle: 0,
            moveAngle: 0,
            vitality: 85,
            contacts: this.wizardContacts,
            heat: this.wizardHeat,
            charge: this.wizardCharge,
            density: this.wizardDensity
        }
    }
    consumeContacts(focusId: number): number {
        if (focusId === -1) {
            const v = this.enemyContacts
            this.enemyContacts = 0
            return v
        }
        const core = this.cores.get(focusId)
        if (core) {
            const v = core.contacts
            core.contacts = 0
            return v
        }
        const v = this.wizardContacts
        this.wizardContacts = 0
        return v
    }
    spawnCore(_fromFocusId: number, size: number): number {
        const id = this.nextId++
        this.cores.set(id, {
            id,
            distToEnemy: 6.5,
            speed: 0,
            vitality: 2.8 + size * 0.6,
            contacts: 0,
            hitOnce: false,
            heat: 0,
            charge: 0,
            density: 0,
            alive: true
        })
        return id
    }
    selectFocus(_fromFocusId: number, selector: number): number {
        if (selector === 0) return 0
        if (selector > 0) return -1
        let latest = 0
        for (const c of this.cores.values()) {
            if (c.alive) latest = c.id
        }
        return latest
    }
    applyForce(focusId: number, _angle: number, strength: number, _hasExplicitAngle: boolean): void {
        const core = this.cores.get(focusId)
        if (core && core.alive) {
            core.speed = Math.min(24, core.speed + strength * 0.9)
        }
    }
    applyHeat(focusId: number, delta: number): void {
        if (focusId === -1) {
            this.enemyHeat = Math.max(-100, Math.min(100, this.enemyHeat + delta))
            return
        }
        const core = this.cores.get(focusId)
        if (core && core.alive) {
            core.heat = Math.max(-100, Math.min(100, core.heat + delta))
        } else {
            this.wizardHeat = Math.max(-100, Math.min(100, this.wizardHeat + delta))
        }
    }
    applyCharge(focusId: number, delta: number): void {
        if (focusId === -1) {
            this.enemyCharge = Math.max(-120, Math.min(120, this.enemyCharge + delta))
            return
        }
        const core = this.cores.get(focusId)
        if (core && core.alive) {
            core.charge = Math.max(-120, Math.min(120, core.charge + delta))
        } else {
            this.wizardCharge = Math.max(-120, Math.min(120, this.wizardCharge + delta))
        }
    }
    applyDensity(focusId: number, delta: number): void {
        if (focusId === -1) {
            this.enemyDensity = Math.max(0, Math.min(3, this.enemyDensity + delta))
            return
        }
        const core = this.cores.get(focusId)
        if (core && core.alive) {
            core.density = Math.max(0, Math.min(3, core.density + delta))
        } else {
            this.wizardDensity = Math.max(0, Math.min(3, this.wizardDensity + delta))
        }
    }
    releaseFocus(focusId: number, _size: number): number {
        const core = this.cores.get(focusId)
        if (core) {
            core.alive = false
            core.vitality = 0
        }
        return 0
    }
}
type FloodDone =
    | { kind: 'wireArrive'; vk: string; prevKey: string }
    | { kind: 'modDone'; modId: string; entryKey: string; prevKey: string | null; nextExit: ModuleExit | null }
interface ActiveFlood {
    edges: FloodEdge[]
    elapsed: number
    duration: number
    onDone: FloodDone
}
interface PendingModuleEntry {
    modId: string
    vk: string
    prevKey: string | null
    manaNeed: number
}
export class SpellThread {
    slot: SlotKey
    spell: CompiledSpell
    edgesPerSec: number
    active: boolean
    focusId: number
    mana: number
    maxMana: number
    manaRegen: number
    stack: number[]
    mem: Map<number, number>
    lastAction: LastActionLog | null
    executedGlyphs: Set<GlyphId>
    private initialized: boolean
    private activeFlood: ActiveFlood | null
    private pendingEntry: PendingModuleEntry | null
    constructor(slot: SlotKey, spell: CompiledSpell, edgesPerSec = 18) {
        this.slot = slot
        this.spell = spell
        this.edgesPerSec = edgesPerSec
        this.focusId = 0
        this.maxMana = 100
        this.mana = 100
        this.manaRegen = 42
        this.stack = []
        this.mem = new Map()
        this.lastAction = null
        this.executedGlyphs = new Set()
        this.initialized = false
        this.activeFlood = null
        this.pendingEntry = null
        this.active = Boolean(spell.startKey && spell.vertexCoords.has(spell.startKey))
    }
    getSparkStates(): SparkVisual[] {
        if (!this.active) return []
        if (this.pendingEntry) {
            const pt = this.spell.vertexCoords.get(this.pendingEntry.vk)
            if (!pt) return []
            return [{ from: pt, to: pt, progress: 0.5 }]
        }
        if (!this.activeFlood) return []
        const fl = this.activeFlood
        const out: SparkVisual[] = []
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
        return out
    }
    init(bridge: WorldBridge, onPulse?: (id: string, pt: HexPoint) => void): void {
        if (this.initialized || !this.active || !this.spell.startKey) return
        this.initialized = true
        this.arriveAtVertex(this.spell.startKey, null, null, bridge, onPulse)
        if (!this.activeFlood && !this.pendingEntry) this.active = false
    }
    step(dt: number, bridge: WorldBridge, onPulse?: (id: string, pt: HexPoint) => void): void {
        if (!this.active) return
        this.mana = Math.min(this.maxMana, this.mana + this.manaRegen * dt)
        if (!this.initialized) {
            this.init(bridge, onPulse)
            if (!this.active) return
        }
        if (this.pendingEntry) {
            if (this.mana < this.pendingEntry.manaNeed) return
            const pend = this.pendingEntry
            this.pendingEntry = null
            const mod = this.spell.moduleMap.get(pend.modId)
            if (!mod) {
                this.active = false
                return
            }
            this.mana = Math.max(0, this.mana - pend.manaNeed)
            this.beginModuleFlood(mod, pend.vk, pend.prevKey, bridge, onPulse)
        }
        let rem = dt * this.edgesPerSec
        let guard = 0
        while (this.active && this.activeFlood && !this.pendingEntry && rem > 0 && guard < 16) {
            guard++
            const need = this.activeFlood.duration - this.activeFlood.elapsed
            if (rem >= need) {
                rem -= need
                const done = this.activeFlood.onDone
                this.activeFlood = null
                this.handleDone(done, bridge, onPulse)
            } else {
                this.activeFlood.elapsed += rem
                rem = 0
            }
        }
        if (!this.activeFlood && !this.pendingEntry) this.active = false
    }
    stepOnce(bridge: WorldBridge, onPulse?: (id: string, pt: HexPoint) => void): void {
        if (!this.active) return
        this.mana = this.maxMana
        if (!this.initialized) {
            this.init(bridge, onPulse)
            return
        }
        if (this.pendingEntry) {
            const pend = this.pendingEntry
            this.pendingEntry = null
            const mod = this.spell.moduleMap.get(pend.modId)
            if (!mod) {
                this.active = false
                return
            }
            this.beginModuleFlood(mod, pend.vk, pend.prevKey, bridge, onPulse)
            return
        }
        if (!this.activeFlood) {
            this.active = false
            return
        }
        const done = this.activeFlood.onDone
        this.activeFlood = null
        this.handleDone(done, bridge, onPulse)
        if (!this.activeFlood && !this.pendingEntry) this.active = false
    }
    private handleDone(done: FloodDone, bridge: WorldBridge, onPulse?: (id: string, pt: HexPoint) => void): void {
        if (done.kind === 'wireArrive') {
            this.arriveAtVertex(done.vk, done.prevKey, null, bridge, onPulse)
            return
        }
        const mod = this.spell.moduleMap.get(done.modId)
        if (!mod) {
            this.active = false
            return
        }
        if (!mod.isGate && !mod.isDiode) {
            this.executeModule(mod, bridge, onPulse)
        }
        if (!done.nextExit) {
            this.active = false
            return
        }
        const ex = done.nextExit
        if (ex.kind === 'wire') {
            this.activeFlood = {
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
            this.arriveAtVertex(ex.fromKey, done.entryKey, mod.id, bridge, onPulse)
        }
    }
    private arriveAtVertex(vk: string, prevKey: string | null, fromModId: string | null, bridge: WorldBridge, onPulse?: (id: string, pt: HexPoint) => void): void {
        const modsHere = (this.spell.modulesByVertex.get(vk) ?? []).filter((m) => m.id !== fromModId && !(m.isDiode && vk !== m.diodeInKey))
        if (modsHere.length > 0) {
            const mod = modsHere[0]
            const cost = Math.min(this.maxMana, GLYPH_MAP[mod.glyph].manaCost * mod.size)
            if (cost > 0 && this.mana < cost) {
                this.pendingEntry = { modId: mod.id, vk, prevKey, manaNeed: cost }
                return
            }
            this.mana = Math.max(0, this.mana - cost)
            this.beginModuleFlood(mod, vk, prevKey, bridge, onPulse)
            return
        }
        const rawNbrs = (this.spell.wireAdj.get(vk) ?? []).filter((n) => n !== prevKey)
        if (rawNbrs.length === 0) {
            this.active = false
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
        this.activeFlood = {
            edges: [{ from: fromPt, to: this.spell.vertexCoords.get(ordered[0])!, startTime: 0, endTime: 1 }],
            elapsed: 0,
            duration: 1,
            onDone: { kind: 'wireArrive', vk: ordered[0], prevKey: vk }
        }
    }
    private beginModuleFlood(mod: CompiledModule, vk: string, prevKey: string | null, _bridge: WorldBridge, onPulse?: (id: string, pt: HexPoint) => void): void {
        if (mod.isDiode) {
            if (vk !== mod.diodeInKey || !mod.diodeOutKey) {
                this.active = false
                return
            }
            this.executedGlyphs.add(mod.glyph)
            if (onPulse) onPulse(mod.id, this.spell.vertexCoords.get(vk)!)
        }
        const exits = collectModuleExits(this.spell, mod, vk, prevKey)
        let nextExit: ModuleExit | null = exits[0] ?? null
        if (mod.isGate) {
            this.executedGlyphs.add(mod.glyph)
            const cond = this.stack.length > 0 ? this.stack.pop()! : 0
            nextExit = cond > 0 ? (exits[0] ?? null) : (exits[1] ?? null)
            if (onPulse) onPulse(mod.id, this.spell.vertexCoords.get(vk)!)
        }
        const targetExitKey = mod.isDiode && mod.diodeOutKey
            ? mod.diodeOutKey
            : (nextExit ? nextExit.fromKey : findFarthestVertex(mod, vk, this.spell.vertexCoords))
        const sched = buildFloodSchedule(mod, vk, targetExitKey, this.spell.vertexCoords)
        this.activeFlood = {
            edges: sched.edges,
            elapsed: 0,
            duration: sched.duration,
            onDone: { kind: 'modDone', modId: mod.id, entryKey: vk, prevKey, nextExit }
        }
    }
    private executeModule(mod: CompiledModule, bridge: WorldBridge, onPulse?: (id: string, pt: HexPoint) => void): void {
        const g = mod.glyph
        this.executedGlyphs.add(g)
        if (onPulse) onPulse(mod.id, mod.edges[0][0])
        if (g === 'ENT_CORE') {
            this.focusId = bridge.spawnCore(this.focusId, mod.size)
        } else if (g === 'ENT_RELEASE') {
            this.focusId = bridge.releaseFocus(this.focusId, mod.size)
        } else if (g === 'ENT_FOCUS') {
            const sel = this.stack.length > 0 ? this.stack.pop()! : 1
            this.focusId = bridge.selectFocus(this.focusId, sel)
        } else if (g === 'ENT_HOME') {
            this.focusId = 0
        } else if (g === 'PHY_FORCE') {
            const hasAngle = this.stack.length > 0
            const angle = hasAngle ? this.stack.pop()! : 0
            bridge.applyForce(this.focusId, angle, 15 * mod.size, hasAngle)
        } else if (g === 'PHY_HEAT') {
            const val = this.stack.length > 0 ? this.stack.pop()! : 1
            bridge.applyHeat(this.focusId, val * 45)
        } else if (g === 'PHY_CHARGE') {
            const val = this.stack.length > 0 ? this.stack.pop()! : 1
            bridge.applyCharge(this.focusId, val * 55)
        } else if (g === 'PHY_SOLID') {
            const val = this.stack.length > 0 ? this.stack.pop()! : 1
            bridge.applyDensity(this.focusId, val * 0.8)
        } else if (g === 'SEN_ANGLE') {
            this.pushVal(bridge.getFocus(this.focusId).nearestEnemyAngle)
        } else if (g === 'SEN_DIST') {
            this.pushVal(bridge.getFocus(this.focusId).nearestEnemyDist)
        } else if (g === 'SEN_LIFE') {
            this.pushVal(bridge.getFocus(this.focusId).vitality)
        } else if (g === 'SEN_TOUCH') {
            this.pushVal(bridge.consumeContacts(this.focusId))
        } else if (g === 'SEN_COUNT') {
            this.pushVal(bridge.getFocus(this.focusId).nearbyEnemyCount)
        } else if (g === 'OP_PUSH') {
            this.pushVal(1)
        } else if (g === 'OP_DUP') {
            if (this.stack.length >= 1) this.pushVal(this.stack[this.stack.length - 1])
        } else if (g === 'OP_SWAP') {
            if (this.stack.length >= 2) {
                const b = this.stack.pop()!
                const a = this.stack.pop()!
                this.pushVal(b)
                this.pushVal(a)
            }
        } else if (g === 'OP_ADD') {
            if (this.stack.length >= 2) {
                const b = this.stack.pop()!
                const a = this.stack.pop()!
                this.pushVal(a + b)
            }
        } else if (g === 'OP_SUB') {
            if (this.stack.length >= 2) {
                const b = this.stack.pop()!
                const a = this.stack.pop()!
                this.pushVal(a - b)
            } else if (this.stack.length === 1) {
                this.pushVal(-this.stack.pop()!)
            }
        } else if (g === 'OP_MUL') {
            if (this.stack.length >= 2) {
                const b = this.stack.pop()!
                const a = this.stack.pop()!
                this.pushVal(a * b)
            }
        } else if (g === 'OP_POP') {
            if (this.stack.length >= 1) this.stack.pop()
        } else if (g === 'OP_MEM') {
            if (this.stack.length >= 1) {
                const addr = Math.trunc(this.stack.pop()!)
                if (addr >= 0) {
                    this.pushVal(this.mem.get(addr) ?? 0)
                } else if (this.stack.length >= 1) {
                    this.mem.set(-addr, this.stack.pop()!)
                }
            }
        }
        if (mod.isEntity || mod.isPhysics) {
            const snap = bridge.getFocus(this.focusId)
            this.lastAction = {
                glyph: g,
                focusKind: snap.kind,
                heat: Math.round(snap.heat),
                charge: Math.round(snap.charge),
                density: Number(snap.density.toFixed(1)),
                size: mod.size
            }
        }
    }
    private pushVal(val: number): void {
        this.stack.push(val)
        if (this.stack.length > 256) this.stack.shift()
    }
}
