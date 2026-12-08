// 序章事件卡。
//
// 每张卡用 rooms 标明它属于哪些房间：
//   rooms: ['hall']        房间专属卡，只有在这间房调查才抽得到
//   rooms: ['hall','gate'] 多间房通用
//   rooms: '*'             全馆通用（泛用池）
// 专属还是泛用由 rooms 的数量自然决定，想把一张卡从专属改成泛用只改这里。
//
// 抽取顺序：当前房间的专属卡没抽完 → 抽专属；抽完 → 从通用池里按当前房间过滤后抽，
// 并用滑动窗口保证最近几张不重复。
//
// 选项字段：
//   check    —— 属性检定（1d12 暗骰）
//   requires —— 持有道具 / 武器 / 专长时才能选（不满足时置灰并说明原因）
// 效果字段：hp / san / coins / candy / item / consume / clue / task / flag
// 事件一律不给 XP —— 序章的 XP 只来自线索和战斗，用它来控制升级速度。

export const DUO_EVENTS = {
  gate_bell: {
    id: 'gate_bell',
    duo: true,
    rooms: ['gate'],
    title: '门房里的铃',
    en: 'THE BELL IN THE BOOTH',
    text: [
      '门房的窗玻璃碎了一角。你伸手进去拨了拨，碰到一只铜铃。',
      '铃身上刻着一行小字：「放学后，等一个人。」',
    ],
    choices: [
      {
        label: '摇一摇那只铃',
        hint: '也许有人还记得它',
        check: { attr: 'luk', diff: 'normal' },
        success: {
          text: '铃声很轻，像从很远的地方传来。奥菲莉亚忽然说：「以前我在这里等过你。」',
          effects: { san: 2, candy: 1 },
        },
        fail: {
          text: '铃舌卡住了。你用力一扯，指腹被划出一道细口。',
          effects: { hp: -1 },
        },
      },
      {
        label: '把铃放回去，别弄响它',
        hint: '不去动它，看看周围',
        effects: {
          san: 1,
          clue: { id: 'm_gate', task: 'main', title: '铁门上的刻痕', text: '西馆铁门内侧有一排身高刻痕，最后一道旁边写着「O + A」。' },
        },
        text: '你把铜铃放回原处。转身时看见铁门内侧有一排浅浅的刻痕，最后一道旁边写着「O + A」。',
      },
    ],
  },
  notice_board: {
    id: 'notice_board',
    duo: true,
    rooms: ['hall'],
    title: '公告栏上的合影',
    en: 'THE PHOTO ON THE BOARD',
    text: [
      '公告栏上钉着一张泛黄的合影。手工社的五个人站在校门口，最边上那个是奥菲莉亚。',
      '照片背面用铅笔写着一行字：「等这只人偶做完，就送给爱丽丝。」',
    ],
    choices: [
      {
        label: '把照片取下来',
        hint: '带回身上，也许用得上',
        effects: {
          clue: { id: 'm_photo', task: 'main', title: '合影', text: '手工社的合影。背面写着「等这只人偶做完，就送给爱丽丝」。' },
        },
        text: '你把照片收进口袋。奥菲莉亚伸手替你抚平了折角。',
      },
      {
        label: '先看看别的东西',
        hint: '别让照片里的人盯着你',
        effects: { san: -1 },
        text: '你移开视线。照片上那五个人的脸，好像都朝你转了一点。',
      },
    ],
  },
  vending: {
    id: 'vending',
    duo: true,
    rooms: ['hall'],
    title: '自动贩卖机',
    en: 'THE VENDING MACHINE',
    text: [
      '走廊尽头的自动贩卖机还亮着。货道里只剩一包水果糖。',
      '奥菲莉亚把手伸进口袋，摸出两枚硬币。她把硬币塞回投币口。',
    ],
    choices: [
      {
        label: '投币，买下那包糖',
        hint: '糖能补体力，也能哄人',
        effects: { candy: 1, san: 1 },
        text: '糖掉下来的时候，奥菲莉亚先捡起来塞进你手里。她说她不爱吃甜的。',
      },
      {
        label: '再找找有没有别的',
        hint: '机器背后也许还卡着东西',
        check: { attr: 'per', diff: 'easy' },
        success: {
          text: '你在机器背后的缝隙里摸到一小包糖，还有一枚硬币。',
          effects: { candy: 2, coins: 1 },
        },
        fail: {
          text: '什么东西从机器后面窜出去，撞翻了你的膝盖。',
          effects: { hp: -1, san: -1 },
        },
      },
    ],
  },
  locker: {
    id: 'locker',
    duo: true,
    rooms: ['hall'],
    title: '第七个储物柜',
    en: 'LOCKER NO.7',
    text: [
      '走廊尽头有一排储物柜。第七个柜门半开着，里面塞满了揉皱的纸。',
      '你抽出一张，上面反复写着同一句话：「不要让它一个人待着。」',
    ],
    choices: [
      {
        label: '把纸都抽出来',
        hint: '背面也许写着别的',
        check: { attr: 'knw', diff: 'normal' },
        success: {
          text: '纸的背面是一张借用记录。人偶被借出过五次，每次都是同一天。',
          effects: {
            clue: { id: 'c_needle', task: 'club', title: '借用记录', text: '最初之作被借出过五次，每次都在同一天。' },
          },
        },
        fail: {
          text: '纸页割破了你的手指。血滴在上面，字迹晕开了。',
          effects: { hp: -1 },
        },
      },
      {
        label: '只拿走最上面那张',
        hint: '别再往下翻了',
        effects: { san: -2 },
        text: '你把那张纸折好。柜子深处有什么东西轻轻碰了一下铁皮。',
      },
    ],
  },
  butterfly: {
    id: 'butterfly',
    duo: true,
    rooms: ['hall'],
    title: '窗上的白蝶',
    en: 'THE WHITE BUTTERFLY',
    text: [
      '走廊的窗台上停着一只白蝶。翅膀很薄，能看到后面灰绿色的天。',
      '奥菲莉亚伸出手，它没有飞。',
    ],
    choices: [
      {
        label: '让她碰一碰',
        hint: '它好像认得她',
        effects: {
          clue: { id: 'm_butterfly', task: 'main', title: '白蝶', text: '西馆走廊里的白蝶。停在奥菲莉亚指尖上，没有飞走。' },
          san: 2,
        },
        text: '蝶翅在她指腹上合了一下。她说：「它认得我。」',
      },
      {
        label: '把窗推开',
        hint: '让它飞出去',
        check: { attr: 'str', diff: 'easy' },
        success: {
          text: '窗开了。白蝶绕着你们飞了一圈，落在奥菲莉亚肩上。',
          effects: { san: 3 },
        },
        fail: {
          text: '窗框卡住了。你用力过猛，手肘撞在玻璃上。',
          effects: { hp: -1, san: -1 },
        },
      },
    ],
  },
  stairs: {
    id: 'stairs',
    duo: true,
    rooms: ['hall'],
    title: '楼梯拐角',
    en: 'THE STAIRWELL',
    text: [
      '楼梯拐角堆着几张旧课桌。桌面上刻满了字，大多是名字，后面跟着日期。',
      '奥菲莉亚的手指停在一行字上。那行字是：「奥菲莉亚到此一游」。',
    ],
    choices: [
      {
        label: '在旁边刻上自己的名字',
        hint: '刻浅一点，别弄疼桌子',
        effects: { san: 2, candy: 1 },
        text: '你刻得很浅，怕弄疼桌子。奥菲莉亚说，这样以后就找得到了。',
      },
      {
        label: '问她什么时候刻的',
        hint: '她也许会说实话',
        check: { attr: 'per', diff: 'normal' },
        success: {
          text: '她想了想，说是一个下雨天。那天她本来想告诉你一件事，最后没说。',
          effects: { san: 2 },
        },
        fail: {
          text: '她只是笑了笑，把话题岔开了。你心里空了一下。',
          effects: { san: -1 },
        },
      },
    ],
  },
  lost_box: {
    id: 'lost_box',
    duo: true,
    rooms: ['council'],
    title: '失物招领箱',
    en: 'THE LOST AND FOUND',
    text: [
      '失物招领箱里堆着伞、手套、一只没有配对的鞋。最上面是一卷干净的绷带。',
      '奥菲莉亚把它拿起来看了看：「还没拆封。」',
    ],
    choices: [
      {
        label: '收下绷带',
        hint: '回复 3 点体力',
        effects: { item: 'bandage', san: 1 },
        text: '你把绷带塞进包里。奥菲莉亚说，带着吧，总有用得上的时候。',
      },
      {
        label: '继续翻',
        hint: '箱底也许压着东西',
        check: { attr: 'luk', diff: 'hard' },
        success: {
          text: '箱底压着一小袋水果糖，还有一张没写完的贺卡。',
          effects: { candy: 2, san: 2 },
        },
        fail: {
          text: '箱子翻了。灰尘扑了你一脸，奥菲莉亚笑得直不起腰。',
          effects: { san: 1 },
        },
      },
    ],
  },
  bento: {
    id: 'bento',
    duo: true,
    rooms: ['council'],
    title: '奥菲莉亚的便当',
    en: 'OPHELIA’S LUNCHBOX',
    text: [
      '学生会室的长桌上放着一只便当盒。打开来，里面的饭团还是温的。',
      '奥菲莉亚愣了一下：「我早上做的。可是我记得……我放在教室了。」',
    ],
    choices: [
      {
        label: '分着吃掉',
        hint: '回复体力，也压一压心慌',
        effects: { hp: 3, san: 2, candy: 1 },
        text: '饭团有点咸。你们坐在长桌边分完了它，谁也没提它为什么会在这里。',
      },
      {
        label: '把盖子盖回去',
        hint: '盒底好像贴着什么',
        check: { attr: 'knw', diff: 'easy' },
        success: {
          text: '盒底贴着一张便签：「给爱丽丝。别让她空着肚子。」',
          effects: { san: 3, candy: 1 },
        },
        fail: {
          text: '你盖得太快，夹到了手指。奥菲莉亚接过去，替你吹了吹。',
          effects: { hp: -1, san: 1 },
        },
      },
    ],
  },
  gen_bell: {
    id: 'gen_bell',
    duo: true,
    rooms: ['council'],
    title: '柜子里的铃铛',
    en: 'A BELL IN THE DRAWER',
    text: [
      '学生会室的文件柜最下层，有一格专门放铃铛。十几只，按大小排好。',
      '最里面空着一个位置，形状和你口袋里那只项圈上的铃一样。',
    ],
    choices: [
      {
        label: '把项圈上的铃放进去',
        hint: '让它回到自己的位置',
        requires: { item: 'bell_collar', label: '铃铛项圈' },
        effects: { san: 2, coins: 2 },
        text: '铃舌轻轻碰了一下隔板。柜子里所有的铃同时响了一声，又一起停住。',
      },
      {
        label: '把最外面那只拿起来',
        hint: '听听它还响不响',
        check: { attr: 'luk', diff: 'normal' },
        success: {
          text: '铃声很干净。柜子深处有人替它应了一声。',
          effects: { san: 1 },
        },
        fail: {
          text: '铃从你手里滑出去，滚到柜子底下。你趴下去够，指尖碰到一片凉。',
          effects: { san: -2 },
        },
      },
    ],
  },
  club_door: {
    id: 'club_door',
    duo: true,
    rooms: ['club'],
    title: '值日表',
    en: 'THE DUTY ROSTER',
    text: [
      '手工社的门后贴着一张值日表。五个名字排成一列，最后一个被水泡得看不清。',
      '门缝里有线头露出来，红的，像一根没剪断的血管。',
    ],
    choices: [
      {
        label: '把值日表抄下来',
        hint: '五个名字，总该有人记得',
        effects: { task: 'club', san: -1 },
        text: '你抄在记事本上。五把椅子空着，桌上摊着一本点名册。你记住了那五个名字。',
      },
      {
        label: '凑近看那个名字',
        hint: '水渍下面也许还认得出',
        check: { attr: 'knw', diff: 'normal' },
        success: {
          text: '你从水渍下面认出了最后一个名字：社长，三年级的藤井。',
          effects: { task: 'club', san: 1 },
        },
        fail: {
          text: '纸一碰就碎了。你只看清前四个名字。',
          effects: { san: -1 },
        },
      },
    ],
  },
  sewing_table: {
    id: 'sewing_table',
    duo: true,
    rooms: ['club'],
    title: '缝纫台',
    en: 'THE SEWING TABLE',
    text: [
      '缝纫台上摊着一件没做完的校服。袖口绣着「ALICE」，针脚很密。',
      '旁边的线轴上缠着红色的线，线头一直垂到地上。',
    ],
    choices: [
      {
        label: '顺着线头找',
        hint: '线头通到柜子底下',
        check: { attr: 'per', diff: 'normal' },
        success: {
          text: '线头通到柜子底下。你拖出一本缝纫记录，最后一页写着「第五次修补」。',
          effects: {
            clue: { id: 'c_sew', task: 'club', title: '缝纫记录', text: '手工社的缝纫记录。最初之作被修补过五次。' },
            san: -1,
          },
        },
        fail: {
          text: '线头在半路断了。你蹲得太久，站起来时眼前发黑。',
          effects: { hp: -1 },
        },
      },
      {
        label: '拿起那件校服',
        hint: '袖口的尺寸有点眼熟',
        effects: { san: 2 },
        text: '袖口刚好是你的尺寸。奥菲莉亚别过脸，耳朵有点红。',
      },
    ],
  },
  club_photo: {
    id: 'club_photo',
    duo: true,
    rooms: ['club'],
    title: '墙上的合照',
    en: 'THE CLUB PHOTO',
    text: [
      '手工社的墙上挂着一张合照。五个女生围着一只没做完的人偶，人偶的脸还没有缝。',
      '照片右下角写着日期，是三个月前。',
    ],
    choices: [
      {
        label: '把照片翻过来',
        hint: '背面也许写了什么',
        effects: {
          clue: { id: 'c_photo', task: 'club', title: '手工社合照', text: '五名成员的合照。人偶的脸还没有缝。照片背面写着「最后一次」。' },
        },
        text: '背面写着「最后一次」。字迹和点名册上的一样。',
      },
      {
        label: '数一数照片里的人',
        hint: '确认一下人数',
        check: { attr: 'per', diff: 'normal' },
        success: {
          text: '五个人。可照片最边上还多出一只手的影子，搭在奥菲莉亚肩上。',
          effects: { san: -2, candy: 1 },
        },
        fail: {
          text: '你数了两遍，每次都数出六个人。',
          effects: { san: -3 },
        },
      },
    ],
  },
  warm_song: {
    id: 'warm_song',
    duo: true,
    rooms: ['music'],
    title: '谱架上的歌',
    en: 'A SONG ON THE STAND',
    text: [
      '谱架上摊着一份旧谱。奥菲莉亚看了一眼，忽然哼起那支歌。调子很旧，是你们小学时在合唱队唱过的。',
      '她哼到一半停下来，等你接下去。',
    ],
    choices: [
      {
        label: '接着她唱',
        hint: '你还记得后面的词',
        effects: {
          clue: { id: 'm_song', task: 'main', title: '那支歌', text: '小学合唱队唱过的歌。奥菲莉亚说，以后听到它，就当作她在叫你。' },
          san: 4,
        },
        text: '你唱走了调。她笑得停不下来，说以后听到这支歌，就当作她在叫你。',
      },
      {
        label: '让她一个人哼完',
        hint: '安静地听完',
        effects: { san: 1 },
        text: '她没有再唱下去，只是把哼声放得很轻，像怕吵到谁。',
      },
    ],
  },
  music_stand: {
    id: 'music_stand',
    duo: true,
    rooms: ['music'],
    title: '倒下的谱架',
    en: 'THE FALLEN STAND',
    text: [
      '一排谱架倒了一半，谱纸撒了一地。每一张都是同一份练习曲，页脚用铅笔编了号。',
      '奥菲莉亚弯腰去扶，谱架的关节发出很轻的一声响。',
    ],
    choices: [
      {
        label: '把谱纸按页脚排好',
        hint: '也许能看出缺了哪一张',
        check: { attr: 'knw', diff: 'normal' },
        success: {
          text: '缺的是第七号。空白处有人用铅笔写着：「她还在唱。」',
          effects: { san: 2, coins: 1 },
        },
        fail: {
          text: '你排到一半，纸页自己翻了个面。你不敢再碰。',
          effects: { san: -2 },
        },
      },
      {
        label: '把谱架扶起来',
        hint: '别让它一直倒着',
        effects: { san: 1, candy: 1 },
        text: '谱架立住了。架子底下压着一颗水果糖，糖纸是新的。',
      },
    ],
  },
  choir_list: {
    id: 'choir_list',
    duo: true,
    rooms: ['music'],
    title: '合唱队名单',
    en: 'THE CHOIR ROSTER',
    text: [
      '讲台抽屉里有一张合唱队名单。名字按声部分成四列，高音那一列最底下有两个名字挨得很近。',
      '一个是你，一个是奥菲莉亚。',
    ],
    choices: [
      {
        label: '把名单收起来',
        hint: '留着它',
        effects: {
          clue: { id: 'm_choir', task: 'main', title: '合唱队名单', text: '小学合唱队的名单。高音声部最底下并排写着爱丽丝和奥菲莉亚。' },
        },
        text: '你把名单折好。纸很薄，折痕处已经发白。',
      },
      {
        label: '翻到背面看看',
        hint: '背面有铅笔印',
        check: { attr: 'per', diff: 'easy' },
        success: {
          text: '背面是一行练习时间表。最后一格写着：「放学后，音乐教室。」',
          effects: { san: 2 },
        },
        fail: {
          text: '铅笔印太浅。你凑得太近，闻到一股发潮的纸味，胃里一阵翻。',
          effects: { hp: -1 },
        },
      },
    ],
  },
};

