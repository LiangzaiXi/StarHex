import type { GlyphId, HexEdge, HexPoint, KeybindMap, SlotKey, SpellData, TurnCode, TutorialStepId } from './types'
import { canonicalEdge, edgeKey, GLYPH_MAP, hexDir, hexKey, relativeTurn, stepHex, TURN_DELTAS } from './glyphs'
import { t } from './i18n'
export const SLOT_KEYS: readonly SlotKey[] = ['S1', 'S2', 'S3', 'S4']
const STORAGE_KEY = 'starhex_grimoire_v10'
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
interface LoopTarget {
    pt: HexPoint
    dir: number
    allowedMerge?: 'L' | 'R'
}
class RiscBuilder {
    cur: HexPoint
    dir: number
    edges: HexEdge[]
    verts: Set<string>
    forbidden: Set<string>
    constructor(start: HexPoint = [0, 0], dir = 0, forbidden?: Set<string>) {
        this.cur = [start[0], start[1]]
        this.dir = ((dir % 6) + 6) % 6
        this.edges = []
        this.verts = new Set([hexKey(start[0], start[1])])
        this.forbidden = new Set(forbidden ?? [])
    }
    private isBlocked(pt: HexPoint): boolean {
        const k = hexKey(pt[0], pt[1])
        return this.verts.has(k) || this.forbidden.has(k)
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
    nop(t2: 'F' | 'L' | 'R' = 'F'): this {
        return this.stepTurn('F').stepTurn(t2)
    }
    private canPlaceTurns(startPt: HexPoint, startDir: number, turns: readonly TurnCode[], extraUsed: Set<string>): boolean {
        let pt: HexPoint = [startPt[0], startPt[1]]
        let d = startDir
        const local = new Set<string>()
        for (const tc of turns) {
            d = (d + TURN_DELTAS[tc]) % 6
            pt = stepHex(pt, d)
            const k = hexKey(pt[0], pt[1])
            if (this.isBlocked(pt) || extraUsed.has(k) || local.has(k)) return false
            local.add(k)
        }
        return true
    }
    op(gid: GlyphId): this {
        const turns = GLYPH_MAP[gid].turns
        const empty = new Set<string>()
        if (this.canPlaceTurns(this.cur, this.dir, turns, empty)) {
            return this.stepTurn(turns[0]).stepTurn(turns[1])
        }
        interface PadNode {
            pt: HexPoint
            dir: number
            nops: ('F' | 'L' | 'R')[]
            used: Set<string>
        }
        const queue: PadNode[] = [{ pt: [this.cur[0], this.cur[1]], dir: this.dir, nops: [], used: new Set() }]
        const seen = new Set<string>([`${this.cur[0]},${this.cur[1]}|${this.dir}`])
        while (queue.length > 0) {
            const node = queue.shift()!
            if (node.nops.length >= 4) continue
            const n1 = stepHex(node.pt, node.dir)
            const k1 = hexKey(n1[0], n1[1])
            if (this.isBlocked(n1) || node.used.has(k1)) continue
            for (const t2 of ['F', 'L', 'R'] as const) {
                const d2 = (node.dir + TURN_DELTAS[t2]) % 6
                const n2 = stepHex(n1, d2)
                const k2 = hexKey(n2[0], n2[1])
                if (this.isBlocked(n2) || node.used.has(k2)) continue
                const nextUsed = new Set(node.used)
                nextUsed.add(k1)
                nextUsed.add(k2)
                const nextNops = [...node.nops, t2]
                if (this.canPlaceTurns(n2, d2, turns, nextUsed)) {
                    for (const np of nextNops) this.nop(np)
                    return this.stepTurn(turns[0]).stepTurn(turns[1])
                }
                const sk = `${n2[0]},${n2[1]}|${d2}`
                if (!seen.has(sk)) {
                    seen.add(sk)
                    queue.push({ pt: n2, dir: d2, nops: nextNops, used: nextUsed })
                }
            }
        }
        return this.stepTurn(turns[0]).stepTurn(turns[1])
    }
    ops(list: readonly GlyphId[]): this {
        for (const g of list) this.op(g)
        return this
    }
    connectLoop(targets: LoopTarget[], extraForbidden?: Set<string>, maxPairs = 18): HexPoint | null {
        const tMap = new Map<string, LoopTarget>()
        for (const tg of targets) tMap.set(hexKey(tg.pt[0], tg.pt[1]), tg)
        const blocked = new Set<string>(this.verts)
        for (const k of this.forbidden) blocked.add(k)
        if (extraForbidden) {
            for (const k of extraForbidden) blocked.add(k)
        }
        interface LoopNode {
            pt: HexPoint
            dir: number
            path: ('F' | 'L' | 'R')[]
            used: Set<string>
        }
        const queue: LoopNode[] = [{ pt: [this.cur[0], this.cur[1]], dir: this.dir, path: [], used: new Set() }]
        const seen = new Set<string>([`${this.cur[0]},${this.cur[1]}|${this.dir}`])
        while (queue.length > 0) {
            const node = queue.shift()!
            if (node.path.length >= maxPairs) continue
            const n1 = stepHex(node.pt, node.dir)
            const k1 = hexKey(n1[0], n1[1])
            const hitTarget = tMap.get(k1)
            if (hitTarget) {
                const rt = relativeTurn(node.dir, hitTarget.dir)
                const okMerge = hitTarget.allowedMerge ? rt === hitTarget.allowedMerge : (rt === 'L' || rt === 'R')
                if (okMerge) {
                    for (const t2 of node.path) this.nop(t2)
                    this.stepTurn('F', k1)
                    return hitTarget.pt
                }
            }
            if (blocked.has(k1) || node.used.has(k1)) continue
            for (const t2 of ['L', 'R', 'F'] as const) {
                const d2 = (node.dir + TURN_DELTAS[t2]) % 6
                const n2 = stepHex(n1, d2)
                const k2 = hexKey(n2[0], n2[1])
                if (blocked.has(k2) || node.used.has(k2)) continue
                const sk = `${n2[0]},${n2[1]}|${d2}`
                if (!seen.has(sk)) {
                    seen.add(sk)
                    const nextUsed = new Set(node.used)
                    nextUsed.add(k1)
                    nextUsed.add(k2)
                    queue.push({ pt: n2, dir: d2, path: [...node.path, t2], used: nextUsed })
                }
            }
        }
        return null
    }
}
function buildLoopSpell(name: string, seq: readonly GlyphId[]): SpellData {
    const b = new RiscBuilder([0, 0], 0)
    const targets: LoopTarget[] = []
    for (let i = 0; i < 3; i++) {
        b.stepTurn('F')
        targets.push({ pt: [b.cur[0], b.cur[1]], dir: b.dir })
        b.stepTurn('F')
    }
    b.ops(seq)
    const hit = b.connectLoop(targets)
    let start: HexPoint = [0, 0]
    let edges = b.edges
    if (hit && hit[0] > 1) {
        const cutQ = hit[0] - 1
        start = [cutQ, 0]
        edges = edges.filter(([p, q]) => !(p[1] === 0 && q[1] === 0 && Math.min(p[0], q[0]) < cutQ))
    }
    return { name, start, startDir: 0, edges: dedupEdges(edges) }
}
function buildThermalBeamLoop(): SpellData {
    return buildLoopSpell(t('defaultQ'), ['ENT_CORE', 'PHY_HEAT', 'SEN_ANGLE', 'PHY_FORCE', 'PHY_FORCE'])
}
function buildArcVortex(): SpellData {
    const b = new RiscBuilder([0, 0], 0).ops(['ENT_CORE', 'PHY_SOLID', 'PHY_CHARGE', 'SEN_ANGLE', 'PHY_FORCE', 'OP_PUSH', 'OP_SUB', 'ENT_RELEASE'])
    return { name: t('defaultW'), start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildFrostGolem(): SpellData {
    const b = new RiscBuilder([0, 0], 0).ops(['ENT_CORE', 'OP_PUSH', 'OP_SUB', 'PHY_HEAT', 'PHY_SOLID', 'PHY_SOLID', 'PHY_VITAL', 'ENT_FOCUS'])
    return { name: t('defaultE'), start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildHasteHealDash(): SpellData {
    const b = new RiscBuilder([0, 0], 0).ops(['ENT_FOCUS', 'PHY_VITAL', 'PHY_TIME', 'PHY_SOLID', 'PHY_FORCE'])
    return { name: t('defaultR'), start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildBasicLaser(): SpellData {
    const b = new RiscBuilder([0, 0], 0).ops(['ENT_CORE', 'PHY_HEAT', 'PHY_FORCE', 'PHY_FORCE'])
    return { name: '热熔激光', start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildSteerCombo(): SpellData {
    for (let pad1 = 0; pad1 < 3; pad1++) {
        for (let pad2 = 0; pad2 < 3; pad2++) {
            const p1 = new RiscBuilder([0, 0], 0)
            p1.stepTurn('F').stepTurn('F').stepTurn('F')
            const jPt: HexPoint = [p1.cur[0], p1.cur[1]]
            const jDir = p1.dir
            p1.nop('F').ops(['ENT_CORE', 'OP_PUSH', 'OP_SUB', 'PHY_HEAT', 'SEN_ANGLE', 'PHY_FORCE', 'CTL_LEFT'])
            for (let i = 0; i < pad1; i++) p1.nop('F')
            const forb2 = new Set(p1.verts)
            forb2.delete(hexKey(jPt[0], jPt[1]))
            const p2 = new RiscBuilder(jPt, (jDir + TURN_DELTAS.L) % 6, forb2)
            p2.stepTurn('F').nop('L').ops(['ENT_CORE', 'PHY_SOLID', 'PHY_SOLID', 'SEN_ANGLE', 'PHY_FORCE'])
            for (let i = 0; i < pad2; i++) p2.nop('F')
            const hit1 = p1.connectLoop([{ pt: [0, 0], dir: 0 }], p2.verts, 20)
            if (!hit1) continue
            const hit2 = p2.connectLoop([{ pt: [2, 0], dir: 0, allowedMerge: 'R' }], p1.verts, 22)
            if (!hit2) continue
            return {
                name: '冰碎二段拨道',
                start: [1, 0],
                startDir: 0,
                edges: dedupEdges([...p1.edges, ...p2.edges])
            }
        }
    }
    const fallback = new RiscBuilder([0, 0], 0).ops(['ENT_CORE', 'OP_PUSH', 'OP_SUB', 'PHY_HEAT', 'PHY_FORCE', 'CTL_LEFT'])
    return { name: '冰碎二段拨道', start: [0, 0], startDir: 0, edges: dedupEdges(fallback.edges) }
}
function buildFrostGolemLoop(): SpellData {
    return buildLoopSpell('傀儡连召环', ['ENT_CORE', 'OP_PUSH', 'OP_SUB', 'PHY_HEAT', 'PHY_SOLID', 'PHY_SOLID', 'PHY_VITAL', 'ENT_FOCUS'])
}
function buildDeathBeam(): SpellData {
    const b = new RiscBuilder([0, 0], 0).ops(['ENT_CORE', 'OP_PUSH', 'OP_SUB', 'PHY_VITAL', 'SEN_ANGLE', 'PHY_FORCE', 'PHY_FORCE'])
    return { name: '秘法死光', start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildTimeField(): SpellData {
    const b = new RiscBuilder([0, 0], 0).ops(['ENT_CORE', 'OP_PUSH', 'OP_SUB', 'PHY_TIME', 'SEN_ANGLE', 'PHY_FORCE', 'ENT_FOCUS'])
    return { name: '时间扭曲场', start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildPhaseStealth(): SpellData {
    const b = new RiscBuilder([0, 0], 0).ops(['ENT_FOCUS', 'OP_PUSH', 'OP_SUB', 'PHY_SOLID', 'PHY_TIME'])
    return { name: '相位潜行', start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildDualCoreOrchestra(): SpellData {
    const b = new RiscBuilder([0, 0], 0).ops([
        'ENT_CORE', 'OP_PUSH', 'OP_DUP', 'OP_ADD', 'OP_PUSH', 'OP_ADD', 'SEN_SCAN',
        'OP_PUSH', 'OP_SUB', 'OP_MEM',
        'ENT_CORE', 'PHY_HEAT', 'SEN_ANGLE', 'PHY_FORCE',
        'OP_PUSH', 'OP_MEM', 'ENT_FOCUS', 'PHY_CHARGE', 'SEN_ANGLE', 'PHY_FORCE'
    ])
    return { name: '双核编号联控', start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
export function createDefaultGrimoire(): Record<SlotKey, SpellData> {
    return {
        S1: buildThermalBeamLoop(),
        S2: buildArcVortex(),
        S3: buildFrostGolem(),
        S4: buildHasteHealDash()
    }
}
export function getTutorialSpell(stepId: TutorialStepId): SpellData {
    if (stepId === 'step1') return buildBasicLaser()
    if (stepId === 'step2') return buildSteerCombo()
    if (stepId === 'step3') return buildArcVortex()
    if (stepId === 'step4') return buildHasteHealDash()
    return buildFrostGolemLoop()
}
export function getRecipeSpell(recipeId: string): SpellData | null {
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
