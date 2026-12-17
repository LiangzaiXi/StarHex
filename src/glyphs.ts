import type { FusionType, GlyphCategory, GlyphId, HexEdge, HexPoint, TurnCode } from './types'
export const HEX_DIRS: readonly HexPoint[] = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]
export const TURN_DELTAS: Record<TurnCode, number> = {
    F: 0,
    L: 5,
    R: 1,
    SL: 4,
    SR: 2
}
export interface GlyphDef {
    id: GlyphId
    category: GlyphCategory
    turns: readonly TurnCode[]
    turnKey: string
    ink: number
    previewPoints: HexPoint[]
    previewEdges: HexEdge[]
}
export function hexKey(q: number, r: number): string {
    return `${q},${r}`
}
export function stepHex(pt: HexPoint, dir: number, steps = 1): HexPoint {
    const d = HEX_DIRS[((dir % 6) + 6) % 6]
    return [pt[0] + d[0] * steps, pt[1] + d[1] * steps]
}
export function hexDir(a: HexPoint, b: HexPoint): number {
    const dq = b[0] - a[0]
    const dr = b[1] - a[1]
    for (let i = 0; i < 6; i++) {
        if (HEX_DIRS[i][0] === dq && HEX_DIRS[i][1] === dr) return i
    }
    return -1
}
export function relativeTurn(prevDir: number, nextDir: number): 'B' | TurnCode {
    const diff = (nextDir - prevDir + 6) % 6
    if (diff === 0) return 'F'
    if (diff === 5) return 'L'
    if (diff === 1) return 'R'
    if (diff === 4) return 'SL'
    if (diff === 2) return 'SR'
    return 'B'
}
export function canonicalEdge(a: HexPoint, b: HexPoint): HexEdge {
    if (a[0] < b[0] || (a[0] === b[0] && a[1] <= b[1])) {
        return [[a[0], a[1]], [b[0], b[1]]]
    }
    return [[b[0], b[1]], [a[0], a[1]]]
}
export function edgeKey(a: HexPoint, b: HexPoint): string {
    const e = canonicalEdge(a, b)
    return `${e[0][0]},${e[0][1]}|${e[1][0]},${e[1][1]}`
}
export function hexToCartesian(q: number, r: number): { x: number; y: number } {
    return {
        x: Math.sqrt(3) * q + (Math.sqrt(3) / 2) * r,
        y: 1.5 * r
    }
}
export function transformHexPt(pt: HexPoint, rot: number, flip = false): HexPoint {
    let q = pt[0]
    let r = pt[1]
    if (flip) r = -q - r
    const steps = ((rot % 6) + 6) % 6
    for (let i = 0; i < steps; i++) {
        const nq = -r
        const nr = q + r
        q = nq
        r = nr
    }
    return [q, r]
}
function buildMotifPreview(turns: readonly TurnCode[]): { points: HexPoint[]; edges: HexEdge[] } {
    const points: HexPoint[] = [[0, 0]]
    const edges: HexEdge[] = []
    let cur: HexPoint = [0, 0]
    let dir = 0
    for (const tc of turns) {
        dir = (dir + TURN_DELTAS[tc]) % 6
        const nxt = stepHex(cur, dir)
        edges.push(canonicalEdge(cur, nxt))
        points.push(nxt)
        cur = nxt
    }
    return { points, edges }
}
function defGlyph(id: GlyphId, category: GlyphCategory, turns: readonly TurnCode[], ink: number): GlyphDef {
    const built = buildMotifPreview(turns)
    return {
        id,
        category,
        turns,
        turnKey: turns.join('-'),
        ink,
        previewPoints: built.points,
        previewEdges: built.edges
    }
}
export const GLYPH_LIST: readonly GlyphDef[] = [
    defGlyph('ENT_CORE', 'entity', ['L', 'L'], 8),
    defGlyph('ENT_RELEASE', 'entity', ['R', 'R'], 10),
    defGlyph('ENT_FOCUS', 'entity', ['L', 'R'], 5),
    defGlyph('PHY_FORCE', 'physics', ['SL', 'SR'], 7),
    defGlyph('PHY_HEAT', 'physics', ['L', 'SR'], 7),
    defGlyph('PHY_CHARGE', 'physics', ['SR', 'SL'], 8),
    defGlyph('PHY_SOLID', 'physics', ['R', 'SL'], 7),
    defGlyph('PHY_VITAL', 'physics', ['SL', 'L'], 8),
    defGlyph('PHY_TIME', 'physics', ['SR', 'R'], 8),
    defGlyph('SEN_ANGLE', 'sensor', ['SL', 'R'], 4),
    defGlyph('SEN_TOUCH', 'sensor', ['L', 'SL'], 4),
    defGlyph('SEN_SCAN', 'sensor', ['SR', 'L'], 4),
    defGlyph('OP_ADD', 'logic', ['R', 'L'], 3),
    defGlyph('OP_MEM', 'logic', ['R', 'SR'], 4),
    defGlyph('OP_PUSH', 'logic', ['SL', 'F', 'F'], 3),
    defGlyph('OP_NEG', 'logic', ['SR', 'F', 'F'], 3),
    defGlyph('OP_DUP', 'logic', ['SL', 'F', 'L'], 3),
    defGlyph('OP_POP', 'logic', ['SR', 'F', 'R'], 3),
    defGlyph('OP_MUL', 'logic', ['SL', 'F', 'R'], 3),
    defGlyph('OP_SUB', 'logic', ['SR', 'F', 'L'], 3),
    defGlyph('OP_HALF', 'logic', ['SL', 'F', 'SL'], 3),
    defGlyph('OP_SWAP', 'logic', ['SR', 'F', 'SR'], 3),
    defGlyph('CTL_LEFT', 'logic', ['SL', 'F', 'SR'], 4),
    defGlyph('CTL_RIGHT', 'logic', ['SR', 'F', 'SL'], 4)
]
export const GLYPH_MAP: Record<GlyphId, GlyphDef> = Object.fromEntries(GLYPH_LIST.map((g) => [g.id, g])) as Record<GlyphId, GlyphDef>
export const TURN_GLYPH_MAP: Record<string, GlyphId> = Object.fromEntries(GLYPH_LIST.map((g) => [g.turnKey, g.id])) as Record<string, GlyphId>
export const NOP_TURN_KEYS: ReadonlySet<string> = new Set(['F', 'L-F', 'R-F'])
const prefixSet = new Set<string>()
for (const seq of [['F'], ['L', 'F'], ['R', 'F'], ...GLYPH_LIST.map((g) => g.turns)]) {
    for (let i = 1; i < seq.length; i++) {
        prefixSet.add(seq.slice(0, i).join('-'))
    }
}
export const TURN_PREFIX_SET: ReadonlySet<string> = prefixSet
export function transformPreviewPoints(def: GlyphDef, origin: HexPoint, rot = 0): HexPoint[] {
    return def.previewPoints.map((pt) => {
        const tPt = transformHexPt(pt, rot, false)
        return [origin[0] + tPt[0], origin[1] + tPt[1]] as HexPoint
    })
}
export function transformPreviewEdges(def: GlyphDef, origin: HexPoint, rot = 0): HexEdge[] {
    const pts = transformPreviewPoints(def, origin, rot)
    const out: HexEdge[] = []
    for (let i = 0; i < pts.length - 1; i++) {
        out.push(canonicalEdge(pts[i], pts[i + 1]))
    }
    return out
}
export function resolveVisualTheme(heat: number, charge: number, density: number, speed: number, vital = 0, timeScale = 0): FusionType {
    if (density < -0.25) return 'void'
    if (vital >= 30) return 'life'
    if (timeScale <= -0.35 || timeScale >= 0.45) {
        if (Math.abs(heat) < 35 && Math.abs(charge) < 30 && Math.abs(vital) < 30) return 'time'
    }
    if (heat >= 35) {
        if (density >= 1.35) return 'lava'
        if (density >= 0.55) return 'steam'
        return 'fire'
    }
    if (heat <= -30) {
        if (density >= 1.35) return 'shatter'
        if (density >= 0.55) return 'frostbite'
        return 'ice'
    }
    if (Math.abs(charge) >= 30) {
        if (density >= 0.55 && density < 1.35) return 'electro'
        if (speed >= 10) return 'storm'
        return 'lightning'
    }
    if (vital <= -30) return 'arcane'
    if (density >= 1.35) return 'earth'
    if (density >= 0.55) return 'water'
    if (speed >= 10) return 'wind'
    return 'arcane'
}
