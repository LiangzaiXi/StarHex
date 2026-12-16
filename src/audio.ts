export type SfxKey = 'bolt' | 'beam' | 'nova' | 'chain' | 'shield' | 'trap' | 'dash' | 'hit' | 'kill' | 'hurt' | 'draw' | 'erase'
const SFX_KEYS: readonly SfxKey[] = ['bolt', 'beam', 'nova', 'chain', 'shield', 'trap', 'dash', 'hit', 'kill', 'hurt', 'draw', 'erase']
const AUDIO_EXTS: readonly string[] = ['ogg', 'mp3', 'wav']
const MUTE_STORAGE_KEY = 'starhex_audio_muted_v1'
const COOLDOWN_MS: Record<SfxKey, number> = {
    bolt: 45,
    beam: 85,
    nova: 75,
    chain: 70,
    shield: 120,
    trap: 110,
    dash: 120,
    hit: 38,
    kill: 60,
    hurt: 140,
    draw: 32,
    erase: 35
}
class SoundEngine {
    private ctx: AudioContext | null = null
    private master: GainNode | null = null
    private noiseBuf: AudioBuffer | null = null
    private buffers = new Map<SfxKey, AudioBuffer>()
    private lastPlayed = new Map<SfxKey, number>()
    private loadingStarted = false
    private muted: boolean
    constructor() {
        this.muted = localStorage.getItem(MUTE_STORAGE_KEY) === '1'
    }
    isMuted(): boolean {
        return this.muted
    }
    setMuted(next: boolean): void {
        this.muted = next
        localStorage.setItem(MUTE_STORAGE_KEY, next ? '1' : '0')
        if (this.master && this.ctx) {
            this.master.gain.setTargetAtTime(next ? 0 : 0.72, this.ctx.currentTime, 0.02)
        }
    }
    toggleMute(): boolean {
        this.setMuted(!this.muted)
        return this.muted
    }
    unlock(): void {
        if (!this.ctx) {
            const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
            if (!Ctor) return
            this.ctx = new Ctor()
            const comp = this.ctx.createDynamicsCompressor()
            comp.threshold.value = -14
            comp.knee.value = 18
            comp.ratio.value = 6
            comp.attack.value = 0.004
            comp.release.value = 0.14
            this.master = this.ctx.createGain()
            this.master.gain.value = this.muted ? 0 : 0.72
            this.master.connect(comp)
            comp.connect(this.ctx.destination)
            this.noiseBuf = this.buildNoiseBuffer(this.ctx)
        }
        if (this.ctx.state === 'suspended') {
            void this.ctx.resume()
        }
        if (!this.loadingStarted) {
            this.loadingStarted = true
            void this.preloadAll()
        }
    }
    private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
        const len = ctx.sampleRate
        const buf = ctx.createBuffer(1, len, ctx.sampleRate)
        const data = buf.getChannelData(0)
        for (let i = 0; i < len; i++) {
            data[i] = Math.random() * 2 - 1
        }
        return buf
    }
    private async preloadAll(): Promise<void> {
        if (!this.ctx) return
        await Promise.all(SFX_KEYS.map((key) => this.loadKey(key)))
    }
    private async loadKey(key: SfxKey): Promise<void> {
        if (!this.ctx) return
        for (const ext of AUDIO_EXTS) {
            try {
                const res = await fetch(`./assets/audio/${key}.${ext}`)
                if (!res.ok) continue
                const ct = (res.headers.get('content-type') || '').toLowerCase()
                if (ct.includes('text/html') || ct.includes('text/plain')) continue
                const arr = await res.arrayBuffer()
                if (arr.byteLength < 64) continue
                const decoded = await this.ctx.decodeAudioData(arr.slice(0))
                this.buffers.set(key, decoded)
                return
            } catch {
            }
        }
    }
    play(key: SfxKey, volume = 1, pitchScale = 1): void {
        if (this.muted) return
        if (!this.ctx || !this.master) {
            this.unlock()
            if (!this.ctx || !this.master) return
        }
        if (this.ctx.state === 'suspended') {
            void this.ctx.resume()
        }
        const nowMs = performance.now()
        const prev = this.lastPlayed.get(key) ?? 0
        if (nowMs - prev < COOLDOWN_MS[key]) return
        this.lastPlayed.set(key, nowMs)
        const buf = this.buffers.get(key)
        const jitter = 0.94 + Math.random() * 0.12
        if (buf) {
            const src = this.ctx.createBufferSource()
            src.buffer = buf
            src.playbackRate.value = Math.max(0.5, Math.min(2.2, jitter * pitchScale))
            const gain = this.ctx.createGain()
            gain.gain.value = Math.max(0.05, Math.min(1.5, volume))
            src.connect(gain)
            gain.connect(this.master)
            src.start()
            return
        }
        this.playSynth(key, volume, jitter * pitchScale)
    }
    private playNovaSynth(ctx: AudioContext, out: AudioNode, v: number, pitch: number, t0: number): void {
        const subOsc = ctx.createOscillator()
        const subGain = ctx.createGain()
        subOsc.type = 'sine'
        subOsc.frequency.setValueAtTime(Math.max(40, 155 * pitch), t0)
        subOsc.frequency.exponentialRampToValueAtTime(Math.max(24, 46 * pitch), t0 + 0.075)
        subOsc.frequency.exponentialRampToValueAtTime(24, t0 + 0.36)
        subGain.gain.setValueAtTime(0.0001, t0)
        subGain.gain.linearRampToValueAtTime(0.72 * v, t0 + 0.006)
        subGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.38)
        subOsc.connect(subGain)
        subGain.connect(out)
        subOsc.start(t0)
        subOsc.stop(t0 + 0.4)
        const bodyOsc = ctx.createOscillator()
        const bodyFilter = ctx.createBiquadFilter()
        const bodyGain = ctx.createGain()
        bodyOsc.type = 'triangle'
        bodyOsc.frequency.setValueAtTime(Math.max(30, 96 * pitch), t0)
        bodyOsc.frequency.exponentialRampToValueAtTime(28, t0 + 0.22)
        bodyFilter.type = 'lowpass'
        bodyFilter.frequency.setValueAtTime(340, t0)
        bodyGain.gain.setValueAtTime(0.0001, t0)
        bodyGain.gain.linearRampToValueAtTime(0.45 * v, t0 + 0.005)
        bodyGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24)
        bodyOsc.connect(bodyFilter)
        bodyFilter.connect(bodyGain)
        bodyGain.connect(out)
        bodyOsc.start(t0)
        bodyOsc.stop(t0 + 0.26)
        this.sweepNoise(ctx, out, 'lowpass', 1080 * pitch, 145, 0.85, 0.44, 0.56 * v, t0)
        this.noise(ctx, out, 'bandpass', 1250 * pitch, 1.3, 0.045, 0.22 * v, t0)
    }
    private playChainSynth(ctx: AudioContext, out: AudioNode, v: number, pitch: number, t0: number): void {
        const offsets = [0, 0.022, 0.052, 0.092]
        for (let i = 0; i < offsets.length; i++) {
            const st = t0 + offsets[i] + Math.random() * 0.008
            const freq = Math.min(8200, (2900 + i * 720 + Math.random() * 650) * pitch)
            const dur = 0.026 + Math.random() * 0.016
            this.noise(ctx, out, 'bandpass', freq, 3.2, dur, (0.4 - i * 0.06) * v, st)
        }
        const arcOsc = ctx.createOscillator()
        const arcFilter = ctx.createBiquadFilter()
        const arcGain = ctx.createGain()
        arcOsc.type = 'sawtooth'
        arcOsc.frequency.setValueAtTime(Math.max(80, 1680 * pitch), t0)
        arcOsc.frequency.setValueAtTime(Math.max(80, 880 * pitch), t0 + 0.024)
        arcOsc.frequency.setValueAtTime(Math.max(80, 1460 * pitch), t0 + 0.048)
        arcOsc.frequency.setValueAtTime(Math.max(80, 520 * pitch), t0 + 0.082)
        arcOsc.frequency.exponentialRampToValueAtTime(Math.max(60, 210 * pitch), t0 + 0.15)
        arcFilter.type = 'bandpass'
        arcFilter.frequency.setValueAtTime(2100, t0)
        arcFilter.Q.value = 1.6
        arcGain.gain.setValueAtTime(0.0001, t0)
        arcGain.gain.linearRampToValueAtTime(0.22 * v, t0 + 0.004)
        arcGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16)
        arcOsc.connect(arcFilter)
        arcFilter.connect(arcGain)
        arcGain.connect(out)
        arcOsc.start(t0)
        arcOsc.stop(t0 + 0.18)
        this.sweepNoise(ctx, out, 'lowpass', 1650 * pitch, 210, 0.75, 0.25, 0.42 * v, t0)
    }
    private playSynth(key: SfxKey, volume: number, pitch: number): void {
        if (!this.ctx || !this.master) return
        const ctx = this.ctx
        const out = this.master
        const t0 = ctx.currentTime
        const v = Math.max(0.05, Math.min(1.4, volume))
        if (key === 'bolt') {
            this.tone(ctx, out, 'triangle', 580 * pitch, 190 * pitch, 0.14, 0.28 * v, t0)
            this.noise(ctx, out, 'bandpass', 1800 * pitch, 2.2, 0.08, 0.16 * v, t0)
        } else if (key === 'beam') {
            this.tone(ctx, out, 'sawtooth', 320 * pitch, 140 * pitch, 0.28, 0.24 * v, t0)
            this.tone(ctx, out, 'sine', 860 * pitch, 420 * pitch, 0.24, 0.22 * v, t0)
            this.noise(ctx, out, 'highpass', 2400, 1.2, 0.16, 0.14 * v, t0)
        } else if (key === 'nova') {
            this.playNovaSynth(ctx, out, v, pitch, t0)
        } else if (key === 'chain') {
            this.playChainSynth(ctx, out, v, pitch, t0)
        } else if (key === 'shield') {
            this.tone(ctx, out, 'sine', 420 * pitch, 640 * pitch, 0.24, 0.24 * v, t0)
            this.tone(ctx, out, 'triangle', 630 * pitch, 960 * pitch, 0.26, 0.18 * v, t0 + 0.03)
        } else if (key === 'trap') {
            this.tone(ctx, out, 'sine', 240 * pitch, 480 * pitch, 0.22, 0.24 * v, t0)
            this.tone(ctx, out, 'triangle', 360 * pitch, 540 * pitch, 0.2, 0.16 * v, t0 + 0.04)
        } else if (key === 'dash') {
            this.noise(ctx, out, 'bandpass', 1100 * pitch, 1.4, 0.18, 0.3 * v, t0)
            this.tone(ctx, out, 'sine', 300 * pitch, 740 * pitch, 0.16, 0.2 * v, t0)
        } else if (key === 'hit') {
            this.tone(ctx, out, 'triangle', 260 * pitch, 95, 0.09, 0.26 * v, t0)
            this.noise(ctx, out, 'bandpass', 1400 * pitch, 1.8, 0.06, 0.18 * v, t0)
        } else if (key === 'kill') {
            this.tone(ctx, out, 'triangle', 220 * pitch, 65, 0.22, 0.34 * v, t0)
            this.tone(ctx, out, 'sine', 520 * pitch, 780 * pitch, 0.16, 0.16 * v, t0 + 0.04)
            this.noise(ctx, out, 'lowpass', 1200, 1.0, 0.18, 0.22 * v, t0)
        } else if (key === 'hurt') {
            this.tone(ctx, out, 'sawtooth', 175 * pitch, 62, 0.26, 0.34 * v, t0)
            this.noise(ctx, out, 'lowpass', 620, 1.2, 0.22, 0.26 * v, t0)
        } else if (key === 'draw') {
            this.tone(ctx, out, 'sine', 680 * pitch, 820 * pitch, 0.06, 0.14 * v, t0)
        } else if (key === 'erase') {
            this.tone(ctx, out, 'triangle', 420 * pitch, 240 * pitch, 0.07, 0.14 * v, t0)
        }
    }
    private tone(ctx: AudioContext, out: AudioNode, type: OscillatorType, fStart: number, fEnd: number, dur: number, vol: number, start: number): void {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = type
        osc.frequency.setValueAtTime(Math.max(20, fStart), start)
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), start + dur)
        gain.gain.setValueAtTime(0.0001, start)
        gain.gain.linearRampToValueAtTime(vol, start + 0.008)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
        osc.connect(gain)
        gain.connect(out)
        osc.start(start)
        osc.stop(start + dur + 0.02)
    }
    private noise(ctx: AudioContext, out: AudioNode, filterType: BiquadFilterType, freq: number, q: number, dur: number, vol: number, start: number): void {
        if (!this.noiseBuf) return
        const src = ctx.createBufferSource()
        src.buffer = this.noiseBuf
        src.loop = true
        const filter = ctx.createBiquadFilter()
        filter.type = filterType
        filter.frequency.setValueAtTime(Math.max(40, freq), start)
        filter.Q.value = q
        const gain = ctx.createGain()
        gain.gain.setValueAtTime(0.0001, start)
        gain.gain.linearRampToValueAtTime(vol, start + 0.004)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
        src.connect(filter)
        filter.connect(gain)
        gain.connect(out)
        src.start(start, Math.random() * 0.5)
        src.stop(start + dur + 0.02)
    }
    private sweepNoise(ctx: AudioContext, out: AudioNode, filterType: BiquadFilterType, fStart: number, fEnd: number, q: number, dur: number, vol: number, start: number): void {
        if (!this.noiseBuf) return
        const src = ctx.createBufferSource()
        src.buffer = this.noiseBuf
        src.loop = true
        const filter = ctx.createBiquadFilter()
        filter.type = filterType
        filter.frequency.setValueAtTime(Math.max(40, fStart), start)
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), start + dur)
        filter.Q.value = q
        const gain = ctx.createGain()
        gain.gain.setValueAtTime(0.0001, start)
        gain.gain.linearRampToValueAtTime(vol, start + 0.008)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
        src.connect(filter)
        filter.connect(gain)
        gain.connect(out)
        src.start(start, Math.random() * 0.5)
        src.stop(start + dur + 0.02)
    }
}
export const sfx = new SoundEngine()
