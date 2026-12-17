import type { CompiledSpell, GlyphId, HexEdge, HexPoint, SparkVisual, SpellData } from './types'
import { canonicalEdge, edgeKey, GLYPH_MAP, HEX_DIRS, hexDir, hexKey, hexToCartesian, transformHexPt, transformPreviewPoints } from './glyphs'
import { t, tGlyph } from './i18n'
import { compileSpell } from './vm'
export type EditorTool = 'draw' | 'pan' | 'erase' | 'start'
interface ItemFlash {
    id: string
    age: number
    maxAge: number
}
interface PointPulse {
    q: number
    r: number
    age: number
    maxAge: number
}
interface TrailDot {
    x: number
    y: number
    age: number
    maxAge: number
}
export class HexEditor {
    private canvas: HTMLCanvasElement
    private ctx: CanvasRenderingContext2D
    private viewW: number
    private viewH: number
    private hexSize: number
    private camX: number
    private camY: number
    private zoom: number
    private toolMode: EditorTool
    private spaceDown: boolean
    private spell: SpellData
    private history: SpellData[]
    private compiled: CompiledSpell
    private drawing: boolean
    private erasing: boolean
    private dragLastHex: HexPoint | null
    private dragMutated: boolean
    private preDragSnapshot: SpellData | null
    private panning: boolean
    private lastPanX: number
    private lastPanY: number
    private hoverHex: HexPoint | null
    private guideGlyph: GlyphId | null
    private guideOrigin: HexPoint
    private guideRot: number
    private trailDots: TrailDot[]
    private flashes: ItemFlash[]
    private pulses: PointPulse[]
    private onChange: (spell: SpellData, compiled: CompiledSpell) => void
    private onViewChange: (zoomPercent: number) => void
    constructor(canvas: HTMLCanvasElement, onChange: (spell: SpellData, compiled: CompiledSpell) => void, onViewChange: (zoomPercent: number) => void) {
        this.canvas = canvas
        this.ctx = canvas.getContext('2d')!
        this.viewW = 800
        this.viewH = 600
        this.hexSize = 38
        this.camX = 0
        this.camY = 0
        this.zoom = 1
        this.toolMode = 'draw'
        this.spaceDown = false
        this.spell = { name: '', start: null, startDir: 0, edges: [] }
        this.history = []
        this.compiled = compileSpell(this.spell)
        this.drawing = false
        this.erasing = false
        this.dragLastHex = null
        this.dragMutated = false
        this.preDragSnapshot = null
        this.panning = false
        this.lastPanX = 0
        this.lastPanY = 0
        this.hoverHex = null
        this.guideGlyph = null
        this.guideOrigin = [0, 0]
        this.guideRot = 0
        this.trailDots = []
        this.flashes = []
        this.pulses = []
        this.onChange = onChange
        this.onViewChange = onViewChange
        this.bindEvents()
        this.resize()
    }
    resize(): void {
        const rect = this.canvas.getBoundingClientRect()
        if (rect.width <= 0 || rect.height <= 0) return
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        this.viewW = rect.width
        this.viewH = rect.height
        this.canvas.width = Math.round(rect.width * dpr)
        this.canvas.height = Math.round(rect.height * dpr)
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    setTool(mode: EditorTool): void {
        this.toolMode = mode
        this.canvas.style.cursor = mode === 'pan' ? 'grab' : (mode === 'erase' ? 'not-allowed' : 'crosshair')
    }
    setGuideGlyph(id: GlyphId | null): void {
        this.guideGlyph = id
        this.guideRot = 0
        if (id) {
            const centerHex = this.worldToNearestHex(this.camX, this.camY, true) ?? [0, 0]
            this.guideOrigin = [centerHex[0], centerHex[1]]
        }
    }
    getGuideGlyph(): GlyphId | null {
        return this.guideGlyph
    }
    rotateGuide(): void {
        if (!this.guideGlyph) return
        this.guideRot = (this.guideRot + 1) % 6
    }
    setSpell(spell: SpellData): void {
        this.spell = this.cloneSpell(spell)
        this.history = []
        this.drawing = false
        this.erasing = false
        this.dragLastHex = null
        this.dragMutated = false
        this.preDragSnapshot = null
        this.clearEffects()
        this.compiled = compileSpell(this.spell)
    }
    triggerPulse(id: string, pt: HexPoint): void {
        this.flashes.push({ id, age: 0, maxAge: 0.45 })
        this.pulses.push({ q: pt[0], r: pt[1], age: 0, maxAge: 0.4 })
    }
    clearEffects(): void {
        this.trailDots = []
        this.flashes = []
        this.pulses = []
    }
    undo(): void {
        const prev = this.history.pop()
        if (!prev) return
        this.spell = prev
        this.clearEffects()
        this.commitWithoutHistory()
    }
    clear(): void {
        if (this.spell.edges.length === 0) return
        this.pushHistorySnapshot(this.cloneSpell(this.spell))
        this.spell = { name: this.spell.name, start: null, startDir: 0, edges: [] }
        this.clearEffects()
        this.commitWithoutHistory()
    }
    zoomBy(factor: number): void {
        this.zoom = Math.max(0.35, Math.min(2.4, this.zoom * factor))
        this.onViewChange(Math.round(this.zoom * 100))
    }
    recenter(): void {
        if (this.spell.edges.length > 0) {
            let sx = 0
            let sy = 0
            let count = 0
            for (const [a, b] of this.spell.edges) {
                const wa = this.hexToWorld(a[0], a[1])
                const wb = this.hexToWorld(b[0], b[1])
                sx += wa.x + wb.x
                sy += wa.y + wb.y
                count += 2
            }
            if (count > 0) {
                this.camX = sx / count
                this.camY = sy / count
                this.zoom = 1
                this.onViewChange(100)
                return
            }
        }
        this.camX = 0
        this.camY = 0
        this.zoom = 1
        this.onViewChange(100)
    }
    private cloneSpell(s: SpellData): SpellData {
        return {
            name: s.name,
            start: s.start ? [s.start[0], s.start[1]] : null,
            startDir: ((s.startDir ?? 0) % 6 + 6) % 6,
            edges: s.edges.map(([a, b]) => [[a[0], a[1]], [b[0], b[1]]] as HexEdge)
        }
    }
    private pushHistorySnapshot(snap: SpellData): void {
        this.history.push(snap)
        if (this.history.length > 50) this.history.shift()
    }
    private commitWithoutHistory(): void {
        this.compiled = compileSpell(this.spell)
        this.onChange(this.cloneSpell(this.spell), this.compiled)
    }
    private hexToWorld(q: number, r: number): { x: number; y: number } {
        const c = hexToCartesian(q, r)
        return { x: c.x * this.hexSize, y: c.y * this.hexSize }
    }
    private worldToScreen(wx: number, wy: number): { x: number; y: number } {
        return {
            x: (wx - this.camX) * this.zoom + this.viewW / 2,
            y: (wy - this.camY) * this.zoom + this.viewH / 2
        }
    }
    private screenToWorld(sx: number, sy: number): { x: number; y: number } {
        return {
            x: (sx - this.viewW / 2) / this.zoom + this.camX,
            y: (sy - this.viewH / 2) / this.zoom + this.camY
        }
    }
    private worldToNearestHex(wx: number, wy: number, force = false): HexPoint | null {
        const qf = ((Math.sqrt(3) / 3) * wx - (1 / 3) * wy) / this.hexSize
        const rf = ((2 / 3) * wy) / this.hexSize
        const sf = -qf - rf
        let rq = Math.round(qf)
        let rr = Math.round(rf)
        const rs = Math.round(sf)
        const dq = Math.abs(rq - qf)
        const dr = Math.abs(rr - rf)
        const ds = Math.abs(rs - sf)
        if (dq > dr && dq > ds) {
            rq = -rr - rs
        } else if (dr > ds) {
            rr = -rq - rs
        }
        const q = rq || 0
        const r = rr || 0
        if (force) return [q, r]
        const center = this.hexToWorld(q, r)
        if (Math.hypot(center.x - wx, center.y - wy) <= this.hexSize * 0.66) {
            return [q, r]
        }
        return null
    }
    private getLocalPos(e: PointerEvent | WheelEvent): { x: number; y: number } {
        const rect = this.canvas.getBoundingClientRect()
        return { x: e.clientX - rect.left, y: e.clientY - rect.top }
    }
    private addUniqueEdge(a: HexPoint, b: HexPoint): boolean {
        const dir = hexDir(a, b)
        if (dir === -1) return false
        const ek = edgeKey(a, b)
        if (this.compiled.edgeSet.has(ek)) return false
        if (!this.dragMutated && this.preDragSnapshot) {
            this.pushHistorySnapshot(this.preDragSnapshot)
            this.dragMutated = true
        }
        this.spell.edges.push(canonicalEdge(a, b))
        if (!this.spell.start) {
            this.spell.start = [a[0], a[1]]
            this.spell.startDir = dir
        }
        this.pulses.push({ q: b[0], r: b[1], age: 0, maxAge: 0.32 })
        this.commitWithoutHistory()
        return true
    }
    private eraseEdgeKey(ek: string): boolean {
        const idx = this.spell.edges.findIndex(([a, b]) => edgeKey(a, b) === ek)
        if (idx === -1) return false
        if (!this.dragMutated && this.preDragSnapshot) {
            this.pushHistorySnapshot(this.preDragSnapshot)
            this.dragMutated = true
        }
        this.spell.edges.splice(idx, 1)
        if (this.spell.edges.length === 0) {
            this.spell.start = null
            this.spell.startDir = 0
        } else if (this.spell.start) {
            const sk = hexKey(this.spell.start[0], this.spell.start[1])
            const stillHasStart = this.spell.edges.some(([a, b]) => hexKey(a[0], a[1]) === sk || hexKey(b[0], b[1]) === sk)
            if (!stillHasStart) {
                this.spell.start = [this.spell.edges[0][0][0], this.spell.edges[0][0][1]]
                this.spell.startDir = Math.max(0, hexDir(this.spell.edges[0][0], this.spell.edges[0][1]))
            }
        }
        this.clearEffects()
        this.commitWithoutHistory()
        return true
    }
    private findEdgeNearScreen(sx: number, sy: number): string | null {
        let bestKey: string | null = null
        let bestDist = 14
        for (const [a, b] of this.spell.edges) {
            const wa = this.hexToWorld(a[0], a[1])
            const wb = this.hexToWorld(b[0], b[1])
            const sa = this.worldToScreen(wa.x, wa.y)
            const sb = this.worldToScreen(wb.x, wb.y)
            const vx = sb.x - sa.x
            const vy = sb.y - sa.y
            const lenSq = vx * vx + vy * vy
            const tProj = lenSq > 0 ? Math.max(0, Math.min(1, ((sx - sa.x) * vx + (sy - sa.y) * vy) / lenSq)) : 0
            const px = sa.x + vx * tProj
            const py = sa.y + vy * tProj
            const d = Math.hypot(sx - px, sy - py)
            if (d < bestDist) {
                bestDist = d
                bestKey = edgeKey(a, b)
            }
        }
        return bestKey
    }
    private handleStartTool(pt: HexPoint): void {
        const pk = hexKey(pt[0], pt[1])
        if (!this.compiled.vertexCoords.has(pk)) return
        this.pushHistorySnapshot(this.cloneSpell(this.spell))
        if (this.spell.start && this.spell.start[0] === pt[0] && this.spell.start[1] === pt[1]) {
            this.spell.startDir = (((this.spell.startDir ?? 0) + 1) % 6 + 6) % 6
        } else {
            const nbrs = this.compiled.adj.get(pk) ?? []
            let initDir = 0
            for (const nk of nbrs) {
                const np = this.compiled.vertexCoords.get(nk)
                if (!np) continue
                const d = hexDir(pt, np)
                if (d !== -1) {
                    initDir = d
                    break
                }
            }
            this.spell.start = [pt[0], pt[1]]
            this.spell.startDir = initDir
        }
        this.pulses.push({ q: pt[0], r: pt[1], age: 0, maxAge: 0.42 })
        this.commitWithoutHistory()
    }
    private bindEvents(): void {
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault())
        window.addEventListener('keydown', (e) => {
            if (document.body.dataset.rebinding === '1') return
            if (e.code === 'Space' && document.activeElement?.tagName !== 'INPUT') {
                this.spaceDown = true
            }
        })
        window.addEventListener('keyup', (e) => {
            if (e.code === 'Space') {
                this.spaceDown = false
            }
        })
        this.canvas.addEventListener('wheel', (e) => {
            e.preventDefault()
            const pos = this.getLocalPos(e)
            const before = this.screenToWorld(pos.x, pos.y)
            const factor = e.deltaY < 0 ? 1.12 : 0.89
            this.zoom = Math.max(0.35, Math.min(2.4, this.zoom * factor))
            const after = this.screenToWorld(pos.x, pos.y)
            this.camX += before.x - after.x
            this.camY += before.y - after.y
            this.onViewChange(Math.round(this.zoom * 100))
        }, { passive: false })
        this.canvas.addEventListener('pointerdown', (e) => {
            const pos = this.getLocalPos(e)
            const wantPan = e.button === 1 || e.button === 2 || this.spaceDown || this.toolMode === 'pan'
            if (wantPan) {
                this.panning = true
                this.lastPanX = pos.x
                this.lastPanY = pos.y
                this.canvas.setPointerCapture(e.pointerId)
                this.canvas.style.cursor = 'grabbing'
                return
            }
            if (e.button !== 0) return
            const world = this.screenToWorld(pos.x, pos.y)
            const pt = this.worldToNearestHex(world.x, world.y)
            if (this.toolMode === 'erase') {
                this.erasing = true
                this.dragMutated = false
                this.preDragSnapshot = this.cloneSpell(this.spell)
                this.dragLastHex = pt
                this.canvas.setPointerCapture(e.pointerId)
                const hitEdge = this.findEdgeNearScreen(pos.x, pos.y)
                if (hitEdge) this.eraseEdgeKey(hitEdge)
                return
            }
            if (!pt) return
            if (this.toolMode === 'start') {
                this.handleStartTool(pt)
                return
            }
            this.drawing = true
            this.dragMutated = false
            this.preDragSnapshot = this.cloneSpell(this.spell)
            this.dragLastHex = pt
            this.canvas.setPointerCapture(e.pointerId)
        })
        this.canvas.addEventListener('pointermove', (e) => {
            const pos = this.getLocalPos(e)
            if (this.panning) {
                this.camX -= (pos.x - this.lastPanX) / this.zoom
                this.camY -= (pos.y - this.lastPanY) / this.zoom
                this.lastPanX = pos.x
                this.lastPanY = pos.y
                return
            }
            const world = this.screenToWorld(pos.x, pos.y)
            const pt = this.worldToNearestHex(world.x, world.y)
            this.hoverHex = pt
            if (this.erasing) {
                const hitEdge = this.findEdgeNearScreen(pos.x, pos.y)
                if (hitEdge) this.eraseEdgeKey(hitEdge)
                if (pt && this.dragLastHex && hexDir(this.dragLastHex, pt) !== -1) {
                    this.eraseEdgeKey(edgeKey(this.dragLastHex, pt))
                    this.dragLastHex = pt
                } else if (pt) {
                    this.dragLastHex = pt
                }
                return
            }
            if (!this.drawing || !pt || !this.dragLastHex) return
            if (pt[0] === this.dragLastHex[0] && pt[1] === this.dragLastHex[1]) return
            if (hexDir(this.dragLastHex, pt) !== -1) {
                this.addUniqueEdge(this.dragLastHex, pt)
                this.dragLastHex = pt
            }
        })
        const endPointer = (): void => {
            if (this.panning) {
                this.panning = false
                this.setTool(this.toolMode)
            }
            if (this.drawing) {
                if (!this.dragMutated && this.guideGlyph && this.dragLastHex) {
                    this.guideOrigin = [this.dragLastHex[0], this.dragLastHex[1]]
                }
                this.drawing = false
                this.dragLastHex = null
                this.dragMutated = false
                this.preDragSnapshot = null
            }
            if (this.erasing) {
                this.erasing = false
                this.dragLastHex = null
                this.dragMutated = false
                this.preDragSnapshot = null
            }
        }
        this.canvas.addEventListener('pointerup', endPointer)
        this.canvas.addEventListener('pointercancel', endPointer)
        this.canvas.addEventListener('pointerleave', () => {
            this.hoverHex = null
        })
    }
    private drawArrowHead(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, size: number, color: string): void {
        ctx.save()
        ctx.strokeStyle = color
        ctx.lineWidth = Math.max(1.8, 2.2 * this.zoom)
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.beginPath()
        ctx.moveTo(x - Math.cos(angle - 0.52) * size, y - Math.sin(angle - 0.52) * size)
        ctx.lineTo(x, y)
        ctx.lineTo(x - Math.cos(angle + 0.52) * size, y - Math.sin(angle + 0.52) * size)
        ctx.stroke()
        ctx.restore()
    }
    private drawBadge(ctx: CanvasRenderingContext2D, sx: number, sy: number, text: string, active: boolean, accent: 'gold' | 'cyan' | 'violet'): void {
        const fontSize = Math.max(10, Math.round(11 * this.zoom))
        ctx.font = `700 ${fontSize}px "Segoe UI", "Microsoft YaHei", sans-serif`
        const tw = ctx.measureText(text).width + 10
        const bh = fontSize + 7
        const bx = sx - tw / 2
        const by = sy - bh / 2
        const strokeCol = accent === 'cyan' ? 'rgba(136, 224, 255, 0.86)' : (accent === 'violet' ? 'rgba(210, 178, 255, 0.86)' : 'rgba(245, 207, 122, 0.82)')
        const fillCol = active ? 'rgba(245, 207, 122, 0.96)' : 'rgba(8, 12, 24, 0.88)'
        const textCol = active ? '#090d18' : (accent === 'cyan' ? '#c9f3ff' : (accent === 'violet' ? '#ebdcff' : '#f8ebd0'))
        ctx.fillStyle = fillCol
        ctx.strokeStyle = strokeCol
        ctx.lineWidth = 1.1
        ctx.beginPath()
        ctx.roundRect(bx, by, tw, bh, 5)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = textCol
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(text, sx, sy + 0.5)
    }
    render(dt: number, sparks: SparkVisual[]): void {
        const ctx = this.ctx
        ctx.clearRect(0, 0, this.viewW, this.viewH)
        for (let i = this.flashes.length - 1; i >= 0; i--) {
            this.flashes[i].age += dt
            if (this.flashes[i].age >= this.flashes[i].maxAge) this.flashes.splice(i, 1)
        }
        for (let i = this.pulses.length - 1; i >= 0; i--) {
            this.pulses[i].age += dt
            if (this.pulses[i].age >= this.pulses[i].maxAge) this.pulses.splice(i, 1)
        }
        for (let i = this.trailDots.length - 1; i >= 0; i--) {
            this.trailDots[i].age += dt
            if (this.trailDots[i].age >= this.trailDots[i].maxAge) this.trailDots.splice(i, 1)
        }
        const topLeft = this.screenToWorld(0, 0)
        const botRight = this.screenToWorld(this.viewW, this.viewH)
        const minR = Math.floor(((2 / 3) * topLeft.y) / this.hexSize) - 2
        const maxR = Math.ceil(((2 / 3) * botRight.y) / this.hexSize) + 2
        const dotRadius = Math.max(1.4, 2.7 * this.zoom)
        ctx.fillStyle = 'rgba(196, 206, 228, 0.2)'
        for (let r = minR; r <= maxR; r++) {
            const minQ = Math.floor(topLeft.x / (this.hexSize * Math.sqrt(3)) - r / 2) - 2
            const maxQ = Math.ceil(botRight.x / (this.hexSize * Math.sqrt(3)) - r / 2) + 2
            for (let q = minQ; q <= maxQ; q++) {
                const w = this.hexToWorld(q, r)
                const s = this.worldToScreen(w.x, w.y)
                ctx.beginPath()
                ctx.arc(s.x, s.y, dotRadius, 0, Math.PI * 2)
                ctx.fill()
            }
        }
        const origin = this.worldToScreen(0, 0)
        ctx.beginPath()
        ctx.arc(origin.x, origin.y, 10 * this.zoom, 0, Math.PI * 2)
        ctx.strokeStyle = 'rgba(235, 211, 158, 0.2)'
        ctx.lineWidth = 1.2
        ctx.stroke()
        if (this.guideGlyph) {
            const pts = transformPreviewPoints(GLYPH_MAP[this.guideGlyph], this.guideOrigin, this.guideRot)
            const screenPts = pts.map(([q, r]) => {
                const w = this.hexToWorld(q, r)
                return this.worldToScreen(w.x, w.y)
            })
            const refOff = transformHexPt([-1, 0], this.guideRot, false)
            const refW = this.hexToWorld(this.guideOrigin[0] + refOff[0], this.guideOrigin[1] + refOff[1])
            const refS = this.worldToScreen(refW.x, refW.y)
            ctx.save()
            ctx.lineCap = 'round'
            ctx.setLineDash([4 * this.zoom, 4 * this.zoom])
            ctx.strokeStyle = 'rgba(245, 207, 122, 0.36)'
            ctx.lineWidth = Math.max(1.5, 2.0 * this.zoom)
            ctx.beginPath()
            ctx.moveTo(screenPts[0].x + (refS.x - screenPts[0].x) * 0.55, screenPts[0].y + (refS.y - screenPts[0].y) * 0.55)
            ctx.lineTo(screenPts[0].x, screenPts[0].y)
            ctx.stroke()
            ctx.setLineDash([7 * this.zoom, 5 * this.zoom])
            ctx.strokeStyle = 'rgba(245, 207, 122, 0.9)'
            ctx.lineWidth = Math.max(2.0, 3.4 * this.zoom)
            ctx.beginPath()
            ctx.moveTo(screenPts[0].x, screenPts[0].y)
            for (let i = 1; i < screenPts.length; i++) {
                ctx.lineTo(screenPts[i].x, screenPts[i].y)
            }
            ctx.stroke()
            ctx.setLineDash([])
            const last = screenPts[screenPts.length - 1]
            const prev = screenPts[screenPts.length - 2]
            const ang = Math.atan2(last.y - prev.y, last.x - prev.x)
            this.drawArrowHead(ctx, last.x, last.y, ang, 9 * this.zoom, 'rgba(245, 207, 122, 0.96)')
            ctx.beginPath()
            ctx.arc(screenPts[0].x, screenPts[0].y, 7.5 * this.zoom, 0, Math.PI * 2)
            ctx.fillStyle = 'rgba(245, 207, 122, 0.28)'
            ctx.fill()
            ctx.strokeStyle = 'rgba(245, 207, 122, 0.92)'
            ctx.lineWidth = 1.6
            ctx.stroke()
            ctx.restore()
        }
        if (this.hoverHex) {
            const hw = this.hexToWorld(this.hoverHex[0], this.hoverHex[1])
            const hs = this.worldToScreen(hw.x, hw.y)
            ctx.beginPath()
            ctx.arc(hs.x, hs.y, 11 * this.zoom, 0, Math.PI * 2)
            ctx.strokeStyle = 'rgba(245, 207, 122, 0.55)'
            ctx.lineWidth = 1.5
            ctx.stroke()
        }
        const flashMap = new Map<string, number>()
        for (const fl of this.flashes) {
            const alpha = Math.max(0, 1 - fl.age / fl.maxAge)
            flashMap.set(fl.id, Math.max(flashMap.get(fl.id) ?? 0, alpha))
        }
        for (const w of this.compiled.wires) {
            const sa = this.worldToScreen(this.hexToWorld(w.a[0], w.a[1]).x, this.hexToWorld(w.a[0], w.a[1]).y)
            const sb = this.worldToScreen(this.hexToWorld(w.b[0], w.b[1]).x, this.hexToWorld(w.b[0], w.b[1]).y)
            ctx.save()
            ctx.lineCap = 'round'
            ctx.beginPath()
            ctx.moveTo(sa.x, sa.y)
            ctx.lineTo(sb.x, sb.y)
            if (!w.reachable) {
                ctx.setLineDash([5 * this.zoom, 6 * this.zoom])
                ctx.strokeStyle = 'rgba(130, 145, 175, 0.28)'
                ctx.lineWidth = Math.max(1.5, 2 * this.zoom)
            } else if (w.isRightBranch) {
                ctx.setLineDash([8 * this.zoom, 5 * this.zoom])
                ctx.strokeStyle = 'rgba(218, 228, 250, 0.88)'
                ctx.lineWidth = Math.max(1.9, 2.6 * this.zoom)
            } else {
                ctx.strokeStyle = 'rgba(214, 186, 128, 0.78)'
                ctx.lineWidth = Math.max(1.8, 2.4 * this.zoom)
            }
            ctx.stroke()
            ctx.setLineDash([])
            ctx.restore()
        }
        for (const motif of this.compiled.motifs) {
            const flashAlpha = flashMap.get(motif.id) ?? 0
            const isCyan = motif.category === 'physics'
            const isViolet = motif.category === 'logic'
            const isBright = motif.category === 'entity'
            ctx.save()
            ctx.lineCap = 'round'
            ctx.lineJoin = 'round'
            ctx.shadowColor = flashAlpha > 0 ? 'rgba(255, 255, 255, 0.92)' : (isCyan ? 'rgba(110, 214, 255, 0.42)' : (isViolet ? 'rgba(198, 162, 255, 0.42)' : 'rgba(245, 207, 122, 0.38)'))
            ctx.shadowBlur = (flashAlpha > 0 ? 15 : 7) * this.zoom
            ctx.strokeStyle = flashAlpha > 0 ? '#ffffff' : (isCyan ? '#90e2ff' : (isViolet ? '#d8bdff' : (isBright ? '#fcebc6' : '#ebd098')))
            ctx.lineWidth = Math.max(2.6, ((isBright ? 4.0 : 3.4) + flashAlpha * 2.0) * this.zoom)
            for (const [a, b] of motif.edges) {
                const sa = this.worldToScreen(this.hexToWorld(a[0], a[1]).x, this.hexToWorld(a[0], a[1]).y)
                const sb = this.worldToScreen(this.hexToWorld(b[0], b[1]).x, this.hexToWorld(b[0], b[1]).y)
                ctx.beginPath()
                ctx.moveTo(sa.x, sa.y)
                ctx.lineTo(sb.x, sb.y)
                ctx.stroke()
            }
            ctx.shadowBlur = 0
            if (this.zoom >= 0.48) {
                const cs = this.worldToScreen(motif.centroid.x * this.hexSize, motif.centroid.y * this.hexSize)
                const short = tGlyph(motif.glyph).short
                this.drawBadge(ctx, cs.x, cs.y, short, flashAlpha > 0, isCyan ? 'cyan' : (isViolet ? 'violet' : 'gold'))
            }
            ctx.restore()
        }
        for (const fork of this.compiled.forks) {
            const flashAlpha = flashMap.get(`fork:${fork.vertexKey}`) ?? 0
            const w = this.hexToWorld(fork.pt[0], fork.pt[1])
            const s = this.worldToScreen(w.x, w.y)
            const r = (9.5 + flashAlpha * 3) * this.zoom
            const strokeCol = fork.kind === 'steer' ? '#7ee8ff' : '#d8bdff'
            ctx.save()
            ctx.beginPath()
            ctx.moveTo(s.x, s.y - r)
            ctx.lineTo(s.x + r, s.y)
            ctx.lineTo(s.x, s.y + r)
            ctx.lineTo(s.x - r, s.y)
            ctx.closePath()
            ctx.fillStyle = flashAlpha > 0 ? 'rgba(255, 255, 255, 0.92)' : 'rgba(18, 14, 34, 0.9)'
            ctx.strokeStyle = flashAlpha > 0 ? '#ffffff' : strokeCol
            ctx.lineWidth = Math.max(1.5, 2 * this.zoom)
            ctx.fill()
            ctx.stroke()
            ctx.restore()
        }
        for (const [vk, pt] of this.compiled.vertexCoords) {
            const w = this.hexToWorld(pt[0], pt[1])
            const s = this.worldToScreen(w.x, w.y)
            ctx.beginPath()
            ctx.arc(s.x, s.y, Math.max(2.1, 3.0 * this.zoom), 0, Math.PI * 2)
            ctx.fillStyle = vk === this.compiled.startKey ? '#ffffff' : '#f7e6bf'
            ctx.fill()
            if (vk === this.compiled.startKey) {
                ctx.beginPath()
                ctx.arc(s.x, s.y, 11 * this.zoom, 0, Math.PI * 2)
                ctx.strokeStyle = '#f5cf7a'
                ctx.lineWidth = 2
                ctx.stroke()
                ctx.beginPath()
                ctx.arc(s.x, s.y, 16 * this.zoom, 0, Math.PI * 2)
                ctx.strokeStyle = 'rgba(245, 207, 122, 0.42)'
                ctx.lineWidth = 1.4
                ctx.stroke()
                const dVec = HEX_DIRS[((this.compiled.startDir % 6) + 6) % 6]
                const nw = this.hexToWorld(pt[0] + dVec[0], pt[1] + dVec[1])
                const ns = this.worldToScreen(nw.x, nw.y)
                const ang = Math.atan2(ns.y - s.y, ns.x - s.x)
                const ax = s.x + Math.cos(ang) * (24 * this.zoom)
                const ay = s.y + Math.sin(ang) * (24 * this.zoom)
                ctx.beginPath()
                ctx.moveTo(s.x + Math.cos(ang) * (11 * this.zoom), s.y + Math.sin(ang) * (11 * this.zoom))
                ctx.lineTo(ax, ay)
                ctx.strokeStyle = '#f5cf7a'
                ctx.lineWidth = Math.max(1.8, 2.2 * this.zoom)
                ctx.stroke()
                this.drawArrowHead(ctx, ax, ay, ang, 7.5 * this.zoom, '#f5cf7a')
            }
        }
        for (const pulse of this.pulses) {
            const pw = this.hexToWorld(pulse.q, pulse.r)
            const ps = this.worldToScreen(pw.x, pw.y)
            const ratio = pulse.age / pulse.maxAge
            ctx.beginPath()
            ctx.arc(ps.x, ps.y, (10 + ratio * 22) * this.zoom, 0, Math.PI * 2)
            ctx.strokeStyle = `rgba(255, 244, 214, ${Math.max(0, 1 - ratio)})`
            ctx.lineWidth = Math.max(1.4, 2.8 * this.zoom * (1 - ratio))
            ctx.stroke()
        }
        const sparkScreenPts: Array<{ x: number; y: number }> = []
        for (const sp of sparks) {
            const wa = this.hexToWorld(sp.from[0], sp.from[1])
            const wb = this.hexToWorld(sp.to[0], sp.to[1])
            const wx = wa.x + (wb.x - wa.x) * sp.progress
            const wy = wa.y + (wb.y - wa.y) * sp.progress
            this.trailDots.push({ x: wx, y: wy, age: 0, maxAge: 0.24 })
            if (this.trailDots.length > 260) this.trailDots.shift()
            sparkScreenPts.push(this.worldToScreen(wx, wy))
        }
        for (const td of this.trailDots) {
            const ts = this.worldToScreen(td.x, td.y)
            const life = Math.max(0, 1 - td.age / td.maxAge)
            ctx.beginPath()
            ctx.arc(ts.x, ts.y, Math.max(1.3, 4.4 * life * this.zoom), 0, Math.PI * 2)
            ctx.fillStyle = `rgba(255, 234, 180, ${life * 0.55})`
            ctx.fill()
        }
        for (const sc of sparkScreenPts) {
            const haloR = Math.max(11, 18 * this.zoom)
            const grad = ctx.createRadialGradient(sc.x, sc.y, 1, sc.x, sc.y, haloR)
            grad.addColorStop(0, 'rgba(255, 255, 255, 1)')
            grad.addColorStop(0.38, 'rgba(255, 234, 178, 0.85)')
            grad.addColorStop(0.75, 'rgba(218, 174, 88, 0.26)')
            grad.addColorStop(1, 'rgba(218, 174, 88, 0)')
            ctx.beginPath()
            ctx.arc(sc.x, sc.y, haloR, 0, Math.PI * 2)
            ctx.fillStyle = grad
            ctx.fill()
            ctx.beginPath()
            ctx.arc(sc.x, sc.y, Math.max(3.2, 4.6 * this.zoom), 0, Math.PI * 2)
            ctx.fillStyle = '#ffffff'
            ctx.fill()
        }
        if (this.spell.edges.length === 0 && !this.guideGlyph) {
            ctx.fillStyle = 'rgba(210, 218, 236, 0.68)'
            ctx.font = '13px "Segoe UI", "Microsoft YaHei", sans-serif'
            ctx.textAlign = 'center'
            ctx.fillText(t('canvasHint'), this.viewW / 2, this.viewH - 20)
        }
    }
}
