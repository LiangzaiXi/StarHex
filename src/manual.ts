import type { GlyphCategory, GlyphId } from './types'
import { GLYPH_LIST, GLYPH_MAP, hexToCartesian } from './glyphs'
import { getLang, t, tCategory, tGlyph, type Lang } from './i18n'
export type ManualTabId = 'basics' | 'element' | 'form' | 'modifier' | 'trigger' | 'sensor' | 'logic' | 'fusions'
export interface ManualItem {
    title: string
    desc: string
    tag?: string
    glyphId?: GlyphId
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
    const strokeColor = def.triggerKind ? '#8ce0ff' : (def.isGate || def.isDiode ? '#d5b8ff' : (def.isForm ? '#fff1cb' : '#edd49c'))
    const lines = def.previewEdges
        .map(([a, b]) => {
            const pa = mapPt(a[0], a[1])
            const pb = mapPt(b[0], b[1])
            return `<line x1="${pa.x.toFixed(1)}" y1="${pa.y.toFixed(1)}" x2="${pb.x.toFixed(1)}" y2="${pb.y.toFixed(1)}" stroke="${strokeColor}" stroke-width="${def.isForm ? 2.4 : 2.0}" stroke-linecap="round"/>`
        })
        .join('')
    const root = mapPt(0, 0)
    return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" class="glyph-svg">${lines}<circle cx="${root.x.toFixed(1)}" cy="${root.y.toFixed(1)}" r="2.8" fill="#ffffff"/></svg>`
}
const BASICS_TEXT: Record<Lang, { tab: string; intro: string; items: ManualItem[] }> = {
    'zh-CN': {
        tab: '基础玩法',
        intro: '在点阵上画线组成图形，光点从起点出发，沿线走过图形就会放魔法。',
        items: [
            { title: '怎么画图', tag: '规则', desc: '拖动连接相邻的点，同一条线不会重复画。不管一笔画还是分几笔画，只要最终形状一样，效果就一样。' },
            { title: '起点与单向', tag: '方向', desc: '起点没有方向，启动时会往相连的所有线一起发出光点。想做单向循环，在环里接一个单向图形即可，光点只能从凹口进、从尖端出，倒着撞上会被挡住。' },
            { title: '大小和间隔', tag: '节奏', desc: '光点在每条线上的速度一样。把形态图形画大一圈，伤害和范围都会变大，走完一圈的时间也更长。拉长连线就能加长两次施法的间隔。' },
            { title: '触发和条件', tag: '进阶', desc: '命中触发紧贴爆炸会立刻炸，中间拉线就会延迟炸；随行触发连上爆炸回路会让飞弹边飞边炸。条件判断在堆栈顶部大于 0 时走直行实线，否则走斜向虚线。' }
        ]
    },
    'zh-TW': {
        tab: '基礎玩法',
        intro: '在點陣上畫線組成圖形，光點從起點出發，沿線走過圖形就會放魔法。',
        items: [
            { title: '怎麼畫圖', tag: '規則', desc: '拖動連接相鄰的點，同一條線不會重複畫。不管一筆畫還是分幾筆畫，只要最終形狀一樣，效果就一樣。' },
            { title: '起點與單向', tag: '方向', desc: '起點沒有方向，啟動時會往相連的所有線一起發出光點。想做單向循環，在環裡接一個單向圖形即可，光點只能從凹口進、從尖端出，倒著撞上會被擋住。' },
            { title: '大小和間隔', tag: '節奏', desc: '光點在每條線上的速度一樣。把形態圖形畫大一圈，傷害和範圍都會變大，走完一圈的時間也更長。拉長連線就能加長兩次施法的間隔。' },
            { title: '觸發和條件', tag: '進階', desc: '命中觸發緊貼爆炸會立刻炸，中間拉線就會延遲炸；隨行觸發連上爆炸迴路會讓飛彈邊飛邊炸。條件判斷在堆疊頂部大於 0 時走直行實線，否則走斜向虛線。' }
        ]
    },
    en: {
        tab: 'Basics',
        intro: 'Connect dots to draw shapes. Sparks launch from the start dot and cast spells as they flow through shapes.',
        items: [
            { title: 'Drawing Rules', tag: 'Rules', desc: 'Drag between neighbor dots to draw lines. Lines never duplicate. Stroke order does not matter as long as the final shape matches.' },
            { title: 'Start and One-Way', tag: 'Flow', desc: 'The start dot has no direction and launches sparks down every connected line. Add a One-Way shape inside a loop to force one direction: sparks enter the notch, exit the tip, and stop if they hit the tip.' },
            { title: 'Size and Timing', tag: 'Timing', desc: 'Sparks always move at the same speed. Bigger form shapes deal more damage and take longer to traverse. Longer wires add delay or cooldown.' },
            { title: 'Triggers and Logic', tag: 'Advanced', desc: 'On Hit touching a Nova explodes right away, and wires in between add delay. On Flight with a Nova loop explodes along the flight path. Condition takes the straight solid exit if top stack is above 0, otherwise the angled dashed exit.' }
        ]
    },
    ja: {
        tab: '基本ルール',
        intro: '点を結んで図形を描くと、起点から光が出て線を通るたびに魔法が発動します。',
        items: [
            { title: '描き方', tag: '基本', desc: '隣の点をドラッグで結びます。同じ線は重なりません。一筆でも数回に分けても形が同じなら効果は同じです。' },
            { title: '起点と一方通行', tag: '方向', desc: '起点に向きはなく繋がる全ての線へ光が出ます。一方向に回したい時はループに一方通行を入れます。へこみから入って先端へ抜け、逆から当たると止まります。' },
            { title: '大きさと間隔', tag: '間隔', desc: '光の速度は常に同じです。形態を大きく描くと威力と範囲が上がり、通過時間も延びます。線を長くすると間隔や遅延が延びます。' },
            { title: '発火と条件', tag: '応用', desc: '命中発火に爆発を直接繋ぐと即爆、線を挟むと遅延爆発になります。随行発火に爆発ループを繋ぐと飛びながら連続爆発します。条件はスタックが 0 より大きいと直進実線へ進みます。' }
        ]
    },
    ko: {
        tab: '기본 규칙',
        intro: '점을 이어 도형을 그리면 시작점에서 불빛이 나와 선을 따라가며 마법을 씁니다.',
        items: [
            { title: '그리기 규칙', tag: '규칙', desc: '이웃한 점을 끌어 선을 긋습니다. 같은 선은 겹치지 않습니다. 한 번에 그리든 나눠 그리든 모양이 같으면 효과도 같습니다.' },
            { title: '시작점과 일방통행', tag: '방향', desc: '시작점은 방향 없이 연결된 모든 선으로 불빛을 보냅니다. 한 방향으로만 돌리려면 순환 안에 일방통행을 넣으세요. 홈으로 들어가 끝으로 나오며 반대로 부딪히면 멈춥니다.' },
            { title: '크기와 간격', tag: '간격', desc: '불빛 속도는 항상 같습니다. 형태 도형을 크게 그리면 피해와 범위가 커지고 통과 시간도 길어집니다. 선을 길게 빼면 간격이나 지연이 늘어납니다.' },
            { title: '발동과 조건', tag: '응용', desc: '적중 발동에 폭발을 바로 붙이면 즉시 터지고 선을 두면 늦게 터집니다. 동행 발동에 폭발 순환을 연결하면 날아가며 계속 터집니다. 조건은 스택이 0보다 크면 직진 실선으로 나갑니다.' }
        ]
    },
    es: {
        tab: 'Reglas básicas',
        intro: 'Une puntos para formar figuras. La luz sale del punto de inicio y lanza hechizos al pasar por cada figura.',
        items: [
            { title: 'Cómo dibujar', tag: 'Reglas', desc: 'Arrastra entre puntos vecinos. Ninguna línea se repite. Da igual el orden de trazado si la figura final es igual.' },
            { title: 'Inicio y sentido único', tag: 'Flujo', desc: 'El inicio no tiene dirección y envía luz por todas sus líneas. Pon una figura de Sentido único en un bucle para fijar el giro: entra por la muesca, sale por la punta y bloquea en sentido contrario.' },
            { title: 'Tamaño y tiempo', tag: 'Tiempo', desc: 'La luz siempre va a la misma velocidad. Figuras más grandes hacen más daño y tardan más. Líneas más largas añaden espera.' },
            { title: 'Disparos y condición', tag: 'Extras', desc: 'Al Impacto pegado a Explosión detona al momento y con cable espera. En Vuelo con bucle detona en el camino. Con Condición, valores mayores a 0 salen por la línea recta sólida.' }
        ]
    }
}
const FUSIONS_TEXT: Record<Lang, { tab: string; intro: string; items: ManualItem[] }> = {
    'zh-CN': {
        tab: '元素组合',
        intro: '在释放形态之前连续经过两种元素，就会自动合成为组合效果。',
        items: [
            { title: '蒸汽', tag: '火 + 水', desc: '范围变大，同时给敌人附加燃烧和潮湿。' },
            { title: '感电', tag: '水 + 雷', desc: '伤害提高，打中潮湿敌人双倍伤害并向附近敌人跳电。' },
            { title: '冻结', tag: '水 + 冰', desc: '延长冻结时间，让敌人几乎无法移动。' },
            { title: '熔岩', tag: '火 + 土', desc: '伤害提高，召唤出的岩墙会点燃碰到的敌人。' },
            { title: '碎裂', tag: '火 + 冰', desc: '范围和击退变大，打中冻结敌人造成双倍伤害。' },
            { title: '风暴', tag: '风 + 其他元素', desc: '明显扩大攻击和法阵的作用范围。' }
        ]
    },
    'zh-TW': {
        tab: '元素組合',
        intro: '在釋放形態之前連續經過兩種元素，就會自動合成為組合效果。',
        items: [
            { title: '蒸汽', tag: '火 + 水', desc: '範圍變大，同時給敵人附加燃燒和潮濕。' },
            { title: '感電', tag: '水 + 雷', desc: '傷害提高，打中潮濕敵人雙倍傷害並向附近敵人跳電。' },
            { title: '凍結', tag: '水 + 冰', desc: '延長凍結時間，讓敵人幾乎無法移動。' },
            { title: '熔岩', tag: '火 + 土', desc: '傷害提高，召喚出的岩牆會點燃碰到的敵人。' },
            { title: '碎裂', tag: '火 + 冰', desc: '範圍和擊退變大，打中凍結敵人造成雙倍傷害。' },
            { title: '風暴', tag: '風 + 其他元素', desc: '明顯擴大攻擊和法陣的作用範圍。' }
        ]
    },
    en: {
        tab: 'Combos',
        intro: 'Pass through two elements before a form to combine them automatically.',
        items: [
            { title: 'Steam', tag: 'Fire + Water', desc: 'Wider area that applies both burn and wet.' },
            { title: 'Electro', tag: 'Water + Lightning', desc: 'Higher damage, deals double damage and chains to nearby foes when wet.' },
            { title: 'Freeze', tag: 'Water + Ice', desc: 'Longer freeze duration to slow enemies heavily.' },
            { title: 'Lava', tag: 'Fire + Earth', desc: 'Higher damage, and rock walls burn enemies on contact.' },
            { title: 'Shatter', tag: 'Fire + Ice', desc: 'Wider area and knockback, deals double damage to frozen enemies.' },
            { title: 'Storm', tag: 'Wind + Other', desc: 'Greatly widens attack and zone radius.' }
        ]
    },
    ja: {
        tab: '元素の組合せ',
        intro: '形態の前に二つの元素を通ると自動で合体します。',
        items: [
            { title: '蒸気', tag: '火 + 水', desc: '範囲が広がり、火傷と湿潤を同時に与えます。' },
            { title: '感電', tag: '水 + 雷', desc: '威力が上がり、湿潤の敵に二倍ダメージと連鎖電撃を与えます。' },
            { title: '凍結', tag: '水 + 氷', desc: '凍結時間が延び、敵の動きを大きく遅くします。' },
            { title: '溶岩', tag: '火 + 土', desc: '威力が上がり、岩壁に触れた敵を燃やします。' },
            { title: '破砕', tag: '火 + 氷', desc: '範囲と吹き飛ばしが増え、凍結した敵に二倍ダメージを与えます。' },
            { title: '嵐', tag: '風 + 他元素', desc: '攻撃や陣の範囲を大きく広げます。' }
        ]
    },
    ko: {
        tab: '원소 조합',
        intro: '형태 앞에 두 원소를 지나면 자동으로 합쳐집니다.',
        items: [
            { title: '증기', tag: '불 + 물', desc: '범위가 넓어지고 화상과 습윤을 함께 겁니다.' },
            { title: '감전', tag: '물 + 번개', desc: '피해가 늘고 젖은 적에게 두 배 피해와 주변 전격을 줍니다.' },
            { title: '빙결', tag: '물 + 얼음', desc: '빙결 시간이 길어져 적 이동을 크게 늦춥니다.' },
            { title: '용암', tag: '불 + 땅', desc: '피해가 늘고 암벽에 닿은 적을 불태웁니다.' },
            { title: '파쇄', tag: '불 + 얼음', desc: '범위와 밀쳐내기가 커지고 얼어붙은 적에게 두 배 피해를 줍니다.' },
            { title: '폭풍', tag: '바람 + 다른 원소', desc: '공격과 장판 범위를 크게 넓힙니다.' }
        ]
    },
    es: {
        tab: 'Combinaciones',
        intro: 'Pasa por dos elementos antes de una forma para combinarlos.',
        items: [
            { title: 'Vapor', tag: 'Fuego + Agua', desc: 'Más área, aplica quemadura y humedad a la vez.' },
            { title: 'Electro', tag: 'Agua + Rayo', desc: 'Más daño, hace doble daño y salta a otros si están mojados.' },
            { title: 'Hielo', tag: 'Agua + Hielo', desc: 'Congela durante más tiempo.' },
            { title: 'Lava', tag: 'Fuego + Tierra', desc: 'Más daño y los muros queman al contacto.' },
            { title: 'Fractura', tag: 'Fuego + Hielo', desc: 'Más área y empuje, hace doble daño a enemigos congelados.' },
            { title: 'Tormenta', tag: 'Viento + Otro', desc: 'Amplía mucho el radio de ataques y zonas.' }
        ]
    }
}
export function getManualSections(): ManualSection[] {
    const lang = getLang()
    const base = BASICS_TEXT[lang]
    const fus = FUSIONS_TEXT[lang]
    const categories: GlyphCategory[] = ['element', 'form', 'modifier', 'trigger', 'sensor', 'logic']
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
        ...catSections,
        { id: 'fusions', tabLabel: fus.tab, intro: fus.intro, items: fus.items }
    ]
}