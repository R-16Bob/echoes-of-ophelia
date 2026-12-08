// 序章「西馆」的剧情流程。
//
// 每个节点 = 探索度阈值 + 推进房间 + 一段固定剧情。
//
// 推进规则（探索度闸门）：
//   · 只有在 node.room 里「调查」才涨探索度，其它房间只给线索、道具和代价；
//   · 探索度涨到 node.at 就封顶，必须触发这段剧情才能继续往上；
//   · 到点后地图上那间房挂出剧情标记，玩家自己走进去才会触发——
//     触发时用固定剧情代替事件卡的抽取。
//
// 改剧情只需要改这个文件：阈值、发生地点、要播的里程碑、解锁哪间房。
// flags   —— 触发后写入 p.flags（房间的 unlock.flag 用它判断）
// grant   —— 触发后直接发给玩家（item / candy / coins）
// tasks   —— 触发后解锁的任务线

export const PROLOGUE_FLOW = [
  {
    id: 'cat',
    at: 10,
    room: 'hall',
    milestone: 'b1_cat',
    title: '学生会室门口的那团灰',
    flags: ['cat'],
  },
  {
    id: 'infirmary',
    at: 20,
    room: 'council',
    milestone: 'a2_infirmary',
    title: '保健室的备用钥匙',
    flags: ['infirmaryOpen'],
  },
  {
    id: 'key',
    at: 30,
    room: 'council',
    milestone: 'c1_club',
    title: '失物招领箱底的钥匙',
    grant: { item: 'key_club' },
    tasks: ['club'],
  },
  {
    id: 'doll',
    at: 40,
    room: 'club',
    milestone: 'b2_doll',
    title: '缝纫台后面的声音',
  },
  {
    id: 'firstwork',
    at: 50,
    room: 'club',
    milestone: 'a3_attack',
    title: '手工社的灯灭了',
  },
  {
    id: 'butterfly',
    at: 60,
    room: 'hall',
    milestone: 'a4_butterfly',
    title: '白蝶往楼上飞',
    flags: ['butterfly'],
  },
  {
    id: 'memory',
    at: 75,
    room: 'music',
    milestone: 'a5_memory',
    title: '音乐教室的钢琴声',
  },
  {
    id: 'phantom',
    at: 100,
    room: 'hall',
    milestone: 'd1_phantom',
    title: '走廊尽头',
  },
];

export function getFlowNode(id) {
  return PROLOGUE_FLOW.find((node) => node.id === id) || null;
}
