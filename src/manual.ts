import type { GlyphCategory, GlyphId } from './types'
import { GLYPH_LIST, GLYPH_MAP, hexToCartesian } from './glyphs'
import { getLang, t, tCategory, tGlyph, type Lang } from './i18n'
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
    const pts: Array<{ x: number; y: number }> = []
    for (const [a, b] of def.previewEdges) {
        pts.push(hexToCartesian(a[0], a[1]))
        pts.push(hexToCartesian(b[0], b[1]))
    }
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
    const span = Math.max(1, maxX - minX, maxY - minY)
    const pad = 8
    const scale = (size - pad * 2) / span
    const cx = (minX + maxX) / 2
    const cy = (minY + maxY) / 2
    const mapPt = (q: number, r: number): { x: number; y: number } => {
        const c = hexToCartesian(q, r)
        return {
            x: size / 2 + (c.x - cx) * scale,
            y: size / 2 + (c.y - cy) * scale
        }
    }
    const strokeColor = def.category === 'physics' ? '#8ce0ff' : (def.isGate || def.isDiode ? '#d5b8ff' : (def.category === 'entity' ? '#fff1cb' : '#edd49c'))
    const lines = def.previewEdges
        .map(([a, b]) => {
            const pa = mapPt(a[0], a[1])
            const pb = mapPt(b[0], b[1])
            return `<line x1="${pa.x.toFixed(1)}" y1="${pa.y.toFixed(1)}" x2="${pb.x.toFixed(1)}" y2="${pb.y.toFixed(1)}" stroke="${strokeColor}" stroke-width="${def.isHollowForm ? 2.4 : 2.0}" stroke-linecap="round"/>`
        })
        .join('')
    const root = mapPt(0, 0)
    return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" class="glyph-svg">${lines}<circle cx="${root.x.toFixed(1)}" cy="${root.y.toFixed(1)}" r="2.8" fill="#ffffff"/></svg>`
}
const BASICS_TEXT: Record<Lang, { tab: string; intro: string; items: ManualItem[] }> = {
    'zh-CN': {
        tab: '核心法则',
        intro: '星咒由单火种图灵机与统一物理场驱动，不再有写死的法术形态与元素配方表。',
        items: [
            { title: '单火种与惯性直行', tag: '架构', desc: '每个法术槽永远只运行一颗火种，绝不分裂卡死。导线交叉口火种只沿最直方向穿过，唯一分支来自条件门，循环方向靠单向符文锁定。' },
            { title: '焦点寄存器', tag: '核心', desc: '火种随身携带一个焦点指针，默认指向法师自己。凝核会创建魔力核并切过去，选焦可切向敌人或造物，归位可切回法师。所有物理算子与感知都作用于当前焦点。' },
            { title: '魔力池与节拍', tag: '平衡', desc: '实体与物理算子按图形大小消耗法术槽魔力，魔力会自动恢复。魔力不足时火种会在入口短暂蓄能，既保护性能又让回路编排更有策略深度。' },
            { title: '用逻辑取代触发器', tag: '图灵', desc: '不再需要命中触发或随行触发。发射魔力核后，让火种绕小环持续读取接触度或存续度并接条件门，即可自由拼出命中引爆、沿途放电、近炸空爆与受击反击。' }
        ]
    },
    'zh-TW': {
        tab: '核心法則',
        intro: '星咒由單火種圖靈機與統一物理場驅動，不再有寫死的法術形態與元素配方表。',
        items: [
            { title: '單火種與慣性直行', tag: '架構', desc: '每個法術槽永遠只運行一顆火種，絕不分裂卡死。導線交叉口火種只沿最直方向穿過，唯一分支來自條件門，循環方向靠單向符文鎖定。' },
            { title: '焦點暫存器', tag: '核心', desc: '火種隨身攜帶一個焦點指標，預設指向法師自己。凝核會建立魔力核並切過去，選焦可切向敵人或造物，歸位可切回法師。所有物理算子與感知都作用於目前焦點。' },
            { title: '魔力池與節拍', tag: '平衡', desc: '實體與物理算子按圖形大小消耗法術槽魔力，魔力會自動恢復。魔力不足時火種會在入口短暫蓄能，兼顧流暢度與設計深度。' },
            { title: '用邏輯取代觸發器', tag: '圖靈', desc: '不再需要命中觸發或隨行觸發。發射魔力核後，讓火種繞小環持續讀取接觸度或存續度並接條件門，即可自由拼出命中引爆與受擊反擊。' }
        ]
    },
    en: {
        tab: 'Core Rules',
        intro: 'StarHex runs on a single-spark Turing machine and a unified physics field with zero hard-coded spell forms.',
        items: [
            { title: 'Single Spark Inertia', tag: 'Flow', desc: 'Each slot runs exactly one spark that never splits. Sparks go straight through wire junctions, branch only at Gates, and lock loop direction with One-Way glyphs.' },
            { title: 'Focus Register', tag: 'Core', desc: 'The spark tracks a focus target, defaulting to the wizard. Core creates and focuses an orb, Focus switches to enemies or cores, and Return resets to the wizard.' },
            { title: 'Mana Pacing', tag: 'Balance', desc: 'Entity and physics operators consume slot mana that regenerates automatically. If mana is low, the spark charges briefly at the glyph entrance.' },
            { title: 'Logic Over Triggers', tag: 'Turing', desc: 'Poll Contact or Vitality in a loop with Gate to craft impact blasts, flight barrages, proximity mines, or automatic counter-dashes.' }
        ]
    },
    ja: {
        tab: '基本法則',
        intro: '星呪は単一火種のチューリング機械と統一物理場で動きます。',
        items: [
            { title: '単一火種と直進', tag: '構造', desc: '各スロットの火種は常に一つで分裂しません。交差点では直進し、分岐は条件門、向きは一方通行で制御します。' },
            { title: '焦点レジスタ', tag: '核心', desc: '物理演算と感知はすべて現在の焦点に作用します。核で魔力核へ移し、帰で術者へ戻せます。' }
        ]
    },
    ko: {
        tab: '핵심 법칙',
        intro: '별주는 단일 불씨 튜링 머신과 통합 물리 엔진으로 작동합니다.',
        items: [
            { title: '단일 불씨 직진', tag: '구조', desc: '슬롯마다 불씨는 하나뿐이며 분열하지 않습니다. 교차로에서는 직진하고 조건문과 일방통행으로 흐름을 제어합니다.' },
            { title: '초점 레지스터', tag: '핵심', desc: '모든 물리 연산과 감지는 현재 초점에 작용합니다. 핵으로 생성물에 맞추고 귀환으로 마법사에게 돌립니다.' }
        ]
    },
    es: {
        tab: 'Reglas Base',
        intro: 'StarHex funciona con una sola chispa Turing completa y un campo físico unificado.',
        items: [
            { title: 'Chispa Única', tag: 'Flujo', desc: 'Cada ranura usa una sola chispa sin dividirse. Cruza recto las uniones y solo ramifica en Puertas.' },
            { title: 'Registro de Foco', tag: 'Base', desc: 'Los operadores físicos y sensores actúan sobre el foco actual, que puedes mover entre el mago, núcleos y enemigos.' }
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
            { title: '寻敌爆裂火球', tag: '循环 · 温差爆发', desc: '凝核加热后读取最近敌人角度发射，延迟数格后释放引爆，借单向符文自动循环。', recipeId: 'seeker' },
            { title: '触碰引爆弹', tag: '条件门 · 逻辑触发', desc: '发射火核后用双条件门轮询接触度与存续度，撞怪瞬间引爆，空放超时则自动结束。', recipeId: 'contact_blast' },
            { title: '液态感电雷核', tag: '液态 · 自由度导通', desc: '先注一次密实进入液态，再注电荷大幅拓宽击穿半径，自动锁敌发射持续放电。', recipeId: 'liquid_arc' },
            { title: '极寒脆裂重锤', tag: '负数 · 低温脆裂', desc: '用压入 1 接相减得到负值给核降温，叠加两次密实化为重型冰岩锤，一击冻碎敌人。', recipeId: 'cryo_ram' },
            { title: '固形护盾闪现', tag: '自身焦点 · 攻防一体', desc: '归位锁定法师自己，先施加密实凝聚一层护盾，再用推力瞬间冲刺脱离怪群。', recipeId: 'solid_dash' },
            { title: '念力抛摔', tag: '敌方焦点 · 隔空施力', desc: '选焦直接锁向最近敌人，直接给敌人施加推力将其猛推撞柱，最后归位。', recipeId: 'telekinesis' }
        ]
    },
    'zh-TW': {
        tab: '實戰配方',
        intro: '點擊下方任意配方的載入按鈕，即可裝入目前槽位試運行與改造。',
        items: [
            { title: '尋敵爆裂火球', tag: '循環 · 溫差爆發', desc: '凝核加熱後讀取最近敵人角度發射，延遲數格後釋放引爆，借單向符文自動循環。', recipeId: 'seeker' },
            { title: '觸碰引爆彈', tag: '條件門 · 邏輯觸發', desc: '發射火核後用雙條件門輪詢接觸度與存續度，撞怪瞬間引爆，空放超時則自動結束。', recipeId: 'contact_blast' },
            { title: '液態感電雷核', tag: '液態 · 自由度導通', desc: '先注一次密實進入液態，再注電荷大幅拓寬擊穿半徑，自動鎖敵發射持續放電。', recipeId: 'liquid_arc' },
            { title: '極寒脆裂重錘', tag: '負數 · 低溫脆裂', desc: '用壓入 1 接相減得到負值給核降溫，疊加兩次密實化為重型冰岩錘。', recipeId: 'cryo_ram' },
            { title: '固形護盾閃現', tag: '自身焦點 · 攻防一體', desc: '歸位鎖定法師自己，先施加密實凝聚護盾，再用推力瞬間衝刺脫離怪群。', recipeId: 'solid_dash' },
            { title: '念力拋摔', tag: '敵方焦點 · 隔空施力', desc: '選焦直接鎖向最近敵人，直接施加推力將其猛推撞柱，最後歸位。', recipeId: 'telekinesis' }
        ]
    },
    en: {
        tab: 'Recipes',
        intro: 'Click load on any recipe below to inspect and run it directly in your current slot.',
        items: [
            { title: 'Seeker Fire Core', tag: 'Loop · Thermal', desc: 'Conjures a hot core, aims at the nearest enemy, launches it, detonates after flight, and loops via One-Way.', recipeId: 'seeker' },
            { title: 'Contact Detonator', tag: 'Gate · Polling', desc: 'Launches a fire core and polls Contact and Vitality with two Gates to detonate strictly on enemy impact.', recipeId: 'contact_blast' },
            { title: 'Liquid Arc Core', tag: 'Liquid · Conductivity', desc: 'Adds one Density for liquid conductivity, charges it heavily, and fires a long-range zapping orb.', recipeId: 'liquid_arc' },
            { title: 'Cryo Shatter Ram', tag: 'Negative · Shatter', desc: 'Uses Push 1 and Subtract for negative Heat, stacks Density twice into a heavy ice boulder, and launches.', recipeId: 'cryo_ram' },
            { title: 'Solid Dash Guard', tag: 'Self Focus · Defense', desc: 'Focuses the wizard, applies Density for a shield, then applies Force to dash away.', recipeId: 'solid_dash' },
            { title: 'Telekinetic Throw', tag: 'Enemy Focus · Force', desc: 'Switches focus onto the nearest enemy and shoves them directly with Force before returning.', recipeId: 'telekinesis' }
        ]
    },
    ja: {
        tab: '実戦レシピ',
        intro: '下のレシピを現在のスロットへ読み込んで試運転できます。',
        items: [
            { title: '追尾爆裂火球', tag: '循環', desc: '核を生成して加熱し、敵方向へ飛ばしてから解放で起爆します。', recipeId: 'seeker' },
            { title: '接触起爆弾', tag: '条件門', desc: '接触度と存続度を監視し、命中した瞬間に解放で爆破します。', recipeId: 'contact_blast' },
            { title: '液態感電核', tag: '導通', desc: '密度で液体化して電荷を注ぎ、広範囲へ連続放電します。', recipeId: 'liquid_arc' },
            { title: '極寒破砕鎚', tag: '破砕', desc: '負の熱で冷却し高密度の氷塊として撃ち出します。', recipeId: 'cryo_ram' },
            { title: '護盾瞬歩', tag: '自己焦点', desc: '術者自身に密度で盾を張り、推力で一気に離脱します。', recipeId: 'solid_dash' },
            { title: '念力投擲', tag: '敵焦点', desc: '最も近い敵に焦点を合わせて直接推力で吹き飛ばします。', recipeId: 'telekinesis' }
        ]
    },
    ko: {
        tab: '실전 레시피',
        intro: '아래 레시피를 현재 슬롯에 바로 불러와 시험할 수 있습니다.',
        items: [
            { title: '추적 폭발 화구', tag: '순환', desc: '핵을 가열해 적 방향으로 발사한 뒤 해방으로 폭파합니다.', recipeId: 'seeker' },
            { title: '접촉 기폭탄', tag: '조건문', desc: '접촉도와 존속도를 순환 감시하여 적중 순간 폭파합니다.', recipeId: 'contact_blast' },
            { title: '액체 감전 핵', tag: '도통', desc: '밀도를 한 번 올려 액체화한 뒤 전하를 주입해 장거리 방전합니다.', recipeId: 'liquid_arc' },
            { title: '극한 파쇄 망치', tag: '파쇄', desc: '음수 열과 고밀도를 결합해 얼리고 산산조각 냅니다.', recipeId: 'cryo_ram' },
            { title: '보호막 도약', tag: '자신 초점', desc: '마법사 자신에게 보호막을 두르고 추력으로 순식간에 이탈합니다.', recipeId: 'solid_dash' },
            { title: '염력 투척', tag: '적 초점', desc: '가장 가까운 적에게 초점을 옮겨 직접 밀어 날립니다.', recipeId: 'telekinesis' }
        ]
    },
    es: {
        tab: 'Recetas',
        intro: 'Carga cualquiera de estas recetas directamente en tu ranura activa.',
        items: [
            { title: 'Núcleo Ígneo', tag: 'Bucle', desc: 'Crea y calienta un núcleo, apunta al enemigo más cercano y detona tras volar.', recipeId: 'seeker' },
            { title: 'Detonador al Contacto', tag: 'Puerta', desc: 'Vigila Contacto y Vitalidad en bucle para liberar la explosión al impactar.', recipeId: 'contact_blast' },
            { title: 'Núcleo Eléctrico Líquido', tag: 'Conductividad', desc: 'Usa Densidad líquida más Carga para ampliar el alcance de los rayos.', recipeId: 'liquid_arc' },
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
                return {
                    title: info.name,
                    tag: `${info.short} · ${t('edgesLabel')} ${def.previewEdges.length}`,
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
