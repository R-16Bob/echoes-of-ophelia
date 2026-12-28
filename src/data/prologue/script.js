// 序章「西馆的午后」剧情脚本。
// 数据在 `script.json`，这里只做导出；字段与规则见 `src/data/README.md`。
// 旁白用第二人称；对白第一人称。禁用「怪物 / 鬼 / 恶灵 / 净化 / 超度 / 消灭 / 击杀」等词。
//
// 场景字段：id / title / bg / bgm / cast / next / choice / lines；台词行：who / face / text。
// 结尾有 choice 的场景：台词播完停在选项上，玩家选一个，按选项的 goto 跳到下一个场景或固定去处。
// id 以 cue_ 开头的场景是战斗内演出：由敌人数据的 cues 触发，播完回到战斗，不能带选项。

import data from './script.json' with { type: 'json' };

export const SCENES = data;

export function getScene(id) {
  return SCENES[id] || null;
}

/** 场景结尾的分支选项：{ prompt?, options: [{ text, hint?, goto }] }；没有就返回 null。 */
export function sceneChoice(scene) {
  const choice = scene && scene.choice;
  if (!choice || !Array.isArray(choice.options) || !choice.options.length) return null;
  return choice;
}
