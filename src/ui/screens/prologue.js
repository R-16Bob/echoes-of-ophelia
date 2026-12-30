// 序章「西馆的午后」界面。

import { h } from '../dom.js';
import {
  art, bar, chapter, checkResult, checkTag, modalPanel, prose, requiresTag,
} from '../common.js';
import { artOf } from '../../data/art.js';
import { getCast, getFace, faceSrc, NARRATOR } from '../../data/cast.js';
import { getScene, sceneChoice } from '../../data/prologue/script.js';
import { ATTRS, ATTR_NAME } from '../../game/stats.js';
import { getPrologueCard } from '../../data/prologue/cards.js';
import { PROLOGUE_TASKS, TASK_LABELS, SHOP_INTRO_SOLO } from '../../data/prologue/meta.js';
import { getRoom, ROOM_ORDER } from '../../data/prologue/rooms.js';
import { PROLOGUE_FLOW } from '../../data/prologue/flow.js';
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

// ── 对话 ─────────────────────────────────────────────

/** 这个角色在第 index 行该用哪个表情：沿用他上一句写明的表情，没有就用默认。 */
function faceAt(scene, castId, index) {
  for (let i = Math.min(index, scene.lines.length - 1); i >= 0; i -= 1) {
    const line = scene.lines[i];
    if (line.who === castId && line.face) return line.face;
  }
  return null;
}

/**
 * 一张表情半身像。外层是裁剪窗口（头顶到对话框上沿），内层是整张图：
 * scale 把这一张放大到统一的头部大小，top 把头顶对齐到窗口顶边，
 * 多出来的下半截被窗口裁掉（落在对话框后面）。
 */
export function faceBox(cast, faceName) {
  const face = getFace(cast.id, faceName);
  const box = h('div', { class: 'dlg__face' }, h('img', { class: 'dlg__face-img', src: faceSrc(cast.id, faceName), alt: '' }));
  box.style.setProperty('--face-scale', String(face.scale || 1));
  box.style.setProperty('--face-top', String(face.top || 0));
  return box;
}

/** 结尾选项面板：提示语 + 选项按钮（编号 / 文字 / 可选副标题）。 */
function choiceBar(choice, total, onChoose) {
  return h(
    'div',
    { class: 'dlg__bar dlg__bar--choice' },
    choice.prompt ? h('div', { class: 'dlg__prompt' }, choice.prompt) : null,
    h(
      'div',
      { class: 'dlg__options' },
      choice.options.map((option, index) =>
        h(
          'button',
          {
            class: 'dlg__option',
            dataset: { sfx: 'menu' },
            onclick: () => {
              if (onChoose) onChoose(index);
            },
          },
          h('span', { class: 'dlg__option-idx' }, String(index + 1).padStart(2, '0')),
          h(
            'span',
            { class: 'dlg__option-body' },
            h('span', { class: 'dlg__option-label' }, option.text),
            option.hint ? h('span', { class: 'dlg__option-hint' }, option.hint) : null,
          ),
        ),
      ),
    ),
    h(
      'div',
      { class: 'dlg__foot' },
      h('span', { class: 'faint' }, `${total} / ${total}`),
      h('span', { class: 'dlg__next' }, '选择后继续'),
    ),
  );
}

/**
 * 场景开场转场：进入第一个场景是梦醒，用一次眨眼把画面从黑暗里睁开。
 * 只在该场景第一句播放；下一页或换场景自然消失。
 */
const SCENE_ENTER_FX = { a0_gate: 'wake' };

/** 开场转场时长（毫秒），与 prologue.css 里 wake 动画的 1.45s 保持一致；转场期间先不打字。 */
const ENTER_FX_DELAY = { wake: 1450 };

/**
 * 剧情演出的画面。普通剧情与战斗内演出共用这一份，只是宿主不同：
 * 整屏（screen）或盖在战斗界面上的叠层（overlay）。
 * 版式：表情半身像浮在对话框上方，说话的人亮，其余淡出；不在 cast 里的角色不渲染，
 * cast 为空或未填时不显示任何立绘，只留背景与台词。
 * 结尾有选项（opts.choosing）时，对话框换成选项面板，角色全部淡出等玩家选。
 */
