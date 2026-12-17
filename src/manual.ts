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
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    for (const p of pts) {
        if (p.x < minX) minX = p.x
        if (p.x > maxX) maxX = p.x
        if (p.y < minY) minY = p.y
        if (p.y > maxY) maxY = p.y
    }
    const span = Math.max(1.2, maxX - minX, maxY - minY)
    const pad = 8
    const scale = (size - pad * 2) / span
    const cx = (minX + maxX) / 2
    const cy = (minY + maxY) / 2
    const mapped = pts.map((p) => ({
        x: size / 2 + (p.x - cx) * scale,
        y: size / 2 + (p.y - cy) * scale
    }))
    const mainColor = def.category === 'physics' ? '#8ce0ff' : (def.category === 'logic' ? '#d5b8ff' : (def.category === 'entity' ? '#fff1cb' : '#edd49c'))
    const segs: string[] = []
    for (let i = 1; i < mapped.length; i++) {
        const isLeadOrTail = i === 1 || i === mapped.length - 1
        const col = isLeadOrTail ? 'rgba(214, 186, 128, 0.55)' : mainColor
        const w = isLeadOrTail ? 1.6 : 2.6
        const dash = isLeadOrTail ? ' stroke-dasharray="3 2"' : ''
        segs.push(`<line x1="${mapped[i - 1].x.toFixed(1)}" y1="${mapped[i - 1].y.toFixed(1)}" x2="${mapped[i].x.toFixed(1)}" y2="${mapped[i].y.toFixed(1)}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"${dash}/>`)
    }
    const pPrev = mapped[mapped.length - 2]
    const pEnd = mapped[mapped.length - 1]
    const ang = Math.atan2(pEnd.y - pPrev.y, pEnd.x - pPrev.x)
    const ah = 4.8
    const a1x = pEnd.x - Math.cos(ang - 0.55) * ah
    const a1y = pEnd.y - Math.sin(ang - 0.55) * ah
    const a2x = pEnd.x - Math.cos(ang + 0.55) * ah
    const a2y = pEnd.y - Math.sin(ang + 0.55) * ah
    const arrow = `<polyline points="${a1x.toFixed(1)},${a1y.toFixed(1)} ${pEnd.x.toFixed(1)},${pEnd.y.toFixed(1)} ${a2x.toFixed(1)},${a2y.toFixed(1)}" fill="none" stroke="${mainColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`
    const startDot = `<circle cx="${mapped[0].x.toFixed(1)}" cy="${mapped[0].y.toFixed(1)}" r="2.4" fill="#ffffff"/>`
    return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" class="glyph-svg">${segs.join('')}${arrow}${startDot}</svg>`
}
const BASICS_TEXT: Record<Lang, { tab: string; intro: string; items: ManualItem[] }> = {
    'zh-CN': {
        tab: '转角法则',
        intro: '星咒由火种的动态行进轨迹直接驱动，不再识别封闭图形，同一段线从不同方向穿行会施放不同魔法。',
        items: [
            { title: '最小偏角选路', tag: '寻路', desc: '火种抵达节点后绝不回头，永远优先直行 0 度，其次选 60 度弯，最后选 120 度急折。导线交叉口直行穿行互不串线，侧枝以 60 度斜插主线可天然构成单向汇入环路。' },
            { title: '直行断词与纯弯道', tag: '词法', desc: '火种每拐一次弯就记入转角缓存，一旦踏上直行边、遇见对称分叉或走到尽头，立刻把连续转角翻译成对应指令执行。仅拐单个 60 度弯就直行视作普通导线，不会误触任何法术。' },
            { title: '对称分叉即条件门', tag: '分支', desc: '路口没有直行边且左右偏角完全相等时，构成天然的条件分叉口。火种自动弹出栈顶数值，大于 0 拐向左实线分支，小于等于 0 拐向右虚线分支，且分叉本身不计入转角序列。' },
            { title: '焦点寄存器与魔力', tag: '物理', desc: '火种随身携带焦点指针，默认指向法师自身。凝核会创建魔力核并切焦过去，所有推力、热能、电荷、密实与感知均作用于当前焦点，高耗算子会按魔力自动节拍蓄能。' }
        ]
    },
    'zh-TW': {
        tab: '轉角法則',
        intro: '星咒由火種的動態行進軌跡直接驅動，不再辨識封閉圖形，同一段線從不同方向穿行會施放不同魔法。',
        items: [
            { title: '最小偏角選路', tag: '尋路', desc: '火種抵達節點後絕不回頭，永遠優先直行 0 度，其次選 60 度彎，最後選 120 度急折。導線交叉口直行穿行互不串線，側枝以 60 度斜插主線可天然構成單向匯入環路。' },
            { title: '直行斷詞與純彎道', tag: '詞法', desc: '火種每拐一次彎就記入轉角快取，一旦踏上直行邊、遇見對稱分叉或走到盡頭，立刻把連續轉角翻譯成對應指令執行。僅拐單個 60 度彎就直行視作普通導線。' },
            { title: '對稱分叉即條件門', tag: '分支', desc: '路口沒有直行邊且左右偏角完全相等時，構成天然的條件分叉口。火種自動彈出堆疊頂部數值，大於 0 拐向左實線分支，小於等於 0 拐向右虛線分支。' },
            { title: '焦點暫存器與魔力', tag: '物理', desc: '火種隨身攜帶焦點指標，預設指向法師自身。所有物理算子與感知均作用於目前焦點。' }
        ]
    },
    en: {
        tab: 'Turn Rules',
        intro: 'StarHex executes the spark trajectory directly with no closed shapes; traversing the same path in reverse casts a mirror spell.',
        items: [
            { title: 'Minimal Turn Routing', tag: 'Flow', desc: 'Sparks never backtrack, always preferring 0 degree straight, then 60 degree bends, then 120 degree sharp turns. Straight crossings never collide, and 60 degree merges form natural one-way loops.' },
            { title: 'Straight Commits Motifs', tag: 'Lexicon', desc: 'Consecutive turns buffer until a straight edge, symmetric fork, or dead end commits them into a command. A single 60 degree bend followed by straight acts purely as routing wire.' },
            { title: 'Symmetric Fork Branching', tag: 'Branch', desc: 'A junction with no straight exit and equal left-right turn angles pops the stack: positive takes the left solid branch, otherwise the right dashed branch.' },
            { title: 'Focus and Mana Pacing', tag: 'Physics', desc: 'The spark tracks a focus target defaulting to the wizard. All physics operators and sensors act on the current focus with automatic mana pacing.' }
        ]
    },
    ja: {
        tab: '転角法則',
        intro: '星呪は閉じた図形ではなく火種の動的な進行軌跡そのものを魔法へ翻訳します。',
        items: [
            { title: '最小偏角優先', tag: '進路', desc: '直進が常に最優先で交差しても混線しません。60 度合流で一方通行ループが自然に作れます。' },
            { title: '直進区切りと対称分岐', tag: '構文', desc: '連続した転角は直進で確定実行されます。直進がなく左右対称に分かれる分岐はスタック値で左右を選びます。' }
        ]
    },
    ko: {
        tab: '회전각 법칙',
        intro: '별주는 닫힌 도형 대신 불씨의 동적 이동 궤적 자체를 마법으로 해석합니다.',
        items: [
            { title: '최소 편각 우선', tag: '경로', desc: '직진이 항상 최우선이라 교차로가 섞이지 않으며 60도 합류로 자연스러운 단방향 순환이 됩니다.' },
            { title: '직진 확정과 대칭 분기', tag: '문법', desc: '연속 회전은 직선 변을 만나면 명령으로 확정됩니다. 좌우 대칭 갈림길은 스택 값에 따라 좌우를 선택합니다.' }
        ]
    },
    es: {
        tab: 'Reglas de Giro',
        intro: 'StarHex interpreta directamente la trayectoria dinámica de la chispa sin figuras cerradas.',
        items: [
            { title: 'Ángulo Mínimo', tag: 'Ruta', desc: 'La chispa prioriza siempre seguir recto, luego giros de 60 grados y finalmente 120 grados.' },
            { title: 'Bifurcación Simétrica', tag: 'Rama', desc: 'Un cruce sin salida recta y con ángulos iguales a izquierda y derecha consulta la pila para elegir rama.' }
        ]
    }
}
const COUPLING_TEXT: Record<Lang, { tab: string; intro: string; items: ManualItem[] }> = {
    'zh-CN': {
        tab: '物理耦合',
        intro: '动量、热能、电荷、密实四个连续维度互相耦合，过阈值即可自然涌现特殊魔法反应。',
        items: [
            { title: '温差爆发', tag: '热能 × 动量', desc: '高温目标与极寒目标接触时发生剧烈热中和，温差能量瞬间转化为冲击波与击退推力。' },
            { title: '相变汽爆', tag: '液态 × 高热', desc: '处于中密实液态的魔力核瞬间受热越过沸点时，会骤然汽化膨胀并炸出高温蒸汽气浪。' },
            { title: '自由度导通', tag: '流动或高温 × 电荷', desc: '导电能力取决于介质流动性与高温电离度。液态水核、炽热火焰与熔岩都会大幅拓宽闪电击穿距离，而冻结成固态冰后则会变成绝缘体。' },
            { title: '低温脆裂', tag: '极寒 × 高动量', desc: '被极寒冻结的敌人进入脆性状态，承受高密实重物撞击或强推力撞墙时会触发碎裂斩杀并放大伤害。' },
            { title: '动量平流', tag: '推力 × 轻质场', desc: '低密实度的高温火核或带电雷核会被周围的强推力与冲击波顺势卷动，形成移动火风暴与游走雷云。' }
        ]
    },
    'zh-TW': {
        tab: '物理耦合',
        intro: '動量、熱能、電荷、密實四個連續維度互相耦合，過閾值即可自然湧現特殊魔法反應。',
        items: [
            { title: '溫差爆發', tag: '熱能 × 動量', desc: '高溫目標與極寒目標接觸時發生劇烈熱中和，溫差能量瞬間轉化為衝擊波與擊退推力。' },
            { title: '相變汽爆', tag: '液態 × 高熱', desc: '處於中密實液態的魔力核瞬間受熱越過沸點時，會驟然汽化膨脹並炸出高溫蒸汽氣浪。' },
            { title: '自由度導通', tag: '流動或高溫 × 電荷', desc: '導電能力取決於介質流動性與高溫電離度。液態水核與熾熱火焰都會大幅拓寬閃點擊穿距離，凍結成固態冰後則變為絕緣體。' },
            { title: '低溫脆裂', tag: '極寒 × 高動量', desc: '被極寒凍結的敵人進入脆性狀態，承受高密實重物撞擊或強推力撞牆時會觸發碎裂斬殺。' },
            { title: '動量平流', tag: '推力 × 輕質場', desc: '低密實度的高溫火核或帶電雷核會被周圍強推力與衝擊波順勢捲動。' }
        ]
    },
    en: {
        tab: 'Coupling',
        intro: 'Momentum, heat, charge, and density interact nonlinearly to produce emergent magical reactions.',
        items: [
            { title: 'Thermal Shock', tag: 'Heat x Force', desc: 'When extreme heat collides with deep cold, thermal neutralization converts into a violent shockwave.' },
            { title: 'Flash Steam', tag: 'Liquid x Heat', desc: 'Flash-heating a mid-density liquid core past boiling causes rapid expansion into a scalding steam blast.' },
            { title: 'Free Conductivity', tag: 'Fluid or Plasma x Charge', desc: 'Conductivity rises in liquid density and ionized hot flames, stretching lightning arcs far farther, while frozen solids insulate.' },
            { title: 'Cryo Shatter', tag: 'Cold x Momentum', desc: 'Frozen targets turn brittle and shatter for massive bonus damage when struck by high-density cores or strong force.' },
            { title: 'Momentum Advection', tag: 'Force x Light Field', desc: 'Low-density hot or charged cores get swept along by blast waves and push fields.' }
        ]
    },
    ja: {
        tab: '物理結合',
        intro: '運動量、熱、電荷、密度の結合から特殊反応が生まれます。',
        items: [
            { title: '温度差爆発', tag: '熱 x 運動量', desc: '高温と極寒がぶつかると衝撃波へ変換されます。' },
            { title: '自由度導通', tag: '液体・高温 x 電荷', desc: '液体や高温プラズマは放電距離を大きく伸ばし、凍結すると絶縁します。' },
            { title: '低温破砕', tag: '極寒 x 衝撃', desc: '凍結した敵に高密度の衝突を与えると破砕して大ダメージを与えます。' }
        ]
    },
    ko: {
        tab: '물리 결합',
        intro: '운동량, 열, 전하, 밀도의 상호작용으로 특수 반응이 발생합니다.',
        items: [
            { title: '온도차 폭발', tag: '열 x 힘', desc: '고온과 극한이 만나면 충격파로 전환됩니다.' },
            { title: '자유도 도통', tag: '액체·고온 x 전하', desc: '액체 밀도와 고온 플라즈마는 번개 사거리를 넓히며 얼면 절연됩니다.' },
            { title: '저온 파쇄', tag: '극한 x 충격', desc: '얼어붙은 적에게 고밀도 충격을 주면 파쇄되어 큰 피해를 입힙니다.' }
        ]
    },
    es: {
        tab: 'Acoplamiento',
        intro: 'Momento, calor, carga y densidad se acoplan para generar reacciones emergentes.',
        items: [
            { title: 'Choque Térmico', tag: 'Calor x Fuerza', desc: 'El encuentro entre calor extremo y frío profundo estalla en una onda expansiva.' },
            { title: 'Conductividad Libre', tag: 'Líquido o Llama x Carga', desc: 'Los núcleos líquidos y las llamas ionizadas amplían el alcance del rayo; el hielo sólido aísla.' },
            { title: 'Fractura Criogénica', tag: 'Frío x Impacto', desc: 'Los enemigos congelados se fracturan con gran daño extra al recibir golpes densos.' }
        ]
    }
}
const RECIPES_TEXT: Record<Lang, { tab: string; intro: string; items: ManualItem[] }> = {
    'zh-CN': {
        tab: '实战配方',
        intro: '点击下方任意配方的载入按钮，即可装入当前槽位试运行与改造。',
        items: [
            { title: '寻敌爆裂火球', tag: '顺角循环 · 温差爆发', desc: '凝核升温后自动锁敌发射，飞行三格直边后释放引爆，尾部以 60 度顺角汇入主线连发。', recipeId: 'seeker' },
            { title: '触碰引爆弹', tag: '对称分叉 · 巡检触发', desc: '发射火核后用双对称 Y 字分叉轮询接触度与存续度，撞怪瞬间走左枝引爆，空放超时自动结束。', recipeId: 'contact_blast' },
            { title: '液态感电雷核', tag: '液态 · 自由度导通', desc: '先用密实进入液态，再接锯齿电荷大幅拓宽击穿距离，自动锁敌发射并顺角回环。', recipeId: 'liquid_arc' },
            { title: '极寒脆裂重锤', tag: '负数 · 低温脆裂', desc: '左120压入 1 接相减得到负值给核制冷，连叠两次密实化为重锤，一击冻碎敌人。', recipeId: 'cryo_ram' },
            { title: '固形护盾闪现', tag: '自身焦点 · 攻防一体', desc: '归位锁定法师自己，先施加密实凝聚一层护盾，再用推力瞬间冲刺脱离怪群。', recipeId: 'solid_dash' },
            { title: '念力抛摔', tag: '敌方焦点 · 隔空施力', desc: '选焦直接锁向最近敌人，直接给敌人施加推力将其猛推撞柱，最后归位。', recipeId: 'telekinesis' }
        ]
    },
    'zh-TW': {
        tab: '實戰配方',
        intro: '點擊下方任意配方的載入按鈕，即可裝入目前槽位試運行與改造。',
        items: [
            { title: '尋敵爆裂火球', tag: '順角循環 · 溫差爆發', desc: '凝核升溫後自動鎖敵發射，飛行三格直邊後釋放引爆，尾部以 60 度順角匯入主線連發。', recipeId: 'seeker' },
            { title: '觸碰引爆彈', tag: '對稱分叉 · 巡檢觸發', desc: '發射火核後用雙對稱 Y 字分叉輪詢接觸度與存續度，撞怪瞬間走左枝引爆。', recipeId: 'contact_blast' },
            { title: '液態感電雷核', tag: '液態 · 自由度導通', desc: '先用密實進入液態，再接鋸齒電荷大幅拓寬擊穿距離，自動鎖敵發射並順角回環。', recipeId: 'liquid_arc' },
            { title: '極寒脆裂重錘', tag: '負數 · 低溫脆裂', desc: '左120壓入 1 接相減得到負值給核製冷，連疊兩次密實化為重錘。', recipeId: 'cryo_ram' },
            { title: '固形護盾閃現', tag: '自身焦點 · 攻防一體', desc: '歸位鎖定法師自己，先施加密實凝聚護盾，再用推力瞬間衝刺脫離怪群。', recipeId: 'solid_dash' },
            { title: '念力拋摔', tag: '敵方焦點 · 隔空施力', desc: '選焦直接鎖向最近敵人，直接施加推力將其猛推撞柱，最後歸位。', recipeId: 'telekinesis' }
        ]
    },
    en: {
        tab: 'Recipes',
        intro: 'Click load on any recipe below to inspect and run it directly in your current slot.',
        items: [
            { title: 'Seeker Fire Core', tag: 'Merge Loop · Thermal', desc: 'Conjures a hot core, aims at the nearest enemy, launches it, detonates after 3 straight steps, and merges back at 60 degrees.', recipeId: 'seeker' },
            { title: 'Contact Detonator', tag: 'Y-Fork · Polling', desc: 'Launches a fire core and uses two symmetric Y-forks over Contact and Vitality to detonate strictly on impact.', recipeId: 'contact_blast' },
            { title: 'Liquid Arc Core', tag: 'Liquid · Conductivity', desc: 'Applies liquid Density plus zigzag Charge to stretch lightning range and loops seamlessly.', recipeId: 'liquid_arc' },
            { title: 'Cryo Shatter Ram', tag: 'Negative · Shatter', desc: 'Uses Push 1 and Subtract for negative Heat, stacks Density twice into a heavy ice boulder, and launches.', recipeId: 'cryo_ram' },
            { title: 'Solid Dash Guard', tag: 'Self Focus · Defense', desc: 'Focuses the wizard, applies Density for a shield, then applies Force to dash away.', recipeId: 'solid_dash' },
            { title: 'Telekinetic Throw', tag: 'Enemy Focus · Force', desc: 'Switches focus onto the nearest enemy and shoves them directly with Force before returning.', recipeId: 'telekinesis' }
        ]
    },
    ja: {
        tab: '実戦レシピ',
        intro: '下のレシピを現在のスロットへ読み込んで試運転できます。',
        items: [
            { title: '追尾爆裂火球', tag: '順角循環', desc: '核を生成して加熱し、敵方向へ飛ばしてから解放で起爆し 60 度合流で循環します。', recipeId: 'seeker' },
            { title: '接触起爆弾', tag: '対称分岐', desc: '接触度と存続度を対称分岐で監視し、命中した瞬間に解放で爆破します。', recipeId: 'contact_blast' },
            { title: '液態感電核', tag: '導通', desc: '密度で液体化してジグザグ電荷を注ぎ、広範囲へ連続放電します。', recipeId: 'liquid_arc' },
            { title: '極寒破砕鎚', tag: '破砕', desc: '負の熱で冷却し高密度の氷塊として撃ち出します。', recipeId: 'cryo_ram' },
            { title: '護盾瞬歩', tag: '自己焦点', desc: '術者自身に密度で盾を張り、推力で一気に離脱します。', recipeId: 'solid_dash' },
            { title: '念力投擲', tag: '敵焦点', desc: '最も近い敵に焦点を合わせて直接推力で吹き飛ばします。', recipeId: 'telekinesis' }
        ]
    },
    ko: {
        tab: '실전 레시피',
        intro: '아래 레시피를 현재 슬롯에 바로 불러와 시험할 수 있습니다.',
        items: [
            { title: '추적 폭발 화구', tag: '순각 순환', desc: '핵을 가열해 적 방향으로 발사한 뒤 해방으로 폭파하고 60도 합류로 반복합니다.', recipeId: 'seeker' },
            { title: '접촉 기폭탄', tag: '대칭 분기', desc: '접촉도와 존속도를 대칭 갈림길로 감시하여 적중 순간 폭파합니다.', recipeId: 'contact_blast' },
            { title: '액체 감전 핵', tag: '도통', desc: '밀도로 액체화한 뒤 지그재그 전하를 주입해 장거리 방전합니다.', recipeId: 'liquid_arc' },
            { title: '극한 파쇄 망치', tag: '파쇄', desc: '음수 열과 고밀도를 결합해 얼리고 산산조각 냅니다.', recipeId: 'cryo_ram' },
            { title: '보호막 도약', tag: '자신 초점', desc: '마법사 자신에게 보호막을 두르고 추력으로 순식간에 이탈합니다.', recipeId: 'solid_dash' },
            { title: '염력 투척', tag: '적 초점', desc: '가장 가까운 적에게 초점을 옮겨 직접 밀어 날립니다.', recipeId: 'telekinesis' }
        ]
    },
    es: {
        tab: 'Recetas',
        intro: 'Carga cualquiera de estas recetas directamente en tu ranura activa.',
        items: [
            { title: 'Núcleo Ígneo', tag: 'Bucle 60°', desc: 'Crea y calienta un núcleo, apunta al enemigo más cercano y detona tras volar.', recipeId: 'seeker' },
            { title: 'Detonador al Contacto', tag: 'Bifurcación', desc: 'Vigila Contacto y Vitalidad en bifurcaciones simétricas para detonar al impactar.', recipeId: 'contact_blast' },
            { title: 'Núcleo Eléctrico Líquido', tag: 'Conductividad', desc: 'Usa Densidad líquida más Carga en zigzag para ampliar el alcance de los rayos.', recipeId: 'liquid_arc' },
            { title: 'Ariete Criogénico', tag: 'Fractura', desc: 'Combina calor negativo con doble densidad para congelar y fracturar enemigos.', recipeId: 'cryo_ram' },
            { title: 'Escudo y Salto', tag: 'Foco Propio', desc: 'Aplica Densidad como escudo sobre el mago y Fuerza para esquivar.', recipeId: 'solid_dash' },
            { title: 'Empuje Telequinético', tag: 'Foco Enemigo', desc: 'Enfoca al enemigo más cercano y lo lanza con Fuerza pura.', recipeId: 'telekinesis' }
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
