// 战斗界面。
//
// 布局原则（v0.13.16 起）：
//   左侧 = 敌人 + 时间条 + 战斗叙述，叙述是主视觉（文字游戏的重点是描述）；
//   右侧 = 行动选择（技能 / 道具 / 执行），玩家手和眼睛都落在这一列。
// 不再显示「状态」面板：HP/SAN 在顶部 HUD、命中率在回合条、伤害在技能卡上，
// 要细看属性就点「角色卡」。

import { h } from '../dom.js';
import { art, hud, chapter, hoverTip } from '../common.js';
import { prologueHud } from './prologue.js';
import { TURN_TIME } from '../../game/combat.js';
import { DAMAGE_TYPES } from '../../data/equipment.js';
import { ATTR_NAME } from '../../game/stats.js';

export function combatScreen(game, app) {
  const combat = game.combat;
  if (!combat) return h('div', {});
  const prologueMode = game.mode === 'prologue';
  const finished = combat.finished;

  return h(
    'div',
    { class: 'screen screen--fit screen--combat' },
    prologueMode ? prologueHud(game) : hud(game),
    h(
      'div',
      { class: 'stage stage--full' },
      h(
        'div',
        { class: 'stage__main' },
        chapter(`C O M B A T   ·   R O U N D   ${combat.round}`),
        h(
          'div',
          { class: `combat ${finished ? 'combat--solo' : ''}`.trim() },
          h(
            'div',
            { class: 'combat__main' },
            enemyBlock(game, combat, prologueMode),
            h(
              'div',
              { class: 'arena' },
              arenaHead(game, app, finished),
              h('div', { class: 'arena__body' }, finished ? finishBody(game, combat) : timelineBody(game, combat)),
            ),
            finished ? null : storyBlock(combat),
          ),
          finished ? null : actionPanel(game, combat, app),
        ),
      ),
    ),
  );
}

function logKind(kind) {
  if (kind === 'player') return 'hit';
  if (kind === 'miss') return 'miss';
  if (kind === 'enemy') return 'hurt';
  if (kind === 'crit') return 'sys';
  return 'sys';
}

function intentValue(combat) {
  const mods = combat.game.mods();
  return (attack) => {
    if (attack.type === 'none') return '—';
    const base = attack.dmg != null ? attack.dmg : attack.hp || attack.san || 0;
    const specific = attack.type === 'hp' ? (mods.hpDmgTaken || 0) : (mods.sanDmgTaken || 0);
    const loss = Math.max(0, base + (mods.dmgTaken || 0) + specific);
    return `${attack.type === 'hp' ? 'HP' : 'SAN'} -${loss}`;
  };
}

/* ---------- 敌人 ---------- */