export function dialogueView(game, app, scene, index, opts = {}) {
  const {
    overlay = false,
    choosing = false,
    onAdvance = () => {},
    onChoose = null,
    onSkip = null,
    chapterText = 'P R O L O G U E   ·   西 馆 的 午 后',
  } = opts;
  const line = scene.lines[index];
  if (!line) return h('div', { class: 'screen' });
  const total = scene.lines.length;
  const choice = choosing ? sceneChoice(scene) : null;
  const atChoice = Boolean(choice);
  const enterFx = !atChoice && index === 0 ? SCENE_ENTER_FX[scene.id] : null;
  const cast = (Array.isArray(scene.cast) ? scene.cast : [])
    .map((id) => getCast(id))
    .filter(Boolean)
    .sort((a, b) => (a.side === 'right' ? 1 : 0) - (b.side === 'right' ? 1 : 0));
  // 选项界面不指定说话者：所有角色淡出，把注意力留给选项。
  const speaker = !atChoice && line.who && line.who !== NARRATOR ? getCast(line.who) : null;
  const bgKey = line.bg || scene.bg;
  const bgSrc = overlay ? null : (bgKey ? artOf(bgKey) : null);
  const typingKey = `${scene.id || 'scene'}:${index}`;
  const hasTyping = Boolean(app && typeof app.prepareTyping === 'function');
  if (hasTyping && !atChoice) {
    app.prepareTyping(typingKey, line.text, enterFx ? ENTER_FX_DELAY[enterFx] || 0 : 0);
  }
  const typing = !atChoice && hasTyping && app.isTyping(typingKey);
  const shownText = atChoice ? '' : hasTyping ? app.visibleTyping(typingKey, line.text) : line.text;
  const handleAdvance = () => {
    // 打字途中第一次点击先把整句显完，第二次才翻到下一句。
    if (hasTyping && app.completeTyping()) return;
    onAdvance();
  };

  return h(
    'div',
    { class: `${overlay ? 'dlg dlg--overlay' : 'screen dlg'}${atChoice ? ' dlg--choice' : ''}${enterFx ? ` dlg--${enterFx}` : ''}` },
    h('div', { class: 'dlg__bg' }, bgSrc ? h('img', { class: 'dlg__bg-img', src: bgSrc, alt: '' }) : null),
    h(
      'div',
      { class: 'dlg__top' },
      h('div', { class: 'dlg__chapter' }, chapter(scene.title || chapterText)),
      onSkip && !atChoice
        ? h(
            'div',
            { class: 'dlg__tools' },
            h('button', { class: 'btn btn--quiet btn--small', dataset: { sfx: 'menu' }, onclick: onSkip }, '跳过'),
          )
        : null,
    ),
    h(
      'div',
      { class: `dlg__stage dlg__stage--${cast.length}` },
      cast.map((member) => {
        const speaking = Boolean(speaker && speaker.id === member.id);
        const face = speaking ? line.face || faceAt(scene, member.id, index) : faceAt(scene, member.id, index);
        return h(
          'div',
          { class: `dlg__actor ${speaking ? 'is-speaking' : ''}`.trim() },
          faceBox(member, face),
        );
      }),
    ),
    atChoice
      ? choiceBar(choice, total, onChoose)
      : h(
          'div',
          { class: 'dlg__bar', onclick: handleAdvance },
          speaker ? h('div', { class: `dlg__name dlg__name--${speaker.id}` }, speaker.name) : null,
          h(
            'div',
            { class: `dlg__text ${typing ? 'dlg__text--typing' : ''}`.trim(), dataset: { typingKey } },
            shownText,
          ),
          h(
            'div',
            { class: 'dlg__foot' },
            h('span', { class: 'faint' }, `${index + 1} / ${total}`),
            h('span', { class: 'dlg__next' }, typing ? '点击显示全部' : '点击继续'),
          ),
        ),
    enterFx === 'wake'
      ? h(
          'div',
          { class: 'dlg__wake', 'aria-hidden': 'true' },
          h('div', { class: 'dlg__lid dlg__lid--top' }),
          h('div', { class: 'dlg__lid dlg__lid--bottom' }),
        )
      : null,
  );
}

