import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import type { ArenaHudState, FocusSnapshot, FusionType, WorldBridge } from './types'
import { resolveVisualTheme } from './glyphs'
import { FUSION_PALETTE, VfxSystem } from './vfx'
import { sfx } from './audio'
import { ModelController, ModelLibrary, type ModelKey } from './models'
type EnemyKind = 'wraith' | 'swarmer' | 'acolyte' | 'charger' | 'golem'
const MAX_CORES = 90
const MAX_ENEMY_BOLTS = 80
const MAX_GRAVITY_WELLS = 16
interface PillarObstacle {
    x: number
    z: number
    radius: number
}
interface BeamProps {
    heat: number
    charge: number
    density: number
    vital: number
    timeScale: number
    size: number
    excludeCoreId: number
}
interface CoreResidue {
    x: number
    z: number
    heat: number
    charge: number
    density: number
    vital: number
    timeScale: number
    parentFocusId: number
    ttl: number
}
interface GravityWell3D {
    x: number
    z: number
    radius: number
    pullForce: number
    life: number
    maxLife: number
    tickTimer: number
    mesh: THREE.Mesh
    mat: THREE.ShaderMaterial
}
interface ManaCore3D {
    id: number
    parentFocusId: number
    group: THREE.Group
    plasmaSphere: THREE.Mesh
    plasmaMat: THREE.ShaderMaterial
    haloSprite: THREE.Sprite
    haloMat: THREE.SpriteMaterial
    fieldMesh: THREE.Mesh
    fieldMat: THREE.ShaderMaterial
    rockMesh: THREE.Mesh
    x: number
    z: number
    vx: number
    vz: number
    radius: number
    fieldRadius: number
    size: number
    heat: number
    charge: number
    density: number
    vital: number
    timeScale: number
    isGolem: boolean
    life: number
    maxLife: number
    contacts: number
    trailTimer: number
    dischargeTimer: number
    fieldTickTimer: number
    hitCooldowns: Map<number, number>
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
    heat: number
    charge: number
    vital: number
    timeScale: number
    charmTimer: number
    wetTimer: number
    contacts: number
    statusTick: number
    dischargeTimer: number
}
export class CombatArena implements WorldBridge {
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
    private stealthAura: THREE.Mesh
    private stealthAuraMat: THREE.ShaderMaterial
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
    private wizardHeat: number
    private wizardCharge: number
    private wizardDensity: number
    private wizardVital: number
    private wizardTimeScale: number
    private wizardStealthTimer: number
    private wizardContacts: number
    private score: number
    private aimAngle: number
    private moveAngle: number
    private shieldOrbit: number
    private spawnTimer: number
    private elapsed: number
    private shake: number
    private running: boolean
    private nextEnemyId: number
    private nextCoreId: number
    private reactionText: string
    private reactionTimer: number
    private keys: Set<string>
    private cores: ManaCore3D[]
    private coreResidues: Map<number, CoreResidue>
    private gravityWells: GravityWell3D[]
    private enemyBolts: EnemyBolt3D[]
    private enemies: Enemy3D[]
    private coreSphereGeo: THREE.SphereGeometry
    private fieldPlaneGeo: THREE.PlaneGeometry
    private iceShellGeo: THREE.SphereGeometry
    private rockGeo: THREE.DodecahedronGeometry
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
        this.renderer.shadowMap.type = THREE.PCFShadowMap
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
        this.wizardHeat = 0
        this.wizardCharge = 0
        this.wizardDensity = 0
        this.wizardVital = 0
        this.wizardTimeScale = 0
        this.wizardStealthTimer = 0
        this.wizardContacts = 0
        this.score = 0
        this.aimAngle = 0
        this.moveAngle = 0
        this.shieldOrbit = 0
        this.spawnTimer = 0.7
        this.elapsed = 0
        this.shake = 0
        this.running = false
        this.nextEnemyId = 1
        this.nextCoreId = 1
        this.reactionText = ''
        this.reactionTimer = 0
        this.arenaRadius = 27.6
        this.keys = new Set()
        this.cores = []
        this.coreResidues = new Map()
        this.gravityWells = []
        this.enemyBolts = []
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
        this.coreSphereGeo = new THREE.SphereGeometry(1, 18, 16)
        this.fieldPlaneGeo = new THREE.PlaneGeometry(1, 1)
        this.iceShellGeo = new THREE.SphereGeometry(0.95, 16, 14)
        this.rockGeo = new THREE.DodecahedronGeometry(0.85, 0)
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
        this.stealthAuraMat = this.vfx.createVortexMaterial('void', 0.55, 2.8)
        this.stealthAura = new THREE.Mesh(this.fieldPlaneGeo, this.stealthAuraMat)
        this.stealthAura.rotation.x = -Math.PI / 2
        this.stealthAura.position.y = 0.08
        this.stealthAura.scale.setScalar(2.4)
        this.stealthAura.visible = false
        this.wizard.add(this.stealthAura)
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
    private disposeCore(core: ManaCore3D, recordResidue = false): void {
        if (recordResidue) {
            this.coreResidues.set(core.id, {
                x: core.x,
                z: core.z,
                heat: core.heat,
                charge: core.charge,
                density: core.density,
                vital: core.vital,
                timeScale: core.timeScale,
                parentFocusId: core.parentFocusId,
                ttl: 1.8
            })
        }
        this.scene.remove(core.group)
        core.plasmaMat.dispose()
        core.haloMat.dispose()
        core.fieldMat.dispose()
    }
    resetBattle(): void {
        this.px = 0
        this.pz = 0
        this.hp = 100
        this.shields = 0
        this.shieldCooldown = 0
        this.dashCooldown = 0
        this.wizardHeat = 0
        this.wizardCharge = 0
        this.wizardDensity = 0
        this.wizardVital = 0
        this.wizardTimeScale = 0
        this.wizardStealthTimer = 0
        this.wizardContacts = 0
        this.score = 0
        this.spawnTimer = 0.65
        this.reactionText = ''
        this.reactionTimer = 0
        for (const c of this.cores) this.disposeCore(c, false)
        for (const gw of this.gravityWells) {
            this.scene.remove(gw.mesh)
            gw.mat.dispose()
        }
        for (const eb of this.enemyBolts) {
            this.scene.remove(eb.mesh)
            for (const m of eb.mats) m.dispose()
        }
        for (const e of this.enemies) {
            e.modelCtrl?.dispose()
            this.scene.remove(e.mesh)
        }
        this.cores = []
        this.coreResidues.clear()
        this.gravityWells = []
        this.enemyBolts = []
        this.enemies = []
        this.vfx.clearAll()
    }
    private triggerReaction(label: string): void {
        this.reactionText = label
        this.reactionTimer = 2.4
    }
    private findCoreById(id: number): ManaCore3D | null {
        for (const c of this.cores) {
            if (c.id === id) return c
        }
        return null
    }
    private findEnemyById(id: number): Enemy3D | null {
        for (const e of this.enemies) {
            if (e.id === id && e.hp > 0) return e
        }
        return null
    }
    private resolveParentFocus(parentFocusId: number): number {
        if (parentFocusId > 0 && this.findCoreById(parentFocusId)) return parentFocusId
        if (parentFocusId < 0 && this.findEnemyById(-parentFocusId)) return parentFocusId
        return 0
    }
    private getFocusCoords(focusId: number): { x: number; z: number } {
        if (focusId > 0) {
            const c = this.findCoreById(focusId)
            if (c) return { x: c.x, z: c.z }
            const res = this.coreResidues.get(focusId)
            if (res) return { x: res.x, z: res.z }
        } else if (focusId < 0) {
            const en = this.findEnemyById(-focusId)
            if (en) return { x: en.x, z: en.z }
        }
        return { x: this.px, z: this.pz }
    }
    private computeRadar(ox: number, oz: number, excludeEnemyId = -1): { nearestAngle: number; nearestDist: number; count: number } {
        let nearestAngle = this.aimAngle
        let minDist = Infinity
        let count = 0
        for (const en of this.enemies) {
            if (en.hp <= 0 || en.id === excludeEnemyId) continue
            const d = Math.hypot(en.x - ox, en.z - oz)
            if (d <= 10.5) count++
            if (d < minDist) {
                minDist = d
                nearestAngle = Math.atan2(en.z - oz, en.x - ox)
            }
        }
        return {
            nearestAngle,
            nearestDist: Number.isFinite(minDist) ? Number(minDist.toFixed(2)) : 28,
            count
        }
    }
    getWizardTimeRate(): number {
        return Math.max(0.45, Math.min(2.0, 1 + this.wizardTimeScale * 0.65))
    }
    getFocus(focusId: number): FocusSnapshot {
        if (focusId > 0) {
            const c = this.findCoreById(focusId)
            if (c) {
                const radar = this.computeRadar(c.x, c.z)
                return {
                    id: c.id,
                    kind: 'core',
                    alive: true,
                    nearestEnemyAngle: radar.nearestAngle,
                    nearestEnemyDist: radar.nearestDist,
                    nearbyEnemyCount: radar.count,
                    aimAngle: this.aimAngle,
                    moveAngle: this.moveAngle,
                    angleToWizard: Math.atan2(this.pz - c.z, this.px - c.x),
                    vitality: Number(c.life.toFixed(2)),
                    contacts: c.contacts,
                    heat: c.heat,
                    charge: c.charge,
                    density: c.density,
                    vital: c.vital,
                    timeScale: c.timeScale
                }
            }
            const res = this.coreResidues.get(focusId)
            if (res) {
                const radar = this.computeRadar(res.x, res.z)
                return {
                    id: focusId,
                    kind: 'core',
                    alive: false,
                    nearestEnemyAngle: radar.nearestAngle,
                    nearestEnemyDist: radar.nearestDist,
                    nearbyEnemyCount: radar.count,
                    aimAngle: this.aimAngle,
                    moveAngle: this.moveAngle,
                    angleToWizard: Math.atan2(this.pz - res.z, this.px - res.x),
                    vitality: 0,
                    contacts: 0,
                    heat: res.heat,
                    charge: res.charge,
                    density: res.density,
                    vital: res.vital,
                    timeScale: res.timeScale
                }
            }
            return {
                id: focusId,
                kind: 'core',
                alive: false,
                nearestEnemyAngle: this.aimAngle,
                nearestEnemyDist: 28,
                nearbyEnemyCount: 0,
                aimAngle: this.aimAngle,
                moveAngle: this.moveAngle,
                angleToWizard: this.aimAngle + Math.PI,
                vitality: 0,
                contacts: 0,
                heat: 0,
                charge: 0,
                density: 0,
                vital: 0,
                timeScale: 0
            }
        }
        if (focusId < 0) {
            const en = this.findEnemyById(-focusId)
            if (en) {
                const radar = this.computeRadar(en.x, en.z, en.id)
                return {
                    id: focusId,
                    kind: 'enemy',
                    alive: true,
                    nearestEnemyAngle: Math.atan2(en.z - this.pz, en.x - this.px),
                    nearestEnemyDist: Number(Math.hypot(en.x - this.px, en.z - this.pz).toFixed(2)),
                    nearbyEnemyCount: radar.count,
                    aimAngle: this.aimAngle,
                    moveAngle: this.moveAngle,
                    angleToWizard: Math.atan2(this.pz - en.z, this.px - en.x),
                    vitality: Number(en.hp.toFixed(1)),
                    contacts: en.contacts,
                    heat: en.heat,
                    charge: en.charge,
                    density: 1,
                    vital: en.vital,
                    timeScale: en.timeScale
                }
            }
            return {
                id: focusId,
                kind: 'enemy',
                alive: false,
                nearestEnemyAngle: this.aimAngle,
                nearestEnemyDist: 28,
                nearbyEnemyCount: 0,
                aimAngle: this.aimAngle,
                moveAngle: this.moveAngle,
                angleToWizard: this.aimAngle + Math.PI,
                vitality: 0,
                contacts: 0,
                heat: 0,
                charge: 0,
                density: 0,
                vital: 0,
                timeScale: 0
            }
        }
        const radar = this.computeRadar(this.px, this.pz)
        return {
            id: 0,
            kind: 'wizard',
            alive: true,
            nearestEnemyAngle: radar.nearestAngle,
            nearestEnemyDist: radar.nearestDist,
            nearbyEnemyCount: radar.count,
            aimAngle: this.aimAngle,
            moveAngle: this.moveAngle,
            angleToWizard: this.aimAngle,
            vitality: Math.ceil(this.hp),
            contacts: this.wizardContacts,
            heat: this.wizardHeat,
            charge: this.wizardCharge,
            density: this.wizardDensity,
            vital: this.wizardVital,
            timeScale: this.wizardTimeScale
        }
    }
    consumeContacts(focusId: number): number {
        if (focusId > 0) {
            const c = this.findCoreById(focusId)
            if (!c) return 0
            const v = c.contacts
            c.contacts = 0
            return v
        }
        if (focusId < 0) {
            const en = this.findEnemyById(-focusId)
            if (!en) return 0
            const v = en.contacts
            en.contacts = 0
            return v
        }
        const v = this.wizardContacts
        this.wizardContacts = 0
        return v
    }
    private hasElementalField(core: ManaCore3D): boolean {
        if (core.isGolem) return false
        const isLiquid = core.density >= 0.5 && core.density < 1.35 && core.heat > -20
        if (isLiquid) return true
        const speed = Math.hypot(core.vx, core.vz)
        if (speed > 2.2) return false
        return Math.abs(core.heat) >= 28 || Math.abs(core.charge) >= 28 || Math.abs(core.vital) >= 28 || core.timeScale <= -0.3
    }
    private syncCoreVisual(core: ManaCore3D): void {
        const speed = Math.hypot(core.vx, core.vz)
        const theme = resolveVisualTheme(core.heat, core.charge, core.density, speed, core.vital, core.timeScale)
        const pal = FUSION_PALETTE[theme]
        core.plasmaMat.uniforms.uCore.value.setHex(pal.core)
        core.plasmaMat.uniforms.uGlow.value.setHex(pal.glow)
        core.haloMat.color.copy(this.vfx.hdrColor(pal.glow, core.isGolem ? 1.85 : 1.4))
        core.fieldMat.uniforms.uCore.value.setHex(pal.core)
        core.fieldMat.uniforms.uGlow.value.setHex(pal.glow)
        const denseBoost = Math.max(0, core.density) * 0.24
        const r = Math.min(1.65, 0.42 + (core.size - 1) * 0.22 + denseBoost + (core.isGolem ? 0.22 : 0))
        core.radius = r
        core.plasmaSphere.scale.setScalar(r * (core.density < -0.25 ? 0.65 : 0.85))
        core.haloSprite.scale.setScalar(r * (core.isGolem ? 3.8 : 3.1))
        const showField = this.hasElementalField(core)
        const isSolid = core.isGolem || core.density >= 1.35 || (core.density >= 0.5 && core.heat <= -20)
        core.fieldMesh.visible = showField
        if (showField) {
            const targetR = core.timeScale <= -0.3 ? Math.max(core.fieldRadius, 3.6) : Math.max(core.fieldRadius, r * 2.5)
            core.fieldRadius = targetR
            core.fieldMesh.scale.setScalar(core.fieldRadius * 2)
        } else {
            core.fieldRadius = r
        }
        core.rockMesh.visible = isSolid
        core.rockMesh.scale.setScalar(r * (core.isGolem ? 1.38 : 1.15))
    }
    spawnCore(fromFocusId: number, size: number): number {
        while (this.cores.length >= MAX_CORES) {
            const oldest = this.cores.shift()!
            this.disposeCore(oldest, false)
        }
        const origin = this.getFocusCoords(fromFocusId)
        const offsetDist = fromFocusId === 0 ? 1.05 : 0.45
        const sx = origin.x + Math.cos(this.aimAngle) * offsetDist
        const sz = origin.z + Math.sin(this.aimAngle) * offsetDist
        const group = new THREE.Group()
        group.position.set(sx, 1.08, sz)
        const plasmaMat = this.vfx.createPlasmaMaterial('arcane', 1.6)
        const plasmaSphere = new THREE.Mesh(this.coreSphereGeo, plasmaMat)
        group.add(plasmaSphere)
        const haloMat = new THREE.SpriteMaterial({
            map: this.vfx.glowTex,
            color: this.vfx.hdrColor(FUSION_PALETTE.arcane.glow, 1.35),
            transparent: true,
            opacity: 0.72,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false
        })
        const haloSprite = new THREE.Sprite(haloMat)
        group.add(haloSprite)
        const fieldMat = this.vfx.createVortexMaterial('water', 0.64, 2.0)
        const fieldMesh = new THREE.Mesh(this.fieldPlaneGeo, fieldMat)
        fieldMesh.rotation.x = -Math.PI / 2
        fieldMesh.position.y = -0.99
        fieldMesh.visible = false
        group.add(fieldMesh)
        const rockMesh = new THREE.Mesh(this.rockGeo, this.rockMat)
        rockMesh.castShadow = true
        rockMesh.visible = false
        group.add(rockMesh)
        this.scene.add(group)
        const id = this.nextCoreId++
        const core: ManaCore3D = {
            id,
            parentFocusId: fromFocusId,
            group,
            plasmaSphere,
            plasmaMat,
            haloSprite,
            haloMat,
            fieldMesh,
            fieldMat,
            rockMesh,
            x: sx,
            z: sz,
            vx: 0,
            vz: 0,
            radius: 0.45,
            fieldRadius: 0.45,
            size,
            heat: 0,
            charge: 0,
            density: 0,
            vital: 0,
            timeScale: 0,
            isGolem: false,
            life: 5.0 + size * 1.2,
            maxLife: 5.0 + size * 1.2,
            contacts: 0,
            trailTimer: 0,
            dischargeTimer: 0.12,
            fieldTickTimer: 0.3,
            hitCooldowns: new Map()
        }
        this.syncCoreVisual(core)
        this.cores.push(core)
        if (fromFocusId === 0) this.wizardModel?.triggerOneshot('cast', 1.35)
        sfx.play('bolt', 0.65, 1.12 - size * 0.08)
        this.vfx.emitElementalBurst(sx, 1.05, sz, 'arcane', 5, 0.55)
        return id
    }
    selectFocus(fromFocusId: number, selector: number): number {
        const sel = Math.round(selector)
        if (sel === 0) return 0
        if (sel > 0) {
            const exact = this.findCoreById(sel)
            if (exact) return exact.id
            if (this.coreResidues.has(sel)) return sel
            return this.cores.length > 0 ? this.cores[this.cores.length - 1].id : 0
        }
        const origin = this.getFocusCoords(fromFocusId)
        if (sel === -1) {
            let best: Enemy3D | null = null
            let bestD = Infinity
            for (const en of this.enemies) {
                if (en.hp <= 0) continue
                const d = Math.hypot(en.x - origin.x, en.z - origin.z)
                if (d < bestD) {
                    bestD = d
                    best = en
                }
            }
            return best ? -best.id : 0
        }
        let bestCore: ManaCore3D | null = null
        let bestD = Infinity
        for (const c of this.cores) {
            if (c.id === fromFocusId) continue
            const d = Math.hypot(c.x - origin.x, c.z - origin.z)
            if (d < bestD) {
                bestD = d
                bestCore = c
            }
        }
        if (bestCore) return bestCore.id
        return this.cores.length > 0 ? this.cores[this.cores.length - 1].id : 0
    }
    private getConductivity(heat: number, density: number, wet: boolean): number {
        if (heat <= -25 && (density >= 0.55 || wet)) return 0.15
        let cond = 1.0
        if (wet || (density >= 0.5 && density < 1.35 && heat > -20)) cond += 1.05
        if (heat >= 45) cond += 0.85
        return cond
    }
    private advectLightCores(cx: number, cz: number, radius: number, dirX: number, dirZ: number, radialPush: number, excludeId = -1): void {
        let movedAny = false
        for (const c of this.cores) {
            if (c.id === excludeId || c.density >= 0.75 || c.isGolem) continue
            const dx = c.x - cx
            const dz = c.z - cz
            const d = Math.hypot(dx, dz)
            if (d > radius) continue
            const falloff = 1 - d / Math.max(0.1, radius)
            const inv = d > 0.01 ? 1 / d : 0
            c.vx += (dirX + dx * inv * radialPush) * falloff
            c.vz += (dirZ + dz * inv * radialPush) * falloff
            if (Math.abs(c.heat) >= 30 || Math.abs(c.charge) >= 30) movedAny = true
        }
        if (movedAny) this.triggerReaction('动量平流')
    }
    private triggerThermalShock(x: number, z: number, deltaT: number, powerMult = 1): void {
        const radius = Math.min(6.4, 2.8 + deltaT * 0.025)
        const dmg = (16 + deltaT * 0.22) * powerMult
        this.vfx.spawnNova(x, z, radius, 'shatter')
        sfx.play('nova', 1.05, 1.08)
        this.shake = Math.max(this.shake, 0.34)
        this.triggerReaction('温差爆发')
        this.advectLightCores(x, z, radius * 1.35, 0, 0, 12)
        for (const en of [...this.enemies]) {
            if (en.hp <= 0) continue
            const d = Math.hypot(en.x - x, en.z - z)
            if (d <= radius + en.radius * 0.5) {
                const pushAng = Math.atan2(en.z - z, en.x - x)
                this.damageEnemy(en, dmg, 'shatter', pushAng, 7.5)
            }
        }
    }
    private triggerVitalAnnihilation(x: number, z: number, scale = 1): void {
        const radius = 5.4 * scale
        this.vfx.spawnNova(x, z, radius, 'arcane')
        this.vfx.spawnNova(x, z, radius * 0.7, 'life')
        sfx.play('nova', 1.2, 0.85)
        this.shake = Math.max(this.shake, 0.45)
        this.triggerReaction('生灭湮灭')
        this.advectLightCores(x, z, radius * 1.4, 0, 0, 16)
        for (const en of [...this.enemies]) {
            if (en.hp <= 0) continue
            const d = Math.hypot(en.x - x, en.z - z)
            if (d <= radius + en.radius * 0.5) {
                this.damageEnemy(en, 44 * scale, 'arcane', Math.atan2(en.z - z, en.x - x), 9.5)
            }
        }
    }
    private triggerPhaseBoil(core: ManaCore3D): void {
        core.density = 0.18
        const radius = 3.8 + core.size * 0.65
        this.vfx.spawnNova(core.x, core.z, radius, 'steam')
        sfx.play('nova', 0.98, 1.2)
        this.shake = Math.max(this.shake, 0.3)
        this.triggerReaction('相变汽爆')
        this.advectLightCores(core.x, core.z, radius * 1.4, 0, 0, 14, core.id)
        for (const en of [...this.enemies]) {
            if (en.hp <= 0) continue
            const d = Math.hypot(en.x - core.x, en.z - core.z)
            if (d <= radius + en.radius * 0.5) {
                en.wetTimer = Math.max(en.wetTimer, 4.5)
                en.heat = Math.min(100, en.heat + 28)
                const pushAng = Math.atan2(en.z - core.z, en.x - core.x)
                this.damageEnemy(en, 20 + core.size * 6, 'steam', pushAng, 8.2)
            }
        }
        this.syncCoreVisual(core)
    }
    private triggerCryoShatter(en: Enemy3D, impactForce: number, angle: number): void {
        const bonusDmg = 24 + impactForce * 2.2
        en.heat = -8
        this.vfx.emitElementalBurst(en.x, 1.0, en.z, 'shatter', 16, 1.15)
        this.vfx.spawnFlash(en.x, 1.2, en.z, FUSION_PALETTE.shatter.light, 4.4, 11, 0.28)
        sfx.play('kill', 0.95, 1.24)
        this.shake = Math.max(this.shake, 0.28)
        this.triggerReaction('低温脆裂')
        this.damageEnemy(en, bonusDmg, 'shatter', angle, 6.5)
    }
    private tryElectricDischarge(sx: number, sz: number, sourceCharge: number, sourceCond: number, excludeEnemyId = -1, excludeCoreId = -1): number {
        if (Math.abs(sourceCharge) < 30) return sourceCharge
        let curX = sx
        let curZ = sz
        let curCharge = sourceCharge
        let curCond = sourceCond
        const visitedEnemies = new Set<number>()
        const visitedCores = new Set<number>()
        if (excludeEnemyId > 0) visitedEnemies.add(excludeEnemyId)
        if (excludeCoreId > 0) visitedCores.add(excludeCoreId)
        const baseRange = 5.4
        let hops = 0
        for (let step = 0; step < 4; step++) {
            if (Math.abs(curCharge) < 26) break
            let bestEnemy: Enemy3D | null = null
            let bestCore: ManaCore3D | null = null
            let bestScore = -1
            for (const en of this.enemies) {
                if (en.hp <= 0 || visitedEnemies.has(en.id)) continue
                const diff = Math.abs(curCharge - en.charge)
                if (diff < 26) continue
                const targetCond = this.getConductivity(en.heat, 1.0, en.wetTimer > 0)
                const effRange = baseRange * Math.max(curCond, targetCond)
                const d = Math.hypot(en.x - curX, en.z - curZ)
                if (d <= effRange) {
                    const sc = diff - d * 2.2
                    if (sc > bestScore) {
                        bestScore = sc
                        bestEnemy = en
                        bestCore = null
                    }
                }
            }
            for (const other of this.cores) {
                if (visitedCores.has(other.id)) continue
                const diff = Math.abs(curCharge - other.charge)
                if (diff < 34) continue
                const targetCond = this.getConductivity(other.heat, other.density, false)
                const effRange = baseRange * Math.max(curCond, targetCond)
                const d = Math.hypot(other.x - curX, other.z - curZ)
                if (d <= effRange) {
                    const sc = diff - d * 2.8
                    if (sc > bestScore) {
                        bestScore = sc
                        bestEnemy = null
                        bestCore = other
                    }
                }
            }
            if (bestEnemy) {
                hops++
                visitedEnemies.add(bestEnemy.id)
                const diff = Math.abs(curCharge - bestEnemy.charge)
                const transfer = (curCharge - bestEnemy.charge) * 0.42
                const targetCond = this.getConductivity(bestEnemy.heat, 1.0, bestEnemy.wetTimer > 0)
                const condBoost = Math.max(curCond, targetCond)
                const theme: FusionType = condBoost > 1.45 ? 'electro' : 'lightning'
                this.vfx.spawnLightning(curX, 1.05, curZ, bestEnemy.x, 1.05, bestEnemy.z, theme, condBoost > 1.45 ? 0.16 : 0.12)
                if (step === 0) sfx.play('chain', 0.72, 1.08)
                bestEnemy.charge = Math.max(-120, Math.min(120, bestEnemy.charge + transfer))
                bestEnemy.contacts += 1
                this.damageEnemy(bestEnemy, diff * 0.3 * Math.min(2.1, condBoost) * Math.pow(0.84, step), theme, Math.atan2(bestEnemy.z - curZ, bestEnemy.x - curX), 2.4)
                curX = bestEnemy.x
                curZ = bestEnemy.z
                curCharge *= 0.78
                curCond = targetCond
                if (condBoost > 1.45) this.triggerReaction(hops >= 2 ? '连锁导通' : '自由度导通')
                continue
            }
            if (bestCore) {
                hops++
                visitedCores.add(bestCore.id)
                const transfer = (curCharge - bestCore.charge) * 0.5
                this.vfx.spawnLightning(curX, 1.05, curZ, bestCore.x, 1.05, bestCore.z, 'electro', 0.13)
                if (step === 0) sfx.play('chain', 0.58, 1.2)
                bestCore.charge = Math.max(-120, Math.min(120, bestCore.charge + transfer))
                this.syncCoreVisual(bestCore)
                curX = bestCore.x
                curZ = bestCore.z
                curCharge *= 0.8
                curCond = this.getConductivity(bestCore.heat, bestCore.density, false)
                this.triggerReaction('连锁导通')
                continue
            }
            break
        }
        return sourceCharge * Math.pow(0.68, hops)
    }
    private castBeamRay(sx: number, sz: number, dir: number, props: BeamProps, playAudio: boolean, reactionLabel: string): { ex: number; ez: number } {
        const dx = Math.cos(dir)
        const dz = Math.sin(dir)
        const maxRange = 28.5
        let hitDist = maxRange
        const ghost = props.density < -0.25
        if (!ghost) {
            for (const ob of this.pillars) {
                const fx = ob.x - sx
                const fz = ob.z - sz
                const proj = fx * dx + fz * dz
                if (proj <= 0 || proj > hitDist) continue
                const perpSq = fx * fx + fz * fz - proj * proj
                const r = ob.radius + 0.25
                if (perpSq < r * r) {
                    const dHit = proj - Math.sqrt(Math.max(0, r * r - perpSq))
                    if (dHit > 0.2 && dHit < hitDist) hitDist = dHit
                }
            }
        }
        const ex = sx + dx * hitDist
        const ez = sz + dz * hitDist
        const clampedLen = Math.hypot(ex, ez) > 29.6 ? Math.max(1, hitDist - (Math.hypot(ex, ez) - 29.6)) : hitDist
        const fxEnd = sx + dx * clampedLen
        const fzEnd = sz + dz * clampedLen
        const theme = resolveVisualTheme(props.heat, props.charge, props.density, 30, props.vital, props.timeScale)
        const widthScale = Math.min(2.1, 0.92 + props.size * 0.25 + Math.abs(props.vital) * 0.004)
        this.vfx.spawnBeam(sx, sz, fxEnd, fzEnd, theme, widthScale)
        if (playAudio) {
            sfx.play('beam', 0.95, props.vital <= -30 ? 0.86 : 1.05)
            this.shake = Math.max(this.shake, 0.24)
            this.triggerReaction(reactionLabel)
        }
        const beamRadius = 0.85 * widthScale
        const baseDmg = 24 + Math.abs(props.heat) * 0.28 + Math.abs(props.charge) * 0.24 + Math.max(0, -props.vital) * 0.42 + props.size * 6
        const cond = this.getConductivity(props.heat, props.density, false)
        for (const en of [...this.enemies]) {
            if (en.hp <= 0) continue
            const vx = en.x - sx
            const vz = en.z - sz
            const proj = vx * dx + vz * dz
            if (proj < -0.5 || proj > clampedLen + en.radius) continue
            const clampedProj = Math.max(0, Math.min(clampedLen, proj))
            const px = sx + dx * clampedProj
            const pz = sz + dz * clampedProj
            if (Math.hypot(en.x - px, en.z - pz) <= en.radius + beamRadius) {
                const thermalDiff = Math.abs(props.heat - en.heat)
                if (Math.abs(props.heat) >= 35 && Math.abs(en.heat) >= 25 && props.heat * en.heat < 0 && thermalDiff >= 65) {
                    this.triggerThermalShock(en.x, en.z, thermalDiff, 0.8)
                }
                en.heat = Math.max(-100, Math.min(100, en.heat + props.heat * 0.65))
                en.charge = Math.max(-120, Math.min(120, en.charge + props.charge * 0.65))
                en.timeScale = Math.max(-0.8, Math.min(0.8, en.timeScale + props.timeScale * 0.7))
                en.contacts += 1
                if (props.vital >= 30) {
                    en.vital = Math.min(100, en.vital + props.vital * 0.4)
                    if (en.vital >= 45) en.charmTimer = Math.max(en.charmTimer, 5.5)
                    this.damageEnemy(en, baseDmg * 0.65, theme, dir, 4.0)
                } else {
                    this.damageEnemy(en, baseDmg, theme, dir, 5.2)
                }
                if (Math.abs(props.charge) >= 30) {
                    this.tryElectricDischarge(en.x, en.z, props.charge, cond, en.id, props.excludeCoreId)
                }
            }
        }
        if (props.vital >= 30) {
            for (const ally of this.cores) {
                if (!ally.isGolem) continue
                const vx = ally.x - sx
                const vz = ally.z - sz
                const proj = Math.max(0, Math.min(clampedLen, vx * dx + vz * dz))
                if (Math.hypot(ally.x - (sx + dx * proj), ally.z - (sz + dz * proj)) <= ally.radius + beamRadius) {
                    ally.life = Math.min(ally.maxLife + 4, ally.life + 4)
                }
            }
        }
        return { ex: fxEnd, ez: fzEnd }
    }
    private fireCollapsedBeam(core: ManaCore3D, dir: number): void {
        const idx = this.cores.indexOf(core)
        if (idx !== -1) this.cores.splice(idx, 1)
        const label = core.vital <= -30 ? '秘法死光' : (core.vital >= 30 ? '生命光束' : '射线坍缩')
        const end = this.castBeamRay(core.x, core.z, dir, {
            heat: core.heat,
            charge: core.charge,
            density: core.density,
            vital: core.vital,
            timeScale: core.timeScale,
            size: core.size,
            excludeCoreId: core.id
        }, true, label)
        core.x = end.ex
        core.z = end.ez
        this.disposeCore(core, true)
    }
    private spawnGravityWell(x: number, z: number, scale = 1): void {
        while (this.gravityWells.length >= MAX_GRAVITY_WELLS) {
            const oldest = this.gravityWells.shift()!
            this.scene.remove(oldest.mesh)
            oldest.mat.dispose()
        }
        const radius = Math.min(8.5, 5.8 + scale * 1.1)
        const mat = this.vfx.createVortexMaterial('void', 0.88, -4.8)
        const mesh = new THREE.Mesh(this.fieldPlaneGeo, mat)
        mesh.rotation.x = -Math.PI / 2
        mesh.position.set(x, 0.08, z)
        mesh.scale.setScalar(radius * 2)
        this.scene.add(mesh)
        this.gravityWells.push({
            x,
            z,
            radius,
            pullForce: 19 + scale * 4,
            life: 3.4,
            maxLife: 3.4,
            tickTimer: 0.25,
            mesh,
            mat
        })
        this.vfx.spawnRift(x, z, 'void', 3.2)
        sfx.play('nova', 0.9, 0.66)
        this.shake = Math.max(this.shake, 0.26)
        this.triggerReaction('引力黑洞')
    }
    applyForce(focusId: number, angle: number, strength: number, hasExplicitAngle: boolean): void {
        const dir = hasExplicitAngle ? angle : (focusId === 0 ? this.moveAngle : this.aimAngle)
        if (focusId > 0) {
            const c = this.findCoreById(focusId)
            if (!c) return
            const mass = Math.max(0.7, 1 + Math.max(0, c.density) * 0.42)
            const dv = strength / mass
            c.vx += Math.cos(dir) * dv
            c.vz += Math.sin(dir) * dv
            const speed = Math.hypot(c.vx, c.vz)
            if (!c.isGolem && c.density <= 0.25 && speed >= 21.5) {
                this.fireCollapsedBeam(c, Math.atan2(c.vz, c.vx))
                return
            }
            this.syncCoreVisual(c)
            const theme = resolveVisualTheme(c.heat, c.charge, c.density, speed, c.vital, c.timeScale)
            sfx.play('bolt', 0.85, 1.0)
            this.vfx.emitElementalBurst(c.x, 1.05, c.z, theme, 6, 0.7)
            if (c.density < 0.55) {
                this.advectLightCores(c.x, c.z, 4.4, Math.cos(dir) * 8, Math.sin(dir) * 8, 2, c.id)
            }
            return
        }
        if (focusId < 0) {
            const en = this.findEnemyById(-focusId)
            if (!en) return
            const push = strength * 0.9 * (1 - en.knockResist * 0.6)
            en.vx += Math.cos(dir) * push
            en.vz += Math.sin(dir) * push
            en.contacts += 1
            sfx.play('dash', 0.75, 1.15)
            this.vfx.emitElementalBurst(en.x, 1.0, en.z, 'wind', 8, 0.85)
            this.advectLightCores(en.x, en.z, 4.2, Math.cos(dir) * 8, Math.sin(dir) * 8, 2)
            if (en.heat <= -30 && push >= 8) {
                this.triggerCryoShatter(en, push, dir)
            }
            return
        }
        if (this.dashCooldown > 0) return
        this.dashCooldown = 0.55
        const sx = this.px
        const sz = this.pz
        const theme = resolveVisualTheme(this.wizardHeat, this.wizardCharge, this.wizardDensity, 18, this.wizardVital, this.wizardTimeScale)
        this.vfx.spawnRift(sx, sz, theme, 2.2)
        const dist = Math.min(8.6, 3.8 + strength * 0.18)
        const next = this.resolvePosition(sx + Math.cos(dir) * dist, sz + Math.sin(dir) * dist, 0.65)
        this.vfx.spawnLightning(sx, 1.0, sz, next.x, 1.0, next.z, theme, 0.12)
        this.px = next.x
        this.pz = next.z
        this.advectLightCores(sx, sz, 5.2, Math.cos(dir) * 10, Math.sin(dir) * 10, 3)
        for (const en of [...this.enemies]) {
            if (en.hp <= 0) continue
            if (Math.hypot(en.x - sx, en.z - sz) <= 3.0) {
                this.damageEnemy(en, 14, theme, Math.atan2(en.z - sz, en.x - sx), 5.5)
            }
        }
        sfx.play('dash', 0.92, 1.06)
        this.vfx.spawnRift(this.px, this.pz, theme, 2.3)
        this.shake = Math.max(this.shake, 0.2)
    }
    applyHeat(focusId: number, delta: number): void {
        if (focusId > 0) {
            const c = this.findCoreById(focusId)
            if (!c) return
            const wasLiquid = c.density >= 0.5 && c.density < 1.35
            c.heat = Math.max(-100, Math.min(100, c.heat + delta))
            this.syncCoreVisual(c)
            this.vfx.emitElementalBurst(c.x, 1.05, c.z, delta >= 0 ? 'fire' : 'ice', 6, 0.6)
            if (wasLiquid && delta > 0 && c.heat >= 60) {
                this.triggerPhaseBoil(c)
            }
            return
        }
        if (focusId < 0) {
            const en = this.findEnemyById(-focusId)
            if (!en) return
            const prevHeat = en.heat
            en.heat = Math.max(-100, Math.min(100, en.heat + delta))
            this.vfx.emitElementalBurst(en.x, 1.0, en.z, delta >= 0 ? 'fire' : 'ice', 7, 0.7)
            if ((prevHeat <= -30 && delta >= 40) || (prevHeat >= 35 && delta <= -40)) {
                this.triggerThermalShock(en.x, en.z, Math.abs(prevHeat - en.heat), 0.9)
            }
            return
        }
        this.wizardHeat = Math.max(-100, Math.min(100, this.wizardHeat + delta))
        const theme: FusionType = delta >= 0 ? 'fire' : 'ice'
        this.vfx.emitElementalBurst(this.px, 1.1, this.pz, theme, 8, 0.85)
        for (const en of [...this.enemies]) {
            if (en.hp <= 0) continue
            if (Math.hypot(en.x - this.px, en.z - this.pz) <= 3.6) {
                en.heat = Math.max(-100, Math.min(100, en.heat + delta * 0.7))
                this.damageEnemy(en, 8, theme, Math.atan2(en.z - this.pz, en.x - this.px), 2.5)
            }
        }
    }
    applyCharge(focusId: number, delta: number): void {
        if (focusId > 0) {
            const c = this.findCoreById(focusId)
            if (!c) return
            c.charge = Math.max(-120, Math.min(120, c.charge + delta))
            this.syncCoreVisual(c)
            this.vfx.emitElementalBurst(c.x, 1.05, c.z, 'lightning', 5, 0.55)
            const cond = this.getConductivity(c.heat, c.density, false)
            c.charge = this.tryElectricDischarge(c.x, c.z, c.charge, cond, -1, c.id)
            return
        }
        if (focusId < 0) {
            const en = this.findEnemyById(-focusId)
            if (!en) return
            this.vfx.spawnLightning(en.x, 12.5, en.z, en.x, 1.0, en.z, 'lightning', 0.18)
            sfx.play('chain', 0.9, 0.88)
            en.charge = Math.max(-120, Math.min(120, en.charge + delta))
            this.damageEnemy(en, Math.abs(delta) * 0.42, 'lightning', Math.atan2(en.z - this.pz, en.x - this.px), 3.2)
            if (en.hp > 0) {
                const cond = this.getConductivity(en.heat, 1.0, en.wetTimer > 0)
                en.charge = this.tryElectricDischarge(en.x, en.z, en.charge, cond, en.id, -1)
            }
            return
        }
        this.wizardCharge = Math.max(-120, Math.min(120, this.wizardCharge + delta))
        this.wizardCharge = this.tryElectricDischarge(this.px, this.pz, this.wizardCharge, 1.25)
    }
    applyDensity(focusId: number, delta: number): void {
        if (focusId > 0) {
            const c = this.findCoreById(focusId)
            if (!c) return
            c.density = Math.max(-1.5, Math.min(3, c.density + delta))
            if (c.density >= 1.25 && c.vital >= 30 && !c.isGolem) {
                c.isGolem = true
                c.life = Math.max(c.life, 12)
                c.maxLife = Math.max(c.maxLife, 12)
                this.triggerReaction('元素活化')
            }
            this.syncCoreVisual(c)
            const theme: FusionType = c.density < -0.25 ? 'void' : (c.density >= 1.35 ? 'earth' : 'water')
            this.vfx.emitElementalBurst(c.x, 0.9, c.z, theme, 6, 0.65)
            if (c.density >= 0.5 && c.density < 1.35 && c.heat >= 60) {
                this.triggerPhaseBoil(c)
            }
            return
        }
        if (focusId < 0) {
            const en = this.findEnemyById(-focusId)
            if (!en) return
            if (delta > 0) {
                en.wetTimer = Math.max(en.wetTimer, 4.5)
                en.vx *= 0.4
                en.vz *= 0.4
                this.vfx.emitElementalBurst(en.x, 0.95, en.z, 'water', 7, 0.7)
            } else {
                en.knockResist = Math.max(0, en.knockResist - 0.35)
                this.vfx.emitElementalBurst(en.x, 0.95, en.z, 'void', 7, 0.7)
            }
            return
        }
        this.wizardDensity = Math.max(-1.5, Math.min(3, this.wizardDensity + delta))
        if (delta < 0 && this.wizardDensity <= -0.35) {
            this.wizardStealthTimer = Math.max(this.wizardStealthTimer, 4.8)
            this.triggerReaction('相位隐身')
            this.vfx.spawnRift(this.px, this.pz, 'void', 2.0)
            sfx.play('dash', 0.65, 1.3)
            return
        }
        if (delta > 0 && this.shieldCooldown <= 0 && this.shields < 3) {
            this.shields = Math.min(3, this.shields + 1)
            this.shieldCooldown = 0.7
            this.shieldFusion = resolveVisualTheme(this.wizardHeat, this.wizardCharge, this.wizardDensity, 0, this.wizardVital, this.wizardTimeScale)
            const pal = FUSION_PALETTE[this.shieldFusion]
            this.shieldDomeMat.uniforms.uCore.value.setHex(pal.core)
            this.shieldDomeMat.uniforms.uGlow.value.setHex(pal.glow)
            for (const sp of this.shieldSprites) {
                sp.material.color.copy(this.vfx.hdrColor(pal.glow, 1.5))
            }
            sfx.play('shield', 0.95, 1.0)
            this.vfx.spawnRift(this.px, this.pz, this.shieldFusion, 2.4)
        }
    }
    applyVital(focusId: number, delta: number): void {
        if (focusId > 0) {
            const c = this.findCoreById(focusId)
            if (!c) return
            const prev = c.vital
            c.vital = Math.max(-100, Math.min(100, c.vital + delta))
            if ((prev <= -30 && delta >= 35) || (prev >= 30 && delta <= -35)) {
                const idx = this.cores.indexOf(c)
                if (idx !== -1) this.cores.splice(idx, 1)
                this.triggerVitalAnnihilation(c.x, c.z, 1 + (c.size - 1) * 0.25)
                this.disposeCore(c, true)
                return
            }
            if (c.vital >= 30 && c.density >= 1.2 && !c.isGolem) {
                c.isGolem = true
                c.life = Math.max(c.life, 12)
                c.maxLife = Math.max(c.maxLife, 12)
                this.triggerReaction('傀儡活化')
                this.vfx.spawnRift(c.x, c.z, 'life', 2.4)
                sfx.play('shield', 0.85, 1.12)
            } else {
                this.vfx.emitElementalBurst(c.x, 1.05, c.z, delta >= 0 ? 'life' : 'arcane', 6, 0.65)
            }
            this.syncCoreVisual(c)
            return
        }
        if (focusId < 0) {
            const en = this.findEnemyById(-focusId)
            if (!en) return
            en.vital = Math.max(-100, Math.min(100, en.vital + delta))
            if (delta > 0) {
                en.charmTimer = Math.max(en.charmTimer, 5.5)
                this.triggerReaction('心智魅惑')
                this.vfx.emitElementalBurst(en.x, 1.1, en.z, 'life', 8, 0.8)
            } else {
                en.heat = 0
                en.charge = 0
                en.timeScale = 0
                this.damageEnemy(en, Math.abs(delta) * 0.55, 'arcane', Math.atan2(en.z - this.pz, en.x - this.px), 4.0)
                this.vfx.emitElementalBurst(en.x, 1.1, en.z, 'arcane', 9, 0.85)
            }
            return
        }
        this.wizardVital = Math.max(-100, Math.min(100, this.wizardVital + delta))
        if (delta > 0) {
            this.hp = Math.min(100, this.hp + Math.min(28, delta * 0.42))
            this.wizardHeat = 0
            this.wizardCharge = 0
            this.triggerReaction('生命愈合')
            this.vfx.spawnRift(this.px, this.pz, 'life', 2.2)
            sfx.play('shield', 0.72, 1.32)
        } else {
            this.wizardHeat = 0
            this.wizardCharge = 0
            this.wizardTimeScale = 0
            this.vfx.spawnNova(this.px, this.pz, 3.8, 'arcane')
            for (const en of [...this.enemies]) {
                if (en.hp <= 0) continue
                if (Math.hypot(en.x - this.px, en.z - this.pz) <= 4.0) {
                    this.damageEnemy(en, 24, 'arcane', Math.atan2(en.z - this.pz, en.x - this.px), 7.5)
                }
            }
        }
    }
    applyTime(focusId: number, delta: number): void {
        if (focusId > 0) {
            const c = this.findCoreById(focusId)
            if (!c) return
            c.timeScale = Math.max(-1.0, Math.min(1.4, c.timeScale + delta))
            if (delta > 0) {
                c.vx *= 1.35
                c.vz *= 1.35
            } else {
                c.life += 3.5
                c.maxLife = Math.max(c.maxLife, c.life)
                this.triggerReaction('时间扭曲')
            }
            this.syncCoreVisual(c)
            this.vfx.emitElementalBurst(c.x, 1.0, c.z, 'time', 7, 0.75)
            return
        }
        if (focusId < 0) {
            const en = this.findEnemyById(-focusId)
            if (!en) return
            en.timeScale = Math.max(-0.8, Math.min(1.0, en.timeScale + delta))
            this.triggerReaction(delta < 0 ? '时间迟缓' : '时间加速')
            this.vfx.emitElementalBurst(en.x, 1.0, en.z, 'time', 8, 0.8)
            return
        }
        this.wizardTimeScale = Math.max(-0.6, Math.min(1.5, this.wizardTimeScale + delta))
        this.triggerReaction(delta > 0 ? '极速时流' : '时间凝滞')
        this.vfx.spawnRift(this.px, this.pz, 'time', 2.3)
        sfx.play('dash', 0.78, delta > 0 ? 1.35 : 0.72)
    }
    releaseFocus(focusId: number, power: number): number {
        if (power < 0) {
            const scale = Math.min(2.2, Math.max(0.8, Math.abs(power)))
            if (focusId > 0) {
                const idx = this.cores.findIndex((c) => c.id === focusId)
                if (idx !== -1) {
                    const c = this.cores[idx]
                    const nextFocus = this.resolveParentFocus(c.parentFocusId)
                    this.spawnGravityWell(c.x, c.z, scale)
                    this.disposeCore(c, true)
                    this.cores.splice(idx, 1)
                    return nextFocus
                }
                const res = this.coreResidues.get(focusId)
                if (res) {
                    this.spawnGravityWell(res.x, res.z, scale)
                    this.coreResidues.delete(focusId)
                    return this.resolveParentFocus(res.parentFocusId)
                }
            }
            const pos = this.getFocusCoords(focusId)
            const wx = focusId === 0 ? pos.x + Math.cos(this.aimAngle) * 4.2 : pos.x
            const wz = focusId === 0 ? pos.z + Math.sin(this.aimAngle) * 4.2 : pos.z
            this.spawnGravityWell(wx, wz, scale)
            return 0
        }
        const size = Math.max(1, Math.min(3, power || 1))
        if (focusId > 0) {
            const idx = this.cores.findIndex((c) => c.id === focusId)
            let rx = 0
            let rz = 0
            let heat = 0
            let charge = 0
            let density = 0
            let vital = 0
            let timeScale = 0
            let speed = 0
            let vx = 0
            let vz = 0
            let coreSize = 1
            let parentFocusId = 0
            if (idx !== -1) {
                const c = this.cores[idx]
                rx = c.x
                rz = c.z
                heat = c.heat
                charge = c.charge
                density = c.density
                vital = c.vital
                timeScale = c.timeScale
                vx = c.vx
                vz = c.vz
                speed = Math.hypot(vx, vz)
                coreSize = c.size
                parentFocusId = c.parentFocusId
                this.disposeCore(c, false)
                this.cores.splice(idx, 1)
            } else {
                const res = this.coreResidues.get(focusId)
                if (!res) return 0
                rx = res.x
                rz = res.z
                heat = res.heat
                charge = res.charge
                density = res.density
                vital = res.vital
                timeScale = res.timeScale
                parentFocusId = res.parentFocusId
                this.coreResidues.delete(focusId)
            }
            if (power >= 1.5 && density <= 0.25) {
                const count = Math.max(2, Math.min(12, Math.round(power)))
                const baseAng = speed > 1.5 ? Math.atan2(vz, vx) : this.aimAngle
                const props: BeamProps = {
                    heat,
                    charge,
                    density,
                    vital,
                    timeScale,
                    size: coreSize,
                    excludeCoreId: focusId
                }
                for (let i = 0; i < count; i++) {
                    this.castBeamRay(rx, rz, baseAng + (i * Math.PI * 2) / count, props, i === 0, '星芒齐射')
                }
                return this.resolveParentFocus(parentFocusId)
            }
            const theme = resolveVisualTheme(heat, charge, density, speed, vital, timeScale)
            const energy = 20 + Math.abs(heat) * 0.28 + Math.abs(charge) * 0.24 + Math.max(0, density) * 10 + Math.max(0, -vital) * 0.35 + speed * 0.75
            const radius = Math.min(7.8, (3.1 + size * 0.9) * (1 + Math.max(0, density) * 0.14))
            this.vfx.spawnNova(rx, rz, radius, theme)
            sfx.play('nova', Math.min(1.2, 0.85 + size * 0.12), Math.max(0.75, 1.05 - size * 0.08))
            this.shake = Math.max(this.shake, Math.min(0.48, 0.28 + size * 0.08))
            this.advectLightCores(rx, rz, radius * 1.4, 0, 0, 12)
            const coreCond = this.getConductivity(heat, density, false)
            if (vital >= 30 && Math.hypot(this.px - rx, this.pz - rz) <= radius + 1.2) {
                this.hp = Math.min(100, this.hp + 20)
                this.triggerReaction('生命复苏')
            }
            for (const en of [...this.enemies]) {
                if (en.hp <= 0) continue
                const d = Math.hypot(en.x - rx, en.z - rz)
                if (d <= radius + en.radius * 0.5) {
                    const pushAng = Math.atan2(en.z - rz, en.x - rx)
                    const thermalDiff = Math.abs(heat - en.heat)
                    if (Math.abs(heat) >= 35 && Math.abs(en.heat) >= 25 && heat * en.heat < 0 && thermalDiff >= 65) {
                        this.triggerThermalShock(en.x, en.z, thermalDiff, 0.8)
                    }
                    if (density >= 0.5 && density < 1.35) en.wetTimer = Math.max(en.wetTimer, 4.5)
                    en.heat = Math.max(-100, Math.min(100, en.heat + heat * 0.55))
                    en.charge = Math.max(-120, Math.min(120, en.charge + charge * 0.55))
                    if (timeScale <= -0.3) en.timeScale = Math.max(-0.8, en.timeScale - 0.55)
                    const impact = 6.2 + Math.max(0, density) * 3.0
                    if (en.heat <= -30 && impact >= 7.5) {
                        this.triggerCryoShatter(en, impact, pushAng)
                    } else {
                        this.damageEnemy(en, energy * (1 + (size - 1) * 0.35), theme, pushAng, impact)
                    }
                }
            }
            if (Math.abs(charge) >= 30) {
                this.tryElectricDischarge(rx, rz, charge * 1.25, coreCond, -1, focusId)
            }
            return this.resolveParentFocus(parentFocusId)
        }
        if (focusId < 0) {
            const en = this.findEnemyById(-focusId)
            if (!en) return 0
            const theme = resolveVisualTheme(en.heat, en.charge, 0.4, 0, en.vital, en.timeScale)
            const radius = 2.8 + size * 0.7
            this.vfx.spawnNova(en.x, en.z, radius, theme)
            sfx.play('nova', 0.9, 1.05)
            this.damageEnemy(en, 18 + Math.abs(en.heat) * 0.25 + Math.abs(en.charge) * 0.2, theme, Math.atan2(en.z - this.pz, en.x - this.px), 5.0)
            en.heat *= 0.3
            en.charge *= 0.3
            return 0
        }
        const theme = resolveVisualTheme(this.wizardHeat, this.wizardCharge, this.wizardDensity, 0, this.wizardVital, this.wizardTimeScale)
        const radius = 3.2 + size * 0.8
        this.vfx.spawnNova(this.px, this.pz, radius, theme)
        sfx.play('nova', 0.95, 1.0)
        this.advectLightCores(this.px, this.pz, radius * 1.4, 0, 0, 12)
        for (const en of [...this.enemies]) {
            if (en.hp <= 0) continue
            if (Math.hypot(en.x - this.px, en.z - this.pz) <= radius + en.radius * 0.5) {
                this.damageEnemy(en, 18 + Math.abs(this.wizardHeat) * 0.22, theme, Math.atan2(en.z - this.pz, en.x - this.px), 7.5)
            }
        }
        this.wizardHeat *= 0.3
        this.wizardCharge *= 0.3
        return 0
    }
    private resolvePosition(x: number, z: number, bodyRadius: number): { x: number; z: number; hitWall: boolean } {
        let nx = x
        let nz = z
        let hitWall = false
        for (const ob of this.pillars) {
            const dx = nx - ob.x
            const dz = nz - ob.z
            const d = Math.hypot(dx, dz)
            const minDist = ob.radius + bodyRadius
            if (d < minDist) {
                hitWall = true
                const ang = d > 0.001 ? Math.atan2(dz, dx) : 0
                nx = ob.x + Math.cos(ang) * minDist
                nz = ob.z + Math.sin(ang) * minDist
            }
        }
        const dist = Math.hypot(nx, nz)
        if (dist > this.arenaRadius) {
            hitWall = true
            nx = (nx / dist) * this.arenaRadius
            nz = (nz / dist) * this.arenaRadius
        }
        return { x: nx, z: nz, hitWall }
    }
    private hitsPillar(x: number, z: number, r: number): boolean {
        for (const ob of this.pillars) {
            if (Math.hypot(x - ob.x, z - ob.z) < ob.radius + r) return true
        }
        return false
    }
    private getPointTimeFactor(x: number, z: number): number {
        let factor = 1.0
        for (const c of this.cores) {
            if (c.timeScale >= -0.25) continue
            const r = Math.max(3.6, c.fieldRadius)
            if (Math.hypot(x - c.x, z - c.z) <= r) {
                factor = Math.min(factor, Math.max(0.22, 1 + c.timeScale * 0.78))
            }
        }
        return factor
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
    private damageEnemy(en: Enemy3D, rawDmg: number, fusion: FusionType, knockAngle: number, knockForce: number): void {
        if (en.hp <= 0) return
        en.hp -= rawDmg
        const effKnock = knockForce * (1 - en.knockResist)
        en.vx += Math.cos(knockAngle) * effKnock
        en.vz += Math.sin(knockAngle) * effKnock
        this.syncEnemyHpBar(en)
        if (en.hp <= 0) {
            const idx = this.enemies.indexOf(en)
            if (idx !== -1) this.killEnemyAt(idx, fusion)
        } else {
            en.modelCtrl?.triggerOneshot('hit', 1.25)
            sfx.play('hit', 0.52, 1.05)
        }
    }
    private syncEnemyHpBar(en: Enemy3D): void {
        const ratio = Math.max(0.01, Math.min(1, en.hp / en.maxHp))
        en.hpBarGroup.visible = en.hp < en.maxHp && en.hp > 0
        en.hpBarFill.scale.x = ratio
        en.hpBarFill.position.x = -(1 - ratio) * 0.65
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
        this.wizardContacts += 1
        if (this.shields > 0) {
            this.shields -= 1
            this.shieldCooldown = Math.max(this.shieldCooldown, 1.6)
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
    getHudState(): ArenaHudState {
        return {
            hp: Math.ceil(this.hp),
            shields: this.shields,
            score: this.score,
            coreCount: this.cores.length,
            reactionText: this.reactionTimer > 0 ? this.reactionText : ''
        }
    }
    update(dt: number): void {
        if (!this.running) return
        this.elapsed += dt
        this.shieldCooldown = Math.max(0, this.shieldCooldown - dt)
        this.dashCooldown = Math.max(0, this.dashCooldown - dt)
        this.reactionTimer = Math.max(0, this.reactionTimer - dt)
        this.wizardStealthTimer = Math.max(0, this.wizardStealthTimer - dt)
        this.shieldOrbit += dt * 3.1
        this.shake = Math.max(0, this.shake - dt * 2.9)
        this.wizardHeat *= Math.exp(-0.35 * dt)
        this.wizardCharge *= Math.exp(-0.35 * dt)
        this.wizardTimeScale *= Math.exp(-0.22 * dt)
        if (this.wizardDensity < 0 && this.wizardStealthTimer <= 0) {
            this.wizardDensity = 0
        }
        for (const [id, res] of this.coreResidues) {
            res.ttl -= dt
            if (res.ttl <= 0) this.coreResidues.delete(id)
        }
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
        const wizSpeed = 7.6 * Math.max(0.55, Math.min(1.75, 1 + this.wizardTimeScale * 0.48))
        if (isMoving) {
            const len = Math.hypot(dx, dz)
            this.moveAngle = Math.atan2(dz, dx)
            const moved = this.resolvePosition(this.px + (dx / len) * wizSpeed * dt, this.pz + (dz / len) * wizSpeed * dt, 0.65)
            this.px = moved.x
            this.pz = moved.z
        }
        if (this.wizardModel) {
            this.wizard.position.set(this.px, 0, this.pz)
            this.wizardModel.setLocomotion(isMoving, 1.15 * Math.max(0.7, 1 + this.wizardTimeScale * 0.4))
            this.wizardModel.update(dt)
        } else {
            this.wizard.position.set(this.px, Math.sin(this.elapsed * 5) * 0.04, this.pz)
            this.staffCrystal.position.y = 2.18 + Math.sin(this.elapsed * 4) * 0.06
        }
        this.wizard.rotation.y = -this.aimAngle
        this.stealthAura.visible = this.wizardStealthTimer > 0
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
        for (let i = this.gravityWells.length - 1; i >= 0; i--) {
            const gw = this.gravityWells[i]
            gw.life -= dt
            if (gw.life <= 0) {
                this.scene.remove(gw.mesh)
                gw.mat.dispose()
                this.gravityWells.splice(i, 1)
                continue
            }
            gw.mat.uniforms.uOpacity.value = Math.min(0.88, (gw.life / gw.maxLife) * 1.4)
            for (const c of this.cores) {
                if (c.isGolem) continue
                const dxw = gw.x - c.x
                const dzw = gw.z - c.z
                const d = Math.hypot(dxw, dzw)
                if (d > 0.3 && d <= gw.radius * 1.25) {
                    const pull = gw.pullForce * (1 - d / (gw.radius * 1.35)) * dt
                    c.vx += (dxw / d) * pull
                    c.vz += (dzw / d) * pull
                }
            }
            gw.tickTimer -= dt
            const dealTick = gw.tickTimer <= 0
            if (dealTick) gw.tickTimer = 0.28
            for (const en of [...this.enemies]) {
                if (en.hp <= 0) continue
                const dxw = gw.x - en.x
                const dzw = gw.z - en.z
                const d = Math.hypot(dxw, dzw)
                if (d <= gw.radius) {
                    const pull = gw.pullForce * (1.15 - d / (gw.radius * 1.2)) * (1 - en.knockResist * 0.45) * dt
                    if (d > 0.35) {
                        en.vx += (dxw / d) * pull
                        en.vz += (dzw / d) * pull
                    }
                    if (dealTick) {
                        this.damageEnemy(en, 6.5 + (1 - d / gw.radius) * 6, 'void', Math.atan2(dzw, dxw), 1.0)
                    }
                }
            }
        }
        for (let i = this.cores.length - 1; i >= 0; i--) {
            const c = this.cores[i]
            if (!c) continue
            const cTimeMult = Math.max(0.45, 1 + c.timeScale * 0.5)
            c.life -= dt
            if (c.isGolem) {
                let target: Enemy3D | null = null
                let bestD = Infinity
                for (const en of this.enemies) {
                    if (en.hp <= 0) continue
                    const d = Math.hypot(en.x - c.x, en.z - c.z)
                    if (d < bestD) {
                        bestD = d
                        target = en
                    }
                }
                if (target) {
                    const ang = Math.atan2(target.z - c.z, target.x - c.x)
                    const gSpd = 6.2 * cTimeMult
                    c.vx += (Math.cos(ang) * gSpd - c.vx) * Math.min(1, dt * 4.5)
                    c.vz += (Math.sin(ang) * gSpd - c.vz) * Math.min(1, dt * 4.5)
                } else {
                    const ang = Math.atan2(this.pz - c.z, this.px - c.x)
                    const d = Math.hypot(this.px - c.x, this.pz - c.z)
                    if (d > 3.2) {
                        c.vx += (Math.cos(ang) * 5.0 - c.vx) * Math.min(1, dt * 3.5)
                        c.vz += (Math.sin(ang) * 5.0 - c.vz) * Math.min(1, dt * 3.5)
                    } else {
                        c.vx *= Math.exp(-3 * dt)
                        c.vz *= Math.exp(-3 * dt)
                    }
                }
            } else {
                const drag = c.density >= 1.35 ? 1.5 : (c.density >= 0.5 ? 1.0 : 0.42)
                const damp = Math.exp(-drag * dt)
                c.vx *= damp
                c.vz *= damp
            }
            c.x += c.vx * dt * cTimeMult
            c.z += c.vz * dt * cTimeMult
            const speed = Math.hypot(c.vx, c.vz)
            c.group.position.set(c.x, c.isGolem ? 1.0 + Math.abs(Math.sin(this.elapsed * 6 + c.id)) * 0.22 : 1.08, c.z)
            if (c.rockMesh.visible) {
                c.rockMesh.rotation.y += dt * (1.2 + speed * 0.25)
                c.rockMesh.rotation.x += dt * 0.8
            }
            if (this.hasElementalField(c)) {
                if (!c.fieldMesh.visible) this.syncCoreVisual(c)
                c.fieldRadius = Math.min(3.8, c.fieldRadius + dt * 1.4)
                c.fieldMesh.scale.setScalar(c.fieldRadius * 2)
                c.fieldTickTimer -= dt
                if (c.fieldTickTimer <= 0) {
                    c.fieldTickTimer = 0.36
                    const theme = resolveVisualTheme(c.heat, c.charge, c.density, speed, c.vital, c.timeScale)
                    if (c.vital >= 30 && Math.hypot(this.px - c.x, this.pz - c.z) <= c.fieldRadius) {
                        this.hp = Math.min(100, this.hp + 3.5)
                    }
                    for (const en of [...this.enemies]) {
                        if (en.hp <= 0) continue
                        if (Math.hypot(en.x - c.x, en.z - c.z) <= c.fieldRadius + en.radius * 0.4) {
                            if (c.density >= 0.5 && c.density < 1.35 && c.heat > -20) en.wetTimer = Math.max(en.wetTimer, 3.5)
                            if (Math.abs(c.heat) >= 28) en.heat = Math.max(-100, Math.min(100, en.heat + c.heat * 0.22))
                            if (Math.abs(c.charge) >= 28) en.charge = Math.max(-120, Math.min(120, en.charge + c.charge * 0.22))
                            if (c.vital <= -28 || Math.abs(c.heat) >= 28 || Math.abs(c.charge) >= 28) {
                                this.damageEnemy(en, 5.2 + Math.abs(c.heat) * 0.06 + Math.max(0, -c.vital) * 0.08, theme, Math.atan2(en.z - c.z, en.x - c.x), 0.6)
                            }
                        }
                    }
                }
            }
            for (const [eid, cd] of c.hitCooldowns) {
                if (cd - dt <= 0) c.hitCooldowns.delete(eid)
                else c.hitCooldowns.set(eid, cd - dt)
            }
            c.dischargeTimer -= dt
            if (c.dischargeTimer <= 0 && Math.abs(c.charge) >= 30) {
                c.dischargeTimer = 0.26
                const cond = this.getConductivity(c.heat, c.density, false)
                c.charge = this.tryElectricDischarge(c.x, c.z, c.charge, cond, -1, c.id)
            }
            c.trailTimer -= dt
            if (c.trailTimer <= 0 && (speed > 1.4 || Math.abs(c.heat) >= 30 || Math.abs(c.charge) >= 30 || Math.abs(c.vital) >= 30)) {
                c.trailTimer = 0.045
                const theme = resolveVisualTheme(c.heat, c.charge, c.density, speed, c.vital, c.timeScale)
                const pal = FUSION_PALETTE[theme]
                this.vfx.emitSprite({
                    x: c.x + (Math.random() - 0.5) * 0.16,
                    y: 1.05 + (Math.random() - 0.5) * 0.14,
                    z: c.z + (Math.random() - 0.5) * 0.16,
                    vx: -c.vx * 0.12 + (Math.random() - 0.5) * 0.6,
                    vy: 0.4 + Math.random() * 0.7,
                    vz: -c.vz * 0.12 + (Math.random() - 0.5) * 0.6,
                    color: Math.random() > 0.35 ? pal.glow : pal.core,
                    hdr: 1.35,
                    startScale: c.radius * 1.15,
                    endScale: 0.06,
                    life: 0.24,
                    opacity: 0.58,
                    drag: 2.5
                })
            }
            let removeCore = c.life <= 0
            const ghost = c.density < -0.25
            if (!removeCore && (Math.hypot(c.x, c.z) > 29.8 || (!ghost && this.hitsPillar(c.x, c.z, c.radius * 0.6)))) {
                c.contacts += 1
                if (c.isGolem || c.density >= 1.2) {
                    c.vx *= -0.55
                    c.vz *= -0.55
                    const fixed = this.resolvePosition(c.x, c.z, c.radius * 0.7)
                    c.x = fixed.x
                    c.z = fixed.z
                } else {
                    removeCore = true
                    const theme = resolveVisualTheme(c.heat, c.charge, c.density, speed, c.vital, c.timeScale)
                    this.vfx.emitElementalBurst(c.x, 1.0, c.z, theme, 6, 0.65)
                }
            }
            if (!removeCore) {
                for (let j = i - 1; j >= 0; j--) {
                    const o = this.cores[j]
                    if (!o) continue
                    const d = Math.hypot(c.x - o.x, c.z - o.z)
                    if (d < c.radius + o.radius) {
                        if (Math.abs(c.vital) >= 30 && Math.abs(o.vital) >= 30 && c.vital * o.vital < 0) {
                            this.triggerVitalAnnihilation((c.x + o.x) * 0.5, (c.z + o.z) * 0.5, 1.1)
                            c.vital = 0
                            o.vital = 0
                            this.syncCoreVisual(c)
                            this.syncCoreVisual(o)
                            continue
                        }
                        const diffT = Math.abs(c.heat - o.heat)
                        if (diffT >= 65 && c.heat * o.heat < 0) {
                            this.triggerThermalShock((c.x + o.x) * 0.5, (c.z + o.z) * 0.5, diffT, 0.9)
                            c.heat *= 0.25
                            o.heat *= 0.25
                            this.syncCoreVisual(c)
                            this.syncCoreVisual(o)
                        } else if ((c.density >= 0.5 && c.density < 1.35 && o.heat >= 55) || (o.density >= 0.5 && o.density < 1.35 && c.heat >= 55)) {
                            const liq = c.density >= 0.5 && c.density < 1.35 ? c : o
                            liq.heat = 70
                            this.triggerPhaseBoil(liq)
                        }
                    }
                }
            }
            if (!removeCore) {
                const hitRadius = c.isGolem ? c.radius * 1.25 : c.radius
                for (const en of [...this.enemies]) {
                    if (en.hp <= 0 || c.hitCooldowns.has(en.id)) continue
                    if (Math.hypot(c.x - en.x, c.z - en.z) < en.radius + hitRadius) {
                        c.hitCooldowns.set(en.id, c.isGolem ? 0.52 : 0.3)
                        c.contacts += 1
                        en.contacts += 1
                        const ang = speed > 0.4 ? Math.atan2(c.vz, c.vx) : Math.atan2(en.z - c.z, en.x - c.x)
                        const theme = resolveVisualTheme(c.heat, c.charge, c.density, speed, c.vital, c.timeScale)
                        const impactForce = speed * (0.4 + Math.max(0, c.density) * 0.45) + (c.isGolem ? 6.5 : 0)
                        const baseDmg = 11 + speed * (0.72 + Math.max(0, c.density) * 0.52) + Math.abs(c.heat) * 0.15 + Math.abs(c.charge) * 0.12 + Math.max(0, -c.vital) * 0.2 + c.size * 3.5 + (c.isGolem ? 12 : 0)
                        const thermalDiff = Math.abs(c.heat - en.heat)
                        if (Math.abs(c.heat) >= 35 && Math.abs(en.heat) >= 25 && c.heat * en.heat < 0 && thermalDiff >= 65) {
                            this.triggerThermalShock(en.x, en.z, thermalDiff, 0.85)
                        }
                        if (c.density >= 0.5 && c.density < 1.35 && c.heat > -20) {
                            en.wetTimer = Math.max(en.wetTimer, 4.8)
                        }
                        const wasFrozen = en.heat <= -30
                        en.heat = Math.max(-100, Math.min(100, en.heat + c.heat * 0.65))
                        en.charge = Math.max(-120, Math.min(120, en.charge + c.charge * 0.5))
                        if (c.timeScale <= -0.3) en.timeScale = Math.max(-0.8, en.timeScale - 0.45)
                        this.vfx.emitElementalBurst(en.x, 1.0, en.z, theme, 8, 0.8)
                        if (wasFrozen && impactForce >= 7.2) {
                            this.triggerCryoShatter(en, impactForce, ang)
                        } else {
                            this.damageEnemy(en, baseDmg, theme, ang, Math.min(11, 2.4 + impactForce * 0.72))
                        }
                        if (!c.isGolem) {
                            if (c.density >= 1.35 || speed >= 11) {
                                c.vx *= 0.84
                                c.vz *= 0.84
                            } else if (c.density < 0.5 && speed > 4) {
                                c.vx *= 0.72
                                c.vz *= 0.72
                            }
                        }
                    }
                }
            }
            if (removeCore) {
                this.disposeCore(c, true)
                const curIdx = this.cores.indexOf(c)
                if (curIdx !== -1) this.cores.splice(curIdx, 1)
            }
        }
        for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
            const eb = this.enemyBolts[i]
            const tFac = this.getPointTimeFactor(eb.x, eb.z)
            eb.x += eb.vx * dt * tFac
            eb.z += eb.vz * dt * tFac
            eb.life -= dt * tFac
            eb.mesh.position.set(eb.x, 1.15, eb.z)
            let remove = eb.life <= 0 || Math.hypot(eb.x, eb.z) > 30.2 || this.hitsPillar(eb.x, eb.z, 0.28)
            if (!remove) {
                for (const c of this.cores) {
                    if ((c.isGolem || c.density >= 1.25) && Math.hypot(eb.x - c.x, eb.z - c.z) < c.radius + 0.55) {
                        remove = true
                        c.contacts += 1
                        this.vfx.emitElementalBurst(eb.x, 1.1, eb.z, 'earth', 6, 0.65)
                        break
                    }
                }
            }
            if (!remove && this.wizardStealthTimer <= 0 && Math.hypot(eb.x - this.px, eb.z - this.pz) < 0.92) {
                remove = true
                this.hurtPlayer(eb.dmg, eb.x, eb.z)
            }
            if (remove) {
                this.scene.remove(eb.mesh)
                for (const m of eb.mats) m.dispose()
                this.enemyBolts.splice(i, 1)
            }
        }
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            if (i >= this.enemies.length) continue
            const en = this.enemies[i]
            if (!en || en.hp <= 0) continue
            en.heat *= Math.exp(-0.22 * dt)
            en.charge *= Math.exp(-0.25 * dt)
            en.timeScale *= Math.exp(-0.24 * dt)
            en.wetTimer = Math.max(0, en.wetTimer - dt)
            en.charmTimer = Math.max(0, en.charmTimer - dt)
            en.iceShell.visible = en.heat <= -30
            en.dischargeTimer -= dt
            if (en.dischargeTimer <= 0 && Math.abs(en.charge) >= 32) {
                en.dischargeTimer = 0.45
                const cond = this.getConductivity(en.heat, 1.0, en.wetTimer > 0)
                en.charge = this.tryElectricDischarge(en.x, en.z, en.charge, cond, en.id, -1)
                if (en.hp <= 0) continue
            }
            en.statusTick -= dt
            if (en.statusTick <= 0) {
                en.statusTick = 0.34
                if (en.heat >= 35) {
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
                    en.hp -= 2.4 + (en.heat - 35) * 0.05
                    this.syncEnemyHpBar(en)
                    if (en.hp <= 0) {
                        const curIdx = this.enemies.indexOf(en)
                        if (curIdx !== -1) this.killEnemyAt(curIdx, 'fire')
                        continue
                    }
                }
                if (en.charmTimer > 0) {
                    this.vfx.emitSprite({
                        x: en.x,
                        y: 1.5,
                        z: en.z,
                        vx: 0,
                        vy: 1.2,
                        vz: 0,
                        color: 0x3ef088,
                        hdr: 1.45,
                        startScale: 0.34,
                        endScale: 0.08,
                        life: 0.28,
                        opacity: 0.72
                    })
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
            const fieldSlow = this.getPointTimeFactor(en.x, en.z)
            const timeMult = Math.max(0.2, Math.min(1.6, (1 + en.timeScale * 0.75) * fieldSlow))
            const tempMult = en.heat <= -30 ? 0.22 : (en.heat <= -15 ? 0.62 : (en.wetTimer > 0 ? 0.82 : 1))
            const speedMult = tempMult * timeMult
            let moveX = 0
            let moveZ = 0
            let faceAng = Math.atan2(this.pz - en.z, this.px - en.x)
            if (en.charmTimer > 0) {
                let foe: Enemy3D | null = null
                let bestD = Infinity
                for (const other of this.enemies) {
                    if (other.id === en.id || other.hp <= 0) continue
                    const d = Math.hypot(other.x - en.x, other.z - en.z)
                    if (d < bestD) {
                        bestD = d
                        foe = other
                    }
                }
                if (foe) {
                    faceAng = Math.atan2(foe.z - en.z, foe.x - en.x)
                    moveX = Math.cos(faceAng) * en.speed * 1.15 * speedMult
                    moveZ = Math.sin(faceAng) * en.speed * 1.15 * speedMult
                    if (bestD < en.radius + foe.radius + 0.35) {
                        this.damageEnemy(foe, en.contactDmg * 1.2 * dt * 3, 'life', faceAng, 4.5)
                    }
                }
            } else if (this.wizardStealthTimer > 0) {
                const wander = this.elapsed * 0.7 + en.phase
                faceAng = wander
                moveX = Math.cos(wander) * en.speed * 0.45 * speedMult
                moveZ = Math.sin(wander) * en.speed * 0.45 * speedMult
            } else {
                const distToPlayer = Math.hypot(this.px - en.x, this.pz - en.z)
                const angToPlayer = Math.atan2(this.pz - en.z, this.px - en.x)
                faceAng = angToPlayer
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
            }
            const knockSpeed = Math.hypot(en.vx, en.vz)
            en.vx *= Math.exp(-5.0 * dt)
            en.vz *= Math.exp(-5.0 * dt)
            const resolved = this.resolvePosition(en.x + (moveX + en.vx) * dt, en.z + (moveZ + en.vz) * dt, en.radius)
            en.x = resolved.x
            en.z = resolved.z
            if (resolved.hitWall && knockSpeed >= 6.5) {
                if (en.heat <= -30) {
                    this.triggerCryoShatter(en, knockSpeed * 1.2, Math.atan2(en.vz, en.vx))
                    if (en.hp <= 0) continue
                } else {
                    this.damageEnemy(en, knockSpeed * 1.4, 'earth', Math.atan2(-en.vz, -en.vx), 2.0)
                    if (en.hp <= 0) continue
                }
            }
            for (const c of this.cores) {
                if (c.density < 1.35 || c.isGolem) continue
                const d = Math.hypot(en.x - c.x, en.z - c.z)
                if (d < c.radius + en.radius * 0.6) {
                    const push = Math.atan2(en.z - c.z, en.x - c.x)
                    en.x = c.x + Math.cos(push) * (c.radius + en.radius * 0.6)
                    en.z = c.z + Math.sin(push) * (c.radius + en.radius * 0.6)
                    if (en.kind === 'charger' && en.aiState === 'dash') {
                        en.aiState = 'chase'
                        en.aiTimer = 2.2
                    }
                }
            }
            if (en.modelCtrl) {
                en.mesh.position.set(en.x, 0, en.z)
                if (en.heat > -30) {
                    if (en.kind === 'charger' && en.aiState === 'windup') {
                        en.modelCtrl.setCharge(true)
                    } else {
                        en.modelCtrl.setCharge(false)
                        const moveSpd = Math.hypot(moveX, moveZ)
                        en.modelCtrl.setLocomotion(moveSpd > 0.25, en.aiState === 'dash' ? 1.85 : Math.max(0.75, moveSpd / 2.8))
                    }
                    en.modelCtrl.update(dt * timeMult)
                }
            } else {
                const bob = en.kind === 'golem' ? Math.abs(Math.sin(this.elapsed * 3.4 + en.phase)) * 0.08 : 0.12 + Math.sin(this.elapsed * 4.8 + en.phase) * 0.09
                en.mesh.position.set(en.x, bob, en.z)
            }
            en.mesh.rotation.y = -faceAng
            en.hpBarGroup.quaternion.copy(this.camera.quaternion)
            if (en.charmTimer <= 0 && this.wizardStealthTimer <= 0 && Math.hypot(en.x - this.px, en.z - this.pz) < en.radius + 0.58) {
                const angToPlayer = Math.atan2(this.pz - en.z, this.px - en.x)
                if (this.shields > 0) {
                    this.shields -= 1
                    this.shieldCooldown = Math.max(this.shieldCooldown, 1.6)
                    this.wizardContacts += 1
                    sfx.play('shield', 0.9, 1.15)
                    this.vfx.spawnNova(this.px, this.pz, 3.2, this.shieldFusion)
                    if (en.kind === 'golem') {
                        this.damageEnemy(en, 32, this.shieldFusion, angToPlayer + Math.PI, 8)
                    } else {
                        const curIdx = this.enemies.indexOf(en)
                        if (curIdx !== -1) this.killEnemyAt(curIdx, this.shieldFusion)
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
                        const curIdx = this.enemies.indexOf(en)
                        if (curIdx !== -1) this.enemies.splice(curIdx, 1)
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
            heat: 0,
            charge: 0,
            vital: 0,
            timeScale: 0,
            charmTimer: 0,
            wetTimer: 0,
            contacts: 0,
            statusTick: 0.2,
            dischargeTimer: 0.4
        }
        this.attachEnemyModel(en)
        this.enemies.push(en)
    }
    render(): void {
        if (!this.running) return
        this.composer.render()
    }
}
