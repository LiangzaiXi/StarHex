import type { FormType, FusionType, GlyphCategory, GlyphId } from './types'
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
    hp: string
    sparks: string
    shield: string
    score: string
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
    canvasHint: string
    arenaTip: string
    defaultQ: string
    defaultW: string
    defaultE: string
    defaultR: string
    categories: Record<GlyphCategory, string>
    fusions: Record<FusionType, string>
    forms: Record<FormType, string>
    glyphs: Record<GlyphId, GlyphText>
}
const ZH_CN: Translation = {
    title: '星咒 StarHex',
    brand: '星咒 STARHEX',
    autoOption: '自动 · 简体中文',
    modePrep: '工坊',
    modeCombat: '战场',
    manualBtn: '教学',
    manualTitle: '玩法教学',
    closeBtn: '关闭',
    hp: '生命',
    sparks: '火种',
    shield: '护盾',
    score: '击破',
    spellPlaceholder: '输入法术名称',
    ink: '墨水',
    edgesLabel: '边数',
    bindKeyPrefix: '热键',
    pressAnyKey: '请按新键',
    spaceKey: '空格',
    stack: '堆栈',
    pouch: '属性',
    lastAct: '效果',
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
    codePlaceholder: '粘贴 STAR5 代码导入',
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
    canvasHint: '左键连线，同一条边不会重复，按 R 旋转描红，起点会向所有连线发散，接单向图形可控制方向',
    arenaTip: 'WASD 或方向键移动，鼠标瞄准，按热键开关魔法，图形越大威力越高，连线越长间隔越久',
    defaultQ: '连发火弹',
    defaultW: '冰盾',
    defaultE: '感电瞬爆弹',
    defaultR: '沿途连爆弹',
    categories: {
        element: '元素',
        form: '形态',
        modifier: '强化',
        trigger: '触发',
        sensor: '感知',
        logic: '逻辑'
    },
    fusions: {
        fire: '火',
        ice: '冰',
        lightning: '雷',
        water: '水',
        wind: '风',
        earth: '土',
        arcane: '奥术',
        steam: '蒸汽',
        electro: '感电',
        frostbite: '冻结',
        lava: '熔岩',
        shatter: '碎裂',
        storm: '风暴'
    },
    forms: {
        bolt: '飞弹',
        beam: '光束',
        nova: '爆炸',
        chain: '连锁',
        shield: '护盾',
        trap: '法阵',
        dash: '闪现'
    },
    glyphs: {
        EL_FIRE: { name: '火', short: '火', desc: '附加火属性并点燃敌人，加水变蒸汽，加土变熔岩，加冰变碎裂' },
        EL_ICE: { name: '冰', short: '冰', desc: '附加冰属性并冻结敌人，加水延长冻结，加火变碎裂' },
        EL_LIGHTNING: { name: '雷', short: '雷', desc: '附加雷属性，加水变感电，打中潮湿敌人双倍伤害并跳电' },
        EL_WATER: { name: '水', short: '水', desc: '附加水属性并减速敌人，可与火、冰、雷组合出新效果' },
        EL_WIND: { name: '风', short: '风', desc: '附加风属性并扩大范围，与其他元素组合变成风暴' },
        EL_EARTH: { name: '土', short: '土', desc: '附加土属性并增强击退，配合护盾时改为召唤岩墙' },
        EL_ARCANE: { name: '奥术', short: '奥', desc: '提高本次法术伤害' },
        FORM_BOLT: { name: '飞弹', short: '弹', desc: '射出飞弹，画越大伤害和穿透越高，同一点画多个可扇形齐射' },
        FORM_SHIELD: { name: '护盾', short: '盾', desc: '获得护盾挡伤害，画越大一次给两层，带土属性改为召唤岩墙' },
        FORM_TRAP: { name: '法阵', short: '阵', desc: '在地面放一个持续伤害的区域，画越大范围越广' },
        FORM_CHAIN: { name: '连锁', short: '链', desc: '放出可在多名敌人之间弹跳的电弧' },
        FORM_BEAM: { name: '光束', short: '束', desc: '射出一条穿透敌人的直线光束，画越长伤害和范围越高' },
        FORM_NOVA: { name: '爆炸', short: '爆', desc: '在当前位置炸开一圈，画越大范围和伤害越高' },
        FORM_DASH: { name: '闪现', short: '闪', desc: '朝移动方向瞬移一段距离，在起点和终点造成伤害' },
        MOD_SPLIT: { name: '分裂', short: '分', desc: '用堆栈顶部的数字决定下一次发射数量，堆栈为空时默认 3 发' },
        MOD_PIERCE: { name: '穿透', short: '穿', desc: '用堆栈顶部的数字增加飞弹穿透次数，堆栈为空时默认穿透 2 次' },
        MOD_HOMING: { name: '追踪', short: '追', desc: '让下一次发射的飞弹自动追踪敌人' },
        MOD_AMP: { name: '增幅', short: '增', desc: '用堆栈顶部的数字放大下一次伤害，堆栈为空时默认 2 倍' },
        TRG_HIT: { name: '命中触发', short: '中', desc: '飞弹打中敌人后启动后面的法术，紧贴形态立刻炸，中间拉线就会延迟炸' },
        TRG_RIDE: { name: '随行触发', short: '随', desc: '飞弹飞行期间同步运行后面的法术，后面接回路就会沿途连续爆炸' },
        TRG_EXPIRE: { name: '消散触发', short: '散', desc: '飞弹飞到尽头或撞柱消失时，在落点启动后面的法术' },
        SEN_ANGLE: { name: '敌人方向', short: '角', desc: '把最近敌人的方向存入堆栈' },
        SEN_DIST: { name: '敌人距离', short: '距', desc: '把最近敌人的距离存入堆栈' },
        SEN_SELF: { name: '当前生命', short: '命', desc: '把自己的当前生命值存入堆栈' },
        SEN_COUNT: { name: '周围敌人数', short: '群', desc: '把十米内的敌人数量存入堆栈' },
        OP_DIODE: { name: '单向', short: '单', desc: '光点只能从凹口进、从尖端出，逆向撞到尖端会被挡住，用来控制循环方向' },
        OP_PUSH: { name: '压入 1', short: '1', desc: '往堆栈顶部放入数字 1' },
        OP_DUP: { name: '复制', short: '复', desc: '复制堆栈顶部的数字再放一次' },
        OP_SWAP: { name: '交换', short: '换', desc: '交换堆栈顶部两个数字的位置' },
        OP_ADD: { name: '相加', short: '+', desc: '取出顶部两个数字相加，结果放回堆栈' },
        OP_SUB: { name: '相减', short: '-', desc: '取出顶部两个数字相减，只有一个数时取反' },
        OP_MUL: { name: '相乘', short: '×', desc: '取出顶部两个数字相乘，结果放回堆栈' },
        OP_POP: { name: '丢弃', short: '弃', desc: '删掉堆栈顶部的数字' },
        OP_MEM: { name: '存取记忆', short: '存', desc: '取出顶部数字当编号，大于等于 0 读取对应数值，小于 0 写入下一个数' },
        OP_GATE: { name: '条件判断', short: '判', desc: '取出顶部数字，大于 0 走直行实线出口，小于等于 0 走斜向虚线出口' }
    }
}
const ZH_TW: Translation = {
    ...ZH_CN,
    title: '星咒 StarHex',
    brand: '星咒 STARHEX',
    autoOption: '自動 · 繁體中文',
    modePrep: '工坊',
    modeCombat: '戰場',
    manualBtn: '教學',
    manualTitle: '玩法教學',
    closeBtn: '關閉',
    sparks: '火種',
    shield: '護盾',
    score: '擊破',
    spellPlaceholder: '輸入法術名稱',
    edgesLabel: '邊數',
    bindKeyPrefix: '熱鍵',
    pressAnyKey: '請按新鍵',
    spaceKey: '空白鍵',
    stack: '堆疊',
    pouch: '屬性',
    lastAct: '效果',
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
    codePlaceholder: '貼上 STAR5 代碼匯入',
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
    canvasHint: '左鍵連線，同一條邊不會重複，按 R 旋轉描紅，起點會向所有連線發散，接單向圖形可控制方向',
    arenaTip: 'WASD 或方向鍵移動，滑鼠瞄準，按熱鍵開關魔法，圖形越大威力越高，連線越長間隔越久',
    defaultQ: '連發火彈',
    defaultW: '冰盾',
    defaultE: '感電瞬爆彈',
    defaultR: '沿途連爆彈',
    categories: {
        element: '元素',
        form: '形態',
        modifier: '強化',
        trigger: '觸發',
        sensor: '感知',
        logic: '邏輯'
    },
    fusions: {
        fire: '火',
        ice: '冰',
        lightning: '雷',
        water: '水',
        wind: '風',
        earth: '土',
        arcane: '奧術',
        steam: '蒸汽',
        electro: '感電',
        frostbite: '凍結',
        lava: '熔岩',
        shatter: '碎裂',
        storm: '風暴'
    },
    forms: {
        bolt: '飛彈',
        beam: '光束',
        nova: '爆炸',
        chain: '連鎖',
        shield: '護盾',
        trap: '法陣',
        dash: '閃現'
    }
}
const EN: Translation = {
    title: 'StarHex',
    brand: 'STARHEX',
    autoOption: 'Auto · English',
    modePrep: 'Workshop',
    modeCombat: 'Arena',
    manualBtn: 'Guide',
    manualTitle: 'How to Play',
    closeBtn: 'Close',
    hp: 'HP',
    sparks: 'Sparks',
    shield: 'Shield',
    score: 'Score',
    spellPlaceholder: 'Spell name',
    ink: 'Ink',
    edgesLabel: 'Edges',
    bindKeyPrefix: 'Key',
    pressAnyKey: 'Press key...',
    spaceKey: 'Space',
    stack: 'Stack',
    pouch: 'Element',
    lastAct: 'Effect',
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
    codePlaceholder: 'Paste STAR5 code',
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
    canvasHint: 'Drag to draw unique lines, press R to rotate guide, start launches down all lines, add One-Way to control loop direction',
    arenaTip: 'Move with WASD or Arrows, aim with mouse, press hotkeys to toggle spells, larger shapes deal more damage and longer lines add delay',
    defaultQ: 'Auto Fire Bolt',
    defaultW: 'Ice Shield',
    defaultE: 'Impact Blast',
    defaultR: 'Trail Blast',
    categories: {
        element: 'Element',
        form: 'Form',
        modifier: 'Upgrade',
        trigger: 'Trigger',
        sensor: 'Sensor',
        logic: 'Logic'
    },
    fusions: {
        fire: 'Fire',
        ice: 'Ice',
        lightning: 'Lightning',
        water: 'Water',
        wind: 'Wind',
        earth: 'Earth',
        arcane: 'Arcane',
        steam: 'Steam',
        electro: 'Electro',
        frostbite: 'Freeze',
        lava: 'Lava',
        shatter: 'Shatter',
        storm: 'Storm'
    },
    forms: {
        bolt: 'Bolt',
        beam: 'Beam',
        nova: 'Nova',
        chain: 'Chain',
        shield: 'Shield',
        trap: 'Zone',
        dash: 'Dash'
    },
    glyphs: {
        EL_FIRE: { name: 'Fire', short: 'FIR', desc: 'Adds Fire and burns enemies, combines with Water, Earth, or Ice' },
        EL_ICE: { name: 'Ice', short: 'ICE', desc: 'Adds Ice and freezes enemies, combines with Water or Fire' },
        EL_LIGHTNING: { name: 'Lightning', short: 'LTN', desc: 'Adds Lightning, combines with Water for double damage and chain shock' },
        EL_WATER: { name: 'Water', short: 'WTR', desc: 'Adds Water and slows enemies, combines with Fire, Ice, or Lightning' },
        EL_WIND: { name: 'Wind', short: 'WND', desc: 'Adds Wind and widens area, combines with other elements into Storm' },
        EL_EARTH: { name: 'Earth', short: 'ERT', desc: 'Adds Earth for extra knockback, turns Shield into a rock wall' },
        EL_ARCANE: { name: 'Arcane', short: 'ARC', desc: 'Increases spell damage' },
        FORM_BOLT: { name: 'Bolt', short: 'BLT', desc: 'Fires a bolt, larger size gives more damage and pierce, multiple shapes on one point fan out' },
        FORM_SHIELD: { name: 'Shield', short: 'SHD', desc: 'Grants a shield to block damage, turns into a rock wall with Earth' },
        FORM_TRAP: { name: 'Zone', short: 'ZON', desc: 'Places a ground zone that deals damage over time, larger size covers more area' },
        FORM_CHAIN: { name: 'Chain', short: 'CHN', desc: 'Fires an arc that jumps between nearby enemies' },
        FORM_BEAM: { name: 'Beam', short: 'BEM', desc: 'Fires a piercing line beam, longer size increases damage and reach' },
        FORM_NOVA: { name: 'Nova', short: 'NOV', desc: 'Explodes around the current position, larger size widens the blast' },
        FORM_DASH: { name: 'Dash', short: 'DSH', desc: 'Teleports in your move direction and damages nearby enemies' },
        MOD_SPLIT: { name: 'Split', short: 'SPL', desc: 'Uses top stack number as shot count, defaults to 3 when empty' },
        MOD_PIERCE: { name: 'Pierce', short: 'PRC', desc: 'Uses top stack number as pierce count, defaults to 2 when empty' },
        MOD_HOMING: { name: 'Homing', short: 'HOM', desc: 'Makes the next bolt steer toward enemies' },
        MOD_AMP: { name: 'Amplify', short: 'AMP', desc: 'Uses top stack number as damage multiplier, defaults to 2x when empty' },
        TRG_HIT: { name: 'On Hit', short: 'HIT', desc: 'Runs the next spell on impact, touching a form triggers immediately and wires add delay' },
        TRG_RIDE: { name: 'On Flight', short: 'FLY', desc: 'Runs the next spell while the bolt flies, connect a loop for repeated trail blasts' },
        TRG_EXPIRE: { name: 'On Expire', short: 'END', desc: 'Runs the next spell where the bolt ends or hits a pillar' },
        SEN_ANGLE: { name: 'Enemy Angle', short: 'ANG', desc: 'Pushes direction to the nearest enemy onto the stack' },
        SEN_DIST: { name: 'Enemy Dist', short: 'DST', desc: 'Pushes distance to the nearest enemy onto the stack' },
        SEN_SELF: { name: 'Self HP', short: 'HP', desc: 'Pushes your current HP onto the stack' },
        SEN_COUNT: { name: 'Enemy Count', short: 'CNT', desc: 'Pushes count of enemies within 10 meters onto the stack' },
        OP_DIODE: { name: 'One-Way', short: '1W', desc: 'Sparks enter the notch and exit the tip, blocked if hitting the tip backwards' },
        OP_PUSH: { name: 'Push 1', short: '1', desc: 'Pushes 1 onto the stack' },
        OP_DUP: { name: 'Duplicate', short: 'DUP', desc: 'Copies the top stack number' },
        OP_SWAP: { name: 'Swap', short: 'SWP', desc: 'Swaps the top two stack numbers' },
        OP_ADD: { name: 'Add', short: '+', desc: 'Adds the top two stack numbers' },
        OP_SUB: { name: 'Subtract', short: '-', desc: 'Subtracts top two numbers, or negates if only one exists' },
        OP_MUL: { name: 'Multiply', short: 'x', desc: 'Multiplies the top two stack numbers' },
        OP_POP: { name: 'Discard', short: 'POP', desc: 'Removes the top stack number' },
        OP_MEM: { name: 'Memory', short: 'MEM', desc: 'Uses top number as slot, 0 or higher reads it, negative writes the next number' },
        OP_GATE: { name: 'Condition', short: 'IF', desc: 'Uses top number, above 0 takes the straight solid exit, otherwise the angled dashed exit' }
    }
}
const JA: Translation = {
    ...EN,
    title: '星呪 StarHex',
    brand: '星呪 STARHEX',
    autoOption: '自動 · 日本語',
    modePrep: '工房',
    modeCombat: '戦場',
    manualBtn: 'ガイド',
    manualTitle: '遊び方ガイド',
    closeBtn: '閉じる',
    hp: '体力',
    sparks: '火種',
    shield: '盾',
    score: '撃破',
    spellPlaceholder: '魔法名を入力',
    ink: '墨量',
    edgesLabel: '辺数',
    bindKeyPrefix: 'キー',
    pressAnyKey: 'キーを入力',
    spaceKey: 'スペース',
    stack: 'スタック',
    pouch: '属性',
    lastAct: '効果',
    actNone: 'なし',
    empty: '空',
    runBtn: '試運転',
    pauseBtn: '一時停止',
    stepBtn: '1歩',
    stopBtn: '停止',
    statusIdle: '待機',
    statusRun: '実行中',
    statusPause: '一時停止',
    statusDone: '終了',
    toolDraw: '描線',
    toolPan: '移動',
    toolErase: '消去',
    toolStart: '起点',
    centerBtn: '中央',
    undoBtn: '戻す',
    clearBtn: '全消去',
    resetBtn: '初期化',
    codePlaceholder: 'STAR5 コードを貼付',
    exportBtn: '複製',
    importBtn: '読込',
    copied: '複製完了',
    invalidCode: '無効なコード',
    unnamed: '無名',
    importedSpell: '読込魔法',
    enterCombatBtn: '戦場へ',
    backPrepBtn: '工房へ',
    restartBattleBtn: '再開',
    drawerTitle: '図形見本',
    clearGuideBtn: '見本を隠す',
    guideActivePrefix: '見本',
    canvasHint: 'ドラッグで線を引く、R で見本回転、起点から全方向へ発進、一方通行で循環方向を制御',
    arenaTip: 'WASD や矢印キーで移動しキーで魔法を切替、大きい図形ほど高威力、線が長いほど間隔が延びます',
    defaultQ: '連射火弾',
    defaultW: '氷盾',
    defaultE: '感電即爆弾',
    defaultR: '軌道連爆弾',
    categories: {
        element: '元素',
        form: '形態',
        modifier: '強化',
        trigger: '発火',
        sensor: '感知',
        logic: '論理'
    },
    fusions: {
        fire: '火',
        ice: '氷',
        lightning: '雷',
        water: '水',
        wind: '風',
        earth: '土',
        arcane: '秘術',
        steam: '蒸気',
        electro: '感電',
        frostbite: '凍結',
        lava: '溶岩',
        shatter: '破砕',
        storm: '嵐'
    },
    forms: {
        bolt: '飛弾',
        beam: '光線',
        nova: '爆発',
        chain: '連鎖',
        shield: '盾',
        trap: '陣',
        dash: '移動'
    }
}
const KO: Translation = {
    ...EN,
    title: '별주 StarHex',
    brand: '별주 STARHEX',
    autoOption: '자동 · 한국어',
    modePrep: '공방',
    modeCombat: '전장',
    manualBtn: '도움말',
    manualTitle: '플레이 방법',
    closeBtn: '닫기',
    hp: '체력',
    sparks: '불씨',
    shield: '보호막',
    score: '격파',
    spellPlaceholder: '주문 이름 입력',
    ink: '잉크',
    edgesLabel: '변 수',
    bindKeyPrefix: '단축키',
    pressAnyKey: '새 키 입력',
    spaceKey: '스페이스',
    stack: '스택',
    pouch: '속성',
    lastAct: '효과',
    actNone: '없음',
    empty: '비어 있음',
    runBtn: '시운전',
    pauseBtn: '일시정지',
    stepBtn: '한 단계',
    stopBtn: '정지',
    statusIdle: '대기',
    statusRun: '실행 중',
    statusPause: '일시정지',
    statusDone: '완료',
    toolDraw: '선 긋기',
    toolPan: '이동',
    toolErase: '지우기',
    toolStart: '시작점',
    centerBtn: '중앙',
    undoBtn: '되돌리기',
    clearBtn: '비우기',
    resetBtn: '초기화',
    codePlaceholder: 'STAR5 코드 붙여넣기',
    exportBtn: '복사',
    importBtn: '불러오기',
    copied: '복사됨',
    invalidCode: '잘못된 코드',
    unnamed: '이름 없음',
    importedSpell: '불러온 주문',
    enterCombatBtn: '전장 입장',
    backPrepBtn: '공방으로',
    restartBattleBtn: '재시작',
    drawerTitle: '도형 보기',
    clearGuideBtn: '가이드 숨기기',
    guideActivePrefix: '가이드',
    canvasHint: '드래그로 선을 그립니다. R 로 가이드 회전, 시작점은 모든 선으로 발산하며 일방통행으로 방향을 정합니다',
    arenaTip: 'WASD 나 방향키로 이동하고 단축키로 주문을 켜고 끕니다. 도형이 클수록 강하고 선이 길수록 간격이 늘어납니다',
    defaultQ: '연사 화탄',
    defaultW: '얼음 보호막',
    defaultE: '감전 즉폭탄',
    defaultR: '궤도 연폭탄',
    categories: {
        element: '원소',
        form: '형태',
        modifier: '강화',
        trigger: '발동',
        sensor: '감지',
        logic: '논리'
    },
    fusions: {
        fire: '불',
        ice: '얼음',
        lightning: '번개',
        water: '물',
        wind: '바람',
        earth: '땅',
        arcane: '비술',
        steam: '증기',
        electro: '감전',
        frostbite: '빙결',
        lava: '용암',
        shatter: '파쇄',
        storm: '폭풍'
    },
    forms: {
        bolt: '탄',
        beam: '광선',
        nova: '폭발',
        chain: '연쇄',
        shield: '보호막',
        trap: '장판',
        dash: '이동'
    }
}
const ES: Translation = {
    ...EN,
    title: 'StarHex',
    brand: 'STARHEX',
    autoOption: 'Auto · Español',
    modePrep: 'Taller',
    modeCombat: 'Arena',
    manualBtn: 'Guía',
    manualTitle: 'Cómo jugar',
    closeBtn: 'Cerrar',
    hp: 'Vida',
    sparks: 'Chispas',
    shield: 'Escudo',
    score: 'Puntos',
    spellPlaceholder: 'Nombre del hechizo',
    ink: 'Tinta',
    edgesLabel: 'Lados',
    bindKeyPrefix: 'Tecla',
    pressAnyKey: 'Pulsa tecla',
    spaceKey: 'Espacio',
    stack: 'Pila',
    pouch: 'Elemento',
    lastAct: 'Efecto',
    actNone: 'Ninguno',
    empty: 'Vacía',
    runBtn: 'Probar',
    pauseBtn: 'Pausar',
    stepBtn: 'Paso',
    stopBtn: 'Detener',
    statusIdle: 'Listo',
    statusRun: 'Activo',
    statusPause: 'Pausado',
    statusDone: 'Fin',
    toolDraw: 'Dibujar',
    toolPan: 'Mover',
    toolErase: 'Borrar',
    toolStart: 'Inicio',
    centerBtn: 'Centrar',
    undoBtn: 'Deshacer',
    clearBtn: 'Limpiar',
    resetBtn: 'Restaurar',
    codePlaceholder: 'Pega código STAR5',
    exportBtn: 'Copiar',
    importBtn: 'Importar',
    copied: 'Copiado',
    invalidCode: 'Código inválido',
    unnamed: 'Sin nombre',
    importedSpell: 'Importado',
    enterCombatBtn: 'Combatir',
    backPrepBtn: 'Taller',
    restartBattleBtn: 'Reiniciar',
    drawerTitle: 'Formas',
    clearGuideBtn: 'Ocultar guía',
    guideActivePrefix: 'Guía',
    canvasHint: 'Arrastra para unir puntos sin repetir líneas, pulsa R para girar la guía, el inicio dispara en todas las líneas y Sentido único fija el giro',
    arenaTip: 'Muévete con WASD o flechas y usa tus teclas para activar hechizos, formas más grandes hacen más daño y líneas largas añaden pausa',
    defaultQ: 'Disparo Ígneo',
    defaultW: 'Escudo de Hielo',
    defaultE: 'Bala Explosiva',
    defaultR: 'Estela Explosiva',
    categories: {
        element: 'Elemento',
        form: 'Forma',
        modifier: 'Mejora',
        trigger: 'Disparo',
        sensor: 'Sensor',
        logic: 'Lógica'
    },
    fusions: {
        fire: 'Fuego',
        ice: 'Hielo',
        lightning: 'Rayo',
        water: 'Agua',
        wind: 'Viento',
        earth: 'Tierra',
        arcane: 'Arcano',
        steam: 'Vapor',
        electro: 'Electro',
        frostbite: 'Hielo',
        lava: 'Lava',
        shatter: 'Fractura',
        storm: 'Tormenta'
    },
    forms: {
        bolt: 'Bala',
        beam: 'Rayo',
        nova: 'Explosión',
        chain: 'Cadena',
        shield: 'Escudo',
        trap: 'Zona',
        dash: 'Salto'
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
export type TextKey = Exclude<keyof Translation, 'categories' | 'fusions' | 'forms' | 'glyphs'>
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
export function tFusion(fusion: FusionType): string {
    return DICT[currentLang].fusions[fusion]
}
export function tForm(form: FormType): string {
    return DICT[currentLang].forms[form]
}
export function tGlyph(id: GlyphId): GlyphText {
    return DICT[currentLang].glyphs[id]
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