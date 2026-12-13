// 序章「西馆的午后」剧情脚本。
// 旁白用第二人称；对白第一人称。禁用「怪物 / 鬼 / 恶灵 / 净化 / 超度 / 消灭 / 击杀」等词。
//
// 场景字段：
//   id     场景 id（也是固定线索的来源，见 game/prologue.js 的 grantStoryClue）
//   title  左上角章节条
//   bg     背景图（art.js 里的 key）；缺省时用氛围色
//   bgm    背景音乐事件（data/audio.js）
//   cast   出场角色（cast.js 里的 id）；缺省时跟随队伍
//   next   播完之后去哪里：map / shop / battleXxx / ending / 另一个场景 id
//   lines  台词行
//
// 台词行字段：
//   who    说话的角色 id；n 是旁白（不显示名字，也不高亮任何人）
//   face   表情名（cast.js 里该角色的 faces）；缺省时沿用这个角色上一句的表情
//   text   文本
//
// id 以 cue_ 开头的场景是战斗内演出：由敌人数据的 cues 触发，播完回到战斗。

export const SCENES = {
  a1_gate: {
    id: 'a1_gate',
    bgm: 'prologueWarm',
    title: 'A1 · 校门',
    bg: 'gate',
    cast: ['alice', 'ophelia'],
    next: 'map',
    lines: [
      { who: 'n', text: '西馆的铁门只开了一条缝。门轴叫了一声，像有人在你身后把气吸了回去。' },
      { who: 'ophelia', face: 'serious', text: '爱丽丝，走前面。' },
      { who: 'alice', face: 'surprised', text: '……为什么是我走前面？' },
      { who: 'ophelia', face: 'smile', text: '怕的人才该走前面。这样她就不敢从背后吓你了。' },
      { who: 'n', text: '奥菲莉亚说这话的时候，正把手伸过来。你握住她。她的手心是暖的。' },
      { who: 'alice', face: 'surprised', text: '你别松手。' },
      { who: 'ophelia', face: 'neutral', text: '不松。' },
      { who: 'n', text: '午后的西馆没有开灯。走廊尽头有一点白，像谁把窗帘忘在了风里。' },
    ],
  },
  a2_infirmary: {
    id: 'a2_infirmary',
    bgm: 'prologueWarm',
    title: 'A2 · 保健室',
    bg: 'saferoom',
    cast: ['alice', 'ophelia'],
    next: 'shop',
    lines: [
      { who: 'n', text: '保健室的门没锁。两张床并排摆着，靠窗那张的床单上有一圈浅浅的毛。' },
      { who: 'ophelia', face: 'serious', text: '有人在这里睡过。还是带着猫睡的。' },
      { who: 'alice', face: 'shy_smile', text: '窗台上也有。这么多毛，那只猫一定很胖。' },
      { who: 'n', text: '奥菲莉亚坐到靠里的床上，床垫陷下去一个坑。她拍了拍身边的位置。' },
      { who: 'ophelia', face: 'smile', text: '过来坐。反正老师不在。' },
      { who: 'n', text: '你坐下的时候，她把小指伸了过来。你也伸出小指。' },
      { who: 'ophelia', face: 'smile', text: '拉钩。万一我哪一天不能陪在你身边了呢。' },
      { who: 'alice', face: 'surprised', text: '……你随口说的吧。' },
      { who: 'ophelia', face: 'neutral', text: '嗯，我随口说的。' },
      { who: 'n', text: '她的小指比你的凉一点。你握紧了些，想把那点凉捂热。' },
    ],
  },
  b1_cat: {
    id: 'b1_cat',
    bgm: 'prologueBattle',
    title: 'B1 · 学生会室的门',
    bg: 'council',
    cast: ['alice', 'ophelia'],
    next: 'battleCat',
    lines: [
      { who: 'n', text: '学生会室的门没有关严。门缝里趴着一团灰，尾巴尖一下一下地拍着地板。' },
      { who: 'ophelia', face: 'neutral', text: '它守在这里。' },
      { who: 'alice', face: 'neutral2', text: '……守多久了？' },
      { who: 'n', text: '猫抬起头。它的眼睛是两块磨花了的玻璃，里面映着你们两个人。' },
      { who: 'ophelia', face: 'serious', text: '它不是活的。' },
      { who: 'alice', face: 'neutral', text: '那它在等谁？' },
      { who: 'ophelia', face: 'smile', text: '别打它。它怕疼。摸摸它。' },
    ],
  },
  b2_doll: {
    id: 'b2_doll',
    bgm: 'prologueBattle',
    title: 'B2 · 手工社的门',
    bg: 'club',
    cast: ['alice', 'ophelia'],
    next: 'battleDoll',
    lines: [
      { who: 'n', text: '缝纫台后面的柜门开了一条缝。一只手从里面伸出来，手指上套着顶针，针脚停在半空。' },
      { who: 'alice', face: 'surprised', text: '……奥菲莉亚。' },
      { who: 'ophelia', face: 'neutral', text: '我看见了。' },
      { who: 'n', text: '柜子后面站着一个和人一样高的东西。它身上穿着手工社的围裙，脸上缝着一张笑。' },
      { who: 'ophelia', face: 'smile', text: '它做得很认真。可惜线头没收好。' },
      { who: 'alice', face: 'surprised', text: '它动了。' },
      { who: 'ophelia', face: 'serious', text: '那就从线头开始拆。' },
    ],
  },
  a3_attack: {
    id: 'a3_attack',
    bgm: 'prologueBoss',
    title: 'A3 · 遇袭',
    bg: 'event_default',
    cast: ['alice', 'ophelia'],
    next: 'battleFirst',
    lines: [
      { who: 'n', text: '你们还没来得及转身，手工社的灯就全灭了。' },
      { who: 'ophelia', face: 'serious', text: '爱丽丝，退后。' },
      { who: 'n', text: '黑暗里传来针线穿过布的声音。一下，又一下，越来越近。' },
      { who: 'ophelia', face: 'angry', text: '它冲我来的。你往保健室跑，别回头。' },
      { who: 'alice', face: 'angry', text: '我不——' },
      { who: 'ophelia', face: 'neutral', text: '你答应过我的。' },
      { who: 'n', text: '她把你往门外推。你最后看见的，是她捡起了地上的球棒。' },
    ],
  },
  a4_alone: {
    id: 'a4_alone',
    bgm: 'prologueAlone',
    title: 'A4 · 一个人',
    bg: 'saferoom',
    cast: ['alice'],
    next: 'shop',
    lines: [
      { who: 'n', text: '保健室的门在你身后合上。走廊里的声音停了。' },
      { who: 'n', text: '两张床，一张空着，另一张的床单还是乱的。窗台上的毛被风吹动了一点。' },
      { who: 'alice', face: 'sad', text: '……奥菲莉亚。' },
      { who: 'n', text: '没有人回答。你的声音在房间里转了一圈，落回你脚边。' },
      { who: 'n', text: '床头靠着一根球棒。握把上缠着新的胶布，是奥菲莉亚挑的那种红色。' },
      { who: 'alice', face: 'crying_tremble', text: '你早就买好了啊。' },
      { who: 'n', text: '你握住它。胶布上还留着一点体温。' },
    ],
  },
  c1_club: {
    id: 'c1_club',
    bgm: 'prologueWarm',
    title: 'C1 · 手工社',
    bg: 'club',
    cast: ['alice'],
    next: 'map',
    lines: [
      { who: 'n', text: '手工社的教室里摆着五把椅子。五把椅子上都搭着围裙，人却一个也不在。' },
      { who: 'n', text: '桌上摊着一本点名册，最后一页停在月初。五个名字后面，都是空白。' },
      { who: 'alice', face: 'surprised', text: '五个人……都不见了。' },
      { who: 'n', text: '墙上贴着一张合照。照片里，五个女生围着一只还没做完的人偶，笑得很开心。' },
      { who: 'alice', face: 'surprised', text: '奥菲莉亚也在这里面。' },
      { who: 'n', text: '你翻开点名册。纸页间掉出一张纸条，上面只有一行字：' },
      { who: 'n', text: '「不要让它一个人待着。」' },
    ],
  },
  b1_after: {
    id: 'b1_after',
    bgm: 'prologueWarm',
    title: 'B1 · 猫的谢礼',
    bg: 'council',
    cast: ['alice', 'ophelia'],
    next: 'map',
    lines: [
      { who: 'n', text: '猫在你手心里翻了个身，喉咙里滚出一串呼噜。它站起来，尾巴从你手腕上扫过去。' },
      { who: 'ophelia', face: 'smile', text: '它说谢谢。' },
      { who: 'alice', face: 'angry', text: '猫不会说话。' },
      { who: 'ophelia', face: 'smile', text: '那你怎么知道它说了谢谢。' },
      { who: 'n', text: '猫走开的时候，地上留下两包水果糖。包装纸上沾着灰。' },
      { who: 'ophelia', face: 'laugh_open', text: '捡起来吧。还能吃。' },
      { who: 'n', text: '糖果旁边还有一只项圈。铜铃里侧刻着学生会的名字，最后一个被磨掉了。' },
      { who: 'alice', face: 'sad', text: '……它把项圈留下了。' },
      { who: 'ophelia', face: 'neutral', text: '嗯。它不用再守门了。' },
    ],
  },
  a2_after: {
    id: 'a2_after',
    bgm: 'prologueWarm',
    title: 'A2 · 出门之前',
    bg: 'saferoom',
    cast: ['alice', 'ophelia'],
    next: 'map',
    lines: [
      { who: 'n', text: '奥菲莉亚把球棒靠在门边，又回头看了一眼那两张床。' },
      { who: 'ophelia', face: 'sigh_tired', text: '走吧。再待下去，我就要睡着了。' },
      { who: 'alice', face: 'sad', text: '……你的手还是凉的。' },
      { who: 'ophelia', face: 'smile', text: '那你多牵一会儿。' },
    ],
  },
  b2_after: {
    id: 'b2_after',
    bgm: 'prologueWarm',
    title: 'B2 · 线头',
    bg: 'club',
    cast: ['alice', 'ophelia'],
    next: 'map',
    lines: [
      { who: 'n', text: '人偶的关节一段段松下来，里面掉出一张叠得很小的名单。' },
      { who: 'n', text: '名单上有五个名字，最后一个被划掉了。' },
      { who: 'ophelia', face: 'neutral', text: '是手工社的人。' },
      { who: 'alice', face: 'surprised', text: '她们……都不在这里了？' },
      { who: 'ophelia', face: 'neutral', text: '名单还在。人大概也还在什么地方。' },
      { who: 'n', text: '奥菲莉亚把名单折好，塞进你的口袋。她的手很快，像怕你看见什么。' },
    ],
  },
  a3_after: {
    id: 'a3_after',
    bgm: 'prologueAlone',
    title: 'A3 · 分离',
    bg: 'hall',
    cast: ['alice'],
    next: 'a4_alone',
    lines: [
      { who: 'n', text: '你被推到走廊上。门在身后合上，把里面的声音隔成很闷的一团。' },
      { who: 'n', text: '你没有回头。你答应过她。' },
      { who: 'n', text: '走廊很长。你跑起来，脚步声在两边墙上撞来撞去。' },
      { who: 'alice', face: 'tired_sigh', text: '……保健室。' },
      { who: 'n', text: '你推开那扇门。两张床，一张空着。窗台上的毛被风吹动。' },
      { who: 'n', text: '床头上靠着那根球棒。握把上缠着新的红色胶布。' },
    ],
  },
  a4_butterfly: {
    id: 'a4_butterfly',
    bgm: 'prologueAlone',
    title: 'A4 · 白蝶',
    bg: 'hall',
    cast: ['alice'],
    next: 'map',
    lines: [
      { who: 'n', text: '白蝶贴着天花板飞，绕过储物柜，绕过楼梯口，最后停在一扇门前。' },
      { who: 'n', text: '门牌上写着「音乐教室」。' },
      { who: 'alice', face: 'neutral2', text: '……它想让我进去。' },
      { who: 'n', text: '你伸手推门。门没有锁。' },
    ],
  },
  a5_memory: {
    id: 'a5_memory',
    bgm: 'prologueWarm',
    title: 'A5 · 音乐教室的光',
    bg: 'music',
    cast: ['alice'],
    next: 'map',
    lines: [
      { who: 'n', text: '你推开音乐教室的门，窗外的光忽然亮了一下。' },
      { who: 'n', text: '光里站着两个人。一个是你，另一个是奥菲莉亚。她们在说话，可你听不见。' },
      { who: 'n', text: '你认出那个下午。那是你们第一次一起留校。' },
      { who: 'alice', face: 'neutral2', text: '……原来在这里。' },
      { who: 'n', text: '你往前走了一步。光里的人同时回过头，对你笑了一下。' },
      { who: 'n', text: '然后光灭了。走廊尽头，有人在等你。' },
    ],
  },
  d1_phantom: {
    id: 'd1_phantom',
    bgm: 'prologueBoss',
    title: 'D1 · 走廊尽头',
    bg: 'hall',
    cast: ['alice', 'ophelia'],
    next: 'battlePhantom',
    lines: [
      { who: 'n', text: '走廊尽头站着一个人。校服，长发，背对着你。' },
      { who: 'alice', face: 'surprised', text: '奥菲莉亚？' },
      { who: 'n', text: '她慢慢转过身。那张脸和照片上一样，只是眼睛比你记忆里空。' },
      { who: 'ophelia', face: 'neutral', text: '你来得比我想的慢。' },
      { who: 'alice', face: 'crying_tremble', text: '你没事——' },
      { who: 'ophelia', face: 'smile', text: '不是说好要一直在一起吗。' },
      { who: 'n', text: '她朝你伸出手。那只手是凉的。' },
    ],
  },
  ed: {
    id: 'ed',
    bgm: 'prologueED',
    title: 'ED · 午后的尽头',
    bg: 'hall',
    cast: ['alice'],
    next: 'ending',
    lines: [
      { who: 'n', text: '你睁开眼睛的时候，走廊还是那条走廊。窗外的光斜进来，照着地上一层很薄的灰。' },
      { who: 'n', text: '球棒还在你手里。胶布上的红色被汗浸深了一点。' },
      { who: 'alice', face: 'sad', text: '……奥菲莉亚。' },
      { who: 'n', text: '没有人回答。可你听见很远的什么地方，有人在轻轻哼歌。' },
      { who: 'n', text: '是你们小时候，她教你唱的那一首。' },
      { who: 'n', text: '你把球棒扛到肩上，朝声音的方向走去。' },
      { who: 'n', text: '西馆的午后还没有结束。' },
    ],
  },

  // ── 战斗内演出 ─────────────────────────────────────────
  // 由敌人数据的 cues 触发；播完回到战斗，不走 next。

  cue_break_doll: {
    id: 'cue_break_doll',
    title: '稳态崩解',
    bg: 'club',
    cast: ['alice', 'ophelia'],
    lines: [
      { who: 'n', text: '人偶的动作停住了。它身上的线一下子全松了。' },
      { who: 'alice', face: 'surprised', text: '它……不动了？' },
      { who: 'ophelia', face: 'neutral', text: '稳态散了。它现在什么都做不了。' },
      { who: 'ophelia', face: 'serious', text: '趁现在，用「处决」把它送走。' },
    ],
  },
  cue_break_cat: {
    id: 'cue_break_cat',
    title: '稳态崩解',
    bg: 'council',
    cast: ['alice', 'ophelia'],
    lines: [
      { who: 'n', text: '黑猫把爪子收了回去。它把头搁在地板上，尾巴还在慢慢扫。' },
      { who: 'alice', face: 'neutral2', text: '它不打了。' },
      { who: 'ophelia', face: 'smile', text: '它累了。摸摸它吧。' },
    ],
  },
  cue_phase2_firstwork: {
    id: 'cue_phase2_firstwork',
    title: '它裂开了',
    bg: 'event_default',
    cast: ['alice', 'ophelia'],
    lines: [
      { who: 'n', text: '人偶的背从中间裂开。有什么东西从里面爬出来，手里握着剪刀和针。' },
      { who: 'alice', face: 'surprised', text: '……里面还有东西。' },
      { who: 'ophelia', face: 'serious', text: '社长把自己缝进去了。' },
      { who: 'ophelia', face: 'angry', text: '别看它的脸。看它手里的剪刀。' },
    ],
  },
  cue_phantom_regather: {
    id: 'cue_phantom_regather',
    title: '她又凝了回来',
    bg: 'hall',
    cast: ['alice', 'ophelia'],
    lines: [
      { who: 'n', text: '她的身影散了一下，像被水冲开的墨。几息之后，又慢慢凝了回来。' },
      { who: 'ophelia', face: 'neutral', text: '你打不散我的。' },
      { who: 'alice', face: 'angry', text: '……那就再打一次。' },
    ],
  },
};

export function getScene(id) {
  return SCENES[id] || null;
}