export const ALONE_EVENTS = {
  alone_mirror: {
    id: 'alone_mirror',
    duo: false,
    rooms: ['hall'],
    title: '走廊尽头的镜子',
    en: 'THE MIRROR AT THE END',
    text: [
      '走廊尽头立着一面落地镜，镜面没有擦干净。你走过去，镜子里的人比你慢了一步。',
      '你抬手。她也抬手。你放下。她还举着。',
    ],
    choices: [
      {
        label: '盯着镜子',
        hint: '看清楚她到底是谁',
        check: { attr: 'per', diff: 'hard' },
        success: {
          text: '镜子里的人先放下了手。她看起来比你累一点。',
          effects: { san: -2, candy: 1 },
        },
        fail: {
          text: '你看了太久。镜子里的人开始对你笑，而你没有笑。',
          effects: { san: -3 },
        },
      },
      {
        label: '把镜子翻过去',
        hint: '别再看它',
        effects: { san: 1 },
        text: '镜子扣在墙上。背面刻着一行小字：「小指，拉钩。」',
      },
    ],
  },
  alone_steps: {
    id: 'alone_steps',
    duo: false,
    rooms: ['hall'],
    title: '脚步声',
    en: 'FOOTSTEPS',
    text: [
      '你往前走，身后就有脚步声。你停下，它也停下。',
      '走廊里只有你一个人。',
    ],
    choices: [
      {
        label: '回头',
        hint: '确认身后有没有人',
        check: { attr: 'luk', diff: 'normal' },
        success: {
          text: '身后什么也没有。地上躺着一包水果糖，像谁掉在那里的。',
          effects: { candy: 2, san: -1 },
        },
        fail: {
          text: '你回头的一瞬间，有什么从视野边缘缩了回去。',
          effects: { san: -3, hp: -1 },
        },
      },
      {
        label: '加快脚步，不回头',
        hint: '走快一点就好',
        effects: { hp: -1, san: 1 },
        text: '你几乎跑了起来。脚步声一直跟着，直到你推开下一扇门。',
      },
    ],
  },
  alone_umbrella: {
    id: 'alone_umbrella',
    duo: false,
    rooms: ['hall'],
    title: '红伞',
    en: 'THE RED UMBRELLA',
    text: [
      '楼梯间靠着一把红伞。伞柄上缠着一条褪色的发带，和奥菲莉亚今天戴的一样。',
      '伞下的地面是干的。',
    ],
    choices: [
      {
        label: '把伞撑开',
        hint: '看看伞下有什么',
        effects: {
          clue: { id: 'm_umbrella', task: 'main', title: '红伞', text: '楼梯间的红伞。伞柄上缠着奥菲莉亚的发带。伞下是干的。' },
          san: 1,
        },
        text: '伞骨弹开，落下一点灰。伞下很暗，像另一个下午。',
      },
      {
        label: '拿走那条发带',
        hint: '把它留在身上',
        check: { attr: 'chr', diff: 'easy' },
        success: {
          text: '发带解下来的时候，你闻到一点很淡的洗发水味。',
          effects: { san: 2, candy: 1 },
        },
        fail: {
          text: '结打得太紧。你用力扯，伞倒下来，砸在你的肩上。',
          effects: { hp: -2 },
        },
      },
    ],
  },
  alone_locker: {
    id: 'alone_locker',
    duo: false,
    rooms: ['hall'],
    title: '奥菲莉亚的柜子',
    en: 'HER LOCKER',
    text: [
      '奥菲莉亚的储物柜没有锁。里面只放着一本歌词本和一只空的保温杯。',
      '歌词本翻到最后一页，字迹停在半句上。',
    ],
    choices: [
      {
        label: '把歌词本读完',
        hint: '看看她写到哪里',
        effects: {
          clue: { id: 'm_lyrics', task: 'main', title: '歌词本', text: '奥菲莉亚的歌词本。最后一页写着半句：「如果我先走了，你要——」' },
          san: -1,
        },
        text: '后面没有字了。纸页上有很浅的压痕，像有人写完又擦掉。',
      },
      {
        label: '把保温杯拿起来',
        hint: '杯子是空的，但还能用',
        effects: { item: 'thermos', san: 2 },
        text: '杯子是空的，杯底还剩一点凉掉的水。你把它收进包里。',
      },
    ],
  },
  alone_photo: {
    id: 'alone_photo',
    duo: false,
    rooms: ['hall'],
    title: '走廊上的照片',
    en: 'A PHOTO IN THE HALL',
    text: [
      '走廊的地上散着几张照片。都是同一个下午拍的，背景是西馆的校门。',
      '每一张里，奥菲莉亚都站在你身后。只有最后一张，她不在。',
    ],
    choices: [
      {
        label: '捡起最后一张',
        hint: '看看她去了哪里',
        effects: {
          clue: { id: 'm_photo_last', task: 'main', title: '最后一张照片', text: '西馆校门前的照片。最后一张里，奥菲莉亚不在。' },
          san: -2,
        },
        text: '照片背面写着：「这张是我拍的。」字迹是你的。',
      },
      {
        label: '把照片翻过去',
        hint: '别再看了',
        effects: { san: 1 },
        text: '你把它们一张张翻过去。照片上的人还在原地。',
      },
    ],
  },
  alone_club: {
    id: 'alone_club',
    duo: false,
    rooms: ['club'],
    title: '没做完的人偶',
    en: 'THE UNFINISHED DOLL',
    text: [
      '手工社的桌上放着一只还没缝脸的人偶。针插在它胸口，线垂下来。',
      '你走近的时候，它的一只手动了一下。',
    ],
    choices: [
      {
        label: '替它把线剪断',
        hint: '让它停下来',
        effects: {
          clue: { id: 'c_doll', task: 'club', title: '未完成的人偶', text: '手工社桌上的人偶，胸口插着针。剪断线以后，它不再动了。' },
          san: 1,
        },
        text: '线断了。人偶软下去，像终于睡着了。',
      },
      {
        label: '拔出那根针',
        hint: '针底下也许藏着东西',
        check: { attr: 'dex', diff: 'normal' },
        success: {
          text: '针很凉。拔出来以后，人偶的胸口留下一个小小的洞。',
          effects: { san: -1, item: 'key_old' },
        },
        fail: {
          text: '针尖扎进你的手指。你听见有人在你耳边吸了一口气。',
          effects: { hp: -2, san: -2 },
        },
      },
    ],
  },
  alone_piano: {
    id: 'alone_piano',
    duo: false,
    rooms: ['music'],
    title: '钢琴踏板',
    en: 'THE PEDAL',
    text: [
      '钢琴的右踏板陷下去一点，像刚被人踩过。你伸手去按，琴键自己响了一声。',
      '那个音很低，低到像是从地板下面传上来的。',
    ],
    choices: [
      {
        label: '把踏板踩到底',
        hint: '让声音延长一点',
        check: { attr: 'chr', diff: 'normal' },
        success: {
          text: '余音拖得很长。有人在长音的尾巴上轻轻跟了三个音。',
          effects: { san: 2 },
        },
        fail: {
          text: '踏板卡住了。琴盖震了一下，砸在你的指节上。',
          effects: { hp: -2 },
        },
      },
      {
        label: '把琴盖合上',
        hint: '别再让它响',
        effects: { san: 1 },
        text: '琴盖合上的时候，里面有什么东西轻轻顶了一下，又松开了。',
      },
    ],
  },
  alone_score: {
    id: 'alone_score',
    duo: false,
    rooms: ['music'],
    title: '撕下的乐谱',
    en: 'THE TORN SCORE',
    text: [
      '谱架上有一张乐谱被撕掉了一半。剩下的半张上，音符停在最要紧的地方。',
      '断口很整齐，是有人沿着谱线一下撕开的。',
    ],
    choices: [
      {
        label: '把另外半张找出来',
        hint: '也许掉在钢琴底下',
        check: { attr: 'per', diff: 'normal' },
        success: {
          text: '半张谱压在钢琴底下。拼起来是一句没唱完的歌词。',
          effects: { san: 2, coins: 1 },
        },
        fail: {
          text: '你趴下去找，钢琴的影子压过来，压得你喘不上气。',
          effects: { san: -3 },
        },
      },
      {
        label: '把半张谱折好收起来',
        hint: '留着它',
        effects: { san: 1, candy: 1 },
        text: '谱纸很薄。折起来的时候，纸缝里掉出一颗水果糖。',
      },
    ],
  },
};

