import type { FocusKind, GlyphCategory, GlyphId, TurnCode, TutorialStepId } from './types'
export type Lang = 'zh-CN' | 'zh-TW' | 'en' | 'ja' | 'ko' | 'es'
export type LangSetting = 'auto' | Lang
const LANG_KEY = 'starhex_lang_setting_v2'
const VALID_LANGS: readonly Lang[] = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'es']
interface GlyphText {
    name: string
    short: string
    desc: string
}
export interface TutorialText {
    title: string
    goal: string
    hint: string
}
interface Translation {
    title: string
    brand: string
    autoOption: string
    modePrep: string
    modeCombat: string
    manualBtn: string
    manualTitle: string
    tutorialBtn: string
    tutorialTitle: string
    tutorialPrev: string
    tutorialNext: string
    tutorialLoad: string
    tutorialSkip: string
    tutorialDone: string
    tutorialDoneDesc: string
    closeBtn: string
    muteOn: string
    muteOff: string
    hp: string
    sparks: string
    shield: string
    score: string
    cores: string
    mana: string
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
    tutorials: Record<TutorialStepId, TutorialText>
}
const ZH_CN: Translation = {
    title: '星咒 StarHex',
    brand: '星咒 STARHEX',
    autoOption: '自动 · 简体中文',
    modePrep: '工坊',
    modeCombat: '战场',
    manualBtn: '法典',
    manualTitle: '定长转角法典',
    tutorialBtn: '新手引导',
    tutorialTitle: '新手引导',
    tutorialPrev: '上一步',
    tutorialNext: '下一步',
    tutorialLoad: '载入本课范例',
    tutorialSkip: '关闭引导',
    tutorialDone: '引导完成',
    tutorialDoneDesc: '已掌握定长两步指令流、六维魔能物理、拨道分叉与精确造物编排，现在去战场自由构筑吧。',
    closeBtn: '关闭',
    muteOn: '音效开',
    muteOff: '静音中',
    hp: '生命',
    sparks: '火种',
    shield: '护盾',
    score: '击破',
    cores: '造物',
    mana: '魔力',
    focus: '焦点',
    spellPlaceholder: '输入法术名称',
    ink: '墨水',
    edgesLabel: '折线',
    bindKeyPrefix: '热键',
    pressAnyKey: '请按新键',
    spaceKey: '空格',
    stack: '堆栈',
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
    drawerTitle: '两步指令',
    clearGuideBtn: '取消描红',
    guideActivePrefix: '当前描红',
    loadRecipeBtn: '载入当前槽位',
    canvasHint: '每走两步即执行一条指令，直行起头的两步为空行排线，零头尾直边，点击起点可改发射朝向',
    arenaTip: 'WASD 移动，鼠标瞄准，按热键开关星阵，组合动量、热能、电荷、密实、生灭与时流涌现全系魔能法术',
    defaultQ: '炽焰贯通死光',
    defaultW: '感电雷暴黑洞',
    defaultE: '活化寒冰傀儡',
    defaultR: '极速愈合闪盾',
    turnNames: {
        F: '直',
        L: '左60',
        R: '右60',
        SL: '左120',
        SR: '右120'
    },
    focusKinds: {
        wizard: '法师',
        core: '魔力核',
        enemy: '敌人'
    },
    categories: {
        entity: '实体焦点',
        physics: '六维物理',
        sensor: '通用传感',
        logic: '拨道算术'
    },
    glyphs: {
        ENT_CORE: { name: '凝核', short: '核', desc: '左60接左60，在当前焦点旁凝聚魔力核并切焦过去，保留父焦点与落点残影' },
        ENT_RELEASE: { name: '释放', short: '放', desc: '右60接右60，栈空或非负引爆释放能量，栈顶为负塌缩出向内吸怪的引力黑洞井' },
        ENT_FOCUS: { name: '选焦', short: '焦', desc: '左60接右60，栈空或 0 回法师，正整数精准切指定编号核，负 1 锁最近敌人，更小负数锁最近核' },
        PHY_FORCE: { name: '推力', short: '推', desc: '左120接右120，向焦点施力，零密实核连吃推力坍缩为贯穿激光，作用于法师即空间闪现' },
        PHY_HEAT: { name: '热能', short: '热', desc: '左60接右120，按栈顶增减焦点温度，正值灼烧烘干汽爆，负值降温冻结进入脆裂态' },
        PHY_CHARGE: { name: '电荷', short: '电', desc: '右120接左120，向焦点注入电荷，高导电介质下自动触发多段跳电连锁闪电' },
        PHY_SOLID: { name: '密实', short: '密', desc: '右60接左120，负值虚化隐身或穿墙，中密液态导电，高密巨石贯通、护盾与实体岩墙' },
        PHY_VITAL: { name: '生灭', short: '生', desc: '左120接左60，正值治疗回血、活化高密核为战斗傀儡或魅惑敌人，负值秘法死光与驱散' },
        PHY_TIME: { name: '时流', short: '时', desc: '右120接右60，正值提升移速与火种速率，负值减速敌人与敌弹并展开时间扭曲力场' },
        SEN_ANGLE: { name: '方向角', short: '角', desc: '左120接右60，栈空或 0 读最近敌人角，正数读鼠标自由瞄准角，负数读回指法师方向角' },
        SEN_TOUCH: { name: '接触度', short: '触', desc: '左60接左120，读取当前焦点刚发生的碰撞或受击次数并清零' },
        SEN_SCAN: { name: '勘测', short: '测', desc: '右120接左60，栈空或 0 读存续度，1 读敌距，2 读周围敌数，3 读当前核编号，4 读移动角' },
        CTL_LEFT: { name: '左拨', short: '左', desc: '左60接直，装填一次性左转向票，下次遇任意多岔口优先走最左前向出口' },
        CTL_RIGHT: { name: '右拨', short: '右', desc: '右60接直，装填一次性右转向票，下次遇任意多岔口优先走最右前向出口' },
        OP_PUSH: { name: '压入 1', short: '1', desc: '左120接直，向堆栈顶部压入数字 1' },
        OP_ADD: { name: '相加', short: '+', desc: '右60接左60，弹出栈顶两数相加并压回结果' },
        OP_SUB: { name: '相减', short: '-', desc: '右120接直，弹出两数相减，仅剩一数时直接取反得到负数' },
        OP_MUL: { name: '乘半', short: '×', desc: '直接左120，弹出两数相乘，仅剩一数时直接乘以 0.5 便于构造偏角' },
        OP_DUP: { name: '复制', short: '复', desc: '直接右120，复制堆栈顶部数值再压入一次' },
        OP_MEM: { name: '记忆', short: '记', desc: '右60接右120，栈顶非负读取对应记忆槽，负数弹出下一值写入该编号槽' },
        OP_SWAP: { name: '交换', short: '换', desc: '左120接左120，交换堆栈顶部两个数值的位置' },
        OP_POP: { name: '丢弃', short: '弃', desc: '右120接右120，弹出并丢弃堆栈顶部数值' }
    },
    tutorials: {
        step1: {
            title: '第一课 · 定长两步指令与贯穿激光',
            goal: '每走两步即触发一条指令，直接串联凝核、热能、连续两次推力，零空隙打出热熔激光。',
            hint: '不再需要头尾直边，纯能量魔力核连续吃两次推力越过临界速度就会瞬间坍缩成贯穿激光束。'
        },
        step2: {
            title: '第二课 · 拨道转向与对称分叉',
            goal: '运行含左拨或对称 Y 字分叉的星阵，观察火种如何在经过前序轨迹后动态改变后续路口走向。',
            hint: '左拨与右拨可以在任意带直行边的多岔口强行拐弯一次，对称 Y 字口则按栈顶正负自动分流。'
        },
        step3: {
            title: '第三课 · 连锁雷暴与引力黑洞',
            goal: '凝核叠液态密实与电荷触发多段跳电，再压入负 1 执行释放塌缩出吸怪黑洞井。',
            hint: '释放指令在栈顶为负数时不再向外爆炸，而是化作向内持续拉扯并撕裂敌人的黑洞旋涡。'
        },
        step4: {
            title: '第四课 · 生灭回血、时流加速与护盾',
            goal: '焦点停在法师自身，连用生灭回血净化、时流极速加速与密实护盾，复刻魔能辅助神技。',
            hint: '正时流同时提高法师移速与火种运转速度，负密实则会让法师相位虚化隐身脱离仇恨。'
        },
        step5: {
            title: '第五课 · 顺角偶数回环与战斗傀儡',
            goal: '用高密实核叠加属性再以正生灭活化成自主战斗傀儡，尾部以空行顺角无缝回环连发。',
            hint: '直接左60 与 直接右60 均为空行，回环最后一步直行顺角汇入主线正好零误差对齐两步步序。'
        }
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
    manualTitle: '定長轉角法典',
    tutorialBtn: '新手引導',
    tutorialTitle: '新手引導',
    tutorialPrev: '上一步',
    tutorialNext: '下一步',
    tutorialLoad: '載入本課範例',
    tutorialSkip: '關閉引導',
    tutorialDone: '引導完成',
    tutorialDoneDesc: '已掌握定長兩步指令流、六維魔能物理、撥道分叉與精確造物編排，現在去戰場自由構築吧。',
    closeBtn: '關閉',
    muteOn: '音效開',
    muteOff: '靜音中',
    sparks: '火種',
    shield: '護盾',
    score: '擊破',
    cores: '造物',
    mana: '魔力',
    focus: '焦點',
    spellPlaceholder: '輸入法術名稱',
    edgesLabel: '折線',
    bindKeyPrefix: '熱鍵',
    pressAnyKey: '請按新鍵',
    spaceKey: '空白鍵',
    stack: '堆疊',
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
    drawerTitle: '兩步指令',
    clearGuideBtn: '取消描紅',
    guideActivePrefix: '目前描紅',
    loadRecipeBtn: '載入目前槽位',
    defaultQ: '熾焰貫通死光',
    defaultW: '感電雷暴黑洞',
    defaultE: '活化寒冰傀儡',
    defaultR: '極速癒合閃盾',
    focusKinds: {
        wizard: '法師',
        core: '魔力核',
        enemy: '敵人'
    },
    categories: {
        entity: '實體焦點',
        physics: '六維物理',
        sensor: '通用傳感',
        logic: '撥道算術'
    }
}
const EN: Translation = {
    title: 'StarHex',
    brand: 'STARHEX',
    autoOption: 'Auto · English',
    modePrep: 'Workshop',
    modeCombat: 'Arena',
    manualBtn: 'Codex',
    manualTitle: '2-Step RISC Codex',
    tutorialBtn: 'Tutorial',
    tutorialTitle: 'Interactive Guide',
    tutorialPrev: 'Prev',
    tutorialNext: 'Next',
    tutorialLoad: 'Load Lesson Spell',
    tutorialSkip: 'Close Guide',
    tutorialDone: 'Guide Complete',
    tutorialDoneDesc: 'You have mastered 2-step RISC instruction streams, six-dimensional physics, steering tickets, and multi-core orchestration.',
    closeBtn: 'Close',
    muteOn: 'Audio On',
    muteOff: 'Muted',
    hp: 'HP',
    sparks: 'Sparks',
    shield: 'Shield',
    score: 'Score',
    cores: 'Cores',
    mana: 'Mana',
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
    drawerTitle: '2-Step Ops',
    clearGuideBtn: 'Hide Guide',
    guideActivePrefix: 'Guide',
    loadRecipeBtn: 'Load Into Slot',
    canvasHint: 'Every 2 steps execute one opcode, F-F F-L F-R act as silent routing NOPs, zero head or tail wires needed, click Start again to rotate heading',
    arenaTip: 'Move with WASD, aim with mouse, toggle spells with hotkeys, combine Force Heat Charge Density Vital and Time for full Magicka emergence',
    defaultQ: 'Thermal Beam',
    defaultW: 'Arc Vortex',
    defaultE: 'Frost Golem',
    defaultR: 'Haste Heal Dash',
    turnNames: {
        F: 'F',
        L: 'L60',
        R: 'R60',
        SL: 'L120',
        SR: 'R120'
    },
    focusKinds: {
        wizard: 'Wizard',
        core: 'Core',
        enemy: 'Enemy'
    },
    categories: {
        entity: 'Entity',
        physics: 'Physics',
        sensor: 'Sensor',
        logic: 'Control'
    },
    glyphs: {
        ENT_CORE: { name: 'Core', short: 'COR', desc: 'L60 then L60, conjures a mana core at focus with parent fallback and impact residue' },
        ENT_RELEASE: { name: 'Release', short: 'REL', desc: 'R60 then R60, detonates energy when non-negative, collapses into a gravity black hole vortex when negative' },
        ENT_FOCUS: { name: 'Focus', short: 'FOC', desc: 'L60 then R60, empty or 0 returns to wizard, positive targets exact core ID, -1 targets nearest enemy, lower targets nearest core' },
        PHY_FORCE: { name: 'Force', short: 'FRC', desc: 'L120 then R120, pushes focus, collapses low-density fast cores into piercing lasers, teleports on wizard' },
        PHY_HEAT: { name: 'Heat', short: 'HET', desc: 'L60 then R120, shifts focus temperature, positive burns and boils, negative chills and freezes brittle' },
        PHY_CHARGE: { name: 'Charge', short: 'CHG', desc: 'R120 then L120, injects electric charge triggering multi-hop chain lightning across conductive media' },
        PHY_SOLID: { name: 'Density', short: 'DEN', desc: 'R60 then L120, negative phases invisible or ghostly, mid becomes conductive liquid, high forms boulders shields and walls' },
        PHY_VITAL: { name: 'Vital', short: 'VIT', desc: 'L120 then L60, positive heals purifies animates solid cores into autonomous golems or charms foes, negative fires arcane death energy' },
        PHY_TIME: { name: 'Time', short: 'TIM', desc: 'R120 then R60, positive grants haste to movement and sparks, negative deploys time-dilation slow fields' },
        SEN_ANGLE: { name: 'Angle', short: 'ANG', desc: 'L120 then R60, empty or 0 pushes nearest enemy angle, positive pushes mouse aim angle, negative pushes angle back to wizard' },
        SEN_TOUCH: { name: 'Contact', short: 'TCH', desc: 'L60 then L120, reads and clears recent collision count on focus' },
        SEN_SCAN: { name: 'Scan', short: 'SCN', desc: 'R120 then L60, 0 reads vitality, 1 enemy dist, 2 nearby count, 3 exact core ID handle, 4 wizard move angle' },
        CTL_LEFT: { name: 'Steer L', short: 'SL', desc: 'L60 then F, arms a one-shot left steering ticket overriding the next multi-way junction' },
        CTL_RIGHT: { name: 'Steer R', short: 'SR', desc: 'R60 then F, arms a one-shot right steering ticket overriding the next multi-way junction' },
        OP_PUSH: { name: 'Push 1', short: '1', desc: 'L120 then F, pushes 1 onto the stack' },
        OP_ADD: { name: 'Add', short: '+', desc: 'R60 then L60, adds top two stack values' },
        OP_SUB: { name: 'Sub', short: '-', desc: 'R120 then F, subtracts top two values or negates a single value' },
        OP_MUL: { name: 'Mul Half', short: 'x', desc: 'F then L120, multiplies top two values or halves a single value for easy fractional angles' },
        OP_DUP: { name: 'Dup', short: 'DUP', desc: 'F then R120, duplicates top stack value' },
        OP_MEM: { name: 'Memory', short: 'MEM', desc: 'R60 then R120, non-negative reads slot, negative writes next value into slot' },
        OP_SWAP: { name: 'Swap', short: 'SWP', desc: 'L120 then L120, swaps top two stack values' },
        OP_POP: { name: 'Pop', short: 'POP', desc: 'R120 then R120, discards top stack value' }
    },
    tutorials: {
        step1: {
            title: 'Lesson 1 · 2-Step RISC Laser',
            goal: 'Chain Core, Heat, and two Force opcodes back-to-back with zero filler wires to fire a piercing thermal beam.',
            hint: 'Every 2 steps execute one command. Two Force pulses collapse a zero-density core into an instant beam.'
        },
        step2: {
            title: 'Lesson 2 · Steering Tickets & Forks',
            goal: 'Use Steer Left or symmetric Y-forks to reroute sparks dynamically after previous trajectory events.',
            hint: 'Steer Left and Steer Right override even straight-through junctions once, then reset automatically.'
        },
        step3: {
            title: 'Lesson 3 · Chain Lightning & Vortex',
            goal: 'Charge a liquid core for multi-hop chain arcs, then push -1 before Release to collapse a gravity vortex.',
            hint: 'Negative Release creates an inward black hole pulling enemies and cores together.'
        },
        step4: {
            title: 'Lesson 4 · Heal, Haste & Shield',
            goal: 'Keep focus on the wizard and combine Vital, Time, and Density for healing, haste, and shields.',
            hint: 'Positive Time boosts both movement and spark cadence; negative Density phases you invisible.'
        },
        step5: {
            title: 'Lesson 5 · Parity Loops & Golems',
            goal: 'Animate a dense elemental core with Vital into a fighting golem and loop seamlessly via F-L or F-R merges.',
            hint: 'A straight approach merging at 60 degrees forms an F-L or F-R NOP, preserving exact 2-step alignment.'
        }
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
    manualTitle: '定長転角法典',
    tutorialBtn: 'チュートリアル',
    tutorialTitle: '入門ガイド',
    tutorialPrev: '戻る',
    tutorialNext: '次へ',
    tutorialLoad: '見本を読込',
    tutorialSkip: '閉じる',
    closeBtn: '閉じる',
    muteOn: '音あり',
    muteOff: '消音中',
    hp: '体力',
    sparks: '火種',
    shield: '盾',
    score: '撃破',
    cores: '核',
    mana: '魔力',
    focus: '焦点',
    turnNames: {
        F: '直',
        L: '左60',
        R: '右60',
        SL: '左120',
        SR: '右120'
    },
    focusKinds: {
        wizard: '術者',
        core: '魔力核',
        enemy: '敵'
    },
    categories: {
        entity: '実体焦点',
        physics: '六維物理',
        sensor: '汎用感知',
        logic: '制御算数'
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
    manualTitle: '정장 회전각 법전',
    tutorialBtn: '튜토리얼',
    tutorialTitle: '초보자 가이드',
    tutorialPrev: '이전',
    tutorialNext: '다음',
    tutorialLoad: '예제 불러오기',
    tutorialSkip: '닫기',
    closeBtn: '닫기',
    muteOn: '소리 켜짐',
    muteOff: '음소거',
    hp: '체력',
    sparks: '불씨',
    shield: '보호막',
    score: '격파',
    cores: '핵',
    mana: '마나',
    focus: '초점',
    turnNames: {
        F: '직',
        L: '좌60',
        R: '우60',
        SL: '좌120',
        SR: '우120'
    },
    focusKinds: {
        wizard: '마법사',
        core: '마력핵',
        enemy: '적'
    },
    categories: {
        entity: '실체 초점',
        physics: '육차원 물리',
        sensor: '범용 감지',
        logic: '제어 산술'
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
    manualTitle: 'Códice RISC 2-Pasos',
    tutorialBtn: 'Tutorial',
    tutorialTitle: 'Guía Interactiva',
    tutorialPrev: 'Anterior',
    tutorialNext: 'Siguiente',
    tutorialLoad: 'Cargar Ejemplo',
    tutorialSkip: 'Cerrar',
    closeBtn: 'Cerrar',
    muteOn: 'Audio Sí',
    muteOff: 'Silencio',
    hp: 'Vida',
    sparks: 'Chispas',
    shield: 'Escudo',
    score: 'Puntos',
    cores: 'Núcleos',
    mana: 'Maná',
    focus: 'Foco',
    turnNames: {
        F: 'R',
        L: 'I60',
        R: 'D60',
        SL: 'I120',
        SR: 'D120'
    },
    focusKinds: {
        wizard: 'Mago',
        core: 'Núcleo',
        enemy: 'Enemigo'
    },
    categories: {
        entity: 'Entidad',
        physics: 'Física',
        sensor: 'Sensor',
        logic: 'Control'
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
export type TextKey = Exclude<keyof Translation, 'categories' | 'focusKinds' | 'glyphs' | 'tutorials' | 'turnNames'>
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
export function tTutorial(id: TutorialStepId): TutorialText {
    return DICT[currentLang].tutorials[id]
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
