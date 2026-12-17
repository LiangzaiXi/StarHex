import type { GlyphId, HexEdge, HexPoint, KeybindMap, SlotKey, SpellData, TurnCode, TutorialStepId } from './types'
import { canonicalEdge, edgeKey, GLYPH_MAP, hexDir, stepHex, TURN_DELTAS } from './glyphs'
import { t } from './i18n'
export const SLOT_KEYS: readonly SlotKey[] = ['S1', 'S2', 'S3', 'S4']
const STORAGE_KEY = 'starhex_grimoire_v9'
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
class PathBuilder {
    cur: HexPoint
    dir: number
    edges: HexEdge[]
    constructor(start: HexPoint = [0, 0], dir = 0) {
        this.cur = [start[0], start[1]]
        this.dir = ((dir % 6) + 6) % 6
        this.edges = []
    }
    go(steps = 1): this {
        for (let i = 0; i < steps; i++) {
            const nxt = stepHex(this.cur, this.dir)
            this.edges.push(canonicalEdge(this.cur, nxt))
            this.cur = nxt
        }
        return this
    }
    turn(tc: TurnCode): this {
        this.dir = (this.dir + TURN_DELTAS[tc]) % 6
        return this.go(1)
    }
    bend(tc: 'L' | 'R', after = 1): this {
        this.turn(tc)
        if (after > 0) this.go(after)
        return this
    }
    motif(id: GlyphId, trail = 1): this {
        for (const tc of GLYPH_MAP[id].turns) {
            this.turn(tc)
        }
        if (trail > 0) this.go(trail)
        return this
    }
    ops(code: string): this {
        for (const ch of code) {
            if (ch === 'F') this.go(1)
            else if (ch === 'L' || ch === 'R') this.turn(ch)
        }
        return this
    }
}
function buildSeekerFire(): SpellData {
    const b = new PathBuilder([0, 0], 0)
        .go(3)
        .motif('ENT_CORE')
        .motif('PHY_HEAT')
        .motif('SEN_ANGLE')
        .motif('PHY_FORCE', 3)
        .motif('ENT_RELEASE')
        .ops('LFLFLFLFFFFLFFFFFFFFF')
    return { name: t('defaultQ'), start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildLiquidArc(): SpellData {
    const b = new PathBuilder([0, 0], 0)
        .go(3)
        .motif('ENT_CORE')
        .motif('PHY_SOLID')
        .motif('PHY_CHARGE')
        .motif('SEN_ANGLE')
        .motif('PHY_FORCE')
        .motif('ENT_HOME')
        .ops('FLFFLFLFLFRF')
    return { name: t('defaultW'), start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildCryoRam(): SpellData {
    const b = new PathBuilder([0, 0], 0)
        .go(1)
        .motif('ENT_CORE')
        .motif('OP_PUSH')
        .motif('OP_SUB')
        .motif('PHY_HEAT')
        .motif('PHY_SOLID')
        .motif('PHY_SOLID')
        .motif('PHY_FORCE')
        .motif('ENT_HOME')
    return { name: t('defaultE'), start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildSolidDash(): SpellData {
    const b = new PathBuilder([0, 0], 0)
        .go(1)
        .motif('ENT_HOME')
        .motif('PHY_SOLID')
        .motif('PHY_FORCE')
    return { name: t('defaultR'), start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildBasicFire(): SpellData {
    const b = new PathBuilder([0, 0], 0)
        .go(1)
        .motif('ENT_CORE')
        .motif('PHY_HEAT')
        .motif('PHY_FORCE')
    return { name: '基础火球', start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildContactBlast(): SpellData {
    const bt = new PathBuilder([0, 0], 0)
        .go(1)
        .motif('ENT_CORE')
        .motif('PHY_HEAT')
        .motif('PHY_FORCE', 2)
        .bend('R', 5)
        .go(2)
        .motif('SEN_TOUCH', 2)
        .bend('R', 4)
    const f1p: HexPoint = [bt.cur[0], bt.cur[1]]
    const f1d = bt.dir
    const bl = new PathBuilder(f1p, (f1d + TURN_DELTAS.L) % 6)
        .go(2)
        .motif('ENT_RELEASE')
        .motif('ENT_HOME')
    const br = new PathBuilder(f1p, (f1d + TURN_DELTAS.R) % 6)
        .go(4)
        .bend('L', 3)
        .motif('SEN_LIFE', 2)
        .bend('L', 3)
    const f2p: HexPoint = [br.cur[0], br.cur[1]]
    const f2d = br.dir
    const br2 = new PathBuilder(f2p, (f2d + TURN_DELTAS.R) % 6)
        .go(2)
        .motif('ENT_HOME')
    const bl2 = new PathBuilder(f2p, (f2d + TURN_DELTAS.L) % 6)
        .go(2)
        .ops('RFRFFFFRFFFFFFFFFFFFRFRFRF')
    return {
        name: '触碰引爆弹',
        start: [0, 0],
        startDir: 0,
        edges: dedupEdges([...bt.edges, ...bl.edges, ...br.edges, ...br2.edges, ...bl2.edges])
    }
}
function buildLiquidShockLesson(): SpellData {
    const b = new PathBuilder([0, 0], 0)
        .go(1)
        .motif('ENT_CORE')
        .motif('PHY_SOLID')
        .motif('PHY_CHARGE')
        .motif('PHY_FORCE')
    return { name: '导电雷核', start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildCryoLoopLesson(): SpellData {
    const b = new PathBuilder([0, 0], 0)
        .go(3)
        .motif('ENT_CORE')
        .motif('OP_PUSH')
        .motif('OP_SUB')
        .motif('PHY_HEAT')
        .motif('SEN_ANGLE')
        .motif('PHY_FORCE')
        .ops('LFLFLFFFFFLFFFFF')
    return { name: '极寒连发环', start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
function buildTelekinesis(): SpellData {
    const b = new PathBuilder([0, 0], 0)
        .go(1)
        .motif('ENT_FOCUS')
        .motif('SEN_ANGLE')
        .motif('PHY_FORCE')
        .motif('ENT_HOME')
    return { name: '念力抛摔', start: [0, 0], startDir: 0, edges: dedupEdges(b.edges) }
}
export function createDefaultGrimoire(): Record<SlotKey, SpellData> {
    return {
        S1: buildSeekerFire(),
        S2: buildLiquidArc(),
        S3: buildCryoRam(),
        S4: buildSolidDash()
    }
}
export function getTutorialSpell(stepId: TutorialStepId): SpellData {
    if (stepId === 'step1') return buildBasicFire()
    if (stepId === 'step2') return buildContactBlast()
    if (stepId === 'step3') return buildLiquidShockLesson()
    if (stepId === 'step4') return buildSolidDash()
    return buildCryoLoopLesson()
}
export function getRecipeSpell(recipeId: string): SpellData | null {
    if (recipeId === 'seeker') return buildSeekerFire()
    if (recipeId === 'liquid_arc') return buildLiquidArc()
    if (recipeId === 'cryo_ram') return buildCryoRam()
    if (recipeId === 'solid_dash') return buildSolidDash()
    if (recipeId === 'contact_blast') return buildContactBlast()
    if (recipeId === 'telekinesis') return buildTelekinesis()
    return null
}
export function encodeStarCode(spell: SpellData): string {
    const payload = {
        v: 7,
        n: spell.name,
        s: spell.start,
        d: ((spell.startDir ?? 0) % 6 + 6) % 6,
        e: spell.edges.map(([a, b]) => [a[0], a[1], b[0], b[1]])
    }
    const bytes = new TextEncoder().encode(JSON.stringify(payload))
    let bin = ''
    for (const b of bytes) bin += String.fromCharCode(b)
    return 'STAR7-' + btoa(bin)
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
    if (!raw.startsWith('STAR7-') && !raw.startsWith('STAR6-') && !raw.startsWith('STAR5-') && !raw.startsWith('STAR4-')) return null
    try {
        const bin = atob(raw.slice(6))
        const bytes = new Uint8Array(bin.length)
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
        const data = JSON.parse(new TextDecoder().decode(bytes)) as { v?: number; n?: unknown; s?: unknown; d?: unknown; e?: unknown }
        if ((data.v !== 7 && data.v !== 6 && data.v !== 5 && data.v !== 4) || typeof data.n !== 'string' || !Array.isArray(data.e)) return null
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
