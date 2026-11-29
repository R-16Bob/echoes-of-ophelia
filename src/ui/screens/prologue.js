// 序章「西馆的午后」界面。

import { h } from '../dom.js';
import {
  art, bar, chapter, checkTag, modalPanel, prose,
} from '../common.js';
import { artOf } from '../../data/art.js';
import { ATTRS, ATTR_NAME } from '../../game/stats.js';
import { getPrologueCard } from '../../data/prologue/cards.js';
import { PROLOGUE_TASKS, TASK_LABELS } from '../../data/prologue/meta.js';
import { resolveClue } from '../../data/clues.js';
import { ITEMS } from '../../data/equipment.js';

const TASK_ORDER = ['main', 'club'];

export function prologueHud(game) {
  const state = game.state;
  const pro = state.pro;
  const area = pro.duo ? '西馆 · 双人' : '西馆 · 独自';
  const yearn = pro.yearning;
  return h(
    'header',
    { class: 'hud' },
    h(
      'div',
      { class: 'hud__id' },
      h('div', { class: 'name' }, '爱丽丝'),
      h('div', { class: 'area' }, area),
    ),
    h(
      'div',
      { class: 'hud__bars' },
      bar('hp', state.hp, game.maxHp, { label: '体力 HP' }),
      bar('san', state.san, game.maxSan, { label: '心 SAN' }),
      bar('xp', state.xp, 100, { label: `经验 · LV.${state.level}` }),
    ),
    h(
      'div',
      { class: 'hud__right' },
      h(
        'div',
        {
          class: 'pips pips--yearning',
          title: `思念 ${yearn.count} / 5（红 ${yearn.red} · 蓝 ${yearn.blue}）：红越多，越容易抽到侵蚀`,
        },
        Array.from({ length: 5 }, (_, i) => {
          const kind = i < yearn.red ? 'red' : i < yearn.red + yearn.blue ? 'blue' : '';
          return h('span', { class: `pip ${kind ? `pip--${kind}` : ''}`.trim() });
        }),
      ),
      h(
        'button',
        {
          class: 'icon-btn hud__gear',
          title: '设置',
          'aria-label': '设置',
          dataset: { sfx: 'menu' },
          'data-open-panel': 'settings',
          html:
            '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="12" cy="12" r="3.1"/><circle cx="12" cy="12" r="7.2"/><path d="M12 1.9v2.9M12 19.2v2.9M1.9 12h2.9M19.2 12h2.9M4.9 4.9l2 2M17.1 17.1l2 2M19.1 4.9l-2 2M6.9 17.1l-2 2"/></svg>',
        },
      ),
    ),
  );
}

export function prologueRail(game, app) {
  const pro = game.state.pro;
  return h(
    'aside',
    { class: 'rail' },
    h(
      'div',
      { class: `rail__portrait ${pro.duo ? 'rail__portrait--duo' : 'rail__portrait--solo'}` },
      h('img', { class: 'rail__face', src: artOf('alice_ca'), alt: '爱丽丝' }),
      h('div', { class: 'rail__name' }, h('b', {}, '爱丽丝'), h('span', {}, pro.duo ? '双人' : '独自')),
      h('div', { class: 'rail__sub' }, `硬币 ${game.state.coins} · 线索 ${game.state.clues.length} · 残响 ${game.state.cards.length}`),
    ),
    h(
      'div',
      { class: 'rail__attrs' },
      ATTRS.map((attr) =>
        h(
          'div',
          { class: 'rail__attr' },
          h('span', {}, attr.abbr),
          h('b', {}, String(game.attrs[attr.key])),
        ),
      ),
    ),
    h(
      'div',
      { class: 'rail__chips' },
      h('button', { class: 'btn btn--quiet', onclick: () => app.openPanel('character') }, '角色卡'),
      h('button', { class: 'btn btn--quiet', onclick: () => app.openPanel('inventory') }, '背包'),
      h('button', { class: 'btn btn--quiet', onclick: () => app.openPanel('skills') }, '技能'),
      h('button', { class: 'btn btn--quiet', onclick: () => app.openPanel('tasks') }, '任务'),
      h('button', { class: 'btn btn--quiet', onclick: () => app.openSaves('save') }, '存档'),
    ),
  );
}

export function prologueStage(game, app, main) {
  return h('div', { class: 'stage' }, prologueRail(game, app), main);
}

