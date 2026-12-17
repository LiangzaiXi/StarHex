import type { CompiledFork, CompiledMotif, CompiledSpell, CompiledWire, FocusSnapshot, GlyphId, HexEdge, HexPoint, LastActionLog, SlotKey, SparkVisual, SpellData, TurnCode, WorldBridge } from './types'
import { canonicalEdge, edgeKey, GLYPH_MAP, hexDir, hexKey, hexToCartesian, relativeTurn, TURN_GLYPH_MAP } from './glyphs'
export { hexDir, hexKey }
interface RouteDecision {
    kind: 'dead' | 'step' | 'steer' | 'fork'
    nextKey?: string
    nextDir?: number
    turnCode?: TurnCode
    leftKey?: string
    leftDir?: number
    rightKey?: string
    rightDir?: number
}
function dirDistance(a: number, b: number): number {
    const diff = (b - a + 6) % 6
    return Math.min(diff, 6 - diff)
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
function makeMotifId(glyph: GlyphId, edgeKeys: string[]): string {
    return `${glyph}:${[...edgeKeys].sort().join(';')}`
}
function decideRoute(adj: Map<string, string[]>, vertexCoords: Map<string, HexPoint>, curKey: string, heading: number, steer: -1 | 0 | 1): RouteDecision {
    const curPt = vertexCoords.get(curKey)
    if (!curPt) return { kind: 'dead' }
    const cands = new Map<TurnCode, { key: string; dir: number }>()
    for (const nk of adj.get(curKey) ?? []) {
        const nPt = vertexCoords.get(nk)
        if (!nPt) continue
        const nd = hexDir(curPt, nPt)
        if (nd === -1) continue
        const rt = relativeTurn(heading, nd)
        if (rt === 'B') continue
        cands.set(rt, { key: nk, dir: nd })
    }
    if (cands.size === 0) return { kind: 'dead' }
    if (cands.size === 1) {
        const [tc, info] = cands.entries().next().value as [TurnCode, { key: string; dir: number }]
        return { kind: 'step', nextKey: info.key, nextDir: info.dir, turnCode: tc }
    }
    if (steer < 0) {
        const pick = cands.get('L') ?? cands.get('SL')
        const tc: TurnCode | null = cands.has('L') ? 'L' : (cands.has('SL') ? 'SL' : null)
        if (pick && tc) {
            return { kind: 'steer', nextKey: pick.key, nextDir: pick.dir, turnCode: tc }
        }
    } else if (steer > 0) {
        const pick = cands.get('R') ?? cands.get('SR')
        const tc: TurnCode | null = cands.has('R') ? 'R' : (cands.has('SR') ? 'SR' : null)
        if (pick && tc) {
            return { kind: 'steer', nextKey: pick.key, nextDir: pick.dir, turnCode: tc }
        }
    }
    const straight = cands.get('F')
    if (straight) {
        return { kind: 'step', nextKey: straight.key, nextDir: straight.dir, turnCode: 'F' }
    }
    const left = cands.get('L')
    const right = cands.get('R')
    if (left && right) {
        return { kind: 'fork', leftKey: left.key, leftDir: left.dir, rightKey: right.key, rightDir: right.dir }
    }
    if (left) return { kind: 'step', nextKey: left.key, nextDir: left.dir, turnCode: 'L' }
    if (right) return { kind: 'step', nextKey: right.key, nextDir: right.dir, turnCode: 'R' }
    const sLeft = cands.get('SL')
    const sRight = cands.get('SR')
    if (sLeft && sRight) {
        return { kind: 'fork', leftKey: sLeft.key, leftDir: sLeft.dir, rightKey: sRight.key, rightDir: sRight.dir }
    }
    if (sLeft) return { kind: 'step', nextKey: sLeft.key, nextDir: sLeft.dir, turnCode: 'SL' }
    if (sRight) return { kind: 'step', nextKey: sRight.key, nextDir: sRight.dir, turnCode: 'SR' }
    return { kind: 'dead' }
}
function pickStartStep(adj: Map<string, string[]>, vertexCoords: Map<string, HexPoint>, startKey: string, prefDir: number): RouteDecision {
    const dec = decideRoute(adj, vertexCoords, startKey, prefDir, 0)
    if (dec.kind !== 'dead') return dec
    const startPt = vertexCoords.get(startKey)
    if (!startPt) return { kind: 'dead' }
    const nbrs = adj.get(startKey) ?? []
    if (nbrs.length === 0) return { kind: 'dead' }
    let bestKey = ''
    let bestDir = 0
    let bestDist = Infinity
    for (const nk of nbrs) {
        const nPt = vertexCoords.get(nk)
        if (!nPt) continue
        const d = hexDir(startPt, nPt)
        if (d === -1) continue
        const dist = dirDistance(prefDir, d)
        if (dist < bestDist || (dist === bestDist && d < bestDir)) {
            bestDist = dist
            bestDir = d
            bestKey = nk
        }
    }
    if (!bestKey) return { kind: 'dead' }
    return { kind: 'step', nextKey: bestKey, nextDir: bestDir, turnCode: 'F' }
}
export function compileSpell(spell: SpellData): CompiledSpell {
    const edgeMap = new Map<string, HexEdge>()
    const vertexCoords = new Map<string, HexPoint>()
    const adj = new Map<string, string[]>()
    for (const raw of spell.edges) {
        if (hexDir(raw[0], raw[1]) === -1) continue
        const e = canonicalEdge(raw[0], raw[1])
        const ek = edgeKey(e[0], e[1])
        if (edgeMap.has(ek)) continue
        edgeMap.set(ek, e)
        const ak = hexKey(e[0][0], e[0][1])
        const bk = hexKey(e[1][0], e[1][1])
        vertexCoords.set(ak, e[0])
        vertexCoords.set(bk, e[1])
        if (!adj.has(ak)) adj.set(ak, [])
        if (!adj.has(bk)) adj.set(bk, [])
        adj.get(ak)!.push(bk)
        adj.get(bk)!.push(ak)
    }
    const edgeSet = new Set(edgeMap.keys())
    const allVerts = Array.from(vertexCoords.values()).sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]))
    const wireList: CompiledWire[] = []
    const wireMap = new Map<string, CompiledWire>()
    for (const [ek, e] of edgeMap) {
        const w: CompiledWire = {
            key: ek,
            a: e[0],
            b: e[1],
            aKey: hexKey(e[0][0], e[0][1]),
            bKey: hexKey(e[1][0], e[1][1]),
            reachable: false,
            isRightBranch: false
        }
        wireList.push(w)
        wireMap.set(ek, w)
    }
    const startCand = spell.start ? hexKey(spell.start[0], spell.start[1]) : null
    const startKey = startCand && vertexCoords.has(startCand) ? startCand : (allVerts[0] ? hexKey(allVerts[0][0], allVerts[0][1]) : null)
    const prefDir = ((spell.startDir ?? 0) % 6 + 6) % 6
    const motifs: CompiledMotif[] = []
    const motifSet = new Set<string>()
    const forks: CompiledFork[] = []
    const forkMap = new Map<string, CompiledFork>()
    let startNextPt: HexPoint | null = null
    let hasLoop = false
    if (startKey) {
        const firstDec = pickStartStep(adj, vertexCoords, startKey, prefDir)
        if (firstDec.kind !== 'dead') {
            const startPt = vertexCoords.get(startKey)!
            if (firstDec.kind === 'step' && firstDec.nextKey) {
                startNextPt = vertexCoords.get(firstDec.nextKey) ?? null
            } else if (firstDec.kind === 'fork' && firstDec.leftKey) {
                startNextPt = vertexCoords.get(firstDec.leftKey) ?? null
            }
            interface TraceNode {
                vk: string
                dir: number
                firstTurn: TurnCode | null
                firstFromPt: HexPoint | null
                firstEdge: HexEdge | null
                firstEdgeKey: string | null
                steer: -1 | 0 | 1
                isStart: boolean
            }
            const makeSid = (n: TraceNode): string => `${n.vk}|${n.dir}|${n.firstTurn ?? '_'}|${n.steer}|${n.isStart ? 1 : 0}`
            const visited = new Set<string>()
            const graph = new Map<string, Set<string>>()
            const addGraphEdge = (u: string, v: string): void => {
                if (!graph.has(u)) graph.set(u, new Set())
                graph.get(u)!.add(v)
            }
            const queue: TraceNode[] = [{
                vk: startKey,
                dir: prefDir,
                firstTurn: null,
                firstFromPt: null,
                firstEdge: null,
                firstEdgeKey: null,
                steer: 0,
                isStart: true
            }]
            let guard = 0
            while (queue.length > 0 && guard < 4200) {
                guard++
                const cur = queue.shift()!
                const sid = makeSid(cur)
                if (visited.has(sid)) continue
                visited.add(sid)
                const curPt = vertexCoords.get(cur.vk) ?? startPt
                const dec = cur.isStart ? pickStartStep(adj, vertexCoords, cur.vk, cur.dir) : decideRoute(adj, vertexCoords, cur.vk, cur.dir, cur.steer)
                if (dec.kind === 'dead') continue
                if (dec.kind === 'fork') {
                    const lPt = vertexCoords.get(dec.leftKey!)!
                    const rPt = vertexCoords.get(dec.rightKey!)!
                    const lEk = edgeKey(curPt, lPt)
                    const rEk = edgeKey(curPt, rPt)
                    const lw = wireMap.get(lEk)
                    const rw = wireMap.get(rEk)
                    if (lw) lw.reachable = true
                    if (rw) {
                        rw.reachable = true
                        rw.isRightBranch = true
                    }
                    if (!forkMap.has(cur.vk)) {
                        const fk: CompiledFork = { vertexKey: cur.vk, pt: curPt, leftEdgeKey: lEk, rightEdgeKey: rEk, kind: 'sym' }
                        forkMap.set(cur.vk, fk)
                        forks.push(fk)
                    }
                    const leftNode: TraceNode = { vk: dec.leftKey!, dir: dec.leftDir!, firstTurn: null, firstFromPt: null, firstEdge: null, firstEdgeKey: null, steer: cur.steer, isStart: false }
                    const rightNode: TraceNode = { vk: dec.rightKey!, dir: dec.rightDir!, firstTurn: null, firstFromPt: null, firstEdge: null, firstEdgeKey: null, steer: cur.steer, isStart: false }
                    addGraphEdge(sid, makeSid(leftNode))
                    addGraphEdge(sid, makeSid(rightNode))
                    queue.push(leftNode, rightNode)
                    continue
                }
                if (dec.kind === 'steer') {
                    const nPt = vertexCoords.get(dec.nextKey!)!
                    const ek = edgeKey(curPt, nPt)
                    const w = wireMap.get(ek)
                    if (w) w.reachable = true
                    const defDec = decideRoute(adj, vertexCoords, cur.vk, cur.dir, 0)
                    const otherKey = defDec.nextKey ?? dec.nextKey!
                    const otherPt = vertexCoords.get(otherKey)!
                    const otherEk = edgeKey(curPt, otherPt)
                    if (!forkMap.has(cur.vk)) {
                        const fk: CompiledFork = { vertexKey: cur.vk, pt: curPt, leftEdgeKey: ek, rightEdgeKey: otherEk, kind: 'steer' }
                        forkMap.set(cur.vk, fk)
                        forks.push(fk)
                    }
                    const nextNode: TraceNode = { vk: dec.nextKey!, dir: dec.nextDir!, firstTurn: null, firstFromPt: null, firstEdge: null, firstEdgeKey: null, steer: 0, isStart: false }
                    addGraphEdge(sid, makeSid(nextNode))
                    queue.push(nextNode)
                    continue
                }
                const nPt = vertexCoords.get(dec.nextKey!)!
                const edge = canonicalEdge(curPt, nPt)
                const ek = edgeKey(curPt, nPt)
                const w = wireMap.get(ek)
                if (w) w.reachable = true
                if (cur.firstTurn === null) {
                    const nextNode: TraceNode = {
                        vk: dec.nextKey!,
                        dir: dec.nextDir!,
                        firstTurn: dec.turnCode!,
                        firstFromPt: curPt,
                        firstEdge: edge,
                        firstEdgeKey: ek,
                        steer: cur.steer,
                        isStart: false
                    }
                    addGraphEdge(sid, makeSid(nextNode))
                    queue.push(nextNode)
                } else {
                    const tKey = `${cur.firstTurn}-${dec.turnCode!}`
                    const gid = TURN_GLYPH_MAP[tKey]
                    let nextSteer = cur.steer
                    if (gid) {
                        const eKeys = [cur.firstEdgeKey!, ek]
                        const mid = makeMotifId(gid, eKeys)
                        if (!motifSet.has(mid)) {
                            motifSet.add(mid)
                            const mPts = [cur.firstFromPt!, curPt, nPt]
                            motifs.push({
                                id: mid,
                                glyph: gid,
                                category: GLYPH_MAP[gid].category,
                                points: mPts,
                                edges: [cur.firstEdge!, edge],
                                edgeKeys: new Set(eKeys),
                                centroid: computeCentroid(mPts),
                                triggerPt: nPt
                            })
                        }
                        if (gid === 'CTL_LEFT') nextSteer = -1
                        else if (gid === 'CTL_RIGHT') nextSteer = 1
                    }
                    const nextNode: TraceNode = {
                        vk: dec.nextKey!,
                        dir: dec.nextDir!,
                        firstTurn: null,
                        firstFromPt: null,
                        firstEdge: null,
                        firstEdgeKey: null,
                        steer: nextSteer,
                        isStart: false
                    }
                    addGraphEdge(sid, makeSid(nextNode))
                    queue.push(nextNode)
                }
            }
            const color = new Map<string, number>()
            const dfs = (u: string): boolean => {
                color.set(u, 1)
                for (const v of graph.get(u) ?? []) {
                    const c = color.get(v) ?? 0
                    if (c === 1) return true
                    if (c === 0 && dfs(v)) return true
                }
                color.set(u, 2)
                return false
            }
            for (const u of graph.keys()) {
                if ((color.get(u) ?? 0) === 0 && dfs(u)) {
                    hasLoop = true
                    break
                }
            }
        }
    }
    let inkCost = 0
    for (const m of motifs) inkCost += GLYPH_MAP[m.glyph].ink
    for (const w of wireList) {
        if (w.reachable) inkCost += 1
    }
    return {
        startKey,
        startDir: prefDir,
        startNextPt,
        motifs,
        forks,
        wires: wireList,
        adj,
        vertexCoords,
        edgeSet,
        hasLoop,
        inkCost
    }
}
export function hasSpellLoop(spell: CompiledSpell): boolean {
    return spell.hasLoop
}
interface PreviewCore {
    id: number
    parentFocusId: number
    distToEnemy: number
    speed: number
    vitality: number
    contacts: number
    hitOnce: boolean
    heat: number
    charge: number
    density: number
    vital: number
    timeScale: number
    alive: boolean
}
export class PreviewWorldBridge implements WorldBridge {
    private nextId: number
    private wizardHeat: number
    private wizardCharge: number
    private wizardDensity: number
    private wizardVital: number
    private wizardTimeScale: number
    private wizardContacts: number
    private enemyVitality: number
    private enemyHeat: number
    private enemyCharge: number
    private enemyDensity: number
    private enemyVital: number
    private enemyTimeScale: number
    private enemyContacts: number
    private cores: Map<number, PreviewCore>
    constructor() {
        this.nextId = 1
        this.wizardHeat = 0
        this.wizardCharge = 0
        this.wizardDensity = 0
        this.wizardVital = 0
        this.wizardTimeScale = 0
        this.wizardContacts = 0
        this.enemyVitality = 60
        this.enemyHeat = 0
        this.enemyCharge = 0
        this.enemyDensity = 0
        this.enemyVital = 0
        this.enemyTimeScale = 0
        this.enemyContacts = 0
        this.cores = new Map()
    }
    reset(): void {
        this.nextId = 1
        this.wizardHeat = 0
        this.wizardCharge = 0
        this.wizardDensity = 0
        this.wizardVital = 0
        this.wizardTimeScale = 0
        this.wizardContacts = 0
        this.enemyVitality = 60
        this.enemyHeat = 0
        this.enemyCharge = 0
        this.enemyDensity = 0
        this.enemyVital = 0
        this.enemyTimeScale = 0
        this.enemyContacts = 0
        this.cores.clear()
    }
    tick(dt: number): void {
        this.wizardTimeScale *= Math.exp(-0.22 * dt)
        for (const c of this.cores.values()) {
            if (!c.alive) continue
            c.vitality = Math.max(0, c.vitality - dt)
            if (c.speed > 0.2) {
                c.distToEnemy = Math.max(0, c.distToEnemy - c.speed * dt)
                if (!c.hitOnce && c.distToEnemy <= 0.8) {
                    c.hitOnce = true
                    c.contacts += 1
                    c.speed *= 0.72
                }
            }
            if (c.vitality <= 0) c.alive = false
        }
    }
    getWizardTimeRate(): number {
        return Math.max(0.45, Math.min(2.0, 1 + this.wizardTimeScale * 0.65))
    }
    getFocus(focusId: number): FocusSnapshot {
        if (focusId < 0) {
            return {
                id: -1,
                kind: 'enemy',
                alive: this.enemyVitality > 0,
                nearestEnemyAngle: 0.72,
                nearestEnemyDist: 0,
                nearbyEnemyCount: 3,
                aimAngle: 0,
                moveAngle: 0,
                angleToWizard: Math.PI,
                vitality: Number(this.enemyVitality.toFixed(1)),
                contacts: this.enemyContacts,
                heat: this.enemyHeat,
                charge: this.enemyCharge,
                density: this.enemyDensity,
                vital: this.enemyVital,
                timeScale: this.enemyTimeScale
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
                angleToWizard: Math.PI,
                vitality: core.alive ? Number(core.vitality.toFixed(2)) : 0,
                contacts: core.contacts,
                heat: core.heat,
                charge: core.charge,
                density: core.density,
                vital: core.vital,
                timeScale: core.timeScale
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
            angleToWizard: 0,
            vitality: 85,
            contacts: this.wizardContacts,
            heat: this.wizardHeat,
            charge: this.wizardCharge,
            density: this.wizardDensity,
            vital: this.wizardVital,
            timeScale: this.wizardTimeScale
        }
    }
    consumeContacts(focusId: number): number {
        if (focusId < 0) {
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
    spawnCore(fromFocusId: number, size: number): number {
        const id = this.nextId++
        this.cores.set(id, {
            id,
            parentFocusId: fromFocusId,
            distToEnemy: 6.5,
            speed: 0,
            vitality: 3.2 + size * 0.8,
            contacts: 0,
            hitOnce: false,
            heat: 0,
            charge: 0,
            density: 0,
            vital: 0,
            timeScale: 0,
            alive: true
        })
        return id
    }
    selectFocus(_fromFocusId: number, selector: number): number {
        const sel = Math.round(selector)
        if (sel === 0) return 0
        if (sel > 0) {
            const exact = this.cores.get(sel)
            return exact ? exact.id : 0
        }
        if (sel === -1) return -1
        let latest = 0
        for (const c of this.cores.values()) {
            if (c.alive) latest = c.id
        }
        return latest
    }
    applyForce(focusId: number, _angle: number, strength: number, _hasExplicitAngle: boolean): void {
        const core = this.cores.get(focusId)
        if (core && core.alive) {
            core.speed = Math.min(28, core.speed + strength * 0.9)
            if (core.density <= 0.25 && core.speed >= 21.5) {
                core.alive = false
                core.vitality = 0
            }
        }
    }
    applyHeat(focusId: number, delta: number): void {
        if (focusId < 0) {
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
        if (focusId < 0) {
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
        if (focusId < 0) {
            this.enemyDensity = Math.max(-1.5, Math.min(3, this.enemyDensity + delta))
            return
        }
        const core = this.cores.get(focusId)
        if (core && core.alive) {
            core.density = Math.max(-1.5, Math.min(3, core.density + delta))
        } else {
            this.wizardDensity = Math.max(-1.5, Math.min(3, this.wizardDensity + delta))
        }
    }
    applyVital(focusId: number, delta: number): void {
        if (focusId < 0) {
            this.enemyVital = Math.max(-100, Math.min(100, this.enemyVital + delta))
            return
        }
        const core = this.cores.get(focusId)
        if (core && core.alive) {
            core.vital = Math.max(-100, Math.min(100, core.vital + delta))
        } else {
            this.wizardVital = Math.max(-100, Math.min(100, this.wizardVital + delta))
        }
    }
    applyTime(focusId: number, delta: number): void {
        if (focusId < 0) {
            this.enemyTimeScale = Math.max(-0.8, Math.min(1.0, this.enemyTimeScale + delta))
            return
        }
        const core = this.cores.get(focusId)
        if (core && core.alive) {
            core.timeScale = Math.max(-1.0, Math.min(1.4, core.timeScale + delta))
        } else {
            this.wizardTimeScale = Math.max(-0.6, Math.min(1.5, this.wizardTimeScale + delta))
        }
    }
    releaseFocus(focusId: number, _power: number): number {
        const core = this.cores.get(focusId)
        if (core) {
            core.alive = false
            core.vitality = 0
            const p = this.cores.get(core.parentFocusId)
            return p && p.alive ? p.id : 0
        }
        return 0
    }
}
interface ActiveStep {
    fromKey: string
    toKey: string
    fromPt: HexPoint
    toPt: HexPoint
    dir: number
    turnCode: TurnCode
    edgeKeyStr: string
    isBranchHop: boolean
    progress: number
}
interface PendingCommit {
    glyph: GlyphId
    motifId: string
    pt: HexPoint
    manaNeed: number
    vk: string
    dir: number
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
    usedFork: boolean
    usedSteer: boolean
    steer: -1 | 0 | 1
    private initialized: boolean
    private activeStep: ActiveStep | null
    private pendingCommit: PendingCommit | null
    private firstTurn: TurnCode | null
    private firstEdgeKey: string | null
    constructor(slot: SlotKey, spell: CompiledSpell, edgesPerSec = 18) {
        this.slot = slot
        this.spell = spell
        this.edgesPerSec = edgesPerSec
        this.focusId = 0
        this.maxMana = 100
        this.mana = 100
        this.manaRegen = 44
        this.stack = []
        this.mem = new Map()
        this.lastAction = null
        this.executedGlyphs = new Set()
        this.usedFork = false
        this.usedSteer = false
        this.steer = 0
        this.initialized = false
        this.activeStep = null
        this.pendingCommit = null
        this.firstTurn = null
        this.firstEdgeKey = null
        this.active = Boolean(spell.startKey && spell.startNextPt)
    }
    getSparkStates(): SparkVisual[] {
        if (!this.active) return []
        if (this.pendingCommit) {
            return [{ from: this.pendingCommit.pt, to: this.pendingCommit.pt, progress: 0.5 }]
        }
        if (!this.activeStep) return []
        return [{
            from: this.activeStep.fromPt,
            to: this.activeStep.toPt,
            progress: Math.min(1, Math.max(0, this.activeStep.progress))
        }]
    }
    init(bridge: WorldBridge, onPulse?: (id: string, pt: HexPoint) => void): void {
        if (this.initialized || !this.active || !this.spell.startKey) return
        this.initialized = true
        const dec = pickStartStep(this.spell.adj, this.spell.vertexCoords, this.spell.startKey, this.spell.startDir)
        this.applyDecision(this.spell.startKey, dec, bridge, onPulse)
    }
    step(dt: number, bridge: WorldBridge, onPulse?: (id: string, pt: HexPoint) => void): void {
        if (!this.active) return
        const effDt = dt * bridge.getWizardTimeRate()
        this.mana = Math.min(this.maxMana, this.mana + this.manaRegen * effDt)
        if (!this.initialized) {
            this.init(bridge, onPulse)
            if (!this.active) return
        }
        if (this.pendingCommit) {
            if (this.mana < this.pendingCommit.manaNeed) return
            const pend = this.pendingCommit
            this.pendingCommit = null
            this.mana = Math.max(0, this.mana - pend.manaNeed)
            this.executeGlyph(pend.glyph, pend.motifId, pend.pt, bridge, onPulse)
            this.advanceFromVertex(pend.vk, pend.dir, bridge, onPulse)
            if (!this.active) return
        }
        let rem = effDt * this.edgesPerSec
        let guard = 0
        while (this.active && this.activeStep && !this.pendingCommit && rem > 0 && guard < 24) {
            guard++
            const need = 1 - this.activeStep.progress
            if (rem >= need) {
                rem -= need
                const finished = this.activeStep
                this.activeStep = null
                this.arriveAtVertex(finished, bridge, onPulse)
            } else {
                this.activeStep.progress += rem
                rem = 0
            }
        }
    }
    stepOnce(bridge: WorldBridge, onPulse?: (id: string, pt: HexPoint) => void): void {
        if (!this.active) return
        this.mana = this.maxMana
        if (!this.initialized) {
            this.init(bridge, onPulse)
            return
        }
        if (this.pendingCommit) {
            const pend = this.pendingCommit
            this.pendingCommit = null
            this.executeGlyph(pend.glyph, pend.motifId, pend.pt, bridge, onPulse)
            this.advanceFromVertex(pend.vk, pend.dir, bridge, onPulse)
            return
        }
        if (!this.activeStep) {
            this.active = false
            return
        }
        const finished = this.activeStep
        this.activeStep = null
        this.arriveAtVertex(finished, bridge, onPulse)
    }
    private arriveAtVertex(finished: ActiveStep, bridge: WorldBridge, onPulse?: (id: string, pt: HexPoint) => void): void {
        if (finished.isBranchHop) {
            this.firstTurn = null
            this.firstEdgeKey = null
            this.advanceFromVertex(finished.toKey, finished.dir, bridge, onPulse)
            return
        }
        if (this.firstTurn === null) {
            this.firstTurn = finished.turnCode
            this.firstEdgeKey = finished.edgeKeyStr
            this.advanceFromVertex(finished.toKey, finished.dir, bridge, onPulse)
            return
        }
        const tKey = `${this.firstTurn}-${finished.turnCode}`
        const gid = TURN_GLYPH_MAP[tKey]
        const eKeys = [this.firstEdgeKey!, finished.edgeKeyStr]
        this.firstTurn = null
        this.firstEdgeKey = null
        if (gid) {
            const cost = Math.min(this.maxMana, GLYPH_MAP[gid].manaCost)
            const motifId = makeMotifId(gid, eKeys)
            if (cost > 0 && this.mana < cost) {
                this.pendingCommit = {
                    glyph: gid,
                    motifId,
                    pt: finished.toPt,
                    manaNeed: cost,
                    vk: finished.toKey,
                    dir: finished.dir
                }
                return
            }
            this.mana = Math.max(0, this.mana - cost)
            this.executeGlyph(gid, motifId, finished.toPt, bridge, onPulse)
        }
        this.advanceFromVertex(finished.toKey, finished.dir, bridge, onPulse)
    }
    private advanceFromVertex(vk: string, dir: number, bridge: WorldBridge, onPulse?: (id: string, pt: HexPoint) => void): void {
        const dec = decideRoute(this.spell.adj, this.spell.vertexCoords, vk, dir, this.steer)
        this.applyDecision(vk, dec, bridge, onPulse)
    }
    private applyDecision(vk: string, dec: RouteDecision, _bridge: WorldBridge, onPulse?: (id: string, pt: HexPoint) => void): void {
        if (dec.kind === 'dead') {
            this.active = false
            return
        }
        const fromPt = this.spell.vertexCoords.get(vk)!
        if (dec.kind === 'fork') {
            this.usedFork = true
            this.firstTurn = null
            this.firstEdgeKey = null
            if (onPulse) onPulse(`fork:${vk}`, fromPt)
            const val = this.stack.length > 0 ? this.stack.pop()! : 0
            const nextKey = val > 0 ? dec.leftKey! : dec.rightKey!
            const nextDir = val > 0 ? dec.leftDir! : dec.rightDir!
            const toPt = this.spell.vertexCoords.get(nextKey)!
            this.activeStep = {
                fromKey: vk,
                toKey: nextKey,
                fromPt,
                toPt,
                dir: nextDir,
                turnCode: 'F',
                edgeKeyStr: edgeKey(fromPt, toPt),
                isBranchHop: true,
                progress: 0
            }
            return
        }
        if (dec.kind === 'steer') {
            this.usedSteer = true
            this.steer = 0
            this.firstTurn = null
            this.firstEdgeKey = null
            if (onPulse) onPulse(`fork:${vk}`, fromPt)
            const toPt = this.spell.vertexCoords.get(dec.nextKey!)!
            this.activeStep = {
                fromKey: vk,
                toKey: dec.nextKey!,
                fromPt,
                toPt,
                dir: dec.nextDir!,
                turnCode: dec.turnCode!,
                edgeKeyStr: edgeKey(fromPt, toPt),
                isBranchHop: true,
                progress: 0
            }
            return
        }
        const toPt = this.spell.vertexCoords.get(dec.nextKey!)!
        this.activeStep = {
            fromKey: vk,
            toKey: dec.nextKey!,
            fromPt,
            toPt,
            dir: dec.nextDir!,
            turnCode: dec.turnCode!,
            edgeKeyStr: edgeKey(fromPt, toPt),
            isBranchHop: false,
            progress: 0
        }
    }
    private executeGlyph(g: GlyphId, motifId: string, pt: HexPoint, bridge: WorldBridge, onPulse?: (id: string, pt: HexPoint) => void): void {
        this.executedGlyphs.add(g)
        if (onPulse) onPulse(motifId, pt)
        if (g === 'ENT_CORE') {
            this.focusId = bridge.spawnCore(this.focusId, 1)
        } else if (g === 'ENT_RELEASE') {
            const power = this.stack.length > 0 ? this.stack.pop()! : 1
            this.focusId = bridge.releaseFocus(this.focusId, power)
        } else if (g === 'ENT_FOCUS') {
            const sel = this.stack.length > 0 ? this.stack.pop()! : 0
            this.focusId = bridge.selectFocus(this.focusId, sel)
        } else if (g === 'PHY_FORCE') {
            const hasAngle = this.stack.length > 0
            const angle = hasAngle ? this.stack.pop()! : 0
            bridge.applyForce(this.focusId, angle, 15, hasAngle)
        } else if (g === 'PHY_HEAT') {
            const val = this.stack.length > 0 ? this.stack.pop()! : 1
            bridge.applyHeat(this.focusId, val * 45)
        } else if (g === 'PHY_CHARGE') {
            const val = this.stack.length > 0 ? this.stack.pop()! : 1
            bridge.applyCharge(this.focusId, val * 55)
        } else if (g === 'PHY_SOLID') {
            const val = this.stack.length > 0 ? this.stack.pop()! : 1
            bridge.applyDensity(this.focusId, val * 0.8)
        } else if (g === 'PHY_VITAL') {
            const val = this.stack.length > 0 ? this.stack.pop()! : 1
            bridge.applyVital(this.focusId, val * 45)
        } else if (g === 'PHY_TIME') {
            const val = this.stack.length > 0 ? this.stack.pop()! : 1
            bridge.applyTime(this.focusId, val * 0.65)
        } else if (g === 'CTL_LEFT') {
            this.steer = -1
        } else if (g === 'CTL_RIGHT') {
            this.steer = 1
        } else if (g === 'SEN_ANGLE') {
            const mode = this.stack.length > 0 ? this.stack.pop()! : 0
            const snap = bridge.getFocus(this.focusId)
            if (mode > 0) this.pushVal(snap.aimAngle)
            else if (mode < 0) this.pushVal(snap.angleToWizard)
            else this.pushVal(snap.nearestEnemyAngle)
        } else if (g === 'SEN_TOUCH') {
            this.pushVal(bridge.consumeContacts(this.focusId))
        } else if (g === 'SEN_SCAN') {
            const mode = this.stack.length > 0 ? Math.round(this.stack.pop()!) : 0
            const snap = bridge.getFocus(this.focusId)
            if (mode === 1) this.pushVal(snap.nearestEnemyDist)
            else if (mode === 2) this.pushVal(snap.nearbyEnemyCount)
            else if (mode === 3) this.pushVal(snap.id)
            else if (mode === 4) this.pushVal(snap.moveAngle)
            else this.pushVal(snap.vitality)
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
            } else if (this.stack.length === 1) {
                this.pushVal(this.stack.pop()! * 0.5)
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
        const cat = GLYPH_MAP[g].category
        if (cat === 'entity' || cat === 'physics') {
            const snap = bridge.getFocus(this.focusId)
            this.lastAction = {
                glyph: g,
                focusKind: snap.kind,
                heat: Math.round(snap.heat),
                charge: Math.round(snap.charge),
                density: Number(snap.density.toFixed(1)),
                vital: Math.round(snap.vital),
                timeScale: Number(snap.timeScale.toFixed(1)),
                size: 1
            }
        }
    }
    private pushVal(val: number): void {
        this.stack.push(val)
        if (this.stack.length > 256) this.stack.shift()
    }
}
