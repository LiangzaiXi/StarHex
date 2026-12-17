export type SlotKey = 'S1' | 'S2' | 'S3' | 'S4'
export type KeybindMap = Record<SlotKey, string>
export type AppMode = 'prep' | 'combat'
export type HexPoint = [number, number]
export type HexEdge = [HexPoint, HexPoint]
export type GlyphCategory = 'entity' | 'physics' | 'sensor' | 'logic'
export type FusionType = 'fire' | 'ice' | 'lightning' | 'water' | 'wind' | 'earth' | 'arcane' | 'steam' | 'electro' | 'frostbite' | 'lava' | 'shatter' | 'storm'
export type FocusKind = 'wizard' | 'core' | 'enemy'
export type TutorialStepId = 'step1' | 'step2' | 'step3' | 'step4' | 'step5'
export type GlyphId =
    | 'ENT_CORE'
    | 'ENT_RELEASE'
    | 'ENT_FOCUS'
    | 'ENT_HOME'
    | 'PHY_FORCE'
    | 'PHY_HEAT'
    | 'PHY_CHARGE'
    | 'PHY_SOLID'
    | 'SEN_ANGLE'
    | 'SEN_DIST'
    | 'SEN_LIFE'
    | 'SEN_TOUCH'
    | 'SEN_COUNT'
    | 'OP_DIODE'
    | 'OP_GATE'
    | 'OP_PUSH'
    | 'OP_DUP'
    | 'OP_SWAP'
    | 'OP_ADD'
    | 'OP_SUB'
    | 'OP_MUL'
    | 'OP_POP'
    | 'OP_MEM'
export interface SpellData {
    name: string
    start: HexPoint | null
    edges: HexEdge[]
}
export interface CompiledModule {
    id: string
    glyph: GlyphId
    category: GlyphCategory
    isEntity: boolean
    isPhysics: boolean
    isSensor: boolean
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
export interface SparkVisual {
    from: HexPoint
    to: HexPoint
    progress: number
}
export interface FocusSnapshot {
    id: number
    kind: FocusKind
    alive: boolean
    nearestEnemyAngle: number
    nearestEnemyDist: number
    nearbyEnemyCount: number
    aimAngle: number
    moveAngle: number
    vitality: number
    contacts: number
    heat: number
    charge: number
    density: number
}
export interface LastActionLog {
    glyph: GlyphId
    focusKind: FocusKind
    heat: number
    charge: number
    density: number
    size: number
}
export interface WorldBridge {
    getFocus(focusId: number): FocusSnapshot
    consumeContacts(focusId: number): number
    spawnCore(fromFocusId: number, size: number): number
    selectFocus(fromFocusId: number, selector: number): number
    applyForce(focusId: number, angle: number, strength: number, hasExplicitAngle: boolean): void
    applyHeat(focusId: number, delta: number): void
    applyCharge(focusId: number, delta: number): void
    applyDensity(focusId: number, delta: number): void
    releaseFocus(focusId: number, size: number): number
}
export interface ArenaHudState {
    hp: number
    shields: number
    score: number
    coreCount: number
    reactionText: string
}