function enemyBlock(game, combat, prologueMode) {
  const enemy = combat.enemy;
  const value = intentValue(combat);
  return h(
    'div',
    { class: 'enemy' },
    h('div', { class: 'enemy__art' }, art(enemy.art, { ratio: '4x3' })),
    h(
      'div',
      { class: 'enemy__info' },
      h('div', { class: 'enemy__tag' }, enemy.en || 'ENEMY'),
      h('div', { class: 'enemy__name' }, enemy.name),
      h('div', { class: 'enemy__desc' }, enemy.desc),
      h(
        'div',
        { class: 'enemy__stats' },
        h('span', {}, 'POW ', h('b', {}, String(enemy.pow))),
        h('span', {}, prologueMode ? '稳态 ' : 'HP ', h('b', {}, `${combat.enemyHp} / ${enemy.maxHp}`)),
        enemy.weakness
          ? h(
              'span',
              {
                class: 'tag tag--warn',
                title: `使用「${DAMAGE_TYPES[enemy.weakness].name}」属性的武器攻击，每次命中 +1 伤害。`,
              },
              `弱点 · ${DAMAGE_TYPES[enemy.weakness].name}`,
            )
          : null,
      ),
      h(
        'div',
        { class: 'enemy__intent' },
        h(
          'div',
          { class: 'enemy__intent-now' },
          '下一击：',
          h('b', { class: `intent intent--${combat.nextAttack.type}` }, value(combat.nextAttack)),
          h('span', { class: 'faint' }, `（第 ${combat.round} 回合）`),
        ),
        h(
          'div',
          { class: 'enemy__intent-cycle' },
          combat.patternList.map((attack) =>
            h('span', { class: `intent-chip ${attack.next ? 'intent-chip--next' : ''}`.trim() }, value(attack)),
          ),
        ),
      ),
      h(
        'div',
        { class: `bar bar--hp ${prologueMode ? 'bar--steady' : ''}`.trim() },
        h('div', { class: 'bar__fill', style: { width: `${(combat.enemyHp / enemy.maxHp) * 100}%` } }),
        prologueMode && combat.breakThreshold > 0
          ? h('div', {
              class: 'bar__break',
              style: { left: `${combat.breakThreshold * 100}%` },
              title: `稳态崩解线：${Math.round(combat.breakThreshold * 100)}%`,
            })
          : null,
        prologueMode && combat.broken ? h('span', { class: 'enemy__broken' }, 'BREAK') : null,
      ),
    ),
  );
}

/* ---------- 回合条 ---------- */

function arenaHead(game, app, finished) {
  const combat = game.combat;
  return h(
    'div',
    { class: 'arena__head' },
    h('div', { class: 'arena__title' }, finished ? '战斗结束' : '爱丽丝的回合'),
    finished
      ? null
      : h(
          'div',
          {
            class: 'arena__hit',
            title: `武器 ${combat.hitBreakdown.weaponAcc} + 等级 ${combat.hitBreakdown.level} − 敌方 POW ${combat.hitBreakdown.pow} + 装备 ${combat.hitBreakdown.gear}`,
          },
          '命中 ',
          h('b', {}, `${combat.hitChance}%`),
          h('span', { class: 'faint' }, `（${combat.hitBreakdown.weaponAcc}+${combat.hitBreakdown.level}−${combat.hitBreakdown.pow}+${combat.hitBreakdown.gear}）`),
        ),
    h(
      'button',
      { class: 'btn btn--quiet btn--small arena__card', onclick: () => app.openPanel('character') },
      '角色卡',
    ),
  );
}

function timelineBody(game, combat) {
  return h(
    'div',
    { class: 'timeline' },
    h(
      'div',
      { class: 'timeline__head' },
      h('span', {}, '时间条 · 点击片段可撤回'),
      h('b', {}, `已用 ${TURN_TIME - combat.timeLeft} / ${TURN_TIME}t`),
    ),
    h(
      'div',
      { class: 'timeline__track' },
      combat.queue.length
        ? [
            ...combat.queue.map((action, index) =>
              h(
                'div',
                {
                  class: `timeline__seg ${action.skillId === combat.weapon.basic ? 'timeline__seg--basic' : 'timeline__seg--skill'} timeline__seg--queued`,
                  style: { width: `${(action.cost / TURN_TIME) * 100}%` },
                  title: `${action.name} · ${action.cost}t（点击撤回）`,
                  onclick: () => game.combatAction(index),
                },
                h('span', {}, action.name),
              ),
            ),
            h('div', { class: 'timeline__rest', style: { width: `${(combat.timeLeft / TURN_TIME) * 100}%` } }, `剩余 ${combat.timeLeft}t`),
          ]
        : h('div', { class: 'timeline__empty' }, '还没有安排行动 —— 从右侧选一个'),
    ),
    h(
      'div',
      { class: 'timeline__ticks' },
      h('span', {}, '0t'),
      h('span', {}, '50t'),
      h('span', {}, '100t'),
      h('span', {}, '150t'),
      h('span', {}, '200t'),
    ),
  );
}

/* ---------- 战斗叙述（主视觉） ---------- */