export function taskStrip(game) {
  const pro = game.state.pro;
  if (!pro) return null;
  return h(
    'div',
    { class: 'tasks-strip' },
    TASK_ORDER.map((id) => {
      const task = PROLOGUE_TASKS[id];
      const data = pro.tasks[id];
      if (!data || !data.unlocked) return null;
      return h(
        'div',
        { class: 'tasks-strip__item' },
        h('span', { class: `tag ${id === 'main' ? 'tag--talent' : 'tag--item'}` }, TASK_LABELS[id]),
        h('b', {}, task.title),
        h('span', { class: 'faint' }, `${data.clues.length} / ${task.goal}`),
      );
    }),
  );
}

// ── 对话 ─────────────────────────────────────────────

export function prologueDialogueScreen(game, app) {
  const pro = game.state.pro;
  const scene = game.prologue.p.scene;
  const line = scene && game.prologue.sceneLine(scene.id, scene.index);
  if (!line) return h('div', { class: 'screen' });
  const total = game.prologue.sceneLength(scene.id);
  const speaker = line.who === 'a' ? '爱丽丝' : line.who === 'o' ? '奥菲莉亚' : '';
  return h(
    'div',
    { class: 'screen dlg' },
    h('div', { class: 'dlg__bg' }),
    h(
      'div',
      { class: 'dlg__top' },
      h('div', { class: 'dlg__chapter' }, chapter('P R O L O G U E   ·   西 馆 的 午 后')),
      h(
        'div',
        { class: 'dlg__tools' },
        h('button', { class: 'btn btn--quiet btn--small', dataset: { sfx: 'menu' }, onclick: () => game.prologue.skipDialogue() }, '跳过'),
      ),
    ),
    h(
      'div',
      { class: 'dlg__stage' },
      h(
        'div',
        { class: `dlg__actor dlg__actor--alice ${line.who === 'a' ? 'is-speaking' : ''}`.trim() },
        h('img', { src: artOf('alice_ca'), alt: '爱丽丝' }),
      ),
      h(
        'div',
        { class: `dlg__actor dlg__actor--ophelia ${line.who === 'o' ? 'is-speaking' : ''}`.trim() },
        h('img', { src: artOf('ophelia_ca'), alt: '奥菲莉亚' }),
      ),
    ),
    h(
      'div',
      { class: 'dlg__bar', onclick: () => game.prologue.advanceDialogue() },
      speaker ? h('div', { class: `dlg__name dlg__name--${line.who}` }, speaker) : null,
      h('div', { class: 'dlg__text' }, line.text),
      h(
        'div',
        { class: 'dlg__foot' },
        h('span', { class: 'faint' }, `${scene.index + 1} / ${total}`),
        h('span', { class: 'dlg__next' }, '点击继续'),
      ),
    ),
  );
}

// ── 地图 ─────────────────────────────────────────────

const ROOMS = [
  { id: 'gate', name: '门厅', en: 'ENTRANCE HALL', at: 0, desc: '铁门、雨伞架、值班室。门轴还在轻轻地叫。' },
  { id: 'hall', name: '走廊', en: 'WEST HALL', at: 10, desc: '旧公告栏、储物柜、拐角处的楼梯。墙皮一碰就掉。' },
  { id: 'council', name: '学生会室', en: 'STUDENT COUNCIL', at: 10, desc: '一张长桌、五把椅子、墙上的值日表。第六把椅子一直空着。' },
  { id: 'infirmary', name: '保健室', en: 'INFIRMARY', at: 25, desc: '两张床、一台贩卖机。窗台上有一圈毛。' },
  { id: 'club', name: '手工社', en: 'CRAFT CLUB', at: 40, desc: '五把椅子、缝纫台、没做完的人偶。门缝里有红线。' },
];

