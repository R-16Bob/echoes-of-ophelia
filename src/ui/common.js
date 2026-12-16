// 通用 UI 组件：插画位、数值条、HUD、侧栏、标签、弹窗外壳。

import { h, paragraphs } from './dom.js';
import { artOf } from '../data/art.js';
import { ATTRS, ATTR_NAME, getCheckValue } from '../game/stats.js';
import { DIFFICULTY } from '../game/checks.js';
import { getTalent } from '../data/talents.js';
import { getCard } from '../data/cards.js';
import { getEquip, ITEMS, modText } from '../data/equipment.js';

/** 插画位。图片缺失时显示占位框，方便后续替换。 */
export function art(key, { ratio = '16x9', cap = null, className = '' } = {}) {
  const frame = h('div', { class: `art art--${ratio} ${className}`.trim() });
  const src = artOf(key);
  if (src) {
    const img = h('img', { src, alt: key, loading: 'lazy' });
    img.addEventListener('error', () => {
      img.remove();
      frame.appendChild(h('div', { class: 'art__blank' }, `插画位 · ${key}`, h('br'), '等待绘制'));
    });
    frame.appendChild(img);
  } else {
    frame.appendChild(h('div', { class: 'art__blank' }, `插画位 · ${key}`));
  }
  if (cap) {
    frame.appendChild(
      h('div', { class: 'art__cap' }, h('span', {}, cap[0]), cap[1] ? h('span', {}, cap[1]) : null),
    );
  }
  return frame;
}

/** 通用悬浮说明：把可见内容包进 .tip-host，说明卡默认隐藏。 */
export function hoverTip(visible, tip) {
  return h('div', { class: 'tip-host' }, visible, h('div', { class: 'slot__tip tip-host__tip' }, tip));
}

export function bar(kind, value, max, { label = '', pips = null } = {}) {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  return h(
    'div',
    { class: 'hud__bar' },
    h('div', { class: 'stat-line' }, h('span', {}, label), h('b', {}, `${value} / ${max}`)),
    h('div', { class: `bar bar--${kind}` }, h('div', { class: 'bar__fill', style: { width: `${pct}%` } })),
    pips
      ? h(
          'div',
          { class: 'pips', title: `疯狂计数 ${pips.value}/${pips.max}` },
          Array.from({ length: pips.max }, (_, i) =>
            h('span', { class: `pip ${i < pips.value ? 'pip--on' : ''}`.trim() }),
          ),
        )
      : null,
  );
}

