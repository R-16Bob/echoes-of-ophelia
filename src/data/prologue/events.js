// 序章事件卡。数据在 events.json（由编辑器读写），这里只保留查询函数。
// 规则说明见 src/data/README.md。
import data from './events.json' with { type: 'json' };

export const DUO_EVENTS = data.duo;
export const ALONE_EVENTS = data.alone;
export const GENERAL_EVENTS = data.general;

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
