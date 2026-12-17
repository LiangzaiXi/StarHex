import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import type { ArenaState, CombatAction, ElementType, FusionType, PayloadSpec, SpellCastEvent } from './types'
import { FUSION_PALETTE, VfxSystem } from './vfx'
import { sfx } from './audio'
import { ModelController, ModelLibrary, type ModelKey } from './models'
export type PositionTracker = () => { x: number; z: number; alive: boolean }
export type PayloadCallback = (payload: PayloadSpec, x: number, z: number, elements: ElementType[], tracker?: PositionTracker) => void
type EnemyKind = 'wraith' | 'swarmer' | 'acolyte' | 'charger' | 'golem'
const MAX_PROJECTILES = 180
const MAX_ENEMY_BOLTS = 80
interface PillarObstacle {
    x: number
    z: number
    radius: number
}
interface Projectile3D {
    mesh: THREE.Group
    mats: THREE.Material[]
    x: number
    z: number
    vx: number
    vz: number
    speed: number
    life: number
    size: number
    elements: ElementType[]
    fusion: FusionType
    power: number
    area: number
    pierceLeft: number
    homing: boolean
    hitIds: Set<number>
    trailTimer: number
    payloads: PayloadSpec[]
    onPayload?: PayloadCallback
    riderState: { x: number; z: number; alive: boolean }
}
interface EnemyBolt3D {
    mesh: THREE.Group
    mats: THREE.Material[]
    x: number
    z: number
    vx: number
    vz: number
    life: number
    dmg: number
}
interface FloorTrap3D {
    group: THREE.Group
    mats: THREE.Material[]
    x: number
    z: number
    radius: number
    elements: ElementType[]
    fusion: FusionType
    power: number
    life: number
    maxLife: number
    tickTimer: number
    payloads: PayloadSpec[]
    onPayload?: PayloadCallback
}
interface RockWall3D {
    group: THREE.Group
    x: number
    z: number
    radius: number
    fusion: FusionType
    life: number
    maxLife: number
}
interface Enemy3D {
    id: number
    kind: EnemyKind
    mesh: THREE.Group
    fallbackVisual: THREE.Group
    modelCtrl: ModelController | null
    iceShell: THREE.Mesh
    hpBarGroup: THREE.Group
    hpBarFill: THREE.Mesh
    x: number
    z: number
    vx: number
    vz: number
    hp: number
    maxHp: number
    speed: number
    radius: number
    scoreValue: number
    contactDmg: number
    knockResist: number
    phase: number
    aiState: 'chase' | 'windup' | 'dash'
    aiTimer: number
    dashAngle: number
    burnTimer: number
    wetTimer: number
    freezeTimer: number
    statusTick: number
}
export class CombatArena {
    private canvas: HTMLCanvasElement
    private renderer: THREE.WebGLRenderer
    private hdrTarget: THREE.WebGLRenderTarget
    private composer: EffectComposer
    private bloomPass: UnrealBloomPass
    private scene: THREE.Scene
    private camera: THREE.PerspectiveCamera
    private vfx: VfxSystem
    private models: ModelLibrary
    private wizard: THREE.Group
    private wizardFallback: THREE.Group
    private wizardModel: ModelController | null
    private staffCrystal: THREE.Mesh
    private shieldDome: THREE.Mesh
    private shieldDomeMat: THREE.ShaderMaterial
    private reticle: THREE.Mesh
    private shieldNodes: THREE.Group[]
    private shieldSprites: THREE.Sprite[]
    private torchLights: THREE.PointLight[]
    private pillars: PillarObstacle[]
    private raycaster: THREE.Raycaster
    private mouseNdc: THREE.Vector2
    private groundPlane: THREE.Plane
    private aimWorld: THREE.Vector3
    private px: number
    private pz: number
    private hp: number
    private shields: number
    private shieldCooldown: number
    private dashCooldown: number
    private shieldFusion: FusionType
    private score: number
    private aimAngle: number
    private moveAngle: number
    private shieldOrbit: number
    private spawnTimer: number
    private elapsed: number
    private shake: number
    private running: boolean
    private nextEnemyId: number
    private keys: Set<string>
    private projectiles: Projectile3D[]
    private enemyBolts: EnemyBolt3D[]
    private traps: FloorTrap3D[]
    private walls: RockWall3D[]
    private enemies: Enemy3D[]
    private iceShellGeo: THREE.SphereGeometry
    private rockGeo: THREE.DodecahedronGeometry
    private trapGeo: THREE.PlaneGeometry
    private hpBgGeo: THREE.PlaneGeometry
    private hpFillGeo: THREE.PlaneGeometry
    private hpBgMat: THREE.MeshBasicMaterial
    private hpFillMat: THREE.MeshBasicMaterial
    private iceShellMat: THREE.ShaderMaterial
    private rockMat: THREE.MeshStandardMaterial
    private wraithMat: THREE.MeshStandardMaterial
    private swarmerMat: THREE.MeshStandardMaterial
    private acolyteMat: THREE.MeshStandardMaterial
    private acolyteTrimMat: THREE.MeshStandardMaterial
    private chargerMat: THREE.MeshStandardMaterial
    private golemStoneMat: THREE.MeshStandardMaterial
    private golemCoreMat: THREE.MeshBasicMaterial
    private redEyeMat: THREE.MeshBasicMaterial
    private cyanEyeMat: THREE.MeshBasicMaterial
    private arenaRadius: number
    constructor(canvas: HTMLCanvasElement) {
        this.canvas = canvas
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        this.renderer.setPixelRatio(dpr)
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping
        this.renderer.toneMappingExposure = 1.0
        this.renderer.shadowMap.enabled = true
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
        this.scene = new THREE.Scene()
        this.scene.background = new THREE.Color(0x162034)
        this.scene.fog = new THREE.FogExp2(0x162034, 0.0095)
        this.camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.5, 160)
        this.camera.position.set(0, 19.5, 16.5)
        this.camera.lookAt(0, 0.4, 0)
        const initW = Math.max(1, canvas.clientWidth || 960)
        const initH = Math.max(1, canvas.clientHeight || 600)
        this.renderer.setSize(initW, initH, false)
        this.hdrTarget = new THREE.WebGLRenderTarget(initW, initH, {
            type: THREE.HalfFloatType,
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter
        })
        this.composer = new EffectComposer(this.renderer, this.hdrTarget)
        this.composer.setPixelRatio(dpr)
        this.composer.setSize(initW, initH)
        this.composer.addPass(new RenderPass(this.scene, this.camera))
        this.bloomPass = new UnrealBloomPass(new THREE.Vector2(initW, initH), 0.36, 0.42, 1.05)
        this.composer.addPass(this.bloomPass)
        this.composer.addPass(new OutputPass())
        this.vfx = new VfxSystem(this.scene)
        this.models = new ModelLibrary()
        this.wizardModel = null
        this.raycaster = new THREE.Raycaster()
        this.mouseNdc = new THREE.Vector2(0, 0)
        this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
        this.aimWorld = new THREE.Vector3(2, 0, 0)
        this.px = 0
        this.pz = 0
        this.hp = 100
        this.shields = 0
        this.shieldCooldown = 0
        this.dashCooldown = 0
        this.shieldFusion = 'arcane'
        this.score = 0
        this.aimAngle = 0
        this.moveAngle = 0
        this.shieldOrbit = 0
        this.spawnTimer = 0.7
        this.elapsed = 0
        this.shake = 0
        this.running = false
        this.nextEnemyId = 1
        this.arenaRadius = 27.6
        this.keys = new Set()
        this.projectiles = []
        this.enemyBolts = []
        this.traps = []
        this.walls = []
        this.enemies = []
        this.shieldNodes = []
        this.shieldSprites = []
        this.torchLights = []
        this.pillars = [
            { x: 11, z: 11, radius: 1.55 },
            { x: -11, z: 11, radius: 1.55 },
            { x: 11, z: -11, radius: 1.55 },
            { x: -11, z: -11, radius: 1.55 }
        ]
        this.iceShellGeo = new THREE.SphereGeometry(0.95, 16, 14)
        this.rockGeo = new THREE.DodecahedronGeometry(0.8, 0)
        this.trapGeo = new THREE.PlaneGeometry(1, 1)
        this.hpBgGeo = new THREE.PlaneGeometry(1.36, 0.16)
        this.hpFillGeo = new THREE.PlaneGeometry(1.3, 0.11)
        this.hpBgMat = new THREE.MeshBasicMaterial({ color: 0x0b0f1a, transparent: true, opacity: 0.78, depthTest: false })
        this.hpFillMat = new THREE.MeshBasicMaterial({ color: 0xff526b, depthTest: false })
        this.iceShellMat = this.vfx.createShieldMaterial('ice')
        this.rockMat = new THREE.MeshStandardMaterial({ color: 0x76644f, roughness: 0.82, metalness: 0.14 })
        this.wraithMat = new THREE.MeshStandardMaterial({ color: 0x35244d, roughness: 0.68, metalness: 0.18 })
        this.swarmerMat = new THREE.MeshStandardMaterial({ color: 0x5c1d3d, roughness: 0.55, metalness: 0.28 })
        this.acolyteMat = new THREE.MeshStandardMaterial({ color: 0x3a1847, roughness: 0.62, metalness: 0.25 })
        this.acolyteTrimMat = new THREE.MeshStandardMaterial({ color: 0xd99645, roughness: 0.38, metalness: 0.72 })
        this.chargerMat = new THREE.MeshStandardMaterial({ color: 0x4a201c, roughness: 0.65, metalness: 0.3 })
        this.golemStoneMat = new THREE.MeshStandardMaterial({ color: 0x56647a, roughness: 0.78, metalness: 0.25 })
        this.golemCoreMat = new THREE.MeshBasicMaterial({ color: this.vfx.hdrColor(0x42d8ff, 1.45), toneMapped: false })
        this.redEyeMat = new THREE.MeshBasicMaterial({ color: this.vfx.hdrColor(0xff4268, 1.55), toneMapped: false })
        this.cyanEyeMat = new THREE.MeshBasicMaterial({ color: this.vfx.hdrColor(0xff9b38, 1.55), toneMapped: false })
        this.setupEnvironment()
        const wiz = this.createWizard()
        this.wizard = new THREE.Group()
        this.wizardFallback = wiz.group
        this.staffCrystal = wiz.crystal
        this.wizard.add(this.wizardFallback)
        const staffLight = new THREE.PointLight(0x5ce0ff, 1.8, 7.5)
        staffLight.position.set(0.58, 2.18, 0.44)
        this.wizard.add(staffLight)
        this.scene.add(this.wizard)
        this.shieldDomeMat = this.vfx.createShieldMaterial('ice')
        this.shieldDomeMat.uniforms.uOpacity.value = 0.5
        this.shieldDome = new THREE.Mesh(new THREE.SphereGeometry(1.42, 24, 20), this.shieldDomeMat)
        this.shieldDome.position.y = 1.05
        this.shieldDome.visible = false
        this.wizard.add(this.shieldDome)
        this.reticle = this.createReticle()
        this.scene.add(this.reticle)
        this.createShieldOrbs()
        this.vfx.prewarm(this.renderer, this.camera, this.hdrTarget)
        this.models.onReady((key) => this.handleModelReady(key))
        this.models.preloadAll()
        this.bindEvents()
        this.resize()
    }
    private compileForComposer(): void {
        const prevTarget = this.renderer.getRenderTarget()
        this.renderer.setRenderTarget(this.hdrTarget)
        this.renderer.compile(this.scene, this.camera)
        this.renderer.setRenderTarget(prevTarget)
    }
    private handleModelReady(key: ModelKey): void {
        if (key === 'wizard') {
            this.attachWizardModel()
            this.compileForComposer()
            return
        }
        let attachedAny = false
        for (const en of this.enemies) {
            if (en.kind === key && !en.modelCtrl) {
                this.attachEnemyModel(en)
                attachedAny = true
            }
        }
        if (attachedAny) {
            this.compileForComposer()
            return
        }
        const tmp = this.models.instantiate(key)
        if (!tmp) return
        tmp.group.position.set(0, -40, 0)
        tmp.group.scale.setScalar(0.01)
        this.scene.add(tmp.group)
        this.compileForComposer()
        this.scene.remove(tmp.group)
        tmp.dispose()
    }
    private attachWizardModel(): void {
        if (this.wizardModel) return
        const ctrl = this.models.instantiate('wizard')
        if (!ctrl) return
        this.wizardModel = ctrl
        this.wizard.add(ctrl.group)
        this.wizardFallback.visible = false
    }
    private attachEnemyModel(en: Enemy3D): void {
        if (en.modelCtrl) return
        const ctrl = this.models.instantiate(en.kind)
        if (!ctrl) return
        en.modelCtrl = ctrl
        en.mesh.add(ctrl.group)
        en.fallbackVisual.visible = false
    }
    private createStoneMaps(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture; rough: THREE.CanvasTexture } {
        const size = 512
        const cMap = document.createElement('canvas')
        const cBump = document.createElement('canvas')
        const cRough = document.createElement('canvas')
        cMap.width = cBump.width = cRough.width = size
        cMap.height = cBump.height = cRough.height = size
        const mCtx = cMap.getContext('2d')!
        const bCtx = cBump.getContext('2d')!
        const rCtx = cRough.getContext('2d')!
        mCtx.fillStyle = '#252e3f'
        mCtx.fillRect(0, 0, size, size)
        bCtx.fillStyle = '#282828'
        bCtx.fillRect(0, 0, size, size)
        rCtx.fillStyle = '#d8d8d8'
        rCtx.fillRect(0, 0, size, size)
        const tile = 64
        for (let y = 0; y < size; y += tile) {
            for (let x = 0; x < size; x += tile) {
                const shade = 58 + Math.floor(Math.random() * 20)
                const mossy = Math.random() < 0.16
                mCtx.fillStyle = mossy ? `rgb(${shade - 4}, ${shade + 12}, ${shade + 8})` : `rgb(${shade}, ${shade + 8}, ${shade + 22})`
                mCtx.fillRect(x + 3, y + 3, tile - 6, tile - 6)
                const bVal = 185 + Math.floor(Math.random() * 40)
                bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`
                bCtx.fillRect(x + 3, y + 3, tile - 6, tile - 6)
                const rVal = 128 + Math.floor(Math.random() * 52)
                rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`
                rCtx.fillRect(x + 3, y + 3, tile - 6, tile - 6)
            }
        }
        for (let i = 0; i < 680; i++) {
            const px = Math.random() * size
            const py = Math.random() * size
            mCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(10,16,28,0.1)'
            mCtx.fillRect(px, py, 3, 3)
            bCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.14)'
            bCtx.fillRect(px, py, 3, 3)
        }
        const wrap = (canvas: HTMLCanvasElement): THREE.CanvasTexture => {
            const tex = new THREE.CanvasTexture(canvas)
            tex.wrapS = THREE.RepeatWrapping
            tex.wrapT = THREE.RepeatWrapping
            tex.repeat.set(12, 12)
            return tex
        }
        return { map: wrap(cMap), bump: wrap(cBump), rough: wrap(cRough) }
    }
    private setupEnvironment(): void {
        const hemi = new THREE.HemisphereLight(0x9ec0f5, 0x384359, 0.95)
        this.scene.add(hemi)
        const ambient = new THREE.AmbientLight(0x6d82a8, 0.35)
        this.scene.add(ambient)
        const moon = new THREE.DirectionalLight(0xeef4ff, 1.48)
        moon.position.set(18, 32, 16)
        moon.castShadow = true
        moon.shadow.mapSize.set(2048, 2048)
        moon.shadow.camera.near = 2
        moon.shadow.camera.far = 90
        const bound = 34
        moon.shadow.camera.left = -bound
        moon.shadow.camera.right = bound
        moon.shadow.camera.top = bound
        moon.shadow.camera.bottom = -bound
        this.scene.add(moon)
        const stone = this.createStoneMaps()
        const floorMat = new THREE.MeshStandardMaterial({
            map: stone.map,
            bumpMap: stone.bump,
            bumpScale: 0.14,
            roughnessMap: stone.rough,
            roughness: 0.72,
            metalness: 0.14
        })
        const floor = new THREE.Mesh(new THREE.CylinderGeometry(30.4, 31.8, 1.4, 64), floorMat)
        floor.position.y = -0.7
        floor.receiveShadow = true
        this.scene.add(floor)
        const daisMat = new THREE.MeshStandardMaterial({ color: 0x455269, roughness: 0.72, metalness: 0.2 })
        const dais = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.2, 0.12, 32), daisMat)
        dais.position.y = -0.05
        dais.receiveShadow = true
        this.scene.add(dais)
        const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a64a, roughness: 0.38, metalness: 0.74 })
        const rim = new THREE.Mesh(new THREE.TorusGeometry(30.2, 0.48, 10, 72), new THREE.MeshStandardMaterial({ color: 0x4f4739, roughness: 0.52, metalness: 0.45 }))
        rim.rotation.x = Math.PI / 2
        rim.position.y = 0.12
        this.scene.add(rim)
        const ringMat = new THREE.MeshBasicMaterial({ color: 0xd4a64a, transparent: true, opacity: 0.34, side: THREE.DoubleSide })
        const midRing = new THREE.Mesh(new THREE.RingGeometry(15.2, 15.5, 64), ringMat)
        midRing.rotation.x = -Math.PI / 2
        midRing.position.y = 0.03
        this.scene.add(midRing)
        const outerRing = new THREE.Mesh(new THREE.RingGeometry(26.8, 27.15, 72), ringMat)
        outerRing.rotation.x = -Math.PI / 2
        outerRing.position.y = 0.03
        this.scene.add(outerRing)
        const centerMat = this.vfx.createVortexMaterial('earth', 0.24, 0.3)
        const centerRune = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 9.6), centerMat)
        centerRune.rotation.x = -Math.PI / 2
        centerRune.position.y = 0.025
        this.scene.add(centerRune)
        const pillarMat = new THREE.MeshStandardMaterial({ color: 0x3b475e, roughness: 0.74, metalness: 0.2 })
        const flameGeo = new THREE.CylinderGeometry(0.08, 0.32, 1.05, 10, 1, true)
        for (let i = 0; i < this.pillars.length; i++) {
            const ob = this.pillars[i]
            const base = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.65, 0.55, 8), pillarMat)
            base.position.set(ob.x, 0.27, ob.z)
            base.castShadow = true
            base.receiveShadow = true
            this.scene.add(base)
            const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.22, 3.6, 8), pillarMat)
            shaft.position.set(ob.x, 2.2, ob.z)
            shaft.castShadow = true
            shaft.receiveShadow = true
            this.scene.add(shaft)
            const band = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.12, 0.3, 8), goldMat)
            band.position.set(ob.x, 4.05, ob.z)
            this.scene.add(band)
            const flame = new THREE.Mesh(flameGeo, this.vfx.createTorchFlameMaterial(i * 4.3))
            flame.position.set(ob.x, 4.65, ob.z)
            this.scene.add(flame)
            const light = new THREE.PointLight(0xff9240, 3.2, 18)
            light.position.set(ob.x, 5.0, ob.z)
            this.scene.add(light)
            this.torchLights.push(light)
        }
        for (let i = 0; i < 12; i++) {
            const ang = (i * Math.PI * 2) / 12 + Math.PI / 12
            const px = Math.cos(ang) * 29.4
            const pz = Math.sin(ang) * 29.4
            const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 3.4, 8), pillarMat)
            pillar.position.set(px, 1.7, pz)
            pillar.castShadow = true
            pillar.receiveShadow = true
            this.scene.add(pillar)
            const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.68, 0.34, 8), goldMat)
            cap.position.set(px, 3.5, pz)
            this.scene.add(cap)
            const flame = new THREE.Mesh(flameGeo, this.vfx.createTorchFlameMaterial(i * 2.9 + 1.1))
            flame.position.set(px, 4.1, pz)
            this.scene.add(flame)
            if (i % 3 === 0) {
                const light = new THREE.PointLight(0xff8e38, 2.8, 19)
                light.position.set(px, 4.4, pz)
                this.scene.add(light)
                this.torchLights.push(light)
            }
        }
    }
    private createWizard(): { group: THREE.Group; crystal: THREE.Mesh } {
        const group = new THREE.Group()
        const robeMat = new THREE.MeshStandardMaterial({ color: 0x22386b, roughness: 0.68, metalness: 0.14 })
        const trimMat = new THREE.MeshStandardMaterial({ color: 0xe3b659, roughness: 0.34, metalness: 0.78 })
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x0b101d, roughness: 0.88 })
        const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4528, roughness: 0.82 })
        const eyeMat = new THREE.MeshBasicMaterial({ color: this.vfx.hdrColor(0xffe082, 1.6), toneMapped: false })
        const crystalMat = this.vfx.createPlasmaMaterial('ice', 1.45)
        const robe = new THREE.Mesh(new THREE.ConeGeometry(0.56, 1.38, 10), robeMat)
        robe.position.y = 0.69
        robe.castShadow = true
        group.add(robe)
        const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.52, 0.34, 10), trimMat)
        mantle.position.y = 1.12
        mantle.castShadow = true
        group.add(mantle)
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), darkMat)
        head.position.y = 1.42
        head.castShadow = true
        group.add(head)
        const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat)
        eyeL.position.set(0.23, 1.44, -0.09)
        group.add(eyeL)
        const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat)
        eyeR.position.set(0.23, 1.44, 0.09)
        group.add(eyeR)
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.07, 14), robeMat)
        brim.position.set(-0.02, 1.62, 0)
        brim.castShadow = true
        group.add(brim)
        const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.05, 8, 16), trimMat)
        hatBand.rotation.x = Math.PI / 2
        hatBand.position.set(-0.02, 1.68, 0)
        group.add(hatBand)
        const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.85, 10), robeMat)
        hatCone.position.set(-0.08, 2.04, 0)
        hatCone.rotation.z = 0.16
        hatCone.castShadow = true
        group.add(hatCone)
        const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.1, 8), woodMat)
        staff.position.set(0.42, 1.05, 0.44)
        staff.rotation.z = -0.14
        staff.castShadow = true
        group.add(staff)
        const crystal = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 14), crystalMat)
        crystal.position.set(0.58, 2.18, 0.44)
        group.add(crystal)
        const staffGlow = new THREE.Sprite(new THREE.SpriteMaterial({
            map: this.vfx.glowTex,
            color: this.vfx.hdrColor(0x52dcff, 1.35),
            transparent: true,
            opacity: 0.72,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false
        }))
        staffGlow.position.set(0.58, 2.18, 0.44)
        staffGlow.scale.setScalar(1.0)
        group.add(staffGlow)
        return { group, crystal }
    }
    private createReticle(): THREE.Mesh {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), this.vfx.createReticleMaterial())
        mesh.rotation.x = -Math.PI / 2
        mesh.position.y = 0.06
        return mesh
    }
    private createShieldOrbs(): void {
        for (let i = 0; i < 3; i++) {
            const holder = new THREE.Group()
            const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
                map: this.vfx.glowTex,
                color: this.vfx.hdrColor(0x52dcff, 1.5),
                transparent: true,
                opacity: 0.85,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
                toneMapped: false
            }))
            sprite.scale.setScalar(0.82)
            holder.add(sprite)
            holder.visible = false
            this.scene.add(holder)
            this.shieldNodes.push(holder)
            this.shieldSprites.push(sprite)
        }
    }
    private bindEvents(): void {
        window.addEventListener('keydown', (e) => {
            this.keys.add(e.key.toLowerCase())
        })
        window.addEventListener('keyup', (e) => {
            this.keys.delete(e.key.toLowerCase())
        })
        this.canvas.addEventListener('pointermove', (e) => {
            const rect = this.canvas.getBoundingClientRect()
            if (rect.width <= 0 || rect.height <= 0) return
            this.mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
            this.mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
        })
    }
    setRunning(running: boolean): void {
        this.running = running
        if (!running) this.keys.clear()
    }
    resize(): void {
        const rect = this.canvas.getBoundingClientRect()
        if (rect.width <= 0 || rect.height <= 0) return
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        this.renderer.setPixelRatio(dpr)
        this.renderer.setSize(rect.width, rect.height, false)
        this.composer.setPixelRatio(dpr)
        this.composer.setSize(rect.width, rect.height)
        this.bloomPass.setSize(rect.width, rect.height)
        this.camera.aspect = rect.width / rect.height
        this.camera.updateProjectionMatrix()
    }
    resetBattle(): void {
        this.px = 0
        this.pz = 0
        this.hp = 100
        this.shields = 0
        this.shieldCooldown = 0
        this.dashCooldown = 0
        this.score = 0
        this.spawnTimer = 0.65
        for (const p of this.projectiles) {
            p.riderState.alive = false
            this.scene.remove(p.mesh)
            for (const m of p.mats) m.dispose()
        }
        for (const eb of this.enemyBolts) {
            this.scene.remove(eb.mesh)
            for (const m of eb.mats) m.dispose()
        }
        for (const tr of this.traps) {
            this.scene.remove(tr.group)
            for (const m of tr.mats) m.dispose()
        }
        for (const w of this.walls) {
            this.scene.remove(w.group)
        }
        for (const e of this.enemies) {
            e.modelCtrl?.dispose()
            this.scene.remove(e.mesh)
        }
        this.projectiles = []
        this.enemyBolts = []
        this.traps = []
        this.walls = []
        this.enemies = []
        this.vfx.clearAll()
    }
    executeAction(act: CombatAction): void {
        const form = act.type === 'SHIELD' ? 'shield' : (act.type === 'DASH' ? 'dash' : 'bolt')
        this.castSpell({
            form,
            size: 1,
            elements: [act.type === 'SHIELD' ? 'ice' : (act.type === 'DASH' ? 'arcane' : 'fire')],
            fusion: act.type === 'SHIELD' ? 'ice' : (act.type === 'DASH' ? 'arcane' : 'fire'),
            angle: act.angle,
            split: 1,
            pierce: 0,
            homing: false,
            power: 1,
            area: 1,
            payloads: []
        })
    }
    private firePayloads(payloads: PayloadSpec[], kind: 'hit' | 'ride' | 'expire', x: number, z: number, elements: ElementType[], onPayload?: PayloadCallback, tracker?: PositionTracker): void {
        if (!onPayload || payloads.length === 0) return
        for (const pl of payloads) {
            if (pl.kind === kind) {
                onPayload(pl, x, z, elements, tracker)
            }
        }
    }
    castSpell(ev: SpellCastEvent, origin?: { x: number; z: number }, onPayload?: PayloadCallback, powerScale = 1): void {
        const scaledEv: SpellCastEvent = powerScale === 1 ? ev : {
            ...ev,
            power: Number((ev.power * powerScale).toFixed(4)),
            area: Number((ev.area * (0.65 + powerScale * 0.35)).toFixed(2))
        }
        const ox = origin ? origin.x : this.px
        const oz = origin ? origin.z : this.pz
        const pal = FUSION_PALETTE[scaledEv.fusion]
        if (!origin && scaledEv.form !== 'dash') {
            this.wizardModel?.triggerOneshot('cast', 1.4)
        }
        if (scaledEv.form === 'bolt') {
            const count = Math.max(1, scaledEv.split)
            const spread = count > 1 ? Math.min(0.28, 1.1 / count) : 0
            for (let i = 0; i < count; i++) {
                const ang = scaledEv.angle + (count === 1 ? 0 : (i - (count - 1) / 2) * spread)
                this.spawnBolt(ox, oz, ang, scaledEv, onPayload)
            }
            sfx.play('bolt', Math.min(1.15, 0.8 + scaledEv.size * 0.1), 1.04 - scaledEv.size * 0.05)
            this.vfx.spawnFlash(ox, 1.3, oz, pal.light, 3.2, 10, 0.22)
            this.vfx.emitElementalBurst(ox + Math.cos(scaledEv.angle) * 0.75, 1.05, oz + Math.sin(scaledEv.angle) * 0.75, scaledEv.fusion, 6, 0.65)
        } else if (scaledEv.form === 'beam') {
            const count = Math.max(1, Math.min(5, scaledEv.split))
            const spread = count > 1 ? 0.24 : 0
            for (let i = 0; i < count; i++) {
                const ang = scaledEv.angle + (count === 1 ? 0 : (i - (count - 1) / 2) * spread)
                this.fireBeam(ox, oz, ang, scaledEv, onPayload)
            }
            sfx.play('beam', 0.95, 0.96)
            this.shake = Math.max(this.shake, 0.3)
        } else if (scaledEv.form === 'nova') {
            const radius = 3.8 * scaledEv.area
            this.vfx.spawnNova(ox, oz, radius, scaledEv.fusion)
            sfx.play('nova', Math.min(1.25, 0.85 + scaledEv.area * 0.15), Math.max(0.72, 1.05 - scaledEv.area * 0.12))
            this.shake = Math.max(this.shake, Math.min(0.5, 0.32 + scaledEv.size * 0.08))
            let hitTriggered = false
            for (let i = this.enemies.length - 1; i >= 0; i--) {
                const en = this.enemies[i]
                const dist = Math.hypot(en.x - ox, en.z - oz)
                if (dist <= radius + en.radius * 0.5) {
                    const pushAng = Math.atan2(en.z - oz, en.x - ox)
                    this.damageEnemy(en, 24 * scaledEv.power, scaledEv.fusion, pushAng, 6.5 * scaledEv.area)
                    if (!hitTriggered) {
                        hitTriggered = true
                        this.firePayloads(scaledEv.payloads, 'hit', en.x, en.z, scaledEv.elements, onPayload)
                    }
                }
            }
            this.firePayloads(scaledEv.payloads, 'expire', ox, oz, scaledEv.elements, onPayload)
        } else if (scaledEv.form === 'chain') {
            this.castChain(ox, oz, scaledEv, onPayload)
            sfx.play('chain', 0.92, 1.05)
            this.shake = Math.max(this.shake, 0.24)
        } else if (scaledEv.form === 'shield') {
            if (scaledEv.elements.includes('earth') || scaledEv.fusion === 'lava') {
                this.spawnRockWall(ox, oz, scaledEv.angle, scaledEv.fusion, scaledEv.area)
            } else if (this.shieldCooldown <= 0 && this.shields < 3) {
                this.shields = Math.min(3, this.shields + Math.min(2, scaledEv.size))
                this.shieldCooldown = 0.75
                this.shieldFusion = scaledEv.fusion
                this.shieldDomeMat.uniforms.uCore.value.setHex(pal.core)
                this.shieldDomeMat.uniforms.uGlow.value.setHex(pal.glow)
                for (const sp of this.shieldSprites) {
                    sp.material.color.copy(this.vfx.hdrColor(pal.glow, 1.5))
                }
                sfx.play('shield', 0.95, 1.0)
                this.vfx.spawnRift(this.px, this.pz, scaledEv.fusion, 2.5)
            }
        } else if (scaledEv.form === 'trap') {
            const dist = origin ? 0 : Math.min(13.5, Math.hypot(this.aimWorld.x - this.px, this.aimWorld.z - this.pz))
            const tx = origin ? ox : this.px + Math.cos(scaledEv.angle) * Math.max(2.4, dist)
            const tz = origin ? oz : this.pz + Math.sin(scaledEv.angle) * Math.max(2.4, dist)
            this.spawnTrap(tx, tz, scaledEv, onPayload)
        } else if (scaledEv.form === 'dash') {
            if (this.dashCooldown > 0) return
            this.dashCooldown = 0.65
            const sx = this.px
            const sz = this.pz
            this.vfx.spawnRift(sx, sz, scaledEv.fusion, 2.3)
            for (let i = this.enemies.length - 1; i >= 0; i--) {
                const en = this.enemies[i]
                if (Math.hypot(en.x - sx, en.z - sz) <= 3.0 * scaledEv.area) {
                    this.damageEnemy(en, 16 * scaledEv.power, scaledEv.fusion, Math.atan2(en.z - sz, en.x - sx), 5.2)
                }
            }
            const next = this.resolvePosition(sx + Math.cos(scaledEv.angle) * 5.8 * scaledEv.area, sz + Math.sin(scaledEv.angle) * 5.8 * scaledEv.area, 0.65)
            this.vfx.spawnLightning(sx, 1.0, sz, next.x, 1.0, next.z, scaledEv.fusion, 0.13)
            this.px = next.x
            this.pz = next.z
            sfx.play('dash', 0.95, 1.05)
            this.vfx.spawnRift(this.px, this.pz, scaledEv.fusion, 2.5)
            this.shake = Math.max(this.shake, 0.22)
            this.firePayloads(scaledEv.payloads, 'expire', this.px, this.pz, scaledEv.elements, onPayload)
        }
    }
    private resolvePosition(x: number, z: number, bodyRadius: number): { x: number; z: number } {
        let nx = x
        let nz = z
        for (const ob of this.pillars) {
            const dx = nx - ob.x
            const dz = nz - ob.z
            const d = Math.hypot(dx, dz)
            const minDist = ob.radius + bodyRadius
            if (d < minDist) {
                const ang = d > 0.001 ? Math.atan2(dz, dx) : 0
                nx = ob.x + Math.cos(ang) * minDist
                nz = ob.z + Math.sin(ang) * minDist
            }
        }
        const dist = Math.hypot(nx, nz)
        if (dist > this.arenaRadius) {
            nx = (nx / dist) * this.arenaRadius
            nz = (nz / dist) * this.arenaRadius
        }
        return { x: nx, z: nz }
    }
    private hitsPillar(x: number, z: number, r: number): boolean {
        for (const ob of this.pillars) {
            if (Math.hypot(x - ob.x, z - ob.z) < ob.radius + r) return true
        }
        return false
    }
    private spawnBolt(ox: number, oz: number, angle: number, ev: SpellCastEvent, onPayload?: PayloadCallback): void {
        while (this.projectiles.length >= MAX_PROJECTILES) {
            const oldest = this.projectiles.shift()!
            oldest.riderState.alive = false
            this.scene.remove(oldest.mesh)
            for (const m of oldest.mats) m.dispose()
        }
        const sc = Math.min(2.2, 0.85 + (ev.size - 1) * 0.42 + ev.power * 0.14)
        const built = this.vfx.createBoltVisual(ev.fusion, sc)
        const sx = ox + Math.cos(angle) * 0.85
        const sz = oz + Math.sin(angle) * 0.85
        built.group.position.set(sx, 1.08, sz)
        this.scene.add(built.group)
        const baseSpeed = ev.fusion === 'lightning' || ev.fusion === 'electro' ? 22 : (ev.fusion === 'earth' || ev.fusion === 'lava' ? 14 : 17.5)
        const speed = baseSpeed / (1 + (ev.size - 1) * 0.14)
        const riderState = { x: sx, z: sz, alive: true }
        const proj: Projectile3D = {
            mesh: built.group,
            mats: built.mats,
            x: sx,
            z: sz,
            vx: Math.cos(angle) * speed,
            vz: Math.sin(angle) * speed,
            speed,
            life: 2.4,
            size: ev.size,
            elements: [...ev.elements],
            fusion: ev.fusion,
            power: ev.power,
            area: ev.area,
            pierceLeft: ev.pierce,
            homing: ev.homing,
            hitIds: new Set(),
            trailTimer: 0,
            payloads: ev.payloads,
            onPayload,
            riderState
        }
        this.projectiles.push(proj)
        this.firePayloads(ev.payloads, 'ride', sx, sz, ev.elements, onPayload, () => riderState)
    }
    private spawnEnemyBolt(sx: number, sz: number, angle: number, dmg: number): void {
        while (this.enemyBolts.length >= MAX_ENEMY_BOLTS) {
            const oldest = this.enemyBolts.shift()!
            this.scene.remove(oldest.mesh)
            for (const m of oldest.mats) m.dispose()
        }
        const built = this.vfx.createEnemyBoltVisual()
        built.group.position.set(sx, 1.15, sz)
        this.scene.add(built.group)
        const speed = 11.2
        this.enemyBolts.push({
            mesh: built.group,
            mats: built.mats,
            x: sx,
            z: sz,
            vx: Math.cos(angle) * speed,
            vz: Math.sin(angle) * speed,
            life: 3.0,
            dmg
        })
    }
    private fireBeam(ox: number, oz: number, angle: number, ev: SpellCastEvent, onPayload?: PayloadCallback): void {
        let maxRange = 20.0 * Math.min(1.55, ev.area)
        const dx = Math.cos(angle)
        const dz = Math.sin(angle)
        const sx = ox + dx * 0.75
        const sz = oz + dz * 0.75
        for (const ob of this.pillars) {
            const rx = ob.x - sx
            const rz = ob.z - sz
            const proj = rx * dx + rz * dz
            if (proj > 0 && proj < maxRange) {
                const perp = Math.abs(rx * -dz + rz * dx)
                if (perp < ob.radius) maxRange = Math.max(0.8, proj - ob.radius * 0.5)
            }
        }
        const ex = ox + dx * maxRange
        const ez = oz + dz * maxRange
        this.vfx.spawnBeam(sx, sz, ex, ez, ev.fusion, Math.min(1.85, 0.85 + ev.area * 0.35))
        const hitRadius = 0.95 * ev.area
        let firstHitTriggered = false
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const en = this.enemies[i]
            const rx = en.x - sx
            const rz = en.z - sz
            const proj = rx * dx + rz * dz
            if (proj < 0 || proj > maxRange) continue
            const perp = Math.abs(rx * -dz + rz * dx)
            if (perp <= hitRadius + en.radius * 0.45) {
                this.vfx.emitElementalBurst(en.x, 1.0, en.z, ev.fusion, 9, 0.9)
                this.damageEnemy(en, 26 * ev.power, ev.fusion, angle, 4.5)
                if (!firstHitTriggered) {
                    firstHitTriggered = true
                    this.firePayloads(ev.payloads, 'hit', en.x, en.z, ev.elements, onPayload)
                }
            }
        }
        this.firePayloads(ev.payloads, 'expire', ex, ez, ev.elements, onPayload)
    }
    private castChain(ox: number, oz: number, ev: SpellCastEvent, onPayload?: PayloadCallback): void {
        const maxJumps = 3 + ev.split
        const jumpRange = 8.5 * ev.area
        const visited = new Set<number>()
        let cx = ox
        let cz = oz
        let lastHitPos: { x: number; z: number } | null = null
        for (let step = 0; step < maxJumps; step++) {
            let best: Enemy3D | null = null
            let bestDist = jumpRange
            for (const en of this.enemies) {
                if (visited.has(en.id) || en.hp <= 0) continue
                const d = Math.hypot(en.x - cx, en.z - cz)
                const effRange = en.wetTimer > 0 ? jumpRange * 1.45 : jumpRange
                if (d < effRange && d < bestDist) {
                    bestDist = d
                    best = en
                }
            }
            if (!best) {
                if (step === 0) {
                    const ex = ox + Math.cos(ev.angle) * 8.0
                    const ez = oz + Math.sin(ev.angle) * 8.0
                    this.vfx.spawnLightning(ox, 1.1, oz, ex, 0.9, ez, ev.fusion, 0.12)
                }
                break
            }
            visited.add(best.id)
            const tx = best.x
            const tz = best.z
            this.vfx.spawnLightning(cx, 1.1, cz, tx, 1.0, tz, ev.fusion, 0.13)
            this.damageEnemy(best, 20 * ev.power, ev.fusion, Math.atan2(tz - cz, tx - cx), 2.2)
            cx = tx
            cz = tz
            lastHitPos = { x: tx, z: tz }
        }
        if (lastHitPos) {
            this.firePayloads(ev.payloads, 'hit', lastHitPos.x, lastHitPos.z, ev.elements, onPayload)
        }
    }
    private spawnRockWall(ox: number, oz: number, angle: number, fusion: FusionType, area: number): void {
        while (this.walls.length >= 3) {
            const oldest = this.walls.shift()!
            this.scene.remove(oldest.group)
        }
        const pal = FUSION_PALETTE[fusion]
        const group = new THREE.Group()
        const cx = ox + Math.cos(angle) * 2.9
        const cz = oz + Math.sin(angle) * 2.9
        group.position.set(cx, 0, cz)
        group.rotation.y = -angle + Math.PI / 2
        for (let i = -2; i <= 2; i++) {
            const rock = new THREE.Mesh(this.rockGeo, this.rockMat)
            const h = 1.55 + (2 - Math.abs(i)) * 0.3
            rock.position.set(i * 0.88, h * 0.45, Math.abs(i) * 0.16)
            rock.scale.set(0.88, h, 0.74)
            rock.rotation.set((i % 2) * 0.25, i * 0.7, 0.15)
            rock.castShadow = true
            rock.receiveShadow = true
            group.add(rock)
        }
        this.scene.add(group)
        sfx.play('shield', 0.95, 0.78)
        this.vfx.emitElementalBurst(cx, 0.5, cz, fusion, 10, 0.95)
        this.vfx.spawnFlash(cx, 1.3, cz, pal.light, 3.8, 10, 0.34)
        this.shake = Math.max(this.shake, 0.28)
        this.walls.push({ group, x: cx, z: cz, radius: 2.4 * area, fusion, life: 6.5, maxLife: 6.5 })
    }
    private spawnTrap(x: number, z: number, ev: SpellCastEvent, onPayload?: PayloadCallback): void {
        while (this.traps.length >= 4) {
            const oldest = this.traps.shift()!
            this.scene.remove(oldest.group)
            for (const m of oldest.mats) m.dispose()
        }
        const pal = FUSION_PALETTE[ev.fusion]
        const radius = 2.8 * ev.area
        const group = new THREE.Group()
        group.position.set(x, 0.09, z)
        const vortexMat = this.vfx.createVortexMaterial(ev.fusion, 0.78, 2.4)
        const plane = new THREE.Mesh(this.trapGeo, vortexMat)
        plane.rotation.x = -Math.PI / 2
        plane.scale.setScalar(radius * 2.3)
        group.add(plane)
        this.scene.add(group)
        sfx.play('trap', 0.9, 0.96)
        this.vfx.spawnFlash(x, 1.0, z, pal.light, 3.2, radius * 3.2, 0.55)
        this.vfx.emitElementalBurst(x, 0.45, z, ev.fusion, 9, 0.8)
        this.traps.push({
            group,
            mats: [vortexMat],
            x,
            z,
            radius,
            elements: [...ev.elements],
            fusion: ev.fusion,
            power: ev.power,
            life: 5.5,
            maxLife: 5.5,
            tickTimer: 0.15,
            payloads: ev.payloads,
            onPayload
        })
    }
    private damageEnemy(en: Enemy3D, rawDmg: number, fusion: FusionType, knockAngle: number, knockForce: number): void {
        if (en.hp <= 0) return
        let dmg = rawDmg
        if ((fusion === 'lightning' || fusion === 'electro') && en.wetTimer > 0) {
            dmg *= 2.0
            en.wetTimer = 0
            const extra = this.findNearestOtherEnemy(en)
            if (extra) {
                this.vfx.spawnLightning(en.x, 1.0, en.z, extra.x, 1.0, extra.z, 'electro', 0.11)
                extra.hp -= rawDmg * 0.85
                this.syncEnemyHpBar(extra)
            }
        }
        if ((fusion === 'fire' || fusion === 'earth' || fusion === 'lava' || fusion === 'shatter') && en.freezeTimer > 0) {
            dmg *= 2.1
            en.freezeTimer = 0
            this.vfx.emitElementalBurst(en.x, 0.95, en.z, 'shatter', 12, 1.05)
        }
        if (fusion === 'fire' || fusion === 'lava' || fusion === 'steam') en.burnTimer = Math.max(en.burnTimer, 3.5)
        if (fusion === 'water' || fusion === 'steam') en.wetTimer = Math.max(en.wetTimer, 5.0)
        if (fusion === 'ice' || fusion === 'frostbite') en.freezeTimer = Math.max(en.freezeTimer, fusion === 'frostbite' ? 4.2 : 2.6)
        en.hp -= dmg
        const effKnock = knockForce * (1 - en.knockResist)
        en.vx += Math.cos(knockAngle) * effKnock
        en.vz += Math.sin(knockAngle) * effKnock
        this.syncEnemyHpBar(en)
        if (en.hp <= 0) {
            const idx = this.enemies.indexOf(en)
            if (idx !== -1) this.killEnemyAt(idx, fusion)
        } else {
            en.modelCtrl?.triggerOneshot('hit', 1.25)
            sfx.play('hit', 0.55, 1.05)
        }
    }
    private syncEnemyHpBar(en: Enemy3D): void {
        const ratio = Math.max(0.01, Math.min(1, en.hp / en.maxHp))
        en.hpBarGroup.visible = en.hp < en.maxHp && en.hp > 0
        en.hpBarFill.scale.x = ratio
        en.hpBarFill.position.x = -(1 - ratio) * 0.65
    }
    private findNearestOtherEnemy(source: Enemy3D): Enemy3D | null {
        let best: Enemy3D | null = null
        let bestD = 6.5
        for (const other of this.enemies) {
            if (other.id === source.id || other.hp <= 0) continue
            const d = Math.hypot(other.x - source.x, other.z - source.z)
            if (d < bestD) {
                bestD = d
                best = other
            }
        }
        return best
    }
    private killEnemyAt(index: number, fusion: FusionType): void {
        const en = this.enemies[index]
        en.modelCtrl?.dispose()
        this.scene.remove(en.mesh)
        this.enemies.splice(index, 1)
        this.score += en.scoreValue
        sfx.play('kill', en.kind === 'golem' ? 1.05 : 0.78, en.kind === 'golem' ? 0.82 : 1.04)
        this.shake = Math.max(this.shake, en.kind === 'golem' ? 0.36 : 0.14)
        this.vfx.emitElementalBurst(en.x, 0.9, en.z, fusion, en.kind === 'golem' ? 16 : 10, en.kind === 'golem' ? 1.2 : 0.85)
        this.vfx.spawnFlash(en.x, 1.1, en.z, FUSION_PALETTE[fusion].light, 3.6, 10, 0.24)
    }
    private hurtPlayer(dmg: number, sourceX: number, sourceZ: number): void {
        if (this.shields > 0) {
            this.shields -= 1
            this.shieldCooldown = Math.max(this.shieldCooldown, 1.8)
            sfx.play('hurt', 0.88, 1.12)
            this.vfx.spawnNova(this.px, this.pz, 3.2, this.shieldFusion)
            return
        }
        this.hp -= dmg
        this.wizardModel?.triggerOneshot('hit', 1.2)
        sfx.play('hurt', 1.0, 0.95)
        this.shake = 0.48
        this.vfx.emitElementalBurst((this.px + sourceX) * 0.5, 1.0, (this.pz + sourceZ) * 0.5, 'fire', 12, 0.9)
        if (this.hp <= 0) this.resetBattle()
    }
    getState(): ArenaState {
        let nearestAngle = this.aimAngle
        let minDist = Infinity
        let nearbyEnemyCount = 0
        for (const en of this.enemies) {
            const d = Math.hypot(en.x - this.px, en.z - this.pz)
            if (d <= 10.5) nearbyEnemyCount++
            if (d < minDist) {
                minDist = d
                nearestAngle = Math.atan2(en.z - this.pz, en.x - this.px)
            }
        }
        return {
            nearestEnemyAngle: nearestAngle,
            nearestEnemyDist: Number.isFinite(minDist) ? Number(minDist.toFixed(2)) : 28,
            nearbyEnemyCount,
            aimAngle: this.aimAngle,
            moveAngle: this.moveAngle,
            hp: Math.ceil(this.hp),
            shields: this.shields,
            score: this.score
        }
    }
    update(dt: number): void {
        if (!this.running) return
        this.elapsed += dt
        this.shieldCooldown = Math.max(0, this.shieldCooldown - dt)
        this.dashCooldown = Math.max(0, this.dashCooldown - dt)
        this.shieldOrbit += dt * 3.1
        this.shake = Math.max(0, this.shake - dt * 2.9)
        this.vfx.update(dt)
        this.raycaster.setFromCamera(this.mouseNdc, this.camera)
        if (this.raycaster.ray.intersectPlane(this.groundPlane, this.aimWorld)) {
            this.reticle.position.set(this.aimWorld.x, 0.06, this.aimWorld.z)
            this.aimAngle = Math.atan2(this.aimWorld.z - this.pz, this.aimWorld.x - this.px)
        }
        let dx = 0
        let dz = 0
        if (this.keys.has('w') || this.keys.has('arrowup')) dz -= 1
        if (this.keys.has('s') || this.keys.has('arrowdown')) dz += 1
        if (this.keys.has('a') || this.keys.has('arrowleft')) dx -= 1
        if (this.keys.has('d') || this.keys.has('arrowright')) dx += 1
        const isMoving = dx !== 0 || dz !== 0
        if (isMoving) {
            const len = Math.hypot(dx, dz)
            this.moveAngle = Math.atan2(dz, dx)
            const moved = this.resolvePosition(this.px + (dx / len) * 7.6 * dt, this.pz + (dz / len) * 7.6 * dt, 0.65)
            this.px = moved.x
            this.pz = moved.z
        }
        if (this.wizardModel) {
            this.wizard.position.set(this.px, 0, this.pz)
            this.wizardModel.setLocomotion(isMoving, 1.15)
            this.wizardModel.update(dt)
        } else {
            this.wizard.position.set(this.px, Math.sin(this.elapsed * 5) * 0.04, this.pz)
            this.staffCrystal.position.y = 2.18 + Math.sin(this.elapsed * 4) * 0.06
        }
        this.wizard.rotation.y = -this.aimAngle
        this.shieldDome.visible = this.shields > 0
        if (this.shields > 0) {
            this.shieldDome.rotation.y = this.elapsed * 0.7
            this.shieldDomeMat.uniforms.uOpacity.value = 0.45 + Math.sin(this.elapsed * 4.5) * 0.08
        }
        for (let i = 0; i < this.shieldNodes.length; i++) {
            const node = this.shieldNodes[i]
            if (i < this.shields) {
                node.visible = true
                const ang = this.shieldOrbit + (i * Math.PI * 2) / this.shields
                node.position.set(this.px + Math.cos(ang) * 1.32, 1.05 + Math.sin(this.elapsed * 4 + i) * 0.14, this.pz + Math.sin(ang) * 1.32)
            } else {
                node.visible = false
            }
        }
        for (let i = 0; i < this.torchLights.length; i++) {
            this.torchLights[i].intensity = 2.8 + Math.sin(this.elapsed * 10 + i * 2.1) * 0.55
        }
        this.spawnTimer -= dt
        if (this.spawnTimer <= 0 && this.enemies.length < 26) {
            this.spawnTimer = Math.max(0.65, 1.65 - this.score * 0.009)
            this.spawnWaveUnit()
        }
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const p = this.projectiles[i]
            if (p.homing && this.enemies.length > 0) {
                let best: Enemy3D | null = null
                let bestD = 12.5
                for (const en of this.enemies) {
                    if (p.hitIds.has(en.id)) continue
                    const d = Math.hypot(en.x - p.x, en.z - p.z)
                    if (d < bestD) {
                        bestD = d
                        best = en
                    }
                }
                if (best) {
                    const desired = Math.atan2(best.z - p.z, best.x - p.x)
                    const cur = Math.atan2(p.vz, p.vx)
                    let diff = desired - cur
                    while (diff > Math.PI) diff -= Math.PI * 2
                    while (diff < -Math.PI) diff += Math.PI * 2
                    const nextAng = cur + Math.max(-dt * 6.5, Math.min(dt * 6.5, diff))
                    p.vx = Math.cos(nextAng) * p.speed
                    p.vz = Math.sin(nextAng) * p.speed
                }
            }
            p.x += p.vx * dt
            p.z += p.vz * dt
            p.life -= dt
            p.riderState.x = p.x
            p.riderState.z = p.z
            p.mesh.position.set(p.x, 1.08, p.z)
            p.trailTimer -= dt
            if (p.trailTimer <= 0) {
                p.trailTimer = 0.032
                const pal = FUSION_PALETTE[p.fusion]
                this.vfx.emitSprite({
                    x: p.x + (Math.random() - 0.5) * 0.14,
                    y: 1.06 + (Math.random() - 0.5) * 0.14,
                    z: p.z + (Math.random() - 0.5) * 0.14,
                    vx: -p.vx * 0.14 + (Math.random() - 0.5) * 0.7,
                    vy: 0.4 + Math.random() * 0.7,
                    vz: -p.vz * 0.14 + (Math.random() - 0.5) * 0.7,
                    color: Math.random() > 0.35 ? pal.glow : pal.core,
                    hdr: 1.35,
                    startScale: 0.54 + (p.size - 1) * 0.2,
                    endScale: 0.06,
                    life: 0.22,
                    opacity: 0.6,
                    drag: 2.6
                })
                if (Math.random() < 0.3) {
                    this.vfx.emitSprite({
                        x: p.x,
                        y: 1.02,
                        z: p.z,
                        vx: (Math.random() - 0.5) * 0.5,
                        vy: 0.6 + Math.random() * 0.55,
                        vz: (Math.random() - 0.5) * 0.5,
                        color: pal.smoke,
                        smoke: true,
                        startScale: 0.38,
                        endScale: 0.95,
                        life: 0.38,
                        opacity: 0.24,
                        drag: 1.6
                    })
                }
            }
            let removeBolt = false
            if (p.life <= 0 || Math.hypot(p.x, p.z) > 30.2 || this.hitsPillar(p.x, p.z, 0.25)) {
                removeBolt = true
                this.vfx.emitElementalBurst(p.x, 1.0, p.z, p.fusion, 6, 0.65)
                this.firePayloads(p.payloads, 'expire', p.x, p.z, p.elements, p.onPayload)
            } else {
                for (let j = this.enemies.length - 1; j >= 0; j--) {
                    const en = this.enemies[j]
                    if (p.hitIds.has(en.id)) continue
                    if (Math.hypot(p.x - en.x, p.z - en.z) < en.radius + 0.32 + (p.size - 1) * 0.22) {
                        p.hitIds.add(en.id)
                        const hitX = en.x
                        const hitZ = en.z
                        const ang = Math.atan2(p.vz, p.vx)
                        this.vfx.emitElementalBurst(hitX, 1.0, hitZ, p.fusion, 9, 0.9)
                        this.vfx.spawnFlash(hitX, 1.2, hitZ, FUSION_PALETTE[p.fusion].light, 3.6, 10, 0.22)
                        this.damageEnemy(en, 18 * p.power, p.fusion, ang, 3.8 * p.area)
                        let lastX = hitX
                        let lastZ = hitZ
                        const stickyTracker: PositionTracker = () => {
                            if (en.hp > 0) {
                                lastX = en.x
                                lastZ = en.z
                            }
                            return { x: lastX, z: lastZ, alive: true }
                        }
                        this.firePayloads(p.payloads, 'hit', hitX, hitZ, p.elements, p.onPayload, stickyTracker)
                        if (p.pierceLeft > 0) {
                            p.pierceLeft -= 1
                        } else {
                            removeBolt = true
                            break
                        }
                    }
                }
            }
            if (removeBolt) {
                p.riderState.alive = false
                this.scene.remove(p.mesh)
                for (const m of p.mats) m.dispose()
                this.projectiles.splice(i, 1)
            }
        }
        for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
            const eb = this.enemyBolts[i]
            eb.x += eb.vx * dt
            eb.z += eb.vz * dt
            eb.life -= dt
            eb.mesh.position.set(eb.x, 1.15, eb.z)
            let remove = eb.life <= 0 || Math.hypot(eb.x, eb.z) > 30.2 || this.hitsPillar(eb.x, eb.z, 0.28)
            if (!remove) {
                for (const w of this.walls) {
                    if (Math.hypot(eb.x - w.x, eb.z - w.z) < w.radius) {
                        remove = true
                        this.vfx.emitElementalBurst(eb.x, 1.1, eb.z, 'arcane', 6, 0.65)
                        break
                    }
                }
            }
            if (!remove && Math.hypot(eb.x - this.px, eb.z - this.pz) < 0.92) {
                remove = true
                this.hurtPlayer(eb.dmg, eb.x, eb.z)
            }
            if (remove) {
                this.scene.remove(eb.mesh)
                for (const m of eb.mats) m.dispose()
                this.enemyBolts.splice(i, 1)
            }
        }
        for (let i = this.traps.length - 1; i >= 0; i--) {
            const tr = this.traps[i]
            tr.life -= dt
            tr.tickTimer -= dt
            if (tr.tickTimer <= 0) {
                tr.tickTimer = 0.36
                const pal = FUSION_PALETTE[tr.fusion]
                for (let k = 0; k < 4; k++) {
                    const ang = Math.random() * Math.PI * 2
                    const rad = Math.random() * tr.radius * 0.85
                    this.vfx.emitSprite({
                        x: tr.x + Math.cos(ang) * rad,
                        y: 0.16,
                        z: tr.z + Math.sin(ang) * rad,
                        vx: (Math.random() - 0.5) * 0.4,
                        vy: 1.6 + Math.random() * 1.9,
                        vz: (Math.random() - 0.5) * 0.4,
                        color: k === 0 ? pal.core : pal.glow,
                        hdr: 1.4,
                        startScale: 0.45,
                        endScale: 0.08,
                        life: 0.45,
                        opacity: 0.65,
                        drag: 1.2
                    })
                }
                for (let j = this.enemies.length - 1; j >= 0; j--) {
                    const en = this.enemies[j]
                    if (Math.hypot(en.x - tr.x, en.z - tr.z) <= tr.radius + en.radius * 0.4) {
                        this.damageEnemy(en, 8.5 * tr.power, tr.fusion, Math.atan2(en.z - tr.z, en.x - tr.x), 1.4)
                    }
                }
            }
            if (tr.life <= 0) {
                this.firePayloads(tr.payloads, 'expire', tr.x, tr.z, tr.elements, tr.onPayload)
                this.scene.remove(tr.group)
                for (const m of tr.mats) m.dispose()
                this.traps.splice(i, 1)
            }
        }
        for (let i = this.walls.length - 1; i >= 0; i--) {
            const w = this.walls[i]
            w.life -= dt
            if (w.life < 0.45) w.group.position.y = -(1 - w.life / 0.45) * 1.6
            if (w.life <= 0) {
                this.scene.remove(w.group)
                this.walls.splice(i, 1)
            }
        }
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const en = this.enemies[i]
            en.burnTimer = Math.max(0, en.burnTimer - dt)
            en.wetTimer = Math.max(0, en.wetTimer - dt)
            en.freezeTimer = Math.max(0, en.freezeTimer - dt)
            en.iceShell.visible = en.freezeTimer > 0
            en.statusTick -= dt
            if (en.statusTick <= 0) {
                en.statusTick = 0.34
                if (en.burnTimer > 0) {
                    this.vfx.emitSprite({
                        x: en.x + (Math.random() - 0.5) * 0.3,
                        y: 0.9,
                        z: en.z + (Math.random() - 0.5) * 0.3,
                        vx: 0,
                        vy: 1.9,
                        vz: 0,
                        color: 0xf0651f,
                        hdr: 1.45,
                        startScale: 0.48,
                        endScale: 0.08,
                        life: 0.3,
                        opacity: 0.65
                    })
                    en.hp -= 3.5
                    this.syncEnemyHpBar(en)
                    if (en.hp <= 0) {
                        this.killEnemyAt(i, 'fire')
                        continue
                    }
                }
                if (en.wetTimer > 0) {
                    this.vfx.emitSprite({
                        x: en.x + (Math.random() - 0.5) * 0.35,
                        y: 1.05,
                        z: en.z + (Math.random() - 0.5) * 0.35,
                        vx: 0,
                        vy: -1.4,
                        vz: 0,
                        color: 0x38baff,
                        hdr: 1.25,
                        startScale: 0.28,
                        endScale: 0.08,
                        life: 0.26,
                        opacity: 0.6
                    })
                }
            }
            const speedMult = en.freezeTimer > 0 ? 0.24 : (en.wetTimer > 0 ? 0.8 : 1)
            const distToPlayer = Math.hypot(this.px - en.x, this.pz - en.z)
            const angToPlayer = Math.atan2(this.pz - en.z, this.px - en.x)
            let moveX = 0
            let moveZ = 0
            let faceAng = angToPlayer
            if (en.kind === 'wraith') {
                const weave = Math.sin(this.elapsed * 3.2 + en.phase) * 0.42
                const moveAng = angToPlayer + weave
                moveX = Math.cos(moveAng) * en.speed * speedMult
                moveZ = Math.sin(moveAng) * en.speed * speedMult
            } else if (en.kind === 'swarmer') {
                moveX = Math.cos(angToPlayer) * en.speed * speedMult
                moveZ = Math.sin(angToPlayer) * en.speed * speedMult
            } else if (en.kind === 'acolyte') {
                en.aiTimer -= dt * speedMult
                if (distToPlayer > 12.2) {
                    moveX = Math.cos(angToPlayer) * en.speed * speedMult
                    moveZ = Math.sin(angToPlayer) * en.speed * speedMult
                } else if (distToPlayer < 7.2) {
                    moveX = -Math.cos(angToPlayer) * en.speed * 0.72 * speedMult
                    moveZ = -Math.sin(angToPlayer) * en.speed * 0.72 * speedMult
                } else {
                    const strafe = angToPlayer + Math.PI * 0.5 * (en.phase > Math.PI ? 1 : -1)
                    moveX = Math.cos(strafe) * en.speed * 0.55 * speedMult
                    moveZ = Math.sin(strafe) * en.speed * 0.55 * speedMult
                }
                if (en.aiTimer <= 0 && distToPlayer < 19.5) {
                    en.aiTimer = 2.6 + Math.random() * 0.8
                    en.modelCtrl?.triggerOneshot('cast', 1.2)
                    this.spawnEnemyBolt(en.x + Math.cos(angToPlayer) * 0.8, en.z + Math.sin(angToPlayer) * 0.8, angToPlayer, 13)
                    this.vfx.emitElementalBurst(en.x, 1.3, en.z, 'arcane', 5, 0.55)
                }
            } else if (en.kind === 'charger') {
                en.aiTimer -= dt * speedMult
                if (en.aiState === 'chase') {
                    moveX = Math.cos(angToPlayer) * en.speed * speedMult
                    moveZ = Math.sin(angToPlayer) * en.speed * speedMult
                    if (en.aiTimer <= 0 && distToPlayer < 12.5 && distToPlayer > 3.2) {
                        en.aiState = 'windup'
                        en.aiTimer = 0.68
                        en.dashAngle = angToPlayer
                        this.vfx.spawnTelegraph(en.x, en.z, en.dashAngle, 11.5, 1.35, 0.68, 0xff4538)
                    }
                } else if (en.aiState === 'windup') {
                    faceAng = en.dashAngle
                    if (en.aiTimer <= 0) {
                        en.aiState = 'dash'
                        en.aiTimer = 0.62
                        this.vfx.emitElementalBurst(en.x, 0.8, en.z, 'fire', 8, 0.8)
                    }
                } else {
                    faceAng = en.dashAngle
                    moveX = Math.cos(en.dashAngle) * 14.5 * speedMult
                    moveZ = Math.sin(en.dashAngle) * 14.5 * speedMult
                    if (en.aiTimer <= 0) {
                        en.aiState = 'chase'
                        en.aiTimer = 2.5 + Math.random() * 0.7
                    }
                }
            } else {
                moveX = Math.cos(angToPlayer) * en.speed * speedMult
                moveZ = Math.sin(angToPlayer) * en.speed * speedMult
            }
            en.vx *= Math.exp(-5.5 * dt)
            en.vz *= Math.exp(-5.5 * dt)
            const resolved = this.resolvePosition(en.x + (moveX + en.vx) * dt, en.z + (moveZ + en.vz) * dt, en.radius)
            en.x = resolved.x
            en.z = resolved.z
            for (const w of this.walls) {
                const d = Math.hypot(en.x - w.x, en.z - w.z)
                if (d < w.radius + en.radius * 0.5) {
                    const push = Math.atan2(en.z - w.z, en.x - w.x)
                    en.x = w.x + Math.cos(push) * (w.radius + en.radius * 0.5)
                    en.z = w.z + Math.sin(push) * (w.radius + en.radius * 0.5)
                    if (w.fusion === 'lava') en.burnTimer = Math.max(en.burnTimer, 2.0)
                    if (en.kind === 'charger' && en.aiState === 'dash') {
                        en.aiState = 'chase'
                        en.aiTimer = 2.2
                    }
                }
            }
            if (en.modelCtrl) {
                en.mesh.position.set(en.x, 0, en.z)
                if (en.freezeTimer <= 0) {
                    if (en.kind === 'charger' && en.aiState === 'windup') {
                        en.modelCtrl.setCharge(true)
                    } else {
                        en.modelCtrl.setCharge(false)
                        const moveSpd = Math.hypot(moveX, moveZ)
                        en.modelCtrl.setLocomotion(moveSpd > 0.25, en.aiState === 'dash' ? 1.85 : Math.max(0.75, moveSpd / 2.8))
                    }
                    en.modelCtrl.update(dt)
                }
            } else {
                const bob = en.kind === 'golem' ? Math.abs(Math.sin(this.elapsed * 3.4 + en.phase)) * 0.08 : 0.12 + Math.sin(this.elapsed * 4.8 + en.phase) * 0.09
                en.mesh.position.set(en.x, bob, en.z)
            }
            en.mesh.rotation.y = -faceAng
            en.hpBarGroup.quaternion.copy(this.camera.quaternion)
            if (Math.hypot(en.x - this.px, en.z - this.pz) < en.radius + 0.58) {
                if (this.shields > 0) {
                    this.shields -= 1
                    this.shieldCooldown = Math.max(this.shieldCooldown, 1.8)
                    sfx.play('shield', 0.9, 1.15)
                    this.vfx.spawnNova(this.px, this.pz, 3.2, this.shieldFusion)
                    if (en.kind === 'golem') {
                        this.damageEnemy(en, 32, this.shieldFusion, angToPlayer + Math.PI, 8)
                    } else {
                        this.killEnemyAt(i, this.shieldFusion)
                    }
                } else {
                    this.hurtPlayer(en.contactDmg, en.x, en.z)
                    if (en.kind === 'golem' || en.kind === 'charger') {
                        const away = angToPlayer + Math.PI
                        en.vx += Math.cos(away) * 9
                        en.vz += Math.sin(away) * 9
                        en.aiState = 'chase'
                        en.aiTimer = 2.0
                    } else {
                        en.modelCtrl?.dispose()
                        this.scene.remove(en.mesh)
                        this.enemies.splice(i, 1)
                    }
                    if (this.enemies.length === 0) break
                }
            }
        }
        const targetX = this.px * 0.82
        const targetZ = this.pz * 0.82
        const sx = (Math.random() - 0.5) * this.shake
        const sz = (Math.random() - 0.5) * this.shake
        this.camera.position.x += (targetX + sx - this.camera.position.x) * Math.min(1, dt * 6)
        this.camera.position.y += (19.5 - this.camera.position.y) * Math.min(1, dt * 6)
        this.camera.position.z += (targetZ + 16.5 + sz - this.camera.position.z) * Math.min(1, dt * 6)
        this.camera.lookAt(targetX, 0.35, targetZ)
    }
    private createEnemyModel(kind: EnemyKind): { group: THREE.Group; fallbackVisual: THREE.Group; iceShell: THREE.Mesh; hpBarGroup: THREE.Group; hpBarFill: THREE.Mesh } {
        const group = new THREE.Group()
        const fallbackVisual = new THREE.Group()
        let barHeight = 2.25
        let iceScale: [number, number, number] = [0.85, 1.2, 0.85]
        if (kind === 'wraith') {
            const body = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.5, 8), this.wraithMat)
            body.position.y = 0.75
            body.castShadow = true
            fallbackVisual.add(body)
            const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 10), this.wraithMat)
            head.position.y = 1.52
            head.castShadow = true
            fallbackVisual.add(head)
            const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), this.redEyeMat)
            eyeL.position.set(0.24, 1.54, -0.09)
            const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), this.redEyeMat)
            eyeR.position.set(0.24, 1.54, 0.09)
            fallbackVisual.add(eyeL, eyeR)
        } else if (kind === 'swarmer') {
            const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), this.swarmerMat)
            body.position.y = 0.52
            body.scale.set(1.25, 0.75, 0.9)
            body.castShadow = true
            fallbackVisual.add(body)
            const finL = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.65, 5), this.swarmerMat)
            finL.position.set(-0.15, 0.55, -0.45)
            finL.rotation.x = -0.7
            const finR = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.65, 5), this.swarmerMat)
            finR.position.set(-0.15, 0.55, 0.45)
            finR.rotation.x = 0.7
            fallbackVisual.add(finL, finR)
            const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), this.cyanEyeMat)
            eye.position.set(0.44, 0.58, 0)
            fallbackVisual.add(eye)
            barHeight = 1.75
            iceScale = [0.75, 0.9, 0.75]
        } else if (kind === 'acolyte') {
            const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.58, 1.65, 8), this.acolyteMat)
            robe.position.y = 0.85
            robe.castShadow = true
            fallbackVisual.add(robe)
            const collar = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 8, 14), this.acolyteTrimMat)
            collar.rotation.x = Math.PI / 2
            collar.position.y = 1.52
            fallbackVisual.add(collar)
            const hood = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.65, 8), this.acolyteMat)
            hood.position.y = 1.92
            hood.castShadow = true
            fallbackVisual.add(hood)
            const halo = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.04, 8, 20), this.redEyeMat)
            halo.position.set(-0.35, 1.68, 0)
            halo.rotation.y = Math.PI / 2
            fallbackVisual.add(halo)
            barHeight = 2.65
            iceScale = [0.9, 1.35, 0.9]
        } else if (kind === 'charger') {
            const torso = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.1, 0.95), this.chargerMat)
            torso.position.y = 0.88
            torso.castShadow = true
            fallbackVisual.add(torso)
            const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), this.cyanEyeMat)
            core.position.set(0.55, 0.95, 0)
            fallbackVisual.add(core)
            const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.75, 6), this.acolyteTrimMat)
            hornL.position.set(0.42, 1.5, -0.4)
            hornL.rotation.z = -0.85
            const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.75, 6), this.acolyteTrimMat)
            hornR.position.set(0.42, 1.5, 0.4)
            hornR.rotation.z = -0.85
            fallbackVisual.add(hornL, hornR)
            barHeight = 2.65
            iceScale = [1.1, 1.25, 1.1]
        } else {
            const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 0), this.golemStoneMat)
            torso.position.y = 1.55
            torso.castShadow = true
            fallbackVisual.add(torso)
            const legL = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.95, 0.52), this.golemStoneMat)
            legL.position.set(0, 0.48, -0.52)
            legL.castShadow = true
            const legR = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.95, 0.52), this.golemStoneMat)
            legR.position.set(0, 0.48, 0.52)
            legR.castShadow = true
            const shL = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), this.golemStoneMat)
            shL.position.set(0, 2.05, -1.25)
            shL.castShadow = true
            const shR = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), this.golemStoneMat)
            shR.position.set(0, 2.05, 1.25)
            shR.castShadow = true
            const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), this.golemCoreMat)
            core.position.set(0.88, 1.6, 0)
            fallbackVisual.add(legL, legR, shL, shR, core)
            barHeight = 3.55
            iceScale = [1.65, 1.75, 1.65]
        }
        group.add(fallbackVisual)
        const iceShell = new THREE.Mesh(this.iceShellGeo, this.iceShellMat)
        iceShell.position.y = barHeight * 0.44
        iceShell.scale.set(iceScale[0], iceScale[1], iceScale[2])
        iceShell.visible = false
        group.add(iceShell)
        const hpBarGroup = new THREE.Group()
        hpBarGroup.position.y = barHeight
        hpBarGroup.visible = false
        const bg = new THREE.Mesh(this.hpBgGeo, this.hpBgMat)
        const fill = new THREE.Mesh(this.hpFillGeo, this.hpFillMat)
        fill.position.z = 0.01
        hpBarGroup.add(bg, fill)
        group.add(hpBarGroup)
        return { group, fallbackVisual, iceShell, hpBarGroup, hpBarFill: fill }
    }
    private spawnWaveUnit(): void {
        const roll = Math.random()
        if (this.score >= 10 && roll < 0.14) {
            this.spawnSingleEnemy('golem', Math.random() * Math.PI * 2)
        } else if (this.score >= 5 && roll < 0.34) {
            this.spawnSingleEnemy('charger', Math.random() * Math.PI * 2)
        } else if (this.score >= 2 && roll < 0.56) {
            this.spawnSingleEnemy('acolyte', Math.random() * Math.PI * 2)
        } else if (roll < 0.76) {
            const baseAng = Math.random() * Math.PI * 2
            for (let i = 0; i < 3; i++) {
                if (this.enemies.length < 26) this.spawnSingleEnemy('swarmer', baseAng + (i - 1) * 0.14)
            }
        } else {
            this.spawnSingleEnemy('wraith', Math.random() * Math.PI * 2)
        }
    }
    private spawnSingleEnemy(kind: EnemyKind, ang: number): void {
        const x = Math.cos(ang) * 26.4
        const z = Math.sin(ang) * 26.4
        const built = this.createEnemyModel(kind)
        built.group.position.set(x, 0.12, z)
        this.scene.add(built.group)
        this.vfx.spawnRift(x, z, kind === 'charger' ? 'fire' : (kind === 'golem' ? 'ice' : 'arcane'), kind === 'golem' ? 2.6 : 1.55)
        const cfg: Record<EnemyKind, { hp: number; speed: number; radius: number; score: number; dmg: number; resist: number }> = {
            wraith: { hp: 20, speed: 3.1 + Math.random() * 0.8, radius: 0.72, score: 1, dmg: 15, resist: 0 },
            swarmer: { hp: 11, speed: 4.5 + Math.random() * 0.8, radius: 0.56, score: 1, dmg: 9, resist: 0 },
            acolyte: { hp: 24, speed: 2.55, radius: 0.74, score: 2, dmg: 14, resist: 0.1 },
            charger: { hp: 44, speed: 2.75, radius: 0.92, score: 2, dmg: 22, resist: 0.45 },
            golem: { hp: 96, speed: 1.75, radius: 1.38, score: 4, dmg: 30, resist: 0.82 }
        }
        const stat = cfg[kind]
        const en: Enemy3D = {
            id: this.nextEnemyId++,
            kind,
            mesh: built.group,
            fallbackVisual: built.fallbackVisual,
            modelCtrl: null,
            iceShell: built.iceShell,
            hpBarGroup: built.hpBarGroup,
            hpBarFill: built.hpBarFill,
            x,
            z,
            vx: 0,
            vz: 0,
            hp: stat.hp,
            maxHp: stat.hp,
            speed: stat.speed,
            radius: stat.radius,
            scoreValue: stat.score,
            contactDmg: stat.dmg,
            knockResist: stat.resist,
            phase: Math.random() * Math.PI * 2,
            aiState: 'chase',
            aiTimer: 1.4 + Math.random() * 1.1,
            dashAngle: 0,
            burnTimer: 0,
            wetTimer: 0,
            freezeTimer: 0,
            statusTick: 0.2
        }
        this.attachEnemyModel(en)
        this.enemies.push(en)
    }
    render(): void {
        if (!this.running) return
        this.composer.render()
    }
}