export function hud(game) {
  const state = game.state;
  if (!state) return null;
  const areaName = game.area ? game.area.name : '校园';
  const mark = game.sanityMark();
  return h(
    'header',
    { class: 'hud' },
    h(
      'div',
      { class: 'hud__id' },
      h('div', { class: 'name' }, '爱丽丝'),
      h('div', { class: 'area' }, areaName),
    ),
    h(
      'div',
      { class: 'hud__bars' },
      bar('hp', state.hp, game.maxHp, { label: '体力 HP' }),
      bar('san', state.san, game.maxSan, {
        label: `理智 SAN · 侵蚀 ${mark.value}/${mark.max}`,
        pips: mark,
      }),
      bar('xp', state.xp, 100, { label: `经验 · LV.${state.level}` }),
    ),
    h(
      'div',
      { class: 'hud__right' },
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

export function rail(game, app) {
  const state = game.state;
  const attrs = game.attrs;
  return h(
    'aside',
    { class: 'rail' },
    h(
      'div',
      { class: 'rail__portrait' },
      art('alice', { ratio: 'portrait' }),
      h('div', { class: 'rail__name' }, h('b', {}, '爱丽丝'), h('span', {}, `LV.${state.level}`)),
      h('div', { class: 'rail__sub' }, `硬币 ${state.coins} · 线索 ${state.clues.length} · 疯狂 ${state.cards.filter((c) => getCard(c.id)?.kind === 'madness').length}`),
    ),
    h(
      'div',
      { class: 'rail__attrs' },
      ATTRS.map((attr) =>
        h(
          'div',
          { class: `rail__attr ${attrs[attr.key] > state.attrs[attr.key] ? 'rail__attr--boost' : ''}` },
          h('span', {}, attr.abbr),
          h('b', {}, String(attrs[attr.key])),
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
      h('button', { class: 'btn btn--quiet', onclick: () => app.openPanel('clues') }, '线索'),
      h('button', { class: 'btn btn--quiet', onclick: () => app.openSaves('save') }, '存档'),
    ),
  );
}

export function stage(game, app, main, { withRail = true } = {}) {
  return h('div', { class: 'stage' }, withRail ? rail(game, app) : null, main);
}

export function chapter(text) {
  return h('div', { class: 'chapter' }, text);
}

export function screenHead(kicker, title, sub) {
  return h(
    'div',
    { class: 'scene-head' },
    h(
      'div',
      {},
      h('div', { class: 'scene-title' }, sub ? h('small', {}, kicker) : null, title),
      sub || null,
    ),
  );
}

export function checkTag(game, check) {
  if (!check) return null;
  const attr = ATTRS.find((a) => a.key === check.attr);
  const diff = DIFFICULTY[check.diff] || DIFFICULTY.normal;
  const target = getCheckValue(game.state, check.attr) - diff.mod;
  const show = !game.settings || game.settings.showRolls;
  return h(
    'span',
    { class: 'tag tag--check' },
    `${attr ? attr.abbr : check.attr} 检定 · ${diff.name}`,
    show ? h('span', { class: 'faint' }, `≤${target}`) : null,
  );
}

export function requiresTag(choice) {
  const req = choice.requires;
  if (!req) return null;
  if (req.talent) {
    const talent = getTalent(req.talent);
    return h('span', { class: 'tag tag--talent' }, `专长 · ${talent ? talent.name : req.talent}`);
  }
  if (req.item) {
    const def = ITEMS[req.item];
    return h('span', { class: 'tag tag--item' }, `持有 · ${req.label || (def ? def.name : req.item)}`);
  }
  if (req.weapon) {
    const def = getEquip(req.weapon);
    return h('span', { class: 'tag tag--item' }, `武器 · ${def ? def.name : req.weapon}`);
  }
  if (req.card) {
    return h('span', { class: 'tag tag--talent' }, `残响 · ${req.label || req.card}`);
  }
  return null;
}

export function combatTag() {
  return h('span', { class: 'tag tag--warn' }, '战斗');
}

export function deltaChips(chips = []) {
  if (!chips.length) return null;
  return h(
    'div',
    { class: 'delta-list' },
    chips.map((chip) => {
      const cls =
        chip.kind === 'hp-up' || chip.kind === 'san-up' || chip.kind === 'coin' || chip.kind === 'clue'
          ? 'delta--up'
          : chip.kind === 'xp'
            ? 'delta--xp'
            : chip.kind === 'hp-down' || chip.kind === 'san-down'
              ? 'delta--down'
              : '';
      return h('span', { class: `delta ${cls}`.trim() }, chip.label);
    }),
  );
}

/** 事件结算的检定结果卡：把属性、骰面、目标值和余量拆开讲清楚。 */
export function checkResult(check, ok, { showRolls = true } = {}) {
  if (!check) return null;
  const success = typeof ok === 'boolean' ? ok : Boolean(check.success);
  const attr = ATTR_NAME[check.attrKey] || '属性';
  const diffName =
    (check.difficulty && check.difficulty.name) || (DIFFICULTY[check.diff] || DIFFICULTY.normal).name;
  const hasRoll = showRolls && check.die != null && check.target != null;
  const die = Number(check.die);
  const target = Number(check.target);
  const margin = target - die;
  const bonus = Number(check.bonus) || 0;
  return h(
    'div',
    { class: `check-result ${success ? 'check-result--ok' : 'check-result--fail'}` },
    h(
      'div',
      { class: 'check-result__main' },
      h('div', { class: 'check-result__kicker' }, `ABILITY CHECK${diffName ? ` · ${diffName}` : ''}`),
      h(
        'div',
        { class: 'check-result__line' },
        h('b', { class: 'check-result__attr' }, `${attr}检定`),
        hasRoll
          ? h(
              'span',
              { class: 'check-roll' },
              h('span', { class: 'check-roll__cell' }, h('small', {}, '1d12 出目'), h('b', {}, String(die))),
              h('span', { class: 'check-roll__cmp' }, success ? '≤' : '>'),
              h('span', { class: 'check-roll__cell' }, h('small', {}, '目标值'), h('b', {}, String(target))),
              bonus ? h('em', { class: 'check-roll__bonus' }, `含加值 ${bonus > 0 ? '+' : ''}${bonus}`) : null,
            )
          : h('span', { class: 'check-result__hidden' }, '已隐藏检定数值'),
      ),
      hasRoll ? h('div', { class: 'check-result__rule' }, '成功条件：掷出 ≤ 目标值') : null,
    ),
    h(
      'div',
      { class: 'check-result__verdict' },
      h('b', {}, success ? '成功' : '失败'),
      h(
        'small',
        {},
        hasRoll ? (margin >= 0 ? `余量 +${margin}` : `超出 ${-margin}`) : success ? '检定通过' : '检定未通过',
      ),
    ),
  );
}

/**
 * 统一窗口外壳：标题眉标 / 标题 / 关闭按钮 / 内容区 / 操作区。
 * 所有从首页进入的设置类页面与游戏内浮层都复用这一套结构。
 * 关闭按钮走 data-close-panel 委托，不需要把 app 传进来。
 */
export function windowPanel({
  title,
  kicker = '',
  body,
  foot = null,
  closable = false,
  wide = false,
  className = '',
} = {}) {
  const cls = `modal ${wide ? 'modal--wide' : ''} ${className}`.trim();
  return h(
    'div',
    { class: cls },
    h(
      'div',
      { class: 'modal__panel' },
      h(
        'div',
        { class: 'modal__head' },
        h(
          'div',
          { class: 'modal__head-text' },
          kicker ? h('div', { class: 'modal__kicker' }, kicker) : null,
          h('div', { class: 'modal__title' }, title),
        ),
        closable
          ? h(
              'button',
              {
                class: 'modal__close',
                type: 'button',
                title: '关闭 · Esc',
                'aria-label': '关闭',
                dataset: { sfx: 'menu', closePanel: true },
              },
              '×',
            )
          : null,
      ),
      h('div', { class: 'modal__body' }, body),
      foot
        ? h(
            'div',
            { class: 'modal__foot' },
            closable
              ? h(
                  'div',
                  { class: 'modal__hint' },
                  h('kbd', {}, 'Esc'),
                  '关闭',
                  h('span', { class: 'modal__hint-dot' }, '·'),
                  '点击空白处返回',
                )
              : null,
            foot,
          )
        : null,
    ),
  );
}

/** 游戏内强制选择弹窗（升级 / 卡牌）：没有关闭按钮，不能任意跳过。 */
export function modalPanel(title, body, foot, options = {}) {
  return windowPanel({ title, body, foot, ...options });
}

/** 可关闭的应用窗口：设置、图鉴、存档等；统一带眉标和右上角关闭。 */
export function appPanel(title, body, foot, kicker = '') {
  return windowPanel({ title, kicker, body, foot, closable: true });
}

export function talentCard(talent, onclick) {
  return h(
    'button',
    { class: 'talent', onclick },
    h('span', { class: 'talent__tag' }, '专长'),
    h('b', {}, talent.name),
    h('p', {}, talent.flavor || talent.desc || ''),
    talent.mods && Object.keys(talent.mods).length
      ? h('span', { class: 'slot__mods' }, modText(talent.mods))
      : talent.effectText
        ? h('span', { class: 'slot__mods' }, talent.effectText)
        : null,
  );
}

export function cardBadge(entry) {
  const def = getCard(entry.id);
  if (!def) return null;
  return h('span', { class: `tag ${entry.kind === 'madness' ? 'tag--warn' : 'tag--talent'}` }, def.name);
}

export function emptyRow(text) {
  return h('div', { class: 'list__empty' }, text);
}

export function prose(lines, cls = '') {
  return h('div', { class: `prose ${cls}`.trim() }, paragraphs(lines));
}