export function prologueDialogueScreen(game, app) {
  const pro = game.state.pro;
  const scene = pro && pro.scene ? game.prologue.scene() : null;
  if (!scene) return h('div', { class: 'screen' });
  return dialogueView(game, app, scene, pro.scene.index, {
    choosing: Boolean(pro.scene.choosing),
    onAdvance: () => game.prologue.advanceDialogue(),
    onChoose: (index) => game.prologue.chooseOption(index),
    onSkip: () => game.prologue.skipDialogue(),
  });
}

/** 战斗内演出：盖在战斗界面上的叠层，播完回到战斗。 */
export function combatCueOverlay(game, app) {
  const combat = game.combat;
  const cue = combat && combat.pendingCue;
  if (!cue) return null;
  const scene = getScene(cue.id);
  if (!scene) return null;
  return dialogueView(game, app, scene, cue.index, {
    overlay: true,
    onAdvance: () => combat.advanceCue(),
    onSkip: () => combat.skipCue(),
  });
}
// ── 地图 ─────────────────────────────────────────────

/** 进度条下的一句话：告诉玩家现在该去哪、还差几次。 */
function nextStepText(game) {
  const pro = game.state.pro;
  const ctl = game.prologue;
  const node = ctl.currentNode();
  if (!node) return '西馆里已经没有别的动静了。';
  const room = getRoom(node.room);
  const far = !ctl.canReach(node.room);
  if (ctl.storyReady(node.room)) {
    return far ? `「${room.name}」里有动静——先回走廊，再过去看看。` : `「${room.name}」里有动静——过去看看。`;
  }
  const per = pro.duo ? 6 : 10;
  const left = Math.max(1, Math.ceil((node.at - pro.progress) / per));
  return far
    ? `先回走廊，再到「${room.name}」调查约 ${left} 次 → ${node.title}`
    : `在「${room.name}」再调查约 ${left} 次 → ${node.title}`;
}

function planRoom(game, app, id, selectedId) {
  const def = getRoom(id);
  const ctl = game.prologue;
  const pro = game.state.pro;
  const state = ctl.roomState(id);
  const here = pro.room === id;
  const stats = ctl.roomCardStats(id);
  const story = ctl.storyReady(id);
  const advance = ctl.advanceRoom() === id;
  const far = state === 'open' && !here && !ctl.canReach(id);
  let meta;
  if (state === 'sealed') meta = '已关闭';
  else if (state === 'locked') meta = '锁着';
  else if (def.safehouse) meta = '安全屋';
  else if (story) meta = far ? '有动静 · 要先回走廊' : '有动静';
  else if (far) meta = '要先回走廊';
  else if (!stats.total) meta = '只有通用事件';
  else meta = `专属 ${stats.seen} / ${stats.total}`;
  return h(
    'button',
    {
      class: [
        'plan-room',
        id === selectedId ? 'plan-room--selected' : '',
        here ? 'plan-room--here' : '',
        state !== 'open' ? 'plan-room--off' : '',
        story ? 'plan-room--story' : '',
        advance && state === 'open' ? 'plan-room--advance' : '',
      ].filter(Boolean).join(' '),
      style: {
        gridColumn: `${def.at.col} / span ${def.at.w || 1}`,
        gridRow: `${def.at.row} / span ${def.at.h || 1}`,
      },
      dataset: { sfx: 'menu' },
      onclick: () => app.selectProRoom(id),
    },
    h('div', { class: 'plan-room__head' }, h('b', {}, def.name), here ? h('span', { class: 'plan-room__here' }, '你在这里') : null),
    h('div', { class: 'plan-room__meta' }, meta),
    advance && state === 'open' ? h('div', { class: 'plan-room__flag' }, '推进探索度') : null,
  );
}

