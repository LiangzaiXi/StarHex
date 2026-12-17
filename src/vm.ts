import type { CompiledFork, CompiledMotif, CompiledSpell, CompiledWire, FocusSnapshot, GlyphId, HexEdge, HexPoint, LastActionLog, SlotKey, SparkVisual, SpellData, TurnCode, WorldBridge } from './types'
import { canonicalEdge, edgeKey, GLYPH_MAP, hexDir, hexKey, hexToCartesian, relativeTurn, TURN_GLYPH_MAP } from './glyphs'
export { hexDir, hexKey }
interface RouteDecision {
    kind: 'dead' | 'straight' | 'turn' | 'fork'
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
function pickStartEdge(adj: Map<string, string[]>, vertexCoords: Map<string, HexPoint>, startKey: string, prefDir: number): { nextKey: string; dir: number } | null {
    const startPt = vertexCoords.get(startKey)
    if (!startPt) return null
    const nbrs = adj.get(startKey) ?? []
    if (nbrs.length === 0) return null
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
    return bestKey ? { nextKey: bestKey, dir: bestDir } : null
}
function decideRoute(adj: Map<string, string[]>, vertexCoords: Map<string, HexPoint>, curKey: string, heading: number): RouteDecision {
    const curPt = vertexCoords.get(curKey)
    if (!curPt) return { kind: 'dead' }
    const cands = new Map<'F' | TurnCode, { key: string; dir: number }>()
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
    const straight = cands.get('F')
    if (straight) {
        return { kind: 'straight', nextKey: straight.key, nextDir: straight.dir }
    }
    const left = cands.get('L')
    const right = cands.get('R')
    if (left && right) {
        return { kind: 'fork', leftKey: left.key, leftDir: left.dir, rightKey: right.key, rightDir: right.dir }
    }
    if (left) return { kind: 'turn', nextKey: left.key, nextDir: left.dir, turnCode: 'L' }
    if (right) return { kind: 'turn', nextKey: right.key, nextDir: right.dir, turnCode: 'R' }
    const sLeft = cands.get('SL')
    const sRight = cands.get('SR')
    if (sLeft && sRight) {
        return { kind: 'fork', leftKey: sLeft.key, leftDir: sLeft.dir, rightKey: sRight.key, rightDir: sRight.dir }
    }
    if (sLeft) return { kind: 'turn', nextKey: sLeft.key, nextDir: sLeft.dir, turnCode: 'SL' }
    if (sRight) return { kind: 'turn', nextKey: sRight.key, nextDir: sRight.dir, turnCode: 'SR' }
    return { kind: 'dead' }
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
    const forkSet = new Set<string>()
    let resolvedStartDir = prefDir
    let startNextPt: HexPoint | null = null
    let hasLoop = false
    if (startKey) {
        const first = pickStartEdge(adj, vertexCoords, startKey, prefDir)
        if (first) {
            resolvedStartDir = first.dir
            startNextPt = vertexCoords.get(first.nextKey) ?? null
            const firstEk = edgeKey(vertexCoords.get(startKey)!, vertexCoords.get(first.nextKey)!)
            const firstWire = wireMap.get(firstEk)
            if (firstWire) firstWire.reachable = true
            interface TraceNode {
                vk: string
                dir: number
                turns: TurnCode[]
                points: HexPoint[]
                edges: HexEdge[]
                edgeKeys: string[]
            }
            const makeSid = (vk: string, dir: number, turns: TurnCode[]): string => `${vk}|${dir}|${turns.length > 3 ? 'X' : turns.join('-')}`
            const visited = new Set<string>()
            const graph = new Map<string, Set<string>>()
            const addGraphEdge = (u: string, v: string): void => {
                if (!graph.has(u)) graph.set(u, new Set())
                graph.get(u)!.add(v)
            }
            const recordMotif = (node: TraceNode): void => {
                if (node.turns.length === 0 || node.turns.length > 3) return
                const gid = TURN_GLYPH_MAP[node.turns.join('-')]
                if (!gid) return
                const id = makeMotifId(gid, node.edgeKeys)
                if (motifSet.has(id)) return
                motifSet.add(id)
                motifs.push({
                    id,
                    glyph: gid,
                    category: GLYPH_MAP[gid].category,
                    points: [...node.points],
                    edges: [...node.edges],
                    edgeKeys: new Set(node.edgeKeys),
                    centroid: computeCentroid(node.points),
                    triggerPt: vertexCoords.get(node.vk)!
                })
            }
            const queue: TraceNode[] = [{
                vk: first.nextKey,
                dir: first.dir,
                turns: [],
                points: [],
                edges: [],
                edgeKeys: []
            }]
            let guard = 0
            while (queue.length > 0 && guard < 2400) {
                guard++
                const cur = queue.shift()!
                const sid = makeSid(cur.vk, cur.dir, cur.turns)
                if (visited.has(sid)) continue
                visited.add(sid)
                const dec = decideRoute(adj, vertexCoords, cur.vk, cur.dir)
                const curPt = vertexCoords.get(cur.vk)!
                if (dec.kind === 'dead') {
                    recordMotif(cur)
                    continue
                }
                if (dec.kind === 'straight') {
                    recordMotif(cur)
                    const nPt = vertexCoords.get(dec.nextKey!)!
                    const ek = edgeKey(curPt, nPt)
                    const w = wireMap.get(ek)
                    if (w) w.reachable = true
                    const nextNode: TraceNode = { vk: dec.nextKey!, dir: dec.nextDir!, turns: [], points: [], edges: [], edgeKeys: [] }
                    addGraphEdge(sid, makeSid(nextNode.vk, nextNode.dir, nextNode.turns))
                    queue.push(nextNode)
                    continue
                }
                if (dec.kind === 'fork') {
                    recordMotif(cur)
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
                    if (!forkSet.has(cur.vk)) {
                        forkSet.add(cur.vk)
                        forks.push({ vertexKey: cur.vk, pt: curPt, leftEdgeKey: lEk, rightEdgeKey: rEk })
                    }
                    const leftNode: TraceNode = { vk: dec.leftKey!, dir: dec.leftDir!, turns: [], points: [], edges: [], edgeKeys: [] }
                    const rightNode: TraceNode = { vk: dec.rightKey!, dir: dec.rightDir!, turns: [], points: [], edges: [], edgeKeys: [] }
                    addGraphEdge(sid, makeSid(leftNode.vk, leftNode.dir, leftNode.turns))
                    addGraphEdge(sid, makeSid(rightNode.vk, rightNode.dir, rightNode.turns))
                    queue.push(leftNode, rightNode)
                    continue
                }
                const nPt = vertexCoords.get(dec.nextKey!)!
                const edge = canonicalEdge(curPt, nPt)
                const ek = edgeKey(curPt, nPt)
                const w = wireMap.get(ek)
                if (w) w.reachable = true
                const nextTurns = cur.turns.length < 4 ? [...cur.turns, dec.turnCode!] : cur.turns
                const nextPoints = cur.points.length === 0 ? [curPt, nPt] : [...cur.points, nPt]
                const nextEdges = [...cur.edges, edge]
                const nextEdgeKeys = [...cur.edgeKeys, ek]
                const nextNode: TraceNode = {
                    vk: dec.nextKey!,
                    dir: dec.nextDir!,
                    turns: nextTurns,
                    points: nextPoints,
                    edges: nextEdges,
                    edgeKeys: nextEdgeKeys
                }
                addGraphEdge(sid, makeSid(nextNode.vk, nextNode.dir, nextNode.turns))
                queue.push(nextNode)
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
        if (w.reachable) inkCost += 2
    }
    return {
        startKey,
        startDir: resolvedStartDir,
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
interface ActiveStep {
    fromKey: string
    toKey: string
    fromPt: HexPoint
    toPt: HexPoint
    dir: number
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
    private initialized: boolean
    private activeStep: ActiveStep | null
    private pendingCommit: PendingCommit | null
    private turnBuf: TurnCode[]
    private turnEdgeKeys: string[]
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
        this.usedFork = false
        this.initialized = false
        this.activeStep = null
        this.pendingCommit = null
        this.turnBuf = []
        this.turnEdgeKeys = []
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
    init(_bridge: WorldBridge, _onPulse?: (id: string, pt: HexPoint) => void): void {
        if (this.initialized || !this.active || !this.spell.startKey) return
        this.initialized = true
        const first = pickStartEdge(this.spell.adj, this.spell.vertexCoords, this.spell.startKey, this.spell.startDir)
        if (!first) {
            this.active = false
            return
        }
        this.activeStep = {
            fromKey: this.spell.startKey,
            toKey: first.nextKey,
            fromPt: this.spell.vertexCoords.get(this.spell.startKey)!,
            toPt: this.spell.vertexCoords.get(first.nextKey)!,
            dir: first.dir,
            progress: 0
        }
    }
    step(dt: number, bridge: WorldBridge, onPulse?: (id: string, pt: HexPoint) => void): void {
        if (!this.active) return
        this.mana = Math.min(this.maxMana, this.mana + this.manaRegen * dt)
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
        let rem = dt * this.edgesPerSec
        let guard = 0
        while (this.active && this.activeStep && !this.pendingCommit && rem > 0 && guard < 24) {
            guard++
            const need = 1 - this.activeStep.progress
            if (rem >= need) {
                rem -= need
                const finished = this.activeStep
                this.activeStep = null
                this.arriveAtVertex(finished.toKey, finished.dir, bridge, onPulse)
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
        this.arriveAtVertex(finished.toKey, finished.dir, bridge, onPulse)
    }
    private resolvePendingMotif(vk: string): { glyph: GlyphId; motifId: string; pt: HexPoint } | null {
        if (this.turnBuf.length === 0) return null
        const key = this.turnBuf.length <= 3 ? this.turnBuf.join('-') : ''
        const gid = key ? TURN_GLYPH_MAP[key] : undefined
        const eKeys = [...this.turnEdgeKeys]
        this.turnBuf = []
        this.turnEdgeKeys = []
        if (!gid) return null
        return {
            glyph: gid,
            motifId: makeMotifId(gid, eKeys),
            pt: this.spell.vertexCoords.get(vk)!
        }
    }
    private arriveAtVertex(vk: string, dir: number, bridge: WorldBridge, onPulse?: (id: string, pt: HexPoint) => void): void {
        const dec = decideRoute(this.spell.adj, this.spell.vertexCoords, vk, dir)
        if (dec.kind === 'dead' || dec.kind === 'straight' || dec.kind === 'fork') {
            const pending = this.resolvePendingMotif(vk)
            if (pending) {
                const cost = Math.min(this.maxMana, GLYPH_MAP[pending.glyph].manaCost)
                if (cost > 0 && this.mana < cost) {
                    this.pendingCommit = {
                        glyph: pending.glyph,
                        motifId: pending.motifId,
                        pt: pending.pt,
                        manaNeed: cost,
                        vk,
                        dir
                    }
                    return
                }
                this.mana = Math.max(0, this.mana - cost)
                this.executeGlyph(pending.glyph, pending.motifId, pending.pt, bridge, onPulse)
            }
            this.advanceFromVertex(vk, dir, bridge, onPulse)
            return
        }
        const fromPt = this.spell.vertexCoords.get(vk)!
        const toPt = this.spell.vertexCoords.get(dec.nextKey!)!
        if (this.turnBuf.length < 4) {
            this.turnBuf.push(dec.turnCode!)
            this.turnEdgeKeys.push(edgeKey(fromPt, toPt))
        }
        this.activeStep = {
            fromKey: vk,
            toKey: dec.nextKey!,
            fromPt,
            toPt,
            dir: dec.nextDir!,
            progress: 0
        }
    }
    private advanceFromVertex(vk: string, dir: number, _bridge: WorldBridge, onPulse?: (id: string, pt: HexPoint) => void): void {
        const dec = decideRoute(this.spell.adj, this.spell.vertexCoords, vk, dir)
        if (dec.kind === 'dead') {
            this.active = false
            return
        }
        const fromPt = this.spell.vertexCoords.get(vk)!
        if (dec.kind === 'fork') {
            this.usedFork = true
            if (onPulse) onPulse(`fork:${vk}`, fromPt)
            const val = this.stack.length > 0 ? this.stack.pop()! : 0
            const nextKey = val > 0 ? dec.leftKey! : dec.rightKey!
            const nextDir = val > 0 ? dec.leftDir! : dec.rightDir!
            this.activeStep = {
                fromKey: vk,
                toKey: nextKey,
                fromPt,
                toPt: this.spell.vertexCoords.get(nextKey)!,
                dir: nextDir,
                progress: 0
            }
            return
        }
        const toPt = this.spell.vertexCoords.get(dec.nextKey!)!
        if (dec.kind === 'turn' && this.turnBuf.length < 4) {
            this.turnBuf.push(dec.turnCode!)
            this.turnEdgeKeys.push(edgeKey(fromPt, toPt))
        }
        this.activeStep = {
            fromKey: vk,
            toKey: dec.nextKey!,
            fromPt,
            toPt,
            dir: dec.nextDir!,
            progress: 0
        }
    }
    private executeGlyph(g: GlyphId, motifId: string, pt: HexPoint, bridge: WorldBridge, onPulse?: (id: string, pt: HexPoint) => void): void {
        this.executedGlyphs.add(g)
        if (onPulse) onPulse(motifId, pt)
        if (g === 'ENT_CORE') {
            this.focusId = bridge.spawnCore(this.focusId, 1)
        } else if (g === 'ENT_RELEASE') {
            this.focusId = bridge.releaseFocus(this.focusId, 1)
        } else if (g === 'ENT_FOCUS') {
            const sel = this.stack.length > 0 ? this.stack.pop()! : 1
            this.focusId = bridge.selectFocus(this.focusId, sel)
        } else if (g === 'ENT_HOME') {
            this.focusId = 0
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
        const cat = GLYPH_MAP[g].category
        if (cat === 'entity' || cat === 'physics') {
            const snap = bridge.getFocus(this.focusId)
            this.lastAction = {
                glyph: g,
                focusKind: snap.kind,
                heat: Math.round(snap.heat),
                charge: Math.round(snap.charge),
                density: Number(snap.density.toFixed(1)),
                size: 1
            }
        }
    }
    private pushVal(val: number): void {
        this.stack.push(val)
        if (this.stack.length > 256) this.stack.shift()
    }
}
