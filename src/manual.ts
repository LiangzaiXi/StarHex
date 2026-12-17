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
  '你是星咒 StarHex 六边形法术引擎的源码级架构师与法术设计师。下面给出的是本游戏虚拟机 vm.ts、指令集 glyphs.ts 与三维战场物理 combat.ts 的完整精确规格。请你像直接读过全部源码一样严格遵守每一条数值、状态机、优先级和边界条件，根据用户的自然语言需求设计法术，并输出经过逐格坐标验算、零自交、零语法错误的屏幕六向箭头画法。',
  '',
  '一、六边形轴坐标系与屏幕六向箭头查表',
  '画布为尖顶六边形点阵，每个格子用轴坐标 q, r 表示。六个方向按顺时针编号 0 到 5：',
  '0 号 → 正右，坐标增量 +1, 0',
  '1 号 ↘ 右下，坐标增量 0, +1',
  '2 号 ↙ 左下，坐标增量 -1, +1',
  '3 号 ← 正左，坐标增量 -1, 0',
  '4 号 ↖ 左上，坐标增量 0, -1',
  '5 号 ↗ 右上，坐标增量 +1, -1',
  '相对转角与方向增量：直走 F 为 +0，右60 R 为 +1，右120 SR 为 +2，左120 SL 为 +4，左60 L 为 +5，均对 6 取模；禁止走 +3 即 180 度原路掉头。',
  '直接查表避免心算出错，格式为 当前朝向 -> F直走 / L左60 / R右60 / SL左120 / SR右120：',
  '当前 0 → ：F=→  L=↗  R=↘  SL=↖  SR=↙',
  '当前 1 ↘ ：F=↘  L=→  R=↙  SL=↗  SR=←',
  '当前 2 ↙ ：F=↙  L=↘  R=←  SL=→  SR=↖',
  '当前 3 ← ：F=←  L=↙  R=↖  SL=↘  SR=↗',
  '当前 4 ↖ ：F=↖  L=←  R=↗  SL=↙  SR=→',
  '当前 5 ↗ ：F=↗  L=↖  R=→  SL=←  SR=↘',
  '',
  '二、虚拟机拓扑路由与执行状态机 vm.ts 源码规则',
  '1. 空白画布起手规则：玩家在空白画布画出的第 1 条边 a->b 会自动把起点 start 设为 a，初始朝向 startDir 设为 hexDir a->b。因此凡是从空白画布一笔起手的法术，必须固定以第 1 步 → 从 0,0 走到 1,0 开局；第一步相对初始朝向为直走 F，属于 1 步静音导线，走完后缓存为空，火种位于 1,0 且当前朝向为 0 号 →。',
  '2. 每个顶点的路由决策 decideRoute 严格按以下先后优先级执行：',
  '   第 1 步：枚举当前顶点的全部相邻边，剔除 180 度回头边 B。',
  '   第 2 步：若剩余候选边数为 0，线程立刻终止。',
  '   第 3 步：若剩余候选边数为 1，作为普通步 step 走该边，并将其相对转角压入指令缓存 turnBuf。',
  '   第 4 步：若候选边数大于 1，先判定两种特殊结构：十字立交 isCross 指存在 F 且同时存在 L 与 SR，或同时存在 R 与 SL；T 形斜汇 isTMerge 指不存在 F、候选数恰为 2 且为 L 与 SR，或 R 与 SL。',
  '   第 5 步：若当前携带一次性拨道票 steer 非 0，且既不是 isCross 也不是 isTMerge：steer 为 -1 优先选 L 其次 SL；steer 为 +1 优先选 R 其次 SR。触发后立刻清票 steer = 0、清空 turnBuf，且这一步是 1 步分叉跳步 branchHop，不计入 turnBuf。',
  '   第 6 步：否则若存在直走边 F，直接直走 step。这就是为什么十字立交桥可以直穿、三岔口无拨道票时默认走直线。',
  '   第 7 步：否则若同时存在 L 与 R，判定为对称 Y 字分叉 fork：弹出数字栈顶值 val，栈空按 0 计；val 大于 0 走 L，val 小于等于 0 走 R。同样清空 turnBuf 且该步为 1 步分叉跳步 branchHop，不计入 turnBuf。',
  '   第 8 步：否则依次尝试单 L、单 R、对称 SL 与 SR 分叉、单 SL、单 SR。',
  '3. 自同步无前缀解码器：每走完一条普通步，将相对转角追加进 turnBuf 并拼接查表：',
  '   静音导线集合：F 占 1 步、L-F 占 2 步、R-F 占 2 步；命中后立刻清空 turnBuf，不产生任何效果。',
  '   合法指令集合：命中 24 条指令之一时立刻执行该指令并清空 turnBuf。',
  '   前缀集合：若当前 turnBuf 是某条 2 步或 3 步词条的前缀则继续积累；否则非法串立刻清空 turnBuf。',
  '4. 无限循环回环的标准合流写法：',
  '   开头先画 3 步连续直走 → → →，经过 0,0 -> 1,0 -> 2,0 -> 3,0。其中 1,0 为合流点，1,0 -> 2,0 -> 3,0 为两步直走跑道。',
  '   尾部只用静音导线 F、L-F、R-F 绕回到 1,0 的北侧 1,-1 朝向 ↘，或南侧 0,1 朝向 ↗，然后最后一步直走汇入 1,0。',
  '   火种汇入 1,0 时因为 1,0 -> 2,0 相对回线朝向恰好偏转 L 或 R，紧接着 2,0 -> 3,0 是 F，两步恰好拼成 L-F 或 R-F 静音导线，到达 3,0 时朝向为 → 且 turnBuf 完美归零，零错位无限循环。',
  '5. 执行速度与无魔力机制：',
  '   游戏彻底没有魔力条限制。战场基础施法速度为每秒 18 边，乘以法师时流倍率 clamp 1 + wizardTimeScale * 0.65 在 0.45 到 2.0 之间。',
  '   只有归属于 凝核、释放 以及六大元素力 PHY_* 的边按 1 倍速走；所有静音导线、选焦、战场雷达、算术与拨道边全部以 4.5 倍极速即每秒 81 边掠过。',
  '',
  '三、全部 24 条指令精确语义与堆栈契约',
  '极其重要的堆栈铁律：释放、选焦、推力、热能、电荷、密实、生灭、时流、方向角、勘测 这 10 条指令只要检测到数字栈非空，就会强行弹出栈顶 1 个数作为参数；只有在数字栈完全为空时才使用默认值。严禁把长期变量留在数字栈底然后中途执行默认元素指令，长期变量必须存进记忆槽 OP_MEM。',
  '造物与焦点，全部 2 步：',
  '1. 凝核 ENT_CORE，L → L：不弹栈。以当前焦点为母体捏出一颗新魔力核，把当前焦点 focusId 切换为新核唯一递增编号 id，新核记录 parentFocusId 为旧焦点。若旧焦点是法师 0，新核以隐形蓄力态 channeled 贴在法杖尖端 1.05 格处随法师移动，并会先让之前未发射的法杖蓄力核显形。',
  '2. 释放 ENT_RELEASE，R → R：弹栈顶 power，栈空默认 1。销毁当前焦点核或残影并触发对应效果，随后自动把焦点 focusId 退回给存活的 parentFocusId 或法师 0。',
  '3. 选焦 ENT_FOCUS，L → R：弹栈顶 sel 取整，栈空默认 0。sel 等于 0 切回法师并让法杖蓄力核显形；sel 大于 0 精准切到编号等于 sel 的魔力核或残影，找不到则切最新核或 0；sel 等于 -1 锁定离当前焦点最近的敌人，focusId 变为负敌编号；sel 小于等于 -2 切到离当前焦点最近的已显形魔力核。',
  '六大元素力，全部 2 步，栈空默认按 1 生效：',
  '4. 推力 PHY_FORCE，SL → SR：若有栈顶则弹出作为发射弧度角，栈空时对法师默认沿移动方向 moveAngle，对魔力核与敌人默认沿鼠标瞄准角 aimAngle。基础推力 strength = 15。注意：推力不会把焦点切回法师，发射后焦点仍停留在飞出去的魔力核上！',
  '5. 热能 PHY_HEAT，L → SR：弹出 val 栈空为 1，焦点 heat 增加 val * 45，范围 -100 到 100。',
  '6. 电荷 PHY_CHARGE，SR → SL：弹出 val 栈空为 1，焦点 charge 增加 val * 55，范围 -120 到 120。',
  '7. 密实 PHY_SOLID，R → SL：弹出 val 栈空为 1，焦点 density 增加 val * 0.8，范围 -1.5 到 3.0。',
  '8. 生灭 PHY_VITAL，SL → L：弹出 val 栈空为 1，焦点 vital 增加 val * 45，范围 -100 到 100。',
  '9. 时流 PHY_TIME，SR → R：弹出 val 栈空为 1，焦点 timeScale 增加 val * 0.65，核范围 -1.0 到 1.4，法师范围 -0.6 到 1.5。',
  '战场雷达，全部 2 步：',
  '10. 方向角 SEN_ANGLE，SL → R：弹出 mode 栈空为 0。mode 等于 0 压入当前焦点指向最近敌人的弧度角；mode 大于 0 压入法师鼠标瞄准角 aimAngle；mode 小于 0 压入当前焦点回指法师的弧度角。',
  '11. 接触度 SEN_TOUCH，L → SL：不弹栈。压入当前焦点累计碰撞或受击次数并立刻清零该计数器。',
  '12. 勘测 SEN_SCAN，SR → L：弹出 mode 取整栈空为 0。0 压入剩余寿命或敌人与法师血量；1 压入最近敌人距离；2 压入半径 10.5 内敌人数量；3 压入当前焦点精确编号 id；4 压入法师移动方向角 moveAngle。',
  '算术与分支控制，前 2 条为 2 步，后 10 条为 3 步：',
  '13. 相加 OP_ADD，R → L：栈深至少 2 时弹出 b 再弹出 a，压入 a + b；不足 2 无动作。',
  '14. 记忆 OP_MEM，R → SR：栈深至少 1 时弹出取整地址 addr。若 addr 大于等于 0，读取 mem[addr] 默认 0 压入栈顶；因此从未写入的 1 号槽用 压入1 → 记忆 可稳定压出 0。若 addr 小于 0 且栈内还有数，弹出下一个数存入 mem[-addr]。',
  '15. 压入 1 OP_PUSH，SL → F → F：压入数字 1。',
  '16. 取反 OP_NEG，SR → F → F：栈非空则弹出 x 压入 -x；栈空直接压入 -1。',
  '17. 复制 OP_DUP，SL → F → L：栈非空则复制栈顶再压一份。',
  '18. 丢弃 OP_POP，SR → F → R：栈非空则弹出并丢弃栈顶。',
  '19. 相乘 OP_MUL，SL → F → R：严格双目，栈深至少 2 弹出 b 与 a 压入 a * b。',
  '20. 相减 OP_SUB，SR → F → L：严格双目，栈深至少 2 弹出 b 与 a 压入 a - b。',
  '21. 折半 OP_HALF，SL → F → SL：栈非空则弹出 x 压入 x * 0.5；栈空直接压入 0.5。',
  '22. 交换 OP_SWAP，SR → F → SR：栈深至少 2 则互换栈顶两个数。',
  '23. 左拨 CTL_LEFT，SL → F → SR：装填一次性左拨票 steer = -1。',
  '24. 右拨 CTL_RIGHT，SR → F → SL：装填一次性右拨票 steer = +1。',
  '',
  '四、法杖蓄力、残影与六维物理耦合 combat.ts 精确数值',
  '1. 法杖暗中蓄力机制：凝核刚创建时处于隐形蓄力态 channeled，贴随法杖不参与碰撞。',
  '   给蓄力核叠元素会刷新蓄力计时而不弹出裸球，除非直接触发傀儡活化、相变汽爆或生灭湮灭。',
  '   蓄力态低密实核 density <= 0.25 第一次受推力时会开启 0.15 秒发射缓冲，若紧接着吃到第二次推力则直接从法杖射出贯穿激光，全程不出现裸球；若只推一次则 0.15 秒后直接射出成型飞弹。',
  '   蓄力态高密实核 density > 0.25 受到推力立刻成型射出。',
  '   蓄力态来自法师的核若超过 0.42 秒未出招，或执行选焦切回法师，会在法杖前显形落地为法阵或岩墙。',
  '   蓄力态来自法师的核执行释放：power 等于 1 在鼠标落点最大射程 13.5 格直接引爆；power 小于 0 在鼠标落点生成吸怪黑洞；power >= 1.5 且 density <= 0.25 以法师为中心向 360 度同一帧齐射 round clamp power 2 到 12 道贯穿激光。',
  '2. 焦点残留与连发铁律：',
  '   魔力核被激光坍缩、撞墙、寿终销毁后会留下持续 1.8 秒的落点残影 residue，且推力不会改变 focusId！',
  '   因此任何循环连发飞弹或循环连发单道激光都必须在每圈末尾加一条 选焦 ENT_FOCUS 切回法师 0，否则下一圈的 凝核 会把新球生在上一发飞弹身上或激光 28.5 格远的残影终点上！而以 释放 ENT_RELEASE 结尾的法术会自动退回法师 0，不需要再补选焦。',
  '3. 完整物理阈值与组合公式：',
  '   单道贯穿激光：非傀儡且 density <= 0.25 且合速度 speed >= 21.5 瞬间坍缩为射程 28.5 格的贯穿激光。空心球质量为 1，单次推力速度 15 为飞弹，两次推力速度 30 跨过 21.5 必出激光。可叠加火、冰、电、正生灭治疗魅惑或负生灭紫色死光。',
  '   360 度同时齐射激光：density <= 0.25 的核在栈顶压入 2 到 12 的整数后执行释放，同一帧全周齐射对应道数激光。凑 6 的极速写法：压入1 → 复制 → 相加得2 → 压入1 → 相加得3 → 复制 → 相加得6。',
  '   高速穿透飞弹不坍缩：先加 1 次密实使 density = 0.8 跨过 0.25 阈值，质量变为 1.336，再连推 2 次并加正时流，初速超 30 且绝不变激光，可连续贯穿多名敌人，碰撞阻力高时每穿一名敌人减速至 0.84 倍且同一怪 0.3 秒冷却。',
  '   火焰与极寒：heat >= 35 持续灼烧；heat <= -30 冻结减速至 22% 并结冰壳进入脆裂态。冷热异号且温差 >= 65 相撞触发温差爆发。',
  '   水球与蒸汽爆：density 在 0.5 到 1.35 且 heat > -20 为导电液态水球，命中浸湿敌人 4.5 秒；水球被加热到 heat >= 60 立刻触发相变汽爆并把密实降回 0.18。',
  '   重岩、岩墙与低温脆裂：density >= 1.35 为重岩巨石，静止可挡敌方弹幕与冲锋怪，撞击冻结怪且冲击力 >= 7.2 触发高额低温脆裂斩杀；density < -0.25 为穿墙幽灵弹。',
  '   多段连锁闪电与天雷：|charge| >= 30 自动放电，基础射程 5.4 格乘以最高电导率，最多连续弹跳 4 名敌人或魔力核。基础电导率 1.0，潮湿或液态 +1.05，高温 heat >= 45 再 +0.85，冰冻液态降至 0.15。先取反接选焦锁定敌人 -1 再施加电荷，直接劈下高伤天雷并跳电。',
  '   黑洞引力井：释放传入负数 power < 0，塌缩出半径 5.8 到 8.5 格、持续 3.4 秒的引力黑洞，强力拉扯周围敌人与魔力核并持续造成虚空伤害。',
  '   元素活化傀儡与生灭：核同时满足 density >= 1.2 与 vital >= 30 立刻活化为持续 12 秒的自主追敌战斗傀儡，完整继承热、寒、电属性；核内正负生灭相撞触发大范围生灭湮灭。对敌人施加正生灭可魅惑 5.5 秒令其反咬同伴；负生灭为紫色秘法高伤与驱散。',
  '   时间扭曲与持续法阵：魔力核未推或减速至 speed <= 2.2，且具有任意 |heat|>=28、|charge|>=28、|vital|>=28、timeScale<=-0.3 或液态属性时，自动铺开半径最高 3.8 格的持续地面法阵；其中 timeScale <= -0.3 展开金色时间缓速场，将区域内敌人与敌弹拖慢至最低 22%。',
  '   法师自身效果，先选焦 0 切回法师：正生灭回血最多 28 并清火电；正时流同时加速移动最高 1.75 倍与火种运转最高 2 倍；正密实加 1 层护盾上限 3 层，0.7 秒冷却；负密实至 <= -0.35 触发 4.8 秒相位隐身脱离全场仇恨；推力沿移动方向空间瞬移闪现，0.55 秒冷却。',
  '   多核精准联控：凝核后用 压入1 → 复制 → 相加 → 压入1 → 相加 得 3 再执行 勘测，读出该核唯一编号 id，再用 取反 → 记忆 存入 1 号储物槽；之后造并操控其他核，随时用 压入1 → 记忆 → 选焦 精准切回 1 号核。',
  '',
  '五、已验证零碰撞参考范例，全部从空白画布起手一笔连画',
  '1. 火球飞弹，指令：凝核 → 热能 → 推力',
  '   箭头：→ ↗ ↖ ← ↗ ← ↗',
  '2. 贯穿激光，指令：凝核 → 热能 → 推力 → 推力',
  '   箭头：→ ↗ ↖ ← ↗ ← ↗ ← ↗',
  '3. 鼠标爆炸，指令：凝核 → 热能 → 释放',
  '   箭头：→ ↗ ↖ ← ↗ → ↘',
  '4. 自身回血，指令：选焦 → 生灭',
  '   箭头：→ ↗ → ↖ ←',
  '5. 极寒冰弹，指令：凝核 → 取反 → 热能 → 推力',
  '   箭头：→ ↗ ↖ → → → ↗ ↘ ↗ ↘',
  '6. 鼠标黑洞，指令：凝核 → 取反 → 释放',
  '   箭头：→ ↗ ↖ → → → ↘ ↙',
  '7. 活化寒冰傀儡，指令：凝核 → 取反 → 热能 → 密实 → 密实 → 生灭 → 选焦',
  '   箭头：→ ↗ ↖ → → → ↗ ↘ ↙ → ↘ ↗ ↗ ↗ ↗ ↗ ← ↙ ← ← ← ↙ ←',
  '8. 连发火球循环，指令：凝核 → 热能 → 推力 → 选焦，尾部 60 度顺角汇回 1,0 跑道',
  '   箭头：→ → → ↗ ↖ ← ↗ ← ↗ ↖ ↗ ↖ ↖ ← ← ↙ ↙ ↘ ↘ ↘ ↘ ↘ ↘',
  '9. 连发激光循环，指令：凝核 → 热能 → 推力 → 推力 → 选焦，尾部 60 度顺角汇回 1,0 跑道',
  '   箭头：→ → → ↗ ↖ ← ↗ ← ↗ ← ↗ ↖ ↗ ↖ ↖ ← ← ↙ ↙ ↘ ↘ ↘ ↘ ↘ ↘ ↘',
  '',
  '六、输出前的强制逐格验算与回复格式',
  '1. 你必须先在回复中写出逐条指令的坐标验算表，记录每一步的箭头、新坐标 q, r、新朝向 0..5，并明确核对每一步新坐标未出现在已访问集合中，循环合流最后一步允许且仅允许踩回跑道合流点 1,0 且汇入角为 L 或 R。若发现任何撞点，立刻插入静音导线 F、L-F 或 R-F 重新验算，绝不输出自交图形。',
  '2. 检查堆栈与焦点是否干净：循环法术一圈结束时数字栈必须归零或保持预期深度，且若不是以释放结尾，必须用选焦把焦点切回法师 0。',
  '3. 若法术包含 Y 字分叉或拨道分支，先给出主干的一行连续箭头并标明分叉顶点坐标与步骤序号，再单独写出每条支线从该顶点出发的一行连续箭头。',
  '4. 最后必须单独给出清晰易抄的一行纯箭头画法，只包含 → ↘ ↙ ← ↖ ↗ 与空格，方便玩家在空白画布上直接照描。',
  '',
  '现在请根据我的要求设计法术：'
].join('\n')
const AI_PROMPT_EN = [
  'You are a source-code-level StarHex hex-grid spell architect. Below is the complete, exact specification of glyphs.ts, vm.ts, and combat.ts. Follow every constant, threshold, routing priority, and stack rule exactly, verify coordinates step by step with zero self-collisions, and output ready-to-trace hex arrow sequences.',
  '',
  '1. Axial Hex Grid and Six Clockwise Screen Arrows 0 to 5',
  '0 → East, delta +1, 0',
  '1 ↘ South-East, delta 0, +1',
  '2 ↙ South-West, delta -1, +1',
  '3 ← West, delta -1, 0',
  '4 ↖ North-West, delta 0, -1',
  '5 ↗ North-East, delta +1, -1',
  'Relative turn deltas mod 6: F=+0, R=+1, SR=+2, SL=+4, L=+5; +3 reverse B is forbidden.',
  'Exact lookup table Current -> F / L / R / SL / SR:',
  '0 → : F=→  L=↗  R=↘  SL=↖  SR=↙',
  '1 ↘ : F=↘  L=→  R=↙  SL=↗  SR=←',
  '2 ↙ : F=↙  L=↘  R=←  SL=→  SR=↖',
  '3 ← : F=←  L=↙  R=↖  SL=↘  SR=↗',
  '4 ↖ : F=↖  L=←  R=↗  SL=↙  SR=→',
  '5 ↗ : F=↗  L=↖  R=→  SL=←  SR=↘',
  '',
  '2. VM Topology, Routing Priority, and Speed vm.ts',
  'Blank-canvas start rule: the first drawn edge sets start and startDir. Always begin with 1 step → from 0,0 to 1,0, which decodes as silent F and leaves turnBuf empty at 1,0 heading →.',
  'Vertex routing priority decideRoute:',
  '1. Exclude reverse edge B. 0 candidates stops the thread; 1 candidate takes a normal step.',
  '2. With multiple candidates, detect 4-way cross bridge isCross where F exists with L+SR or R+SL, and oblique T-merge isTMerge where no F exists and candidates are L+SR or R+SL.',
  '3. If steer != 0 and NOT isCross and NOT isTMerge: steer < 0 takes L else SL; steer > 0 takes R else SR; resets steer=0, clears turnBuf, and takes a 1-step branch hop not added to turnBuf.',
  '4. Else if F exists: go straight F.',
  '5. Else if both L and R exist: symmetric Y-fork pops top stack value or 0 if empty; > 0 goes L, <= 0 goes R; clears turnBuf as a 1-step branch hop.',
  '6. Else single L, single R, symmetric SL/SR fork, single SL, single SR.',
  'Prefix-free decoder: silent wires are F 1 step, L-F 2 steps, R-F 2 steps. Any valid opcode fires immediately on its last step and clears turnBuf.',
  'Clean loop merge: start with 3 straight steps → → → across 0,0 -> 1,0 -> 2,0 -> 3,0, then return via silent wires into 1,0 from 1,-1 heading ↘ or 0,1 heading ↗ so 1,0 -> 2,0 -> 3,0 forms silent L-F or R-F with zero phase drift.',
  'Zero mana limit. Combat cast speed is 18 edges/s scaled by wizard time rate clamp 1 + wizardTimeScale*0.65 in 0.45..2.0. Cast edges ENT_CORE, ENT_RELEASE, PHY_* run at 1x; all wires, ENT_FOCUS, SEN_*, OP_*, CTL_* zip at 4.5x = 81 edges/s.',
  '',
  '3. All 24 Opcodes and Stack Contract',
  'CRITICAL STACK RULE: ENT_RELEASE, ENT_FOCUS, PHY_FORCE, PHY_HEAT, PHY_CHARGE, PHY_SOLID, PHY_VITAL, PHY_TIME, SEN_ANGLE, and SEN_SCAN ALWAYS pop the top stack value whenever stack is non-empty, using defaults ONLY when stack is empty. Store persistent variables in OP_MEM slots, never on the stack across element casts.',
  'ENT_CORE L-L: spawns core from current focus and switches focus to new core ID. From wizard 0 it channels invisibly at staff tip 1.05 units ahead.',
  'ENT_RELEASE R-R: pops power default 1, destroys core or residue, triggers blast/starburst/black hole, and falls focus back to parentFocusId or 0.',
  'ENT_FOCUS L-R: pops sel default 0. 0=wizard, >0=exact core ID or residue, -1=nearest enemy negative ID, <=-2=nearest active core.',
  'PHY_FORCE SL-SR: pops angle if non-empty else moveAngle for wizard or aimAngle for core/enemy; strength=15. Does NOT return focus to wizard!',
  'PHY_HEAT L-SR: pops val default 1, heat += val*45 in -100..100.',
  'PHY_CHARGE SR-SL: pops val default 1, charge += val*55 in -120..120.',
  'PHY_SOLID R-SL: pops val default 1, density += val*0.8 in -1.5..3.0.',
  'PHY_VITAL SL-L: pops val default 1, vital += val*45 in -100..100.',
  'PHY_TIME SR-R: pops val default 1, timeScale += val*0.65.',
  'SEN_ANGLE SL-R: pops mode default 0. 0=nearest enemy angle, >0=mouse aimAngle, <0=angle back to wizard.',
  'SEN_TOUCH L-SL: pushes and clears collision/hit count on focus.',
  'SEN_SCAN SR-L: pops mode default 0. 0=life/HP, 1=enemy dist, 2=nearby count within 10.5, 3=exact focus ID, 4=wizard moveAngle.',
  'OP_ADD R-L: binary a+b. OP_MEM R-SR: non-negative addr reads mem[addr] default 0; negative -k stores next value into mem[k].',
  'OP_PUSH SL-F-F: push 1. OP_NEG SR-F-F: negate top or push -1 if empty.',
  'OP_DUP SL-F-L: duplicate top. OP_POP SR-F-R: drop top.',
  'OP_MUL SL-F-R: binary a*b. OP_SUB SR-F-L: binary a-b.',
  'OP_HALF SL-F-SL: top*0.5 or push 0.5 if empty. OP_SWAP SR-F-SR: swap top two.',
  'CTL_LEFT SL-F-SR: steer=-1. CTL_RIGHT SR-F-SL: steer=+1.',
  '',
  '4. Staff-Tip Channeling, Residues, and 6D Physics Thresholds combat.ts',
  'Channeled cores stay invisible at staff tip until launched, released, animated, boiled, annihilated, focused away, or idle 0.42s.',
  'Light channeled cores density <= 0.25 hold 0.15s on first Force so a second Force collapses straight into a 28.5-unit piercing laser without showing a fireball. Laser threshold: !isGolem && density <= 0.25 && speed >= 21.5.',
  '360 Starburst Laser: Release with power 2..12 on density <= 0.25 fires that many simultaneous 360-degree piercing lasers centered on wizard.',
  'Cursor Blast & Black Hole: Release on wizard-channeled core blasts or opens a 3.4s gravity well directly at cursor up to range 13.5.',
  'CRITICAL LOOP FOCUS RULE: Destroyed/laser-collapsed cores leave a 1.8s residue at impact, and Force keeps focus on the core. Looping missile or single-laser spells MUST end with ENT_FOCUS to return to wizard 0 before the next ENT_CORE! Spells ending in ENT_RELEASE auto-return to 0.',
  'Physics couplings: heat >= 35 burns; heat <= -30 freezes to 22% speed and enables Cryo Shatter on impact >= 7.2; opposite heat diff >= 65 causes Thermal Shock. Density 0.5..1.35 is conductive wet liquid, boils into Steam Blast at heat >= 60. Density >= 1.35 blocks enemy bolts and shatters frozen foes; density < -0.25 phases through pillars. |charge| >= 30 chains up to 4 hops, range 5.4*conductivity where liquid +1.05 and heat>=45 +0.85; locked enemy charge calls direct thunderbolt. Density >= 1.2 + vital >= 30 animates a 12s Elemental Golem; opposite vital triggers Vital Annihilation; enemy positive vital charms 5.5s. Stationary cores speed <= 2.2 with element or timeScale <= -0.3 bloom into 3.8-radius ground zones, slowing foes and bolts down to 22%. On wizard 0: +vital heals up to 28 and cleanses, +time hastens move up to 1.75x and sparks up to 2.0x, +density grants shield up to 3, -density <= -0.35 grants 4.8s invisibility, Force teleports.',
  '',
  '5. Verified Collision-Free Arrow Examples from Blank Canvas',
  'Fireball Core-Heat-Force: → ↗ ↖ ← ↗ ← ↗',
  'Piercing Laser Core-Heat-Force-Force: → ↗ ↖ ← ↗ ← ↗ ← ↗',
  'Cursor Blast Core-Heat-Release: → ↗ ↖ ← ↗ → ↘',
  'Self Heal Focus-Vital: → ↗ → ↖ ←',
  'Ice Freeze Shot Core-Neg-Heat-Force: → ↗ ↖ → → → ↗ ↘ ↗ ↘',
  'Cursor Black Hole Core-Neg-Release: → ↗ ↖ → → → ↘ ↙',
  'Frost Golem Core-Neg-Heat-Solid-Solid-Vital-Focus: → ↗ ↖ → → → ↗ ↘ ↙ → ↘ ↗ ↗ ↗ ↗ ↗ ← ↙ ← ← ← ↙ ←',
  'Looping Fireball Core-Heat-Force-Focus: → → → ↗ ↖ ← ↗ ← ↗ ↖ ↗ ↖ ↖ ← ← ↙ ↙ ↘ ↘ ↘ ↘ ↘ ↘',
  'Looping Laser Core-Heat-Force-Force-Focus: → → → ↗ ↖ ← ↗ ← ↗ ← ↗ ↖ ↗ ↖ ↖ ← ← ↙ ↙ ↘ ↘ ↘ ↘ ↘ ↘ ↘',
  '',
  '6. Mandatory Verification and Output Format',
  'First trace every step with coordinate q,r, heading 0..5, and visited set to guarantee zero unintended vertex collisions; insert silent wires F, L-F, or R-F to route around conflicts. Verify clean stack depth and wizard focus return on loops. End with one clean single-line arrow sequence using only → ↘ ↙ ← ↖ ↗.',
  '',
  'Here is the spell I want:'
].join('\n')
const PROMPT_UI: Record<Lang, { tab: string; intro: string; copy: string; copied: string; hint: string; text: string }> = {
  'zh-CN': {
    tab: 'AI 生成提示词',
    intro: '内含虚拟机路由、完整 24 条指令堆栈契约、法杖蓄力残影与六维物理耦合全量源码级规格。一键复制发给任意大模型，说出想要的法术，它就能精准验算并给出可直接照描的箭头画法。',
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