function storyLines(combat) {
  const nodes = [];
  let lastRound = null;
  for (const line of combat.log) {
    const round = line.round || 1;
    if (round !== lastRound) {
      nodes.push(h('div', { class: 'log__round' }, `第 ${round} 回合`));
      lastRound = round;
    }
    nodes.push(h('div', { class: `log__line log__line--${logKind(line.kind)}` }, line.text));
  }
  return nodes;
}

function storyBlock(combat) {
  return h(
    'div',
    { class: 'arena arena--story' },
    h(
      'div',
      { class: 'arena__head' },
      h('div', { class: 'arena__title' }, '战斗记录'),
      h('div', { class: 'arena__round' }, `第 ${combat.round} 回合`),
    ),
    h(
      'div',
      { class: 'log log--story' },
      storyLines(combat),
    ),
  );
}

/* ---------- 行动（右侧） ---------- */

function actionPanel(game, combat, app) {
  const items = combat.inventoryActions;
  return h(
    'div',
    { class: 'combat__side' },
    h(
      'div',
      { class: 'panel panel--action' },
      h(
        'div',
        { class: 'panel__head' },
        h('span', {}, '行动'),
        h('span', { class: 'panel__meta' }, combat.queue.length ? `已排 ${combat.queue.length}` : '未安排'),
      ),
      h(
        'div',
        { class: 'skills' },
        combat.actions.map((action) =>
          h(
            'button',
            {
              class: `skill ${action.kind === 'switch' ? 'skill--switch' : ''}`.trim(),
              disabled: !action.affordable,
              title: skillTip(action),
              onclick: () => {
                if (action.kind === 'switch') {
                  if (!action.affordable) return;
                  app.ui.switchPicker = true;
                  app.render();
                  return;
                }
                game.combatAdd(action.id);
              },
            },
            h(
              'div',
              { class: 'skill__top' },
              h('span', { class: 'skill__name' }, action.name),
              h('span', { class: 'skill__cost' }, `${action.cost}t`),
            ),
            h('div', { class: 'skill__desc' }, action.desc),
            h('div', { class: 'skill__meta' }, skillMeta(action)),
          ),
        ),
      ),
      app.ui.switchPicker ? switchPicker(game, combat, app) : null,
    ),
    h(
      'div',
      { class: 'panel panel--items' },
      h('div', { class: 'panel__head' }, h('span', {}, '道具'), h('span', { class: 'panel__meta' }, '不消耗时间')),
      h(
        'div',
        { class: 'queue' },
        items.length
          ? items.map(({ entry, def }) =>
              hoverTip(
                h(
                  'button',
                  { class: 'queue__chip', onclick: () => game.combatUseItem(entry.id) },
                  def.name,
                  h('b', {}, `×${entry.uses}`),
                ),
                h(
                  'div',
                  { class: 'tip-body' },
                  h('div', { class: 'tip-title' }, def.name),
                  h(
                    'div',
                    { class: 'tag-row' },
                    def.heal ? h('span', { class: 'tag' }, def.heal > 0 ? `回复 ${def.heal} HP` : `HP ${def.heal}`) : null,
                    def.san ? h('span', { class: 'tag' }, def.san > 0 ? `回复 ${def.san} SAN` : `SAN ${def.san}`) : null,
                    h('span', { class: 'tag' }, `剩余 ${entry.uses} 次`),
                  ),
                  h('div', { class: 'tip-note' }, '使用道具不消耗时间。'),
                ),
              ),
            )
          : h('span', { class: 'queue__hint' }, '没有可用的消耗品。'),
      ),
    ),
    h(
      'div',
      { class: 'hint-box combat__hint' },
      '一回合共 200t。点技能排进时间条，点片段可撤回；排好再执行。',
    ),
    h(
      'div',
      { class: 'rest-row rest-row--execute' },
      h(
        'button',
        { class: 'btn btn--primary', disabled: combat.queue.length === 0, onclick: () => game.combatExecute() },
        '执行',
        h('span', { class: 'faint' }, 'EXECUTE'),
      ),
      h(
        'button',
        { class: 'btn btn--quiet', disabled: combat.queue.length === 0, onclick: () => game.combatClear() },
        '清空',
      ),
    ),
  );
}

