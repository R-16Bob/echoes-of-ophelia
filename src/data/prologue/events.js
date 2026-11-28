// 序章随机事件：双人 12 张，独自 5 张。
// 事件只负责叙事、检定、收益与线索；探索度推进由 Prologue 控制。

export const DUO_EVENTS = {
  gate_bell: {
    id: 'gate_bell',
    duo: true,
    title: '门房里的铃',
    en: 'THE BELL IN THE BOOTH',
    text: [
      '门房的窗玻璃碎了一角。你伸手进去拨了拨，碰到一只铜铃。',
      '铃身上刻着一行小字：「放学后，等一个人。」',
    ],
    choices: [
      {
        label: '摇一摇那只铃',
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
    title: '公告栏上的合影',
    en: 'THE PHOTO ON THE BOARD',
    text: [
      '公告栏上钉着一张泛黄的合影。手工社的五个人站在校门口，最边上那个是奥菲莉亚。',
      '照片背面用铅笔写着一行字：「等这只人偶做完，就送给爱丽丝。」',
    ],
    choices: [
      {
        label: '把照片取下来',
        effects: {
          clue: { id: 'm_photo', task: 'main', title: '合影', text: '手工社的合影。背面写着「等这只人偶做完，就送给爱丽丝」。' },
        },
        text: '你把照片收进口袋。奥菲莉亚伸手替你抚平了折角。',
      },
      {
        label: '先看看别的东西',
        effects: { san: -1 },
        text: '你移开视线。照片上那五个人的脸，好像都朝你转了一点。',
      },
    ],
  },
  vending: {
    id: 'vending',
    duo: true,
    title: '自动贩卖机',
    en: 'THE VENDING MACHINE',
    text: [
      '走廊尽头的自动贩卖机还亮着。货道里只剩一包水果糖。',
      '奥菲莉亚把手伸进取物口，摸出两枚硬币。她把硬币塞回投币口。',
    ],
    choices: [
      {
        label: '投币，买下那包糖',
        effects: { candy: 1, coins: -2, san: 1 },
        text: '糖掉下来的时候，奥菲莉亚先捡起来塞进你手里。她说她不爱吃甜的。',
      },
      {
        label: '再找找有没有别的',
        check: { attr: 'per', diff: 'easy' },
        success: {
          text: '你在机器背后的缝隙里摸到一小包糖，还有一枚游戏币。',
          effects: { candy: 2, coins: 1 },
        },
        fail: {
          text: '什么东西从机器后面窜出去，撞翻了你的膝盖。',
          effects: { hp: -1, san: -1 },
        },
      },
    ],
  },
  club_door: {
    id: 'club_door',
    duo: true,
    title: '手工社的门',
    en: 'THE CRAFT CLUB DOOR',
    text: [
      '手工社的门上贴着一张值日表。五个名字排成一列，最后一个被水泡得看不清。',
      '门缝里有线头露出来，红的，像一根没剪断的血管。',
    ],
    choices: [
      {
        label: '推门进去',
        effects: { task: 'club', san: -1 },
        text: '门开了。五把椅子空着，桌上摊着一本点名册。你记住了那五个名字。',
      },
      {
        label: '先看值日表',
        check: { attr: 'knw', diff: 'normal' },
        success: {
          text: '你从水渍下面认出了最后一个名字：社长，三年级的藤井。',
          effects: { task: 'club' },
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
    title: '缝纫台',
    en: 'THE SEWING TABLE',
    text: [
      '缝纫台上摊着一件没做完的校服。袖口绣着「ALICE」，针脚很密。',
      '旁边的线轴上缠着红色的线，线头一直垂到地上。',
    ],
    choices: [
      {
        label: '顺着线头找',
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
        effects: { san: 2 },
        text: '袖口刚好是你的尺寸。奥菲莉亚别过脸，耳朵有点红。',
      },
    ],
  },
  infirmary_bed: {
    id: 'infirmary_bed',
    duo: true,
    title: '床底下的盒子',
    en: 'THE BOX UNDER THE BED',
    text: [
      '靠窗的床底下有一只铁盒。盒盖上贴着一张褪色的贴纸，是你们小学时流行的那种。',
      '奥菲莉亚蹲下去，把它拖了出来。',
    ],
    choices: [
      {
        label: '打开盒子',
        effects: {
          clue: { id: 'm_ribbon', task: 'main', title: '发带', text: '铁盒里有一条红色发带，和奥菲莉亚今天戴的是同一条。' },
        },
        text: '盒子里还有一张纸条：「给爱丽丝的生日礼物。先藏在这里。」',
      },
      {
        label: '让奥菲莉亚打开',
        check: { attr: 'chr', diff: 'easy' },
        success: {
          text: '她打开盒盖，愣了一下，然后笑着把发带系到你头发上。',
          effects: { san: 3, item: 'hairband' },
        },
        fail: {
          text: '她摇了摇头：「你开吧。我手有点抖。」',
          effects: { san: -1 },
        },
      },
    ],
  },
  locker: {
    id: 'locker',
    duo: true,
    title: '第七个储物柜',
    en: 'LOCKER NO.7',
    text: [
      '走廊尽头有一排储物柜。第七个柜门半开着，里面塞满了揉皱的纸。',
      '你抽出一张，上面反复写着同一句话：「不要让它一个人待着。」',
    ],
    choices: [
      {
        label: '把纸都抽出来',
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
        effects: { san: -2 },
        text: '你把那张纸折好。柜子深处有什么东西轻轻碰了一下铁皮。',
      },
    ],
  },
  butterfly: {
    id: 'butterfly',
    duo: true,
    title: '窗上的白蝶',
    en: 'THE WHITE BUTTERFLY',
    text: [
      '走廊的窗台上停着一只白蝶。翅膀很薄，能看到后面灰绿色的天。',
      '奥菲莉亚伸出手，它没有飞。',
    ],
    choices: [
      {
        label: '让她碰一碰',
        effects: {
          clue: { id: 'm_butterfly', task: 'main', title: '白蝶', text: '西馆走廊里的白蝶。停在奥菲莉亚指尖上，没有飞走。' },
          san: 2,
        },
        text: '蝶翅在她指腹上合了一下。她说：「它认得我。」',
      },
      {
        label: '把窗推开',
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
    title: '楼梯拐角',
    en: 'THE STAIRWELL',
    text: [
      '楼梯拐角堆着几张旧课桌。桌面上刻满了字，大多是名字，后面跟着日期。',
      '奥菲莉亚的手指停在一行字上。那行字是：「奥菲莉亚到此一游」。',
    ],
    choices: [
      {
        label: '在旁边刻上自己的名字',
        effects: { san: 2, candy: 1 },
        text: '你刻得很浅，怕弄疼桌子。奥菲莉亚说，这样以后就找得到了。',
      },
      {
        label: '问她什么时候刻的',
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
    title: '失物招领箱',
    en: 'THE LOST AND FOUND',
    text: [
      '失物招领箱里堆着伞、手套、一只没有配对的鞋。最上面是一卷干净的绷带。',
      '奥菲莉亚把它拿起来看了看：「还没拆封。」',
    ],
    choices: [
      {
        label: '收下绷带',
        effects: { item: 'bandage', san: 1 },
        text: '你把绷带塞进包里。奥菲莉亚说，带着吧，总有用得上的时候。',
      },
      {
        label: '继续翻',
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
    title: '奥菲莉亚的便当',
    en: 'OPHELIA’S LUNCHBOX',
    text: [
      '保健室的桌上放着一只便当盒。打开来，里面的饭团还是温的。',
      '奥菲莉亚愣了一下：「我早上做的。可是我记得……我放在教室了。」',
    ],
    choices: [
      {
        label: '分着吃掉',
        effects: { hp: 3, san: 2, candy: 1 },
        text: '饭团有点咸。你们坐在床边分完了它，谁也没提它为什么会在这里。',
      },
      {
        label: '把盖子盖回去',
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
  club_photo: {
    id: 'club_photo',
    duo: true,
    title: '墙上的合照',
    en: 'THE CLUB PHOTO',
    text: [
      '手工社的墙上挂着一张合照。五个女生围着一只没做完的人偶，人偶的脸还没有缝。',
      '照片右下角写着日期，是三个月前。',
    ],
    choices: [
      {
        label: '把照片翻过来',
        effects: {
          clue: { id: 'c_photo', task: 'club', title: '手工社合照', text: '五名成员的合照。人偶的脸还没有缝。照片背面写着「最后一次」。' },
        },
        text: '背面写着「最后一次」。字迹和点名册上的一样。',
      },
      {
        label: '数一数照片里的人',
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
    title: '走廊里的歌',
    en: 'A SONG IN THE HALL',
    text: [
      '奥菲莉亚忽然哼起一支歌。调子很旧，是你们小学时在合唱队唱过的。',
      '她哼到一半停下来，等你接下去。',
    ],
    choices: [
      {
        label: '接着她唱',
        effects: {
          clue: { id: 'm_song', task: 'main', title: '那支歌', text: '小学合唱队唱过的歌。奥菲莉亚说，以后听到它，就当作她在叫你。' },
          san: 4,
        },
        text: '你唱走了调。她笑得停不下来，说以后听到这支歌，就当作她在叫你。',
      },
      {
        label: '让她一个人哼完',
        effects: { san: 1 },
        text: '她没有再唱下去，只是把哼声放得很轻，像怕吵到谁。',
      },
    ],
  },
};

export const ALONE_EVENTS = {
  alone_mirror: {
    id: 'alone_mirror',
    duo: false,
    title: '镜子',
    en: 'THE MIRROR',
    text: [
      '保健室的镜子没有擦干净。你走过去，镜子里的人比你慢了一步。',
      '你抬手。她也抬手。你放下。她还举着。',
    ],
    choices: [
      {
        label: '盯着镜子',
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
        effects: { san: 1 },
        text: '镜子扣在桌上。背面刻着一行小字：「小指，拉钩。」',
      },
    ],
  },
  alone_steps: {
    id: 'alone_steps',
    duo: false,
    title: '脚步声',
    en: 'FOOTSTEPS',
    text: [
      '你往前走，身后就有脚步声。你停下，它也停下。',
      '走廊里只有你一个人。',
    ],
    choices: [
      {
        label: '回头',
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
        effects: { hp: -1, san: 1 },
        text: '你几乎跑了起来。脚步声一直跟着，直到你推开下一扇门。',
      },
    ],
  },
  alone_club: {
    id: 'alone_club',
    duo: false,
    title: '没做完的人偶',
    en: 'THE UNFINISHED DOLL',
    text: [
      '手工社的桌上放着一只还没缝脸的人偶。针插在它胸口，线垂下来。',
      '你走近的时候，它的一只手动了一下。',
    ],
    choices: [
      {
        label: '替它把线剪断',
        effects: {
          clue: { id: 'c_doll', task: 'club', title: '未完成的人偶', text: '手工社桌上的人偶，胸口插着针。剪断线以后，它不再动了。' },
          san: 1,
        },
        text: '线断了。人偶软下去，像终于睡着了。',
      },
      {
        label: '拔出那根针',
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
  alone_umbrella: {
    id: 'alone_umbrella',
    duo: false,
    title: '红伞',
    en: 'THE RED UMBRELLA',
    text: [
      '楼梯间靠着一把红伞。伞柄上缠着一条褪色的发带，和奥菲莉亚今天戴的一样。',
      '伞下的地面是干的。',
    ],
    choices: [
      {
        label: '把伞撑开',
        effects: {
          clue: { id: 'm_umbrella', task: 'main', title: '红伞', text: '楼梯间的红伞。伞柄上缠着奥菲莉亚的发带。伞下是干的。' },
          san: 1,
        },
        text: '伞骨弹开，落下一点灰。伞下很暗，像另一个下午。',
      },
      {
        label: '拿走那条发带',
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
    title: '奥菲莉亚的柜子',
    en: 'HER LOCKER',
    text: [
      '奥菲莉亚的储物柜没有锁。里面只放着一本歌词本和一只空的保温杯。',
      '歌词本翻到最后一页，字迹停在半句上。',
    ],
    choices: [
      {
        label: '把歌词本读完',
        effects: {
          clue: { id: 'm_lyrics', task: 'main', title: '歌词本', text: '奥菲莉亚的歌词本。最后一页写着半句：「如果我先走了，你要——」' },
          san: -1,
        },
        text: '后面没有字了。纸页上有很浅的压痕，像有人写完又擦掉。',
      },
      {
        label: '把保温杯拿起来',
        effects: { item: 'thermos', san: 2 },
        text: '杯子是空的，杯底还剩一点凉掉的水。你把它收进包里。',
      },
    ],
  },
  alone_photo: {
    id: 'alone_photo',
    duo: false,
    title: '走廊上的照片',
    en: 'A PHOTO IN THE HALL',
    text: [
      '走廊的地上散着几张照片。都是同一个下午拍的，背景是西馆的校门。',
      '每一张里，奥菲莉亚都站在你身后。只有最后一张，她不在。',
    ],
    choices: [
      {
        label: '捡起最后一张',
        effects: {
          clue: { id: 'm_photo_last', task: 'main', title: '最后一张照片', text: '西馆校门前的照片。最后一张里，奥菲莉亚不在。' },
          san: -2,
        },
        text: '照片背面写着：「这张是我拍的。」字迹是你的。',
      },
      {
        label: '把照片翻过去',
        effects: { san: 1 },
        text: '你把它们一张张翻过去。照片上的人还在原地。',
      },
    ],
  },
};

export const PROLOGUE_EVENTS = { ...DUO_EVENTS, ...ALONE_EVENTS };

export function getPrologueEvent(id) {
  return PROLOGUE_EVENTS[id] || null;
}