function roomAction(game, id) {
  const ctl = game.prologue;
  const pro = game.state.pro;
  const def = getRoom(id);
  const state = ctl.roomState(id);
  const here = pro.room === id;
  const story = ctl.storyReady(id);
  const advance = ctl.advanceRoom() === id;
  if (state === 'sealed' || state === 'locked') {
    return { label: ctl.roomLockHint(id), hint: '', disabled: true, primary: false };
  }
  if (def.safehouse) {
    return { label: '只能在剧情里进去', hint: '保健室是歇脚的地方，不会抽事件卡', disabled: true, primary: false };
  }
  if (here) {
    if (story) return { label: '进去看看', hint: '这里有动静', disabled: false, primary: true };
    return {
      label: `调查${def.name}`,
      hint: advance ? '在这里调查会推进探索度' : '在这里调查不推进探索度，但能找到线索和物资',
      disabled: false,
      primary: true,
    };
  }
  if (!ctl.canReach(id)) {
    return {
      label: '要先回到走廊',
      hint: `从这里没有门直通${def.name}`,
      disabled: true,
      primary: false,
    };
  }
  if (ctl.needsCorridor(id)) {
    return {
      label: '移动到走廊',
      hint: '穿过走廊会抽一张走廊事件卡',
      disabled: false,
      primary: true,
    };
  }
  // 已经站在走廊：推门就是，不用再抽卡。
  return {
    label: story ? `去${def.name}看看` : `去${def.name}调查`,
    hint: story
      ? '走廊就在身后，过去不会抽事件卡'
      : advance ? '走廊就在身后，不会抽卡；在这里调查会推进探索度' : '走廊就在身后，不会抽卡；在这里调查不推进探索度',
    disabled: false,
    primary: true,
  };
}