function skillBreakdownTip(action) {
  if (action.kind === 'switch') return '切换武器，并用新武器普通攻击一次；只能作为本回合最后一个行动';
  if (action.kind === 'dodge') return '成功时，敌人这一回合的攻击不造成伤害';
  const b = action.breakdown;
  if (!b) return '';
  return `伤害构成：武器 ${b.weaponBase} + 属性 ${b.attr} + 装备 ${b.gear}${b.weak ? ` + 弱点 ${b.weak}` : ''}`;
}

function skillMeta(action) {
  if (action.kind === 'switch') return action.disabledReason || '切换武器并立即普攻';
  if (action.kind === 'dodge') return `闪避 ${action.dodgeChance}% · 本回合免伤`;
  if (action.kind === 'special') return `${ATTR_NAME[action.attr] || action.attr} 检定 · 成功可安抚`;
  if (action.kind === 'finish') return '处决 · 消耗全部时间';
  if (action.sureHit) return '下一次攻击必定命中';
  if (action.kind === 'buff') return `命中 +${action.hitBonus || 0}% · 可叠加`;
  const type = action.damageType ? ` · ${DAMAGE_TYPES[action.damageType]?.name || ''}` : '';
  const exec = action.execute ? ` · 处决 <${Math.round(action.execute.threshold * 100)}%` : '';
  return `伤害 ${action.damage}${type}${exec}`;
}

// 按钮上只留一行短标签，伤害构成这种细节放 tooltip，避免卡片被撑高。
function skillTip(action) {
  return [action.disabledReason || action.desc, skillBreakdownTip(action)].filter(Boolean).join('\n');
}

function switchPicker(game, combat, app) {
  return h(
    'div',
    { class: 'switch-picker' },
    h('div', { class: 'switch-picker__title' }, '切手技 · 换哪一件？'),
    h(
      'div',
      { class: 'switch-picker__row' },
      ...combat.switchTargets.map((target) =>
        h(
          'button',
          {
            class: 'btn btn--quiet btn--small',
            onclick: () => {
              app.ui.switchPicker = false;
              game.combatAdd('switchWeapon', target.id);
            },
          },
          target.name,
          h('span', { class: 'faint' }, `${target.damage} 伤害 · ${Math.round(target.acc * 100)}%`),
        ),
      ),
      h(
        'button',
        {
          class: 'btn btn--quiet btn--small',
          onclick: () => {
            app.ui.switchPicker = false;
            app.render();
          },
        },
        '取消',
      ),
    ),
    h('div', { class: 'switch-picker__note' }, '切手技只能放在本回合最后；执行后会立刻用新武器普攻一次。'),
  );
}

/* ---------- 结束 ---------- */

function finishBody(game, combat) {
  const win = combat.victory;
  const story = combat.result === 'story';
  const text = story
    ? '你听见自己的呼吸变得很轻。走廊在眼前慢慢变暗，可那句话还留在原处。'
    : win
      ? combat.enemy.defeat || '它不再动了。'
      : '爱丽丝再也没能站起来。';
  return [
    h(
      'div',
      { class: `outcome ${win || story ? '' : 'outcome--fail'}`.trim() },
      h('div', { class: 'outcome__roll' }, h('b', {}, story ? '画面暗了下去' : win ? '战斗胜利' : '战斗失败')),
      h('div', { class: 'prose' }, h('p', {}, text)),
    ),
    h('div', { class: 'rest-row' },
      h(
        'button',
        { class: 'btn btn--primary', onclick: () => game.finishCombat() },
        story ? '睁开眼睛' : win ? '收起武器' : '……',
      ),
    ),
  ];
}
