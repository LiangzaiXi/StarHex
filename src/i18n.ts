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
    manualTitle: '转角物理法典',
    tutorialBtn: '新手引导',
    tutorialTitle: '新手引导',
    tutorialPrev: '上一步',
    tutorialNext: '下一步',
    tutorialLoad: '载入本课范例',
    tutorialSkip: '关闭引导',
    tutorialDone: '引导完成',
    tutorialDoneDesc: '已掌握火种选路规则、相对转角词法、对称分叉与物理耦合，现在去战场自由实验吧。',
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
    codePlaceholder: '粘贴 STAR7 代码导入',
    exportBtn: '复制代码',
    importBtn: '导入',
    copied: '已复制',
    invalidCode: '代码无效',
    unnamed: '未命名',
    importedSpell: '导入法术',
    enterCombatBtn: '进入战场',
    backPrepBtn: '返回工坊',
    restartBattleBtn: '重开',
    drawerTitle: '折线描红',
    clearGuideBtn: '取消描红',
    guideActivePrefix: '当前描红',
    loadRecipeBtn: '载入当前槽位',
    canvasHint: '左键画折线，火种按最小偏角前进且永不重复走边，直行自动断词执行，对称分叉自动按栈顶拐弯，起点工具重点起点可改朝向',
    arenaTip: 'WASD 移动，鼠标瞄准，按热键开关单火种折线星阵，靠热能、电荷、密实与推力触发五大物理耦合反应',
    defaultQ: '寻敌爆裂火球',
    defaultW: '液态感电雷核',
    defaultE: '极寒脆裂重锤',
    defaultR: '固形护盾闪现',
    turnNames: {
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
        physics: '物理算子',
        sensor: '通用感知',
        logic: '逻辑算术'
    },
    glyphs: {
        ENT_CORE: { name: '凝核', short: '核', desc: '连续左60再左60后直行，在当前焦点旁凝聚魔力核并切焦过去' },
        ENT_RELEASE: { name: '释放', short: '放', desc: '连续右60再右60后直行，引爆当前焦点的热能、电荷与能量并解体' },
        ENT_FOCUS: { name: '选焦', short: '焦', desc: '左60接右60后直行，栈顶正数或栈空锁最近敌人，负数锁最近魔力核，0 回法师' },
        ENT_HOME: { name: '归位', short: '归', desc: '右60接左60后直行，立刻将当前焦点切回法师自身' },
        PHY_FORCE: { name: '推力', short: '推', desc: '左120接右120后直行，向当前焦点施加动量，焦点在法师身上即闪现' },
        PHY_CHARGE: { name: '电荷', short: '电', desc: '右120接左120锯齿折线，向焦点注入电荷，电势差过线自动劈出分叉闪电' },
        PHY_HEAT: { name: '热能', short: '热', desc: '左60接右120后直行，按栈顶值增减焦点温度，栈空默认升温，负值降温冻结' },
        PHY_SOLID: { name: '密实', short: '密', desc: '右60接左120后直行，提高焦点密实度，中密呈导电液态，高密挡弹或凝护盾' },
        SEN_ANGLE: { name: '目标角', short: '角', desc: '左120接右60后直行，以当前焦点为中心把最近敌人方向压入堆栈' },
        SEN_DIST: { name: '目标距', short: '距', desc: '右120接左60后直行，以当前焦点为中心把最近敌人距离压入堆栈' },
        SEN_TOUCH: { name: '接触度', short: '触', desc: '左60接左120后直行，读取当前焦点刚发生的碰撞或受击次数并清零' },
        SEN_LIFE: { name: '存续度', short: '存', desc: '右60接右120后直行，读取当前焦点的生命值或魔力核剩余时间' },
        SEN_COUNT: { name: '周围数', short: '群', desc: '左120接左60后直行，读取当前焦点周围十米内的敌人数量' },
        OP_PUSH: { name: '压入 1', short: '1', desc: '单次左120后直行，向堆栈顶部压入数字 1' },
        OP_POP: { name: '丢弃', short: '弃', desc: '单次右120后直行，弹出并丢弃堆栈顶部的数值' },
        OP_SUB: { name: '相减', short: '-', desc: '右120接右60后直行，弹出两数相减，仅剩一数时直接取反得到负数' },
        OP_ADD: { name: '相加', short: '+', desc: '左60接右60再左60后直行，弹出顶部两数相加并压回结果' },
        OP_MUL: { name: '相乘', short: '×', desc: '右60接左60再右60后直行，弹出顶部两数相乘并压回结果' },
        OP_DUP: { name: '复制', short: '复', desc: '左60接左60再右60后直行，复制堆栈顶部的数值再压入一次' },
        OP_SWAP: { name: '交换', short: '换', desc: '右60接右60再左60后直行，交换堆栈顶部两个数值的位置' },
        OP_MEM: { name: '记忆', short: '记', desc: '连续三次左60后直行，栈顶大于等于 0 读取记忆槽，小于 0 写入下一个数' }
    },
    tutorials: {
        step1: {
            title: '第一课 · 用转角折线发出火球',
            goal: '画出凝核、热能、推力三段折线，中间用至少一条直边隔开，点击试运行发射第一颗火球。',
            hint: '火种走过连续转向后再走一条直边就会执行指令，单个 60 度弯只是普通导线，不会误触任何法术。'
        },
        step2: {
            title: '第二课 · 对称分叉做命中引爆',
            goal: '推出火核后读取接触度，在 Y 字对称分叉口让大于 0 走左枝释放引爆、小于等于 0 走右枝继续巡检。',
            hint: '路口没有直行边且左右偏角相等时，就是天然的条件分支，大于 0 走左侧实线，小于等于 0 走右侧虚线。'
        },
        step3: {
            title: '第三课 · 物理耦合与锯齿雷核',
            goal: '用凝核接密实进入液态，再画右120接左120的锯齿闪电注入电荷，触发自由度导通。',
            hint: '液态与炽热火焰都会让空间电导率翻倍，大幅拉长自动放电距离，而冻结成固态冰后会变为绝缘体。'
        },
        step4: {
            title: '第四课 · 焦点归位与护盾闪现',
            goal: '把焦点留在法师自身，用右60接左120施加密实护盾，再用左120接右120触发推力闪现。',
            hint: '所有物理算子都作用于当前焦点，焦点在法师身上时密实会凝聚护盾，推力会让法师顺着移动方向瞬移。'
        },
        step5: {
            title: '第五课 · 顺角汇入实现自动循环',
            goal: '把尾部导线以 60 度顺角斜插回主干直线上，无需任何特殊符文即可构成单向循环连发阵。',
            hint: '火种永远遵循最小偏角优先，主线直行不会拐进 120 度侧枝，而侧枝回来时只偏 60 度就会顺滑汇入主路。'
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
    manualTitle: '轉角物理法典',
    tutorialBtn: '新手引導',
    tutorialTitle: '新手引導',
    tutorialPrev: '上一步',
    tutorialNext: '下一步',
    tutorialLoad: '載入本課範例',
    tutorialSkip: '關閉引導',
    tutorialDone: '引導完成',
    tutorialDoneDesc: '已掌握火種選路規則、相對轉角詞法、對稱分叉與物理耦合，現在去戰場自由實驗吧。',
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
    codePlaceholder: '貼上 STAR7 代碼匯入',
    exportBtn: '複製代碼',
    importBtn: '匯入',
    copied: '已複製',
    invalidCode: '代碼無效',
    importedSpell: '匯入法術',
    enterCombatBtn: '進入戰場',
    backPrepBtn: '返回工坊',
    restartBattleBtn: '重開',
    drawerTitle: '折線描紅',
    clearGuideBtn: '取消描紅',
    guideActivePrefix: '目前描紅',
    loadRecipeBtn: '載入目前槽位',
    defaultQ: '尋敵爆裂火球',
    defaultW: '液態感電雷核',
    defaultE: '極寒脆裂重錘',
    defaultR: '固形護盾閃現',
    focusKinds: {
        wizard: '法師',
        core: '魔力核',
        enemy: '敵人'
    },
    categories: {
        entity: '實體焦點',
        physics: '物理算子',
        sensor: '通用感知',
        logic: '邏輯算術'
    }
}
const EN: Translation = {
    title: 'StarHex',
    brand: 'STARHEX',
    autoOption: 'Auto · English',
    modePrep: 'Workshop',
    modeCombat: 'Arena',
    manualBtn: 'Codex',
    manualTitle: 'Turn-Lexicon Codex',
    tutorialBtn: 'Tutorial',
    tutorialTitle: 'Interactive Guide',
    tutorialPrev: 'Prev',
    tutorialNext: 'Next',
    tutorialLoad: 'Load Lesson Spell',
    tutorialSkip: 'Close Guide',
    tutorialDone: 'Guide Complete',
    tutorialDoneDesc: 'You have mastered turn-based routing, relative turn lexicon, symmetric forks, and physics coupling.',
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
    edgesLabel: 'Turns',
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
    codePlaceholder: 'Paste STAR7 code',
    exportBtn: 'Copy',
    importBtn: 'Import',
    copied: 'Copied',
    invalidCode: 'Invalid code',
    unnamed: 'Unnamed',
    importedSpell: 'Imported',
    enterCombatBtn: 'Fight',
    backPrepBtn: 'Workshop',
    restartBattleBtn: 'Restart',
    drawerTitle: 'Motifs',
    clearGuideBtn: 'Hide Guide',
    guideActivePrefix: 'Guide',
    loadRecipeBtn: 'Load Into Slot',
    canvasHint: 'Drag polylines, sparks follow minimal turn angle without repeating edges, straight segments commit motifs, Y-forks branch by stack top, click Start again to rotate launch direction',
    arenaTip: 'Move with WASD, aim with mouse, toggle single-spark turn spells with hotkeys, combine heat, charge, density, and force for emergent reactions',
    defaultQ: 'Seeker Fire Core',
    defaultW: 'Liquid Arc Core',
    defaultE: 'Cryo Shatter Ram',
    defaultR: 'Solid Dash Guard',
    turnNames: {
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
        logic: 'Logic'
    },
    glyphs: {
        ENT_CORE: { name: 'Core', short: 'COR', desc: 'L60 then L60 followed by straight, conjures a mana core and switches focus to it' },
        ENT_RELEASE: { name: 'Release', short: 'REL', desc: 'R60 then R60 followed by straight, detonates stored energy from current focus' },
        ENT_FOCUS: { name: 'Focus', short: 'FOC', desc: 'L60 then R60 followed by straight, positive or empty targets enemy, negative targets core, 0 returns to wizard' },
        ENT_HOME: { name: 'Return', short: 'HOM', desc: 'R60 then L60 followed by straight, resets focus immediately back to wizard' },
        PHY_FORCE: { name: 'Force', short: 'FRC', desc: 'L120 then R120 followed by straight, pushes focus using stack angle or aim, dashes on wizard' },
        PHY_CHARGE: { name: 'Charge', short: 'CHG', desc: 'R120 then L120 zigzag, injects charge that arcs automatically when potential difference exceeds threshold' },
        PHY_HEAT: { name: 'Heat', short: 'HET', desc: 'L60 then R120 followed by straight, changes focus temperature by stack top, defaults to heating' },
        PHY_SOLID: { name: 'Density', short: 'DEN', desc: 'R60 then L120 followed by straight, raises density into conductive liquid, solid barrier, or wizard shield' },
        SEN_ANGLE: { name: 'Target Angle', short: 'ANG', desc: 'L120 then R60 followed by straight, pushes angle to nearest enemy from focus' },
        SEN_DIST: { name: 'Target Dist', short: 'DST', desc: 'R120 then L60 followed by straight, pushes distance to nearest enemy from focus' },
        SEN_TOUCH: { name: 'Contact', short: 'TCH', desc: 'L60 then L120 followed by straight, reads and clears recent collision count on focus' },
        SEN_LIFE: { name: 'Vitality', short: 'VIT', desc: 'R60 then R120 followed by straight, pushes remaining vitality or lifetime of focus' },
        SEN_COUNT: { name: 'Nearby', short: 'CNT', desc: 'L120 then L60 followed by straight, pushes enemy count within 10 meters of focus' },
        OP_PUSH: { name: 'Push 1', short: '1', desc: 'Single L120 followed by straight, pushes 1 onto the stack' },
        OP_POP: { name: 'Discard', short: 'POP', desc: 'Single R120 followed by straight, discards the top stack value' },
        OP_SUB: { name: 'Subtract', short: '-', desc: 'R120 then R60 followed by straight, subtracts top two values or negates a single value' },
        OP_ADD: { name: 'Add', short: '+', desc: 'L60 R60 L60 followed by straight, adds top two stack values' },
        OP_MUL: { name: 'Multiply', short: 'x', desc: 'R60 L60 R60 followed by straight, multiplies top two stack values' },
        OP_DUP: { name: 'Duplicate', short: 'DUP', desc: 'L60 L60 R60 followed by straight, duplicates the top stack value' },
        OP_SWAP: { name: 'Swap', short: 'SWP', desc: 'R60 R60 L60 followed by straight, swaps top two stack values' },
        OP_MEM: { name: 'Memory', short: 'MEM', desc: 'Three L60 turns followed by straight, non-negative reads slot, negative writes next value' }
    },
    tutorials: {
        step1: {
            title: 'Lesson 1 · Cast with Turn Motifs',
            goal: 'Chain Core, Heat, and Force polylines separated by straight segments, then click Run.',
            hint: 'A straight segment commits the buffered turn sequence. A single 60 degree bend acts purely as routing wire.'
        },
        step2: {
            title: 'Lesson 2 · Symmetric Fork Detonator',
            goal: 'Poll Contact after launch and branch at a symmetric Y-fork into Release when stack top exceeds 0.',
            hint: 'Any junction with no straight exit and equal left-right turn angles pops the stack: positive takes left solid, else right dashed.'
        },
        step3: {
            title: 'Lesson 3 · Liquid Zigzag Lightning',
            goal: 'Combine Core, Density, and the R120-L120 Charge zigzag to stretch lightning discharge range.',
            hint: 'Liquid cores and hot plasma double conductivity, while frozen ice becomes an insulator.'
        },
        step4: {
            title: 'Lesson 4 · Self Focus Defense',
            goal: 'Focus the wizard and apply Density for a shield and Force to dash rapidly.',
            hint: 'Operators act on whoever is focused. On the wizard, Density creates shields and Force dashes.'
        },
        step5: {
            title: 'Lesson 5 · Smooth Merge Loops',
            goal: 'Merge a return wire into a straight main line at a 60 degree angle to create a one-way loop.',
            hint: 'Minimal turn priority means straight main flow ignores 120 degree side branches, while returning sparks merge smoothly at 60 degrees.'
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
    manualTitle: '転角物理法典',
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
        physics: '物理演算',
        sensor: '汎用感知',
        logic: '論理算数'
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
    manualTitle: '회전각 물리 법전',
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
        physics: '물리 연산',
        sensor: '범용 감지',
        logic: '논리 산술'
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
    manualTitle: 'Códice de Giros',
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
        logic: 'Lógica'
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