export function prologueMapScreen(game, app) {
  const pro = game.state.pro;
  const ctl = game.prologue;
  const selectedId = app.ui.proRoom && getRoom(app.ui.proRoom) ? app.ui.proRoom : pro.room;
  const def = getRoom(selectedId);
  const stats = ctl.roomCardStats(selectedId);
  const action = roomAction(game, selectedId);
  const advance = ctl.advanceRoom() === selectedId;
  const clueRooms = pro.clueRooms || {};
  const clues = game.state.clues
    .map(resolveClue)
    .filter((clue) => clue && clueRooms[clue.id] === selectedId);
  return h(
    'div',
    { class: 'screen screen--fit' },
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
          { class: 'pro-map' },
          h(
            'div',
            { class: 'panel pro-map__plan' },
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
            h(
              'div',
              { class: 'progress progress--big progress--nodes' },
              h('div', { class: 'progress__fill', style: { width: `${pro.progress}%` } }),
              PROLOGUE_FLOW.map((node) =>
                h('div', {
                  class: `progress__node ${pro.done.includes(node.id) ? 'progress__node--done' : ''}`.trim(),
                  style: { left: `${node.at}%` },
                  title: `${node.at}% · ${node.title}`,
                }),
              ),
            ),
            h('div', { class: 'pro-map__next' }, nextStepText(game)),
            h(
              'div',
              { class: 'plan' },
              ROOM_ORDER.map((id) => planRoom(game, app, id, selectedId)),
            ),
          ),
          h(
            'div',
            { class: 'panel pro-map__detail' },
            h(
              'div',
              { class: 'room-detail__head' },
              h('small', {}, def.en),
              h('b', {}, def.name),
            ),
            h('p', { class: 'room-detail__desc' }, def.desc),
            h(
              'div',
              { class: 'room-detail__rows' },
              def.safehouse
                ? h('div', { class: 'room-detail__row' }, h('span', {}, '性质'), h('b', {}, '安全屋 · 只补给'))
                : h('div', { class: 'room-detail__row' }, h('span', {}, '专属事件'), h('b', {}, `${stats.seen} / ${stats.total}`)),
              h(
                'div',
                { class: 'room-detail__row' },
                h('span', {}, '探索度'),
                h('b', {}, advance ? '在这里调查会推进' : '在这里调查不推进'),
              ),
              h(
                'div',
                { class: 'room-detail__row' },
                h('span', {}, '已发现'),
                h('b', {}, clues.length ? clues.map((clue) => clue.title).join('、') : '还没有线索'),
              ),
            ),
            h(
              'div',
              { class: 'room-detail__foot' },
              h(
                'button',
                {
                  class: `btn ${action.primary ? 'btn--primary' : 'btn--quiet'} btn--block`,
                  disabled: action.disabled,
                  dataset: { sfx: 'confirm' },
                  onclick: () => game.prologue.explore(selectedId),
                },
                h('span', {}, action.label),
                action.hint ? h('span', { class: 'btn__hint' }, action.hint) : null,
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

export function prologueMilestoneScreen(game, app) {
  const pro = game.prologue;
  const p = pro.p;
  const m = p.milestone || { title: '某个时刻', en: 'STORY EVENT', text: [], label: '继续' };
  return h(
    'div',
    { class: 'screen screen--fit' },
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
          h('div', { class: 'scene-art' }, art('event_default', { ratio: '21x9' })),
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


// ── 事件 ─────────────────────────────────────────────

export function prologueEventScreen(game, app) {
  const pro = game.state.pro;
  const event = game.prologue.event();
  if (!event) return prologueMapScreen(game, app);
  const room = getRoom(pro.eventRoom) || getRoom(pro.room);
  return h(
    'div',
    { class: 'screen screen--fit screen--event' },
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
          { class: 'panel scene-panel event-panel' },
          h(
            'div',
            { class: 'scene-head' },
            h('div', { class: 'scene-title' }, event.title),
            h(
              'div',
              { class: 'event-panel__tags' },
              room ? h('span', { class: 'tag tag--item' }, `${room.name} · ${room.en}`) : null,
              h('span', { class: 'tag' }, pro.duo ? '双人' : '独自'),
            ),
          ),
          h('div', { class: 'scene-art scene-art--slim' }, art(room ? room.art : 'event_default', { ratio: '21x9' })),
          prose(event.text),
          h(
            'div',
            { class: 'choices' },
            event.choices.map((choice, index) => {
              const availability = game.prologue.choiceAvailable(choice);
              return h(
                'button',
                {
                  class: `choice ${availability.ok ? '' : 'choice--locked'}`.trim(),
                  disabled: !availability.ok,
                  dataset: { sfx: 'menu' },
                  onclick: () => game.prologue.choose(index),
                },
                h('span', { class: 'choice__index' }, String(index + 1).padStart(2, '0')),
                h(
                  'span',
                  { class: 'choice__body' },
                  h('span', { class: 'choice__label' }, choice.label),
                  h('span', { class: 'choice__hint' }, availability.ok ? choice.hint || '' : availability.reason),
                ),
                h(
                  'span',
                  { class: 'choice__tags' },
                  choice.check ? checkTag(game, choice.check) : null,
                  requiresTag(choice),
                ),
              );
            }),
          ),
        ),
      ),
    ),
  );
}

function resultTone(line) {
  const text = String(line);
  if (/过度警觉|用掉了|失去|^HP\s*-|^心\s*-/.test(text)) return 'cost';
  if (/^获得|^线索|^支线任务|^水果糖/.test(text)) return 'reward';
  if (/^HP\s*\+|^心\s*\+|^硬币|^思念/.test(text)) return 'gain';
  return 'note';
}

function resultAmount(line) {
  const text = String(line).trim();
  const match = text.match(/^(.*?)\s*([+＋-]\s*\d+.*)$/);
  if (!match || !match[1].trim()) return null;
  return { label: match[1].trim(), value: match[2].replace(/\s+/g, '') };
}

/** 事件结算的「所得与变化」：数字项拆成标签 + 数值，并按收益 / 代价 / 奖励着色。 */
function resultChanges(lines) {
  if (!lines || !lines.length) return null;
  return h(
    'div',
    { class: 'result-changes' },
    h('div', { class: 'result-changes__head' }, h('b', {}, '所得与变化'), h('small', {}, 'CHANGES')),
    h(
      'div',
      { class: 'result-changes__list' },
      lines.map((line) => {
        const tone = resultTone(line);
        const amount = resultAmount(line);
        return h(
          'span',
          { class: `delta delta--rich delta--${tone}` },
          amount
            ? [h('span', { class: 'delta__label' }, amount.label), h('b', { class: 'delta__value' }, amount.value)]
            : String(line),
        );
      }),
    ),
  );
}

export function prologueOutcomeScreen(game, app) {
  const pro = game.state.pro;
  const outcome = pro.outcome;
  if (!outcome) return prologueMapScreen(game, app);
  const showRolls = !game.settings || game.settings.showRolls !== false;
  return h(
    'div',
    { class: 'screen screen--fit screen--event screen--result' },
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
          { class: `panel scene-panel result-panel ${outcome.ok ? 'result-panel--ok' : 'result-panel--fail'}` },
          h(
            'div',
            { class: 'scene-head' },
            h('div', { class: 'scene-title' }, h('small', {}, outcome.ok ? 'CONTINUE' : 'SETBACK'), outcome.title),
          ),
          outcome.check ? checkResult(outcome.check, outcome.ok, { showRolls }) : null,
          prose([outcome.text], 'result-text'),
          resultChanges(outcome.lines),
          h(
            'div',
            { class: 'rest-row result-actions' },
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

function cardKindLabel(card) {
  if (card.kind === 'erosion') return '侵蚀 · 会留下';
  if (card.permanentDuo) return '觉醒 · 同行';
  return card.rounds ? '觉醒 · 三回合' : '觉醒 · 下一场战斗';
}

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
          h('div', { class: 'pcard__kind' }, cardKindLabel(card)),
          h('div', { class: 'pcard__name' }, card.name),
          h('div', { class: 'pcard__en' }, card.en || ''),
          h('div', { class: 'pcard__text' }, card.text),
          h('div', { class: 'pcard__effect' }, card.effectText),
        ),
      ),
    ),
  );
}

/** 残响获得 / 失去的演出：一张放大的卡 + 标题，确认后继续流程。 */
export function prologueCardRevealScreen(game, app) {
  const pro = game.state.pro;
  const reveal = pro && pro.cardReveal;
  const card = reveal && getPrologueCard(reveal.cardId);
  if (!reveal || !card) return h('div', { class: 'screen' });
  const gain = reveal.mode !== 'lose';
  const name = card.name || reveal.cardId;
  return h(
    'div',
    { class: `screen card-reveal ${gain ? 'card-reveal--gain' : 'card-reveal--lose'}` },
    h('div', { class: 'card-reveal__aura', 'aria-hidden': 'true' }),
    h(
      'div',
      { class: 'card-reveal__body' },
      h(
        'div',
        { class: 'card-reveal__head' },
        chapter(gain ? 'R E S O N A N C E' : 'R E S O N A N C E   ·   L O S T'),
        h('h2', { class: 'card-reveal__title' }, `${gain ? '获得残响' : '失去残响'} · ${name}`),
        h(
          'p',
          { class: 'card-reveal__lead' },
          gain ? '回应她的那只手，成了此刻最清晰的东西。' : '她松开了手。那份温度正从掌心退去。',
        ),
      ),
      h(
        'div',
        { class: 'card-reveal__stage' },
        h(
          'div',
          { class: `pcard pcard--${card.kind} card-reveal__card${gain ? '' : ' card-reveal__card--lost'}` },
          h('div', { class: 'pcard__kind' }, cardKindLabel(card)),
          h('div', { class: 'pcard__name' }, name),
          h('div', { class: 'pcard__en' }, card.en || ''),
          h('div', { class: 'pcard__text' }, card.text),
          h('div', { class: 'pcard__effect' }, card.effectText),
          gain ? null : h('div', { class: 'card-reveal__stamp' }, '已失去'),
        ),
      ),
      h(
        'p',
        { class: 'card-reveal__note' },
        gain ? `残响「${name}」会一直留在你身上。` : `残响「${name}」从你身上消散了。`,
      ),
      h(
        'button',
        {
          class: 'btn btn--primary card-reveal__btn',
          dataset: { sfx: gain ? 'card' : 'hurt' },
          onclick: () => game.prologue.continueCardReveal(),
        },
        gain ? '收下' : '继续',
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
          h('p', { class: 'prose' }, pro.duo
            ? '奥菲莉亚把硬币一枚枚排在机器顶上，又用指尖把它们排整齐：「看到那个棒球棒了吗？买它，这样你手里就有防身的家伙了。」'
            : SHOP_INTRO_SOLO),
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
    { class: 'screen screen--fit' },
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
  return modalPanel(
    '任务',
    body,
    h('button', { class: 'btn btn--quiet', dataset: { sfx: 'menu', closePanel: true } }, '关闭'),
    { kicker: 'TASKS', closable: true },
  );
}

// ── 预览辅助 ─────────────────────────────────────────

export function cardPreview(card) {
  return getPrologueCard(card.id);
}
