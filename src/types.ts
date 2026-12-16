export type SlotKey = 'S1' | 'S2' | 'S3' | 'S4'
export type KeybindMap = Record<SlotKey, string>
export type AppMode = 'prep' | 'combat'
export type HexPoint = [number, number]
export type HexEdge = [HexPoint, HexPoint]
export type GlyphCategory = 'element' | 'form' | 'modifier' | 'trigger' | 'sensor' | 'logic'
export type ElementType = 'fire' | 'ice' | 'lightning' | 'water' | 'wind' | 'earth' | 'arcane'
export type FusionType = ElementType | 'steam' | 'electro' | 'frostbite' | 'lava' | 'shatter' | 'storm'
export type FormType = 'bolt' | 'beam' | 'nova' | 'chain' | 'shield' | 'trap' | 'dash'
export type TriggerKind = 'hit' | 'ride' | 'expire'
export type GlyphId =
    | 'EL_FIRE'
    | 'EL_ICE'
    | 'EL_LIGHTNING'
    | 'EL_WATER'
    | 'EL_WIND'
    | 'EL_EARTH'
    | 'EL_ARCANE'
    | 'FORM_BOLT'
    | 'FORM_BEAM'
    | 'FORM_NOVA'
    | 'FORM_SHIELD'
    | 'FORM_CHAIN'
    | 'FORM_TRAP'
    | 'FORM_DASH'
    | 'MOD_SPLIT'
    | 'MOD_PIERCE'
    | 'MOD_HOMING'
    | 'MOD_AMP'
    | 'TRG_HIT'
    | 'TRG_RIDE'
    | 'TRG_EXPIRE'
    | 'SEN_ANGLE'
    | 'SEN_DIST'
    | 'SEN_SELF'
    | 'SEN_COUNT'
    | 'OP_PUSH'
    | 'OP_ADD'
    | 'OP_SUB'
    | 'OP_MUL'
    | 'OP_DUP'
    | 'OP_SWAP'
    | 'OP_POP'
    | 'OP_MEM'
    | 'OP_GATE'
    | 'OP_DIODE'
export interface SpellData {
    name: string
    start: HexPoint | null
    edges: HexEdge[]
}
export interface CompiledModule {
    id: string
    glyph: GlyphId
    category: GlyphCategory
    form: FormType | null
    triggerKind: TriggerKind | null
    isGate: boolean
    isDiode: boolean
    diodeInKey: string | null
    diodeOutKey: string | null
    isHollow: boolean
    size: number
    cycle: HexPoint[]
    edges: HexEdge[]
    edgeKeys: Set<string>
    vertexKeys: Set<string>
    adj: Map<string, string[]>
    centroid: { x: number; y: number }
    reachable: boolean
}
export interface CompiledWire {
    key: string
    a: HexPoint
    b: HexPoint
    aKey: string
    bKey: string
    reachable: boolean
    flowDir: number
    isTriggerEdge: boolean
    isDashed: boolean
}
export interface CompiledSpell {
    startKey: string | null
    modules: CompiledModule[]
    moduleMap: Map<string, CompiledModule>
    modulesByVertex: Map<string, CompiledModule[]>
    wires: CompiledWire[]
    wireAdj: Map<string, string[]>
    vertexCoords: Map<string, HexPoint>
    edgeSet: Set<string>
    hasLoop: boolean
    inkCost: number
}
export interface SpellPouch {
    elements: ElementType[]
    split: number
    pierce: number
    homing: boolean
    amp: number
}
export interface PayloadSpec {
    kind: TriggerKind
    entryKey: string
    fromKey: string
    immediate: boolean
}
export interface SpellCastEvent {
    form: FormType
    size: number
    elements: ElementType[]
    fusion: FusionType
    angle: number
    split: number
    pierce: number
    homing: boolean
    power: number
    area: number
    payloads: PayloadSpec[]
}
export interface SparkVisual {
    from: HexPoint
    to: HexPoint
    progress: number
}
export interface CombatAction {
    type: 'FIRE' | 'SHIELD' | 'DASH'
    angle: number
}
export interface ArenaState {
    nearestEnemyAngle: number
    nearestEnemyDist: number
    nearbyEnemyCount: number
    aimAngle: number
    moveAngle: number
    hp: number
    shields: number
    score: number
}