import type { FusionType, GlyphCategory, GlyphId, HexEdge, HexPoint } from './types'
export const HEX_DIRS: readonly HexPoint[] = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]
export interface GlyphDef {
    id: GlyphId
    category: GlyphCategory
    isHollowForm: boolean
    ink: number
    manaCost: number
    previewEdges: HexEdge[]
    isGate?: boolean
    isDiode?: boolean
    diodeIn?: HexPoint
    diodeOut?: HexPoint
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
export function transformHexPt(pt: HexPoint, rot: number, flip: boolean): HexPoint {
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
function loopEdges(pts: HexPoint[]): HexEdge[] {
    const out: HexEdge[] = []
    for (let i = 0; i < pts.length; i++) {
        out.push(canonicalEdge(pts[i], pts[(i + 1) % pts.length]))
    }
    return out
}
function withChords(base: HexEdge[], chords: HexEdge[]): HexEdge[] {
    const map = new Map<string, HexEdge>()
    for (const e of [...base, ...chords]) {
        const c = canonicalEdge(e[0], e[1])
        map.set(edgeKey(c[0], c[1]), c)
    }
    return Array.from(map.values())
}
const TRI_OUTER = loopEdges([[0, 0], [1, 0], [1, -1]])
const DIA_OUTER = loopEdges([[0, 0], [1, 0], [2, -1], [1, -1]])
const TRAP_OUTER = loopEdges([[0, 0], [1, 0], [2, 0], [2, -1], [1, -1]])
const PARA_OUTER = loopEdges([[0, 0], [1, 0], [2, 0], [3, -1], [2, -1], [1, -1]])
const HEX_OUTER = loopEdges([[0, 0], [0, 1], [1, 1], [2, 0], [2, -1], [1, -1]])
const CHEV_OUTER = loopEdges([[0, 0], [1, -1], [2, -1], [2, 0], [1, 0], [0, 1]])
const DIODE_OUTER = loopEdges([[0, 0], [-1, 1], [0, 1], [1, 1], [2, 0], [2, -1], [1, -1], [0, -1]])
const HEX_RING_VERTS: HexPoint[] = [[2, 0], [1, 1], [0, 1], [0, 0], [1, -1], [2, -1]]
function spokedHex(spokes: number[]): HexEdge[] {
    return withChords(HEX_OUTER, spokes.map((i) => [[1, 0], HEX_RING_VERTS[i]] as HexEdge))
}
export const GLYPH_LIST: readonly GlyphDef[] = [
    { id: 'ENT_CORE', category: 'entity', isHollowForm: true, ink: 10, manaCost: 14, previewEdges: TRI_OUTER },
    { id: 'ENT_RELEASE', category: 'entity', isHollowForm: true, ink: 14, manaCost: 16, previewEdges: HEX_OUTER },
    { id: 'ENT_FOCUS', category: 'entity', isHollowForm: true, ink: 8, manaCost: 0, previewEdges: TRAP_OUTER },
    { id: 'ENT_HOME', category: 'entity', isHollowForm: true, ink: 6, manaCost: 0, previewEdges: DIA_OUTER },
    { id: 'PHY_FORCE', category: 'physics', isHollowForm: true, ink: 10, manaCost: 10, previewEdges: CHEV_OUTER },
    { id: 'PHY_HEAT', category: 'physics', isHollowForm: false, ink: 8, manaCost: 10, previewEdges: withChords(loopEdges([[0, 0], [0, 1], [1, 0], [1, -1]]), [[[0, 0], [1, 0]]]) },
    { id: 'PHY_CHARGE', category: 'physics', isHollowForm: false, ink: 10, manaCost: 12, previewEdges: withChords(PARA_OUTER, [[[1, 0], [1, -1]], [[1, 0], [2, -1]], [[2, 0], [2, -1]]]) },
    { id: 'PHY_SOLID', category: 'physics', isHollowForm: false, ink: 9, manaCost: 10, previewEdges: withChords(TRAP_OUTER, [[[1, 0], [1, -1]], [[1, 0], [2, -1]]]) },
    { id: 'SEN_ANGLE', category: 'sensor', isHollowForm: false, ink: 6, manaCost: 0, previewEdges: withChords(HEX_OUTER, [[[2, 0], [3, -1]], [[2, -1], [3, -1]]]) },
    { id: 'SEN_DIST', category: 'sensor', isHollowForm: false, ink: 6, manaCost: 0, previewEdges: withChords(PARA_OUTER, [[[2, 0], [3, 0]], [[3, -1], [3, 0]]]) },
    { id: 'SEN_LIFE', category: 'sensor', isHollowForm: false, ink: 6, manaCost: 0, previewEdges: spokedHex([0, 1, 3, 4]) },
    { id: 'SEN_TOUCH', category: 'sensor', isHollowForm: false, ink: 7, manaCost: 0, previewEdges: withChords(PARA_OUTER, [[[1, 0], [1, -1]]]) },
    { id: 'SEN_COUNT', category: 'sensor', isHollowForm: false, ink: 6, manaCost: 0, previewEdges: spokedHex([0, 2]) },
    { id: 'OP_DIODE', category: 'logic', isHollowForm: false, ink: 5, manaCost: 0, isDiode: true, diodeIn: [0, 0], diodeOut: [2, 0], previewEdges: DIODE_OUTER },
    { id: 'OP_GATE', category: 'logic', isHollowForm: false, ink: 6, manaCost: 0, isGate: true, previewEdges: withChords(TRAP_OUTER, [[[1, 0], [1, -1]]]) },
    { id: 'OP_PUSH', category: 'logic', isHollowForm: false, ink: 4, manaCost: 0, previewEdges: withChords(PARA_OUTER, [[[2, -1], [3, -2]], [[3, -1], [3, -2]]]) },
    { id: 'OP_DUP', category: 'logic', isHollowForm: false, ink: 4, manaCost: 0, previewEdges: withChords(CHEV_OUTER, [[[0, 0], [1, 0]], [[1, 0], [1, -1]]]) },
    { id: 'OP_SWAP', category: 'logic', isHollowForm: false, ink: 4, manaCost: 0, previewEdges: withChords(CHEV_OUTER, [[[0, 0], [1, 0]], [[1, 0], [2, -1]]]) },
    { id: 'OP_ADD', category: 'logic', isHollowForm: false, ink: 5, manaCost: 0, previewEdges: withChords(PARA_OUTER, [[[1, 0], [1, -1]], [[1, 0], [2, -1]]]) },
    { id: 'OP_SUB', category: 'logic', isHollowForm: false, ink: 5, manaCost: 0, previewEdges: withChords(CHEV_OUTER, [[[0, 0], [1, 0]]]) },
    { id: 'OP_MUL', category: 'logic', isHollowForm: false, ink: 6, manaCost: 0, previewEdges: withChords(CHEV_OUTER, [[[0, 0], [1, 0]], [[1, 0], [1, -1]], [[1, 0], [2, -1]]]) },
    { id: 'OP_POP', category: 'logic', isHollowForm: false, ink: 4, manaCost: 0, previewEdges: spokedHex([0, 5, 4]) },
    { id: 'OP_MEM', category: 'logic', isHollowForm: false, ink: 6, manaCost: 0, previewEdges: spokedHex([0, 5, 3]) }
]
export const GLYPH_MAP: Record<GlyphId, GlyphDef> = Object.fromEntries(GLYPH_LIST.map((g) => [g.id, g])) as Record<GlyphId, GlyphDef>
export interface OrientedTemplate {
    edges: HexEdge[]
    verts: HexPoint[]
    inPt?: HexPoint
    outPt?: HexPoint
}
export function buildOrientedTemplates(edges: HexEdge[], inPt?: HexPoint, outPt?: HexPoint): OrientedTemplate[] {
    const seen = new Set<string>()
    const out: OrientedTemplate[] = []
    for (let rot = 0; rot < 6; rot++) {
        for (const flip of [false, true]) {
            const transformed = edges.map(([a, b]) => canonicalEdge(transformHexPt(a, rot, flip), transformHexPt(b, rot, flip)))
            let minQ = Infinity
            let minR = Infinity
            for (const [a, b] of transformed) {
                for (const p of [a, b]) {
                    if (p[0] < minQ || (p[0] === minQ && p[1] < minR)) {
                        minQ = p[0]
                        minR = p[1]
                    }
                }
            }
            const shifted = transformed.map(([a, b]) => canonicalEdge([a[0] - minQ, a[1] - minR], [b[0] - minQ, b[1] - minR]))
            const sig = shifted.map(([a, b]) => edgeKey(a, b)).sort().join(';')
            if (seen.has(sig)) continue
            seen.add(sig)
            const vMap = new Map<string, HexPoint>()
            for (const [a, b] of shifted) {
                vMap.set(hexKey(a[0], a[1]), a)
                vMap.set(hexKey(b[0], b[1]), b)
            }
            const tpl: OrientedTemplate = { edges: shifted, verts: Array.from(vMap.values()) }
            if (inPt && outPt) {
                const ti = transformHexPt(inPt, rot, flip)
                const to = transformHexPt(outPt, rot, flip)
                tpl.inPt = [ti[0] - minQ, ti[1] - minR]
                tpl.outPt = [to[0] - minQ, to[1] - minR]
            }
            out.push(tpl)
        }
    }
    return out
}
export function transformPreviewEdges(def: GlyphDef, origin: HexPoint, rot = 0): HexEdge[] {
    return def.previewEdges.map(([a, b]) => {
        const ta = transformHexPt(a, rot, false)
        const tb = transformHexPt(b, rot, false)
        return canonicalEdge([origin[0] + ta[0], origin[1] + ta[1]], [origin[0] + tb[0], origin[1] + tb[1]])
    })
}
export function resolveVisualTheme(heat: number, charge: number, density: number, speed: number): FusionType {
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
    if (density >= 1.35) return 'earth'
    if (density >= 0.55) return 'water'
    if (speed >= 10) return 'wind'
    return 'arcane'
}
