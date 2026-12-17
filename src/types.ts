export type SlotKey = 'S1' | 'S2' | 'S3' | 'S4'
export type KeybindMap = Record<SlotKey, string>
export type AppMode = 'prep' | 'combat'
export type HexPoint = [number, number]
export type HexEdge = [HexPoint, HexPoint]
export type GlyphCategory = 'entity' | 'physics' | 'sensor' | 'logic'
export type FusionType = 'fire' | 'ice' | 'lightning' | 'water' | 'wind' | 'earth' | 'arcane' | 'steam' | 'electro' | 'frostbite' | 'lava' | 'shatter' | 'storm' | 'life' | 'void' | 'time'
export type FocusKind = 'wizard' | 'core' | 'enemy'
export type TutorialStepId = 'step1' | 'step2' | 'step3' | 'step4' | 'step5'
export type TurnCode = 'F' | 'L' | 'R' | 'SL' | 'SR'
export type GlyphId =
    | 'ENT_CORE'
    | 'ENT_RELEASE'
    | 'ENT_FOCUS'
    | 'PHY_FORCE'
    | 'PHY_HEAT'
    | 'PHY_CHARGE'
    | 'PHY_SOLID'
    | 'PHY_VITAL'
    | 'PHY_TIME'
    | 'CTL_LEFT'
    | 'CTL_RIGHT'
    | 'SEN_ANGLE'
    | 'SEN_TOUCH'
    | 'SEN_SCAN'
    | 'OP_PUSH'
    | 'OP_ADD'
    | 'OP_SUB'
    | 'OP_MUL'
    | 'OP_DUP'
    | 'OP_MEM'
    | 'OP_SWAP'
    | 'OP_POP'
export interface SpellData {
    name: string
    start: HexPoint | null
    startDir?: number
    edges: HexEdge[]
}
export interface CompiledMotif {
    id: string
    glyph: GlyphId
    category: GlyphCategory
    points: HexPoint[]
    edges: HexEdge[]
    edgeKeys: Set<string>
    centroid: { x: number; y: number }
    triggerPt: HexPoint
}
export interface CompiledFork {
    vertexKey: string
    pt: HexPoint
    leftEdgeKey: string
    rightEdgeKey: string
    kind: 'sym' | 'steer'
}
export interface CompiledWire {
    key: string
    a: HexPoint
    b: HexPoint
    aKey: string
    bKey: string
    reachable: boolean
    isRightBranch: boolean
}
export interface CompiledSpell {
    startKey: string | null
    startDir: number
    startNextPt: HexPoint | null
    motifs: CompiledMotif[]
    forks: CompiledFork[]
    wires: CompiledWire[]
    adj: Map<string, string[]>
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
    angleToWizard: number
    vitality: number
    contacts: number
    heat: number
    charge: number
    density: number
    vital: number
    timeScale: number
}
export interface LastActionLog {
    glyph: GlyphId
    focusKind: FocusKind
    heat: number
    charge: number
    density: number
    vital: number
    timeScale: number
    size: number
}
export interface WorldBridge {
    getFocus(focusId: number): FocusSnapshot
    getWizardTimeRate(): number
    consumeContacts(focusId: number): number
    spawnCore(fromFocusId: number, size: number): number
    selectFocus(fromFocusId: number, selector: number): number
    applyForce(focusId: number, angle: number, strength: number, hasExplicitAngle: boolean): void
    applyHeat(focusId: number, delta: number): void
    applyCharge(focusId: number, delta: number): void
    applyDensity(focusId: number, delta: number): void
    applyVital(focusId: number, delta: number): void
    applyTime(focusId: number, delta: number): void
    releaseFocus(focusId: number, power: number): number
}
export interface ArenaHudState {
    hp: number
    shields: number
    score: number
    coreCount: number
    reactionText: string
}