export function prologueMilestoneScreen(game, app) {
  const pro = game.prologue;
  const p = pro.p;
  const m = p.milestone || { title: '某个时刻', en: 'STORY EVENT', text: [], label: '继续' };
  return h(
    'div',
    { class: 'screen' },
    prologueHud(game),
    prologueStage(
      game,
      app,
      h(
        'div',
        { class: 'stage__main' },
        chapter('STORY EVENT · 西馆'),
        h(
          'div',
          { class: 'panel scene-panel milestone' },
          h(
            'div',
            { class: 'scene-head' },
            h('div', { class: 'scene-title' }, h('small', {}, m.en || 'STORY EVENT'), m.title),
            h('span', { class: 'tag tag--warn' }, '故事'),
          ),
          h('div', { class: 'scene-art' }, art('event_default', { ratio: '21x9' }), h('div', { class: 'scene-art__label' }, m.en || '')),
          prose(m.text || []),
          h(
            'div',
            { class: 'choices' },
            h(
              'button',
              { class: 'choice choice--fixed', dataset: { sfx: 'confirm' }, onclick: () => game.prologue.enterMilestone() },
              h('span', { class: 'choice__idx' }, '◆'),
              h(
                'span',
                { class: 'choice__main' },
                h('span', { class: 'choice__label' }, m.label || '走进下一步'),
                // h('span', { class: 'choice__hint' }, '进入剧情'),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

export function prologueMapScreen(game, app) {
  const pro = game.state.pro;
  const reachable = ROOMS.filter((room) => room.at <= pro.progress && (room.id !== 'council' || pro.flags.cat));
  const current = (reachable.length ? reachable[reachable.length - 1] : ROOMS[0]).id;
  return h(
    'div',
    { class: 'screen' },
    prologueHud(game),
    prologueStage(
      game,
      app,
      h(
        'div',
        { class: 'stage__main' },
        chapter('W E S T   W I N G   ·   西 馆'),
        h(
          'div',
          { class: 'panel' },
          h(
            'div',
            { class: 'scene-head' },
            h(
              'div',
              { class: 'scene-title' },
              h('small', {}, pro.duo ? 'DUO · 两个人一起' : 'ALONE · 一个人'),
              pro.duo ? '午后还没有结束' : '走廊很长',
            ),
            h('span', { class: 'tag tag--check' }, `探索度 ${pro.progress}%`),
          ),
          h('div', { class: 'progress progress--big' }, h('div', { class: 'progress__fill', style: { width: `${pro.progress}%` } })),
          h(
            'div',
            { class: 'progress__marks' },
            [25, 50, 75].map((n) => h('span', { style: { left: `${n}%` } }, `${n}%`)),
          ),
          h('p', { class: 'prose' }, pro.duo
            ? '鞋跟踩在木地板上，声音被空教室吞掉一半。奥菲莉亚走在你旁边，手里的保温杯偶尔碰到你的胳膊。'
            : '你一个人往前走。身后没有第二双鞋的声音，可你总觉得有人跟你保持着同样的距离。'),
          taskStrip(game),
          h(
            'div',
            { class: 'rest-row', style: { marginTop: '16px' } },
            h(
              'button',
              {
                class: 'btn btn--primary',
                dataset: { sfx: 'confirm' },
                onclick: () => game.prologue.explore(),
              },
              h('span', {}, '继续探索'),
              h('span', { class: 'btn__hint' }, '抽一张事件卡'),
            ),
            h(
              'button',
              { class: 'btn btn--quiet', dataset: { sfx: 'menu' }, onclick: () => app.openSaves('save') },
              '存档',
            ),
          ),
        ),
        h(
          'div',
          { class: 'rooms' },
          ROOMS.map((room) => {
            const active = room.id === current;
            const seen = pro.progress >= room.at;
            return h(
              'div',
              { class: `room ${active ? 'room--active' : ''} ${seen ? '' : 'room--faint'}`.trim() },
              h('div', { class: 'room__head' }, h('b', {}, room.name), h('span', {}, room.en)),
              h('div', { class: 'room__desc' }, room.desc),
              active ? h('div', { class: 'room__now' }, '现在的位置') : null,
            );
          }),
        ),
      ),
    ),
  );
}

// ── 事件 ─────────────────────────────────────────────

export function prologueEventScreen(game, app) {
  const pro = game.state.pro;
  const event = game.prologue.event();
  if (!event) return prologueMapScreen(game, app);
  return h(
    'div',
    { class: 'screen' },
    prologueHud(game),
    prologueStage(
      game,
      app,
      h(
        'div',
        { class: 'stage__main' },
        chapter('E V E N T   ·   西 馆'),
        h(
          'div',
          { class: 'panel scene-panel' },
          h(
            'div',
            { class: 'scene-head' },
            h('div', { class: 'scene-title' }, h('small', {}, event.en || 'EVENT'), event.title),
            h('span', { class: 'tag' }, pro.duo ? '双人' : '独自'),
          ),
          h('div', { class: 'scene-art' }, art('event_default', { ratio: '16x9' }), h('div', { class: 'scene-art__label' }, event.en || '')),
          prose(event.text),
          h(
            'div',
            { class: 'choices' },
            event.choices.map((choice, index) =>
              h(
                'button',
                {
                  class: 'choice',
                  dataset: { sfx: 'menu' },
                  onclick: () => game.prologue.choose(index),
                },
                h('span', { class: 'choice__index' }, String(index + 1).padStart(2, '0')),
                h(
                  'span',
                  { class: 'choice__body' },
                  h('span', { class: 'choice__label' }, choice.label),
                  choice.hint ? h('span', { class: 'choice__hint' }, choice.hint) : null,
                ),
                choice.check ? checkTag(game, choice.check) : null,
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

export function prologueOutcomeScreen(game, app) {
  const pro = game.state.pro;
  const outcome = pro.outcome;
  if (!outcome) return prologueMapScreen(game, app);
  return h(
    'div',
    { class: 'screen' },
    prologueHud(game),
    prologueStage(
      game,
      app,
      h(
        'div',
        { class: 'stage__main' },
        chapter('R E S U L T   ·   西 馆'),
        h(
          'div',
          { class: 'panel scene-panel' },
          h(
            'div',
            { class: 'scene-head' },
            h('div', { class: 'scene-title' }, h('small', {}, outcome.ok ? 'CONTINUE' : 'SETBACK'), outcome.title),
          ),
          outcome.check
            ? h(
                'div',
                { class: `check-result ${outcome.ok ? 'check-result--ok' : 'check-result--fail'}` },
                `${ATTR_NAME[outcome.check.attrKey] || '属性'}检定 1d12 = ${outcome.check.die} / 需要 ≤ ${outcome.check.target}`,
                h('b', {}, outcome.ok ? '成功' : '失败'),
              )
            : null,
          prose([outcome.text]),
          outcome.lines.length
            ? h('div', { class: 'delta-list' }, outcome.lines.map((line) => h('span', { class: 'delta' }, line)))
            : null,
          h(
            'div',
            { class: 'rest-row' },
            h(
              'button',
              {
                class: 'btn btn--primary',
                dataset: { sfx: 'confirm' },
                onclick: () => game.prologue.continueOutcome(),
              },
              '继续',
            ),
          ),
        ),
      ),
    ),
  );
}

// ── 残响 ─────────────────────────────────────────────

export function prologueCardsScreen(game, app) {
  const cards = game.prologue.cardChoices();
  return h(
    'div',
    { class: 'screen cards-screen' },
    h('div', { class: 'cards-screen__head' }, chapter('R E S O N A N C E'), h('h2', {}, '残响'), h('p', {}, '思念攒满了。挑一个带走。')),
    h(
      'div',
      { class: 'cards-screen__grid' },
      cards.map((card) =>
        h(
          'button',
          {
            class: `pcard pcard--${card.kind}`,
            dataset: { sfx: 'card' },
            onclick: () => game.prologue.chooseCard(card.id),
          },
          h('div', { class: 'pcard__kind' }, card.kind === 'erosion' ? '侵蚀 · 会留下' : card.rounds ? '觉醒 · 三回合' : '觉醒 · 下一场战斗'),
          h('div', { class: 'pcard__name' }, card.name),
          h('div', { class: 'pcard__en' }, card.en || ''),
          h('div', { class: 'pcard__text' }, card.text),
          h('div', { class: 'pcard__effect' }, card.effectText),
        ),
      ),
    ),
  );
}

// ── 商店 ─────────────────────────────────────────────

export function prologueShopScreen(game, app) {
  const pro = game.state.pro;
  const thermos = game.state.inventory.find((entry) => entry.id === 'thermos');
  const waterUsed = Boolean(pro.flags.shopWater);
  const waterFull = !thermos || thermos.uses >= ITEMS.thermos.maxUses;
  const restUsed = Boolean(pro.flags.shopRest);
  const restFull = game.state.hp >= game.maxHp && game.state.san >= game.maxSan;
  const sellables = game.sellableItems();
  return h(
    'div',
    { class: 'screen' },
    prologueHud(game),
    prologueStage(
      game,
      app,
      h(
        'div',
        { class: 'stage__main' },
        chapter('S H O P   ·   保 健 室'),
        h(
          'div',
          { class: 'panel' },
          h('div', { class: 'scene-head' }, h('div', { class: 'scene-title' }, h('small', {}, 'THE VENDING MACHINE'), '仅限校内')),
          h('p', { class: 'prose' }, '奥菲莉亚把硬币一枚枚排在机器顶上，又用指尖把它们排整齐：「看到那个棒球棒了吗？买它，这样你手里就有防身的家伙了。」'),
          h(
            'div',
            { class: 'shop' },
            pro.shopStock.map((goods) =>
              h(
                'div',
                { class: `shop-row ${goods.sold ? 'shop-row--sold' : ''}`.trim() },
                h(
                  'div',
                  { class: 'shop-row__main' },
                  h('b', {}, goods.label),
                  h('span', { class: 'faint' }, goods.id === 'baseball_bat' ? '奥菲莉亚挑的。握把上缠着红胶布。她买给你的，不用钱。' : goods.id === 'candy' ? '补充体力。也可以拿来哄人。' : '干净的绷带，回复 3 HP。'),
                ),
                h(
                  'div',
                  { class: 'shop-row__side' },
                  h('span', { class: 'shop-row__price' }, `${goods.price} ◈`),
                  h(
                    'button',
                    {
                      class: 'btn btn--quiet btn--small',
                      disabled: goods.sold || game.state.coins < goods.price,
                      dataset: { sfx: 'confirm' },
                      onclick: () => game.prologue.buy(goods.id),
                    },
                    goods.sold ? '售罄' : '买下',
                  ),
                ),
              ),
            ),
          ),
          h('p', { class: 'faint' }, '休息一下，免费'),
          h(
            'div',
            { class: 'rest-row' },
            h(
              'button',
              {
                class: 'btn btn--quiet',
                disabled: waterUsed || waterFull,
                dataset: { sfx: 'confirm' },
                onclick: () => game.prologue.refillThermos(),
              },
              waterUsed ? '已经接过了' : waterFull ? '保温杯是满的' : '在饮水机接水',
              h('span', { class: 'faint' }, `　保温杯 ${thermos ? thermos.uses : 0} / ${ITEMS.thermos.maxUses}`),
            ),
            h(
              'button',
              {
                class: 'btn btn--quiet',
                disabled: restUsed || restFull,
                dataset: { sfx: 'confirm' },
                onclick: () => game.prologue.restAtBed(),
              },
              restUsed ? '已经休息过了' : restFull ? '现在还不累' : '在床上休息',
              h('span', { class: 'faint' }, '　+3 HP / +3 心'),
            ),
          ),
          sellables.length
            ? h(
                'div',
                {},
                h('p', { class: 'faint' }, '可以卖的东西 · 泛用商品，按四成价回收'),
                h(
                  'div',
                  { class: 'shop' },
                  sellables.map(({ entry, def, price }) =>
                    h(
                      'div',
                      { class: 'shop-row' },
                      h(
                        'div',
                        { class: 'shop-row__main' },
                        h('b', {}, `${def.name}${entry.uses > 1 ? ` ×${entry.uses}` : ''}`),
                        h('span', { class: 'faint' }, def.desc || ''),
                      ),
                      h(
                        'div',
                        { class: 'shop-row__side' },
                        h('span', { class: 'shop-row__price' }, `+${price} ◈`),
                        h(
                          'button',
                          {
                            class: 'btn btn--quiet btn--small',
                            dataset: { sfx: 'confirm' },
                            onclick: () => game.sellItem(entry.id),
                          },
                          '卖出',
                        ),
                      ),
                    ),
                  ),
                ),
              )
            : null,
          h('p', { class: 'faint' }, `你的口袋里有${game.state.coins}枚硬币 。`),
          h(
            'div',
            { class: 'rest-row' },
            h(
              'button',
              { class: 'btn btn--primary', dataset: { sfx: 'confirm' }, onclick: () => game.prologue.leaveShop() },
              '离开贩卖机',
            ),
          ),
        ),
      ),
    ),
  );
}

// ── 结局 / 失败 ──────────────────────────────────────

const ED_LINES = [
  '六点半的铃还没响。天花板上有一条裂缝，从灯的位置一直到窗。',
  '你手里有一条缎带。你翻过来看。背面有一小块深色，洗不掉。',
  '你把脸在袖子上按了一下。袖子湿了一小块。',
  '下铺没人。被子叠得很整齐，四个角都塞进去了。',
  '走廊上有拖鞋声，别人去洗漱了。',
  '你把校服穿上。第二颗扣子扣错了，你解开重扣。',
  '桌上有那个保温杯。你拧开，喝了一口。是凉的。',
  '柜子角落里立着那根球棒。是你带回来的。你不记得什么时候带回来的。',
  '你把缎带绕在右手腕上，绕两圈，打一个结。',
  '出门的时候你没有关灯。',
  '走廊尽头的窗外，天刚亮。',
  '——序章 DEMO 到此结束。感谢您的游玩。',
];

export function prologueEndingScreen(game, app) {
  const state = game.state;
  const pro = state.pro;
  return h(
    'div',
    { class: 'screen' },
    prologueHud(game),
    h(
      'div',
      { class: 'stage stage--full' },
      h(
        'div',
        { class: 'stage__main' },
        chapter('P R O L O G U E   ·   E N D'),
        h('div', { class: 'scene-art' }, art('title_bg', { ratio: '21x9' }), h('div', { class: 'scene-art__label' }, 'END OF PROLOGUE')),
        h(
          'div',
          { class: 'panel scene-panel' },
          h('div', { class: 'scene-head' }, h('div', { class: 'scene-title' }, h('small', {}, 'THE AFTERNOON'), '西馆的午后')),
          prose(ED_LINES),
          h(
            'div',
            { class: 'delta-list' },
            h('span', { class: 'delta' }, `探索度 ${pro.progress}%`),
            h('span', { class: 'delta' }, `体力 ${state.hp} / ${game.maxHp}`),
            h('span', { class: 'delta' }, `心 ${state.san} / ${game.maxSan}`),
            h('span', { class: 'delta delta--up' }, `主线 ${pro.tasks.main.clues.length} / 10`),
            h('span', { class: 'delta delta--up' }, `支线 ${pro.tasks.club.clues.length} / 5`),
          ),
          h(
            'div',
            { class: 'rest-row' },
            h('button', { class: 'btn btn--primary', dataset: { sfx: 'confirm' }, onclick: () => game.startPrologue() }, '再走一次'),
            h('button', { class: 'btn btn--quiet', dataset: { sfx: 'menu' }, onclick: () => game.backToTitle() }, '回到标题'),
          ),
        ),
      ),
    ),
  );
}

export function prologueGameOverScreen(game, app) {
  const state = game.state;
  const dead = game.dead;
  return h(
    'div',
    { class: 'screen death' },
    h(
      'div',
      { class: 'death__body' },
      chapter('P R O L O G U E   ·   L O S T'),
      h('div', { class: 'death__name' }, dead === 'san' ? '走失' : '力竭'),
      prose(
        dead === 'san'
          ? ['你停下脚步，发现自己想不起为什么要往前走。', '走廊很长。你站在原地，听见有人叫你的名字，可你已经不想回答了。']
          : ['你的膝盖先碰到地面。球棒从手里滑出去，滚了两圈。', '光从走廊尽头照过来。你想抬手挡一下，但手没有动。'],
      ),
      h(
        'div',
        { class: 'rest-row' },
        h('button', { class: 'btn btn--primary', dataset: { sfx: 'confirm' }, onclick: () => game.startPrologue() }, '从头再来'),
        h('button', { class: 'btn btn--quiet', dataset: { sfx: 'menu' }, onclick: () => game.backToTitle() }, '回到标题'),
      ),
    ),
  );
}

// ── 任务面板 ─────────────────────────────────────────

export function prologueTasksPanel(game, app) {
  const pro = game.state.pro;
  const body = h(
    'div',
    { class: 'tasks' },
    TASK_ORDER.map((id) => {
      const def = PROLOGUE_TASKS[id];
      const data = pro.tasks[id];
      if (!data || !data.unlocked) return null;
      const clues = game.state.clues.map(resolveClue).filter((clue) => clue && clue.task === id);
      return h(
        'div',
        { class: 'task' },
        h(
          'div',
          { class: 'task__head' },
          h('span', { class: `tag ${id === 'main' ? 'tag--talent' : 'tag--item'}` }, TASK_LABELS[id]),
          h('b', {}, def.title),
          h('span', { class: 'task__count' }, `${data.clues.length} / ${def.goal}`),
        ),
        h('p', { class: 'list__desc' }, def.desc),
        clues.length
          ? h(
              'div',
              { class: 'task__clues' },
              clues.map((clue) =>
                h(
                  'div',
                  { class: 'task__clue' },
                  h('b', {}, clue.title),
                  h('span', {}, clue.text),
                ),
              ),
            )
          : h('div', { class: 'faint' }, '还没有找到相关的线索。'),
      );
    }),
    // h('p', { class: 'faint', style: { marginTop: '12px' } }, '图鉴只在标题菜单。序章结束后，这里会显示正篇的任务。'),
  );
  return modalPanel('任务', body, h('button', { class: 'btn btn--quiet', dataset: { sfx: 'menu' }, onclick: () => app.closePanel() }, '关闭'));
}

// ── 预览辅助 ─────────────────────────────────────────

export function cardPreview(card) {
  return getPrologueCard(card.id);
}
