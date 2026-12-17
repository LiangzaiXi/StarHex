import type { GlyphCategory, GlyphId } from './types'
import { GLYPH_LIST, GLYPH_MAP, hexToCartesian } from './glyphs'
import { getLang, tCategory, tGlyph, tTurn, type Lang } from './i18n'
export type ManualTabId = 'basics' | 'coupling' | 'recipes' | 'entity' | 'physics' | 'sensor' | 'logic'
export interface ManualItem {
    title: string
    desc: string
    tag?: string
    glyphId?: GlyphId
    recipeId?: string
}
export interface ManualSection {
    id: ManualTabId
    tabLabel: string
    intro: string
    items: ManualItem[]
}
export function buildGlyphSvg(id: GlyphId, size = 48): string {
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
    const pad = 8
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
    const refLine = `<line x1="${mappedRef.x.toFixed(1)}" y1="${mappedRef.y.toFixed(1)}" x2="${mapped[0].x.toFixed(1)}" y2="${mapped[0].y.toFixed(1)}" stroke="rgba(214, 186, 128, 0.35)" stroke-width="1.4" stroke-dasharray="2 2"/>`
    let segs = ''
    for (let i = 0; i < mapped.length - 1; i++) {
        segs += `<line x1="${mapped[i].x.toFixed(1)}" y1="${mapped[i].y.toFixed(1)}" x2="${mapped[i + 1].x.toFixed(1)}" y2="${mapped[i + 1].y.toFixed(1)}" stroke="${mainColor}" stroke-width="2.5" stroke-linecap="round"/>`
    }
    const last = mapped[mapped.length - 1]
    const prev = mapped[mapped.length - 2]
    const ang = Math.atan2(last.y - prev.y, last.x - prev.x)
    const ah = 4.6
    const a1x = last.x - Math.cos(ang - 0.55) * ah
    const a1y = last.y - Math.sin(ang - 0.55) * ah
    const a2x = last.x - Math.cos(ang + 0.55) * ah
    const a2y = last.y - Math.sin(ang + 0.55) * ah
    const arrow = `<polyline points="${a1x.toFixed(1)},${a1y.toFixed(1)} ${last.x.toFixed(1)},${last.y.toFixed(1)} ${a2x.toFixed(1)},${a2y.toFixed(1)}" fill="none" stroke="${mainColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`
    const startDot = `<circle cx="${mapped[0].x.toFixed(1)}" cy="${mapped[0].y.toFixed(1)}" r="2.4" fill="#ffffff"/>`
    return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" class="glyph-svg">${refLine}${segs}${arrow}${startDot}</svg>`
}
const BASICS_TEXT: Record<Lang, { tab: string; intro: string; items: ManualItem[] }> = {
    'zh-CN': {
        tab: '一分钟上手',
        intro: '完全不用懂编程，记住下面六条大白话，三分钟就能自己画出一堆逆天法术。',
        items: [
            { title: '1. 画线就是写魔法，全程不扣蓝', tag: '核心玩法', desc: '进入战场按热键后，一颗亮晶晶的火种会从金色起点圆圈出发，顺着箭头方向沿你画的折线一直往前跑。本游戏没有任何魔力条限制，线路画到尽头就会停下，如果用线条把尾部连回前面，火种就会一圈圈无限循环放招。' },
            { title: '2. 直走和 60度柔弯都是纯电线', tag: '随便绕线', desc: '沿着当前方向走直线，或者拐一个温和的 60 度小弯紧接一步直走，都是纯连接导线，不会触发任何指令，也不会把后面画好的图形搞乱。所以你想调整位置或者把回环连回起点时，尽管拿直线和 60 度小弯随便绕。' },
            { title: '3. 画完就触发，善用起点旋转与描红', tag: '画图秘诀', desc: '所有常用法术指令都只有 2 步折线，算术和拨道是 3 步折线，火种踏完最后一步瞬间生效，不需要多余的开头和收尾。选中顶部工具栏的起点工具反复点金色起点，可以旋转发射朝向；点右侧指令列表里的任意图标会在画布上出现虚线描红，按键盘 R 键能旋转描红，照着描绝不会画错。' },
            { title: '4. 什么是焦点和数字栈', tag: '核心概念', desc: '焦点就是你此刻手里抓着的东西，刚启动时默认抓着法师自己。画了凝核就会捏出一颗新魔法球并改抓这颗球；画了选焦可以把手切回法师自己、锁定最近敌人或者按编号切回指定魔法球。数字栈就像一摞往上叠的便签纸，算术和雷达往最上面放数字，元素和推力会拿走最上面那张纸当参数；如果纸摞是空的，元素会自动按默认正 1 生效。' },
            { title: '5. 一招出负数，轻松画分叉', tag: '进阶控制', desc: '想要放冰冻、黑洞、隐身、死光或时间减速，直接画一条取反就能凭空得到负 1，完全不用算减法；想要 0.5 偏角直接画折半。画分支路口也很简单：普通带直线的三岔口默认走直线，但火种经过左拨或右拨后会领到一张一次性拐弯票，下次遇真正岔口就会强行拐入侧枝一次，且路过十字立交桥时不会误吸；没有直线的对称 Y 字口则拿走栈顶数字，大于 0 走左边，小于等于 0 走右边。' },
            { title: '6. 算术导线极速飞过，写复杂也不慢', tag: '极速手感', desc: '纯导线、算术、雷达、选焦和拨道都会以 4.5 倍极速瞬间飞过，只有真正造魔法球和施加六大元素力时才按正常施法速度走。所以放心大胆去搭 360 度激光、自动二段连招和多球联控，不会拖慢冷却。' }
        ]
    },
    'zh-TW': {
        tab: '一分鐘上手',
        intro: '完全不用懂程式，記住下面六條大白話，馬上就能自由畫出各種強力法術。',
        items: [
            { title: '1. 畫線就是寫魔法，全程不扣魔力', tag: '核心玩法', desc: '火種從金色起點出發順著箭頭沿折線奔跑，沒有任何魔力限制。走到盡頭即停，連回前面就會無限循環連發。' },
            { title: '2. 直走與 60度柔彎皆為純導線', tag: '自由繞線', desc: '直走一步或拐 60 度小彎接一步直走都不會觸發指令，也不會打亂後面的圖形，隨時可以用來調整位置或閉合回環。' },
            { title: '3. 焦點與數字棧', tag: '核心概念', desc: '焦點就是目前操控的對象，預設是法師自己，凝核後切換到新魔法球。數字棧像疊起來的紙條，算術與雷達往最上面放數字，元素與推力拿走最上面那張當參數。' },
            { title: '4. 專用取反、折半與極速過線', tag: '流暢手感', desc: '取反空棧直接給負 1，折半空棧直接給 0.5。導線與算術以 4.5 倍極速飛過，複雜邏輯也不會拖慢冷卻。' }
        ]
    },
    en: {
        tab: 'Quick Start',
        intro: 'No coding background needed. Remember these six plain rules and you can build any spell in minutes.',
        items: [
            { title: '1. Drawing Wires IS Spellcasting, Zero Mana Cap', tag: 'Core', desc: 'A glowing spark leaves the golden Start circle along its arrow and runs down your path. There is no mana bar. Dead ends stop the spell; looping back repeats it forever.' },
            { title: '2. Straight & Gentle 60-Deg Bends Are Silent Wires', tag: 'Routing', desc: 'Going straight, or turning a gentle 60 degrees then straight, acts purely as silent wire. You can freely route around shapes or close loops without scrambling downstream opcodes.' },
            { title: '3. Instant Trigger & Trace Guides', tag: 'Drawing', desc: 'All core spell opcodes are 2 steps and fire immediately on their final step with no filler edges. Click Start repeatedly with the Start tool to rotate heading, or click any card on the right to show a dotted guide and press R to rotate it.' },
            { title: '4. Focus & Number Stack', tag: 'Basics', desc: 'Focus is whatever you currently hold: Wizard by default, a new orb after Core, or switched via Focus. The number stack is a pile of sticky notes where math puts numbers on top and elements take the top note as strength or direction.' },
            { title: '5. One-Step Negatives & Smart Branching', tag: 'Control', desc: 'Negate pushes -1 on an empty stack for instant ice, black holes, stealth, death beams, or slow fields. Steer Left and Steer Right force the next true branch to turn once while safely ignoring 4-way crossing bridges.' },
            { title: '6. Fast Logic, Rhythmic Casting', tag: 'Speed', desc: 'Wires, math, sensors, Focus, and steering zip through at 4.5x speed while only orb creation and elemental physics take cast time.' }
        ]
    },
    ja: {
        tab: '一分で入門',
        intro: '六つの簡単なルールだけであらゆる魔法を自由に描けます。',
        items: [
            { title: '1. 線を描くだけで詠唱、魔力制限なし', tag: '基本', desc: '火種は金色起点から矢印方向へ走り、端で停止、戻せば無限循環します。魔力制限はありません。' },
            { title: '2. 直進と 60度柔曲は純導線', tag: '配線', desc: '直進や 60 度曲がって直進する線は命令を発動しない純導線なので、自由に回環を閉じられます。' },
            { title: '3. 論理は 4.5倍速で通過', tag: '高速', desc: '導線・算数・感知は 4.5 倍速で駆け抜け、実体生成と元素付与だけが詠唱テンポを決めます。' }
        ]
    },
    ko: {
        tab: '1분 입문',
        intro: '여섯 가지 쉬운 규칙만 알면 어떤 마법이든 바로 그려낼 수 있습니다.',
        items: [
            { title: '1. 선을 그리면 마법 완성, 마나 제한 없음', tag: '기본', desc: '불씨는 금색 시작점에서 화살표 방향으로 달리며 마나 제한 없이 루프 시전됩니다.' },
            { title: '2. 직진과 60도 완곡은 순수 도선', tag: '배선', desc: '직진하거나 60도 꺾고 직진하면 명령이 발동하지 않아 자유롭게 루프를 연결할 수 있습니다.' },
            { title: '3. 논리는 4.5배속 통과', tag: '속도', desc: '도선과 산술, 감지는 4.5배속으로 즉시 통과해 복잡한 주문도 쿨타임이 길어지지 않습니다.' }
        ]
    },
    es: {
        tab: 'Inicio Rápido',
        intro: 'Seis reglas simples sin tecnicismos para crear cualquier hechizo en minutos.',
        items: [
            { title: '1. Dibuja y Lanza Sin Límite de Maná', tag: 'Base', desc: 'La chispa sale del inicio dorado siguiendo la flecha sin gastar maná; si conectas un bucle repite para siempre.' },
            { title: '2. Rectas y Curvas Suaves de 60° Son Cables', tag: 'Cables', desc: 'Avanzar recto o girar 60 grados y seguir recto no activa comandos, así que puedes cerrar bucles libremente.' },
            { title: '3. Lógica a 4.5x de Velocidad', tag: 'Ritmo', desc: 'Cables, cálculo y sensores corren a 4.5x para que los hechizos complejos no pierdan cadencia.' }
        ]
    }
}
const COUPLING_TEXT: Record<Lang, { tab: string; intro: string; items: ManualItem[] }> = {
    'zh-CN': {
        tab: '魔法怎么变出来',
        intro: '照着下面这份元素组合速查表拼积木，魔能里的激光、黑洞、傀儡、雷暴、隐身、时停全都能变出来。',
        items: [
            { title: '单道激光 与 360度同时齐射激光', tag: '零密实魔法球', desc: '想要单道贯穿激光：先画凝核造一颗不加密实的空心球，随便叠加火、冰、电、正生灭治疗或负生灭死光，再连续画两次推力，速度超标瞬间坍缩成贯穿全场的激光束。想要 360 度同时齐射多道激光：给空心球叠好属性后，往数字栈凑出 2 到 12 之间的整数比如 6，再画释放，同一帧向四周 360 度均分同时爆发 6 道贯穿激光。' },
            { title: '火球、冰雕、蒸汽大爆 与 重岩碎裂', tag: '冷热 × 软硬', desc: '空心球加热能就是灼烧火球；先画取反再加热能就是极寒冰球，命中怪物直接减速并冻成冰雕。空心球加 1 次密实变成导电水球，水球再加热能会立刻沸腾触发大范围蒸汽爆炸。球加 2 次密实变成重岩巨石，不仅能阻挡敌弹当岩墙，砸中冰雕怪物还会触发高额低温脆裂斩杀；冷球和热球相撞也会炸出温差爆发。' },
            { title: '四段连锁闪电 与 天降雷击', tag: '导电 × 电荷', desc: '给潮湿水球或者滚烫火球施加电荷，导电率直接翻倍，电弧会在附近怪物之间自动连续弹跳最多 4 下。如果你想直接隔空劈死怪：先画取反压出负 1，再画选焦锁定最近敌人，紧接着画电荷，天上会直接劈下一道高伤天雷并向周围继续跳电。' },
            { title: '吸怪黑洞 与 持续元素法阵', tag: '负释放 · 原地悬停', desc: '想要吸怪黑洞：画取反压出负 1，紧接着画释放，焦点位置会立刻塌缩出一个旋转的黑洞旋涡，把周围怪物和魔法球死死往中心吸并持续撕裂。想要火焰法阵、寒冰法阵、雷阵或治疗阵：捏完球叠好属性后别推它，让它停在原地，它就会自动铺开持续生效的地面光环法阵。' },
            { title: '召唤战斗傀儡、回血净化 与 魅惑', tag: '生灭维度', desc: '想召小弟帮你自动追怪打架：凝核后叠 2 次密实变成巨石，可以顺手再叠火、冰或电属性，最后画生灭，石头就会活化成自主寻敌作战的元素傀儡。焦点在法师自己时画生灭可以直接回血并清除异常；锁定敌人时画正生灭能短暂魅惑它反咬同伴，画取反加生灭则是驱散加紫色秘法死光。' },
            { title: '极速、时间缓速场、隐身、护盾与闪现', tag: '时流 · 法师自身', desc: '先画选焦把焦点切回法师自己：画时流同时提高走路速度和法术运转速度；画密实给自己套一层护盾；画取反加密实直接相位隐身让全场怪物丢失仇恨；画推力直接朝移动方向空间闪现。对魔法球画取反加时流丢出去，原地会展开金色时间缓速场，把怪物和敌弹全部拖成慢动作。' }
        ]
    },
    'zh-TW': {
        tab: '魔法怎麼變出來',
        intro: '照著這份組合速查表拼積木，雷射、黑洞、傀儡、雷暴、隱身與時停全都能輕鬆變出來。',
        items: [
            { title: '單道雷射 與 360度同時齊射雷射', tag: '空心魔法球', desc: '空心球疊屬性連推兩次坍縮為單道貫穿雷射；往數字棧湊出 2 到 12 的整數再執行釋放，同一幀向四周 360 度同時齊射對應道數雷射。' },
            { title: '蒸汽爆、低溫脆裂、連鎖閃電與黑洞', tag: '元素耦合', desc: '水球加熱能引發汽爆，重岩砸冰雕觸發脆裂，水或火球通電觸發四段連鎖閃電，取反接釋放塌縮出吸怪黑洞。' },
            { title: '傀儡召喚、回血、時流與相位隱身', tag: '生滅 · 時流', desc: '雙密實球加正生滅活化為自主元素傀儡；法師自身用正生滅回血、正時流加速、正密實套盾、負密實隱身、推力閃現；球加負時流展開時間緩速場。' }
        ]
    },
    en: {
        tab: 'Spell Combos',
        intro: 'Follow this plain cheat sheet to mix any Magicka-style magic out of the six elements.',
        items: [
            { title: 'Single Laser & 360-Degree Starburst', tag: 'Zero-Density Orb', desc: 'Push a light orb twice to collapse it into a piercing laser with any element. Or push an integer from 2 to 12 onto the stack and trigger Release to fire that many simultaneous 360-degree piercing lasers in one frame.' },
            { title: 'Steam Blast, Cryo Shatter & Chain Arcs', tag: 'Elemental Reactions', desc: 'Density 1 makes water, add Heat for a steam explosion. Negate plus Heat freezes foes, then Density 2 boulders shatter them. Charge on water or fire jumps up to 4 chain lightning hops.' },
            { title: 'Black Hole & Ground Zones', tag: 'Negative Release', desc: 'Negate then Release collapses a gravity black hole pulling foes inward. Leaving any elemental orb stationary blooms it into a persistent ground zone.' },
            { title: 'Golems, Healing, Time & Stealth', tag: 'Vital · Time · Self', desc: 'Density 2 plus Vital animates a fighting golem. On Wizard: Vital heals, Time boosts speed, Density shields, Negate plus Density turns invisible, Force teleports. Negate plus Time on an orb creates a slow-motion field.' }
        ]
    },
    ja: {
        tab: '魔法レシピ表',
        intro: '六つの元素を組み合わせてレーザー、黒洞、傀儡、時間操作まで自由に作れます。',
        items: [
            { title: '単発レーザーと 360度同時斉射', tag: '低密度魔球', desc: '低密度魔球に推力二回で貫通レーザー、数字 2〜12 を積んで解放すると同フレームで全方位同時レーザーが炸裂します。' },
            { title: '黒洞・連鎖雷・傀儡・隠身・時流', tag: '元素結合', desc: '負の解放で黒洞、液態帯電で四段連鎖雷、双密実と正生滅で自律傀儡、術者に負密実で隠身、正時流で超加速が発動します。' }
        ]
    },
    ko: {
        tab: '마법 조합표',
        intro: '여섯 가지 원소를 조합해 레이저, 블랙홀, 골렘, 은신, 시간 조작을 모두 만들 수 있습니다.',
        items: [
            { title: '단일 레이저와 360도 동시 발사', tag: '저밀도 마구', desc: '저밀도 마구에 추력 2회면 관통 레이저, 스택에 2~12를 넣고 해방하면 한 프레임에 360도 동시 레이저가 발사됩니다.' },
            { title: '블랙홀·연쇄 번개·골렘·은신·시류', tag: '원소 결합', desc: '음수 해방은 블랙홀, 액체 전하는 4단 연쇄 번개, 이중 밀실+양수 생멸은 자율 골렘, 마법사 음수 밀실은 은신, 양수 시류는 가속입니다.' }
        ]
    },
    es: {
        tab: 'Combinaciones',
        intro: 'Combina los seis elementos para recrear rayos, agujeros negros, gólems, sigilo y control del tiempo.',
        items: [
            { title: 'Láser y Ráfaga 360° Simultánea', tag: 'Orbe Ligero', desc: 'Empuja un orbe ligero dos veces para un láser perforante; pon de 2 a 12 en la pila y usa Liberar para disparar todos los rayos a la vez en 360 grados.' },
            { title: 'Vórtice, Cadena, Gólems y Tiempo', tag: 'Reacciones', desc: 'Negar y Liberar abre un agujero negro; Densidad 2 más Vital anima un gólem; Negar más Densidad en el mago da invisibilidad; Tiempo acelera o ralentiza.' }
        ]
    }
}
const RECIPES_TEXT: Record<Lang, { tab: string; intro: string; items: ManualItem[] }> = {
    'zh-CN': {
        tab: '一键抄作业',
        intro: '懒得自己画也没关系，点下面任意法术的按钮直接装进当前槽位，立刻试运行或进战场爽玩。',
        items: [
            { title: '360度六向齐射激光', tag: '零延迟齐射 · 0.8秒极速冷却', desc: '凝核加热能后在数字栈极速拼出 6，触发释放同一帧朝 360 度同时爆射六道贯穿热熔激光，尾部无缝回环连发。', recipeId: 'starburst_360' },
            { title: '寻敌热熔激光', tag: '自动锁敌 · 极简循环', desc: '凝核加温后自动读取最近敌人方向连续推两次，瞬间贯穿整排敌人并循环扫射。', recipeId: 'thermal_beam' },
            { title: '冰碎二段拨道', tag: '左拨自动变招 · 冻结斩杀', desc: '第一圈直行打出极寒冰弹冻住怪并装填左拨，第二圈自动拐向左枝发射重岩巨石砸碎冰雕，两段交替循环。', recipeId: 'steer_combo' },
            { title: '感电雷暴黑洞', tag: '四段跳电 · 吸怪黑洞', desc: '液态水球通电打出四段连锁闪电，推向怪群后画取反加释放，原地塌缩出吸怪撕裂黑洞。', recipeId: 'arc_vortex' },
            { title: '活化寒冰傀儡', tag: '召唤随从 · 冰霜重岩', desc: '捏出极寒双密实重岩球，注入正生灭活化成自主追怪战斗的寒冰傀儡。', recipeId: 'frost_golem' },
            { title: '极速愈合闪盾', tag: '回血 · 加速 · 护盾闪现', desc: '一键回焦法师自己，连套生灭回血净化、正时流极速、密实护盾与空间闪现。', recipeId: 'haste_heal' },
            { title: '秘法死光', tag: '紫色穿透死光', desc: '凝核后画取反注入秘法毁灭能量，锁敌连推两次坍缩为高爆紫色死光。', recipeId: 'death_beam' },
            { title: '时间扭曲场', tag: '金色缓速领域', desc: '朝怪群抛出负时流球，停下后自动铺开金色缓速领域拖慢敌人与敌弹。', recipeId: 'time_field' },
            { title: '相位潜行', tag: '隐身脱战 · 极速走位', desc: '对法师自己施加负密实进入相位隐身让全场怪物丢失仇恨，同时叠加正时流高速走位。', recipeId: 'phase_stealth' },
            { title: '双核编号联控', tag: '精准切球 · 储物柜记忆', desc: '捏出 1 号球后用勘测读出唯一编号存进记忆，先发射 2 号火球，再从记忆读回编号精准切回 1 号球发闪电。', recipeId: 'dual_core' }
        ]
    },
    'zh-TW': {
        tab: '一鍵抄作業',
        intro: '點下面任意配方即可直接裝進目前槽位試運行或上戰場。',
        items: [
            { title: '360度六向齊射雷射', tag: '零延遲齊射', desc: '凝核加熱後湊出 6 執行釋放，同一幀向四周 360 度同時爆射六道熱熔雷射並極速循環。', recipeId: 'starburst_360' },
            { title: '尋敵熱熔雷射', tag: '自動鎖敵', desc: '凝核升溫鎖敵連推兩次打出貫穿熱熔雷射並循環。', recipeId: 'thermal_beam' },
            { title: '冰碎二段撥道', tag: '左撥變招', desc: '第一圈凍結並裝填左撥，第二圈自動拐向左枝發射巨石碎冰。', recipeId: 'steer_combo' },
            { title: '感電雷暴黑洞', tag: '連鎖閃電 · 黑洞', desc: '液態電核四段跳電後取反釋放塌縮出吸怪黑洞。', recipeId: 'arc_vortex' },
            { title: '活化寒冰傀儡', tag: '召喚隨從', desc: '極寒雙密實巨石注入正生滅活化為自主戰鬥傀儡。', recipeId: 'frost_golem' },
            { title: '極速癒合閃盾', tag: '輔助神技', desc: '法師自身一口氣施放回血、極速、護盾與空間閃現。', recipeId: 'haste_heal' },
            { title: '秘法死光', tag: '紫色死光', desc: '負生滅能量核連續推力坍縮為紫色秘法死光。', recipeId: 'death_beam' },
            { title: '時間扭曲場', tag: '緩速領域', desc: '拋出負時流球展開金色時間緩速場遲緩怪物與敵彈。', recipeId: 'time_field' },
            { title: '相位潛行', tag: '隱身極速', desc: '負密實隱身脫離仇恨並疊加正時流高速走位。', recipeId: 'phase_stealth' },
            { title: '雙核編號聯控', tag: '記憶回切', desc: '記下 1 號球編號存入記憶，發射 2 號球後精準切回操控 1 號球。', recipeId: 'dual_core' }
        ]
    },
    en: {
        tab: 'Ready Spells',
        intro: 'Click any button below to load a tested spell straight into your active slot.',
        items: [
            { title: '360 Starburst Laser Loop', tag: '6 Simultaneous Beams · 0.8s', desc: 'Heats a light orb, builds 6 on the stack, and fires six simultaneous 360-degree piercing thermal lasers on loop.', recipeId: 'starburst_360' },
            { title: 'Auto-Aim Thermal Beam', tag: 'Laser Loop', desc: 'Heats a core and pushes twice toward the nearest enemy for a rapid piercing beam loop.', recipeId: 'thermal_beam' },
            { title: 'Freeze-Shatter Steer', tag: '2-Phase Steer', desc: 'Lap 1 freezes and arms Steer Left; Lap 2 automatically reroutes into a heavy boulder to shatter frozen enemies.', recipeId: 'steer_combo' },
            { title: 'Arc Vortex', tag: 'Chain · Black Hole', desc: 'Triggers multi-hop liquid lightning then collapses a black hole via Negate and Release.', recipeId: 'arc_vortex' },
            { title: 'Frost Golem', tag: 'Autonomous Summon', desc: 'Animates a dense frozen boulder with Vital into a fighting frost golem.', recipeId: 'frost_golem' },
            { title: 'Haste Heal Dash', tag: 'Self Utility', desc: 'Heals, hastens, shields, and teleports the wizard in one compact cast.', recipeId: 'haste_heal' },
            { title: 'Arcane Death Beam', tag: 'Negative Vital', desc: 'Fires a high-damage piercing purple arcane death beam.', recipeId: 'death_beam' },
            { title: 'Time Dilation Field', tag: 'Slow Zone', desc: 'Throws a negative Time orb that blooms into a slow-motion bubble.', recipeId: 'time_field' },
            { title: 'Phase Stealth', tag: 'Invisible Haste', desc: 'Turns the wizard invisible with Haste to drop all enemy aggro.', recipeId: 'phase_stealth' },
            { title: 'Dual Core Handles', tag: 'Exact ID Control', desc: 'Stores Orb 1 ID in Memory, fires Orb 2, then focuses back onto Orb 1.', recipeId: 'dual_core' }
        ]
    },
    ja: {
        tab: '完成レシピ',
        intro: 'ボタンを押すだけで現在のスロットへ即座に読み込めます。',
        items: [
            { title: '360度六向同時レーザー', tag: '同時斉射', desc: '加熱核に 6 を積んで解放し、全方位六本の熱熔レーザーを同時連射します。', recipeId: 'starburst_360' },
            { title: '自動照準熱熔レーザー', tag: '単発循環', desc: '最寄りの敵へ熱熔レーザーを連射します。', recipeId: 'thermal_beam' },
            { title: '氷砕二段撥道', tag: '自動切替', desc: '一周目で凍結し、二周目で自動的に巨石へ切り替えて粉砕します。', recipeId: 'steer_combo' },
            { title: '雷暴黒洞', tag: '連鎖・黒洞', desc: '液態帯電で連鎖雷を放ち、負の解放で黒洞を展開します。', recipeId: 'arc_vortex' },
            { title: '寒氷傀儡', tag: '召喚', desc: '双密実氷核を正生滅で自律戦闘傀儡へ活性化します。', recipeId: 'frost_golem' },
            { title: '極速治癒閃盾', tag: '支援', desc: '回復・加速・護盾・瞬歩をまとめて発動します。', recipeId: 'haste_heal' }
        ]
    },
    ko: {
        tab: '완성 레시피',
        intro: '아래 버튼을 눌러 검증된 주문을 현재 슬롯에 바로 불러오세요.',
        items: [
            { title: '360도 6방향 동시 레이저', tag: '동시 발사', desc: '열핵에 6을 쌓아 해방해 한 프레임에 6줄기 관통 레이저를 360도 연사합니다.', recipeId: 'starburst_360' },
            { title: '자동 조준 열융 레이저', tag: '레이저 루프', desc: '가까운 적을 향해 관통 열융 레이저를 순환 발사합니다.', recipeId: 'thermal_beam' },
            { title: '빙쇄 2단 조향', tag: '자동 콤보', desc: '1회차 빙결 후 좌조향으로 2회차에 자동으로 바위탄을 날려 파쇄합니다.', recipeId: 'steer_combo' },
            { title: '뇌폭 블랙홀', tag: '연쇄·블랙홀', desc: '액체 연쇄 번개 후 음수 해방으로 블랙홀을 전개합니다.', recipeId: 'arc_vortex' },
            { title: '한빙 골렘', tag: '소환', desc: '고밀도 얼음 핵에 양수 생멸을 넣어 전투 골렘을 소환합니다.', recipeId: 'frost_golem' },
            { title: '극속 치유 도약', tag: '보조', desc: '치유, 가속, 보호막, 순간이동을 한 번에 시전합니다.', recipeId: 'haste_heal' }
        ]
    },
    es: {
        tab: 'Recetas Listas',
        intro: 'Pulsa cualquier botón para cargar el hechizo directamente en tu ranura.',
        items: [
            { title: 'Láser 360° Simultáneo', tag: '6 Rayos · 0.8s', desc: 'Dispara seis rayos térmicos perforantes a la vez en 360 grados en bucle rápido.', recipeId: 'starburst_360' },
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
    const base = BASICS_TEXT[lang]
    const coup = COUPLING_TEXT[lang]
    const rec = RECIPES_TEXT[lang]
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
        { id: 'basics', tabLabel: base.tab, intro: base.intro, items: base.items },
        { id: 'coupling', tabLabel: coup.tab, intro: coup.intro, items: coup.items },
        { id: 'recipes', tabLabel: rec.tab, intro: rec.intro, items: rec.items },
        ...catSections
    ]
}
