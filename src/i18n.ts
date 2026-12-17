import type { FocusKind, GlyphCategory, GlyphId, TutorialStepId } from './types'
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
    manualTitle: '物理法典',
    tutorialBtn: '新手引导',
    tutorialTitle: '新手引导',
    tutorialPrev: '上一步',
    tutorialNext: '下一步',
    tutorialLoad: '载入本课范例',
    tutorialSkip: '关闭引导',
    tutorialDone: '引导完成',
    tutorialDoneDesc: '已掌握焦点、物理维度、耦合反应与单火种循环，现在去战场自由实验吧。',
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
    edgesLabel: '边数',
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
    codePlaceholder: '粘贴 STAR6 代码导入',
    exportBtn: '复制代码',
    importBtn: '导入',
    copied: '已复制',
    invalidCode: '代码无效',
    unnamed: '未命名',
    importedSpell: '导入法术',
    enterCombatBtn: '进入战场',
    backPrepBtn: '返回工坊',
    restartBattleBtn: '重开',
    drawerTitle: '图形描红',
    clearGuideBtn: '取消描红',
    guideActivePrefix: '当前描红',
    loadRecipeBtn: '载入当前槽位',
    canvasHint: '左键连线，交叉口火种惯性直行不分裂，按 R 旋转描红，用单向与条件门控制回路',
    arenaTip: 'WASD 移动，鼠标瞄准，按热键开关单火种星阵，靠温度、电荷、密实与推力触发物理耦合反应',
    defaultQ: '寻敌爆裂火球',
    defaultW: '液态感电雷核',
    defaultE: '极寒脆裂重锤',
    defaultR: '固形护盾闪现',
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
        ENT_CORE: { name: '凝核', short: '核', desc: '在当前焦点旁凝聚一颗魔力核并将焦点切过去，画越大初始能量与半径越大' },
        ENT_RELEASE: { name: '释放', short: '放', desc: '将当前焦点的热能、电荷与残余能量瞬间炸开并解体，画越大爆发半径越大' },
        ENT_FOCUS: { name: '选焦', short: '焦', desc: '按栈顶值切换焦点，正数或栈空锁定最近敌人，负数锁定最近魔力核，0 切回法师' },
        ENT_HOME: { name: '归位', short: '归', desc: '立刻将当前焦点切回法师自身' },
        PHY_FORCE: { name: '推力', short: '推', desc: '向当前焦点施加动量推力，栈顶有值则按该角度推送，在法师身上可瞬间闪现' },
        PHY_HEAT: { name: '热能', short: '热', desc: '按栈顶值增减焦点温度，栈空默认加热，正值灼烧汽化，负值减速冻结' },
        PHY_CHARGE: { name: '电荷', short: '电', desc: '按栈顶值向焦点注入正负电荷，栈空默认加正电，电势差过线自动劈出分叉闪电' },
        PHY_SOLID: { name: '密实', short: '密', desc: '按栈顶值增减焦点密实度，中密呈导电液态，高密呈挡弹固态，在法师身上增加护盾' },
        SEN_ANGLE: { name: '目标角', short: '角', desc: '以当前焦点为中心，把指向最近敌人的角度压入堆栈' },
        SEN_DIST: { name: '目标距', short: '距', desc: '以当前焦点为中心，把到最近敌人的距离压入堆栈' },
        SEN_LIFE: { name: '存续度', short: '存', desc: '读取当前焦点的生命值或魔力核剩余存续时间并压入堆栈，已消散为 0' },
        SEN_TOUCH: { name: '接触度', short: '触', desc: '读取当前焦点刚刚发生的碰撞或受击次数并压入堆栈，读后自动清零' },
        SEN_COUNT: { name: '周围数', short: '群', desc: '以当前焦点为中心，把周围十米内的敌人数量压入堆栈' },
        OP_DIODE: { name: '单向', short: '单', desc: '火种只能从凹口进、从尖端出，逆向撞击尖端会被拦截，用于确定循环方向' },
        OP_GATE: { name: '条件门', short: '判', desc: '弹出栈顶数值，大于 0 走直行实线出口，小于等于 0 走斜向虚线出口' },
        OP_PUSH: { name: '压入 1', short: '1', desc: '向堆栈顶部压入数字 1' },
        OP_DUP: { name: '复制', short: '复', desc: '复制堆栈顶部的数值再压入一次' },
        OP_SWAP: { name: '交换', short: '换', desc: '交换堆栈顶部两个数值的位置' },
        OP_ADD: { name: '相加', short: '+', desc: '弹出顶部两个数值相加并压回结果' },
        OP_SUB: { name: '相减', short: '-', desc: '弹出顶部两个数值相减，仅剩一个数时直接取反' },
        OP_MUL: { name: '相乘', short: '×', desc: '弹出顶部两个数值相乘并压回结果' },
        OP_POP: { name: '丢弃', short: '弃', desc: '弹出并丢弃堆栈顶部的数值' },
        OP_MEM: { name: '记忆', short: '记', desc: '弹出顶部数值作地址，大于等于 0 读取该槽，小于 0 将下一个数写入对应正地址' }
    },
    tutorials: {
        step1: {
            title: '第一课 · 凝核与推出火球',
            goal: '画出凝核、热能、推力并用线连通，点击试运行完成第一发基础火球。',
            hint: '先画凝核生成魔力核并自动聚焦，接着经过热能升温，最后经过推力将其朝瞄准方向发射出去。'
        },
        step2: {
            title: '第二课 · 巡检碰触并引爆',
            goal: '在飞出的魔力核后接上接触感知、条件门与释放，构建单火种命中引爆。',
            hint: '火种不分裂，自己绕环反复读取焦点的接触度，大于 0 时通过条件门触发释放引爆，再归位回到起点。'
        },
        step3: {
            title: '第三课 · 物理耦合反应',
            goal: '组合密实与电荷，或组合热能与极寒，亲眼触发自由度导电与相变爆发。',
            hint: '给魔力核注入一次密实进入液态后，再注电荷会大幅拓宽闪电击穿距离；注入负热能配合高密重击可触发脆裂碎冰。'
        },
        step4: {
            title: '第四课 · 焦点归位与自身操控',
            goal: '用归位保持焦点在法师身上，施加密实护盾与推力闪现。',
            hint: '所有物理算子都作用于当前焦点，焦点在法师自己身上时，密实会凝聚护盾，推力会让法师瞬间冲刺位移。'
        },
        step5: {
            title: '第五课 · 单火种循环与算术',
            goal: '用单向、压入 1 与算术符文搭建闭环，在战场用单颗火种驱动连续技能。',
            hint: '交叉口火种只会惯性直行，用单向锁定回路流向，用压入 1 搭配相减即可得到负数实现制冷或拉扯。'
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
    manualTitle: '物理法典',
    tutorialBtn: '新手引導',
    tutorialTitle: '新手引導',
    tutorialPrev: '上一步',
    tutorialNext: '下一步',
    tutorialLoad: '載入本課範例',
    tutorialSkip: '關閉引導',
    tutorialDone: '引導完成',
    tutorialDoneDesc: '已掌握焦點、物理維度、耦合反應與單火種循環，現在去戰場自由實驗吧。',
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
    edgesLabel: '邊數',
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
    codePlaceholder: '貼上 STAR6 代碼匯入',
    exportBtn: '複製代碼',
    importBtn: '匯入',
    copied: '已複製',
    invalidCode: '代碼無效',
    importedSpell: '匯入法術',
    enterCombatBtn: '進入戰場',
    backPrepBtn: '返回工坊',
    restartBattleBtn: '重開',
    drawerTitle: '圖形描紅',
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
    manualTitle: 'Physics Codex',
    tutorialBtn: 'Tutorial',
    tutorialTitle: 'Interactive Guide',
    tutorialPrev: 'Prev',
    tutorialNext: 'Next',
    tutorialLoad: 'Load Lesson Spell',
    tutorialSkip: 'Close Guide',
    tutorialDone: 'Guide Complete',
    tutorialDoneDesc: 'You have mastered focus, physics operators, emergent coupling, and single-spark loops. Enter the arena and experiment.',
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
    edgesLabel: 'Edges',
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
    codePlaceholder: 'Paste STAR6 code',
    exportBtn: 'Copy',
    importBtn: 'Import',
    copied: 'Copied',
    invalidCode: 'Invalid code',
    unnamed: 'Unnamed',
    importedSpell: 'Imported',
    enterCombatBtn: 'Fight',
    backPrepBtn: 'Workshop',
    restartBattleBtn: 'Restart',
    drawerTitle: 'Shapes',
    clearGuideBtn: 'Hide Guide',
    guideActivePrefix: 'Guide',
    loadRecipeBtn: 'Load Into Slot',
    canvasHint: 'Drag to draw lines, sparks go straight across junctions without splitting, press R to rotate guide, use One-Way and Gate for loops',
    arenaTip: 'Move with WASD, aim with mouse, toggle single-spark spells with hotkeys, combine heat, charge, density, and force for emergent reactions',
    defaultQ: 'Seeker Fire Core',
    defaultW: 'Liquid Arc Core',
    defaultE: 'Cryo Shatter Ram',
    defaultR: 'Solid Dash Guard',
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
        ENT_CORE: { name: 'Core', short: 'COR', desc: 'Conjures a mana core near current focus and switches focus to it, larger size boosts energy and radius' },
        ENT_RELEASE: { name: 'Release', short: 'REL', desc: 'Detonates stored heat, charge, and energy from current focus into a blast wave, larger size widens blast' },
        ENT_FOCUS: { name: 'Focus', short: 'FOC', desc: 'Switches focus using stack top, positive or empty targets nearest enemy, negative targets nearest core, 0 returns to wizard' },
        ENT_HOME: { name: 'Return', short: 'HOM', desc: 'Resets current focus immediately back to the wizard' },
        PHY_FORCE: { name: 'Force', short: 'FRC', desc: 'Applies directional impulse to current focus using stack angle or aim, dashes when focused on wizard' },
        PHY_HEAT: { name: 'Heat', short: 'HET', desc: 'Changes focus temperature by stack value, defaults to positive heating, negative values chill and freeze' },
        PHY_CHARGE: { name: 'Charge', short: 'CHG', desc: 'Injects electric charge into focus, large potential differences discharge branching lightning arcs automatically' },
        PHY_SOLID: { name: 'Density', short: 'DEN', desc: 'Adjusts focus density, mid density becomes conductive liquid, high density forms solid barrier or wizard shield' },
        SEN_ANGLE: { name: 'Target Angle', short: 'ANG', desc: 'Pushes direction from current focus to nearest enemy onto the stack' },
        SEN_DIST: { name: 'Target Dist', short: 'DST', desc: 'Pushes distance from current focus to nearest enemy onto the stack' },
        SEN_LIFE: { name: 'Vitality', short: 'VIT', desc: 'Pushes remaining vitality or lifetime of current focus onto the stack, 0 when expired' },
        SEN_TOUCH: { name: 'Contact', short: 'TCH', desc: 'Pushes recent collision or hit count of current focus onto the stack and clears the latch' },
        SEN_COUNT: { name: 'Nearby', short: 'CNT', desc: 'Pushes count of enemies within 10 meters of current focus onto the stack' },
        OP_DIODE: { name: 'One-Way', short: '1W', desc: 'Sparks enter the notch and exit the tip, blocked backwards to enforce loop direction' },
        OP_GATE: { name: 'Gate', short: 'IF', desc: 'Pops stack top, values above 0 take the straight solid exit, otherwise the angled dashed exit' },
        OP_PUSH: { name: 'Push 1', short: '1', desc: 'Pushes 1 onto the stack' },
        OP_DUP: { name: 'Duplicate', short: 'DUP', desc: 'Duplicates the top stack value' },
        OP_SWAP: { name: 'Swap', short: 'SWP', desc: 'Swaps the top two stack values' },
        OP_ADD: { name: 'Add', short: '+', desc: 'Pops and adds the top two stack values' },
        OP_SUB: { name: 'Subtract', short: '-', desc: 'Subtracts top two values, or negates when only one value exists' },
        OP_MUL: { name: 'Multiply', short: 'x', desc: 'Multiplies the top two stack values' },
        OP_POP: { name: 'Discard', short: 'POP', desc: 'Removes the top stack value' },
        OP_MEM: { name: 'Memory', short: 'MEM', desc: 'Pops address, 0 or above reads slot, negative writes next value into positive slot' }
    },
    tutorials: {
        step1: {
            title: 'Lesson 1 · Conjure and Launch',
            goal: 'Connect Core, Heat, and Force, then click Run to fire your first physical spell.',
            hint: 'Core spawns a mana orb and focuses it, Heat raises its temperature, and Force launches it toward your aim.'
        },
        step2: {
            title: 'Lesson 2 · Poll Contact to Detonate',
            goal: 'Loop over Contact and Gate after launch, then trigger Release on hit.',
            hint: 'With a single spark, poll Contact inside a loop and branch through Gate into Release when it strikes an enemy.'
        },
        step3: {
            title: 'Lesson 3 · Emergent Physics Coupling',
            goal: 'Combine Density with Charge or cold with Force to trigger conductivity and shatter.',
            hint: 'One Density turns a core into conductive liquid that extends lightning range; negative Heat plus heavy Force shatters frozen foes.'
        },
        step4: {
            title: 'Lesson 4 · Self Focus and Defense',
            goal: 'Use Return to focus the wizard, then apply Density for a shield or Force to dash.',
            hint: 'Operators act on whoever is focused. On the wizard, Density creates shields and Force dashes rapidly.'
        },
        step5: {
            title: 'Lesson 5 · Single-Spark Loops and Math',
            goal: 'Use One-Way, Push 1, and math glyphs to build self-sustaining cyclic spells.',
            hint: 'Sparks cross junctions straight without splitting. Place One-Way to steer loops and combine Push 1 with Subtract for negative values.'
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
    manualTitle: '物理法典',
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
    manualTitle: '물리 법전',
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
    manualTitle: 'Códice Físico',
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
export type TextKey = Exclude<keyof Translation, 'categories' | 'focusKinds' | 'glyphs' | 'tutorials'>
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
export function translateDefaultName(name: string, from: Lang, to: Lang): string {
    const keys: TextKey[] = ['defaultQ', 'defaultW', 'defaultE', 'defaultR', 'unnamed']
    for (const k of keys) {
        if (DICT[from][k] === name) {
            return DICT[to][k]
        }
    }
    return name
}
