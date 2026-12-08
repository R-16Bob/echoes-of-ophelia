// 序章「西馆」的平面结构。
//
// 每间房是一格：at 用网格坐标（col / row / w / h）描述它在平面图上的位置，
// links 描述门与谁相连。新增房间只要在这里加一项，界面会自动排布，不用改 UI 代码。
//
// unlock —— 什么时候开门：
//   flag  需要某个剧情标记（见 flow.js 节点的 flags）
//   item  需要持有某件道具
//   hint  还锁着时地图上显示的原因
// seal   —— 封门标记。保健室离开即封，由控制器在离开时写入。
// safehouse —— 安全屋：只提供补给，不抽事件卡。

export const PROLOGUE_ROOMS = {
  gate: {
    id: 'gate',
    name: '门厅',
    en: 'ENTRANCE HALL',
    desc: '铁门、雨伞架、值班室。门轴还在轻轻地叫。',
    art: 'gate',
    at: { col: 2, row: 4, w: 1, h: 1 },
    links: ['hall'],
  },
  hall: {
    id: 'hall',
    name: '走廊',
    en: 'WEST HALL',
    desc: '旧公告栏、储物柜、拐角处的楼梯。墙皮一碰就掉。去哪里都要先穿过它。',
    art: 'hall',
    at: { col: 2, row: 2, w: 1, h: 2 },
    links: ['gate', 'council', 'infirmary', 'club', 'music'],
    hub: true,
  },
  council: {
    id: 'council',
    name: '学生会室',
    en: 'STUDENT COUNCIL',
    desc: '一张长桌、五把椅子、墙上的值日表。第六把椅子一直空着。',
    art: 'council',
    at: { col: 1, row: 3, w: 1, h: 1 },
    links: ['hall'],
    unlock: { flag: 'cat', hint: '那只猫还守在门口。' },
  },
  infirmary: {
    id: 'infirmary',
    name: '保健室',
    en: 'INFIRMARY',
    desc: '两张床、一台贩卖机。窗台上有一圈毛。这里只用来歇脚，不会有别的事发生。',
    art: 'saferoom',
    at: { col: 3, row: 2, w: 1, h: 1 },
    links: ['hall'],
    safehouse: true,
    unlock: { flag: 'infirmaryOpen', hint: '门锁着。备用钥匙在学生会室。' },
    seal: { flag: 'infirmarySealed', hint: '门在你身后合上了。' },
  },
  club: {
    id: 'club',
    name: '手工社',
    en: 'CRAFT CLUB',
    desc: '五把椅子、缝纫台、没做完的人偶。门缝里有红线。',
    art: 'club',
    at: { col: 2, row: 1, w: 1, h: 1 },
    links: ['hall'],
    unlock: { item: 'key_club', hint: '需要「手工社钥匙」。' },
  },
  music: {
    id: 'music',
    name: '音乐教室',
    en: 'MUSIC ROOM',
    desc: '一架旧钢琴、谱架、落满灰的合唱队名单。',
    art: 'music',
    at: { col: 1, row: 2, w: 1, h: 1 },
    links: ['hall'],
    unlock: { flag: 'butterfly', hint: '你还不知道该往哪里走。' },
  },
};

/** 平面图上固定按这个顺序渲染，保证房间位置不随对象键序漂移。 */
export const ROOM_ORDER = ['club', 'music', 'hall', 'infirmary', 'council', 'gate'];

/** 平面图网格的行列数。房间坐标超出时界面会多留空行，不会挤坏。 */
export const PLAN_COLS = 3;
export const PLAN_ROWS = 4;

export function getRoom(id) {
  return PROLOGUE_ROOMS[id] || null;
}
