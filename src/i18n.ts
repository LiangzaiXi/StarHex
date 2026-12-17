import type { FocusKind, GlyphCategory, GlyphId, TurnCode } from './types'
export type Lang = 'zh-CN' | 'zh-TW' | 'en' | 'ja' | 'ko' | 'es'
export type LangSetting = 'auto' | Lang
const LANG_KEY = 'starhex_lang_setting_v2'
const VALID_LANGS: readonly Lang[] = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'es']
interface GlyphText {
    name: string
    short: string
    desc: string
}
interface Translation {
    title: string
    brand: string
    autoOption: string
    modePrep: string
    modeCombat: string
    manualBtn: string
    manualTitle: string
    closeBtn: string
    muteOn: string
    muteOff: string
    hp: string
    sparks: string
    shield: string
    score: string
    cores: string
    focus: string
    spellPlaceholder: string
    ink: string
    edgesLabel: string
    bindKeyPrefix: string
    pressAnyKey: string
    spaceKey: string
    stack: string
    pouch: string
    lastAct: string
    actNone: string
    empty: string
    runBtn: string
    pauseBtn: string
    stepBtn: string
    stopBtn: string
    statusIdle: string
    statusRun: string
    statusPause: string
    statusDone: string
    toolDraw: string
    toolPan: string
    toolErase: string
    toolStart: string
    centerBtn: string
    undoBtn: string
    clearBtn: string
    resetBtn: string
    codePlaceholder: string
    exportBtn: string
    importBtn: string
    copied: string
    invalidCode: string
    unnamed: string
    importedSpell: string
    enterCombatBtn: string
    backPrepBtn: string
    restartBattleBtn: string
    drawerTitle: string
    clearGuideBtn: string
    guideActivePrefix: string
    loadRecipeBtn: string
    canvasHint: string
    arenaTip: string
    defaultQ: string
    defaultW: string
    defaultE: string
    defaultR: string
    turnNames: Record<TurnCode, string>
    focusKinds: Record<FocusKind, string>
    categories: Record<GlyphCategory, string>
    glyphs: Record<GlyphId, GlyphText>
}
const ZH_CN: Translation = {
    title: '星咒 StarHex',
    brand: '星咒 STARHEX',
    autoOption: '自动 · 简体中文',
    modePrep: '工坊',
    modeCombat: '战场',
    manualBtn: '法典',
    manualTitle: '星咒白话法典',
    closeBtn: '关闭',
    muteOn: '音效开',
    muteOff: '静音中',
    hp: '生命',
    sparks: '火种',
    shield: '护盾',
    score: '击破',
    cores: '造物',
    focus: '焦点',
    spellPlaceholder: '输入法术名称',
    ink: '墨水',
    edgesLabel: '折线',
    bindKeyPrefix: '热键',
    pressAnyKey: '请按新键',
    spaceKey: '空格',
    stack: '数字栈',
    pouch: '焦点态',
    lastAct: '动作',
    actNone: '无',
    empty: '空',
    runBtn: '试运行',
    pauseBtn: '暂停',
    stepBtn: '单步',
    stopBtn: '停止',
    statusIdle: '待命',
    statusRun: '运行中',
    statusPause: '已暂停',
    statusDone: '已结束',
    toolDraw: '绘线',
    toolPan: '平移',
    toolErase: '擦除',
    toolStart: '起点',
    centerBtn: '居中',
    undoBtn: '撤销',
    clearBtn: '清空',
    resetBtn: '重置预设',
    codePlaceholder: '粘贴 STAR8 代码导入',
    exportBtn: '复制代码',
    importBtn: '导入',
    copied: '已复制',
    invalidCode: '代码无效',
    unnamed: '未命名',
    importedSpell: '导入法术',
    enterCombatBtn: '进入战场',
    backPrepBtn: '返回工坊',
    restartBattleBtn: '重开',
    drawerTitle: '指令描红',
    clearGuideBtn: '取消描红',
    guideActivePrefix: '当前描红',
    loadRecipeBtn: '一键装入当前槽位',
    canvasHint: '走直线和 60度柔弯接直线都是纯导线不触发指令，画完图形就立刻出招，点起点工具反复点起点可旋转发射方向',
    arenaTip: 'WASD 移动，鼠标瞄准，按热键开关法术，无魔力限制，导线与算术极速飞过，随时打开法典一键抄作业',
    defaultQ: '360度六向齐射激光',
    defaultW: '感电雷暴黑洞',
    defaultE: '活化寒冰傀儡',
    defaultR: '极速愈合闪盾',
    turnNames: {
        F: '直走',
        L: '左60',
        R: '右60',
        SL: '左120',
        SR: '右120'
    },
    focusKinds: {
        wizard: '法师',
        core: '魔法球',
        enemy: '敌人'
    },
    categories: {
        entity: '造球与开关',
        physics: '六大元素力',
        sensor: '战场雷达',
        logic: '算术与拐弯'
    },
    glyphs: {
        ENT_CORE: { name: '凝核', short: '球', desc: '左60接左60。在当前焦点旁边凭空捏出一颗新魔法球，并立刻把操控焦点切到这颗球上。' },
        ENT_RELEASE: { name: '释放', short: '爆', desc: '右60接右60。栈空或正1就原地引爆；栈顶是2到12且球为纯能量态时，瞬间360度同时齐射对应道数的贯穿激光；栈顶为负数时塌缩成吸怪黑洞。' },
        ENT_FOCUS: { name: '选焦', short: '焦', desc: '左60接右60。把操作对象切给别人。栈空或0切回法师自己；正整数切到对应编号的魔法球；负1锁定最近敌人；负2及以下切到最近魔法球。' },
        PHY_FORCE: { name: '推力', short: '推', desc: '左120接右120。给当前焦点猛推一把。栈顶有数字就按该方向角推，没数字默认往鼠标推。空心魔法球连吃两次推力会瞬间变成贯穿激光；推法师自己就是瞬移闪现。' },
        PHY_HEAT: { name: '热能', short: '热', desc: '左60接右120。给焦点加热或制冷。栈空默认加1变滚烫火焰灼烧敌人，遇水还会蒸汽爆炸；栈顶放负数就变极寒冰霜减速并冻硬敌人。' },
        PHY_CHARGE: { name: '电荷', short: '电', desc: '右120接左120。给焦点通高压电。潮湿水球或高温下会自动连续劈出最多四段连锁闪电；如果先选焦锁定敌人再通电，会直接从天劈下高伤天雷。' },
        PHY_SOLID: { name: '密实', short: '密', desc: '右60接左120。改焦点的软硬状态。球叠1层变导电水球，叠2层变砸碎冰雕的重岩巨石或挡子弹的实体岩墙；传负数变穿墙幽灵弹，法师自己吃负数直接隐身脱战；法师吃正数获得护盾。' },
        PHY_VITAL: { name: '生灭', short: '生', desc: '左120接左60。管生死与召唤。栈空默认正1，法师自己用直接回血净化，给重岩球用会把它变活成自动追怪打架的元素傀儡，给敌人用能短暂魅惑它反咬同伴；传负数变紫色秘法死光。' },
        PHY_TIME: { name: '时流', short: '时', desc: '右120接右60。管时间快慢。栈空默认正1，法师自己用同时提速走路和法术运转速度；传负数给球或敌人，会展开金色时间缓速场，把敌弹和怪物拖成慢动作。' },
        SEN_ANGLE: { name: '方向角', short: '角', desc: '左120接右60。往数字栈压入一个朝向角度，配合推力就能指哪打哪。栈空或0读最近敌人方向自动瞄准；栈顶正数读鼠标方向；栈顶负数读回指法师方向，可做回旋镖。' },
        SEN_TOUCH: { name: '接触度', short: '触', desc: '左60接左120。检查当前焦点刚才撞到东西或挨打没有，把次数压进数字栈并清零。撞过就是大于0，没撞就是0。' },
        SEN_SCAN: { name: '勘测', short: '测', desc: '右120接左60。万能侦查仪。栈空或0读剩余寿命或血量；栈顶1读离敌人多远；栈顶2读附近有几个怪；栈顶3读当前魔法球的唯一编号；栈顶4读法师移动方向。' },
        OP_ADD: { name: '相加', short: '加', desc: '右60接左60。从数字栈顶取出两个数相加再放回去，用来凑360度激光道数或给角度加偏移。' },
        OP_MEM: { name: '记忆', short: '存', desc: '右60接右120。独立储物柜，不怕被其他法术吃掉。栈顶为正整数N就取出N号柜子的数；栈顶为负数比如负1，就把下面那个数存进1号柜子。' },
        OP_PUSH: { name: '压入 1', short: '1', desc: '左120接直走接直走。往数字栈顶放一个数字1，所有正数和激光道数都靠它搭积木拼出来。' },
        OP_NEG: { name: '取反', short: '负', desc: '右120接直走接直走。专用负号键，绝不会跟减法搞混。数字栈有数就把栈顶正负颠倒；数字栈是空的就直接压入负1，用来放冰冻、黑洞、隐身、死光、减速只要一步。' },
        OP_DUP: { name: '复制', short: '复', desc: '左120接直走接左60。把数字栈顶的数原样多抄一份，比如先压1再复制再相加就能快速得到2。' },
        OP_POP: { name: '丢弃', short: '弃', desc: '右120接直走接右60。把数字栈顶用不着的数字直接扔掉。' },
        OP_MUL: { name: '相乘', short: '乘', desc: '左120接直走接右60。严格双目乘法，从数字栈顶取出两个数相乘后放回去。' },
        OP_SUB: { name: '相减', short: '减', desc: '右120接直走接左60。严格双目减法，用下面那个数减去栈顶那个数后放回去。' },
        OP_HALF: { name: '折半', short: '半', desc: '左120接直走接左120。专用小数键。数字栈有数就把栈顶除以2；数字栈是空的就直接压入0.5，用来微调散射偏角非常方便。' },
        OP_SWAP: { name: '交换', short: '换', desc: '右120接直走接右120。把数字栈最上面两个数上下互换位置。' },
        CTL_LEFT: { name: '左拨', short: '左', desc: '左120接直走接右120。给火种发一张一次性左拐票，下次遇到真正的岔路口强行拐向左枝，拐完自动作废，路过直穿十字立交桥时不会误触发。' },
        CTL_RIGHT: { name: '右拨', short: '右', desc: '右120接直走接左120。给火种发一张一次性右拐票，下次遇到真正的岔路口强行拐向右枝，拐完自动作废，路过直穿十字立交桥时不会误触发。' }
    }
}
const ZH_TW: Translation = {
    ...ZH_CN,
    title: '星咒 StarHex',
    brand: '星咒 STARHEX',
    autoOption: '自動 · 繁體中文',
    modePrep: '工坊',
    modeCombat: '戰場',
    manualBtn: '法典',
    manualTitle: '星咒白話法典',
    closeBtn: '關閉',
    muteOn: '音效開',
    muteOff: '靜音中',
    sparks: '火種',
    shield: '護盾',
    score: '擊破',
    cores: '造物',
    focus: '焦點',
    spellPlaceholder: '輸入法術名稱',
    edgesLabel: '折線',
    bindKeyPrefix: '熱鍵',
    pressAnyKey: '請按新鍵',
    spaceKey: '空白鍵',
    stack: '數字棧',
    pouch: '焦點態',
    lastAct: '動作',
    actNone: '無',
    runBtn: '試運行',
    pauseBtn: '暫停',
    stepBtn: '單步',
    statusRun: '運行中',
    statusPause: '已暫停',
    statusDone: '已結束',
    toolDraw: '繪線',
    toolStart: '起點',
    centerBtn: '置中',
    undoBtn: '復原',
    resetBtn: '還原預設',
    codePlaceholder: '貼上 STAR8 代碼匯入',
    exportBtn: '複製代碼',
    importBtn: '匯入',
    copied: '已複製',
    invalidCode: '代碼無效',
    importedSpell: '匯入法術',
    enterCombatBtn: '進入戰場',
    backPrepBtn: '返回工坊',
    restartBattleBtn: '重開',
    drawerTitle: '指令描紅',
    clearGuideBtn: '取消描紅',
    guideActivePrefix: '目前描紅',
    loadRecipeBtn: '一鍵裝入目前槽位',
    defaultQ: '360度六向齊射雷射',
    defaultW: '感電雷暴黑洞',
    defaultE: '活化寒冰傀儡',
    defaultR: '極速癒合閃盾',
    focusKinds: {
        wizard: '法師',
        core: '魔法球',
        enemy: '敵人'
    },
    categories: {
        entity: '造球與開關',
        physics: '六大元素力',
        sensor: '戰場雷達',
        logic: '算術與拐彎'
    }
}
const EN: Translation = {
    title: 'StarHex',
    brand: 'STARHEX',
    autoOption: 'Auto · English',
    modePrep: 'Workshop',
    modeCombat: 'Arena',
    manualBtn: 'Codex',
    manualTitle: 'Plain-English Codex',
    closeBtn: 'Close',
    muteOn: 'Audio On',
    muteOff: 'Muted',
    hp: 'HP',
    sparks: 'Sparks',
    shield: 'Shield',
    score: 'Score',
    cores: 'Cores',
    focus: 'Focus',
    spellPlaceholder: 'Spell name',
    ink: 'Ink',
    edgesLabel: 'Steps',
    bindKeyPrefix: 'Key',
    pressAnyKey: 'Press key...',
    spaceKey: 'Space',
    stack: 'Stack',
    pouch: 'State',
    lastAct: 'Action',
    actNone: 'None',
    empty: 'Empty',
    runBtn: 'Run',
    pauseBtn: 'Pause',
    stepBtn: 'Step',
    stopBtn: 'Stop',
    statusIdle: 'Idle',
    statusRun: 'Running',
    statusPause: 'Paused',
    statusDone: 'Done',
    toolDraw: 'Draw',
    toolPan: 'Pan',
    toolErase: 'Erase',
    toolStart: 'Start',
    centerBtn: 'Center',
    undoBtn: 'Undo',
    clearBtn: 'Clear',
    resetBtn: 'Reset',
    codePlaceholder: 'Paste STAR8 code',
    exportBtn: 'Copy',
    importBtn: 'Import',
    copied: 'Copied',
    invalidCode: 'Invalid code',
    unnamed: 'Unnamed',
    importedSpell: 'Imported',
    enterCombatBtn: 'Fight',
    backPrepBtn: 'Workshop',
    restartBattleBtn: 'Restart',
    drawerTitle: 'Trace Ops',
    clearGuideBtn: 'Hide Guide',
    guideActivePrefix: 'Guide',
    loadRecipeBtn: 'Load Into Slot',
    canvasHint: 'Straight lines and gentle 60-degree bends followed by straight are silent wires. Click Start repeatedly to rotate launch heading.',
    arenaTip: 'Move with WASD, aim with mouse, toggle spells with hotkeys. No mana cap, fast logic routing, open Codex for ready-made spells.',
    defaultQ: '360 Starburst Laser',
    defaultW: 'Arc Vortex',
    defaultE: 'Frost Golem',
    defaultR: 'Haste Heal Dash',
    turnNames: {
        F: 'Straight',
        L: 'L60',
        R: 'R60',
        SL: 'L120',
        SR: 'R120'
    },
    focusKinds: {
        wizard: 'Wizard',
        core: 'Orb',
        enemy: 'Enemy'
    },
    categories: {
        entity: 'Orbs & Focus',
        physics: '6 Elements',
        sensor: 'Sensors',
        logic: 'Math & Steer'
    },
    glyphs: {
        ENT_CORE: { name: 'Core', short: 'ORB', desc: 'L60 then L60. Creates a new magic orb beside your current focus and switches focus to it.' },
        ENT_RELEASE: { name: 'Release', short: 'POP', desc: 'R60 then R60. Empty or 1 detonates an AoE blast; 2 to 12 on a pure energy orb fires that many simultaneous 360-degree piercing lasers; negative collapses a black hole.' },
        ENT_FOCUS: { name: 'Focus', short: 'FOC', desc: 'L60 then R60. Empty or 0 returns focus to wizard; positive picks exact orb ID; -1 locks nearest enemy; -2 picks nearest orb.' },
        PHY_FORCE: { name: 'Force', short: 'PSH', desc: 'L120 then R120. Pushes focus. Two pushes on a light orb collapse it into a piercing laser. On wizard it teleports.' },
        PHY_HEAT: { name: 'Heat', short: 'HET', desc: 'L60 then R120. Empty defaults to +1 fire that burns and boils water; negative chills and freezes enemies brittle.' },
        PHY_CHARGE: { name: 'Charge', short: 'CHG', desc: 'R120 then L120. Electrifies focus for up to 4-hop chain lightning across wet or hot targets, or calls a thunderbolt on a locked enemy.' },
        PHY_SOLID: { name: 'Density', short: 'DEN', desc: 'R60 then L120. On orbs: 1 makes conductive water, 2 makes heavy boulders and shield walls, negative makes ghost orbs. On wizard: positive grants shield, negative turns invisible.' },
        PHY_VITAL: { name: 'Vital', short: 'VIT', desc: 'L120 then L60. Positive heals the wizard, animates solid orbs into autonomous golems, or charms enemies. Negative fires arcane death energy.' },
        PHY_TIME: { name: 'Time', short: 'TIM', desc: 'R120 then R60. Positive speeds up wizard movement and spells. Negative creates slow-motion time fields.' },
        SEN_ANGLE: { name: 'Angle', short: 'ANG', desc: 'L120 then R60. Empty or 0 reads nearest enemy angle; positive reads mouse angle; negative reads angle back to wizard.' },
        SEN_TOUCH: { name: 'Contact', short: 'HIT', desc: 'L60 then L120. Pushes how many times focus just collided or got hit, then resets the counter.' },
        SEN_SCAN: { name: 'Scan', short: 'SCN', desc: 'R120 then L60. 0 reads life or HP, 1 enemy distance, 2 nearby enemy count, 3 exact orb ID, 4 wizard move angle.' },
        OP_ADD: { name: 'Add', short: '+', desc: 'R60 then L60. Pops two numbers and pushes their sum.' },
        OP_MEM: { name: 'Memory', short: 'MEM', desc: 'R60 then R120. Positive slot reads stored value; negative slot stores the value beneath it safely.' },
        OP_PUSH: { name: 'Push 1', short: '1', desc: 'L120 then Straight then Straight. Pushes the number 1 onto the stack.' },
        OP_NEG: { name: 'Negate', short: 'NEG', desc: 'R120 then Straight then Straight. Flips the sign of the top number, or pushes -1 directly if the stack is empty.' },
        OP_DUP: { name: 'Copy', short: 'DUP', desc: 'L120 then Straight then L60. Duplicates the top number on the stack.' },
        OP_POP: { name: 'Drop', short: 'DRP', desc: 'R120 then Straight then R60. Removes the top number from the stack.' },
        OP_MUL: { name: 'Multiply', short: 'x', desc: 'L120 then Straight then R60. Pops two numbers and pushes their product.' },
        OP_SUB: { name: 'Subtract', short: '-', desc: 'R120 then Straight then L60. Subtracts the top number from the number beneath it.' },
        OP_HALF: { name: 'Half', short: '0.5', desc: 'L120 then Straight then L120. Halves the top number, or pushes 0.5 directly if the stack is empty.' },
        OP_SWAP: { name: 'Swap', short: 'SWP', desc: 'R120 then Straight then R120. Swaps the top two numbers on the stack.' },
        CTL_LEFT: { name: 'Steer L', short: 'L', desc: 'L120 then Straight then R120. Arms a one-shot left turn at the next true branch while ignoring 4-way crossing bridges.' },
        CTL_RIGHT: { name: 'Steer R', short: 'R', desc: 'R120 then Straight then L120. Arms a one-shot right turn at the next true branch while ignoring 4-way crossing bridges.' }
    }
}
const JA: Translation = {
    ...EN,
    title: '星呪 StarHex',
    brand: '星呪 STARHEX',
    autoOption: '自動 · 日本語',
    modePrep: '工房',
    modeCombat: '戦場',
    manualBtn: '法典',
    manualTitle: 'やさしい星呪法典',
    closeBtn: '閉じる',
    muteOn: '音あり',
    muteOff: '消音中',
    hp: '体力',
    sparks: '火種',
    shield: '盾',
    score: '撃破',
    cores: '魔球',
    focus: '焦点',
    turnNames: {
        F: '直進',
        L: '左60',
        R: '右60',
        SL: '左120',
        SR: '右120'
    },
    focusKinds: {
        wizard: '術者',
        core: '魔法球',
        enemy: '敵'
    },
    categories: {
        entity: '魔球と焦点',
        physics: '六大元素',
        sensor: '感知',
        logic: '算数と分岐'
    }
}
const KO: Translation = {
    ...EN,
    title: '별주 StarHex',
    brand: '별주 STARHEX',
    autoOption: '자동 · 한국어',
    modePrep: '공방',
    modeCombat: '전장',
    manualBtn: '법전',
    manualTitle: '쉬운 별주 법전',
    closeBtn: '닫기',
    muteOn: '소리 켜짐',
    muteOff: '음소거',
    hp: '체력',
    sparks: '불씨',
    shield: '보호막',
    score: '격파',
    cores: '마구',
    focus: '초점',
    turnNames: {
        F: '직진',
        L: '좌60',
        R: '우60',
        SL: '좌120',
        SR: '우120'
    },
    focusKinds: {
        wizard: '마법사',
        core: '마법구',
        enemy: '적'
    },
    categories: {
        entity: '마구와 초점',
        physics: '6대 원소',
        sensor: '감지',
        logic: '산술과 분기'
    }
}
const ES: Translation = {
    ...EN,
    title: 'StarHex',
    brand: 'STARHEX',
    autoOption: 'Auto · Español',
    modePrep: 'Taller',
    modeCombat: 'Arena',
    manualBtn: 'Códice',
    manualTitle: 'Códice Sencillo',
    closeBtn: 'Cerrar',
    muteOn: 'Audio Sí',
    muteOff: 'Silencio',
    hp: 'Vida',
    sparks: 'Chispas',
    shield: 'Escudo',
    score: 'Puntos',
    cores: 'Orbes',
    focus: 'Foco',
    turnNames: {
        F: 'Recto',
        L: 'I60',
        R: 'D60',
        SL: 'I120',
        SR: 'D120'
    },
    focusKinds: {
        wizard: 'Mago',
        core: 'Orbe',
        enemy: 'Enemigo'
    },
    categories: {
        entity: 'Orbes y Foco',
        physics: '6 Elementos',
        sensor: 'Sensores',
        logic: 'Cálculo y Giro'
    }
}
const DICT: Record<Lang, Translation> = {
    'zh-CN': ZH_CN,
    'zh-TW': ZH_TW,
    en: EN,
    ja: JA,
    ko: KO,
    es: ES
}
export type TextKey = Exclude<keyof Translation, 'categories' | 'focusKinds' | 'glyphs' | 'turnNames'>
export function resolveBrowserLang(): Lang {
    const candidates = navigator.languages && navigator.languages.length > 0 ? navigator.languages : [navigator.language]
    for (const raw of candidates) {
        const code = raw.toLowerCase()
        if (code.startsWith('zh')) {
            if (code.includes('tw') || code.includes('hk') || code.includes('mo') || code.includes('hant')) {
                return 'zh-TW'
            }
            return 'zh-CN'
        }
        if (code.startsWith('ja')) return 'ja'
        if (code.startsWith('ko')) return 'ko'
        if (code.startsWith('es')) return 'es'
        if (code.startsWith('en')) return 'en'
    }
    return 'en'
}
function loadSetting(): LangSetting {
    const saved = localStorage.getItem(LANG_KEY)
    if (saved === 'auto') return 'auto'
    if (saved && VALID_LANGS.includes(saved as Lang)) return saved as Lang
    return 'auto'
}
let currentSetting: LangSetting = loadSetting()
let currentLang: Lang = currentSetting === 'auto' ? resolveBrowserLang() : currentSetting
function syncHtmlLang(): void {
    document.documentElement.lang = currentLang
}
syncHtmlLang()
export function getLangSetting(): LangSetting {
    return currentSetting
}
export function getLang(): Lang {
    return currentLang
}
export function setLangSetting(setting: LangSetting): { prev: Lang; next: Lang } {
    const prev = currentLang
    currentSetting = setting
    localStorage.setItem(LANG_KEY, setting)
    currentLang = setting === 'auto' ? resolveBrowserLang() : setting
    syncHtmlLang()
    return { prev, next: currentLang }
}
export function onBrowserLanguageChange(handler: (prev: Lang, next: Lang) => void): void {
    window.addEventListener('languagechange', () => {
        if (currentSetting !== 'auto') return
        const prev = currentLang
        const next = resolveBrowserLang()
        if (next !== prev) {
            currentLang = next
            syncHtmlLang()
            handler(prev, next)
        }
    })
}
export function t(key: TextKey): string {
    return DICT[currentLang][key]
}
export function tCategory(cat: GlyphCategory): string {
    return DICT[currentLang].categories[cat]
}
export function tFocusKind(kind: FocusKind): string {
    return DICT[currentLang].focusKinds[kind]
}
export function tGlyph(id: GlyphId): GlyphText {
    return DICT[currentLang].glyphs[id]
}
export function tTurn(tc: TurnCode): string {
    return DICT[currentLang].turnNames[tc]
}
export function translateDefaultName(name: string, from: Lang, to: Lang): string {
    const keys: TextKey[] = ['defaultQ', 'defaultW', 'defaultE', 'defaultR', 'unnamed']
    for (const k of keys) {
        if (DICT[from][k] === name) {
            return DICT[to][k]
        }
    }
    return name
}
