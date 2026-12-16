import type { ElementType, FormType, FusionType, GlyphCategory, GlyphId, HexEdge, HexPoint, TriggerKind } from './types'
export const HEX_DIRS: readonly HexPoint[] = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]
export interface GlyphDef {
    id: GlyphId
    category: GlyphCategory
    isForm: boolean
    isHollowForm: boolean
    ink: number
    previewEdges: HexEdge[]
    element?: ElementType
    form?: FormType
    triggerKind?: TriggerKind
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
const BIG_TRI_OUTER = loopEdges([[0, 0], [1, 0], [2, 0], [2, -1], [2, -2], [1, -1]])
const DIODE_OUTER = loopEdges([[0, 0], [-1, 1], [0, 1], [1, 1], [2, 0], [2, -1], [1, -1], [0, -1]])
const HEX_RING_VERTS: HexPoint[] = [[2, 0], [1, 1], [0, 1], [0, 0], [1, -1], [2, -1]]
function spokedHex(spokes: number[]): HexEdge[] {
    return withChords(HEX_OUTER, spokes.map((i) => [[1, 0], HEX_RING_VERTS[i]] as HexEdge))
}
export const GLYPH_LIST: readonly GlyphDef[] = [
    { id: 'EL_FIRE', category: 'element', isForm: false, isHollowForm: false, ink: 8, element: 'fire', previewEdges: withChords(loopEdges([[0, 0], [0, 1], [1, 0], [1, -1]]), [[[0, 0], [1, 0]]]) },
    { id: 'EL_ICE', category: 'element', isForm: false, isHollowForm: false, ink: 8, element: 'ice', previewEdges: spokedHex([0, 2, 4]) },
    { id: 'EL_LIGHTNING', category: 'element', isForm: false, isHollowForm: false, ink: 10, element: 'lightning', previewEdges: withChords(PARA_OUTER, [[[1, 0], [1, -1]], [[1, 0], [2, -1]], [[2, 0], [2, -1]]]) },
    { id: 'EL_WATER', category: 'element', isForm: false, isHollowForm: false, ink: 9, element: 'water', previewEdges: withChords(CHEV_OUTER, [[[1, 0], [1, -1]]]) },
    { id: 'EL_WIND', category: 'element', isForm: false, isHollowForm: false, ink: 9, element: 'wind', previewEdges: withChords(PARA_OUTER, [[[1, -1], [2, -2]], [[2, -1], [2, -2]]]) },
    { id: 'EL_EARTH', category: 'element', isForm: false, isHollowForm: false, ink: 9, element: 'earth', previewEdges: withChords(TRAP_OUTER, [[[1, 0], [1, -1]], [[1, 0], [2, -1]]]) },
    { id: 'EL_ARCANE', category: 'element', isForm: false, isHollowForm: false, ink: 12, element: 'arcane', previewEdges: withChords(BIG_TRI_OUTER, [[[1, 0], [1, -1]], [[1, -1], [2, -1]], [[2, -1], [1, 0]]]) },
    { id: 'FORM_BOLT', category: 'form', isForm: true, isHollowForm: true, ink: 10, form: 'bolt', previewEdges: TRI_OUTER },
    { id: 'FORM_SHIELD', category: 'form', isForm: true, isHollowForm: true, ink: 12, form: 'shield', previewEdges: DIA_OUTER },
    { id: 'FORM_TRAP', category: 'form', isForm: true, isHollowForm: true, ink: 13, form: 'trap', previewEdges: TRAP_OUTER },
    { id: 'FORM_BEAM', category: 'form', isForm: true, isHollowForm: true, ink: 14, form: 'beam', previewEdges: PARA_OUTER },
    { id: 'FORM_NOVA', category: 'form', isForm: true, isHollowForm: true, ink: 16, form: 'nova', previewEdges: HEX_OUTER },
    { id: 'FORM_DASH', category: 'form', isForm: true, isHollowForm: true, ink: 14, form: 'dash', previewEdges: CHEV_OUTER },
    { id: 'FORM_CHAIN', category: 'form', isForm: true, isHollowForm: false, ink: 14, form: 'chain', previewEdges: withChords(HEX_OUTER, [[[-1, 1], [0, 0]], [[-1, 1], [0, 1]], [[3, -1], [2, 0]], [[3, -1], [2, -1]]]) },
    { id: 'MOD_SPLIT', category: 'modifier', isForm: false, isHollowForm: false, ink: 9, previewEdges: withChords(BIG_TRI_OUTER, [[[1, 0], [1, -1]], [[1, 0], [2, -1]]]) },
    { id: 'MOD_PIERCE', category: 'modifier', isForm: false, isHollowForm: false, ink: 8, previewEdges: withChords(BIG_TRI_OUTER, [[[1, 0], [1, -1]]]) },
    { id: 'MOD_HOMING', category: 'modifier', isForm: false, isHollowForm: false, ink: 9, previewEdges: spokedHex([0, 3]) },
    { id: 'MOD_AMP', category: 'modifier', isForm: false, isHollowForm: false, ink: 10, previewEdges: spokedHex([0, 5]) },
    { id: 'TRG_HIT', category: 'trigger', isForm: false, isHollowForm: false, ink: 11, triggerKind: 'hit', previewEdges: withChords(PARA_OUTER, [[[1, 0], [1, -1]]]) },
    { id: 'TRG_RIDE', category: 'trigger', isForm: false, isHollowForm: false, ink: 12, triggerKind: 'ride', previewEdges: withChords(PARA_OUTER, [[[1, 0], [2, -1]]]) },
    { id: 'TRG_EXPIRE', category: 'trigger', isForm: false, isHollowForm: false, ink: 11, triggerKind: 'expire', previewEdges: withChords(PARA_OUTER, [[[1, 0], [1, -1]], [[2, 0], [2, -1]]]) },
    { id: 'SEN_ANGLE', category: 'sensor', isForm: false, isHollowForm: false, ink: 7, previewEdges: withChords(HEX_OUTER, [[[2, 0], [3, -1]], [[2, -1], [3, -1]]]) },
    { id: 'SEN_DIST', category: 'sensor', isForm: false, isHollowForm: false, ink: 7, previewEdges: withChords(PARA_OUTER, [[[2, 0], [3, 0]], [[3, -1], [3, 0]]]) },
    { id: 'SEN_SELF', category: 'sensor', isForm: false, isHollowForm: false, ink: 7, previewEdges: spokedHex([0, 1, 3, 4]) },
    { id: 'SEN_COUNT', category: 'sensor', isForm: false, isHollowForm: false, ink: 7, previewEdges: spokedHex([0, 2]) },
    { id: 'OP_DIODE', category: 'logic', isForm: false, isHollowForm: false, ink: 5, isDiode: true, diodeIn: [0, 0], diodeOut: [2, 0], previewEdges: DIODE_OUTER },
    { id: 'OP_GATE', category: 'logic', isForm: false, isHollowForm: false, ink: 6, isGate: true, previewEdges: withChords(TRAP_OUTER, [[[1, 0], [1, -1]]]) },
    { id: 'OP_PUSH', category: 'logic', isForm: false, isHollowForm: false, ink: 4, previewEdges: withChords(PARA_OUTER, [[[2, -1], [3, -2]], [[3, -1], [3, -2]]]) },
    { id: 'OP_DUP', category: 'logic', isForm: false, isHollowForm: false, ink: 4, previewEdges: withChords(CHEV_OUTER, [[[0, 0], [1, 0]], [[1, 0], [1, -1]]]) },
    { id: 'OP_SWAP', category: 'logic', isForm: false, isHollowForm: false, ink: 4, previewEdges: withChords(CHEV_OUTER, [[[0, 0], [1, 0]], [[1, 0], [2, -1]]]) },
    { id: 'OP_ADD', category: 'logic', isForm: false, isHollowForm: false, ink: 5, previewEdges: withChords(PARA_OUTER, [[[1, 0], [1, -1]], [[1, 0], [2, -1]]]) },
    { id: 'OP_SUB', category: 'logic', isForm: false, isHollowForm: false, ink: 5, previewEdges: withChords(CHEV_OUTER, [[[0, 0], [1, 0]]]) },
    { id: 'OP_MUL', category: 'logic', isForm: false, isHollowForm: false, ink: 6, previewEdges: withChords(CHEV_OUTER, [[[0, 0], [1, 0]], [[1, 0], [1, -1]], [[1, 0], [2, -1]]]) },
    { id: 'OP_POP', category: 'logic', isForm: false, isHollowForm: false, ink: 5, previewEdges: spokedHex([0, 5, 4]) },
    { id: 'OP_MEM', category: 'logic', isForm: false, isHollowForm: false, ink: 6, previewEdges: spokedHex([0, 5, 3]) }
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
export function resolveFusion(elements: ElementType[]): { fusion: FusionType; powerMult: number; areaMult: number } {
    if (elements.length === 0) {
        return { fusion: 'arcane', powerMult: 1, areaMult: 1 }
    }
    const has = (el: ElementType): boolean => elements.includes(el)
    const arcaneBoost = has('arcane') ? 1.35 : 1
    const windBoost = has('wind') ? 1.4 : 1
    if (has('fire') && has('water')) {
        return { fusion: 'steam', powerMult: 1.25 * arcaneBoost, areaMult: 1.35 * windBoost }
    }
    if (has('water') && has('lightning')) {
        return { fusion: 'electro', powerMult: 1.55 * arcaneBoost, areaMult: 1.2 * windBoost }
    }
    if (has('water') && has('ice')) {
        return { fusion: 'frostbite', powerMult: 1.3 * arcaneBoost, areaMult: 1.15 * windBoost }
    }
    if (has('fire') && has('earth')) {
        return { fusion: 'lava', powerMult: 1.5 * arcaneBoost, areaMult: 1.25 * windBoost }
    }
    if (has('fire') && has('ice')) {
        return { fusion: 'shatter', powerMult: 1.2 * arcaneBoost, areaMult: 1.45 * windBoost }
    }
    if (has('wind') && elements.some((e) => e !== 'wind')) {
        return { fusion: 'storm', powerMult: 1.2 * arcaneBoost, areaMult: 1.55 }
    }
    const primary = elements[elements.length - 1]
    const stackBonus = 1 + (elements.length - 1) * 0.22
    return { fusion: primary, powerMult: stackBonus * arcaneBoost, areaMult: windBoost }
}