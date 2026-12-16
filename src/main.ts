import './style.css'
import type { AppMode, ArenaState, CompiledSpell, ElementType, GlyphCategory, PayloadSpec, SlotKey, SpellCastEvent } from './types'
import { GLYPH_LIST, resolveFusion } from './glyphs'
import { createDefaultGrimoire, decodeStarCode, encodeStarCode, formatKeyCode, loadGrimoire, loadKeybinds, saveGrimoire, saveKeybinds, SLOT_KEYS } from './codec'
import { HexEditor, type EditorTool } from './editor'
import { CombatArena, type PositionTracker } from './combat'
import { getLangSetting, onBrowserLanguageChange, setLangSetting, t, tCategory, tForm, tFusion, tGlyph, translateDefaultName, type Lang, type LangSetting, type TextKey } from './i18n'
import { buildGlyphSvg, getManualSections, type ManualTabId } from './manual'
import { compileSpell, SpellThread } from './vm'
import { sfx } from './audio'
interface SubThreadInstance {
  thread: SpellThread
  origin: { x: number; z: number }
  tracker?: PositionTracker
  stopOnDeadTracker: boolean
  depth: number
}
const COMBAT_EDGES_PER_SEC = 18
const prepView = document.getElementById('prepView') as HTMLElement
const combatView = document.getElementById('combatView') as HTMLElement
const modePrepBtn = document.getElementById('modePrepBtn') as HTMLButtonElement
const modeCombatBtn = document.getElementById('modeCombatBtn') as HTMLButtonElement
const muteBtn = document.getElementById('muteBtn') as HTMLButtonElement
const manualBtn = document.getElementById('manualBtn') as HTMLButtonElement
const manualModal = document.getElementById('manualModal') as HTMLDivElement
const manualCloseBtn = document.getElementById('manualCloseBtn') as HTMLButtonElement
const manualTabs = document.getElementById('manualTabs') as HTMLElement
const manualContent = document.getElementById('manualContent') as HTMLElement
const langSelect = document.getElementById('langSelect') as HTMLSelectElement
const autoLangOption = document.getElementById('autoLangOption') as HTMLOptionElement
const editorCanvas = document.getElementById('editorCanvas') as HTMLCanvasElement
const arenaCanvas = document.getElementById('arenaCanvas') as HTMLCanvasElement
const slotBar = document.getElementById('slotBar') as HTMLDivElement
const combatHotbar = document.getElementById('combatHotbar') as HTMLDivElement
const spellNameInput = document.getElementById('spellName') as HTMLInputElement
const bindKeyBtn = document.getElementById('bindKeyBtn') as HTMLButtonElement
const inkText = document.getElementById('inkText') as HTMLSpanElement
const zoomText = document.getElementById('zoomText') as HTMLSpanElement
const runBtn = document.getElementById('runBtn') as HTMLButtonElement
const runBtnLabel = document.getElementById('runBtnLabel') as HTMLSpanElement
const stepBtn = document.getElementById('stepBtn') as HTMLButtonElement
const stopBtn = document.getElementById('stopBtn') as HTMLButtonElement
const speedBtn = document.getElementById('speedBtn') as HTMLButtonElement
const speedBtnLabel = document.getElementById('speedBtnLabel') as HTMLSpanElement
const prepStatusText = document.getElementById('prepStatusText') as HTMLSpanElement
const prepStackText = document.getElementById('prepStackText') as HTMLSpanElement
const prepPouchText = document.getElementById('prepPouchText') as HTMLSpanElement
const prepActText = document.getElementById('prepActText') as HTMLSpanElement
const toolDrawBtn = document.getElementById('toolDrawBtn') as HTMLButtonElement
const toolPanBtn = document.getElementById('toolPanBtn') as HTMLButtonElement
const toolEraseBtn = document.getElementById('toolEraseBtn') as HTMLButtonElement
const toolStartBtn = document.getElementById('toolStartBtn') as HTMLButtonElement
const drawerTabs = document.getElementById('drawerTabs') as HTMLDivElement
const drawerGrid = document.getElementById('drawerGrid') as HTMLDivElement
const clearGuideBtn = document.getElementById('clearGuideBtn') as HTMLButtonElement
const codeInput = document.getElementById('codeInput') as HTMLInputElement
const exportBtn = document.getElementById('exportBtn') as HTMLButtonElement
const hpText = document.getElementById('hpText') as HTMLSpanElement
const sparksText = document.getElementById('sparksText') as HTMLSpanElement
const shieldText = document.getElementById('shieldText') as HTMLSpanElement
const scoreText = document.getElementById('scoreText') as HTMLSpanElement
const combatStackText = document.getElementById('combatStackText') as HTMLDivElement
const grimoire = loadGrimoire()
const keybinds = loadKeybinds()
const compiledMap: Record<SlotKey, CompiledSpell> = {
  S1: compileSpell(grimoire.S1),
  S2: compileSpell(grimoire.S2),
  S3: compileSpell(grimoire.S3),
  S4: compileSpell(grimoire.S4)
}
const threads = new Map<SlotKey, SpellThread>()
const subThreads: SubThreadInstance[] = []
let activeSlot: SlotKey = 'S1'
let rebindingSlot: SlotKey | null = null
let mode: AppMode = 'prep'
let activeManualTab: ManualTabId = 'basics'
let activeDrawerCat: GlyphCategory = 'element'
let previewThread: SpellThread | null = null
let previewPaused = false
let previewFinished = false
let previewLastCast: SpellCastEvent | null = null
const speedSteps = [1, 2, 0.5]
let speedIndex = 0
const dummyPrepState: ArenaState = {
  nearestEnemyAngle: 0.72,
  nearestEnemyDist: 6.5,
  nearbyEnemyCount: 3,
  aimAngle: 0,
  moveAngle: 0,
  hp: 85,
  shields: 0,
  score: 0
}
const arena = new CombatArena(arenaCanvas)
const updateMuteButton = (): void => {
  muteBtn.textContent = sfx.isMuted() ? '静音中' : '音效开'
}
window.addEventListener('pointerdown', () => {
  sfx.unlock()
}, { passive: true })
window.addEventListener('keydown', () => {
  sfx.unlock()
}, { passive: true })
const getPreviewSpeed = (): number => 7.5 * speedSteps[speedIndex]
const formatCastSummary = (ev: SpellCastEvent | null): string => {
  if (!ev) return t('actNone')
  const sizeTag = ev.size > 1 ? `·${ev.size}` : ''
  const splitTag = ev.split > 1 ? ` x${ev.split}` : ''
  return `${tFusion(ev.fusion)} · ${tForm(ev.form)}${sizeTag}${splitTag}`
}
const spawnPayloadThread = (slot: SlotKey, compiled: CompiledSpell, pl: PayloadSpec, x: number, z: number, elements: ElementType[], depth: number, tracker?: PositionTracker): void => {
  const maxPulses = 999999
  const sub = new SpellThread(slot, compiled, COMBAT_EDGES_PER_SEC, false, pl.entryKey, pl.fromKey, elements, maxPulses, pl.immediate)
  const inst: SubThreadInstance = {
    thread: sub,
    origin: { x, z },
    tracker,
    stopOnDeadTracker: pl.kind === 'ride',
    depth
  }
  sub.init(arena.getState(), (subEv) => {
    dispatchCastToArena(slot, compiled, subEv, { x: inst.origin.x, z: inst.origin.z }, depth)
  })
  if (sub.active) {
    subThreads.push(inst)
  }
}
const dispatchCastToArena = (slot: SlotKey, compiled: CompiledSpell, ev: SpellCastEvent, origin?: { x: number; z: number }, depth = 0): void => {
  const n = Math.max(1, depth + 1)
  const powerScale = 1 / n
  arena.castSpell(ev, origin, (pl, hx, hz, els, tracker) => {
    spawnPayloadThread(slot, compiled, pl, hx, hz, els, depth + 1, tracker)
  }, powerScale)
}
const updateBindButton = (): void => {
  document.body.dataset.rebinding = rebindingSlot ? '1' : ''
  if (rebindingSlot === activeSlot) {
    bindKeyBtn.textContent = t('pressAnyKey')
    bindKeyBtn.classList.add('listening')
  } else {
    bindKeyBtn.textContent = `${t('bindKeyPrefix')} ${formatKeyCode(keybinds[activeSlot])}`
    bindKeyBtn.classList.remove('listening')
  }
}
const setRebindingSlot = (slot: SlotKey | null): void => {
  rebindingSlot = slot
  updateBindButton()
}
const updatePreviewHud = (): void => {
  const isRunning = Boolean(previewThread && previewThread.active && !previewPaused)
  runBtnLabel.textContent = isRunning ? t('pauseBtn') : t('runBtn')
  runBtn.classList.toggle('running', isRunning)
  if (isRunning) {
    prepStatusText.textContent = t('statusRun')
  } else if (previewThread && previewThread.active && previewPaused) {
    prepStatusText.textContent = t('statusPause')
  } else if (previewFinished) {
    prepStatusText.textContent = t('statusDone')
  } else {
    prepStatusText.textContent = t('statusIdle')
  }
  const stackItems = previewThread ? previewThread.stack.slice(-6).map((n) => Number(n.toFixed(2))).join(' , ') : ''
  prepStackText.textContent = `${t('stack')} ${stackItems || t('empty')}`
  let pouchLabel = t('empty')
  if (previewThread) {
    const p = previewThread.pouch
    const parts: string[] = []
    if (p.elements.length > 0) parts.push(tFusion(resolveFusion(p.elements).fusion))
    if (p.split > 1) parts.push(`x${p.split}`)
    if (p.pierce > 0) parts.push(`P${p.pierce}`)
    if (p.homing) parts.push('H')
    if (p.amp > 1) parts.push(`${Number(p.amp.toFixed(1))}x`)
    if (parts.length > 0) pouchLabel = parts.join(' · ')
  }
  prepPouchText.textContent = `${t('pouch')} ${pouchLabel}`
  prepActText.textContent = `${t('lastAct')} ${formatCastSummary(previewLastCast)}`
}
const updateSlotButtons = (): void => {
  const prepButtons = slotBar.querySelectorAll<HTMLButtonElement>('.slot-btn')
  for (const btn of prepButtons) {
    const key = btn.dataset.slot as SlotKey
    btn.textContent = `${formatKeyCode(keybinds[key])} · ${grimoire[key].name}`
    btn.classList.toggle('active', key === activeSlot)
  }
  const hotButtons = combatHotbar.querySelectorAll<HTMLButtonElement>('.hot-btn')
  for (const btn of hotButtons) {
    const key = btn.dataset.slot as SlotKey
    btn.textContent = `${formatKeyCode(keybinds[key])} · ${grimoire[key].name}`
    const th = threads.get(key)
    btn.classList.toggle('running', Boolean(th && th.active))
  }
  updateBindButton()
}
const renderDrawer = (): void => {
  const categories: GlyphCategory[] = ['element', 'form', 'modifier', 'trigger', 'sensor', 'logic']
  drawerTabs.innerHTML = ''
  for (const cat of categories) {
    const btn = document.createElement('button')
    btn.className = cat === activeDrawerCat ? 'drawer-tab active' : 'drawer-tab'
    btn.textContent = tCategory(cat)
    btn.addEventListener('click', () => {
      activeDrawerCat = cat
      renderDrawer()
    })
    drawerTabs.appendChild(btn)
  }
  const activeGuide = editor.getGuideGlyph()
  clearGuideBtn.classList.toggle('hidden', !activeGuide)
  drawerGrid.innerHTML = ''
  const defs = GLYPH_LIST.filter((g) => g.category === activeDrawerCat)
  for (const def of defs) {
    const card = document.createElement('button')
    card.className = activeGuide === def.id ? 'glyph-card active' : 'glyph-card'
    const info = tGlyph(def.id)
    card.title = info.desc
    card.innerHTML = `${buildGlyphSvg(def.id, 44)}<span class="glyph-card-name">${info.name}</span>`
    card.addEventListener('click', () => {
      const next = editor.getGuideGlyph() === def.id ? null : def.id
      editor.setGuideGlyph(next)
      if (next) setTool('draw')
      renderDrawer()
    })
    drawerGrid.appendChild(card)
  }
}
const renderManual = (): void => {
  const sections = getManualSections()
  manualTabs.innerHTML = ''
  for (const sec of sections) {
    const btn = document.createElement('button')
    btn.className = sec.id === activeManualTab ? 'manual-tab-btn active' : 'manual-tab-btn'
    btn.textContent = sec.tabLabel
    btn.addEventListener('click', () => {
      activeManualTab = sec.id
      renderManual()
    })
    manualTabs.appendChild(btn)
  }
  const current = sections.find((s) => s.id === activeManualTab) ?? sections[0]
  manualContent.innerHTML = ''
  const intro = document.createElement('p')
  intro.className = 'manual-intro'
  intro.textContent = current.intro
  manualContent.appendChild(intro)
  for (const item of current.items) {
    const card = document.createElement('div')
    card.className = 'manual-item'
    if (item.glyphId) {
      const box = document.createElement('div')
      box.className = 'manual-glyph-box'
      box.innerHTML = buildGlyphSvg(item.glyphId, 48)
      card.appendChild(box)
    }
    const body = document.createElement('div')
    body.className = 'manual-item-body'
    const head = document.createElement('div')
    head.className = 'manual-item-head'
    const title = document.createElement('div')
    title.className = 'manual-item-title'
    title.textContent = item.title
    head.appendChild(title)
    if (item.tag) {
      const tag = document.createElement('span')
      tag.className = 'manual-item-tag'
      tag.textContent = item.tag
      head.appendChild(tag)
    }
    const desc = document.createElement('p')
    desc.className = 'manual-item-desc'
    desc.textContent = item.desc
    body.appendChild(head)
    body.appendChild(desc)
    card.appendChild(body)
    manualContent.appendChild(card)
  }
}
const applyI18n = (): void => {
  document.title = t('title')
  autoLangOption.textContent = t('autoOption')
  langSelect.value = getLangSetting()
  const nodes = document.querySelectorAll<HTMLElement>('[data-i18n]')
  for (const el of nodes) {
    const key = el.dataset.i18n as TextKey
    el.textContent = t(key)
  }
  const inputs = document.querySelectorAll<HTMLInputElement>('[data-i18n-placeholder]')
  for (const el of inputs) {
    const key = el.dataset.i18nPlaceholder as TextKey
    el.placeholder = t(key)
  }
  spellNameInput.value = grimoire[activeSlot].name
  inkText.textContent = `${t('ink')} ${compiledMap[activeSlot].inkCost}`
  updateSlotButtons()
  updatePreviewHud()
  renderDrawer()
  renderManual()
}
const migrateDefaultNames = (prev: Lang, next: Lang): void => {
  for (const k of SLOT_KEYS) {
    grimoire[k].name = translateDefaultName(grimoire[k].name, prev, next)
  }
  saveGrimoire(grimoire)
}
const stopPreview = (): void => {
  previewThread = null
  previewPaused = false
  previewFinished = false
  previewLastCast = null
  editor.clearEffects()
  updatePreviewHud()
}
const cyclePreviewSpeed = (): void => {
  speedIndex = (speedIndex + 1) % speedSteps.length
  speedBtnLabel.textContent = `${speedSteps[speedIndex]}x`
  if (previewThread) previewThread.edgesPerSec = getPreviewSpeed()
}
let prevEdgeCount = grimoire[activeSlot].edges.length
const editor = new HexEditor(
  editorCanvas,
  (spell, compiled) => {
    const nextLen = spell.edges.length
    if (nextLen > prevEdgeCount) {
      sfx.play('draw', 0.55, 0.96 + (nextLen % 6) * 0.04)
    } else if (nextLen < prevEdgeCount) {
      sfx.play('erase', 0.55, 1.0)
    }
    prevEdgeCount = nextLen
    grimoire[activeSlot] = spell
    compiledMap[activeSlot] = compiled
    inkText.textContent = `${t('ink')} ${compiled.inkCost}`
    saveGrimoire(grimoire)
    if (previewThread) {
      previewThread = null
      previewPaused = false
      previewFinished = false
      previewLastCast = null
      updatePreviewHud()
    }
  },
  (zoomPercent) => {
    zoomText.textContent = `${zoomPercent}%`
  }
)
const togglePreviewRun = (): void => {
  if (previewThread && previewThread.active) {
    previewPaused = !previewPaused
    updatePreviewHud()
    return
  }
  const compiled = compiledMap[activeSlot]
  if (!compiled.startKey) return
  editor.clearEffects()
  previewLastCast = null
  previewFinished = false
  previewPaused = false
  previewThread = new SpellThread(activeSlot, compiled, getPreviewSpeed(), true)
  updatePreviewHud()
}
const stepPreviewOnce = (): void => {
  const compiled = compiledMap[activeSlot]
  if (!compiled.startKey) return
  if (!previewThread || !previewThread.active) {
    editor.clearEffects()
    previewLastCast = null
    previewFinished = false
    previewThread = new SpellThread(activeSlot, compiled, getPreviewSpeed(), true)
  }
  previewPaused = true
  previewThread.stepOnce(
    dummyPrepState,
    (ev) => {
      previewLastCast = ev
    },
    (id, pt) => {
      editor.triggerPulse(id, pt)
    }
  )
  if (!previewThread.active) previewFinished = true
  updatePreviewHud()
}
const setTool = (tool: EditorTool): void => {
  editor.setTool(tool)
  toolDrawBtn.classList.toggle('active', tool === 'draw')
  toolPanBtn.classList.toggle('active', tool === 'pan')
  toolEraseBtn.classList.toggle('active', tool === 'erase')
  toolStartBtn.classList.toggle('active', tool === 'start')
}
const setMode = (nextMode: AppMode): void => {
  setRebindingSlot(null)
  mode = nextMode
  prepView.classList.toggle('active', mode === 'prep')
  combatView.classList.toggle('active', mode === 'combat')
  modePrepBtn.classList.toggle('active', mode === 'prep')
  modeCombatBtn.classList.toggle('active', mode === 'combat')
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  if (mode === 'prep') {
    arena.setRunning(false)
    threads.clear()
    subThreads.length = 0
    updateSlotButtons()
    editor.resize()
  } else {
    stopPreview()
    arena.resize()
    arena.setRunning(true)
  }
}
const selectSlot = (slot: SlotKey): void => {
  setRebindingSlot(null)
  activeSlot = slot
  prevEdgeCount = grimoire[slot].edges.length
  spellNameInput.value = grimoire[slot].name
  stopPreview()
  editor.setSpell(grimoire[slot])
  inkText.textContent = `${t('ink')} ${compiledMap[slot].inkCost}`
  editor.recenter()
  updateSlotButtons()
}
const resetAllPresets = (): void => {
  const defaults = createDefaultGrimoire()
  for (const k of SLOT_KEYS) {
    grimoire[k] = defaults[k]
    compiledMap[k] = compileSpell(defaults[k])
  }
  threads.clear()
  subThreads.length = 0
  saveGrimoire(grimoire)
  selectSlot(activeSlot)
}
const triggerSlot = (slot: SlotKey): void => {
  if (mode !== 'combat') return
  const existing = threads.get(slot)
  if (existing && existing.active) {
    existing.active = false
    threads.delete(slot)
    updateSlotButtons()
    return
  }
  const compiled = compiledMap[slot]
  if (!compiled.startKey) return
  const th = new SpellThread(slot, compiled, COMBAT_EDGES_PER_SEC, false)
  th.init(arena.getState(), (ev) => dispatchCastToArena(slot, compiled, ev))
  if (th.active) threads.set(slot, th)
  updateSlotButtons()
}
const openManual = (): void => {
  setRebindingSlot(null)
  renderManual()
  manualModal.classList.remove('hidden')
}
const closeManual = (): void => {
  manualModal.classList.add('hidden')
}
muteBtn.addEventListener('click', () => {
  sfx.unlock()
  sfx.toggleMute()
  updateMuteButton()
})
modePrepBtn.addEventListener('click', () => setMode('prep'))
modeCombatBtn.addEventListener('click', () => setMode('combat'))
document.getElementById('enterCombatBtn')!.addEventListener('click', () => setMode('combat'))
document.getElementById('backPrepBtn')!.addEventListener('click', () => setMode('prep'))
document.getElementById('restartBattleBtn')!.addEventListener('click', () => {
  threads.clear()
  subThreads.length = 0
  arena.resetBattle()
  updateSlotButtons()
})
bindKeyBtn.addEventListener('click', () => {
  bindKeyBtn.blur()
  setRebindingSlot(rebindingSlot === activeSlot ? null : activeSlot)
})
runBtn.addEventListener('click', togglePreviewRun)
stepBtn.addEventListener('click', stepPreviewOnce)
stopBtn.addEventListener('click', stopPreview)
speedBtn.addEventListener('click', cyclePreviewSpeed)
clearGuideBtn.addEventListener('click', () => {
  editor.setGuideGlyph(null)
  renderDrawer()
})
manualBtn.addEventListener('click', openManual)
manualCloseBtn.addEventListener('click', closeManual)
manualModal.addEventListener('click', (e) => {
  if (e.target === manualModal) closeManual()
})
langSelect.addEventListener('change', () => {
  const { prev, next } = setLangSetting(langSelect.value as LangSetting)
  if (prev !== next) migrateDefaultNames(prev, next)
  applyI18n()
})
onBrowserLanguageChange((prev, next) => {
  migrateDefaultNames(prev, next)
  applyI18n()
})
slotBar.addEventListener('click', (e) => {
  const target = (e.target as HTMLElement).closest<HTMLButtonElement>('.slot-btn')
  if (target && target.dataset.slot) selectSlot(target.dataset.slot as SlotKey)
})
combatHotbar.addEventListener('click', (e) => {
  const target = (e.target as HTMLElement).closest<HTMLButtonElement>('.hot-btn')
  if (target && target.dataset.slot) triggerSlot(target.dataset.slot as SlotKey)
})
spellNameInput.addEventListener('input', () => {
  grimoire[activeSlot].name = spellNameInput.value.trim() || t('unnamed')
  saveGrimoire(grimoire)
  updateSlotButtons()
})
toolDrawBtn.addEventListener('click', () => setTool('draw'))
toolPanBtn.addEventListener('click', () => setTool('pan'))
toolEraseBtn.addEventListener('click', () => setTool('erase'))
toolStartBtn.addEventListener('click', () => setTool('start'))
document.getElementById('zoomInBtn')!.addEventListener('click', () => editor.zoomBy(1.2))
document.getElementById('zoomOutBtn')!.addEventListener('click', () => editor.zoomBy(0.84))
document.getElementById('centerBtn')!.addEventListener('click', () => editor.recenter())
document.getElementById('undoBtn')!.addEventListener('click', () => editor.undo())
document.getElementById('clearBtn')!.addEventListener('click', () => editor.clear())
document.getElementById('resetBtn')!.addEventListener('click', resetAllPresets)
exportBtn.addEventListener('click', () => {
  const code = encodeStarCode(grimoire[activeSlot])
  codeInput.value = code
  void navigator.clipboard?.writeText(code)
  exportBtn.textContent = t('copied')
  window.setTimeout(() => {
    exportBtn.textContent = t('exportBtn')
  }, 1000)
})
document.getElementById('importBtn')!.addEventListener('click', () => {
  const decoded = decodeStarCode(codeInput.value)
  if (!decoded) {
    codeInput.value = t('invalidCode')
    return
  }
  grimoire[activeSlot] = decoded
  compiledMap[activeSlot] = compileSpell(decoded)
  saveGrimoire(grimoire)
  selectSlot(activeSlot)
})
window.addEventListener('keydown', (e) => {
  if (rebindingSlot) {
    e.preventDefault()
    e.stopPropagation()
    if (e.code === 'Escape') {
      setRebindingSlot(null)
      return
    }
    const targetSlot = rebindingSlot
    const prevCode = keybinds[targetSlot]
    for (const k of SLOT_KEYS) {
      if (k !== targetSlot && keybinds[k] === e.code) keybinds[k] = prevCode
    }
    keybinds[targetSlot] = e.code
    saveKeybinds(keybinds)
    setRebindingSlot(null)
    updateSlotButtons()
    return
  }
  if (e.key === 'Escape') {
    closeManual()
    return
  }
  if (!manualModal.classList.contains('hidden')) return
  if (document.activeElement === spellNameInput || document.activeElement === codeInput) return
  if (mode === 'prep') {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      editor.undo()
      return
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'KeyR' && editor.getGuideGlyph()) {
      e.preventDefault()
      editor.rotateGuide()
      return
    }
    if (e.code === 'KeyP') {
      e.preventDefault()
      if (!e.repeat) togglePreviewRun()
      return
    }
    if (e.code === 'KeyN') {
      e.preventDefault()
      stepPreviewOnce()
      return
    }
    if (e.code === 'KeyX') {
      e.preventDefault()
      if (!e.repeat) stopPreview()
      return
    }
    if (e.code === 'KeyV') {
      e.preventDefault()
      if (!e.repeat) cyclePreviewSpeed()
      return
    }
    if (e.code === 'Digit1') {
      e.preventDefault()
      setTool('draw')
      return
    }
    if (e.code === 'Digit2') {
      e.preventDefault()
      setTool('pan')
      return
    }
    if (e.code === 'Digit3') {
      e.preventDefault()
      setTool('erase')
      return
    }
    if (e.code === 'Digit4') {
      e.preventDefault()
      setTool('start')
      return
    }
    if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
      e.preventDefault()
      editor.zoomBy(0.84)
      return
    }
    if (e.code === 'Equal' || e.code === 'NumpadAdd') {
      e.preventDefault()
      editor.zoomBy(1.2)
      return
    }
    if (e.code === 'KeyC') {
      e.preventDefault()
      editor.recenter()
      return
    }
    if (e.code === 'KeyZ') {
      e.preventDefault()
      editor.undo()
      return
    }
    if (e.code === 'Delete') {
      e.preventDefault()
      if (!e.repeat) editor.clear()
      return
    }
    if (e.code === 'Digit0') {
      e.preventDefault()
      if (!e.repeat) resetAllPresets()
      return
    }
  }
  if (mode === 'combat') {
    for (const k of SLOT_KEYS) {
      if (keybinds[k] === e.code) {
        e.preventDefault()
        if (!e.repeat) triggerSlot(k)
        return
      }
    }
  }
}, true)
window.addEventListener('resize', () => {
  if (mode === 'prep') editor.resize()
  else arena.resize()
})
updateMuteButton()
selectSlot('S1')
applyI18n()
setMode('prep')
let lastTime = performance.now()
const loop = (now: number): void => {
  const dt = Math.min(0.05, (now - lastTime) / 1000)
  lastTime = now
  if (mode === 'prep') {
    if (previewThread && previewThread.active && !previewPaused) {
      previewThread.step(
        dt,
        dummyPrepState,
        (ev) => {
          previewLastCast = ev
        },
        (id, pt) => {
          editor.triggerPulse(id, pt)
        }
      )
      if (!previewThread.active) previewFinished = true
      updatePreviewHud()
    }
    const sparks = previewThread && previewThread.active ? previewThread.getSparkStates() : []
    editor.render(dt, sparks)
  } else {
    arena.update(dt)
    const state = arena.getState()
    let changed = false
    for (const [slot, th] of threads) {
      const wasActive = th.active
      const compiled = compiledMap[slot]
      th.step(dt, state, (ev) => dispatchCastToArena(slot, compiled, ev))
      if (wasActive && !th.active) {
        threads.delete(slot)
        changed = true
      }
    }
    for (let i = subThreads.length - 1; i >= 0; i--) {
      const sub = subThreads[i]
      if (sub.tracker) {
        const pos = sub.tracker()
        if (sub.stopOnDeadTracker && !pos.alive) {
          sub.thread.active = false
          subThreads.splice(i, 1)
          continue
        }
        sub.origin.x = pos.x
        sub.origin.z = pos.z
      }
      const compiled = compiledMap[sub.thread.slot]
      sub.thread.step(dt, state, (ev) => dispatchCastToArena(sub.thread.slot, compiled, ev, { x: sub.origin.x, z: sub.origin.z }, sub.depth))
      if (!sub.thread.active) subThreads.splice(i, 1)
    }
    if (changed) updateSlotButtons()
    arena.render()
    hpText.textContent = `${t('hp')} ${state.hp}`
    let activeCount = 0
    for (const th of threads.values()) {
      if (th.active) activeCount++
    }
    sparksText.textContent = `${t('sparks')} ${activeCount + subThreads.length}`
    shieldText.textContent = `${t('shield')} ${state.shields}`
    scoreText.textContent = `${t('score')} ${state.score}`
    let stackPreview = t('empty')
    for (const th of threads.values()) {
      if (th.active && th.stack.length > 0) {
        stackPreview = th.stack.slice(-6).map((n) => Number(n.toFixed(2))).join(' , ')
        break
      }
    }
    combatStackText.textContent = `${t('stack')} ${stackPreview}`
  }
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
