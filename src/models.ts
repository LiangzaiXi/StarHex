import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js'
export type ModelKey = 'wizard' | 'wraith' | 'swarmer' | 'acolyte' | 'charger' | 'golem'
export type AnimState = 'idle' | 'move' | 'cast' | 'charge' | 'hit'
interface ModelSpec {
    height: number
    rotY: number
}
interface LoadedTemplate {
    scene: THREE.Group
    clips: THREE.AnimationClip[]
    scale: number
    offsetY: number
    rotY: number
}
const MODEL_SPECS: Record<ModelKey, ModelSpec> = {
    wizard: { height: 2.15, rotY: Math.PI / 2 },
    wraith: { height: 1.9, rotY: Math.PI / 2 },
    swarmer: { height: 1.45, rotY: Math.PI / 2 },
    acolyte: { height: 2.15, rotY: Math.PI / 2 },
    charger: { height: 2.3, rotY: Math.PI / 2 },
    golem: { height: 3.1, rotY: Math.PI / 2 }
}
const MODEL_KEYS: readonly ModelKey[] = ['wizard', 'wraith', 'swarmer', 'acolyte', 'charger', 'golem']
const SHARED_ANIM_FILES: readonly string[] = [
    'animations_general',
    'animations_move',
    'animations_combat',
    'animations_melee',
    'animations'
]
const ANIM_PATTERNS: Record<AnimState, readonly string[]> = {
    idle: ['idle_a', 'idle_b', 'idle', 'flying_idle', 'stand', 'breath', 'wait'],
    move: ['running_a', 'running_b', 'running', 'run', 'fast_flying', 'walking_a', 'walking', 'walk', 'jog', 'sprint', 'move'],
    cast: [
        'ranged_magic_shoot',
        'ranged_magic_spellcasting',
        'spellcast_shoot',
        'spellcast_long',
        'spellcast',
        '1h_melee_attack_chop',
        'melee_attack',
        'cast',
        'shoot',
        'attack',
        'punch',
        'bite',
        'headbutt',
        'throw',
        'slash',
        'swing'
    ],
    charge: ['ranged_magic_raise', 'spellcast_raise', 'melee_block', 'taunt', 'roar', 'cheer', 'dash', 'dodge', 'jump', 'charge', 'block'],
    hit: ['hit_a', 'hit_b', 'hitreact', 'hit', 'hurt', 'damage', 'impact', 'react']
}
function pickClip(clips: THREE.AnimationClip[], state: AnimState): THREE.AnimationClip | null {
    if (clips.length === 0) return null
    const patterns = ANIM_PATTERNS[state]
    for (const pat of patterns) {
        const exact = clips.find((c) => c.name.toLowerCase() === pat)
        if (exact) return exact
    }
    for (const pat of patterns) {
        const partial = clips.find((c) => c.name.toLowerCase().includes(pat))
        if (partial) return partial
    }
    return null
}
export class ModelController {
    readonly group: THREE.Group
    private mixer: THREE.AnimationMixer | null
    private actions: Partial<Record<AnimState, THREE.AnimationAction>>
    private activeState: AnimState | null
    private locoState: 'idle' | 'move'
    private oneshotTimer: number
    constructor(group: THREE.Group, clips: THREE.AnimationClip[]) {
        this.group = group
        this.actions = {}
        this.activeState = null
        this.locoState = 'idle'
        this.oneshotTimer = 0
        if (clips.length > 0) {
            this.mixer = new THREE.AnimationMixer(group)
            const states: AnimState[] = ['idle', 'move', 'cast', 'charge', 'hit']
            for (const st of states) {
                const clip = pickClip(clips, st)
                if (!clip) continue
                const act = this.mixer.clipAction(clip)
                if (st === 'cast' || st === 'hit') {
                    act.setLoop(THREE.LoopOnce, 1)
                    act.clampWhenFinished = false
                } else {
                    act.setLoop(THREE.LoopRepeat, Infinity)
                }
                this.actions[st] = act
            }
            if (!this.actions.idle && clips[0]) {
                const fallback = this.mixer.clipAction(clips[0])
                fallback.setLoop(THREE.LoopRepeat, Infinity)
                this.actions.idle = fallback
            }
            this.playState('idle', 0)
        } else {
            this.mixer = null
        }
    }
    setLocomotion(moving: boolean, speedScale = 1): void {
        const next: 'idle' | 'move' = moving ? 'move' : 'idle'
        this.locoState = next
        const moveAct = this.actions.move
        if (moveAct) {
            moveAct.timeScale = Math.max(0.5, Math.min(2.2, speedScale))
        }
        if (this.oneshotTimer <= 0) {
            this.playState(next, 0.14)
        }
    }
    setCharge(charging: boolean): void {
        if (charging) {
            this.oneshotTimer = 0
            this.playState(this.actions.charge ? 'charge' : (this.actions.cast ? 'cast' : 'idle'), 0.1)
        } else if (this.oneshotTimer <= 0) {
            this.playState(this.locoState, 0.14)
        }
    }
    triggerOneshot(state: 'cast' | 'hit', speedScale = 1.25): void {
        const act = this.actions[state]
        if (!act) return
        act.reset()
        act.timeScale = speedScale
        act.fadeIn(0.08)
        act.play()
        if (this.activeState && this.activeState !== state) {
            const prev = this.actions[this.activeState]
            if (prev) prev.fadeOut(0.08)
        }
        this.activeState = state
        this.oneshotTimer = Math.max(0.18, Math.min(0.65, act.getClip().duration / speedScale))
    }
    private playState(state: AnimState, fadeSec: number): void {
        const resolved: AnimState = this.actions[state] ? state : (this.actions.idle ? 'idle' : state)
        const nextAct = this.actions[resolved]
        if (!nextAct) return
        if (this.activeState === resolved && nextAct.isRunning()) return
        const prevAct = this.activeState ? this.actions[this.activeState] : undefined
        nextAct.reset()
        if (fadeSec > 0 && prevAct && prevAct !== nextAct) {
            nextAct.fadeIn(fadeSec)
            prevAct.fadeOut(fadeSec)
        }
        nextAct.play()
        this.activeState = resolved
    }
    update(dt: number): void {
        if (!this.mixer) return
        if (this.oneshotTimer > 0) {
            this.oneshotTimer -= dt
            if (this.oneshotTimer <= 0) {
                this.oneshotTimer = 0
                this.playState(this.locoState, 0.14)
            }
        }
        this.mixer.update(dt)
    }
    dispose(): void {
        if (this.mixer) {
            this.mixer.stopAllAction()
            this.mixer.uncacheRoot(this.group)
        }
    }
}
export class ModelLibrary {
    private loader = new GLTFLoader()
    private templates = new Map<ModelKey, LoadedTemplate>()
    private sharedClips: THREE.AnimationClip[] = []
    private listeners: Array<(key: ModelKey) => void> = []
    private started = false
    preloadAll(): void {
        if (this.started) return
        this.started = true
        void this.loadAllInternal()
    }
    onReady(cb: (key: ModelKey) => void): void {
        this.listeners.push(cb)
        for (const key of this.templates.keys()) {
            cb(key)
        }
    }
    has(key: ModelKey): boolean {
        return this.templates.has(key)
    }
    instantiate(key: ModelKey): ModelController | null {
        const tpl = this.templates.get(key)
        if (!tpl) return null
        const cloned = SkeletonUtils.clone(tpl.scene) as THREE.Group
        cloned.scale.setScalar(tpl.scale)
        cloned.position.set(0, tpl.offsetY, 0)
        cloned.rotation.set(0, tpl.rotY, 0)
        cloned.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
                obj.castShadow = true
                obj.receiveShadow = true
            }
            if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
                obj.frustumCulled = false
            }
        })
        const root = new THREE.Group()
        root.add(cloned)
        return new ModelController(root, tpl.clips)
    }
    private async loadAllInternal(): Promise<void> {
        await Promise.all(SHARED_ANIM_FILES.map((name) => this.loadSharedAnim(name)))
        await Promise.all(MODEL_KEYS.map((key) => this.loadModel(key)))
    }
    private async fetchGltf(baseName: string): Promise<GLTF | null> {
        const glbUrl = `./assets/models/${baseName}.glb`
        try {
            const res = await fetch(glbUrl)
            if (res.ok) {
                const ct = (res.headers.get('content-type') || '').toLowerCase()
                if (!ct.includes('text/html') && !ct.includes('text/plain')) {
                    const buf = await res.arrayBuffer()
                    if (buf.byteLength >= 12) {
                        const view = new DataView(buf)
                        if (view.getUint32(0, true) === 0x46546c67) {
                            return await this.loader.parseAsync(buf, './assets/models/')
                        }
                    }
                }
            }
        } catch {
        }
        const gltfUrl = `./assets/models/${baseName}.gltf`
        try {
            const res = await fetch(gltfUrl)
            if (res.ok) {
                const ct = (res.headers.get('content-type') || '').toLowerCase()
                if (!ct.includes('text/html')) {
                    const text = await res.text()
                    if (text.trim().startsWith('{')) {
                        return await this.loader.loadAsync(gltfUrl)
                    }
                }
            }
        } catch {
        }
        return null
    }
    private async loadSharedAnim(name: string): Promise<void> {
        const gltf = await this.fetchGltf(name)
        if (!gltf || !gltf.animations || gltf.animations.length === 0) return
        for (const clip of gltf.animations) {
            this.sharedClips.push(clip)
        }
    }
    private async loadModel(key: ModelKey): Promise<void> {
        const gltf = await this.fetchGltf(key)
        if (!gltf || !gltf.scene) return
        gltf.scene.updateMatrixWorld(true)
        const box = new THREE.Box3().setFromObject(gltf.scene)
        const size = new THREE.Vector3()
        box.getSize(size)
        const spec = MODEL_SPECS[key]
        const rawH = Number.isFinite(size.y) && size.y > 0.05 ? size.y : 2
        const scale = Math.max(0.05, Math.min(20, spec.height / rawH))
        const offsetY = Number.isFinite(box.min.y) ? -box.min.y * scale : 0
        const ownClips = gltf.animations || []
        const clips = ownClips.length > 0 ? [...ownClips] : [...this.sharedClips]
        this.templates.set(key, {
            scene: gltf.scene,
            clips,
            scale,
            offsetY,
            rotY: spec.rotY
        })
        for (const cb of this.listeners) {
            cb(key)
        }
    }
}
