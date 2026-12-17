import './style.css'
import type { AppMode, CompiledSpell, GlyphCategory, LastActionLog, SlotKey, SpellData, TutorialStepId } from './types'
import { GLYPH_LIST } from './glyphs'
import { createDefaultGrimoire, decodeStarCode, encodeStarCode, formatKeyCode, getRecipeSpell, getTutorialSpell, loadGrimoire, loadKeybinds, saveGrimoire, saveKeybinds, SLOT_KEYS } from './codec'
import { HexEditor, type EditorTool } from './editor'
import { CombatArena } from './combat'
import { getLangSetting, onBrowserLanguageChange, setLangSetting, t, tCategory, tFocusKind, tGlyph, tTutorial, translateDefaultName, type Lang, type LangSetting, type TextKey } from './i18n'
import { buildGlyphSvg, getManualSections, type ManualTabId } from './manual'
import { compileSpell, PreviewWorldBridge, SpellThread } from './vm'
import { sfx } from './audio'
const COMBAT_EDGES_PER_SEC = 18
const TUTORIAL_STORAGE_KEY = 'starhex_tutorial_done_v2'
const TUTORIAL_STEPS: readonly TutorialStepId[] = ['step1', 'step2', 'step3', 'step4', 'step5']
const prepView = document.getElementById('prepView') as HTMLElement
const combatView = document.getElementById('combatView') as HTMLElement
const modePrepBtn = document.getElementById('modePrepBtn') as HTMLButtonElement
const modeCombatBtn = document.getElementById('modeCombatBtn') as HTMLButtonElement
const muteBtn = document.getElementById('muteBtn') as HTMLButtonElement
const tutorialBtn = document.getElementById('tutorialBtn') as HTMLButtonElement | null
const manualBtn = document.getElementById('manualBtn') as HTMLButtonElement
const manualModal = document.getElementById('manualModal') as HTMLDivElement
const manualCloseBtn = document.getElementById('manualCloseBtn') as HTMLButtonElement
const manualTabs = document.getElementById('manualTabs') as HTMLElement
const manualContent = document.getElementById('manualContent') as HTMLElement
const tutorialCard = document.getElementById('tutorialCard') as HTMLDivElement | null
const tutorialStepBadge = document.getElementById('tutorialStepBadge') as HTMLSpanElement | null
const tutorialTitleEl = document.getElementById('tutorialTitleEl') as HTMLElement | null
const tutorialGoalEl = document.getElementById('tutorialGoalEl') as HTMLElement | null
const tutorialHintEl = document.getElementById('tutorialHintEl') as HTMLElement | null
const tutorialStatusEl = document.getElementById('tutorialStatusEl') as HTMLSpanElement | null
const tutorialPrevBtn = document.getElementById('tutorialPrevBtn') as HTMLButtonElement | null
const tutorialLoadBtn = document.getElementById('tutorialLoadBtn') as HTMLButtonElement | null
const tutorialNextBtn = document.getElementById('tutorialNextBtn') as HTMLButtonElement | null
const tutorialSkipBtn = document.getElementById('tutorialSkipBtn') as HTMLButtonElement | null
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
const reactionBadge = document.getElementById('reactionBadge') as HTMLDivElement | null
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
const previewBridge = new PreviewWorldBridge()
const arena = new CombatArena(arenaCanvas)
let activeSlot: SlotKey = 'S1'
let rebindingSlot: SlotKey | null = null
let mode: AppMode = 'prep'
let activeManualTab: ManualTabId = 'basics'
let activeDrawerCat: GlyphCategory = 'entity'
let previewThread: SpellThread | null = null
let previewPaused = false
let previewFinished = false
let previewLastAction: LastActionLog | null = null
const speedSteps = [1, 2, 0.5]
let speedIndex = 0
let tutorialOpen = localStorage.getItem(TUTORIAL_STORAGE_KEY) !== '1'
let tutorialIndex = 0
const completedSteps = new Set<TutorialStepId>()
const updateMuteButton = (): void => {
  muteBtn.textContent = sfx.isMuted() ? t('muteOff') : t('muteOn')
}
window.addEventListener('pointerdown', () => {
  sfx.unlock()
}, { passive: true })
window.addEventListener('keydown', () => {
  sfx.unlock()
}, { passive: true })
const getPreviewSpeed = (): number => 7.5 * speedSteps[speedIndex]
const formatActionSummary = (act: LastActionLog | null): string => {
  if (!act) return t('actNone')
  const name = tGlyph(act.glyph).name
  return `${tFocusKind(act.focusKind)} · ${name}`
}
const checkTutorialGoal = (): void => {
  if (!tutorialOpen || tutorialIndex >= TUTORIAL_STEPS.length || !previewThread) return
  const stepId = TUTORIAL_STEPS[tutorialIndex]
  const ex = previewThread.executedGlyphs
  const comp = compiledMap[activeSlot]
  let ok = false
  if (stepId === 'step1') {
    ok = ex.has('ENT_CORE') && ex.has('PHY_HEAT') && ex.has('PHY_FORCE')
  } else if (stepId === 'step2') {
    ok = (previewThread.usedFork || previewThread.usedSteer) && (ex.has('CTL_LEFT') || ex.has('CTL_RIGHT') || ex.has('SEN_TOUCH'))
  } else if (stepId === 'step3') {
    ok = ex.has('ENT_CORE') && ex.has('PHY_CHARGE') && ex.has('ENT_RELEASE')
  } else if (stepId === 'step4') {
    ok = ex.has('PHY_VITAL') && (ex.has('PHY_TIME') || ex.has('PHY_SOLID'))
  } else if (stepId === 'step5') {
    ok = comp.hasLoop && ex.has('ENT_CORE') && ex.has('PHY_VITAL')
  }
  if (ok && !completedSteps.has(stepId)) {
    completedSteps.add(stepId)
    sfx.play('shield', 0.65, 1.25)
    renderTutorial()
  }
}
const renderTutorial = (): void => {
  if (!tutorialCard) return
  tutorialCard.classList.toggle('hidden', !tutorialOpen || mode !== 'prep')
  if (!tutorialOpen) return
  if (tutorialIndex >= TUTORIAL_STEPS.length) {
    if (tutorialStepBadge) tutorialStepBadge.textContent = `${TUTORIAL_STEPS.length} / ${TUTORIAL_STEPS.length}`
    if (tutorialTitleEl) tutorialTitleEl.textContent = t('tutorialDone')
    if (tutorialGoalEl) tutorialGoalEl.textContent = t('tutorialDoneDesc')
    if (tutorialHintEl) tutorialHintEl.textContent = ''
    if (tutorialStatusEl) {
      tutorialStatusEl.textContent = '✓'
      tutorialStatusEl.classList.add('done')
    }
    if (tutorialPrevBtn) tutorialPrevBtn.disabled = false
    if (tutorialLoadBtn) tutorialLoadBtn.classList.add('hidden')
    if (tutorialNextBtn) tutorialNextBtn.textContent = t('tutorialSkip')
    return
  }
  const stepId = TUTORIAL_STEPS[tutorialIndex]
  const info = tTutorial(stepId)
  const done = completedSteps.has(stepId)
  if (tutorialStepBadge) tutorialStepBadge.textContent = `${tutorialIndex + 1} / ${TUTORIAL_STEPS.length}`
  if (tutorialTitleEl) tutorialTitleEl.textContent = info.title
  if (tutorialGoalEl) tutorialGoalEl.textContent = info.goal
  if (tutorialHintEl) tutorialHintEl.textContent = info.hint
  if (tutorialStatusEl) {
    tutorialStatusEl.textContent = done ? '✓' : '·'
    tutorialStatusEl.classList.toggle('done', done)
  }
  if (tutorialPrevBtn) tutorialPrevBtn.disabled = tutorialIndex === 0
  if (tutorialLoadBtn) {
    tutorialLoadBtn.classList.remove('hidden')
    tutorialLoadBtn.textContent = t('tutorialLoad')
  }
  if (tutorialNextBtn) tutorialNextBtn.textContent = t('tutorialNext')
  if (tutorialSkipBtn) tutorialSkipBtn.textContent = t('tutorialSkip')
  if (tutorialPrevBtn) tutorialPrevBtn.textContent = t('tutorialPrev')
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
  const steerTag = previewThread && previewThread.steer !== 0 ? ` · ${tGlyph(previewThread.steer < 0 ? 'CTL_LEFT' : 'CTL_RIGHT').short}` : ''
  prepStackText.textContent = `${t('stack')} ${stackItems || t('empty')}${steerTag}`
  const snap = previewThread ? previewBridge.getFocus(previewThread.focusId) : previewBridge.getFocus(0)
  const focusState = `${tFocusKind(snap.kind)} · T${Math.round(snap.heat)} Q${Math.round(snap.charge)} D${Number(snap.density.toFixed(1))} V${Math.round(snap.vital)} S${Number(snap.timeScale.toFixed(1))}`
  prepPouchText.textContent = `${t('pouch')} ${focusState}`
  prepActText.textContent = `${t('lastAct')} ${formatActionSummary(previewLastAction)}`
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
  const categories: GlyphCategory[] = ['entity', 'physics', 'sensor', 'logic']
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
const loadSpellIntoActiveSlot = (spell: SpellData, autoRun = false): void => {
  grimoire[activeSlot] = spell
  compiledMap[activeSlot] = compileSpell(spell)
  saveGrimoire(grimoire)
  selectSlot(activeSlot)
  if (autoRun) togglePreviewRun()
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
    if (item.recipeId) {
      const rid = item.recipeId
      const loadBtn = document.createElement('button')
      loadBtn.className = 'mini-btn recipe-load-btn'
      loadBtn.textContent = t('loadRecipeBtn')
      loadBtn.addEventListener('click', () => {
        const sp = getRecipeSpell(rid)
        if (!sp) return
        closeManual()
        if (mode !== 'prep') setMode('prep')
        loadSpellIntoActiveSlot(sp, true)
      })
      body.appendChild(loadBtn)
    }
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
  updateMuteButton()
  updateSlotButtons()
  updatePreviewHud()
  renderDrawer()
  renderManual()
  renderTutorial()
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
  previewLastAction = null
  previewBridge.reset()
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
      previewLastAction = null
      previewBridge.reset()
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
  previewBridge.reset()
  previewLastAction = null
  previewFinished = false
  previewPaused = false
  previewThread = new SpellThread(activeSlot, compiled, getPreviewSpeed())
  previewThread.init(previewBridge, (id, pt) => editor.triggerPulse(id, pt))
  previewLastAction = previewThread.lastAction
  checkTutorialGoal()
  if (!previewThread.active) previewFinished = true
  updatePreviewHud()
}
const stepPreviewOnce = (): void => {
  const compiled = compiledMap[activeSlot]
  if (!compiled.startKey) return
  if (!previewThread || !previewThread.active) {
    editor.clearEffects()
    previewBridge.reset()
    previewLastAction = null
    previewFinished = false
    previewPaused = true
    previewThread = new SpellThread(activeSlot, compiled, getPreviewSpeed())
    previewThread.init(previewBridge, (id, pt) => editor.triggerPulse(id, pt))
    previewLastAction = previewThread.lastAction
    checkTutorialGoal()
    if (!previewThread.active) previewFinished = true
    updatePreviewHud()
    return
  }
  previewPaused = true
  previewBridge.tick(0.18)
  previewThread.stepOnce(previewBridge, (id, pt) => editor.triggerPulse(id, pt))
  previewLastAction = previewThread.lastAction
  checkTutorialGoal()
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
    updateSlotButtons()
    editor.resize()
    renderTutorial()
  } else {
    stopPreview()
    renderTutorial()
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
  const th = new SpellThread(slot, compiled, COMBAT_EDGES_PER_SEC)
  th.init(arena)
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
const closeTutorial = (): void => {
  tutorialOpen = false
  localStorage.setItem(TUTORIAL_STORAGE_KEY, '1')
  renderTutorial()
}
const openTutorial = (): void => {
  tutorialOpen = true
  if (tutorialIndex >= TUTORIAL_STEPS.length) tutorialIndex = 0
  if (mode !== 'prep') setMode('prep')
  renderTutorial()
}
muteBtn.addEventListener('click', () => {
  sfx.unlock()
  sfx.toggleMute()
  updateMuteButton()
})
tutorialBtn?.addEventListener('click', () => {
  if (tutorialOpen && mode === 'prep') closeTutorial()
  else openTutorial()
})
tutorialPrevBtn?.addEventListener('click', () => {
  if (tutorialIndex > 0) {
    tutorialIndex -= 1
    renderTutorial()
  }
})
tutorialNextBtn?.addEventListener('click', () => {
  if (tutorialIndex >= TUTORIAL_STEPS.length) {
    closeTutorial()
    return
  }
  tutorialIndex += 1
  if (tutorialIndex >= TUTORIAL_STEPS.length) {
    localStorage.setItem(TUTORIAL_STORAGE_KEY, '1')
  }
  renderTutorial()
})
tutorialLoadBtn?.addEventListener('click', () => {
  if (tutorialIndex >= TUTORIAL_STEPS.length) return
  const stepId = TUTORIAL_STEPS[tutorialIndex]
  loadSpellIntoActiveSlot(getTutorialSpell(stepId), true)
})
tutorialSkipBtn?.addEventListener('click', closeTutorial)
modePrepBtn.addEventListener('click', () => setMode('prep'))
modeCombatBtn.addEventListener('click', () => setMode('combat'))
document.getElementById('enterCombatBtn')!.addEventListener('click', () => setMode('combat'))
document.getElementById('backPrepBtn')!.addEventListener('click', () => setMode('prep'))
document.getElementById('restartBattleBtn')!.addEventListener('click', () => {
  threads.clear()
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
  loadSpellIntoActiveSlot(decoded, false)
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
selectSlot('S1')
applyI18n()
setMode('prep')
let lastTime = performance.now()
const loop = (now: number): void => {
  const dt = Math.min(0.05, (now - lastTime) / 1000)
  lastTime = now
  if (mode === 'prep') {
    if (previewThread && previewThread.active && !previewPaused) {
      previewBridge.tick(dt)
      previewThread.step(dt, previewBridge, (id, pt) => editor.triggerPulse(id, pt))
      previewLastAction = previewThread.lastAction
      checkTutorialGoal()
      if (!previewThread.active) previewFinished = true
      updatePreviewHud()
    }
    const sparks = previewThread && previewThread.active ? previewThread.getSparkStates() : []
    editor.render(dt, sparks)
  } else {
    arena.update(dt)
    let changed = false
    for (const [slot, th] of threads) {
      const wasActive = th.active
      th.step(dt, arena)
      if (wasActive && !th.active) {
        threads.delete(slot)
        changed = true
      }
    }
    if (changed) updateSlotButtons()
    arena.render()
    const hud = arena.getHudState()
    hpText.textContent = `${t('hp')} ${hud.hp}`
    sparksText.textContent = `${t('cores')} ${hud.coreCount}`
    shieldText.textContent = `${t('shield')} ${hud.shields}`
    scoreText.textContent = `${t('score')} ${hud.score}`
    if (reactionBadge) {
      reactionBadge.textContent = hud.reactionText
      reactionBadge.classList.toggle('visible', hud.reactionText.length > 0)
    }
    let stackPreview = t('empty')
    let manaPreview = ''
    for (const th of threads.values()) {
      if (th.active) {
        manaPreview = `${t('mana')} ${Math.round(th.mana)} · `
        if (th.stack.length > 0) {
          stackPreview = th.stack.slice(-6).map((n) => Number(n.toFixed(2))).join(' , ')
        }
        break
      }
    }
    combatStackText.textContent = `${manaPreview}${t('stack')} ${stackPreview}`
  }
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
