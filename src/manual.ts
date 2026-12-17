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
    const seg1 = `<line x1="${mapped[0].x.toFixed(1)}" y1="${mapped[0].y.toFixed(1)}" x2="${mapped[1].x.toFixed(1)}" y2="${mapped[1].y.toFixed(1)}" stroke="${mainColor}" stroke-width="2.6" stroke-linecap="round"/>`
    const seg2 = `<line x1="${mapped[1].x.toFixed(1)}" y1="${mapped[1].y.toFixed(1)}" x2="${mapped[2].x.toFixed(1)}" y2="${mapped[2].y.toFixed(1)}" stroke="${mainColor}" stroke-width="2.6" stroke-linecap="round"/>`
    const ang = Math.atan2(mapped[2].y - mapped[1].y, mapped[2].x - mapped[1].x)
    const ah = 4.8
    const a1x = mapped[2].x - Math.cos(ang - 0.55) * ah
    const a1y = mapped[2].y - Math.sin(ang - 0.55) * ah
    const a2x = mapped[2].x - Math.cos(ang + 0.55) * ah
    const a2y = mapped[2].y - Math.sin(ang + 0.55) * ah
    const arrow = `<polyline points="${a1x.toFixed(1)},${a1y.toFixed(1)} ${mapped[2].x.toFixed(1)},${mapped[2].y.toFixed(1)} ${a2x.toFixed(1)},${a2y.toFixed(1)}" fill="none" stroke="${mainColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`
    const startDot = `<circle cx="${mapped[0].x.toFixed(1)}" cy="${mapped[0].y.toFixed(1)}" r="2.4" fill="#ffffff"/>`
    return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" class="glyph-svg">${refLine}${seg1}${seg2}${arrow}${startDot}</svg>`
}
const BASICS_TEXT: Record<Lang, { tab: string; intro: string; items: ManualItem[] }> = {
    'zh-CN': {
        tab: '两步法则',
        intro: '星咒采用定长两步指令流架构，不分导线模式与读词模式，取消一切头尾空边，每迈满两步立刻解码执行一条指令。',
        items: [
            { title: '定长两步全覆盖指令流', tag: '架构', desc: '每步有直行、左60、右60、左120、右120五种偏转，两两组合形成完整二十五条操作码。起点按发射朝向迈出的第一步直接计入指令，基础激光最短仅需八条边。' },
            { title: '三组对称空行与偶数回环', tag: '排线', desc: '直行接直行、直行接左60、直行接右60为空行指令。偶数步回环在最后一步直行以60度顺角汇入主线时恰好拼成空行，零误差对齐主线步序；奇数步回环则会触发错位解码变出第二套法术。' },
            { title: '一次性拨道与对称分叉', tag: '分支', desc: '左拨与右拨各自装填一张一次性转向票，下次遇任意含对应侧枝的多岔口立即拐入并自动清票，无票时默认直行；无直行边的对称Y字口则按栈顶正负自动分流。' },
            { title: '精确核编号与落点残影', tag: '编排', desc: '勘测传入3可读取当前魔力核的递增编号并存入记忆，之后随时用选焦传入该编号精准回切操控。子核释放后焦点自动退回母核，核体消散后保留残影坐标供触发。' }
        ]
    },
    'zh-TW': {
        tab: '兩步法則',
        intro: '星咒採用定長兩步指令流架構，不分導線模式與讀詞模式，取消一切頭尾空邊，每邁滿兩步立刻解碼執行一條指令。',
        items: [
            { title: '定長兩步全覆蓋指令流', tag: '架構', desc: '每步五種偏轉兩兩組合形成完整二十五條操作碼，起點邁出的第一步直接計入指令，基礎雷射最短僅需八條邊。' },
            { title: '三組對稱空行與偶數回環', tag: '排線', desc: '直行接直行、直行接左60、直行接右60為空行指令，順角匯入主線零誤差對齊步序，奇數回環可觸發錯位解碼。' },
            { title: '一次性撥道與對稱分叉', tag: '分支', desc: '左撥與右撥裝填一次性轉向票，下次遇對應側枝多岔口優先拐入並自動清票，對稱Y字口則按堆疊頂部正負分流。' },
            { title: '精確核編號與落點殘影', tag: '編排', desc: '勘測傳入3讀取目前核編號存入記憶，選焦傳入該編號即可精準切回。核體消散後保留殘影供落點爆發。' }
        ]
    },
    en: {
        tab: 'RISC Rules',
        intro: 'StarHex runs a pure fixed 2-step instruction stream with no separate wire mode and no head or tail filler wires.',
        items: [
            { title: 'Fixed 2-Step Opcode Stream', tag: 'ISA', desc: 'Every pair of relative turns immediately decodes into one of 25 opcodes, starting on the very first step leaving Start. A full thermal laser takes only 8 edges.' },
            { title: 'Silent Routing NOPs & Parity Loops', tag: 'Loop', desc: 'F-F, F-L, and F-R act as silent NOPs. Even-parity loops merge smoothly at 60 degrees into F-L or F-R NOPs; odd-parity loops trigger CPU-style phase-shifted decoding.' },
            { title: 'Steering Tickets & Symmetric Forks', tag: 'Branch', desc: 'Steer Left and Steer Right arm one-shot tickets overriding the next junction with a matching side exit, while symmetric Y-forks pop the stack top.' },
            { title: 'Exact Core IDs & Residue', tag: 'Orchestrate', desc: 'Scan with 3 reads the exact core ID handle for Memory and Focus; destroyed cores leave 1.8s impact residue and fall back to their parent focus.' }
        ]
    },
    ja: {
        tab: '二歩法則',
        intro: '星呪は固定二歩命令流で動作し、導線モードや余分な頭尾辺を完全に廃しています。',
        items: [
            { title: '固定二歩命令セット', tag: '命令', desc: '二歩進むたびに二十五種の命令へ即座に復号されます。直進始まりの三組は空行として配線に使えます。' },
            { title: '撥道と対称分岐', tag: '分岐', desc: '左撥と右撥は次の一回だけ対応側の分岐へ進路を切り替え、対称分岐はスタック値で左右を選びます。' }
        ]
    },
    ko: {
        tab: '2보 법칙',
        intro: '별주는 도선 모드와 머리·꼬리 선을 없앤 고정 2보 RISC 명령 스트림으로 동작합니다.',
        items: [
            { title: '고정 2보 명령어 집합', tag: '명령', desc: '두 칸 이동할 때마다 즉시 명령을 실행하며 직진으로 시작하는 세 조합은 무동작 배선으로 쓰입니다.' },
            { title: '조향표와 대칭 분기', tag: '분기', desc: '좌조향과 우조향은 다음 갈림길에서 한 번 방향을 바꾸고, 대칭 분기는 스택 값으로 분기합니다.' }
        ]
    },
    es: {
        tab: 'Reglas RISC',
        intro: 'StarHex ejecuta un flujo fijo de 2 pasos por instrucción sin modo cable ni bordes de relleno.',
        items: [
            { title: 'Flujo Fijo de 2 Pasos', tag: 'ISA', desc: 'Cada par de giros ejecuta una de las 25 operaciones; los pares que empiezan recto actúan como NOP.' },
            { title: 'Desvío y Bifurcación', tag: 'Rama', desc: 'Desvío Izq y Der cambian la ruta en el próximo cruce con salida lateral, y las bifurcaciones simétricas consultan la pila.' }
        ]
    }
}
const COUPLING_TEXT: Record<Lang, { tab: string; intro: string; items: ManualItem[] }> = {
    'zh-CN': {
        tab: '六维耦合',
        intro: '动量、热能、电荷、密实、生灭、时流六个连续维度相互耦合，无需专属技能即可涌现魔能全系魔法。',
        items: [
            { title: '射线坍缩 · 全属性激光', tag: '零密实 × 高推力', desc: '低密实度纯能量魔力核连续承受推力跨过临界速度时，瞬间坍缩为直线贯穿激光束，叠加火寒雷生命或负生灭可打出热熔激光、极寒射线、治疗光束与秘法死光。' },
            { title: '自由度导通 · 多段连锁闪电', tag: '液态或高热 × 电荷', desc: '液态水核与炽热火焰大幅提升电导率，单次放电可沿高导电目标连续弹跳最多四名敌人；直接锁定敌人施加电荷则会劈下高伤天雷。' },
            { title: '负释放塌缩 · 引力黑洞井', tag: '负数 × 释放', desc: '向释放指令传入负数时不再向外爆炸，而是在焦点位置塌缩出持续黑洞旋涡，强力拉扯周围敌人与魔力核并持续撕裂。' },
            { title: '元素活化 · 战斗傀儡与魅惑', tag: '高密实 × 正生灭', desc: '高密实巨石核被正生灭活化后会化作自主追敌作战的元素傀儡并继承热寒雷属性；正生灭作用于法师可回血净化，作用于敌人可短暂魅惑倒戈，正负生灭相撞则触发剧烈湮灭。' },
            { title: '时空相位 · 极速缓速与隐身', tag: '时流 · 负密实', desc: '正时流同时提高法师移速与火种运转节奏，负时流在原地展开时间扭曲缓速力场迟缓敌人与敌弹；负密实让法师相位隐身脱离仇恨，让魔力核化作穿墙幽灵弹。' },
            { title: '温差、汽爆、脆裂与静止展域', tag: '经典力学', desc: '冷热相撞触发温差爆发，液态骤热触发相变汽爆，极寒冻结配高动量巨石触发低温脆裂；不给魔力核推力让其悬停即可自动铺开持续的元素地面法阵。' }
        ]
    },
    'zh-TW': {
        tab: '六維耦合',
        intro: '動量、熱能、電荷、密實、生滅、時流六個連續維度相互耦合，自然湧現魔能全系魔法。',
        items: [
            { title: '射線坍縮 · 全屬性雷射', tag: '零密實 × 高推力', desc: '低密實魔力核連吃推力越過臨界速度即坍縮為貫穿雷射，可混搭火寒雷生命與秘法。' },
            { title: '多段連鎖閃電與黑洞井', tag: '電荷 · 負釋放', desc: '高導電介質下自動四段跳電；對釋放傳入負數則塌縮出向內拉扯的引力黑洞。' },
            { title: '活化傀儡、時流與相位隱身', tag: '生滅 · 時流 · 負密實', desc: '高密核加正生滅化作自主元素傀儡，正時流加速、負時流展開緩速場，負密實進入相位隱身。' }
        ]
    },
    en: {
        tab: '6D Physics',
        intro: 'Force, Heat, Charge, Density, Vital, and Time interact continuously to reproduce the entire Magicka spell repertoire.',
        items: [
            { title: 'Beam Collapse', tag: 'Zero Density x High Force', desc: 'Low-density cores pushed past threshold collapse into piercing beams carrying heat, cold, lightning, life healing, or arcane death.' },
            { title: 'Multi-Hop Chain Arcs', tag: 'Conductivity x Charge', desc: 'Liquid and hot plasma double conductivity for up to 4-hop chain lightning; targeting enemies directly calls thunderbolts.' },
            { title: 'Gravity Black Hole', tag: 'Negative x Release', desc: 'Passing a negative value into Release collapses a gravity vortex pulling enemies and cores inward.' },
            { title: 'Golem Animation & Charm', tag: 'High Density x Positive Vital', desc: 'Animating dense cores creates autonomous elemental golems; positive Vital heals the wizard or charms enemies; opposite Vital explodes.' },
            { title: 'Time Dilation & Phase Stealth', tag: 'Time · Negative Density', desc: 'Positive Time hastens movement and sparks, negative Time slows foes and projectiles, negative Density grants stealth or ghost piercing.' },
            { title: 'Thermal Shock, Boil & Fields', tag: 'Classic Coupling', desc: 'Cold-hot collision blasts, flash steam boils, brittle cryo shatters, and stationary cores automatically bloom into persistent ground zones.' }
        ]
    },
    ja: {
        tab: '六維結合',
        intro: '六つの連続次元が結合し、レーザー、連鎖雷、黒洞、傀儡、時間操作、隠身が自然発生します。',
        items: [
            { title: '光線収縮と連鎖雷', tag: '物理結合', desc: '低密度核への連続推力で貫通レーザーが発生し、高導電で四段連鎖雷が走ります。' },
            { title: '黒洞、傀儡、時流と隠身', tag: '生滅・時流', desc: '負の解放で黒洞、高密度と正生滅で自律傀儡、時流で加速と減速場、負密度で隠身が発動します。' }
        ]
    },
    ko: {
        tab: '6차원 결합',
        intro: '여섯 가지 물리 차원이 결합해 레이저, 연쇄 번개, 블랙홀, 골렘, 시간 제어, 은신이 자연 발생합니다.',
        items: [
            { title: '레이저 붕괴와 연쇄 번개', tag: '결합 반응', desc: '저밀도 핵을 연속 가속하면 관통 레이저가 되며 액체·고온 매질에서 4단 연쇄 번개가 튑니다.' },
            { title: '블랙홀·골렘·시류·은신', tag: '생멸·시류', desc: '음수 해방으로 블랙홀, 고밀도+양수 생멸로 전투 골렘, 시류로 가속·감속장, 음수 밀도로 은신이 발동합니다.' }
        ]
    },
    es: {
        tab: 'Física 6D',
        intro: 'Seis dimensiones continuas generan rayos, cadenas eléctricas, agujeros negros, gólems, control temporal e invisibilidad.',
        items: [
            { title: 'Colapso Láser y Cadena', tag: 'Acoplamiento', desc: 'Núcleos ligeros acelerados colapsan en rayos perforantes; la alta conductividad encadena hasta 4 saltos eléctricos.' },
            { title: 'Vórtice, Gólems y Tiempo', tag: 'Vital · Tiempo', desc: 'Liberación negativa abre un agujero negro; Vital positivo anima gólems o sana; Tiempo acelera o ralentiza.' }
        ]
    }
}
const RECIPES_TEXT: Record<Lang, { tab: string; intro: string; items: ManualItem[] }> = {
    'zh-CN': {
        tab: '魔能配方',
        intro: '点击下方任意配方即可装入当前槽位并立刻试运行，覆盖激光、黑洞、傀儡、二段拨道、时间场与多核编号联控。',
        items: [
            { title: '炽焰贯通死光', tag: '激光 · 顺角回环', desc: '凝核加温后锁敌连续施加两次推力，越过临界速度坍缩为贯穿全场的灼热激光并无缝连发。', recipeId: 'thermal_beam' },
            { title: '冰碎二段拨道', tag: '左拨改向 · 双段连招', desc: '第一圈直行打出极寒冻结弹并装填左拨，第二圈自动拐入左枝发射重岩巨石触发低温脆裂，循环交替。', recipeId: 'steer_combo' },
            { title: '感电雷暴黑洞', tag: '连锁闪电 · 引力井', desc: '液态核注入电荷打出四段跳电，抛向怪群后压入负1执行释放，原地塌缩出吸怪撕裂黑洞。', recipeId: 'arc_vortex' },
            { title: '活化寒冰傀儡', tag: '召唤随从 · 高密冰核', desc: '凝聚极寒双密实重核，注入正生灭活化成自主追敌战斗并不断冻结敌人的寒冰傀儡。', recipeId: 'frost_golem' },
            { title: '极速愈合闪盾', tag: '治疗 · 极速 · 护盾闪现', desc: '回焦法师自身，一键完成生灭回血净化、正时流极速加速、密实护盾与推力空间闪现。', recipeId: 'haste_heal' },
            { title: '秘法死光', tag: '负生灭 · 穿透死光', desc: '凝核后压入负1注入秘法毁灭能量，连吃两次推力坍缩为高爆紫色穿透死光。', recipeId: 'death_beam' },
            { title: '时间扭曲场', tag: '负时流 · 缓速领域', desc: '向敌人方向抛出负时流魔力核，减速静止后自动铺开金色时间扭曲场迟缓敌人与敌弹。', recipeId: 'time_field' },
            { title: '相位潜行', tag: '负密实 · 隐身极速', desc: '对法师自身施加负密实进入相位隐身脱离敌方仇恨，同时叠加正时流高速机动。', recipeId: 'phase_stealth' },
            { title: '双核编号联控', tag: '核句柄 · 记忆回切', desc: '凝结1号核后用勘测读出精确编号存入记忆，凝结并打出2号火核，再从记忆读回编号精准切回1号核发射闪电。', recipeId: 'dual_core' }
        ]
    },
    'zh-TW': {
        tab: '魔能配方',
        intro: '點擊下方任意配方即可裝入目前槽位並立刻試運行。',
        items: [
            { title: '熾焰貫通死光', tag: '雷射 · 順角回環', desc: '凝核升溫後連吃兩次推力坍縮為貫穿雷射並無縫連發。', recipeId: 'thermal_beam' },
            { title: '冰碎二段撥道', tag: '左撥改向 · 雙段連招', desc: '第一圈直行極寒凍結並裝填左撥，第二圈自動拐向左枝發射重岩觸發碎裂。', recipeId: 'steer_combo' },
            { title: '感電雷暴黑洞', tag: '連鎖閃電 · 引力井', desc: '液態核充能多段跳電後以負釋放塌縮出引力黑洞井。', recipeId: 'arc_vortex' },
            { title: '活化寒冰傀儡', tag: '召喚隨從', desc: '高密實寒冰核注入正生滅活化為自主作戰傀儡。', recipeId: 'frost_golem' },
            { title: '極速癒合閃盾', tag: '治療 · 加速 · 閃現', desc: '對法師自身一次施放回血、極速、護盾與瞬移。', recipeId: 'haste_heal' },
            { title: '秘法死光', tag: '負生滅 · 穿透', desc: '負生滅能量核連續推力坍縮為紫色秘法死光。', recipeId: 'death_beam' },
            { title: '時間扭曲場', tag: '負時流 · 緩速', desc: '拋出負時流核展開遲緩敵人與敵彈的時間領域。', recipeId: 'time_field' },
            { title: '相位潛行', tag: '負密實 · 隱身', desc: '負密實隱身脫離仇恨並疊加正時流提速。', recipeId: 'phase_stealth' },
            { title: '雙核編號聯控', tag: '核句柄 · 記憶回切', desc: '透過勘測讀出1號核編號存入記憶，打完2號核再精準切回操控1號核。', recipeId: 'dual_core' }
        ]
    },
    en: {
        tab: 'Recipes',
        intro: 'Load any Magicka-inspired 2-step RISC spell directly into your active slot.',
        items: [
            { title: 'Thermal Beam Loop', tag: 'Laser · Parity Loop', desc: 'Heats a core and applies two Force pulses to collapse an instant piercing thermal beam on loop.', recipeId: 'thermal_beam' },
            { title: 'Freeze-Shatter Steer', tag: 'Steer Left · 2-Phase', desc: 'Lap 1 fires a cryo shot and arms Steer Left; Lap 2 reroutes into an earth boulder to shatter frozen foes.', recipeId: 'steer_combo' },
            { title: 'Arc Vortex', tag: 'Chain · Black Hole', desc: 'Launches a liquid charged core for multi-hop arcs then collapses it with negative Release into a gravity well.', recipeId: 'arc_vortex' },
            { title: 'Frost Golem', tag: 'Summon · Solid Vital', desc: 'Animates a dense frozen core with positive Vital into an autonomous frost golem.', recipeId: 'frost_golem' },
            { title: 'Haste Heal Dash', tag: 'Heal · Haste · Shield', desc: 'Heals, hastens, shields, and teleports the wizard in 10 compact edges.', recipeId: 'haste_heal' },
            { title: 'Arcane Death Beam', tag: 'Negative Vital · Laser', desc: 'Collapses a negative Vital core into a high-damage piercing arcane death laser.', recipeId: 'death_beam' },
            { title: 'Time Dilation Field', tag: 'Negative Time · Zone', desc: 'Throws a negative Time core that blooms into a slow-motion field for foes and bolts.', recipeId: 'time_field' },
            { title: 'Phase Stealth', tag: 'Negative Density', desc: 'Phases the wizard invisible with Haste to drop all enemy aggro.', recipeId: 'phase_stealth' },
            { title: 'Dual Core Handles', tag: 'Core ID · Memory', desc: 'Saves Core 1 ID via Scan and Memory, launches Core 2, then focuses back onto Core 1.', recipeId: 'dual_core' }
        ]
    },
    ja: {
        tab: '魔能レシピ',
        intro: '下のレシピを現在のスロットへ読み込んで試運転できます。',
        items: [
            { title: '熱熔貫通レーザー', tag: '光線', desc: '加熱核を連続加速して貫通レーザーへ収縮し循環連射します。', recipeId: 'thermal_beam' },
            { title: '氷砕二段撥道', tag: '左撥連撃', desc: '一周目で凍結し左撥を装填、二周目で自動的に岩塊へ切り替えて破砕します。', recipeId: 'steer_combo' },
            { title: '雷暴黒洞', tag: '連鎖・黒洞', desc: '液態帯電核で連鎖放電しつつ負の解放で黒洞を展開します。', recipeId: 'arc_vortex' },
            { title: '寒氷傀儡', tag: '召喚', desc: '高密度氷核を正生滅で自律戦闘傀儡へ活性化します。', recipeId: 'frost_golem' },
            { title: '極速治癒閃盾', tag: '支援', desc: '回復、時流加速、護盾、瞬歩をまとめて発動します。', recipeId: 'haste_heal' }
        ]
    },
    ko: {
        tab: '마능 레시피',
        intro: '아래 레시피를 현재 슬롯에 바로 불러와 시험할 수 있습니다.',
        items: [
            { title: '열융 관통 레이저', tag: '광선', desc: '가열 핵을 연속 가속해 관통 레이저로 붕괴시키고 순환 발사합니다.', recipeId: 'thermal_beam' },
            { title: '빙쇄 2단 조향', tag: '좌조향 콤보', desc: '1회차 빙결 후 좌조향을 장전해 2회차에 자동으로 바위탄을 날려 파쇄합니다.', recipeId: 'steer_combo' },
            { title: '뇌폭 블랙홀', tag: '연쇄·블랙홀', desc: '액체 감전 핵으로 연쇄 방전한 뒤 음수 해방으로 블랙홀을 엽니다.', recipeId: 'arc_vortex' },
            { title: '한빙 골렘', tag: '소환', desc: '고밀도 얼음 핵에 양수 생멸을 주입해 자율 전투 골렘을 소환합니다.', recipeId: 'frost_golem' },
            { title: '극속 치유 도약', tag: '보조', desc: '치유, 가속, 보호막, 순간이동을 한 번에 시전합니다.', recipeId: 'haste_heal' }
        ]
    },
    es: {
        tab: 'Recetas',
        intro: 'Carga cualquiera de estas recetas de 2 pasos en tu ranura activa.',
        items: [
            { title: 'Láser Térmico', tag: 'Rayo · Bucle', desc: 'Calienta un núcleo y aplica doble Fuerza para colapsar un láser perforante continuo.', recipeId: 'thermal_beam' },
            { title: 'Combo Desvío Hielo', tag: 'Desvío · 2 Fases', desc: 'La vuelta 1 congela y arma Desvío Izq; la vuelta 2 lanza una roca para fracturar.', recipeId: 'steer_combo' },
            { title: 'Vórtice Eléctrico', tag: 'Cadena · Vórtice', desc: 'Combina descarga líquida con Liberación negativa para abrir un agujero negro.', recipeId: 'arc_vortex' },
            { title: 'Gólem de Escarcha', tag: 'Invocación', desc: 'Anima un núcleo denso congelado con Vital positivo en un gólem autónomo.', recipeId: 'frost_golem' },
            { title: 'Prisa, Cura y Escudo', tag: 'Soporte', desc: 'Sana, acelera, protege y teletransporta al mago en 10 pasos.', recipeId: 'haste_heal' }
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
                    tag: `${info.short} · ${seq}`,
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
