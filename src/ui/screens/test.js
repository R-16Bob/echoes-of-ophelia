// 战斗测试的结算画面：不推进剧情，只报告这一场的数据。

import { h } from '../dom.js';
import { chapter, hud } from '../common.js';

export function testResultScreen(game, app) {
  const result = game.testResult || { enemyName: '？', win: false, rounds: 0, dealt: 0, taken: 0, totalHp: 0 };
  const win = result.win;
  return h(
    'div',
    { class: 'screen' },
    hud(game),
    h(
      'div',
      { class: 'stage stage--full' },
      h(
        'div',
        { class: 'stage__main' },
        chapter('T E S T   F I G H T   ·   R E S U L T'),
        h(
          'div',
          { class: 'panel scene-panel testresult' },
          h(
            'div',
            { class: 'scene-head' },
            h(
              'div',
              { class: 'scene-title' },
              h('small', {}, win ? 'TRAINING CLEARED' : 'TRAINING FAILED'),
              win ? '战斗测试 · 胜利' : '战斗测试 · 失败',
            ),
            h('div', { class: `testresult__verdict ${win ? 'testresult__verdict--win' : ''}`.trim() }, win ? 'WIN' : 'LOSE'),
          ),
          h('div', { class: 'testresult__enemy' }, `对手：${result.enemyName}`),
          h(
            'div',
            { class: 'delta-list', style: { marginTop: '12px' } },
            h('span', { class: 'delta' }, `回合 ${result.rounds}`),
            h('span', { class: 'delta delta--up' }, `造成伤害 ${result.dealt}`),
            h('span', { class: 'delta delta--down' }, `受到伤害 ${result.taken}`),
            h('span', { class: 'delta' }, `敌人 HP ${result.totalHp}`),
          ),
          h('div', { class: 'hint-box', style: { marginTop: '16px' } }, '测试战斗不推进剧情、不结算经验与硬币；结束后体力、理智、道具与专长都会还原。'),
          h(
            'div',
            { class: 'rest-row' },
            h(
              'button',
              { class: 'btn btn--primary', onclick: () => game.startTestFight(result.enemyId) },
              '再 战',
            ),
            h('button', { class: 'btn btn--quiet', onclick: () => game.endTestFight() }, '返回地图'),
            h(
              'button',
              {
                class: 'btn btn--quiet',
                onclick: () => {
                  game.endTestFight();
                  app.openPanel('codex');
                },
              },
              '打开图鉴',
            ),
          ),
        ),
      ),
    ),
  );
}
