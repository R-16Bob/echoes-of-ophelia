// 测试用角色设定：自由调整属性、专长、初始装备与道具。

import { h } from '../dom.js';
import { chapter } from '../common.js';
import { ALICE } from '../../data/character.js';
import { WEAPONS, OUTFITS, TRINKETS, ITEMS } from '../../data/equipment.js';
import { TALENT_LIST } from '../../data/talents.js';
import { ATTRS } from '../../game/stats.js';

const CONSUMABLE_IDS = ['thermos', 'bandage', 'sedative', 'candy'];

export function createBuildDraft() {
  return {
    attrs: { ...ALICE.attrs },
    talents: [...ALICE.talents],
    equipment: {
      weapon: ALICE.equipment.weapon,
      outfit: ALICE.equipment.outfit,
      trinkets: [...ALICE.equipment.trinkets],
    },
    inventory: ALICE.inventory.map((entry) => ({ ...entry })),
    skipPrologue: true,
  };
}

function weaponOptions() {
  return [{ id: null, name: '空手', damage: 1, acc: 0.7, speed: 40 }, ...Object.values(WEAPONS).filter((weapon) => weapon.id !== 'fists')];
}

export function buildScreen(game, app) {
  const draft = app.ui.build || createBuildDraft();
  app.ui.build = draft;

  const setAttr = (key, delta) => {
    draft.attrs[key] = Math.max(1, Math.min(12, (draft.attrs[key] || 1) + delta));
    app.render();
  };
  const toggleTalent = (id) => {
    draft.talents = draft.talents.includes(id) ? draft.talents.filter((entry) => entry !== id) : [...draft.talents, id];
    app.render();
  };
  const toggleTrinket = (id) => {
    if (draft.equipment.trinkets.includes(id)) {
      draft.equipment.trinkets = draft.equipment.trinkets.filter((entry) => entry !== id);
    } else if (draft.equipment.trinkets.length < 5) {
      draft.equipment.trinkets = [...draft.equipment.trinkets, id];
    }
    app.render();
  };
  const toggleItem = (id) => {
    if (draft.inventory.some((entry) => entry.id === id)) {
      draft.inventory = draft.inventory.filter((entry) => entry.id !== id);
    } else {
      draft.inventory = [...draft.inventory, { id, uses: ITEMS[id]?.maxUses || 1 }];
    }
    app.render();
  };

  return h(
    'div',
    { class: 'screen build' },
    chapter('T E S T   B U I L D'),
    h(
      'div',
      { class: 'build__head' },
      h('div', { class: 'build__title' }, '角色设定'),
      h('p', { class: 'build__sub' }, '只用于测试：自由调整属性、专长、初始装备与道具。开始后仍会正常结算，但这一份配置不会保存。'),
    ),
    h(
      'div',
      { class: 'build__grid' },
      h(
        'section',
        { class: 'build__card' },
        h('div', { class: 'build__label' }, '属性'),
        h(
          'div',
          { class: 'build__attrs' },
          ATTRS.map((attr) =>
            h(
              'div',
              { class: 'build-attr' },
              h('div', { class: 'build-attr__name' }, `${attr.abbr} ${attr.name}`),
              h(
                'div',
                { class: 'build-attr__controls' },
                h('button', { class: 'btn btn--small btn--quiet', onclick: () => setAttr(attr.key, -1) }, '−'),
                h('b', {}, String(draft.attrs[attr.key])),
                h('button', { class: 'btn btn--small btn--quiet', onclick: () => setAttr(attr.key, 1) }, '+'),
              ),
              h('div', { class: 'build-attr__desc' }, attr.desc),
            ),
          ),
        ),
      ),
      h(
        'section',
        { class: 'build__card' },
        h('div', { class: 'build__label' }, `专长 · 已选 ${draft.talents.length}`),
        h(
          'div',
          { class: 'build__talents' },
          TALENT_LIST.map((talent) =>
            h(
              'button',
              {
                class: `build-chip ${draft.talents.includes(talent.id) ? 'build-chip--on' : ''}`.trim(),
                onclick: () => toggleTalent(talent.id),
              },
              h('b', {}, talent.name),
              h('span', {}, talent.effectText || ''),
            ),
          ),
        ),
      ),
      h(
        'section',
        { class: 'build__card' },
        h('div', { class: 'build__label' }, '初始武器'),
        h(
          'div',
          { class: 'build__chips' },
          weaponOptions().map((weapon) =>
            h(
              'button',
              {
                class: `build-chip ${draft.equipment.weapon === weapon.id ? 'build-chip--on' : ''}`.trim(),
                onclick: () => {
                  draft.equipment.weapon = weapon.id;
                  app.render();
                },
              },
              h('b', {}, weapon.name),
              h('span', {}, `${weapon.damage} 伤害 · ${Math.round(weapon.acc * 100)}% · ${weapon.speed}t`),
            ),
          ),
        ),
        h('div', { class: 'build__label' }, '初始服装'),
        h(
          'div',
          { class: 'build__chips' },
          Object.values(OUTFITS).map((outfit) =>
            h(
              'button',
              {
                class: `build-chip ${draft.equipment.outfit === outfit.id ? 'build-chip--on' : ''}`.trim(),
                onclick: () => {
                  draft.equipment.outfit = outfit.id;
                  app.render();
                },
              },
              h('b', {}, outfit.name),
              h('span', {}, outfit.desc || ''),
            ),
          ),
        ),
        h('div', { class: 'build__label' }, `初始饰品 · 最多 5（已选 ${draft.equipment.trinkets.length}）`),
        h(
          'div',
          { class: 'build__chips' },
          Object.values(TRINKETS).map((trinket) =>
            h(
              'button',
              {
                class: `build-chip ${draft.equipment.trinkets.includes(trinket.id) ? 'build-chip--on' : ''}`.trim(),
                onclick: () => toggleTrinket(trinket.id),
              },
              h('b', {}, trinket.name),
              h('span', {}, trinket.desc || ''),
            ),
          ),
        ),
      ),
      h(
        'section',
        { class: 'build__card' },
        h('div', { class: 'build__label' }, '初始道具'),
        h(
          'div',
          { class: 'build__chips' },
          CONSUMABLE_IDS.map((id) => {
            const def = ITEMS[id];
            return h(
              'button',
              {
                class: `build-chip ${draft.inventory.some((entry) => entry.id === id) ? 'build-chip--on' : ''}`.trim(),
                onclick: () => toggleItem(id),
              },
              h('b', {}, def.name),
              h('span', {}, def.desc || ''),
            );
          }),
        ),
        h(
          'label',
          { class: 'build__check' },
          h(
            'button',
            {
              class: `toggle ${draft.skipPrologue ? 'toggle--on' : ''}`.trim(),
              role: 'switch',
              'aria-checked': String(draft.skipPrologue),
              onclick: () => {
                draft.skipPrologue = !draft.skipPrologue;
                app.render();
              },
            },
            h('span', { class: 'toggle__dot' }),
            h('span', { class: 'toggle__label' }, draft.skipPrologue ? '开' : '关'),
          ),
          h('span', {}, '跳过序章，直接进入校园地图'),
        ),
      ),
    ),
    h(
      'div',
      { class: 'build__foot' },
      h(
        'button',
        {
          class: 'btn btn--primary',
          dataset: { sfx: 'confirm' },
          onclick: () => {
            const config = draft;
            app.ui.panel = null;
            app.ui.build = null;
            app.ui.selectedArea = null;
            game.newGame(config);
          },
        },
        '开始游戏',
      ),
      h(
        'button',
        {
          class: 'btn btn--quiet',
          dataset: { sfx: 'menu' },
          onclick: () => {
            app.ui.build = createBuildDraft();
            app.render();
          },
        },
        '恢复默认',
      ),
      h(
        'button',
        {
          class: 'btn btn--quiet',
          dataset: { sfx: 'menu' },
          onclick: () => {
            app.ui.panel = null;
            app.ui.build = null;
            app.render();
          },
        },
        '取消',
      ),
    ),
  );
}
