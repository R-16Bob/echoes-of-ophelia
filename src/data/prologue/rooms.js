// 序章「西馆」的平面结构。数据在 rooms.json（由编辑器读写），这里只保留查询函数。
// 规则说明见 src/data/README.md。
import data from './rooms.json' with { type: 'json' };

export const PROLOGUE_ROOMS = data.rooms;

/** 平面图上固定按这个顺序渲染，保证房间位置不随对象键序漂移。 */
export const ROOM_ORDER = data.order;

/** 平面图网格的行列数。房间坐标超出时界面会多留空行，不会挤坏。 */
export const PLAN_COLS = 3;
export const PLAN_ROWS = 4;

export function getRoom(id) {
  return PROLOGUE_ROOMS[id] || null;
}