// 泛用池：与具体地点弱相关，任何房间都可能抽到。数量多，抽完专属卡后由它兜底。
export const GENERAL_EVENTS = {
  gen_wallpaper: {
    id: 'gen_wallpaper',
    rooms: '*',
    title: '剥落的墙皮',
    en: 'PEELING WALLPAPER',
    text: [
      '墙皮翘起一大块，底下的灰泥上有指甲划过的痕迹。',
      '划痕很浅，像是有人反复数过什么。',
    ],
    choices: [
      {
        label: '把墙皮整片揭下来',
        hint: '看看底下压着什么',
        check: { attr: 'knw', diff: 'normal' },
        success: {
          text: '灰泥缝里卡着两枚硬币，还有半截铅笔。',
          effects: { coins: 2 },
        },
        fail: {
          text: '墙皮碎了一地，粉尘吸进喉咙。你咳了很久。',
          effects: { san: -1, hp: -1 },
        },
      },
      {
        label: '不去碰它',
        hint: '绕开这块墙',
        effects: { san: -1 },
        text: '你贴着另一侧走过去。划痕在你背后继续往下数。',
      },
    ],
  },
  gen_draft: {
    id: 'gen_draft',
    rooms: '*',
    title: '穿堂风',
    en: 'A DRAFT',
    text: [
      '不知道哪扇窗没关严，风从背后灌进来，把你的衣角掀起来。',
      '风里带着一点凉，像有人刚从你身边走过去。',
    ],
    choices: [
      {
        label: '顶着风往前走',
        hint: '风是从前面来的',
        check: { attr: 'str', diff: 'normal' },
        success: {
          text: '你一步步顶过去，在风里摸到一枚硬币。',
          effects: { coins: 1 },
        },
        fail: {
          text: '风把你往后推。你扶住墙，膝盖磕在踢脚线上。',
          effects: { hp: -2 },
        },
      },
      {
        label: '等风过去',
        hint: '站着别动',
        effects: { san: -1 },
        text: '风停了。地上多了一层灰，你的脚印是唯一的痕迹。',
      },
    ],
  },
  gen_coin: {
    id: 'gen_coin',
    rooms: '*',
    title: '口袋里的硬币',
    en: 'A COIN IN THE POCKET',
    text: [
      '你把手插进口袋，摸到一枚硬币。它不是你的。',
      '硬币很凉，边缘有一道很深的划痕。',
    ],
    choices: [
      {
        label: '把它夹在指间弹起来',
        hint: '看看它会落在哪一面',
        check: { attr: 'dex', diff: 'easy' },
        success: {
          text: '硬币落回掌心。你摊开手，是正面。口袋里又多了两枚。',
          effects: { coins: 2 },
        },
        fail: {
          text: '硬币弹到地上，滚进缝隙里。你听见它在下面又响了几声。',
          effects: { san: -1 },
        },
      },
      {
        label: '把它收好',
        hint: '不管它原来是谁的',
        effects: { coins: 1 },
        text: '硬币进了口袋。你没有回头去看它是从哪里来的。',
      },
    ],
  },
  gen_call: {
    id: 'gen_call',
    rooms: '*',
    title: '有人叫你',
    en: 'SOMEONE CALLS',
    text: [
      '有人在背后叫你的名字。声音很轻，像是隔着一层水。',
      '你没有听出是谁。',
    ],
    choices: [
      {
        label: '答应一声',
        hint: '也许它只是想确认你还在',
        check: { attr: 'chr', diff: 'normal' },
        success: {
          text: '你应了一声。空气松了一下，像有人终于放下了手。',
          effects: { san: 1 },
        },
        fail: {
          text: '你应了。叫你的那个声音跟着你往前走了很久。',
          effects: { san: -2 },
        },
      },
      {
        label: '假装没听见',
        hint: '继续走',
        effects: { san: -1 },
        text: '你继续走。它又叫了两声，然后停了。',
      },
    ],
  },
  gen_shadow: {
    id: 'gen_shadow',
    rooms: '*',
    title: '墙上的影子',
    en: 'A SHADOW ON THE WALL',
    text: [
      '墙上有一个人的影子。光源在你身后，影子的轮廓却比你高半个头。',
      '它没有动。',
    ],
    choices: [
      {
        label: '走到光里去看',
        hint: '看清它到底是什么',
        check: { attr: 'per', diff: 'hard' },
        success: {
          text: '影子矮了下去，和你一样高。你松了口气。',
          effects: { san: 2 },
        },
        fail: {
          text: '你走进光里，影子反而更清楚了。它抬起了手。',
          effects: { san: -3 },
        },
      },
      {
        label: '换个方向绕开',
        hint: '不去看它',
        effects: { san: -1 },
        text: '你绕了远路。影子一直贴在墙上，跟着你换了位置。',
      },
    ],
  },
  gen_crow: {
    id: 'gen_crow',
    rooms: '*',
    title: '窗台上的乌鸦',
    en: 'THE CROW ON THE SILL',
    text: [
      '窗台上落着一只乌鸦。它歪着头看你，喙在玻璃上敲了两下。',
      '它的脚边有一枚硬币，亮得很新。',
    ],
    choices: [
      {
        label: '给它一颗糖',
        hint: '用一颗糖换那枚硬币',
        requires: { item: 'candy', label: '水果糖' },
        effects: { consume: 'candy', coins: 3 },
        text: '乌鸦把糖叼走，把硬币推到你的手边，又敲了两下玻璃。',
      },
      {
        label: '伸手去拿那枚硬币',
        hint: '动作要快',
        check: { attr: 'dex', diff: 'normal' },
        success: {
          text: '你抢在它之前捏走了硬币。乌鸦叫了一声，飞走了。',
          effects: { coins: 1 },
        },
        fail: {
          text: '乌鸦啄了你的手背，硬币掉到窗台外面去了。',
          effects: { hp: -1 },
        },
      },
      {
        label: '别去惹它',
        hint: '它看起来不好说话',
        effects: { san: -1 },
        text: '你和它对看了一会儿。它先移开了视线。',
      },
    ],
  },
  gen_wound: {
    id: 'gen_wound',
    rooms: '*',
    title: '受伤的幻影',
    en: 'THE WOUNDED FIGURE',
    text: [
      '角落里蹲着一个半透明的人影。她的手臂上有一道很长的口子，血一直在往下滴，却没有落到地上。',
      '她抬起头，看着你。',
    ],
    choices: [
      {
        label: '蹲下来替她包扎',
        hint: '你知道该怎么轻一点',
        requires: { talent: 'kindhands', label: '温柔的手' },
        effects: { san: 3 },
        text: '你的手很稳。口子合上以后，她对你点了点头，散了。',
      },
      {
        label: '把自己的袖子递过去',
        hint: '总得做点什么',
        check: { attr: 'per', diff: 'hard' },
        success: {
          text: '她接过袖子，按在伤口上。血停了。她走的时候没有回头。',
          effects: { san: 1 },
        },
        fail: {
          text: '你的手穿过她的手臂，什么也没碰到。她看着你，你觉得自己更冷了。',
          effects: { san: -2 },
        },
      },
      {
        label: '退开',
        hint: '别靠近',
        effects: { san: -1 },
        text: '你退到墙边。血还在滴，一直滴到你脚边才停。',
      },
    ],
  },
};

export const PROLOGUE_EVENTS = { ...DUO_EVENTS, ...ALONE_EVENTS, ...GENERAL_EVENTS };

export function getPrologueEvent(id) {
  return PROLOGUE_EVENTS[id] || null;
}

/** 这张卡能不能在指定房间里抽到。 */
export function eventFitsRoom(event, roomId) {
  if (!event) return false;
  if (event.rooms === '*') return true;
  return Array.isArray(event.rooms) && event.rooms.includes(roomId);
}

/** 房间专属卡：rooms 只写了这一间房。 */
export function isRoomExclusive(event, roomId) {
  return Array.isArray(event?.rooms) && event.rooms.length === 1 && event.rooms[0] === roomId;
}
