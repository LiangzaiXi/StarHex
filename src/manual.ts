import type { GlyphCategory, GlyphId } from './types'
import { GLYPH_LIST, GLYPH_MAP, HEX_DIRS, hexToCartesian } from './glyphs'
import { getLang, tCategory, tGlyph, tTurn, type Lang } from './i18n'
import { getRecipeSpell } from './codec'
import { compileSpell } from './vm'
export type ManualTabId = 'basics' | 'coupling' | 'recipes' | 'prompt' | 'entity' | 'physics' | 'sensor' | 'logic'
export interface ManualItem {
  title: string
  desc: string
  tag?: string
  glyphId?: GlyphId
  recipeId?: string
  diagramSvg?: string
}
export interface ManualSection {
  id: ManualTabId
  tabLabel: string
  intro: string
  items: ManualItem[]
  promptText?: string
  copyLabel?: string
  copiedLabel?: string
  promptHint?: string
}
const AI_PROMPT_ZH = [
  '你现在是星咒 StarHex 六边形网格法术设计师。请严格按照以下规则，根据我的需求设计法术，并用屏幕六向箭头给出可以直接在空白画布上一笔连画的画法。',
  '',
  '一、画布六个方向与坐标增量',
  '顺时针编号 0 到 5：',
  '0 号 → 正右，坐标 +1, 0',
  '1 号 ↘ 右下，坐标 0, +1',
  '2 号 ↙ 左下，坐标 -1, +1',
  '3 号 ← 正左，坐标 -1, 0',
  '4 号 ↖ 左上，坐标 0, -1',
  '5 号 ↗ 右上，坐标 +1, -1',
  '',
  '二、相对转角计算公式',
  '设当前朝向编号为 d，下一步朝向编号为 nd：',
  '直走 F：nd = d',
  '右60 R：nd = d + 1 取模 6，顺时针转一格',
  '右120 SR：nd = d + 2 取模 6，顺时针转两格',
  '左60 L：nd = d + 5 取模 6，逆时针转一格',
  '左120 SL：nd = d + 4 取模 6，逆时针转两格',
  '禁止 180 度掉头，即不能走 d + 3 取模 6',
  '',
  '三、起手与静音导线规则',
  '1. 玩家在空白画布画出的第一步会自动放置起点并将初始发射朝向设为该步方向。因此你必须固定用第一步 → 从坐标 0,0 走到 1,0 作为起手引线，此时第一步相对转角为直走 F，不触发指令，画完后位置在 1,0，当前朝向为 0 号 →。',
  '2. 以下三种走法是纯静音导线，用来调整位置或避免撞点，走完自动清空指令缓存：',
  '   直走 F 占 1 步',
  '   左60 接 直走 即 L → F 占 2 步',
  '   右60 接 直走 即 R → F 占 2 步',
  '3. 除静音导线外，所有指令严格无前缀冲突，走完最后一步瞬间触发并清空缓存。无魔力限制，导线与算术逻辑以 4.5 倍极速过线。',
  '',
  '四、全部 24 条指令词表',
  '造球与焦点：',
  '凝核 L → L：在法杖尖端暗中蓄力新魔法球并切焦过去，直到推力、释放、活化或停顿才成型显形',
  '释放 R → R：栈空或 1 在鼠标处直接引爆；栈顶 2 到 12 且球为低密实态时同一帧向 360 度同时齐射对应道数贯穿激光；栈顶为负数时在鼠标处塌缩出吸怪黑洞',
  '选焦 L → R：栈空或 0 切回法师自身；正整数切到指定编号魔法球；负 1 锁最近敌人；负 2 切最近魔法球',
  '六大元素力，栈空默认按正 1 生效：',
  '推力 SL → SR：给焦点施力，栈顶有数字按该弧度方向推，栈空默认往鼠标推；低密实球连吃 2 次推力直接从法杖射出贯穿激光；推法师自己即瞬移闪现',
  '热能 L → SR：正值火焰灼烧并引爆水球蒸汽；负值极寒减速并冻结敌人进入脆裂态',
  '电荷 SR → SL：注入高压电，水球或高温下自动触发最多 4 段连锁闪电；锁敌直接劈下天雷',
  '密实 R → SL：给球叠 1 层变导电水球，叠 2 层变重岩巨石与挡弹岩墙，砸中冻结怪触发低温脆裂；给球传负值变穿墙幽灵弹；给法师传正值获护盾，传负值隐身脱战',
  '生灭 SL → L：正值给法师回血净化，给重岩球直接活化成自动追怪打架的元素傀儡，给敌人短暂魅惑；负值变紫色秘法死光与驱散',
  '时流 SR → R：正值提高法师移速与法术运转速度，并加速魔法球；负值展开金色时间缓速力场迟缓敌人与敌弹',
  '战场雷达：',
  '方向角 SL → R：栈空或 0 压入最近敌人方向角；栈顶正数压入鼠标方向角；栈顶负数压入回指法师方向角',
  '接触度 L → SL：读取并清零当前焦点刚发生的碰撞或受击次数',
  '勘测 SR → L：栈空或 0 读寿命或血量；1 读敌距；2 读附近敌数；3 读当前球唯一编号；4 读法师移动角',
  '算术与分叉控制：',
  '相加 R → L：弹出栈顶两数相加压回',
  '记忆 R → SR：栈顶非负读取对应编号储物槽，负数弹出下一值存入该正编号槽',
  '压入 1 SL → F → F：往数字栈压入 1',
  '取反 SR → F → F：数字栈有数则栈顶变号，栈空直接压入负 1',
  '复制 SL → F → L：复制栈顶数值',
  '丢弃 SR → F → R：丢弃栈顶数值',
  '相乘 SL → F → R：双目乘法，弹出两数相乘压回',
  '相减 SR → F → L：双目减法，次顶减栈顶压回',
  '折半 SL → F → SL：数字栈有数则栈顶除以 2，栈空直接压入 0.5',
  '交换 SR → F → SR：交换栈顶两数',
  '左拨 SL → F → SR：装填一次性左拐票，下次遇真岔口走最左出口，不误吸十字立交桥',
  '右拨 SR → F → SL：装填一次性右拐票，下次遇真岔口走最右出口，不误吸十字立交桥',
  '',
  '五、已验证箭头范例，从空白画布起手一笔连画',
  '火球飞弹 凝核 → 热能 → 推力：→ ↗ ↖ ← ↗ ← ↗',
  '贯穿激光 凝核 → 热能 → 推力 → 推力：→ ↗ ↖ ← ↗ ← ↗ ← ↗',
  '鼠标爆炸 凝核 → 热能 → 释放：→ ↗ ↖ ← ↗ → ↘',
  '自身回血 选焦 → 生灭：→ ↗ → ↖ ←',
  '极寒冰弹 凝核 → 取反 → 热能 → 推力：→ ↗ ↖ → → → ↗ ↘ ↗ ↘',
  '鼠标黑洞 凝核 → 取反 → 释放：→ ↗ ↖ → → → ↘ ↙',
  '',
  '六、生成法术时的强制自检与输出要求',
  '1. 设计好指令序列后，必须逐格演算当前坐标与朝向编号，并记录已访问顶点集合，严禁线条踩回已经走过的顶点导致自交误触；如果某条指令会撞点，先插入静音导线 F、L → F 或 R → F 绕开再画该指令。',
  '2. 如果我要求循环法术，开头多画 2 步直走 → → → 留出合流跑道，尾部只用静音导线绕回第 2 个顶点并以 60 度顺角汇入跑道。',
  '3. 回复时请严格按下面三段输出，简洁直观：',
  '   第一段：法术效果与指令顺序',
  '   第二段：逐条指令对应的箭头拆解',
  '   第三段：完整的一行连续箭头画法，只包含 → ↘ ↙ ← ↖ ↗，方便我直接照着在空白画布上一笔画完',
  '',
  '现在请听我的法术需求：'
].join('\n')
const AI_PROMPT_EN = [
  'You are a StarHex hex-grid spell designer. Follow these exact rules and output arrow drawing instructions that I can trace in one continuous stroke on a blank canvas.',
  '',
  '1. Six Hex Directions in Clockwise Order 0 to 5',
  '0: → East, delta +1, 0',
  '1: ↘ South-East, delta 0, +1',
  '2: ↙ South-West, delta -1, +1',
  '3: ← West, delta -1, 0',
  '4: ↖ North-West, delta 0, -1',
  '5: ↗ North-East, delta +1, -1',
  '',
  '2. Relative Turn Math',
  'From current direction d to next direction nd modulo 6:',
  'Straight F: nd = d',
  'Right 60 R: nd = d + 1 mod 6',
  'Sharp Right 120 SR: nd = d + 2 mod 6',
  'Left 60 L: nd = d + 5 mod 6',
  'Sharp Left 120 SL: nd = d + 4 mod 6',
  '180 degree reverse d + 3 mod 6 is forbidden.',
  '',
  '3. Start Wire and Silent Routing',
  'Always begin with one step → from 0,0 to 1,0. On a blank canvas this sets Start at 0,0 heading 0 → and acts as a silent 1-step F wire so the buffer stays empty at 1,0 heading →.',
  'Silent routing wires that reset the buffer with zero effect: F 1 step, L → F 2 steps, R → F 2 steps.',
  'All other opcodes are prefix-free and fire immediately on their final step. There is no mana limit, and wires plus logic run at 4.5x speed.',
  '',
  '4. Complete 24 Opcodes',
  'Core L → L: silently channels a new spell core at staff tip and focuses it',
  'Release R → R: empty or 1 blasts at cursor; 2 to 12 on light core fires simultaneous 360 degree piercing lasers; negative collapses a black hole at cursor',
  'Focus L → R: empty or 0 returns to wizard; positive targets core ID; -1 locks nearest enemy; -2 picks nearest core',
  'Force SL → SR: pushes focus along top angle or mouse if empty; 2 pushes on light core fires piercing laser directly from staff; on wizard teleports',
  'Heat L → SR: positive fire burns and boils water; negative chills and freezes enemies brittle',
  'Charge SR → SL: up to 4-hop chain lightning across wet or hot targets; on locked enemy calls thunderbolt',
  'Density R → SL: on core 1 makes conductive water, 2 makes boulders and walls that shatter frozen foes, negative makes ghost orbs; on wizard positive shields, negative turns invisible',
  'Vital SL → L: positive heals wizard, animates solid core into autonomous golem, or charms foe; negative fires arcane death energy',
  'Time SR → R: positive hastens wizard or core; negative deploys slow-motion field',
  'Angle SL → R: 0 or empty pushes nearest enemy angle; positive pushes mouse angle; negative pushes angle back to wizard',
  'Contact L → SL: pushes and clears recent collision count on focus',
  'Scan SR → L: 0 life or HP, 1 enemy dist, 2 nearby count, 3 exact core ID, 4 wizard move angle',
  'Add R → L: pops two numbers and pushes sum',
  'Memory R → SR: non-negative reads slot, negative stores next value into that slot',
  'Push 1 SL → F → F: pushes 1',
  'Negate SR → F → F: negates top, or pushes -1 if stack is empty',
  'Copy SL → F → L: duplicates top',
  'Drop SR → F → R: discards top',
  'Multiply SL → F → R: binary multiply',
  'Subtract SR → F → L: binary subtract',
  'Half SL → F → SL: halves top, or pushes 0.5 if stack is empty',
  'Swap SR → F → SR: swaps top two values',
  'Steer L SL → F → SR: one-shot left turn at next true branch ignoring crossing bridges',
  'Steer R SR → F → SL: one-shot right turn at next true branch ignoring crossing bridges',
  '',
  '5. Verified Examples from Blank Canvas',
  'Fireball Core → Heat → Force: → ↗ ↖ ← ↗ ← ↗',
  'Piercing Laser Core → Heat → Force → Force: → ↗ ↖ ← ↗ ← ↗ ← ↗',
  'Cursor Blast Core → Heat → Release: → ↗ ↖ ← ↗ → ↘',
  'Self Heal Focus → Vital: → ↗ → ↖ ←',
  'Ice Freeze Shot Core → Negate → Heat → Force: → ↗ ↖ → → → ↗ ↘ ↗ ↘',
  'Cursor Black Hole Core → Negate → Release: → ↗ ↖ → → → ↘ ↙',
  '',
  '6. Verification and Output Format',
  'Track coordinates q,r, heading 0..5, and visited vertices step by step. Never revisit an existing vertex unless merging a loop at 60 degrees into a straight runway. Insert silent wires F, L → F, or R → F whenever needed to avoid collisions.',
  'Reply with three concise parts: 1. Opcode list, 2. Arrows per opcode, 3. One single-line arrow string using only → ↘ ↙ ← ↖ ↗.',
  '',
  'Here is the spell I want:'
].join('\n')
const PROMPT_UI: Record<Lang, { tab: string; intro: string; copy: string; copied: string; hint: string; text: string }> = {
  'zh-CN': {
    tab: 'AI 生成提示词',
    intro: '点击下方按钮一键复制提示词发给任意大语言模型，再说出你想要的魔法效果，它会直接用箭头一步步画出画法。',
    copy: '一键复制 AI 提示词',
    copied: '已复制到剪贴板',
    hint: '用法：复制后粘贴发给任意大模型，在末尾写上你的要求，例如 给我画一个先冰冻再爆炸的循环法术，拿到箭头序列后在空白画布从左往右照着一笔画完即可。',
    text: AI_PROMPT_ZH
  },
  'zh-TW': {
    tab: 'AI 生成提示詞',
    intro: '點擊下方按鈕一鍵複製提示詞發給任意大語言模型，說出你想要的魔法效果即可直接獲得箭頭畫法。',
    copy: '一鍵複製 AI 提示詞',
    copied: '已複製到剪貼簿',
    hint: '用法：貼上給任意大模型後在末尾寫上需求，拿到箭頭序列在空白畫布照著一筆畫完即可。',
    text: AI_PROMPT_ZH
  },
  en: {
    tab: 'AI Prompt',
    intro: 'Copy this prompt to any LLM, describe the spell you want, and get ready-to-trace arrow instructions.',
    copy: 'Copy AI Prompt',
    copied: 'Copied to Clipboard',
    hint: 'Paste into any LLM, append your desired spell idea at the end, then trace the returned arrow sequence on a blank canvas in one stroke.',
    text: AI_PROMPT_EN
  },
  ja: {
    tab: 'AI プロンプト',
    intro: '下のプロンプトを任意の LLM に貼り付けて欲しい魔法を伝えると、矢印の描き方を自動生成できます。',
    copy: 'AI プロンプトをコピー',
    copied: 'コピーしました',
    hint: '任意の LLM に貼り付け、末尾に作りたい魔法を書いて送信してください。',
    text: AI_PROMPT_EN
  },
  ko: {
    tab: 'AI 프롬프트',
    intro: '아래 프롬프트를 원하는 LLM에 붙여넣고 만들고 싶은 마법을 말하면 화살표 그리기 순서를 바로 만들어 줍니다.',
    copy: 'AI 프롬프트 복사',
    copied: '클립보드에 복사됨',
    hint: 'LLM에 붙여넣고 끝에 원하는 마법 효과를 적으면 빈 캔버스에 한 번에 그릴 화살표를 받을 수 있습니다.',
    text: AI_PROMPT_EN
  },
  es: {
    tab: 'Prompt IA',
    intro: 'Copia este prompt en cualquier LLM, describe tu hechizo y recibe la secuencia exacta de flechas para dibujarlo.',
    copy: 'Copiar Prompt IA',
    copied: 'Copiado al Portapapeles',
    hint: 'Pega el texto en tu LLM favorito y escribe al final el hechizo que deseas diseñar.',
    text: AI_PROMPT_EN
  }
}
export function buildGlyphSvg(id: GlyphId, size = 68): string {
  const def = GLYPH_MAP[id]
  const pts = def.previewPoints.map(([q, r]) => hexToCartesian(q, r))
  const refA = { x: pts[0].x - 0.85, y: pts[0].y }
  let minX = refA.x
  let maxX = pts[0].x
  let minY = pts[0].y
  let maxY = pts[0].y
  for (const p of pts) {
    if (p.x < minX) minX = p.x
    if (p.x > maxX) maxX = p.x
    if (p.y < minY) minY = p.y
    if (p.y > maxY) maxY = p.y
  }
  const span = Math.max(1.4, maxX - minX, maxY - minY)
  const pad = size >= 60 ? 12 : 8
  const scale = (size - pad * 2) / span
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  const mapPt = (p: { x: number; y: number }): { x: number; y: number } => ({
    x: size / 2 + (p.x - cx) * scale,
    y: size / 2 + (p.y - cy) * scale
  })
  const mappedRef = mapPt(refA)
  const mapped = pts.map(mapPt)
  const mainColor = def.category === 'physics' ? '#8ce0ff' : (def.category === 'logic' ? '#d5b8ff' : (def.category === 'entity' ? '#fff1cb' : '#edd49c'))
  const refLine = `<line x1="${mappedRef.x.toFixed(1)}" y1="${mappedRef.y.toFixed(1)}" x2="${mapped[0].x.toFixed(1)}" y2="${mapped[0].y.toFixed(1)}" stroke="rgba(214, 186, 128, 0.4)" stroke-width="1.5" stroke-dasharray="2.5 2.5"/>`
  let segs = ''
  let labels = ''
  for (let i = 0; i < mapped.length - 1; i++) {
    const a = mapped[i]
    const b = mapped[i + 1]
    segs += `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${mainColor}" stroke-width="${size >= 60 ? 3 : 2.5}" stroke-linecap="round"/>`
    if (size >= 60) {
      const mx = (a.x + b.x) / 2
      const my = (a.y + b.y) / 2
      labels += `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="6.2" fill="#0c1220" stroke="${mainColor}" stroke-width="1"/><text x="${mx.toFixed(1)}" y="${(my + 3).toFixed(1)}" text-anchor="middle" fill="${mainColor}" font-size="8.5" font-weight="700">${i + 1}</text>`
    }
  }
  const last = mapped[mapped.length - 1]
  const prev = mapped[mapped.length - 2]
  const ang = Math.atan2(last.y - prev.y, last.x - prev.x)
  const ah = size >= 60 ? 5.6 : 4.6
  const a1x = last.x - Math.cos(ang - 0.55) * ah
  const a1y = last.y - Math.sin(ang - 0.55) * ah
  const a2x = last.x - Math.cos(ang + 0.55) * ah
  const a2y = last.y - Math.sin(ang + 0.55) * ah
  const arrow = `<polyline points="${a1x.toFixed(1)},${a1y.toFixed(1)} ${last.x.toFixed(1)},${last.y.toFixed(1)} ${a2x.toFixed(1)},${a2y.toFixed(1)}" fill="none" stroke="${mainColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
  const startDot = `<circle cx="${mapped[0].x.toFixed(1)}" cy="${mapped[0].y.toFixed(1)}" r="${size >= 60 ? 3.2 : 2.4}" fill="#ffffff"/>`
  return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" class="glyph-svg">${refLine}${segs}${arrow}${startDot}${labels}</svg>`
}
function buildRecipePreviewSvg(recipeId: string): string {
  const spell = getRecipeSpell(recipeId)
  if (!spell || spell.edges.length === 0) return ''
  const comp = compileSpell(spell)
  const w = 320
  const h = 112
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const pt of comp.vertexCoords.values()) {
    const c = hexToCartesian(pt[0], pt[1])
    if (c.x < minX) minX = c.x
    if (c.x > maxX) maxX = c.x
    if (c.y < minY) minY = c.y
    if (c.y > maxY) maxY = c.y
  }
  if (!Number.isFinite(minX)) return ''
  const spanX = Math.max(2.2, maxX - minX)
  const spanY = Math.max(1.8, maxY - minY)
  const pad = 16
  const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanY)
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  const mapPt = (pt: [number, number]): { x: number; y: number } => {
    const c = hexToCartesian(pt[0], pt[1])
    return { x: w / 2 + (c.x - cx) * scale, y: h / 2 + (c.y - cy) * scale }
  }
  let svg = `<svg viewBox="0 0 ${w} ${h}" class="manual-diagram-svg"><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="8" fill="#0b101d" stroke="rgba(245,207,122,0.18)"/>`
  for (const wire of comp.wires) {
    const a = mapPt(wire.a)
    const b = mapPt(wire.b)
    const col = wire.reachable ? 'rgba(214,186,128,0.58)' : 'rgba(130,145,175,0.22)'
    svg += `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${col}" stroke-width="2" stroke-linecap="round"/>`
  }
  for (const m of comp.motifs) {
    const col = m.category === 'physics' ? '#8ce0ff' : (m.category === 'logic' ? '#d8bdff' : '#fcebc6')
    for (const [ea, eb] of m.edges) {
      const a = mapPt(ea)
      const b = mapPt(eb)
      svg += `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${col}" stroke-width="3.1" stroke-linecap="round"/>`
    }
  }
  for (const fk of comp.forks) {
    const p = mapPt(fk.pt)
    const col = fk.kind === 'steer' ? '#7ee8ff' : '#d8bdff'
    svg += `<polygon points="${p.x.toFixed(1)},${(p.y - 5.5).toFixed(1)} ${(p.x + 5.5).toFixed(1)},${p.y.toFixed(1)} ${p.x.toFixed(1)},${(p.y + 5.5).toFixed(1)} ${(p.x - 5.5).toFixed(1)},${p.y.toFixed(1)}" fill="#120e22" stroke="${col}" stroke-width="1.5"/>`
  }
  if (comp.startKey) {
    const sp = comp.vertexCoords.get(comp.startKey)
    if (sp) {
      const p = mapPt(sp)
      const dVec = HEX_DIRS[((comp.startDir % 6) + 6) % 6]
      const np = mapPt([sp[0] + dVec[0], sp[1] + dVec[1]])
      const ang = Math.atan2(np.y - p.y, np.x - p.x)
      const ax = p.x + Math.cos(ang) * 14
      const ay = p.y + Math.sin(ang) * 14
      svg += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5.5" fill="none" stroke="#f5cf7a" stroke-width="1.8"/><circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.3" fill="#ffffff"/><line x1="${(p.x + Math.cos(ang) * 5.5).toFixed(1)}" y1="${(p.y + Math.sin(ang) * 5.5).toFixed(1)}" x2="${ax.toFixed(1)}" y2="${ay.toFixed(1)}" stroke="#f5cf7a" stroke-width="1.8"/>`
    }
  }
  const badgeText = `${comp.wires.length} 步 · ${comp.motifs.length} 指令${comp.hasLoop ? ' · 循环' : ''}`
  svg += `<rect x="${w - 114}" y="7" width="106" height="18" rx="4" fill="rgba(12,18,32,0.86)" stroke="rgba(245,207,122,0.3)"/><text x="${w - 61}" y="19" text-anchor="middle" fill="#f5cf7a" font-size="9.5" font-weight="600">${badgeText}</text></svg>`
  return svg
}
function wrapDiagram(inner: string): string {
  return `<svg viewBox="0 0 320 110" class="manual-diagram-svg"><rect x="1" y="1" width="318" height="108" rx="8" fill="#0b101d" stroke="rgba(245,207,122,0.18)"/>${inner}</svg>`
}
function buildConceptDiagram(kind: string, isZh: boolean): string {
  if (kind === 'spark_loop') {
    const t1 = isZh ? '起点出发' : 'START'
    const t2 = isZh ? '火种沿线跑' : 'SPARK RUNS'
    const t3 = isZh ? '连回前面无限连发' : 'LOOP FOREVER'
    const t4 = isZh ? '全程不扣蓝' : 'ZERO MANA'
    return wrapDiagram(
      `<path d="M44 46 L112 46 L146 26 L186 46 L256 46 C284 46 284 86 244 86 L92 86 C64 86 64 56 84 46" fill="none" stroke="rgba(214,186,128,0.62)" stroke-width="3" stroke-linecap="round"/>` +
      `<polyline points="112,46 146,26 186,46" fill="none" stroke="#8ce0ff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<circle cx="44" cy="46" r="10" fill="none" stroke="#f5cf7a" stroke-width="2.2"/><circle cx="44" cy="46" r="3.5" fill="#ffffff"/>` +
      `<line x1="54" y1="46" x2="72" y2="46" stroke="#f5cf7a" stroke-width="2.4"/><polyline points="67,41 73,46 67,51" fill="none" stroke="#f5cf7a" stroke-width="2"/>` +
      `<circle cx="212" cy="46" r="10" fill="rgba(255,232,168,0.28)"/><circle cx="212" cy="46" r="4.5" fill="#ffffff"/>` +
      `<polyline points="150,81 142,86 150,91" fill="none" stroke="#f5cf7a" stroke-width="2"/>` +
      `<rect x="128" y="14" width="36" height="18" rx="4" fill="#10182a" stroke="#8ce0ff"/><text x="146" y="26.5" text-anchor="middle" fill="#c9f3ff" font-size="10" font-weight="700">${isZh ? '出招' : 'CAST'}</text>` +
      `<text x="44" y="72" text-anchor="middle" fill="#f5cf7a" font-size="10">${t1}</text>` +
      `<text x="212" y="30" text-anchor="middle" fill="#fff1cb" font-size="10">${t2}</text>` +
      `<text x="176" y="101" text-anchor="middle" fill="#d8e3f8" font-size="10">${t3}</text>` +
      `<rect x="234" y="10" width="76" height="19" rx="4" fill="rgba(44,232,120,0.16)" stroke="#3ef088"/><text x="272" y="23" text-anchor="middle" fill="#9effc2" font-size="10" font-weight="700">${t4}</text>`
    )
  }
  if (kind === 'wire_vs_op') {
    const t1 = isZh ? '纯电线 不触发' : 'SILENT WIRE'
    const t2 = isZh ? '直走' : 'STRAIGHT'
    const t3 = isZh ? '60度柔弯接直' : '60° THEN F'
    const t4 = isZh ? '双折角 立刻出招' : 'INSTANT CAST'
    return wrapDiagram(
      `<rect x="10" y="10" width="144" height="90" rx="6" fill="rgba(44,232,120,0.06)" stroke="rgba(62,240,136,0.35)"/>` +
      `<text x="82" y="26" text-anchor="middle" fill="#9effc2" font-size="10.5" font-weight="700">✓ ${t1}</text>` +
      `<line x1="26" y1="48" x2="136" y2="48" stroke="#d6ba80" stroke-width="3" stroke-linecap="round"/>` +
      `<text x="82" y="42" text-anchor="middle" fill="#c9d6ed" font-size="9.5">${t2}</text>` +
      `<polyline points="26,82 68,82 94,66 136,66" fill="none" stroke="#d6ba80" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<text x="82" y="94" text-anchor="middle" fill="#c9d6ed" font-size="9.5">${t3}</text>` +
      `<rect x="166" y="10" width="144" height="90" rx="6" fill="rgba(140,224,255,0.07)" stroke="rgba(140,224,255,0.4)"/>` +
      `<text x="238" y="26" text-anchor="middle" fill="#90e2ff" font-size="10.5" font-weight="700">⚡ ${t4}</text>` +
      `<line x1="184" y1="74" x2="214" y2="74" stroke="rgba(214,186,128,0.4)" stroke-width="2" stroke-dasharray="3 3"/>` +
      `<polyline points="214,74 242,46 214,38" fill="none" stroke="#fcebc6" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<circle cx="214" cy="74" r="3" fill="#ffffff"/><circle cx="214" cy="38" r="3.5" fill="#f5cf7a"/>` +
      `<rect x="248" y="47" width="52" height="22" rx="5" fill="#10182a" stroke="#f5cf7a"/><text x="274" y="61" text-anchor="middle" fill="#fff1cb" font-size="10.5" font-weight="700">${isZh ? '凝核' : 'CORE'}</text>` +
      `<text x="238" y="94" text-anchor="middle" fill="#c9d6ed" font-size="9.5">${isZh ? '左60 接 左60' : 'L60 → L60'}</text>`
    )
  }
  if (kind === 'step_guide') {
    const t1 = isZh ? '点右侧图标出虚线描红' : 'CLICK CARD FOR GUIDE'
    const t2 = isZh ? '按 R 旋转' : 'PRESS R'
    const t3 = isZh ? '点起点改朝向' : 'ROTATE START'
    return wrapDiagram(
      `<line x1="26" y1="68" x2="62" y2="68" stroke="rgba(245,207,122,0.35)" stroke-width="2" stroke-dasharray="4 4"/>` +
      `<polyline points="62,68 96,42 134,68" fill="none" stroke="#f5cf7a" stroke-width="3.4" stroke-dasharray="6 4" stroke-linecap="round"/>` +
      `<circle cx="62" cy="68" r="6" fill="rgba(245,207,122,0.22)" stroke="#f5cf7a" stroke-width="1.6"/>` +
      `<rect x="148" y="45" width="58" height="22" rx="5" fill="rgba(245,207,122,0.16)" stroke="#f5cf7a"/><text x="177" y="59" text-anchor="middle" fill="#fff1cb" font-size="10" font-weight="700">${t2}</text>` +
      `<text x="98" y="24" text-anchor="middle" fill="#f5cf7a" font-size="10.5" font-weight="700">${t1}</text>` +
      `<text x="98" y="95" text-anchor="middle" fill="#b9c8e4" font-size="9.5">${isZh ? '沿着虚线拖动直接画完' : 'Drag along dotted path'}</text>` +
      `<line x1="220" y1="16" x2="220" y2="94" stroke="rgba(255,255,255,0.12)" stroke-dasharray="3 3"/>` +
      `<circle cx="270" cy="56" r="14" fill="none" stroke="#f5cf7a" stroke-width="2"/><circle cx="270" cy="56" r="3.5" fill="#ffffff"/>` +
      `<line x1="270" y1="42" x2="270" y2="26" stroke="#f5cf7a" stroke-width="2.2"/><line x1="282" y1="49" x2="296" y2="41" stroke="rgba(245,207,122,0.45)" stroke-width="1.6"/>` +
      `<line x1="282" y1="63" x2="296" y2="71" stroke="rgba(245,207,122,0.45)" stroke-width="1.6"/><line x1="258" y1="49" x2="244" y2="41" stroke="rgba(245,207,122,0.45)" stroke-width="1.6"/>` +
      `<text x="270" y="95" text-anchor="middle" fill="#f5cf7a" font-size="10">${t3}</text>`
    )
  }
  if (kind === 'focus_stack') {
    return wrapDiagram(
      `<text x="74" y="21" text-anchor="middle" fill="#f5cf7a" font-size="10.5" font-weight="700">${isZh ? '焦点 正在操作谁' : 'FOCUS TARGET'}</text>` +
      `<circle cx="34" cy="56" r="15" fill="#182747" stroke="#f5cf7a" stroke-width="2"/><text x="34" y="60" text-anchor="middle" fill="#fff1cb" font-size="10" font-weight="700">${isZh ? '法师' : 'WIZ'}</text>` +
      `<line x1="51" y1="56" x2="67" y2="56" stroke="#8ce0ff" stroke-width="2"/><polyline points="63,52 68,56 63,60" fill="none" stroke="#8ce0ff" stroke-width="1.8"/>` +
      `<circle cx="86" cy="56" r="15" fill="#142d3d" stroke="#8ce0ff" stroke-width="2"/><text x="86" y="60" text-anchor="middle" fill="#c9f3ff" font-size="10" font-weight="700">${isZh ? '球' : 'ORB'}</text>` +
      `<line x1="103" y1="56" x2="119" y2="56" stroke="#ff7a8a" stroke-width="2"/><polyline points="115,52 120,56 115,60" fill="none" stroke="#ff7a8a" stroke-width="1.8"/>` +
      `<circle cx="137" cy="56" r="15" fill="#361829" stroke="#ff7a8a" stroke-width="2"/><text x="137" y="60" text-anchor="middle" fill="#ffc9d2" font-size="10" font-weight="700">${isZh ? '敌人' : 'FOE'}</text>` +
      `<text x="86" y="93" text-anchor="middle" fill="#b9c8e4" font-size="9.5">${isZh ? '凝核抓球 · 选焦切人' : 'Core grabs orb · Focus swaps'}</text>` +
      `<line x1="164" y1="14" x2="164" y2="96" stroke="rgba(255,255,255,0.12)" stroke-dasharray="3 3"/>` +
      `<text x="242" y="21" text-anchor="middle" fill="#d8bdff" font-size="10.5" font-weight="700">${isZh ? '数字栈 拿最上面用' : 'NUMBER STACK'}</text>` +
      `<rect x="180" y="34" width="44" height="18" rx="4" fill="#251a40" stroke="#d8bdff" stroke-width="1.6"/><text x="202" y="46.5" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700">6</text>` +
      `<rect x="180" y="55" width="44" height="17" rx="4" fill="#171429" stroke="rgba(216,189,255,0.45)"/><text x="202" y="67" text-anchor="middle" fill="#c5b4e8" font-size="10">-1</text>` +
      `<line x1="228" y1="43" x2="250" y2="43" stroke="#f5cf7a" stroke-width="2"/><polyline points="246,39 251,43 246,47" fill="none" stroke="#f5cf7a" stroke-width="1.8"/>` +
      `<rect x="255" y="31" width="52" height="25" rx="5" fill="#132638" stroke="#8ce0ff"/><text x="281" y="47" text-anchor="middle" fill="#c9f3ff" font-size="10" font-weight="700">${isZh ? '释放 6道' : '6 BEAMS'}</text>` +
      `<text x="244" y="93" text-anchor="middle" fill="#b9c8e4" font-size="9.5">${isZh ? '栈空时元素默认按 +1' : 'Empty stack defaults to +1'}</text>`
    )
  }
  if (kind === 'branch_rules') {
    return wrapDiagram(
      `<text x="54" y="21" text-anchor="middle" fill="#7ee8ff" font-size="10" font-weight="700">${isZh ? '左拨 强制拐一次' : 'STEER TICKET'}</text>` +
      `<line x1="16" y1="64" x2="96" y2="64" stroke="rgba(214,186,128,0.45)" stroke-width="2.5"/>` +
      `<polyline points="16,64 52,64 84,36" fill="none" stroke="#7ee8ff" stroke-width="3.2" stroke-linecap="round"/>` +
      `<polygon points="52,57 59,64 52,71 45,64" fill="#120e22" stroke="#7ee8ff" stroke-width="1.6"/>` +
      `<text x="54" y="94" text-anchor="middle" fill="#b9c8e4" font-size="9">${isZh ? '无票默认走直' : 'Default straight'}</text>` +
      `<line x1="108" y1="14" x2="108" y2="96" stroke="rgba(255,255,255,0.12)" stroke-dasharray="3 3"/>` +
      `<text x="162" y="21" text-anchor="middle" fill="#9effc2" font-size="10" font-weight="700">${isZh ? '十字立交 直穿' : 'CROSS BRIDGE'}</text>` +
      `<line x1="144" y1="34" x2="180" y2="82" stroke="rgba(214,186,128,0.45)" stroke-width="2.6"/>` +
      `<line x1="122" y1="58" x2="202" y2="58" stroke="#9effc2" stroke-width="3.2"/>` +
      `<polyline points="194,53 202,58 194,63" fill="none" stroke="#9effc2" stroke-width="2"/>` +
      `<text x="162" y="94" text-anchor="middle" fill="#b9c8e4" font-size="9">${isZh ? '不被拨道误吸' : 'Ignores steer'}</text>` +
      `<line x1="214" y1="14" x2="214" y2="96" stroke="rgba(255,255,255,0.12)" stroke-dasharray="3 3"/>` +
      `<text x="267" y="21" text-anchor="middle" fill="#d8bdff" font-size="10" font-weight="700">${isZh ? '对称 Y口 看栈顶' : 'SYMMETRIC Y'}</text>` +
      `<line x1="224" y1="58" x2="256" y2="58" stroke="#d6ba80" stroke-width="2.8"/>` +
      `<line x1="256" y1="58" x2="288" y2="38" stroke="#d8bdff" stroke-width="3"/>` +
      `<line x1="256" y1="58" x2="288" y2="78" stroke="#9fb3d9" stroke-width="2.5" stroke-dasharray="5 3"/>` +
      `<polygon points="256,51 263,58 256,65 249,58" fill="#120e22" stroke="#d8bdff" stroke-width="1.6"/>` +
      `<text x="302" y="41" text-anchor="middle" fill="#d8bdff" font-size="9.5">&gt;0</text>` +
      `<text x="302" y="81" text-anchor="middle" fill="#9fb3d9" font-size="9.5">≤0</text>`
    )
  }
  if (kind === 'speed_flow') {
    return wrapDiagram(
      `<rect x="14" y="16" width="292" height="34" rx="6" fill="rgba(140,224,255,0.08)" stroke="rgba(140,224,255,0.4)"/>` +
      `<text x="26" y="37" fill="#c9f3ff" font-size="11" font-weight="700">${isZh ? '导线 · 算术 · 雷达 · 选焦' : 'WIRE · MATH · SENSOR'}</text>` +
      `<text x="294" y="38" text-anchor="end" fill="#7ee8ff" font-size="13" font-weight="800">4.5x &gt;&gt;&gt;</text>` +
      `<rect x="14" y="60" width="292" height="34" rx="6" fill="rgba(245,207,122,0.08)" stroke="rgba(245,207,122,0.4)"/>` +
      `<text x="26" y="81" fill="#fcebc6" font-size="11" font-weight="700">${isZh ? '凝核 · 释放 · 六大元素施法' : 'ORB · RELEASE · ELEMENTS'}</text>` +
      `<text x="294" y="82" text-anchor="end" fill="#f5cf7a" font-size="12" font-weight="700">${isZh ? '1x 施法节奏' : '1x CAST'}</text>`
    )
  }
  if (kind === 'combo_laser') {
    return wrapDiagram(
      `<circle cx="30" cy="32" r="11" fill="#1e2a45" stroke="#fcebc6" stroke-width="1.8"/><text x="30" y="35.5" text-anchor="middle" fill="#fff1cb" font-size="9.5">${isZh ? '空球' : 'ORB'}</text>` +
      `<text x="52" y="36" fill="#9fb3d9" font-size="12">+</text>` +
      `<rect x="64" y="21" width="46" height="22" rx="4" fill="#132638" stroke="#8ce0ff"/><text x="87" y="35.5" text-anchor="middle" fill="#c9f3ff" font-size="10">${isZh ? '推 ×2' : 'PUSH×2'}</text>` +
      `<text x="122" y="36" fill="#f5cf7a" font-size="13">⇒</text>` +
      `<line x1="142" y1="32" x2="298" y2="32" stroke="#ff7728" stroke-width="8" stroke-linecap="round" opacity="0.35"/>` +
      `<line x1="142" y1="32" x2="298" y2="32" stroke="#ffeec2" stroke-width="3" stroke-linecap="round"/>` +
      `<text x="220" y="20" text-anchor="middle" fill="#ffd9a8" font-size="9.5" font-weight="700">${isZh ? '单道贯穿激光' : 'PIERCING BEAM'}</text>` +
      `<line x1="14" y1="54" x2="306" y2="54" stroke="rgba(255,255,255,0.1)"/>` +
      `<circle cx="30" cy="82" r="11" fill="#1e2a45" stroke="#fcebc6" stroke-width="1.8"/><text x="30" y="85.5" text-anchor="middle" fill="#fff1cb" font-size="9.5">${isZh ? '空球' : 'ORB'}</text>` +
      `<text x="50" y="86" fill="#9fb3d9" font-size="12">+</text>` +
      `<rect x="61" y="71" width="32" height="22" rx="4" fill="#251a40" stroke="#d8bdff"/><text x="77" y="85.5" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="700">6</text>` +
      `<text x="100" y="86" fill="#9fb3d9" font-size="12">+</text>` +
      `<rect x="111" y="71" width="32" height="22" rx="4" fill="#2b2116" stroke="#f5cf7a"/><text x="127" y="85.5" text-anchor="middle" fill="#fff1cb" font-size="10">${isZh ? '爆' : 'REL'}</text>` +
      `<text x="152" y="86" fill="#f5cf7a" font-size="13">⇒</text>` +
      `<g stroke="#ff8c24" stroke-width="4" opacity="0.45"><line x1="205" y1="82" x2="233" y2="82"/><line x1="205" y1="82" x2="177" y2="82"/><line x1="205" y1="82" x2="219" y2="60"/><line x1="205" y1="82" x2="191" y2="104"/><line x1="205" y1="82" x2="191" y2="60"/><line x1="205" y1="82" x2="219" y2="104"/></g>` +
      `<g stroke="#ffeec2" stroke-width="1.8"><line x1="205" y1="82" x2="233" y2="82"/><line x1="205" y1="82" x2="177" y2="82"/><line x1="205" y1="82" x2="219" y2="60"/><line x1="205" y1="82" x2="191" y2="104"/><line x1="205" y1="82" x2="191" y2="60"/><line x1="205" y1="82" x2="219" y2="104"/></g>` +
      `<circle cx="205" cy="82" r="4" fill="#ffffff"/>` +
      `<text x="274" y="86" text-anchor="middle" fill="#ffd9a8" font-size="10" font-weight="700">${isZh ? '360° 同时齐射' : '360° BURST'}</text>`
    )
  }
  if (kind === 'combo_elements') {
    return wrapDiagram(
      `<rect x="10" y="10" width="145" height="40" rx="6" fill="rgba(230,161,101,0.1)" stroke="rgba(230,161,101,0.4)"/>` +
      `<text x="82" y="27" text-anchor="middle" fill="#f5cfa8" font-size="10.5" font-weight="700">${isZh ? '水球 密1 + 热能' : 'WATER + HEAT'}</text>` +
      `<text x="82" y="42" text-anchor="middle" fill="#ffffff" font-size="10">${isZh ? '⇒ 沸腾蒸汽大爆' : '⇒ STEAM BLAST'}</text>` +
      `<rect x="165" y="10" width="145" height="40" rx="6" fill="rgba(230,114,168,0.1)" stroke="rgba(230,114,168,0.45)"/>` +
      `<text x="237" y="27" text-anchor="middle" fill="#ffc4e0" font-size="10.5" font-weight="700">${isZh ? '冰雕 + 巨石 密2' : 'FROZEN + BOULDER'}</text>` +
      `<text x="237" y="42" text-anchor="middle" fill="#ffffff" font-size="10">${isZh ? '⇒ 低温脆裂斩杀' : '⇒ CRYO SHATTER'}</text>` +
      `<rect x="10" y="60" width="145" height="40" rx="6" fill="rgba(76,214,255,0.1)" stroke="rgba(76,214,255,0.4)"/>` +
      `<text x="82" y="77" text-anchor="middle" fill="#bef2ff" font-size="10.5" font-weight="700">${isZh ? '冷球 + 热球相撞' : 'ICE + FIRE HIT'}</text>` +
      `<text x="82" y="92" text-anchor="middle" fill="#ffffff" font-size="10">${isZh ? '⇒ 剧烈温差爆发' : '⇒ THERMAL SHOCK'}</text>` +
      `<rect x="165" y="60" width="145" height="40" rx="6" fill="rgba(201,123,44,0.12)" stroke="rgba(201,123,44,0.45)"/>` +
      `<text x="237" y="77" text-anchor="middle" fill="#f7e4c6" font-size="10.5" font-weight="700">${isZh ? '静止重岩 密2' : 'STILL BOULDER'}</text>` +
      `<text x="237" y="92" text-anchor="middle" fill="#ffffff" font-size="10">${isZh ? '⇒ 实体岩墙挡弹' : '⇒ BLOCKS BOLTS'}</text>`
    )
  }
  if (kind === 'combo_lightning') {
    return wrapDiagram(
      `<circle cx="38" cy="56" r="15" fill="#12304a" stroke="#28cde0" stroke-width="2.2"/><text x="38" y="60" text-anchor="middle" fill="#dffaff" font-size="10" font-weight="700">${isZh ? '水/火' : 'WET'}</text>` +
      `<polyline points="53,56 76,40 88,52 110,36" fill="none" stroke="#38dcf0" stroke-width="4" opacity="0.45"/>` +
      `<polyline points="53,56 76,40 88,52 110,36" fill="none" stroke="#ffffff" stroke-width="1.8"/>` +
      `<circle cx="116" cy="36" r="9" fill="#3a192a" stroke="#ff627d"/><text x="116" y="39.5" text-anchor="middle" fill="#fff" font-size="9">1</text>` +
      `<polyline points="125,38 144,58 156,48 172,66" fill="none" stroke="#38dcf0" stroke-width="4" opacity="0.45"/>` +
      `<polyline points="125,38 144,58 156,48 172,66" fill="none" stroke="#ffffff" stroke-width="1.8"/>` +
      `<circle cx="178" cy="68" r="9" fill="#3a192a" stroke="#ff627d"/><text x="178" y="71.5" text-anchor="middle" fill="#fff" font-size="9">2</text>` +
      `<polyline points="186,64 202,42 214,48 228,34" fill="none" stroke="#38dcf0" stroke-width="3.6" opacity="0.45"/>` +
      `<polyline points="186,64 202,42 214,48 228,34" fill="none" stroke="#ffffff" stroke-width="1.6"/>` +
      `<circle cx="234" cy="34" r="9" fill="#3a192a" stroke="#ff627d"/><text x="234" y="37.5" text-anchor="middle" fill="#fff" font-size="9">3</text>` +
      `<polyline points="242,38 258,64 268,56 282,74" fill="none" stroke="#9166ff" stroke-width="3.2" opacity="0.5"/>` +
      `<polyline points="242,38 258,64 268,56 282,74" fill="none" stroke="#ffffff" stroke-width="1.4"/>` +
      `<circle cx="288" cy="76" r="9" fill="#3a192a" stroke="#ff627d"/><text x="288" y="79.5" text-anchor="middle" fill="#fff" font-size="9">4</text>` +
      `<text x="160" y="99" text-anchor="middle" fill="#9ef4ff" font-size="10" font-weight="700">${isZh ? '导电翻倍 自动连续跳电 4 名敌人 · 锁敌直接劈天雷' : '4-Hop Chain Lightning · Direct Thunderbolt on Locked Foe'}</text>`
    )
  }
  if (kind === 'combo_vortex_zone') {
    return wrapDiagram(
      `<text x="80" y="21" text-anchor="middle" fill="#d8bdff" font-size="10.5" font-weight="700">${isZh ? '取反 + 释放 ⇒ 吸怪黑洞' : 'NEG + REL ⇒ BLACK HOLE'}</text>` +
      `<circle cx="80" cy="60" r="28" fill="rgba(98,36,204,0.18)" stroke="#9b66ff" stroke-width="1.5" stroke-dasharray="6 4"/>` +
      `<circle cx="80" cy="60" r="15" fill="rgba(98,36,204,0.35)" stroke="#d8bdff" stroke-width="1.8"/>` +
      `<circle cx="80" cy="60" r="6" fill="#090514" stroke="#ffffff" stroke-width="1.5"/>` +
      `<line x1="36" y1="60" x2="58" y2="60" stroke="#f2d9ff" stroke-width="1.8"/><polyline points="54,56 59,60 54,64" fill="none" stroke="#f2d9ff" stroke-width="1.6"/>` +
      `<line x1="124" y1="60" x2="102" y2="60" stroke="#f2d9ff" stroke-width="1.8"/><polyline points="106,56 101,60 106,64" fill="none" stroke="#f2d9ff" stroke-width="1.6"/>` +
      `<text x="80" y="100" text-anchor="middle" fill="#c5b4e8" font-size="9.5">${isZh ? '强力拉扯周围怪并撕裂' : 'Pulls & shreds nearby foes'}</text>` +
      `<line x1="160" y1="14" x2="160" y2="96" stroke="rgba(255,255,255,0.12)" stroke-dasharray="3 3"/>` +
      `<text x="240" y="21" text-anchor="middle" fill="#ffd9a8" font-size="10.5" font-weight="700">${isZh ? '造球不推 ⇒ 地面法阵' : 'STILL ORB ⇒ GROUND ZONE'}</text>` +
      `<ellipse cx="240" cy="66" rx="44" ry="18" fill="rgba(232,90,26,0.16)" stroke="#ff8c24" stroke-width="1.8" stroke-dasharray="5 3"/>` +
      `<ellipse cx="240" cy="66" rx="24" ry="10" fill="rgba(255,238,194,0.18)" stroke="#ffeec2" stroke-width="1.4"/>` +
      `<circle cx="240" cy="56" r="7" fill="#ff8c24" stroke="#ffeec2" stroke-width="1.6"/>` +
      `<text x="240" y="100" text-anchor="middle" fill="#ffd9a8" font-size="9.5">${isZh ? '火阵 · 冰阵 · 雷阵 · 治疗阵' : 'Fire · Ice · Arc · Heal Zones'}</text>`
    )
  }
  if (kind === 'combo_vital') {
    return wrapDiagram(
      `<text x="82" y="21" text-anchor="middle" fill="#9effc2" font-size="10.5" font-weight="700">${isZh ? '重岩 密2 + 生灭 ⇒ 傀儡' : 'BOULDER + VITAL ⇒ GOLEM'}</text>` +
      `<polygon points="40,42 54,50 50,68 30,68 26,50" fill="#5e5140" stroke="#9effc2" stroke-width="2.2"/>` +
      `<circle cx="40" cy="55" r="4" fill="#3ef088"/>` +
      `<line x1="60" y1="56" x2="96" y2="56" stroke="#3ef088" stroke-width="2.4"/><polyline points="91,51 97,56 91,61" fill="none" stroke="#3ef088" stroke-width="2"/>` +
      `<circle cx="122" cy="56" r="12" fill="#3a192a" stroke="#ff627d" stroke-width="1.8"/><text x="122" y="60" text-anchor="middle" fill="#fff" font-size="9.5">${isZh ? '怪' : 'FOE'}</text>` +
      `<text x="82" y="95" text-anchor="middle" fill="#b9c8e4" font-size="9.5">${isZh ? '自动追怪并继承火冰雷' : 'Chases foes with elements'}</text>` +
      `<line x1="164" y1="14" x2="164" y2="96" stroke="rgba(255,255,255,0.12)" stroke-dasharray="3 3"/>` +
      `<rect x="176" y="16" width="132" height="24" rx="5" fill="rgba(44,232,120,0.12)" stroke="#3ef088"/><text x="242" y="32" text-anchor="middle" fill="#e6fff0" font-size="10" font-weight="700">${isZh ? '法师 + 生 ⇒ 回血净化' : 'WIZ + VIT ⇒ HEAL'}</text>` +
      `<rect x="176" y="45" width="132" height="24" rx="5" fill="rgba(62,240,136,0.08)" stroke="#9effc2"/><text x="242" y="61" text-anchor="middle" fill="#e6fff0" font-size="10">${isZh ? '敌人 + 生 ⇒ 魅惑反咬' : 'FOE + VIT ⇒ CHARM'}</text>` +
      `<rect x="176" y="74" width="132" height="24" rx="5" fill="rgba(201,66,230,0.16)" stroke="#d652f0"/><text x="242" y="90" text-anchor="middle" fill="#fce0ff" font-size="10" font-weight="700">${isZh ? '取反 + 生 ⇒ 秘法死光' : 'NEG + VIT ⇒ DEATH'}</text>`
    )
  }
  return wrapDiagram(
    `<rect x="12" y="12" width="144" height="40" rx="6" fill="rgba(242,201,76,0.12)" stroke="#f2c94c"/>` +
    `<text x="84" y="29" text-anchor="middle" fill="#fff8d6" font-size="10.5" font-weight="700">${isZh ? '法师 + 时流' : 'WIZ + TIME'}</text>` +
    `<text x="84" y="44" text-anchor="middle" fill="#ffe485" font-size="9.5">${isZh ? '移速与施法同时翻倍' : 'Move & Cast Haste'}</text>` +
    `<rect x="164" y="12" width="144" height="40" rx="6" fill="rgba(230,184,50,0.08)" stroke="rgba(242,201,76,0.55)"/>` +
    `<text x="236" y="29" text-anchor="middle" fill="#fff8d6" font-size="10.5" font-weight="700">${isZh ? '球 + 取反 + 时流' : 'ORB + NEG + TIME'}</text>` +
    `<text x="236" y="44" text-anchor="middle" fill="#ffe485" font-size="9.5">${isZh ? '金色时间缓速力场' : 'Slow-Motion Bubble'}</text>` +
    `<rect x="12" y="60" width="144" height="40" rx="6" fill="rgba(123,56,240,0.16)" stroke="#9b66ff"/>` +
    `<text x="84" y="77" text-anchor="middle" fill="#f2d9ff" font-size="10.5" font-weight="700">${isZh ? '法师 + 取反 + 密实' : 'WIZ + NEG + DEN'}</text>` +
    `<text x="84" y="92" text-anchor="middle" fill="#d8bdff" font-size="9.5">${isZh ? '相位隐身 全场脱战' : 'Phase Invisibility'}</text>` +
    `<rect x="164" y="60" width="144" height="40" rx="6" fill="rgba(76,214,255,0.12)" stroke="#4cd6ff"/>` +
    `<text x="236" y="77" text-anchor="middle" fill="#dff8ff" font-size="10.5" font-weight="700">${isZh ? '法师 + 密实 / 推力' : 'WIZ + DEN / FORCE'}</text>` +
    `<text x="236" y="92" text-anchor="middle" fill="#bef2ff" font-size="9.5">${isZh ? '护盾球 · 空间瞬移闪现' : 'Shield Orbs · Teleport'}</text>`
  )
}
const BASICS_TEXT: Record<Lang, { tab: string; intro: string; items: Array<ManualItem & { diagramKey: string }> }> = {
  'zh-CN': {
    tab: '一分钟上手',
    intro: '看图就能懂，不用背任何代码术语，六张图搞定全部画法。',
    items: [
      { title: '1. 火种沿线跑，不扣蓝，连回去就无限放', tag: '核心玩法', diagramKey: 'spark_loop', desc: '按热键后火种从金色起点沿箭头跑，走到尽头就停，用线连回前面就会无限循环施法。' },
      { title: '2. 直走和 60度柔弯接直走都是纯电线', tag: '随便绕线', diagramKey: 'wire_vs_op', desc: '走直线或轻拐 60 度再直走都不会出招，拿来绕路和闭合回环绝不会搞乱后面图形。' },
      { title: '3. 点右侧图标出描红，按 R 旋转照着画', tag: '防画错神器', diagramKey: 'step_guide', desc: '常用法术全只要 2 步，画完立刻生效；选起点工具反复点金色起点可旋转发射方向。' },
      { title: '4. 焦点管操作谁，数字栈管放多大劲', tag: '核心概念', diagramKey: 'focus_stack', desc: '焦点默认是法师，凝核后自动抓新球；数字栈顶的数字会被元素当强度或方向用掉，栈空默认正 1。' },
      { title: '5. 左拨右拨改岔路，十字立交直接穿', tag: '自由分支', diagramKey: 'branch_rules', desc: '经过左拨或右拨后，下个真岔口强行拐一次，路过十字交叉桥不误吸；对称 Y 字口按栈顶正负分流。' },
      { title: '6. 导线与算术 4.5 倍极速飞过', tag: '极速手感', diagramKey: 'speed_flow', desc: '只有造球和元素施法按正常速度走，算术、雷达、选焦与导线全部 4.5 倍极速掠过不拖冷却。' }
    ]
  },
  'zh-TW': {
    tab: '一分鐘上手',
    intro: '看圖就能懂，六張圖一次掌握全部畫法。',
    items: [
      { title: '1. 火種沿線跑，不扣魔力，連回就循環', tag: '核心玩法', diagramKey: 'spark_loop', desc: '火種從金色起點沿箭頭跑，走到盡頭就停，連回前面就會無限循環連發。' },
      { title: '2. 直走和 60度柔彎接直走都是純電線', tag: '自由繞線', diagramKey: 'wire_vs_op', desc: '走直線或輕拐 60 度接直走不觸發指令，隨時用來繞路和閉合回環。' },
      { title: '3. 點右側圖示出描紅，按 R 旋轉照著畫', tag: '防畫錯神器', diagramKey: 'step_guide', desc: '常用法術只要 2 步即走即發；選起點工具反覆點金色起點可轉向。' },
      { title: '4. 焦點管操作誰，數字棧管參數', tag: '核心概念', diagramKey: 'focus_stack', desc: '預設抓法師，凝核後抓新球；數字棧頂供元素讀取，棧空預設正 1。' },
      { title: '5. 左撥右撥改岔路，十字立交直接穿', tag: '自由分支', diagramKey: 'branch_rules', desc: '左撥右撥讓下個真岔口強行拐一次，路過立交橋不誤吸；對稱 Y 字口按棧頂正負分流。' },
      { title: '6. 導線與算術 4.5 倍極速飛過', tag: '極速手感', diagramKey: 'speed_flow', desc: '只有造球與元素施法佔時間，導線、算術與雷達皆以 4.5 倍極速通過。' }
    ]
  },
  en: {
    tab: 'Quick Start',
    intro: 'Six visual diagrams covering every rule at a glance.',
    items: [
      { title: '1. Spark Runs the Wire, Zero Mana Cap', tag: 'Core', diagramKey: 'spark_loop', desc: 'Spark leaves the golden Start arrow; dead ends stop it, looping back repeats forever with no mana bar.' },
      { title: '2. Straight & Gentle 60-Deg Bends Are Silent Wires', tag: 'Routing', diagramKey: 'wire_vs_op', desc: 'Straight lines and 60-degree bends followed by straight never trigger opcodes, so closing loops is effortless.' },
      { title: '3. Click Cards for Dotted Guides, Press R to Rotate', tag: 'Drawing', diagramKey: 'step_guide', desc: 'Core ops are 2 steps and fire immediately; click Start repeatedly with the Start tool to rotate heading.' },
      { title: '4. Focus Picks Who, Stack Picks How Much', tag: 'Basics', diagramKey: 'focus_stack', desc: 'Focus starts on Wizard and moves to new orbs on Core; elements pop the top stack number or default to +1.' },
      { title: '5. Steering Tickets, Bridges & Y-Forks', tag: 'Branching', diagramKey: 'branch_rules', desc: 'Steer Left or Right turns once at the next true branch while ignoring crossing bridges; Y-forks split by stack sign.' },
      { title: '6. Wires & Logic Zip Through at 4.5x Speed', tag: 'Speed', diagramKey: 'speed_flow', desc: 'Only orb creation and elemental physics take cast time; math, sensors, and routing wires fly at 4.5x.' }
    ]
  },
  ja: {
    tab: '図解入門',
    intro: '六枚の図解だけで全ルールが一目でわかります。',
    items: [
      { title: '1. 火種が線を走り魔力制限なし', tag: '基本', diagramKey: 'spark_loop', desc: '金色起点から矢印方向へ進み、線を戻せば無限連射します。' },
      { title: '2. 直進と 60度柔曲は純電線', tag: '配線', diagramKey: 'wire_vs_op', desc: '直進と 60 度後の直進は命令を発動しないため自由に回環できます。' },
      { title: '3. ガイド描紅と起点回転', tag: '描画', diagramKey: 'step_guide', desc: '右のカードで点線ガイドを表示し R で回転できます。' },
      { title: '4. 焦点と数字スタック', tag: '仕組み', diagramKey: 'focus_stack', desc: '焦点は操作対象、スタック最上段は元素の強さや角度になります。' },
      { title: '5. 撥道分岐と立体交差', tag: '分岐', diagramKey: 'branch_rules', desc: '左撥・右撥は次の分岐を一度だけ曲げ、十字交差は無視して直進します。' },
      { title: '6. 配線と算数は 4.5倍速', tag: '高速', diagramKey: 'speed_flow', desc: '造球と元素付与以外は 4.5 倍速で駆け抜けます。' }
    ]
  },
  ko: {
    tab: '그림 입문',
    intro: '여섯 장의 그림만으로 모든 규칙을 바로 이해할 수 있습니다.',
    items: [
      { title: '1. 불씨가 선을 달리고 마나 제한 없음', tag: '기본', diagramKey: 'spark_loop', desc: '금색 시작점에서 출발해 선을 되돌려 잇면 무한 루프 시전됩니다.' },
      { title: '2. 직진과 60도 완곡은 순수 도선', tag: '배선', diagramKey: 'wire_vs_op', desc: '직진과 60도 후 직진은 명령을 발동하지 않아 루프 배선이 자유롭습니다.' },
      { title: '3. 점선 가이드와 시작점 회전', tag: '그리기', diagramKey: 'step_guide', desc: '오른쪽 카드를 누르면 점선 가이드가 뜨며 R 키로 회전할 수 있습니다.' },
      { title: '4. 초점과 숫자 스택', tag: '핵심', diagramKey: 'focus_stack', desc: '초점은 대상, 스택 맨 위 숫자는 원소 강도나 각도로 사용됩니다.' },
      { title: '5. 조향 분기와 십자 교차', tag: '분기', diagramKey: 'branch_rules', desc: '좌·우조향은 다음 갈림길에서 한 번 꺾으며 십자 교차로는 그대로 직진합니다.' },
      { title: '6. 도선과 산술은 4.5배속 통과', tag: '고속', diagramKey: 'speed_flow', desc: '구체 생성과 원소 시전만 정상 속도로 돌고 나머지는 4.5배속입니다.' }
    ]
  },
  es: {
    tab: 'Guía Visual',
    intro: 'Seis diagramas rápidos para dominar todas las reglas al instante.',
    items: [
      { title: '1. La Chispa Recorre la Línea Sin Maná', tag: 'Base', diagramKey: 'spark_loop', desc: 'Sale del inicio dorado y si cierras un bucle lanza sin parar y sin barra de maná.' },
      { title: '2. Rectas y Curvas de 60° Son Cables', tag: 'Cables', diagramKey: 'wire_vs_op', desc: 'Rectas y giros suaves de 60° seguidos de recta no disparan comandos.' },
      { title: '3. Guías Punteadas y Rotación con R', tag: 'Dibujo', diagramKey: 'step_guide', desc: 'Pulsa cualquier tarjeta derecha para ver la guía punteada y gira con R.' },
      { title: '4. Foco y Pila de Números', tag: 'Clave', diagramKey: 'focus_stack', desc: 'El foco elige el objetivo y la cima de la pila define potencia o ángulo.' },
      { title: '5. Desvíos, Cruces y Bifurcaciones Y', tag: 'Ramas', diagramKey: 'branch_rules', desc: 'Desvío gira una vez en el siguiente desvío real e ignora puentes de cruce.' },
      { title: '6. Cables y Cálculo a 4.5x Velocidad', tag: 'Ritmo', diagramKey: 'speed_flow', desc: 'Solo crear orbes y aplicar elementos toman tiempo normal; el resto vuela a 4.5x.' }
    ]
  }
}
const COUPLING_TEXT: Record<Lang, { tab: string; intro: string; items: Array<ManualItem & { diagramKey: string }> }> = {
  'zh-CN': {
    tab: '魔法怎么变出来',
    intro: '照图拼积木，激光、黑洞、雷暴、傀儡、隐身、时停全都能变出来。',
    items: [
      { title: '单道激光 与 360度同时齐射激光', tag: '零密实空心球', diagramKey: 'combo_laser', desc: '空心球连推 2 次变单道贯穿激光；往栈里放 2 到 12 再点释放，同一帧向 360 度同时爆射对应道数激光。' },
      { title: '蒸汽大爆 · 低温脆裂 · 温差炸 · 实体岩墙', tag: '冷热 × 软硬', diagramKey: 'combo_elements', desc: '水球加热变蒸汽爆，冰雕遇双密巨石触发碎裂斩杀，冷热相撞温差炸，静止巨石挡子弹。' },
      { title: '四段连锁闪电 与 天降雷击', tag: '导电 × 电荷', diagramKey: 'combo_lightning', desc: '潮湿水球或高温火球通电自动连续弹跳最多 4 名敌人；取反接选焦锁敌再通电直接劈天雷。' },
      { title: '吸怪黑洞 与 地面元素法阵', tag: '负释放 · 悬停', diagramKey: 'combo_vortex_zone', desc: '画取反接释放塌缩出吸怪黑洞井；造完属性球不推它留在原地，会自动铺开持续元素法阵。' },
      { title: '召唤元素傀儡 · 回血净化 · 魅惑死光', tag: '生灭维度', diagramKey: 'combo_vital', desc: '双密巨石加生灭变成自动打怪的傀儡；法师自己吃正生灭回血，敌人吃正生灭魅惑，取反加生灭出死光。' },
      { title: '极速 · 时间缓速场 · 相位隐身 · 护盾闪现', tag: '时流 · 法师自身', diagramKey: 'combo_time_stealth', desc: '选焦切回法师后：时流翻倍移速与射速，密实套护盾，取反加密实隐身脱战，推力空间闪现；球加负时流变缓速场。' }
    ]
  },
  'zh-TW': {
    tab: '魔法怎麼變出來',
    intro: '照圖拼積木，雷射、黑洞、雷暴、傀儡、隱身與時停全都能變出來。',
    items: [
      { title: '單道雷射 與 360度同時齊射雷射', tag: '零密實空心球', diagramKey: 'combo_laser', desc: '空心球連推 2 次變單道雷射；棧頂放 2 到 12 再釋放，同一幀向 360 度同時爆射多道雷射。' },
      { title: '蒸汽爆 · 低溫脆裂 · 溫差炸 · 岩牆', tag: '冷熱 × 軟硬', diagramKey: 'combo_elements', desc: '水加熱汽爆、巨石砸冰雕碎裂、冷熱相撞溫差炸、靜止巨石擋敵彈。' },
      { title: '四段連鎖閃電 與 天降雷擊', tag: '導電 × 電荷', diagramKey: 'combo_lightning', desc: '水火球通電自動四段跳電；鎖敵通電直接劈下天雷。' },
      { title: '吸怪黑洞 與 地面元素法陣', tag: '負釋放 · 懸停', diagramKey: 'combo_vortex_zone', desc: '取反接釋放開出吸怪黑洞；屬性球停在原地自動鋪開持續法陣。' },
      { title: '召喚傀儡 · 回血 · 魅惑死光', tag: '生滅維度', diagramKey: 'combo_vital', desc: '雙密巨石加生滅活化成戰鬥傀儡；法師用回血，敵人用魅惑，取反接生滅變死光。' },
      { title: '極速 · 緩速場 · 隱身 · 護盾閃現', tag: '時流 · 法師', diagramKey: 'combo_time_stealth', desc: '法師用時流加速、密實套盾、負密實隱身、推力閃現；球用負時流變緩速場。' }
    ]
  },
  en: {
    tab: 'Spell Combos',
    intro: 'Visual formula cards to mix every Magicka-style spell out of the six elements.',
    items: [
      { title: 'Single Laser & 360° Simultaneous Starburst', tag: 'Light Orb', diagramKey: 'combo_laser', desc: 'Push a light orb twice for a piercing beam, or push 2 to 12 then Release to fire all beams at once in 360°.' },
      { title: 'Steam, Cryo Shatter, Thermal Shock & Walls', tag: 'Heat × Density', diagramKey: 'combo_elements', desc: 'Water plus Heat boils, frozen foes shatter under boulders, hot-cold blasts explode, dense orbs block bolts.' },
      { title: '4-Hop Chain Lightning & Sky Thunderbolt', tag: 'Conductive × Charge', diagramKey: 'combo_lightning', desc: 'Wet or hot orbs chain up to 4 hops; locking an enemy then charging calls down a direct thunderbolt.' },
      { title: 'Black Hole Vortex & Ground Zones', tag: 'Neg Release · Still', diagramKey: 'combo_vortex_zone', desc: 'Negate plus Release opens an inward gravity vortex; stationary elemental orbs bloom into persistent ground zones.' },
      { title: 'Golems, Healing, Charm & Death Beam', tag: 'Vital', diagramKey: 'combo_vital', desc: 'Density 2 plus Vital animates a fighting golem; Vital heals Wizard or charms foes; Negate plus Vital fires death energy.' },
      { title: 'Haste, Slow Field, Stealth & Shield Dash', tag: 'Time · Self', diagramKey: 'combo_time_stealth', desc: 'On Wizard: Time hastens, Density shields, Negate plus Density turns invisible, Force teleports; Negate plus Time slows zones.' }
    ]
  },
  ja: {
    tab: '魔法図鑑',
    intro: '図のレシピ通りに元素を組み合わせるだけで多彩な魔法が発動します。',
    items: [
      { title: '単発レーザー & 360度同時斉射', tag: '低密度球', diagramKey: 'combo_laser', desc: '推力二回で単発レーザー、数字 2〜12 と解放で全方位同時レーザーが炸裂します。' },
      { title: '蒸気爆・氷砕・温差・岩壁', tag: '冷熱×密実', diagramKey: 'combo_elements', desc: '水＋熱で蒸気爆、凍結＋巨石で粉砕、冷熱衝突で爆発、静止巨石は弾を防ぎます。' },
      { title: '四段連鎖雷 & 落雷', tag: '導電×電荷', diagramKey: 'combo_lightning', desc: '水や炎の帯電で最大四体へ連鎖跳電、敵ロック帯電で天雷が落ちます。' },
      { title: '黒洞 & 地面陣', tag: '負解放', diagramKey: 'combo_vortex_zone', desc: '反転＋解放で吸い込み黒洞、球を静止させると地面陣が展開します。' },
      { title: '傀儡召喚・回復・魅了・死光', tag: '生滅', diagramKey: 'combo_vital', desc: '双密実＋生滅で自律傀儡、術者に生滅で回復、反転＋生滅で秘法死光。' },
      { title: '加速・減速場・隠身・閃盾', tag: '時流', diagramKey: 'combo_time_stealth', desc: '術者に時流で倍速、負密実で隠身、推力で瞬歩、球に負時流で減速場。' }
    ]
  },
  ko: {
    tab: '마법 조합도',
    intro: '그림 공식대로 조합하면 레이저, 블랙홀, 골렘, 은신까지 모두 완성됩니다.',
    items: [
      { title: '단일 레이저 & 360도 동시 발사', tag: '저밀도 구', diagramKey: 'combo_laser', desc: '추력 2회면 관통 레이저, 2~12를 쌓고 해방하면 360도 동시 레이저가 발사됩니다.' },
      { title: '증기폭·빙쇄·온차·암벽', tag: '열×밀실', diagramKey: 'combo_elements', desc: '물+열 증기폭, 빙결+거석 파쇄, 냉열 충돌 폭발, 정지 거석 탄막 방어.' },
      { title: '4단 연쇄 번개 & 낙뢰', tag: '전도×전하', diagramKey: 'combo_lightning', desc: '물·불 매질 감전 시 최대 4단 연쇄 번개, 적 조준 전하는 직격 낙뢰.' },
      { title: '블랙홀 & 바닥 마법진', tag: '음수 해방', diagramKey: 'combo_vortex_zone', desc: '반전+해방은 흡입 블랙홀, 멈춰 둔 원소 구는 지속 마법진으로 펼쳐집니다.' },
      { title: '골렘 소환·치유·매혹·사광', tag: '생멸', diagramKey: 'combo_vital', desc: '이중 밀실+생멸로 자율 골렘, 마법사 치유, 적 매혹, 반전+생멸 비법 사광.' },
      { title: '가속·감속장·은신·도약방패', tag: '시류', diagramKey: 'combo_time_stealth', desc: '마법사 시류 가속, 음수 밀실 은신, 추력 순간이동, 구체 음수 시류 감속장.' }
    ]
  },
  es: {
    tab: 'Combos Visuales',
    intro: 'Tarjetas visuales para combinar todos los hechizos con los seis elementos.',
    items: [
      { title: 'Láser y Ráfaga 360° Simultánea', tag: 'Orbe Ligero', diagramKey: 'combo_laser', desc: 'Doble Empuje dispara un láser; pon 2 a 12 y usa Liberar para disparar 360° a la vez.' },
      { title: 'Vapor, Fractura, Choque Térmico y Muros', tag: 'Calor × Densidad', diagramKey: 'combo_elements', desc: 'Agua+Calor genera vapor, rocas rompen hielo, frío+calor explotan y rocas bloquean disparos.' },
      { title: 'Cadena de 4 Rayos y Trueno', tag: 'Carga', diagramKey: 'combo_lightning', desc: 'Orbes húmedos o calientes saltan hasta 4 enemigos; fijar enemigo y cargar invoca un rayo.' },
      { title: 'Agujero Negro y Zonas de Suelo', tag: 'Liberar Neg', diagramKey: 'combo_vortex_zone', desc: 'Negar+Liberar abre un vórtice; dejar un orbe quieto despliega una zona elemental.' },
      { title: 'Gólem, Curación, Encanto y Muerte', tag: 'Vital', diagramKey: 'combo_vital', desc: 'Roca+Vital anima un gólem; Vital cura al mago o encanta rivales; Negar+Vital lanza rayos arcanos.' },
      { title: 'Prisa, Campo Lento, Sigilo y Escudo', tag: 'Tiempo · Mago', diagramKey: 'combo_time_stealth', desc: 'Tiempo acelera al mago, Densidad negativa da sigilo, Empuje teletransporta y Tiempo negativo frena.' }
    ]
  }
}
const RECIPES_TEXT: Record<Lang, { tab: string; intro: string; items: ManualItem[] }> = {
  'zh-CN': {
    tab: '一键抄作业',
    intro: '下面每张图都是真实星图预览，点按钮直接装进当前槽位立刻开玩。',
    items: [
      { title: '360度六向齐射激光', tag: '6道同时发 · 0.8秒极速冷却', desc: '空心火球凑出数字 6 直接释放，同一帧向 360 度爆射六道贯穿激光并循环。', recipeId: 'starburst_360' },
      { title: '寻敌热熔激光', tag: '自动锁敌 · 极简循环', desc: '自动瞄准最近敌人连推两次，持续贯穿灼烧整排敌人。', recipeId: 'thermal_beam' },
      { title: '冰碎二段拨道', tag: '左拨自动变招 · 冻结碎冰', desc: '第一圈发冰弹冻怪并装填左拨，第二圈自动拐向左枝砸巨石触发碎裂。', recipeId: 'steer_combo' },
      { title: '感电雷暴黑洞', tag: '四段跳电 · 吸怪黑洞', desc: '水球通电打出四段连锁闪电，推向怪群后取反释放塌缩成黑洞。', recipeId: 'arc_vortex' },
      { title: '活化寒冰傀儡', tag: '召唤随从 · 冰霜重岩', desc: '极寒双密实重岩球注入正生灭，活化为自动追怪打架的寒冰傀儡。', recipeId: 'frost_golem' },
      { title: '极速愈合闪盾', tag: '回血 · 加速 · 护盾闪现', desc: '回焦法师自身，一口气触发回血净化、极速加速、护盾和瞬移闪现。', recipeId: 'haste_heal' },
      { title: '秘法死光', tag: '紫色高爆贯穿死光', desc: '取反注入负生灭能量，自动锁敌连推两次坍缩为紫色秘法死光。', recipeId: 'death_beam' },
      { title: '时间扭曲场', tag: '金色慢动作领域', desc: '朝怪群抛出负时流球，原地展开金色缓速力场拖慢怪和敌弹。', recipeId: 'time_field' },
      { title: '相位潜行', tag: '隐身脱战 · 极速走位', desc: '给法师施加负密实进入隐身脱离仇恨，同时叠加正时流高速走位。', recipeId: 'phase_stealth' },
      { title: '双核编号联控', tag: '储物柜记忆 · 精准切球', desc: '把 1 号球编号存进记忆，先发射 2 号火球，再切回 1 号球发闪电。', recipeId: 'dual_core' }
    ]
  },
  'zh-TW': {
    tab: '一鍵抄作業',
    intro: '每張圖皆為真實星圖縮略圖，點按鈕直接裝進目前槽位。',
    items: [
      { title: '360度六向齊射雷射', tag: '6道同時發', desc: '空心火球湊出 6 執行釋放，同一幀向四周爆射六道貫穿雷射。', recipeId: 'starburst_360' },
      { title: '尋敵熱熔雷射', tag: '自動鎖敵', desc: '自動鎖定最近敵人連推兩次，持續發射熱熔雷射。', recipeId: 'thermal_beam' },
      { title: '冰碎二段撥道', tag: '左撥變招', desc: '第一圈凍結並裝填左撥，第二圈自動拐向左枝發射巨石碎冰。', recipeId: 'steer_combo' },
      { title: '感電雷暴黑洞', tag: '跳電 · 黑洞', desc: '水球通電四段跳電後取反釋放塌縮出吸怪黑洞。', recipeId: 'arc_vortex' },
      { title: '活化寒冰傀儡', tag: '召喚隨從', desc: '極寒雙密實巨石注入正生滅活化為自主戰鬥傀儡。', recipeId: 'frost_golem' },
      { title: '極速癒合閃盾', tag: '輔助神技', desc: '一口氣對法師自身施放回血、極速、護盾與空間閃現。', recipeId: 'haste_heal' },
      { title: '秘法死光', tag: '紫色死光', desc: '負生滅能量核連續推力坍縮為紫色秘法死光。', recipeId: 'death_beam' },
      { title: '時間扭曲場', tag: '緩速領域', desc: '拋出負時流球展開金色時間緩速場。', recipeId: 'time_field' },
      { title: '相位潛行', tag: '隱身極速', desc: '負密實隱身脫離仇恨並疊加正時流提速。', recipeId: 'phase_stealth' },
      { title: '雙核編號聯控', tag: '記憶回切', desc: '存下 1 號球編號，打完 2 號球再精準切回 1 號球。', recipeId: 'dual_core' }
    ]
  },
  en: {
    tab: 'Ready Spells',
    intro: 'Real circuit previews below. Click any button to load straight into your slot.',
    items: [
      { title: '360° Starburst Laser Loop', tag: '6 Beams · 0.8s', desc: 'Heats a light orb, builds 6, and fires six simultaneous 360° lasers on loop.', recipeId: 'starburst_360' },
      { title: 'Auto-Aim Thermal Beam', tag: 'Laser Loop', desc: 'Auto-aims nearest enemy and pushes twice for a rapid piercing beam loop.', recipeId: 'thermal_beam' },
      { title: 'Freeze-Shatter Steer', tag: '2-Phase Steer', desc: 'Lap 1 freezes and arms Steer Left; Lap 2 automatically fires a boulder to shatter.', recipeId: 'steer_combo' },
      { title: 'Arc Vortex', tag: 'Chain · Vortex', desc: 'Triggers 4-hop liquid lightning then collapses a black hole via Negate + Release.', recipeId: 'arc_vortex' },
      { title: 'Frost Golem', tag: 'Summon', desc: 'Animates a dense frozen boulder with Vital into a fighting frost golem.', recipeId: 'frost_golem' },
      { title: 'Haste Heal Dash', tag: 'Self Utility', desc: 'Heals, hastens, shields, and teleports the wizard in one compact cast.', recipeId: 'haste_heal' },
      { title: 'Arcane Death Beam', tag: 'Death Laser', desc: 'Fires a high-damage piercing purple arcane death beam.', recipeId: 'death_beam' },
      { title: 'Time Dilation Field', tag: 'Slow Bubble', desc: 'Throws a negative Time orb that blooms into a slow-motion bubble.', recipeId: 'time_field' },
      { title: 'Phase Stealth', tag: 'Invisible Haste', desc: 'Turns the wizard invisible with Haste to drop all enemy aggro.', recipeId: 'phase_stealth' },
      { title: 'Dual Core Handles', tag: 'Exact ID', desc: 'Stores Orb 1 ID in Memory, fires Orb 2, then switches back to Orb 1.', recipeId: 'dual_core' }
    ]
  },
  ja: {
    tab: '完成レシピ',
    intro: '実物プレビュー付き。ボタン一つで現在のスロットへ読み込めます。',
    items: [
      { title: '360度六向同時レーザー', tag: '同時斉射', desc: '加熱核に 6 を積んで解放し全方位六本のレーザーを同時連射します。', recipeId: 'starburst_360' },
      { title: '自動照準熱熔レーザー', tag: '単発循環', desc: '最寄りの敵へ熱熔レーザーを連射します。', recipeId: 'thermal_beam' },
      { title: '氷砕二段撥道', tag: '自動切替', desc: '一周目で凍結し二周目で自動的に巨石へ切り替えます。', recipeId: 'steer_combo' },
      { title: '雷暴黒洞', tag: '連鎖・黒洞', desc: '液態帯電で連鎖雷を放ち負の解放で黒洞を展開します。', recipeId: 'arc_vortex' },
      { title: '寒氷傀儡', tag: '召喚', desc: '双密実氷核を正生滅で自律戦闘傀儡へ活性化します。', recipeId: 'frost_golem' },
      { title: '極速治癒閃盾', tag: '支援', desc: '回復・加速・護盾・瞬歩をまとめて発動します。', recipeId: 'haste_heal' }
    ]
  },
  ko: {
    tab: '완성 레시피',
    intro: '실제 회로 미리보기와 함께 버튼 하나로 바로 불러올 수 있습니다.',
    items: [
      { title: '360도 6방향 동시 레이저', tag: '동시 발사', desc: '열핵에 6을 쌓아 해방해 한 프레임에 6줄기 레이저를 360도 연사합니다.', recipeId: 'starburst_360' },
      { title: '자동 조준 열융 레이저', tag: '레이저 루프', desc: '가까운 적을 향해 관통 열융 레이저를 순환 발사합니다.', recipeId: 'thermal_beam' },
      { title: '빙쇄 2단 조향', tag: '자동 콤보', desc: '1회차 빙결 후 2회차에 자동으로 바위탄을 날려 파쇄합니다.', recipeId: 'steer_combo' },
      { title: '뇌폭 블랙홀', tag: '연쇄·블랙홀', desc: '액체 연쇄 번개 후 음수 해방으로 블랙홀을 전개합니다.', recipeId: 'arc_vortex' },
      { title: '한빙 골렘', tag: '소환', desc: '고밀도 얼음 핵에 양수 생멸을 넣어 전투 골렘을 소환합니다.', recipeId: 'frost_golem' },
      { title: '극속 치유 도약', tag: '보조', desc: '치유, 가속, 보호막, 순간이동을 한 번에 시전합니다.', recipeId: 'haste_heal' }
    ]
  },
  es: {
    tab: 'Recetas Listas',
    intro: 'Vista previa real de cada circuito. Pulsa para cargarlo al instante.',
    items: [
      { title: 'Láser 360° Simultáneo', tag: '6 Rayos · 0.8s', desc: 'Dispara seis rayos térmicos perforantes a la vez en 360° en bucle rápido.', recipeId: 'starburst_360' },
      { title: 'Láser Térmico Auto', tag: 'Bucle Láser', desc: 'Apunta al enemigo más cercano y dispara rayos perforantes continuos.', recipeId: 'thermal_beam' },
      { title: 'Combo Desvío Hielo', tag: '2 Fases', desc: 'Congela en la vuelta 1 y gira automáticamente hacia una roca en la vuelta 2.', recipeId: 'steer_combo' },
      { title: 'Vórtice Eléctrico', tag: 'Cadena · Vórtice', desc: 'Lanza rayos en cadena líquidos y colapsa un agujero negro.', recipeId: 'arc_vortex' },
      { title: 'Gólem de Escarcha', tag: 'Invocación', desc: 'Anima un orbe congelado denso en un gólem autónomo.', recipeId: 'frost_golem' },
      { title: 'Prisa, Cura y Escudo', tag: 'Soporte', desc: 'Sana, acelera, protege y teletransporta al mago en una sola secuencia.', recipeId: 'haste_heal' }
    ]
  }
}
export function getManualSections(): ManualSection[] {
  const lang = getLang()
  const isZh = lang === 'zh-CN' || lang === 'zh-TW'
  const base = BASICS_TEXT[lang]
  const coup = COUPLING_TEXT[lang]
  const rec = RECIPES_TEXT[lang]
  const pr = PROMPT_UI[lang]
  const categories: GlyphCategory[] = ['entity', 'physics', 'sensor', 'logic']
  const catSections: ManualSection[] = categories.map((cat) => {
    const defs = GLYPH_LIST.filter((g) => g.category === cat)
    return {
      id: cat,
      tabLabel: tCategory(cat),
      intro: tCategory(cat),
      items: defs.map((def) => {
        const info = tGlyph(def.id)
        const seq = def.turns.map((tc) => tTurn(tc)).join(' → ')
        return {
          title: info.name,
          tag: `${info.short} · ${def.turns.length}步 · ${seq}`,
          desc: info.desc,
          glyphId: def.id
        }
      })
    }
  })
  return [
    {
      id: 'basics',
      tabLabel: base.tab,
      intro: base.intro,
      items: base.items.map((it) => ({
        title: it.title,
        tag: it.tag,
        desc: it.desc,
        diagramSvg: buildConceptDiagram(it.diagramKey, isZh)
      }))
    },
    {
      id: 'coupling',
      tabLabel: coup.tab,
      intro: coup.intro,
      items: coup.items.map((it) => ({
        title: it.title,
        tag: it.tag,
        desc: it.desc,
        diagramSvg: buildConceptDiagram(it.diagramKey, isZh)
      }))
    },
    {
      id: 'recipes',
      tabLabel: rec.tab,
      intro: rec.intro,
      items: rec.items.map((it) => ({
        ...it,
        diagramSvg: it.recipeId ? buildRecipePreviewSvg(it.recipeId) : undefined
      }))
    },
    {
      id: 'prompt',
      tabLabel: pr.tab,
      intro: pr.intro,
      items: [],
      promptText: pr.text,
      copyLabel: pr.copy,
      copiedLabel: pr.copied,
      promptHint: pr.hint
    },
    ...catSections
  ]
}
