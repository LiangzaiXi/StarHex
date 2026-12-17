import type { GlyphId, HexEdge, HexPoint, KeybindMap, SlotKey, SpellData, TutorialStepId } from './types'
import { canonicalEdge, edgeKey, GLYPH_MAP, hexDir, transformPreviewEdges } from './glyphs'
import { t } from './i18n'
export const SLOT_KEYS: readonly SlotKey[] = ['S1', 'S2', 'S3', 'S4']
const STORAGE_KEY = 'starhex_grimoire_v8'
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
function pathToEdges(pts: HexPoint[]): HexEdge[] {
    const out: HexEdge[] = []
    for (let i = 1; i < pts.length; i++) {
        out.push(canonicalEdge(pts[i - 1], pts[i]))
    }
    return out
}
function stamp(id: GlyphId, origin: HexPoint, rot = 0): HexEdge[] {
    return transformPreviewEdges(GLYPH_MAP[id], origin, rot)
}
function buildSeekerFire(): SpellData {
    return {
        name: t('defaultQ'),
        start: [-6, 0],
        edges: dedupEdges([
            ...pathToEdges([[-6, 0], [-5, 0]]),
            ...stamp('ENT_CORE', [-5, 0], 0),
            ...pathToEdges([[-4, 0], [-3, 0]]),
            ...stamp('PHY_HEAT', [-3, 0], 0),
            ...pathToEdges([[-2, 0], [-1, 0]]),
            ...stamp('SEN_ANGLE', [-1, 0], 0),
            ...pathToEdges([[1, 0], [2, 0], [3, 0]]),
            ...stamp('PHY_FORCE', [3, 0], 0),
            ...pathToEdges([[5, 0], [6, 0], [6, 1], [5, 2], [4, 2]]),
            ...stamp('ENT_RELEASE', [2, 2], 0),
            ...pathToEdges([[2, 2], [1, 2], [1, 3], [0, 3], [-1, 3]]),
            ...stamp('OP_DIODE', [-1, 3], 3),
            ...pathToEdges([[-3, 3], [-4, 3], [-5, 3], [-6, 3], [-6, 2], [-6, 1], [-6, 0]])
        ])
    }
}
function buildLiquidArc(): SpellData {
    return {
        name: t('defaultW'),
        start: [-6, 0],
        edges: dedupEdges([
            ...pathToEdges([[-6, 0], [-5, 0]]),
            ...stamp('ENT_CORE', [-5, 0], 0),
            ...pathToEdges([[-4, 0], [-3, 0]]),
            ...stamp('PHY_SOLID', [-3, 0], 0),
            ...pathToEdges([[-1, 0], [0, 0]]),
            ...stamp('PHY_CHARGE', [0, 0], 0),
            ...pathToEdges([[2, 0], [3, 0], [4, 0]]),
            ...stamp('SEN_ANGLE', [4, 0], 0),
            ...pathToEdges([[6, 0], [7, 0], [8, 0]]),
            ...stamp('PHY_FORCE', [8, 0], 0),
            ...pathToEdges([[10, 0], [10, 1], [9, 2], [8, 3], [7, 3], [6, 3], [5, 3]]),
            ...stamp('ENT_HOME', [4, 3], 0),
            ...pathToEdges([[4, 3], [3, 3], [2, 3], [1, 3]]),
            ...stamp('OP_DIODE', [1, 3], 3),
            ...pathToEdges([[-1, 3], [-2, 3], [-3, 3], [-4, 3], [-5, 3], [-6, 3], [-6, 2], [-6, 1], [-6, 0]])
        ])
    }
}
function buildCryoRam(): SpellData {
    return {
        name: t('defaultE'),
        start: [-7, 0],
        edges: dedupEdges([
            ...pathToEdges([[-7, 0], [-6, 0]]),
            ...stamp('ENT_CORE', [-6, 0], 0),
            ...pathToEdges([[-5, 0], [-4, 0]]),
            ...stamp('OP_PUSH', [-4, 0], 0),
            ...pathToEdges([[-2, 0], [-1, 0], [0, 0]]),
            ...stamp('OP_SUB', [0, 0], 0),
            ...pathToEdges([[2, 0], [3, 0]]),
            ...stamp('PHY_HEAT', [3, 0], 0),
            ...pathToEdges([[4, 0], [5, 0]]),
            ...stamp('PHY_SOLID', [5, 0], 0),
            ...pathToEdges([[7, 0], [8, 0]]),
            ...stamp('PHY_SOLID', [8, 0], 0),
            ...pathToEdges([[10, 0], [11, 0]]),
            ...stamp('PHY_FORCE', [11, 0], 0),
            ...pathToEdges([[13, 0], [14, 0]]),
            ...stamp('ENT_HOME', [14, 0], 0)
        ])
    }
}
function buildSolidDash(): SpellData {
    return {
        name: t('defaultR'),
        start: [-4, 0],
        edges: dedupEdges([
            ...pathToEdges([[-4, 0], [-3, 0]]),
            ...stamp('ENT_HOME', [-3, 0], 0),
            ...pathToEdges([[-2, 0], [-1, 0]]),
            ...stamp('PHY_SOLID', [-1, 0], 0),
            ...pathToEdges([[1, 0], [2, 0]]),
            ...stamp('PHY_FORCE', [2, 0], 0)
        ])
    }
}
function buildBasicFire(): SpellData {
    return {
        name: '基础火球',
        start: [-4, 0],
        edges: dedupEdges([
            ...pathToEdges([[-4, 0], [-3, 0]]),
            ...stamp('ENT_CORE', [-3, 0], 0),
            ...pathToEdges([[-2, 0], [-1, 0]]),
            ...stamp('PHY_HEAT', [-1, 0], 0),
            ...pathToEdges([[0, 0], [1, 0]]),
            ...stamp('PHY_FORCE', [1, 0], 0)
        ])
    }
}
function buildContactBlast(): SpellData {
    return {
        name: '触碰引爆弹',
        start: [-7, 0],
        edges: dedupEdges([
            ...pathToEdges([[-7, 0], [-6, 0]]),
            ...stamp('ENT_CORE', [-6, 0], 0),
            ...pathToEdges([[-5, 0], [-4, 0]]),
            ...stamp('PHY_HEAT', [-4, 0], 0),
            ...pathToEdges([[-3, 0], [-2, 0]]),
            ...stamp('PHY_FORCE', [-2, 0], 0),
            ...pathToEdges([[0, 0], [1, 0], [2, 0]]),
            ...stamp('SEN_TOUCH', [2, 0], 0),
            ...pathToEdges([[4, 0], [5, 0], [6, 0]]),
            ...stamp('OP_GATE', [6, 0], 0),
            ...pathToEdges([[8, 0], [9, 0]]),
            ...stamp('ENT_RELEASE', [9, 0], 0),
            ...pathToEdges([[11, 0], [12, 0]]),
            ...stamp('ENT_HOME', [12, 0], 0),
            ...pathToEdges([[8, 0], [8, 1], [7, 2], [6, 3], [5, 3], [4, 3]]),
            ...stamp('SEN_LIFE', [2, 3], 0),
            ...pathToEdges([[2, 3], [1, 3], [0, 3]]),
            ...stamp('OP_GATE', [0, 3], 3),
            ...pathToEdges([[-2, 3], [-3, 3], [-2, 2], [-1, 2], [0, 1], [1, 0]])
        ])
    }
}
function buildLiquidShockLesson(): SpellData {
    return {
        name: '导电雷核',
        start: [-5, 0],
        edges: dedupEdges([
            ...pathToEdges([[-5, 0], [-4, 0]]),
            ...stamp('ENT_CORE', [-4, 0], 0),
            ...pathToEdges([[-3, 0], [-2, 0]]),
            ...stamp('PHY_SOLID', [-2, 0], 0),
            ...pathToEdges([[0, 0], [1, 0]]),
            ...stamp('PHY_CHARGE', [1, 0], 0),
            ...pathToEdges([[3, 0], [4, 0], [5, 0]]),
            ...stamp('PHY_FORCE', [5, 0], 0)
        ])
    }
}
function buildCryoLoopLesson(): SpellData {
    return {
        name: '极寒连发环',
        start: [-6, 0],
        edges: dedupEdges([
            ...pathToEdges([[-6, 0], [-5, 0]]),
            ...stamp('ENT_CORE', [-5, 0], 0),
            ...pathToEdges([[-4, 0], [-3, 0]]),
            ...stamp('OP_PUSH', [-3, 0], 0),
            ...pathToEdges([[-1, 0], [0, 0], [1, 0]]),
            ...stamp('OP_SUB', [1, 0], 0),
            ...pathToEdges([[3, 0], [4, 0]]),
            ...stamp('PHY_HEAT', [4, 0], 0),
            ...pathToEdges([[5, 0], [6, 0]]),
            ...stamp('SEN_ANGLE', [6, 0], 0),
            ...pathToEdges([[8, 0], [9, 0], [10, 0]]),
            ...stamp('PHY_FORCE', [10, 0], 0),
            ...pathToEdges([[12, 0], [12, 1], [11, 2], [10, 3], [9, 3], [8, 3], [7, 3], [6, 3], [5, 3], [4, 3], [3, 3], [2, 3]]),
            ...stamp('OP_DIODE', [2, 3], 3),
            ...pathToEdges([[0, 3], [-1, 3], [-2, 3], [-3, 3], [-4, 3], [-5, 3], [-6, 3], [-6, 2], [-6, 1], [-6, 0]])
        ])
    }
}
function buildTelekinesis(): SpellData {
    return {
        name: '念力抛摔',
        start: [-5, 0],
        edges: dedupEdges([
            ...pathToEdges([[-5, 0], [-4, 0]]),
            ...stamp('ENT_FOCUS', [-4, 0], 0),
            ...pathToEdges([[-2, 0], [-1, 0]]),
            ...stamp('SEN_ANGLE', [-1, 0], 0),
            ...pathToEdges([[1, 0], [2, 0], [3, 0]]),
            ...stamp('PHY_FORCE', [3, 0], 0),
            ...pathToEdges([[5, 0], [6, 0]]),
            ...stamp('ENT_HOME', [6, 0], 0)
        ])
    }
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
        v: 6,
        n: spell.name,
        s: spell.start,
        e: spell.edges.map(([a, b]) => [a[0], a[1], b[0], b[1]])
    }
    const bytes = new TextEncoder().encode(JSON.stringify(payload))
    let bin = ''
    for (const b of bytes) bin += String.fromCharCode(b)
    return 'STAR6-' + btoa(bin)
}
function validateSpell(raw: unknown): SpellData | null {
    if (!raw || typeof raw !== 'object') return null
    const obj = raw as { name?: unknown; start?: unknown; edges?: unknown }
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
    return { name: obj.name.slice(0, 16) || t('importedSpell'), start, edges: clean }
}
export function decodeStarCode(code: string): SpellData | null {
    const raw = code.trim()
    if (!raw.startsWith('STAR6-') && !raw.startsWith('STAR5-') && !raw.startsWith('STAR4-')) return null
    try {
        const bin = atob(raw.slice(6))
        const bytes = new Uint8Array(bin.length)
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
        const data = JSON.parse(new TextDecoder().decode(bytes)) as { v?: number; n?: unknown; s?: unknown; e?: unknown }
        if ((data.v !== 6 && data.v !== 5 && data.v !== 4) || typeof data.n !== 'string' || !Array.isArray(data.e)) return null
        const edges: HexEdge[] = []
        for (const item of data.e) {
            if (!Array.isArray(item) || item.length !== 4) return null
            edges.push([[Number(item[0]), Number(item[1])], [Number(item[2]), Number(item[3])]])
        }
        return validateSpell({ name: data.n, start: data.s ?? null, edges })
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
