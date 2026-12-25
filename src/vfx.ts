import * as THREE from 'three'
import type { FusionType } from './types'
export interface FusionPalette {
    core: number
    glow: number
    smoke: number
    debris: number
    light: number
}
export const FUSION_PALETTE: Record<FusionType, FusionPalette> = {
    fire: { core: 0xffeec2, glow: 0xe85a1a, smoke: 0x382824, debris: 0xff8c24, light: 0xff7728 },
    ice: { core: 0xdff8ff, glow: 0x34bfe8, smoke: 0x89bfd9, debris: 0xbef2ff, light: 0x4cd6ff },
    lightning: { core: 0xede3ff, glow: 0x8254eb, smoke: 0x352b4f, debris: 0xcab0ff, light: 0x9166ff },
    water: { core: 0xdbf6ff, glow: 0x2294e6, smoke: 0x6baec9, debris: 0x7cd8ff, light: 0x2ea8ff },
    wind: { core: 0xe4fff2, glow: 0x45d6a0, smoke: 0x96ccb8, debris: 0xbfffe6, light: 0x56e6b0 },
    earth: { core: 0xf7e4c6, glow: 0xc97b2c, smoke: 0x4f4335, debris: 0x8a6d4f, light: 0xd98936 },
    arcane: { core: 0xfce0ff, glow: 0xc942e6, smoke: 0x3d224a, debris: 0xf0a6ff, light: 0xd652f0 },
    steam: { core: 0xf5f8fa, glow: 0xe6a165, smoke: 0xc7d6e2, debris: 0xf5cfa8, light: 0xf2b783 },
    electro: { core: 0xdffaff, glow: 0x28cde0, smoke: 0x28435c, debris: 0x9ef4ff, light: 0x38dcf0 },
    frostbite: { core: 0xe0f3ff, glow: 0x1c75db, smoke: 0x6ea0cf, debris: 0xa2deff, light: 0x2c86eb },
    lava: { core: 0xffe4a8, glow: 0xe03a14, smoke: 0x33201d, debris: 0x662d1a, light: 0xf0481d },
    shatter: { core: 0xfff0f7, glow: 0xe672a8, smoke: 0x798aa3, debris: 0xd4f2ff, light: 0xf084b6 },
    storm: { core: 0xe6fff5, glow: 0x2ad996, smoke: 0x679c91, debris: 0xb0ffe0, light: 0x3ce6a4 },
    life: { core: 0xe6fff0, glow: 0x2ce878, smoke: 0x264a34, debris: 0x9effc2, light: 0x3ef088 },
    void: { core: 0xf2d9ff, glow: 0x6224cc, smoke: 0x180f29, debris: 0x9b66ff, light: 0x7b38f0 },
    time: { core: 0xfff8d6, glow: 0xe6b832, smoke: 0x4a4028, debris: 0xffe485, light: 0xf2c94c }
}
interface SpriteParticle {
    sprite: THREE.Sprite
    vx: number
    vy: number
    vz: number
    drag: number
    gravity: number
    age: number
    maxAge: number
    startScale: number
    endScale: number
    baseOpacity: number
    spin: number
}
interface TimedEffect {
    object: THREE.Object3D
    age: number
    maxAge: number
    onUpdate: (progress: number, dt: number) => void
    onDispose: () => void
}
interface PooledFlashLight {
    light: THREE.PointLight
    active: boolean
    age: number
    maxAge: number
    peak: number
}
interface BoltStrand {
    pts: THREE.Vector3[]
    widthStart: number
    widthEnd: number
}
const FLASH_POOL_SIZE = 6
const MAX_EFFECTS = 70
const UP_AXIS = new THREE.Vector3(0, 1, 0)
const NOISE_GLSL = `float hash21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.0-2.0*f);float a=hash21(i);float b=hash21(i+vec2(1.0,0.0));float c=hash21(i+vec2(0.0,1.0));float d=hash21(i+vec2(1.0,1.0));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float fbm(vec2 p){float v=0.0;float a=0.5;for(int i=0;i<4;i++){v+=a*vnoise(p);p=p*2.03+vec2(17.1,31.7);a*=0.5;}return v;}`
const VIEW_VERT = `varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPos;
void main(){
vUv=uv;
vec4 mv=modelViewMatrix*vec4(position,1.0);
vViewPos=-mv.xyz;
vNormalView=normalize(normalMatrix*normal);
gl_Position=projectionMatrix*mv;
}`
const BEAM_VERT = `varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPos;
varying vec3 vAxisView;
void main(){
vUv=uv;
vec4 mv=modelViewMatrix*vec4(position,1.0);
vViewPos=-mv.xyz;
vNormalView=normalize(normalMatrix*normal);
vAxisView=normalize((modelViewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz);
gl_Position=projectionMatrix*mv;
}`
const BEAM_INST_VERT = `uniform float uRadiusScale;
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPos;
varying vec3 vAxisView;
void main(){
vUv=uv;
vec3 localPos=vec3(position.x*uRadiusScale,position.y,position.z*uRadiusScale);
vec4 mv=modelViewMatrix*instanceMatrix*vec4(localPos,1.0);
vViewPos=-mv.xyz;
vNormalView=normalize(normalMatrix*(mat3(instanceMatrix)*normal));
vAxisView=normalize((modelViewMatrix*instanceMatrix*vec4(0.0,1.0,0.0,0.0)).xyz);
gl_Position=projectionMatrix*mv;
}`
const UV_VERT = `varying vec2 vUv;
void main(){
vUv=uv;
gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`
const PLASMA_FRAG = `uniform float uTime;
uniform vec3 uCore;
uniform vec3 uGlow;
uniform float uBoost;
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPos;
${NOISE_GLSL}
void main(){
vec3 vDir=normalize(vViewPos);
float ndv=clamp(abs(dot(normalize(vNormalView),vDir)),0.0,1.0);
float n1=fbm(vUv*vec2(5.0,3.5)+vec2(uTime*3.0,-uTime*2.0));
float n2=fbm(vUv*vec2(8.0,6.0)-vec2(uTime*3.8,uTime*2.4));
float plasma=n1*0.6+n2*0.4;
float center=pow(ndv,1.9);
float halo=pow(ndv,0.75);
vec3 col=mix(uGlow,uCore,smoothstep(0.28,0.85,center+plasma*0.36));
float energy=uBoost*(0.52+plasma*0.45+center*0.72);
vec3 outCol=min(col*energy,vec3(1.85));
float alpha=smoothstep(0.08,0.68,halo+plasma*0.26);
gl_FragColor=vec4(outCol,alpha*0.92);
}`
const BEAM_FRAG = `uniform float uTime;
uniform float uOpacity;
uniform float uLength;
uniform float uSpeed;
uniform vec3 uCore;
uniform vec3 uGlow;
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPos;
varying vec3 vAxisView;
${NOISE_GLSL}
void main(){
vec3 vDir=normalize(vViewPos);
vec3 axis=normalize(vAxisView);
vec3 perpDir=vDir-axis*dot(vDir,axis);
float perpLen=length(perpDir);
vec3 nView=normalize(vNormalView);
vec3 radialView=perpLen>0.0001?perpDir/perpLen:nView;
float ndv=clamp(abs(dot(nView,radialView)),0.0,1.0);
float n1=fbm(vec2(vUv.x*3.0,vUv.y*uLength*0.45-uTime*uSpeed));
float n2=fbm(vec2(vUv.x*6.0+2.1,vUv.y*uLength*0.85-uTime*uSpeed*1.4));
float turb=n1*0.6+n2*0.4;
float core=pow(ndv,3.6);
float sheath=pow(ndv,1.35)*(0.48+turb*0.72);
float cap=smoothstep(0.0,0.05,vUv.y)*smoothstep(1.0,0.95,vUv.y);
vec3 col=min(uGlow*(sheath*1.4)+uCore*(core*2.2),vec3(2.15));
float alpha=clamp((sheath*0.74+core)*cap*uOpacity,0.0,0.94);
gl_FragColor=vec4(col*cap*uOpacity,alpha);
}`
const DOME_FRAG = `uniform float uTime;
uniform float uOpacity;
uniform vec3 uCore;
uniform vec3 uGlow;
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPos;
${NOISE_GLSL}
void main(){
vec3 vDir=normalize(vViewPos);
float ndv=clamp(abs(dot(normalize(vNormalView),vDir)),0.0,1.0);
float fres=pow(max(0.0,1.0-ndv),2.2);
float n1=fbm(vUv*vec2(7.0,4.5)+vec2(uTime*1.2,-uTime*2.1));
float n2=fbm(vUv*vec2(12.0,8.0)-vec2(uTime*1.6,uTime*1.0));
float wave=smoothstep(0.42,0.88,n1*0.65+n2*0.35);
float rimBand=smoothstep(0.0,0.14,vUv.y)*smoothstep(1.0,0.88,vUv.y);
float energy=(fres*1.35+wave*0.58)*rimBand;
vec3 col=mix(uGlow,uCore,clamp(fres*0.65+wave*0.35,0.0,1.0));
vec3 outCol=min(col*(0.85+energy*1.25)*uOpacity,vec3(1.65));
gl_FragColor=vec4(outCol,clamp(energy*uOpacity*0.85,0.0,0.85));
}`
const SHOCKWAVE_FRAG = `uniform float uTime;
uniform float uProgress;
uniform vec3 uCore;
uniform vec3 uGlow;
varying vec2 vUv;
${NOISE_GLSL}
void main(){
vec2 p=vUv*2.0-1.0;
float r=length(p);
float a=atan(p.y,p.x);
float n=fbm(vec2(a*3.5,r*7.5-uTime*5.2));
float front=mix(0.06,0.95,uProgress);
float ring1=exp(-pow((r-front)*14.0,2.0));
float ring2=exp(-pow((r-front*0.64)*13.0,2.0))*0.68;
float rays=smoothstep(0.28,0.82,n)*exp(-pow((r-front*0.8)*4.8,2.0))*0.78;
float centerGlow=exp(-r*r*4.5)*pow(max(0.0,1.0-uProgress*1.45),1.6)*0.9;
float fade=pow(max(0.0,1.0-uProgress),1.25);
float edgeMask=smoothstep(1.0,0.84,r);
float intensity=(ring1*1.45+ring2+rays+centerGlow)*fade*edgeMask;
vec3 col=mix(uGlow,uCore,clamp(ring1*0.85+centerGlow*0.7,0.0,1.0));
gl_FragColor=vec4(min(col*(intensity*2.1),vec3(2.2)),clamp(intensity*0.92,0.0,0.94));
}`
const VORTEX_FRAG = `uniform float uTime;
uniform float uOpacity;
uniform float uSpin;
uniform vec3 uCore;
uniform vec3 uGlow;
varying vec2 vUv;
${NOISE_GLSL}
void main(){
vec2 p=vUv*2.0-1.0;
float r=length(p);
float a=atan(p.y,p.x);
float swirl=a+r*4.0-uTime*uSpin;
float n=fbm(vec2(cos(swirl)*2.2+uTime*0.8,sin(swirl)*2.2-uTime*0.8)+p*2.6);
float outerRing=exp(-pow((r-0.84)*16.0,2.0))*(0.7+0.3*sin(a*6.0+uTime*3.0));
float innerRing=exp(-pow((r-0.46)*18.0,2.0))*(0.65+0.35*cos(a*12.0-uTime*4.0));
float pool=exp(-r*r*3.0)*(0.25+n*0.62);
float sparks=smoothstep(0.62,0.92,n)*smoothstep(0.95,0.2,r)*0.55;
float edgeMask=smoothstep(1.0,0.86,r);
float lum=(outerRing*1.05+innerRing*0.72+pool+sparks)*edgeMask;
vec3 col=mix(uGlow,uCore,clamp(outerRing*0.65+innerRing*0.45+sparks*0.4,0.0,1.0));
gl_FragColor=vec4(min(col*(lum*1.42)*uOpacity,vec3(1.7)),clamp(lum*uOpacity*0.85,0.0,0.85));
}`
const FLAME_FRAG = `uniform float uTime;
uniform float uSeed;
uniform vec3 uCore;
uniform vec3 uGlow;
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPos;
${NOISE_GLSL}
void main(){
vec3 vDir=normalize(vViewPos);
float ndv=clamp(abs(dot(normalize(vNormalView),vDir)),0.0,1.0);
float n=fbm(vec2(vUv.x*3.5+uSeed,vUv.y*3.2-uTime*5.0));
float taper=smoothstep(1.0,0.08,vUv.y);
float body=pow(ndv,1.15)*taper*(0.45+n*1.05);
float baseFade=smoothstep(0.0,0.18,vUv.y);
float tipCut=smoothstep(0.2,0.7,body*baseFade);
vec3 col=mix(uGlow,uCore,smoothstep(0.3,0.88,ndv*taper+n*0.25));
gl_FragColor=vec4(min(col*(tipCut*1.8),vec3(1.75)),tipCut*0.9);
}`
export class VfxSystem {
    private scene: THREE.Scene
    readonly sharedTime: { value: number }
    readonly glowTex: THREE.CanvasTexture
    readonly smokeTex: THREE.CanvasTexture
    private sprites: SpriteParticle[]
    private effects: TimedEffect[]
    private lightPool: PooledFlashLight[]
    private unitCylGeo: THREE.CylinderGeometry
    private sphereGeo: THREE.SphereGeometry
    private domeGeo: THREE.SphereGeometry
    private planeGeo: THREE.PlaneGeometry
    constructor(scene: THREE.Scene) {
        this.scene = scene
        this.sharedTime = { value: 0 }
        this.glowTex = this.createOpticalGlowTexture()
        this.smokeTex = this.createSmokeTexture()
        this.sprites = []
        this.effects = []
        this.lightPool = []
        this.unitCylGeo = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true)
        this.sphereGeo = new THREE.SphereGeometry(1, 20, 20)
        this.domeGeo = new THREE.SphereGeometry(1, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52)
        this.planeGeo = new THREE.PlaneGeometry(1, 1)
        for (let i = 0; i < FLASH_POOL_SIZE; i++) {
            const light = new THREE.PointLight(0xffffff, 0, 1)
            light.position.set(0, -100, 0)
            this.scene.add(light)
            this.lightPool.push({ light, active: false, age: 0, maxAge: 1, peak: 0 })
        }
    }
    private pushEffect(ef: TimedEffect): void {
        while (this.effects.length >= MAX_EFFECTS) {
            const oldest = this.effects.shift()!
            this.scene.remove(oldest.object)
            oldest.onDispose()
        }
        this.effects.push(ef)
    }
    prewarm(renderer: THREE.WebGLRenderer, camera: THREE.Camera, target: THREE.WebGLRenderTarget | null): void {
        const group = new THREE.Group()
        group.position.set(0, -40, 0)
        group.scale.setScalar(0.01)
        const mats: THREE.Material[] = []
        const plasmaMat = this.createPlasmaMaterial('fire', 1.55)
        mats.push(plasmaMat)
        group.add(new THREE.Mesh(this.sphereGeo, plasmaMat))
        const shieldMat = this.createShieldMaterial('ice')
        mats.push(shieldMat)
        group.add(new THREE.Mesh(this.domeGeo, shieldMat))
        const vortexMat = this.createVortexMaterial('arcane', 0.78, 2.2)
        mats.push(vortexMat)
        group.add(new THREE.Mesh(this.planeGeo, vortexMat))
        const flameMat = this.createTorchFlameMaterial(0)
        mats.push(flameMat)
        group.add(new THREE.Mesh(this.unitCylGeo, flameMat))
        const beamMat = new THREE.ShaderMaterial({
            vertexShader: BEAM_VERT,
            fragmentShader: BEAM_FRAG,
            uniforms: {
                uTime: this.sharedTime,
                uOpacity: { value: 0.9 },
                uLength: { value: 8.0 },
                uSpeed: { value: 11.0 },
                uCore: { value: new THREE.Color(0xffffff) },
                uGlow: { value: new THREE.Color(0x52dcff) }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        })
        mats.push(beamMat)
        group.add(new THREE.Mesh(this.unitCylGeo, beamMat))
        const waveMat = new THREE.ShaderMaterial({
            vertexShader: UV_VERT,
            fragmentShader: SHOCKWAVE_FRAG,
            uniforms: {
                uTime: this.sharedTime,
                uProgress: { value: 0.5 },
                uCore: { value: new THREE.Color(0xffffff) },
                uGlow: { value: new THREE.Color(0xff5a1f) }
            },
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending
        })
        mats.push(waveMat)
        group.add(new THREE.Mesh(this.planeGeo, waveMat))
        const boltMat = new THREE.MeshBasicMaterial({
            color: this.hdrColor(0xffffff, 2.0),
            transparent: true,
            opacity: 1,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            toneMapped: false
        })
        mats.push(boltMat)
        group.add(new THREE.Mesh(this.planeGeo, boltMat))
        const glowSpMat = new THREE.SpriteMaterial({
            map: this.glowTex,
            color: this.hdrColor(0xffffff, 1.5),
            transparent: true,
            opacity: 0.8,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false
        })
        mats.push(glowSpMat)
        group.add(new THREE.Sprite(glowSpMat))
        const smokeSpMat = new THREE.SpriteMaterial({
            map: this.smokeTex,
            color: new THREE.Color(0x382824),
            transparent: true,
            opacity: 0.3,
            depthWrite: false,
            blending: THREE.NormalBlending,
            toneMapped: true
        })
        mats.push(smokeSpMat)
        group.add(new THREE.Sprite(smokeSpMat))
        this.scene.add(group)
        const prevTarget = renderer.getRenderTarget()
        renderer.setRenderTarget(target)
        renderer.compile(this.scene, camera)
        renderer.setRenderTarget(prevTarget)
        this.scene.remove(group)
        for (const m of mats) m.dispose()
    }
    private createOpticalGlowTexture(): THREE.CanvasTexture {
        const size = 128
        const c = document.createElement('canvas')
        c.width = size
        c.height = size
        const ctx = c.getContext('2d')!
        const img = ctx.createImageData(size, size)
        const d = img.data
        const half = size * 0.5
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const dx = (x - half) / half
                const dy = (y - half) / half
                const r2 = dx * dx + dy * dy
                const r = Math.sqrt(r2)
                const core = Math.exp(-r2 * 26.0)
                const halo = Math.exp(-r2 * 5.8) * 0.5
                const flareX = Math.exp(-Math.abs(dy) * 20.0) * Math.exp(-r * 4.2) * 0.22
                const flareY = Math.exp(-Math.abs(dx) * 20.0) * Math.exp(-r * 4.2) * 0.22
                const edge = Math.max(0, 1 - r)
                const v = Math.min(1, (core + halo + flareX + flareY) * Math.min(1, edge * 3.5))
                const idx = (y * size + x) * 4
                d[idx] = 255
                d[idx + 1] = 255
                d[idx + 2] = 255
                d[idx + 3] = Math.round(v * 255)
            }
        }
        ctx.putImageData(img, 0, 0)
        const tex = new THREE.CanvasTexture(c)
        tex.needsUpdate = true
        return tex
    }
    private createSmokeTexture(): THREE.CanvasTexture {
        const c = document.createElement('canvas')
        c.width = 128
        c.height = 128
        const ctx = c.getContext('2d')!
        const puffs = [
            [64, 64, 48, 0.42],
            [46, 56, 34, 0.28],
            [82, 58, 32, 0.26],
            [58, 80, 34, 0.28],
            [74, 72, 30, 0.24]
        ]
        for (const [x, y, r, a] of puffs) {
            const grad = ctx.createRadialGradient(x, y, 2, x, y, r)
            grad.addColorStop(0, `rgba(255,255,255,${a})`)
            grad.addColorStop(0.55, `rgba(255,255,255,${a * 0.4})`)
            grad.addColorStop(1, 'rgba(255,255,255,0)')
            ctx.fillStyle = grad
            ctx.fillRect(0, 0, 128, 128)
        }
        const tex = new THREE.CanvasTexture(c)
        tex.needsUpdate = true
        return tex
    }
    hdrColor(hex: number, mult: number): THREE.Color {
        return new THREE.Color(hex).multiplyScalar(mult)
    }
    createPlasmaMaterial(fusion: FusionType, boost = 1.45): THREE.ShaderMaterial {
        const pal = FUSION_PALETTE[fusion]
        return new THREE.ShaderMaterial({
            vertexShader: VIEW_VERT,
            fragmentShader: PLASMA_FRAG,
            uniforms: {
                uTime: this.sharedTime,
                uCore: { value: new THREE.Color(pal.core) },
                uGlow: { value: new THREE.Color(pal.glow) },
                uBoost: { value: boost }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        })
    }
    createShieldMaterial(fusion: FusionType): THREE.ShaderMaterial {
        const pal = FUSION_PALETTE[fusion]
        return new THREE.ShaderMaterial({
            vertexShader: VIEW_VERT,
            fragmentShader: DOME_FRAG,
            uniforms: {
                uTime: this.sharedTime,
                uOpacity: { value: 0.65 },
                uCore: { value: new THREE.Color(pal.core) },
                uGlow: { value: new THREE.Color(pal.glow) }
            },
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending
        })
    }
    createVortexMaterial(fusion: FusionType, opacity = 0.78, spin = 2.2): THREE.ShaderMaterial {
        const pal = FUSION_PALETTE[fusion]
        return new THREE.ShaderMaterial({
            vertexShader: UV_VERT,
            fragmentShader: VORTEX_FRAG,
            uniforms: {
                uTime: this.sharedTime,
                uOpacity: { value: opacity },
                uSpin: { value: spin },
                uCore: { value: new THREE.Color(pal.core) },
                uGlow: { value: new THREE.Color(pal.glow) }
            },
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending
        })
    }
    createTorchFlameMaterial(seed: number): THREE.ShaderMaterial {
        return new THREE.ShaderMaterial({
            vertexShader: VIEW_VERT,
            fragmentShader: FLAME_FRAG,
            uniforms: {
                uTime: this.sharedTime,
                uSeed: { value: seed },
                uCore: { value: new THREE.Color(0xfff0c4) },
                uGlow: { value: new THREE.Color(0xe85a18) }
            },
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending
        })
    }
    createReticleMaterial(): THREE.ShaderMaterial {
        return new THREE.ShaderMaterial({
            vertexShader: UV_VERT,
            fragmentShader: VORTEX_FRAG,
            uniforms: {
                uTime: this.sharedTime,
                uOpacity: { value: 0.62 },
                uSpin: { value: 1.5 },
                uCore: { value: new THREE.Color(0xfff2cc) },
                uGlow: { value: new THREE.Color(0xd99e3e) }
            },
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending
        })
    }
    createBoltVisual(fusion: FusionType, scale: number): { group: THREE.Group; mats: THREE.Material[] } {
        const pal = FUSION_PALETTE[fusion]
        const group = new THREE.Group()
        const plasmaMat = this.createPlasmaMaterial(fusion, 1.55)
        const plasmaSphere = new THREE.Mesh(this.sphereGeo, plasmaMat)
        plasmaSphere.scale.setScalar(0.35 * scale)
        group.add(plasmaSphere)
        const haloMat = new THREE.SpriteMaterial({
            map: this.glowTex,
            color: this.hdrColor(pal.glow, 1.35),
            transparent: true,
            opacity: 0.72,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false
        })
        const halo = new THREE.Sprite(haloMat)
        halo.scale.setScalar(1.55 * scale)
        group.add(halo)
        const flareMat = new THREE.SpriteMaterial({
            map: this.glowTex,
            color: this.hdrColor(pal.core, 1.65),
            transparent: true,
            opacity: 0.78,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false
        })
        const flare = new THREE.Sprite(flareMat)
        flare.scale.setScalar(0.75 * scale)
        group.add(flare)
        return { group, mats: [plasmaMat, haloMat, flareMat] }
    }
    createEnemyBoltVisual(): { group: THREE.Group; mats: THREE.Material[] } {
        const group = new THREE.Group()
        const mat = new THREE.ShaderMaterial({
            vertexShader: VIEW_VERT,
            fragmentShader: PLASMA_FRAG,
            uniforms: {
                uTime: this.sharedTime,
                uCore: { value: new THREE.Color(0xffc2d6) },
                uGlow: { value: new THREE.Color(0xd91c68) },
                uBoost: { value: 1.55 }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        })
        const sphere = new THREE.Mesh(this.sphereGeo, mat)
        sphere.scale.setScalar(0.32)
        group.add(sphere)
        const haloMat = new THREE.SpriteMaterial({
            map: this.glowTex,
            color: this.hdrColor(0xe62472, 1.35),
            transparent: true,
            opacity: 0.75,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false
        })
        const halo = new THREE.Sprite(haloMat)
        halo.scale.setScalar(1.35)
        group.add(halo)
        return { group, mats: [mat, haloMat] }
    }
    spawnTelegraph(sx: number, sz: number, angle: number, length: number, width: number, duration: number, colorHex = 0xff4038): void {
        const mat = new THREE.MeshBasicMaterial({
            color: this.hdrColor(colorHex, 1.35),
            transparent: true,
            opacity: 0.42,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            toneMapped: false
        })
        const mesh = new THREE.Mesh(this.planeGeo, mat)
        mesh.rotation.x = -Math.PI / 2
        mesh.rotation.z = -angle
        mesh.position.set(sx + Math.cos(angle) * (length * 0.5), 0.06, sz + Math.sin(angle) * (length * 0.5))
        mesh.scale.set(length, width, 1)
        this.scene.add(mesh)
        this.pushEffect({
            object: mesh,
            age: 0,
            maxAge: duration,
            onUpdate: (p) => {
                const pulse = 0.7 + Math.sin(p * 26) * 0.3
                mat.opacity = (0.28 + p * 0.34) * pulse
            },
            onDispose: () => {
                mat.dispose()
            }
        })
    }
    emitSprite(opts: {
        x: number
        y: number
        z: number
        vx: number
        vy: number
        vz: number
        color: number
        hdr?: number
        smoke?: boolean
        startScale: number
        endScale: number
        life: number
        opacity?: number
        drag?: number
        gravity?: number
    }): void {
        if (this.sprites.length >= 340) {
            const oldest = this.sprites.shift()!
            this.scene.remove(oldest.sprite)
            oldest.sprite.material.dispose()
        }
        const mat = new THREE.SpriteMaterial({
            map: opts.smoke ? this.smokeTex : this.glowTex,
            color: opts.hdr ? this.hdrColor(opts.color, opts.hdr) : new THREE.Color(opts.color),
            transparent: true,
            opacity: opts.opacity ?? 0.68,
            depthWrite: false,
            blending: opts.smoke ? THREE.NormalBlending : THREE.AdditiveBlending,
            toneMapped: Boolean(opts.smoke)
        })
        const sprite = new THREE.Sprite(mat)
        sprite.position.set(opts.x, opts.y, opts.z)
        sprite.scale.setScalar(opts.startScale)
        this.scene.add(sprite)
        this.sprites.push({
            sprite,
            vx: opts.vx,
            vy: opts.vy,
            vz: opts.vz,
            drag: opts.drag ?? 2.3,
            gravity: opts.gravity ?? 0,
            age: 0,
            maxAge: opts.life,
            startScale: opts.startScale,
            endScale: opts.endScale,
            baseOpacity: opts.opacity ?? 0.68,
            spin: (Math.random() - 0.5) * 3.2
        })
    }
    emitElementalBurst(x: number, y: number, z: number, fusion: FusionType, count: number, spread = 1): void {
        const pal = FUSION_PALETTE[fusion]
        this.emitSprite({
            x,
            y,
            z,
            vx: 0,
            vy: 0.2,
            vz: 0,
            color: pal.core,
            hdr: 1.7,
            startScale: 1.45 * spread,
            endScale: 0.15,
            life: 0.16,
            opacity: 0.72
        })
        const capped = Math.min(18, count)
        for (let i = 0; i < capped; i++) {
            const ang = Math.random() * Math.PI * 2
            const spd = (1.5 + Math.random() * 4.8) * spread
            const isCore = i % 3 === 0
            this.emitSprite({
                x: x + (Math.random() - 0.5) * 0.22,
                y: y + (Math.random() - 0.5) * 0.18,
                z: z + (Math.random() - 0.5) * 0.22,
                vx: Math.cos(ang) * spd,
                vy: 0.8 + Math.random() * 3.0 * spread,
                vz: Math.sin(ang) * spd,
                color: isCore ? pal.core : pal.glow,
                hdr: isCore ? 1.65 : 1.35,
                startScale: (0.4 + Math.random() * 0.52) * spread,
                endScale: 0.04,
                life: 0.22 + Math.random() * 0.34,
                opacity: 0.68,
                drag: 2.8,
                gravity: fusion === 'water' || fusion === 'lava' ? 7.0 : -1.0
            })
        }
        const smokeCount = Math.max(2, Math.floor(capped * 0.35))
        for (let i = 0; i < smokeCount; i++) {
            const ang = Math.random() * Math.PI * 2
            const spd = (0.4 + Math.random() * 1.5) * spread
            this.emitSprite({
                x,
                y: y + 0.12,
                z,
                vx: Math.cos(ang) * spd,
                vy: 0.75 + Math.random() * 1.3,
                vz: Math.sin(ang) * spd,
                color: pal.smoke,
                smoke: true,
                startScale: 0.55 * spread,
                endScale: (1.6 + Math.random() * 0.8) * spread,
                life: 0.48 + Math.random() * 0.4,
                opacity: fusion === 'steam' || fusion === 'ice' ? 0.38 : 0.28,
                drag: 1.5,
                gravity: -0.5
            })
        }
    }
    spawnFlash(x: number, y: number, z: number, color: number, peak: number, distance: number, duration: number): void {
        let slot = this.lightPool.find((s) => !s.active)
        if (!slot) {
            slot = this.lightPool[0]
            let bestProgress = slot.age / slot.maxAge
            for (let i = 1; i < this.lightPool.length; i++) {
                const cand = this.lightPool[i]
                const prog = cand.age / cand.maxAge
                if (prog > bestProgress) {
                    bestProgress = prog
                    slot = cand
                }
            }
        }
        slot.active = true
        slot.age = 0
        slot.maxAge = Math.max(0.05, duration)
        slot.peak = peak
        slot.light.color.setHex(color)
        slot.light.distance = distance
        slot.light.intensity = peak
        slot.light.position.set(x, y, z)
    }
    spawnBeam(sx: number, sz: number, ex: number, ez: number, fusion: FusionType, widthScale: number): void {
        const pal = FUSION_PALETTE[fusion]
        const group = new THREE.Group()
        const a = new THREE.Vector3(sx, 1.05, sz)
        const b = new THREE.Vector3(ex, 1.05, ez)
        const dir = b.clone().sub(a)
        const len = Math.max(0.5, dir.length())
        const mid = a.clone().add(b).multiplyScalar(0.5)
        const quat = new THREE.Quaternion().setFromUnitVectors(UP_AXIS, dir.clone().normalize())
        const baseR = 0.38 * widthScale
        const beamMat = new THREE.ShaderMaterial({
            vertexShader: BEAM_VERT,
            fragmentShader: BEAM_FRAG,
            uniforms: {
                uTime: this.sharedTime,
                uOpacity: { value: 0.94 },
                uLength: { value: len },
                uSpeed: { value: 11.0 },
                uCore: { value: new THREE.Color(pal.core) },
                uGlow: { value: new THREE.Color(pal.glow) }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        })
        const beamMesh = new THREE.Mesh(this.unitCylGeo, beamMat)
        beamMesh.position.copy(mid)
        beamMesh.quaternion.copy(quat)
        beamMesh.scale.set(baseR, len, baseR)
        group.add(beamMesh)
        const auraMat = new THREE.ShaderMaterial({
            vertexShader: BEAM_VERT,
            fragmentShader: BEAM_FRAG,
            uniforms: {
                uTime: this.sharedTime,
                uOpacity: { value: 0.36 },
                uLength: { value: len },
                uSpeed: { value: 7.0 },
                uCore: { value: new THREE.Color(pal.glow) },
                uGlow: { value: new THREE.Color(pal.glow) }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        })
        const auraMesh = new THREE.Mesh(this.unitCylGeo, auraMat)
        auraMesh.position.copy(mid)
        auraMesh.quaternion.copy(quat)
        auraMesh.scale.set(baseR * 1.95, len, baseR * 1.95)
        group.add(auraMesh)
        const muzzleMat = new THREE.SpriteMaterial({
            map: this.glowTex,
            color: this.hdrColor(pal.core, 1.6),
            transparent: true,
            opacity: 0.78,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false
        })
        const muzzle = new THREE.Sprite(muzzleMat)
        muzzle.position.copy(a)
        muzzle.scale.setScalar(1.9 * widthScale)
        group.add(muzzle)
        const endFlare = new THREE.Sprite(muzzleMat)
        endFlare.position.copy(b)
        endFlare.scale.setScalar(2.4 * widthScale)
        group.add(endFlare)
        this.scene.add(group)
        this.spawnFlash(sx, 1.4, sz, pal.light, 3.6, 13, 0.3)
        this.spawnFlash(mid.x, 1.4, mid.z, pal.light, 3.2, 13, 0.3)
        this.spawnFlash(ex, 1.4, ez, pal.light, 4.4, 15, 0.34)
        this.emitElementalBurst(sx, 1.05, sz, fusion, 6, 0.7)
        this.emitElementalBurst(ex, 1.05, ez, fusion, 12, 1.1)
        this.pushEffect({
            object: group,
            age: 0,
            maxAge: 0.36,
            onUpdate: (p) => {
                const pulse = 1 + Math.sin(p * 40) * 0.12
                const fade = Math.max(0, 1 - p * p)
                beamMat.uniforms.uOpacity.value = fade * 0.94
                auraMat.uniforms.uOpacity.value = fade * 0.36
                muzzleMat.opacity = fade * 0.78
                beamMesh.scale.set(baseR * (0.65 + fade * 0.45) * pulse, len, baseR * (0.65 + fade * 0.45) * pulse)
                auraMesh.scale.set(baseR * (1.95 + p * 0.65), len, baseR * (1.95 + p * 0.65))
            },
            onDispose: () => {
                beamMat.dispose()
                auraMat.dispose()
                muzzleMat.dispose()
            }
        })
    }
    spawnBeamSalvo(sx: number, sz: number, ends: Array<{ ex: number; ez: number }>, fusion: FusionType, widthScale: number): void {
        const count = ends.length
        if (count === 0) return
        const pal = FUSION_PALETTE[fusion]
        const group = new THREE.Group()
        const baseR = 0.22 * widthScale
        const a = new THREE.Vector3(sx, 1.05, sz)
        const b = new THREE.Vector3()
        const dir = new THREE.Vector3()
        const mid = new THREE.Vector3()
        const quat = new THREE.Quaternion()
        const scale = new THREE.Vector3()
        const mat4 = new THREE.Matrix4()
        let totalLen = 0
        const beamMat = new THREE.ShaderMaterial({
            vertexShader: BEAM_INST_VERT,
            fragmentShader: BEAM_FRAG,
            uniforms: {
                uTime: this.sharedTime,
                uOpacity: { value: 0.72 },
                uLength: { value: 24.0 },
                uSpeed: { value: 11.0 },
                uRadiusScale: { value: 1.0 },
                uCore: { value: new THREE.Color(pal.core) },
                uGlow: { value: new THREE.Color(pal.glow) }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        })
        const auraMat = new THREE.ShaderMaterial({
            vertexShader: BEAM_INST_VERT,
            fragmentShader: BEAM_FRAG,
            uniforms: {
                uTime: this.sharedTime,
                uOpacity: { value: 0.22 },
                uLength: { value: 24.0 },
                uSpeed: { value: 7.0 },
                uRadiusScale: { value: 1.95 },
                uCore: { value: new THREE.Color(pal.glow) },
                uGlow: { value: new THREE.Color(pal.glow) }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        })
        const beamInst = new THREE.InstancedMesh(this.unitCylGeo, beamMat, count)
        const auraInst = new THREE.InstancedMesh(this.unitCylGeo, auraMat, count)
        beamInst.frustumCulled = false
        auraInst.frustumCulled = false
        for (let i = 0; i < count; i++) {
            b.set(ends[i].ex, 1.05, ends[i].ez)
            dir.subVectors(b, a)
            const len = Math.max(0.5, dir.length())
            totalLen += len
            mid.addVectors(a, b).multiplyScalar(0.5)
            quat.setFromUnitVectors(UP_AXIS, dir.multiplyScalar(1 / len))
            scale.set(baseR, len, baseR)
            mat4.compose(mid, quat, scale)
            beamInst.setMatrixAt(i, mat4)
            auraInst.setMatrixAt(i, mat4)
        }
        beamInst.instanceMatrix.needsUpdate = true
        auraInst.instanceMatrix.needsUpdate = true
        const avgLen = totalLen / count
        beamMat.uniforms.uLength.value = avgLen
        auraMat.uniforms.uLength.value = avgLen
        group.add(beamInst, auraInst)
        const muzzleMat = new THREE.SpriteMaterial({
            map: this.glowTex,
            color: this.hdrColor(pal.core, 1.65),
            transparent: true,
            opacity: 0.85,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false
        })
        const muzzle = new THREE.Sprite(muzzleMat)
        muzzle.position.copy(a)
        muzzle.scale.setScalar(3.2 * widthScale)
        group.add(muzzle)
        this.scene.add(group)
        this.spawnFlash(sx, 1.5, sz, pal.light, 5.2, 22, 0.3)
        this.pushEffect({
            object: group,
            age: 0,
            maxAge: 0.28,
            onUpdate: (p) => {
                const pulse = 1 + Math.sin(p * 40) * 0.12
                const fade = Math.max(0, 1 - p * p)
                beamMat.uniforms.uOpacity.value = fade * 0.72
                auraMat.uniforms.uOpacity.value = fade * 0.22
                muzzleMat.opacity = fade * 0.85
                beamMat.uniforms.uRadiusScale.value = (0.65 + fade * 0.45) * pulse
                auraMat.uniforms.uRadiusScale.value = 1.95 + p * 0.65
            },
            onDispose: () => {
                beamInst.dispose()
                auraInst.dispose()
                beamMat.dispose()
                auraMat.dispose()
                muzzleMat.dispose()
            }
        })
    }
    private subdivideBolt(start: THREE.Vector3, end: THREE.Vector3, levels: number, amp: number): THREE.Vector3[] {
        let pts: THREE.Vector3[] = [start.clone(), end.clone()]
        let curAmp = amp
        const dir = new THREE.Vector3()
        const up = new THREE.Vector3()
        const perp1 = new THREE.Vector3()
        const perp2 = new THREE.Vector3()
        for (let lv = 0; lv < levels; lv++) {
            const next: THREE.Vector3[] = [pts[0]]
            for (let i = 0; i < pts.length - 1; i++) {
                const a = pts[i]
                const b = pts[i + 1]
                const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5)
                dir.subVectors(b, a)
                if (dir.lengthSq() > 0.0001) {
                    dir.normalize()
                    up.set(Math.abs(dir.y) > 0.85 ? 1 : 0, Math.abs(dir.y) > 0.85 ? 0 : 1, 0)
                    perp1.crossVectors(dir, up).normalize()
                    perp2.crossVectors(dir, perp1).normalize()
                    const s1 = (Math.random() * 2 - 1) * curAmp
                    const s2 = (Math.random() * 2 - 1) * curAmp * 0.55
                    mid.addScaledVector(perp1, s1)
                    mid.addScaledVector(perp2, s2)
                }
                next.push(mid, b)
            }
            pts = next
            curAmp *= 0.52
        }
        return pts
    }
    private buildLightningFrameStrands(start: THREE.Vector3, end: THREE.Vector3, thickness: number): BoltStrand[] {
        const dist = Math.max(0.6, start.distanceTo(end))
        const levels = dist > 7 ? 4 : 3
        const amp = Math.min(1.15, dist * 0.16)
        const mainPts = this.subdivideBolt(start, end, levels, amp)
        const strands: BoltStrand[] = [{ pts: mainPts, widthStart: thickness, widthEnd: thickness * 0.82 }]
        const mainDir = new THREE.Vector3().subVectors(end, start).normalize()
        const up = new THREE.Vector3(Math.abs(mainDir.y) > 0.85 ? 1 : 0, Math.abs(mainDir.y) > 0.85 ? 0 : 1, 0)
        const side1 = new THREE.Vector3().crossVectors(mainDir, up).normalize()
        const side2 = new THREE.Vector3().crossVectors(mainDir, side1).normalize()
        const branchCount = dist > 4.5 ? 3 : 2
        for (let b = 0; b < branchCount; b++) {
            const minIdx = Math.max(1, Math.floor(mainPts.length * 0.2))
            const maxIdx = Math.max(minIdx + 1, Math.floor(mainPts.length * 0.78))
            const idx = minIdx + Math.floor(Math.random() * (maxIdx - minIdx))
            const origin = mainPts[idx]
            const bLen = dist * (0.22 + Math.random() * 0.2)
            const sign = b % 2 === 0 ? 1 : -1
            const bDir = mainDir.clone()
                .multiplyScalar(0.55 + Math.random() * 0.35)
                .addScaledVector(side1, sign * (0.45 + Math.random() * 0.45))
                .addScaledVector(side2, (Math.random() - 0.5) * 0.4)
                .normalize()
            const tip = origin.clone().addScaledVector(bDir, bLen)
            const bPts = this.subdivideBolt(origin, tip, 2, bLen * 0.22)
            strands.push({ pts: bPts, widthStart: thickness * 0.58, widthEnd: thickness * 0.12 })
        }
        return strands
    }
    private buildRibbonGeometry(strands: BoltStrand[], widthMult: number): THREE.BufferGeometry {
        const positions: number[] = []
        const dir = new THREE.Vector3()
        const up = new THREE.Vector3()
        const s1 = new THREE.Vector3()
        const s2 = new THREE.Vector3()
        const a = new THREE.Vector3()
        const b = new THREE.Vector3()
        const pushQuad = (p0: THREE.Vector3, p1: THREE.Vector3, axis: THREE.Vector3, w0: number, w1: number): void => {
            const ax0 = p0.x - axis.x * w0
            const ay0 = p0.y - axis.y * w0
            const az0 = p0.z - axis.z * w0
            const bx0 = p0.x + axis.x * w0
            const by0 = p0.y + axis.y * w0
            const bz0 = p0.z + axis.z * w0
            const ax1 = p1.x - axis.x * w1
            const ay1 = p1.y - axis.y * w1
            const az1 = p1.z - axis.z * w1
            const bx1 = p1.x + axis.x * w1
            const by1 = p1.y + axis.y * w1
            const bz1 = p1.z + axis.z * w1
            positions.push(ax0, ay0, az0, bx0, by0, bz0, bx1, by1, bz1)
            positions.push(ax0, ay0, az0, bx1, by1, bz1, ax1, ay1, az1)
        }
        for (const st of strands) {
            const segs = st.pts.length - 1
            if (segs < 1) continue
            for (let i = 0; i < segs; i++) {
                const p0 = st.pts[i]
                const p1 = st.pts[i + 1]
                dir.subVectors(p1, p0)
                const segLen = dir.length()
                if (segLen < 0.001) continue
                dir.multiplyScalar(1 / segLen)
                up.set(Math.abs(dir.y) > 0.85 ? 1 : 0, Math.abs(dir.y) > 0.85 ? 0 : 1, 0)
                s1.crossVectors(dir, up).normalize()
                s2.crossVectors(dir, s1).normalize()
                const t0 = i / segs
                const t1 = (i + 1) / segs
                const w0 = (st.widthStart + (st.widthEnd - st.widthStart) * t0) * widthMult
                const w1 = (st.widthStart + (st.widthEnd - st.widthStart) * t1) * widthMult
                const pad0 = i > 0 ? Math.min(segLen * 0.25, w0 * 0.55) : 0
                const pad1 = i < segs - 1 ? Math.min(segLen * 0.25, w1 * 0.55) : 0
                a.copy(p0).addScaledVector(dir, -pad0)
                b.copy(p1).addScaledVector(dir, pad1)
                pushQuad(a, b, s1, w0, w1)
                pushQuad(a, b, s2, w0, w1)
            }
        }
        const geo = new THREE.BufferGeometry()
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
        return geo
    }
    spawnLightning(sx: number, sy: number, sz: number, ex: number, ey: number, ez: number, fusion: FusionType, thickness = 0.12): void {
        const pal = FUSION_PALETTE[fusion]
        const start = new THREE.Vector3(sx, sy, sz)
        const end = new THREE.Vector3(ex, ey, ez)
        const strandsA = this.buildLightningFrameStrands(start, end, thickness)
        const strandsB = this.buildLightningFrameStrands(start, end, thickness)
        const coreGeoA = this.buildRibbonGeometry(strandsA, 0.55)
        const glowGeoA = this.buildRibbonGeometry(strandsA, 1.95)
        const coreGeoB = this.buildRibbonGeometry(strandsB, 0.55)
        const glowGeoB = this.buildRibbonGeometry(strandsB, 1.95)
        const coreMat = new THREE.MeshBasicMaterial({
            color: this.hdrColor(0xffffff, 2.0),
            transparent: true,
            opacity: 1,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            toneMapped: false
        })
        const glowMat = new THREE.MeshBasicMaterial({
            color: this.hdrColor(pal.glow, 1.55),
            transparent: true,
            opacity: 0.68,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            toneMapped: false
        })
        const frameA = new THREE.Group()
        frameA.add(new THREE.Mesh(glowGeoA, glowMat), new THREE.Mesh(coreGeoA, coreMat))
        const frameB = new THREE.Group()
        frameB.add(new THREE.Mesh(glowGeoB, glowMat), new THREE.Mesh(coreGeoB, coreMat))
        frameB.visible = false
        const root = new THREE.Group()
        root.add(frameA, frameB)
        this.scene.add(root)
        this.spawnFlash(ex, ey + 0.35, ez, pal.light, 4.0, 11, 0.22)
        for (let i = 0; i < 6; i++) {
            const ang = Math.random() * Math.PI * 2
            const spd = 2.4 + Math.random() * 4.2
            this.emitSprite({
                x: ex,
                y: ey,
                z: ez,
                vx: Math.cos(ang) * spd,
                vy: 0.8 + Math.random() * 2.4,
                vz: Math.sin(ang) * spd,
                color: i % 2 === 0 ? 0xffffff : pal.glow,
                hdr: 1.75,
                startScale: 0.26,
                endScale: 0.03,
                life: 0.16 + Math.random() * 0.12,
                opacity: 0.92,
                drag: 4.5
            })
        }
        this.pushEffect({
            object: root,
            age: 0,
            maxAge: 0.24,
            onUpdate: (p) => {
                const useB = (p > 0.34 && p < 0.68) || p > 0.84
                frameA.visible = !useB
                frameB.visible = useB
                const strobe = 0.68 + 0.32 * Math.abs(Math.sin(p * 38))
                const fade = Math.pow(1 - p, 1.35)
                coreMat.opacity = fade * strobe
                glowMat.opacity = fade * 0.68 * strobe
            },
            onDispose: () => {
                coreGeoA.dispose()
                glowGeoA.dispose()
                coreGeoB.dispose()
                glowGeoB.dispose()
                coreMat.dispose()
                glowMat.dispose()
            }
        })
    }
    spawnNova(x: number, z: number, radius: number, fusion: FusionType): void {
        const pal = FUSION_PALETTE[fusion]
        const group = new THREE.Group()
        group.position.set(x, 0.05, z)
        const coreMat = this.createPlasmaMaterial(fusion, 2.15)
        const coreSphere = new THREE.Mesh(this.sphereGeo, coreMat)
        coreSphere.position.y = 0.45
        coreSphere.scale.setScalar(0.32)
        group.add(coreSphere)
        const domeMat = this.createShieldMaterial(fusion)
        domeMat.uniforms.uOpacity.value = 0.95
        const dome = new THREE.Mesh(this.domeGeo, domeMat)
        dome.scale.setScalar(0.4)
        group.add(dome)
        const pillarMat = new THREE.ShaderMaterial({
            vertexShader: BEAM_VERT,
            fragmentShader: BEAM_FRAG,
            uniforms: {
                uTime: this.sharedTime,
                uOpacity: { value: 0.85 },
                uLength: { value: Math.max(2.4, radius * 1.4) },
                uSpeed: { value: 14.0 },
                uCore: { value: new THREE.Color(pal.core) },
                uGlow: { value: new THREE.Color(pal.glow) }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        })
        const pillar = new THREE.Mesh(this.unitCylGeo, pillarMat)
        pillar.position.y = radius * 0.55
        pillar.scale.set(radius * 0.26, radius * 1.1, radius * 0.26)
        group.add(pillar)
        const waveMat = new THREE.ShaderMaterial({
            vertexShader: UV_VERT,
            fragmentShader: SHOCKWAVE_FRAG,
            uniforms: {
                uTime: this.sharedTime,
                uProgress: { value: 0 },
                uCore: { value: new THREE.Color(pal.core) },
                uGlow: { value: new THREE.Color(pal.glow) }
            },
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending
        })
        const wavePlane = new THREE.Mesh(this.planeGeo, waveMat)
        wavePlane.rotation.x = -Math.PI / 2
        wavePlane.position.y = 0.06
        wavePlane.scale.setScalar(radius * 2.75)
        group.add(wavePlane)
        this.scene.add(group)
        this.spawnFlash(x, 2.2, z, pal.light, 7.6, radius * 5.2, 0.54)
        this.emitSprite({
            x,
            y: 0.95,
            z,
            vx: 0,
            vy: 0.35,
            vz: 0,
            color: pal.core,
            hdr: 2.15,
            startScale: radius * 1.55,
            endScale: radius * 0.35,
            life: 0.22,
            opacity: 0.94,
            drag: 1.4
        })
        const sparkCount = Math.min(20, Math.round(10 + radius * 1.8))
        for (let i = 0; i < sparkCount; i++) {
            const ang = (i / sparkCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35
            const spd = (3.4 + Math.random() * 5.8) * Math.max(0.75, radius * 0.32)
            const isCore = i % 3 === 0
            this.emitSprite({
                x: x + Math.cos(ang) * 0.3,
                y: 0.55 + Math.random() * 0.35,
                z: z + Math.sin(ang) * 0.3,
                vx: Math.cos(ang) * spd,
                vy: 1.8 + Math.random() * 4.4,
                vz: Math.sin(ang) * spd,
                color: isCore ? pal.core : pal.debris,
                hdr: isCore ? 1.9 : 1.55,
                startScale: (0.42 + Math.random() * 0.45) * Math.max(0.75, radius * 0.24),
                endScale: 0.04,
                life: 0.28 + Math.random() * 0.32,
                opacity: 0.85,
                drag: 2.4,
                gravity: 6.2
            })
        }
        const smokeCount = Math.min(10, Math.max(5, Math.round(4 + radius * 0.9)))
        for (let i = 0; i < smokeCount; i++) {
            const ang = (i / smokeCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35
            const spd = (1.6 + Math.random() * 2.4) * Math.max(0.7, radius * 0.28)
            this.emitSprite({
                x: x + Math.cos(ang) * (radius * 0.22),
                y: 0.35,
                z: z + Math.sin(ang) * (radius * 0.22),
                vx: Math.cos(ang) * spd,
                vy: 1.0 + Math.random() * 1.5,
                vz: Math.sin(ang) * spd,
                color: pal.smoke,
                smoke: true,
                startScale: 0.65 * Math.max(0.8, radius * 0.28),
                endScale: 2.1 * Math.max(0.85, radius * 0.34),
                life: 0.55 + Math.random() * 0.35,
                opacity: fusion === 'steam' || fusion === 'ice' ? 0.42 : 0.34,
                drag: 1.6,
                gravity: -0.6
            })
        }
        this.pushEffect({
            object: group,
            age: 0,
            maxAge: 0.54,
            onUpdate: (p) => {
                const ease = 1 - Math.pow(1 - p, 3)
                const fastEase = 1 - Math.pow(1 - Math.min(1, p * 1.85), 3)
                coreSphere.scale.setScalar(0.32 + fastEase * radius * 0.58)
                coreMat.uniforms.uBoost.value = Math.max(0, 1 - p * 1.45) * 2.15
                coreSphere.visible = p < 0.72
                dome.scale.set(0.4 + ease * radius * 1.08, 0.4 + ease * radius * 0.76, 0.4 + ease * radius * 1.08)
                domeMat.uniforms.uOpacity.value = Math.max(0, 1 - p) * 0.95
                waveMat.uniforms.uProgress.value = ease
                const pillarFade = Math.max(0, 1 - p * 2.3)
                pillar.visible = pillarFade > 0.01
                if (pillar.visible) {
                    pillarMat.uniforms.uOpacity.value = pillarFade * 0.85
                    const pr = radius * (0.24 + p * 0.65)
                    const ph = radius * (0.75 + fastEase * 0.85)
                    pillar.scale.set(pr, ph, pr)
                    pillar.position.y = ph * 0.5
                }
            },
            onDispose: () => {
                coreMat.dispose()
                domeMat.dispose()
                pillarMat.dispose()
                waveMat.dispose()
            }
        })
    }
    spawnRift(x: number, z: number, fusion: FusionType, size = 2.5): void {
        const pal = FUSION_PALETTE[fusion]
        const group = new THREE.Group()
        group.position.set(x, 0.05, z)
        const groundMat = this.createVortexMaterial(fusion, 0.78, 3.4)
        const ground = new THREE.Mesh(this.planeGeo, groundMat)
        ground.rotation.x = -Math.PI / 2
        ground.scale.setScalar(size * 1.12)
        group.add(ground)
        const pillarMat = new THREE.ShaderMaterial({
            vertexShader: BEAM_VERT,
            fragmentShader: BEAM_FRAG,
            uniforms: {
                uTime: this.sharedTime,
                uOpacity: { value: 0.62 },
                uLength: { value: 3.8 },
                uSpeed: { value: 7.5 },
                uCore: { value: new THREE.Color(pal.core) },
                uGlow: { value: new THREE.Color(pal.glow) }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        })
        const pillar = new THREE.Mesh(this.unitCylGeo, pillarMat)
        pillar.position.y = 1.9
        pillar.scale.set(size * 0.28, 3.8, size * 0.28)
        group.add(pillar)
        this.scene.add(group)
        this.spawnFlash(x, 1.3, z, pal.light, 3.8, 11, 0.32)
        this.emitElementalBurst(x, 0.8, z, fusion, 10, 0.85)
        this.pushEffect({
            object: group,
            age: 0,
            maxAge: 0.44,
            onUpdate: (p) => {
                const fade = Math.max(0, 1 - p)
                groundMat.uniforms.uOpacity.value = fade * 0.78
                pillarMat.uniforms.uOpacity.value = fade * 0.62
                pillar.scale.set(size * 0.28 * (1 + p * 0.75), 3.8 * (0.4 + fade * 0.6), size * 0.28 * (1 + p * 0.75))
            },
            onDispose: () => {
                groundMat.dispose()
                pillarMat.dispose()
            }
        })
    }
    update(dt: number): void {
        this.sharedTime.value += dt
        for (let i = this.sprites.length - 1; i >= 0; i--) {
            const p = this.sprites[i]
            p.age += dt
            if (p.age >= p.maxAge) {
                this.scene.remove(p.sprite)
                p.sprite.material.dispose()
                this.sprites.splice(i, 1)
                continue
            }
            const damp = Math.exp(-p.drag * dt)
            p.vx *= damp
            p.vz *= damp
            p.vy -= p.gravity * dt
            p.sprite.position.x += p.vx * dt
            p.sprite.position.y = Math.max(0.06, p.sprite.position.y + p.vy * dt)
            p.sprite.position.z += p.vz * dt
            const t = p.age / p.maxAge
            const sc = p.startScale + (p.endScale - p.startScale) * t
            p.sprite.scale.setScalar(Math.max(0.02, sc))
            p.sprite.material.rotation += p.spin * dt
            p.sprite.material.opacity = p.baseOpacity * (1 - t * t)
        }
        for (let i = this.effects.length - 1; i >= 0; i--) {
            const ef = this.effects[i]
            ef.age += dt
            if (ef.age >= ef.maxAge) {
                this.scene.remove(ef.object)
                ef.onDispose()
                this.effects.splice(i, 1)
                continue
            }
            ef.onUpdate(ef.age / ef.maxAge, dt)
        }
        for (let i = 0; i < this.lightPool.length; i++) {
            const fl = this.lightPool[i]
            if (!fl.active) continue
            fl.age += dt
            if (fl.age >= fl.maxAge) {
                fl.active = false
                fl.light.intensity = 0
                fl.light.position.set(0, -100, 0)
                continue
            }
            fl.light.intensity = fl.peak * Math.pow(1 - fl.age / fl.maxAge, 1.8)
        }
    }
    clearAll(): void {
        for (const p of this.sprites) {
            this.scene.remove(p.sprite)
            p.sprite.material.dispose()
        }
        for (const ef of this.effects) {
            this.scene.remove(ef.object)
            ef.onDispose()
        }
        for (const fl of this.lightPool) {
            fl.active = false
            fl.light.intensity = 0
            fl.light.position.set(0, -100, 0)
        }
        this.sprites = []
        this.effects = []
    }
}
