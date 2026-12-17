import type { GlyphId, HexEdge, HexPoint, KeybindMap, SlotKey, SpellData, TurnCode } from './types'
import { canonicalEdge, edgeKey, GLYPH_MAP, hexDir, hexKey, relativeTurn, stepHex, TURN_DELTAS } from './glyphs'
import { t } from './i18n'
export const SLOT_KEYS: readonly SlotKey[] = ['S1', 'S2', 'S3', 'S4']
const STORAGE_KEY = 'starhex_grimoire_v11'
const KEYBIND_STORAGE_KEY = 'starhex_keybinds_v1'
export function createDefaultKeybinds(): KeybindMap {
    return {
        S1: 'KeyQ',
        S2: 'KeyE',
        S3: 'KeyR',
        S4: 'Space'
    }
}
export function formatKeyCode(code: string): string {
    if (code === 'Space') return t('spaceKey')
    if (code.startsWith('Key')) return code.slice(3)
    if (code.startsWith('Digit')) return code.slice(5)
    if (code.startsWith('Numpad')) return 'N' + code.slice(6)
    if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift'
    if (code === 'ControlLeft' || code === 'ControlRight') return 'Ctrl'
    if (code === 'AltLeft' || code === 'AltRight') return 'Alt'
    if (code === 'Backquote') return '`'
    if (code === 'Minus') return '-'
    if (code === 'Equal') return '='
    if (code === 'BracketLeft') return '['
    if (code === 'BracketRight') return ']'
    if (code === 'Semicolon') return ';'
    if (code === 'Quote') return "'"
    if (code === 'Comma') return ','
    if (code === 'Period') return '.'
    if (code === 'Slash') return '/'
    return code
}
export function loadKeybinds(): KeybindMap {
    const fallback = createDefaultKeybinds()
    try {
        const raw = localStorage.getItem(KEYBIND_STORAGE_KEY)
        if (!raw) return fallback
        const parsed = JSON.parse(raw) as Partial<Record<SlotKey, unknown>>
        for (const k of SLOT_KEYS) {
            if (typeof parsed[k] === 'string' && parsed[k].length > 0) {
                fallback[k] = parsed[k]
            }
        }
        return fallback
    } catch {
        return fallback
    }
}
export function saveKeybinds(keybinds: KeybindMap): void {
    localStorage.setItem(KEYBIND_STORAGE_KEY, JSON.stringify(keybinds))
}
function dedupEdges(list: HexEdge[]): HexEdge[] {
    const map = new Map<string, HexEdge>()
    for (const raw of list) {
        if (hexDir(raw[0], raw[1]) === -1) continue
        const e = canonicalEdge(raw[0], raw[1])
        map.set(edgeKey(e[0], e[1]), e)
    }
    return Array.from(map.values())
}
function hexDist(a: HexPoint, b: HexPoint): number {
    const dq = a[0] - b[0]
    const dr = a[1] - b[1]
    return Math.floor((Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2)
}
interface HeapItem {
    f: number
    g: number
    pt: HexPoint
    dir: number
    wops: ('F' | 'L' | 'R')[]
    used: Set<string>
}
class CleanBuilder {
    cur: HexPoint
    dir: number
    edges: HexEdge[]
    verts: Set<string>
    forbidden: Set<string>
    reserved: Set<string>
    constructor(start: HexPoint = [0, 0], dir = 0, forbidden?: Set<string>) {
        this.cur = [start[0], start[1]]
        this.dir = ((dir % 6) + 6) % 6
        this.edges = []
        this.verts = new Set([hexKey(start[0], start[1])])
        this.forbidden = new Set(forbidden ?? [])
        this.reserved = new Set()
    }
    private isBlocked(pt: HexPoint): boolean {
        const k = hexKey(pt[0], pt[1])
        return this.verts.has(k) || this.forbidden.has(k) || this.reserved.has(k)
    }
    stepTurn(tc: TurnCode, allowHitKey?: string): this {
        const nd = (this.dir + TURN_DELTAS[tc]) % 6
        const nxt = stepHex(this.cur, nd)
        const nk = hexKey(nxt[0], nxt[1])
        if (nk !== allowHitKey) this.verts.add(nk)
        this.edges.push(canonicalEdge(this.cur, nxt))
        this.cur = nxt
        this.dir = nd
        return this
    }
    wire(kind: 'F' | 'L' | 'R' = 'F'): this {
        if (kind === 'F') return this.stepTurn('F')
        return this.stepTurn(kind).stepTurn('F')
    }
    reserveMerge(mp: HexPoint, md: number): void {
        for (const side of [2, 4]) {
            const p1 = stepHex(mp, (md + side) % 6)
            const p2 = stepHex(p1, (md + side) % 6)
            this.reserved.add(hexKey(p1[0], p1[1]))
            this.reserved.add(hexKey(p2[0], p2[1]))
        }
    }
    private hasEscape(pt: HexPoint, dir: number, blk: Set<string>, depth = 4): boolean {
        const queue: Array<{ pt: HexPoint; dir: number; dep: number }> = [{ pt, dir, dep: 0 }]
        const seen = new Set<string>([`${pt[0]},${pt[1]}|${dir}`])
        while (queue.length > 0) {
            const cur = queue.shift()!
            if (cur.dep >= depth) return true
            const nf = stepHex(cur.pt, cur.dir)
            const kf = hexKey(nf[0], nf[1])
            if (!blk.has(kf)) {
                const sf = `${nf[0]},${nf[1]}|${cur.dir}`
                if (!seen.has(sf)) {
                    seen.add(sf)
                    queue.push({ pt: nf, dir: cur.dir, dep: cur.dep + 1 })
                }
            }
            for (const t1 of ['L', 'R'] as const) {
                const d1 = (cur.dir + TURN_DELTAS[t1]) % 6
                const p1 = stepHex(cur.pt, d1)
                if (blk.has(hexKey(p1[0], p1[1]))) continue
                const p2 = stepHex(p1, d1)
                if (blk.has(hexKey(p2[0], p2[1]))) continue
                const s2 = `${p2[0]},${p2[1]}|${d1}`
                if (!seen.has(s2)) {
                    seen.add(s2)
                    queue.push({ pt: p2, dir: d1, dep: cur.dep + 1 })
                }
            }
        }
        return false
    }
    private canSteps(pt: HexPoint, dir: number, turns: readonly TurnCode[], extra: Set<string>): boolean {
        let c: HexPoint = [pt[0], pt[1]]
        let h = dir
        const loc = new Set<string>()
        for (const tc of turns) {
            h = (h + TURN_DELTAS[tc]) % 6
            c = stepHex(c, h)
            const k = hexKey(c[0], c[1])
            if (this.isBlocked(c) || extra.has(k) || loc.has(k)) return false
            loc.add(k)
        }
        const blk = new Set<string>(this.verts)
        for (const k of this.forbidden) blk.add(k)
        for (const k of this.reserved) blk.add(k)
        for (const k of extra) blk.add(k)
        for (const k of loc) blk.add(k)
        return this.hasEscape(c, h, blk, 4)
    }
    op(gid: GlyphId): this {
        const turns = GLYPH_MAP[gid].turns
        const empty = new Set<string>()
        if (this.canSteps(this.cur, this.dir, turns, empty)) {
            for (const tc of turns) this.stepTurn(tc)
            return this
        }
        interface Node {
            pt: HexPoint
            dir: number
            wops: ('F' | 'L' | 'R')[]
            used: Set<string>
        }
        const queue: Node[] = [{ pt: [this.cur[0], this.cur[1]], dir: this.dir, wops: [], used: new Set() }]
        const seen = new Set<string>([`${this.cur[0]},${this.cur[1]}|${this.dir}`])
        while (queue.length > 0) {
            const node = queue.shift()!
            if (node.wops.length >= 6) continue
            const nf = stepHex(node.pt, node.dir)
            const kf = hexKey(nf[0], nf[1])
            if (!this.isBlocked(nf) && !node.used.has(kf)) {
                const nu = new Set(node.used)
                nu.add(kf)
                const nw: ('F' | 'L' | 'R')[] = [...node.wops, 'F']
                if (this.canSteps(nf, node.dir, turns, nu)) {
                    for (const w of nw) this.wire(w)
                    for (const tc of turns) this.stepTurn(tc)
                    return this
                }
                const sf = `${nf[0]},${nf[1]}|${node.dir}`
                if (!seen.has(sf)) {
                    seen.add(sf)
                    queue.push({ pt: nf, dir: node.dir, wops: nw, used: nu })
                }
            }
            for (const t1 of ['L', 'R'] as const) {
                const d1 = (node.dir + TURN_DELTAS[t1]) % 6
                const p1 = stepHex(node.pt, d1)
                const k1 = hexKey(p1[0], p1[1])
                if (this.isBlocked(p1) || node.used.has(k1)) continue
                const p2 = stepHex(p1, d1)
                const k2 = hexKey(p2[0], p2[1])
                if (this.isBlocked(p2) || node.used.has(k2) || k2 === k1) continue
                const nu = new Set(node.used)
                nu.add(k1)
                nu.add(k2)
                const nw: ('F' | 'L' | 'R')[] = [...node.wops, t1]
                if (this.canSteps(p2, d1, turns, nu)) {
                    for (const w of nw) this.wire(w)
                    for (const tc of turns) this.stepTurn(tc)
                    return this
                }
                const s2 = `${p2[0]},${p2[1]}|${d1}`
                if (!seen.has(s2)) {
                    seen.add(s2)
                    queue.push({ pt: p2, dir: d1, wops: nw, used: nu })
                }
            }
        }
        for (const tc of turns) this.stepTurn(tc)
        return this
    }
    ops(list: readonly GlyphId[]): this {
        for (const g of list) this.op(g)
        return this
    }
    closeLoopTo(mergePt: HexPoint, mergeDir: number, extraForb?: Set<string>, maxCost = 40): boolean {
        const mergeKey = hexKey(mergePt[0], mergePt[1])
        const blk = new Set<string>(this.verts)
        for (const k of this.forbidden) blk.add(k)
        if (extraForb) {
            for (const k of extraForb) blk.add(k)
        }
        const heap: HeapItem[] = [{
            f: hexDist(this.cur, mergePt),
            g: 0,
            pt: [this.cur[0], this.cur[1]],
            dir: this.dir,
            wops: [],
            used: new Set()
        }]
        const pushHeap = (item: HeapItem): void => {
            heap.push(item)
            let idx = heap.length - 1
            while (idx > 0) {
                const parent = (idx - 1) >> 1
                if (heap[parent].f <= heap[idx].f) break
                const tmp = heap[parent]
                heap[parent] = heap[idx]
                heap[idx] = tmp
                idx = parent
            }
        }
        const popHeap = (): HeapItem => {
            const top = heap[0]
            const last = heap.pop()!
            if (heap.length > 0) {
                heap[0] = last
                let idx = 0
                while (true) {
                    const left = idx * 2 + 1
                    const right = left + 1
                    let small = idx
                    if (left < heap.length && heap[left].f < heap[small].f) small = left
                    if (right < heap.length && heap[right].f < heap[small].f) small = right
                    if (small === idx) break
                    const tmp = heap[idx]
                    heap[idx] = heap[small]
                    heap[small] = tmp
                    idx = small
                }
            }
            return top
        }
        const bestG = new Map<string, number>([[`${this.cur[0]},${this.cur[1]}|${this.dir}`, 0]])
        let exp = 0
        while (heap.length > 0 && exp < 20000) {
            exp++
            const cur = popHeap()
            if (cur.g >= maxCost) continue
            const nf = stepHex(cur.pt, cur.dir)
            const kf = hexKey(nf[0], nf[1])
            if (kf === mergeKey) {
                const rt = relativeTurn(cur.dir, mergeDir)
                if (rt === 'L' || rt === 'R') {
                    for (const w of cur.wops) this.wire(w)
                    this.stepTurn('F', mergeKey)
                    return true
                }
            }
            if (!blk.has(kf) && !cur.used.has(kf)) {
                const ng = cur.g + 1
                const sk = `${nf[0]},${nf[1]}|${cur.dir}`
                if (ng < (bestG.get(sk) ?? 9999)) {
                    bestG.set(sk, ng)
                    const nu = new Set(cur.used)
                    nu.add(kf)
                    pushHeap({ f: ng + hexDist(nf, mergePt), g: ng, pt: nf, dir: cur.dir, wops: [...cur.wops, 'F'], used: nu })
                }
            }
            for (const t1 of ['L', 'R'] as const) {
                const d1 = (cur.dir + TURN_DELTAS[t1]) % 6
                const p1 = stepHex(cur.pt, d1)
                const k1 = hexKey(p1[0], p1[1])
                if (k1 === mergeKey || blk.has(k1) || cur.used.has(k1)) continue
                const p2 = stepHex(p1, d1)
                const k2 = hexKey(p2[0], p2[1])
                if (k2 === mergeKey) {
                    const rt = relativeTurn(d1, mergeDir)
                    if (rt === 'L' || rt === 'R') {
                        for (const w of cur.wops) this.wire(w)
                        this.stepTurn(t1).stepTurn('F', mergeKey)
                        return true
                    }
                }
                if (blk.has(k2) || cur.used.has(k2)) continue
                const ng = cur.g + 2
                const sk = `${p2[0]},${p2[1]}|${d1}`
                if (ng < (bestG.get(sk) ?? 9999)) {
                    bestG.set(sk, ng)
                    const nu = new Set(cur.used)
                    nu.add(k1)
                    nu.add(k2)
                    pushHeap({ f: ng + hexDist(p2, mergePt), g: ng, pt: p2, dir: d1, wops: [...cur.wops, t1], used: nu })
                }
            }
        }
        return false
    }
}
function buildStarburst360Loop(): SpellData {
    const b = new CleanBuilder([0, 0], 0).wire('F')
    const mp: HexPoint = [b.cur[0], b.cur[1]]
    const md = b.dir
    b.reserveMerge(mp, md)
    b.wire('F').wire('F').wire('R')
    b.ops(['ENT_CORE', 'PHY_HEAT', 'OP_PUSH', 'OP_DUP', 'OP_ADD', 'OP_PUSH', 'OP_ADD', 'OP_DUP', 'OP_ADD', 'ENT_RELEASE'])
    b.closeLoopTo(mp, md)
    return { name: t('defaultQ'), start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildThermalBeamLoop(): SpellData {
    const b = new CleanBuilder([0, 0], 0).wire('F')
    const mp: HexPoint = [b.cur[0], b.cur[1]]
    const md = b.dir
    b.reserveMerge(mp, md)
    b.wire('F').wire('F').wire('F')
    b.ops(['ENT_CORE', 'PHY_HEAT', 'SEN_ANGLE', 'PHY_FORCE', 'PHY_FORCE'])
    b.closeLoopTo(mp, md)
    return { name: '寻敌热熔激光', start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildArcVortex(): SpellData {
    const b = new CleanBuilder([0, 0], 0).ops(['ENT_CORE', 'PHY_SOLID', 'PHY_CHARGE', 'SEN_ANGLE', 'PHY_FORCE', 'OP_NEG', 'ENT_RELEASE'])
    return { name: t('defaultW'), start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildFrostGolem(): SpellData {
    const b = new CleanBuilder([0, 0], 0).ops(['ENT_CORE', 'OP_NEG', 'PHY_HEAT', 'PHY_SOLID', 'PHY_SOLID', 'PHY_VITAL', 'ENT_FOCUS'])
    return { name: t('defaultE'), start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildHasteHealDash(): SpellData {
    const b = new CleanBuilder([0, 0], 0).ops(['ENT_FOCUS', 'PHY_VITAL', 'PHY_TIME', 'PHY_SOLID', 'PHY_FORCE'])
    return { name: t('defaultR'), start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildSteerCombo(): SpellData {
    const p1 = new CleanBuilder([0, 0], 0).wire('F')
    const mp1: HexPoint = [p1.cur[0], p1.cur[1]]
    const md1 = p1.dir
    p1.reserveMerge(mp1, md1)
    p1.wire('F').wire('F').wire('F')
    const mp2: HexPoint = [p1.cur[0], p1.cur[1]]
    const md2 = p1.dir
    p1.reserveMerge(mp2, md2)
    p1.wire('F').wire('F').wire('F')
    const jp: HexPoint = [p1.cur[0], p1.cur[1]]
    const jd = p1.dir
    p1.wire('F').wire('R').wire('F').ops(['ENT_CORE', 'OP_NEG', 'PHY_HEAT', 'SEN_ANGLE', 'PHY_FORCE', 'CTL_LEFT'])
    const forb2 = new Set(p1.verts)
    forb2.delete(hexKey(jp[0], jp[1]))
    const p2 = new CleanBuilder(jp, (jd + TURN_DELTAS.L) % 6, forb2)
    p2.reserved = new Set(p1.reserved)
    p2.stepTurn('F')
    p2.wire('F').wire('L').ops(['ENT_CORE', 'PHY_SOLID', 'PHY_SOLID', 'SEN_ANGLE', 'PHY_FORCE'])
    p1.closeLoopTo(mp2, md2, p2.verts)
    p2.closeLoopTo(mp1, md1, p1.verts)
    return { name: '冰碎二段拨道', start: [0, 0], startDir: 0, edges: dedupEdges([...p1.edges, ...p2.edges]) }
}
function buildDeathBeam(): SpellData {
    const b = new CleanBuilder([0, 0], 0).ops(['ENT_CORE', 'OP_NEG', 'PHY_VITAL', 'SEN_ANGLE', 'PHY_FORCE', 'PHY_FORCE'])
    return { name: '秘法死光', start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildTimeField(): SpellData {
    const b = new CleanBuilder([0, 0], 0).ops(['ENT_CORE', 'OP_NEG', 'PHY_TIME', 'SEN_ANGLE', 'PHY_FORCE', 'ENT_FOCUS'])
    return { name: '时间扭曲场', start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildPhaseStealth(): SpellData {
    const b = new CleanBuilder([0, 0], 0).ops(['ENT_FOCUS', 'OP_NEG', 'PHY_SOLID', 'PHY_TIME'])
    return { name: '相位潜行', start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildDualCoreOrchestra(): SpellData {
    const b = new CleanBuilder([0, 0], 0).ops([
        'ENT_CORE', 'OP_PUSH', 'OP_DUP', 'OP_ADD', 'OP_PUSH', 'OP_ADD', 'SEN_SCAN',
        'OP_NEG', 'OP_MEM',
        'ENT_CORE', 'PHY_HEAT', 'SEN_ANGLE', 'PHY_FORCE',
        'OP_PUSH', 'OP_MEM', 'ENT_FOCUS', 'PHY_CHARGE', 'SEN_ANGLE', 'PHY_FORCE'
    ])
    return { name: '双核编号联控', start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
export function createDefaultGrimoire(): Record<SlotKey, SpellData> {
    return {
        S1: buildStarburst360Loop(),
        S2: buildArcVortex(),
        S3: buildFrostGolem(),
        S4: buildHasteHealDash()
    }
}
export function getRecipeSpell(recipeId: string): SpellData | null {
    if (recipeId === 'starburst_360') return buildStarburst360Loop()
    if (recipeId === 'thermal_beam') return buildThermalBeamLoop()
    if (recipeId === 'arc_vortex') return buildArcVortex()
    if (recipeId === 'frost_golem') return buildFrostGolem()
    if (recipeId === 'haste_heal') return buildHasteHealDash()
    if (recipeId === 'steer_combo') return buildSteerCombo()
    if (recipeId === 'death_beam') return buildDeathBeam()
    if (recipeId === 'time_field') return buildTimeField()
    if (recipeId === 'phase_stealth') return buildPhaseStealth()
    if (recipeId === 'dual_core') return buildDualCoreOrchestra()
    return null
}
export function encodeStarCode(spell: SpellData): string {
    const payload = {
        v: 8,
        n: spell.name,
        s: spell.start,
        d: ((spell.startDir ?? 0) % 6 + 6) % 6,
        e: spell.edges.map(([a, b]) => [a[0], a[1], b[0], b[1]])
    }
    const bytes = new TextEncoder().encode(JSON.stringify(payload))
    let bin = ''
    for (const b of bytes) bin += String.fromCharCode(b)
    return 'STAR8-' + btoa(bin)
}
function validateSpell(raw: unknown): SpellData | null {
    if (!raw || typeof raw !== 'object') return null
    const obj = raw as { name?: unknown; start?: unknown; startDir?: unknown; edges?: unknown }
    if (typeof obj.name !== 'string' || !Array.isArray(obj.edges)) return null
    const edges: HexEdge[] = []
    for (const item of obj.edges) {
        if (!Array.isArray(item) || item.length !== 2) return null
        const a = item[0]
        const b = item[1]
        if (!Array.isArray(a) || !Array.isArray(b) || a.length !== 2 || b.length !== 2) return null
        if (typeof a[0] !== 'number' || typeof a[1] !== 'number' || typeof b[0] !== 'number' || typeof b[1] !== 'number') return null
        const pa: HexPoint = [Math.trunc(a[0]), Math.trunc(a[1])]
        const pb: HexPoint = [Math.trunc(b[0]), Math.trunc(b[1])]
        if (hexDir(pa, pb) === -1) continue
        edges.push(canonicalEdge(pa, pb))
    }
    const clean = dedupEdges(edges)
    let start: HexPoint | null = null
    if (Array.isArray(obj.start) && obj.start.length === 2 && typeof obj.start[0] === 'number' && typeof obj.start[1] === 'number') {
        start = [Math.trunc(obj.start[0]), Math.trunc(obj.start[1])]
    } else if (clean.length > 0) {
        start = [clean[0][0][0], clean[0][0][1]]
    }
    const startDir = typeof obj.startDir === 'number' ? ((Math.trunc(obj.startDir) % 6) + 6) % 6 : 0
    return { name: obj.name.slice(0, 16) || t('importedSpell'), start, startDir, edges: clean }
}
export function decodeStarCode(code: string): SpellData | null {
    const raw = code.trim()
    if (!raw.startsWith('STAR8-') && !raw.startsWith('STAR7-') && !raw.startsWith('STAR6-')) return null
    try {
        const bin = atob(raw.slice(6))
        const bytes = new Uint8Array(bin.length)
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
        const data = JSON.parse(new TextDecoder().decode(bytes)) as { v?: number; n?: unknown; s?: unknown; d?: unknown; e?: unknown }
        if ((data.v !== 8 && data.v !== 7 && data.v !== 6) || typeof data.n !== 'string' || !Array.isArray(data.e)) return null
        const edges: HexEdge[] = []
        for (const item of data.e) {
            if (!Array.isArray(item) || item.length !== 4) return null
            edges.push([[Number(item[0]), Number(item[1])], [Number(item[2]), Number(item[3])]])
        }
        return validateSpell({ name: data.n, start: data.s ?? null, startDir: data.d ?? 0, edges })
    } catch {
        return null
    }
}
export function loadGrimoire(): Record<SlotKey, SpellData> {
    const fallback = createDefaultGrimoire()
    try {
        const raw = localStorage.getItem(STORAGE_KEY)
        if (!raw) return fallback
        const parsed = JSON.parse(raw) as Record<string, unknown>
        for (const k of SLOT_KEYS) {
            const valid = validateSpell(parsed[k])
            if (valid) fallback[k] = valid
        }
        return fallback
    } catch {
        return fallback
    }
}
export function saveGrimoire(grimoire: Record<SlotKey, SpellData>): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(grimoire))
}
