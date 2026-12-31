// 角色卡 / 背包 / 线索（以浮层形式打开）。

import { h } from '../dom.js';
import { art, bar, appPanel, emptyRow } from '../common.js';
import { ATTRS, ATTR_NAME, getWeaponReport, modSources, getCheckEffects } from '../../game/stats.js';
import { checkEffectText } from '../../game/checkEffects.js';
import { SLOT_LABEL, DAMAGE_TYPES, modText, getEquip, ITEMS } from '../../data/equipment.js';
import { getSkill, UNIVERSAL_SKILLS } from '../../data/skills.js';
import { getTalent } from '../../data/talents.js';
import { getCard } from '../../data/cards.js';
import { getPrologueCard } from '../../data/prologue/cards.js';
import { resolveClue } from '../../data/clues.js';
import { CODEX_CATEGORIES, getCodexCategory } from '../../data/codex.js';
import { formatSaveTime, formatPlayTime } from '../../game/save.js';
import { prologueTasksPanel } from './prologue.js';

export function panelFor(game, app, id) {
  if (id === 'settings') return settingsPanel(game, app);
  if (id === 'saves') return savePanel(game, app);
  if (id === 'codex') return codexPanel(game, app);
  if (id === 'dev') return devPanel(game, app);
  if (id === 'tasks' && game.mode === 'prologue') return prologueTasksPanel(game, app);
  if (id === 'tasks') return tasksPanel(game, app);
  if (!game.state) return null;
  if (id === 'character') return characterPanel(game, app);
  if (id === 'inventory') return inventoryPanel(game, app);
  if (id === 'skills') return skillsPanel(game, app);
  if (id === 'clues') return cluesPanel(game, app);
  return null;
}

function closeFoot(app) {
  return h('button', { class: 'btn btn--quiet', dataset: { sfx: 'menu', closePanel: true } }, '关闭');
}

/** 开发者模式：把散落在首页 / 设置里的测试入口集中到这里。 */
export function devPanel(game, app) {
  const body = h(
    'div',
    { class: 'window-doc' },
    h(
      'div',
      { class: 'modal__section' },
      h('h4', {}, '角色设定 · TEST BUILD'),
      h('p', { class: 'list__desc' }, '自由调整属性、专长、初始装备与道具，并可跳过序章直接进地图。只影响这一局，不写入存档。'),
      h(
        'div',
        { class: 'rest-row', style: { marginTop: '10px' } },
        h('button', { class: 'btn btn--quiet', dataset: { sfx: 'menu' }, onclick: () => app.openBuild() }, '打开角色设定'),
      ),
    ),
    h(
      'div',
      { class: 'modal__section' },
      h('h4', {}, '图鉴 · 测试'),
      h('p', { class: 'list__desc' }, '只影响本机的图鉴记录，不改变当前这一局。'),
      h(
        'div',
        { class: 'rest-row', style: { marginTop: '10px' } },
        h(
          'button',
          {
            class: 'btn btn--small btn--quiet',
            onclick: () => {
              game.unlockAllCodex();
              game.notify('图鉴已全部解锁。');
            },
          },
          '解锁全部图鉴',
        ),
        h(
          'button',
          {
            class: 'btn btn--small btn--danger',
            onclick: () => {
              game.resetCodex();
              game.notify('图鉴已重置为全部未解锁。');
            },
          },
          '重置图鉴',
        ),
      ),
    ),
    h(
      'div',
      { class: 'modal__section' },
      h('h4', {}, '开发预览'),
      h('p', { class: 'list__desc' }, '地址后加 ?dev=xxx 可直接跳到指定界面（如 ?dev=title、?dev=build、?dev=prologue-map），详见 README 的预览参数表。正式游玩不要带这些参数。'),
    ),
  );
  return appPanel('开发者模式', body, closeFoot(app), 'DEV MODE');
}

function equipName(id) {
  if (!id) return '空';
  if (id === 'thermos') return '爱丽丝的保温杯';
  const def = getEquip(id) || ITEMS[id];
  return def ? def.name : id;
}

/** 悬浮说明：名称 / 描述 / 效果 / （武器）技能组 */
function equipTip(def, { weapon = false } = {}) {
  if (!def) return null;
  const mods = modText(def.mods || {});
  const skillIds = weapon ? [def.basic, ...(def.skills || [])].filter(Boolean) : [];
  const type = weapon ? DAMAGE_TYPES[def.damageType] : null;
  return h(
    'div',
    { class: 'slot__tip' },
    h('b', {}, def.name),
    def.desc ? h('p', {}, def.desc) : null,
    type
      ? h(
          'div',
          { class: 'slot__mods' },
          h('span', { class: 'tag tag--warn', title: type.desc }, `伤害类型 · ${type.name}`),
          h('span', { class: 'tag' }, `武器属性 · ${ATTR_NAME[def.attr] || def.attr}`),
        )
      : null,
    mods.length ? h('div', { class: 'slot__mods' }, mods.map((line) => h('span', { class: 'tag' }, line))) : null,
    weapon
      ? h(
          'div',
          { class: 'slot__skills' },
          h('div', { class: 'slot__skills-head' }, '技能组'),
          h('div', { class: 'slot__mods' },
            skillIds.map((id) => {
              const skill = getSkill(id);
              return h('span', { class: 'tag' }, `${skill.name} · ${skill.cost}t`);
            }),
          ),
        )
      : null,
  );
}

/** 专长 / 卡牌的修正标签 */
function effectTags(mods) {
  const lines = modText(mods || {});
  return lines.length ? h('div', { class: 'slot__mods' }, lines.map((line) => h('span', { class: 'tag' }, line))) : null;
}

/** 修正一览：把装备、专长、残响全部加总后的最终数值，按生命/攻防/检定/资源分组。 */
function summaryRows(game, report) {
  const m = game.mods();
  const signed = (value, suffix = '') => `${value > 0 ? '+' : ''}${value}${suffix}`;
  const mod = (value, suffix = '') => (value ? signed(value, suffix) : '—');
  const hpTaken = -(m.dmgTaken + m.hpDmgTaken);
  const sanTaken = -(m.dmgTaken + m.sanDmgTaken);
  const attrBonus = (key) => (m.checkBonus || 0) + (key === 'per' ? (m.perCheckBonus || 0) : 0);
  const group = (label) => h('div', { class: 'summary__group' }, label);
  const row = (label, value, note = '') =>
    h(
      'div',
      { class: 'summary__row' },
      h('span', { class: 'summary__label' }, label),
      h('b', {}, value),
      note ? h('span', { class: 'summary__note' }, note) : null,
    );
  const drain = m.sanPerRound
    ? m.sanPerRound > 0
      ? `-${m.sanPerRound}`
      : `+${-m.sanPerRound}`
    : '—';
  const checkFx = getCheckEffects(game.state).map((effect) => checkEffectText(effect, ATTR_NAME)).join(' · ') || '—';
  return h(
    'div',
    { class: 'summary__grid' },
    group('生命与心'),
    row('体力上限', `${game.maxHp}`, m.maxHp ? signed(m.maxHp) : ''),
    row('心上限', `${game.maxSan}`, m.maxSan ? signed(m.maxSan) : ''),
    row('HP 受伤修正', mod(hpTaken), hpTaken ? '正数为减伤' : ''),
    row('心受伤修正', mod(sanTaken), sanTaken ? '正数为减伤' : ''),
    row('HP 治疗加成', mod(m.healBonus)),
    row('心治疗加成', mod(m.sanOnHeal)),

    group('攻击'),
    row('命中加成', mod(m.hitBonus, '%')),
    row('伤害加成', mod(m.dmgBonus)),
    row('行动耗时', mod(m.timeBonus, '%'), m.timeBonus ? '正数为加速' : ''),
    row('当前命中', `${report.totalHit}%（不含敌人 POW）`, `${report.weaponAcc} 武器 + ${report.levelBonus} 等级 + ${report.gearHit} 装备`),

    group('防御'),
    row('首次伤害免除', m.firstHitWard ? `${m.firstHitWard}%` : '—'),

    group('检定'),
    ...ATTRS.map((attr) => row(`${attr.abbr} 检定`, mod(attrBonus(attr.key)))),
    row('检定后效果', checkFx),

    group('恢复与资源'),
    row('击败回心', mod(m.sanOnKill)),
    row('每回合回心', m.sanRegen ? `+${m.sanRegen}` : '—'),
    row('每回合掉心', drain),
    row('硬币加成', mod(m.coinBonus)),
    row('战斗硬币', mod(m.combatCoinBonus)),
    row('经验倍率', m.xpMult !== 1 ? `${m.xpMult.toFixed(1)}×` : '—'),
    row('处决经验', mod(m.xpOnExecute)),

    h(
      'div',
      { class: 'summary__row summary__row--wide' },
      h('span', { class: 'summary__label' }, '武器伤害构成'),
      h(
        'span',
        {},
        `${report.weapon.damage} 武器 + ${report.attrBonus} 属性（${ATTR_NAME[report.weapon.attr]} ${report.attrValue}） + ${report.gearDmg} 装备 + 弱点加成`,
      ),
    ),
  );
}

export function characterPanel(game, app) {
  const s = game.state;
  const report = getWeaponReport(s);
  const weapon = report.weapon;
  const body = h(
    'div',
    { class: 'sheet' },
    h(
      'div',
      { class: 'sheet__left' },
      h('div', { class: 'sheet__portrait' }, art('alice', { ratio: 'portrait', cap: ['ALICE', '爱丽丝'] })),
      bar('hp', s.hp, game.maxHp, { label: 'HP' }),
      bar('san', s.san, game.maxSan, { label: 'SAN', pips: game.sanityMark() }),
      bar('xp', s.xp % 100, 100, { label: `XP · LV ${s.level}` }),
      h(
        'div',
        { class: 'attr-table' },
        ATTRS.map((attr) => {
          const base = s.attrs[attr.key];
          const value = game.attr(attr.key);
          return h(
            'div',
            { class: 'attr-cell' },
            h('span', { class: 'attr-cell__label' }, h('i', {}, attr.abbr), h('em', {}, attr.name)),
            h('b', {}, String(value)),
            value !== base ? h('small', {}, `${base} → ${value}`) : null,
          );
        }),
      ),
    ),
    h(
      'div',
      { class: 'sheet__right' },
      h(
        'div',
        { class: 'sheet__section' },
        h('h4', {}, '专长'),
        h(
          'div',
          { class: 'talent-grid' },
          s.talents.map((id) => {
            const talent = getTalent(id);
            return talent
              ? h(
                  'div',
                  { class: 'talent talent--static tip-host' },
                  h('b', {}, talent.name),
                  h('span', { class: 'faint' }, talent.tag || '专长'),
                  h('div', { class: 'talent__flavor' }, talent.flavor || ''),
                  h(
                    'div',
                    { class: 'reveal reveal--effect' },
                    h('div', { class: 'reveal__head' }, '效果'),
                    h('p', {}, talent.effectText || ''),
                  ),
                )
              : null;
          }),
        ),
      ),
      h(
        'div',
        { class: 'sheet__section' },
        h('h4', {}, '精神状态'),
        s.cards.length
          ? h(
              'div',
              { class: 'clues' },
              s.cards.map((entry) => {
                // 实例只有 id 与运行时计数，文本/修正从当前定义取。
                const def = game.mode === 'prologue'
                  ? getPrologueCard(entry.id) || getCard(entry.id)
                  : getCard(entry.id) || getPrologueCard(entry.id);
                if (!def) return null;
                const rounds = entry.rounds ?? def.rounds;
                const kindLabel = def.kind === 'madness'
                  ? '疯狂'
                  : def.kind === 'erosion'
                    ? '侵蚀'
                    : def.kind === 'awakening'
                      ? def.permanentDuo
                        ? '觉醒 · 陪伴'
                        : rounds
                          ? `觉醒 ${rounds}回合`
                          : '觉醒'
                      : '美德';
                const kindClass = def.kind === 'madness' || def.kind === 'erosion' ? 'tag--warn' : 'tag--talent';
                return h(
                  'div',
                  { class: 'clue clue--hover tip-host' },
                  h(
                    'div',
                    { class: 'clue__title' },
                    def.name,
                    h('span', { class: `tag ${kindClass}` }, kindLabel),
                  ),
                  h('div', { class: 'clue__text' }, def.text),
                  h(
                    'div',
                    { class: 'reveal reveal--effect' },
                    h('div', { class: 'reveal__head' }, '效果'),
                    effectTags(def.mods) || h('p', {}, '没有常驻修正。'),
                  ),
                );
              }),
            )
          : emptyRow('还很清醒。'),
        game.buffList.length
          ? h(
              'div',
              { class: 'buff-list' },
              h('div', { class: 'buff-list__head' }, '临时效果'),
              game.buffList.map((buff) =>
                h(
                  'div',
                  { class: 'buff-list__row' },
                  h('span', { class: 'tag tag--talent' }, buff.name),
                  h(
                    'span',
                    {},
                    [
                      buff.check ? `下次检定 +${buff.check}` : '',
                      buff.hit ? `下次战斗首击命中 +${buff.hit}%` : '',
                      buff.dmg ? `下次命中 +${buff.dmg} 伤害` : '',
                    ]
                      .filter(Boolean)
                      .join(' · '),
                  ),
                ),
              ),
            )
          : null,
      ),
      h(
        'div',
        { class: 'sheet__section' },
        h('h4', {}, '当前武器 · 技能组'),
        weapon
          ? h(
              'div',
              { class: 'legal tip-host' },
              h('b', {}, `${weapon.name} · ${SLOT_LABEL.weapon}`),
              h(
                'span',
                {},
                `命中 ${report.totalHit}%（${report.weaponAcc} 武器 + ${report.levelBonus} 等级·每级 +1% + ${report.gearHit} 装备；战斗时再减敌人 POW）`,
              ),
              h(
                'span',
                {},
                `伤害 ${Math.max(1, weapon.damage + report.attrBonus + report.gearDmg)}（${weapon.damage} 武器 + ${report.attrBonus} 属性 + ${report.gearDmg} 装备）· 耗时系数 ${Math.round(report.timeFactor * 100)}%`,
              ),
              h(
                'div',
                { class: 'tag-row' },
                h('span', { class: 'tag tag--warn' }, `伤害类型 · ${DAMAGE_TYPES[weapon.damageType]?.name || '—'}`),
                h('span', { class: 'tag' }, `武器属性 · ${ATTR_NAME[weapon.attr] || weapon.attr}`),
                [weapon.basic, ...(weapon.skills || [])].map((id) => {
                  const skill = getSkill(id);
                  return skill ? h('span', { class: 'tag' }, `${skill.name} · ${skill.cost}t`) : null;
                }),
              ),
              equipTip(weapon, { weapon: true }),
            )
          : emptyRow('空手。'),
      ),
      h(
        'div',
        { class: 'sheet__section' },
        h('h4', {}, '装备'),
        h(
          'div',
          { class: 'legal' },
          h('span', {}, `武器：${s.equipment.weapon && s.equipment.weapon !== 'fists' ? equipName(s.equipment.weapon) : '空手'}`),
          h('span', {}, `服装：${equipName(s.equipment.outfit)}`),
          h('span', {}, `饰品：${s.equipment.trinkets.filter(Boolean).map(equipName).join(' / ') || '—'}`),
        ),
      ),
      h(
        'div',
        { class: 'sheet__section' },
        h('h4', {}, '修正一览'),
        h('div', { class: 'summary' }, summaryRows(game, report)),
        h(
          'div',
          { class: 'summary__sources' },
          modSources(s).map((source) =>
            h(
              'div',
              { class: 'summary__source' },
              h('span', { class: 'tag' }, source.kind),
              h('b', {}, source.label),
              h('span', { class: 'faint' }, modText(source.mods).join(' · ') || '无修正'),
            ),
          ),
        ),
      ),
      h(
        'div',
        { class: 'sheet__section' },
        h('h4', {}, '属性说明'),
        h(
          'div',
          { class: 'legal' },
          ATTRS.map((attr) =>
            h('span', {}, h('b', {}, `${attr.abbr} ${attr.name}`), `　${attr.desc}`),
          ),
        ),
      ),
    ),
  );
  return appPanel('角色卡', body, closeFoot(app), 'CHARACTER');
}

export function inventoryPanel(game, app) {
  const s = game.state;
  const items = game.usableItems();
  const equipables = game.equipableItems();
  const keys = game.keyItems();
  const body = h(
    'div',
    { class: 'bag' },
    h(
      'div',
      { class: 'bag__slots' },
      h('h4', {}, '已装备'),
      slotRow('weapon', s.equipment.weapon, game),
      slotRow('outfit', s.equipment.outfit, game),
      h('h4', {}, '饰品 · 最多 5 件'),
      h(
        'div',
        { class: 'slot-grid' },
        Array.from({ length: 5 }).map((_, index) => {
          const id = s.equipment.trinkets[index];
          return h(
            'div',
            { class: `slot ${id ? '' : 'slot--empty'}`.trim() },
            h('div', { class: 'slot__label' }, `饰品 ${index + 1}`),
            h('div', { class: 'slot__name' }, equipName(id)),
            id
              ? h(
                  'button',
                  { class: 'btn btn--small btn--quiet', onclick: () => game.unequip('trinket', index) },
                  '卸下',
                )
              : null,
            id ? equipTip(getEquip(id)) : null,
          );
        }),
      ),
    ),
    h(
      'div',
      { class: 'bag__list list' },
      h('h4', {}, '消耗品'),
      items.length
        ? items.map(({ entry, def }) => {
            const isThermos = entry.id === 'thermos';
            return h(
              'div',
              { class: 'list__row' },
              h(
                'div',
                {},
                h('div', { class: 'list__title' }, def.name),
                h('div', { class: 'list__desc' }, def.desc),
                h(
                  'div',
                  { class: 'list__desc' },
                  isThermos ? `剩余 ${entry.uses} / ${def.maxUses} 次 · 战斗中可「抡杯」` : `剩余 ${entry.uses} 次`,
                ),
              ),
              h(
                'div',
                { class: 'list__actions' },
                h(
                  'button',
                  { class: 'btn btn--small', onclick: () => game.useItem(entry.id) },
                  isThermos ? '喝一口' : '使用',
                ),
              ),
            );
          })
        : emptyRow('没有可以用的东西。'),
      h('h4', {}, '背包中的装备'),
      equipables.length
        ? equipables.map(({ entry, def }) =>
            h(
              'div',
              { class: 'list__row' },
              h(
                'div',
                {},
                h('div', { class: 'list__title' }, def.name),
                h('div', { class: 'list__desc' }, def.desc),
                modText(def.mods || {}).length
                  ? h('div', { class: 'slot__mods' }, modText(def.mods || {}).map((line) => h('span', { class: 'tag' }, line)))
                  : null,
              ),
              h(
                'div',
                { class: 'list__actions' },
                h('button', { class: 'btn btn--small', onclick: () => game.equipItem(entry.id) }, '装备'),
              ),
            ),
          )
        : emptyRow('没有备用的装备。'),
      h('h4', {}, '关键物品'),
      keys.length
        ? keys.map(({ def }) =>
            h(
              'div',
              { class: 'list__row' },
              h(
                'div',
                {},
                h('div', { class: 'list__title' }, def.name, h('span', { class: 'tag tag--item' }, 'KEY')),
                h('div', { class: 'list__desc' }, def.desc),
              ),
              h('div', { class: 'list__actions' }, ''),
            ),
          )
        : emptyRow('还没有找到关键物品。'),
    ),
  );
  return appPanel('背包', body, closeFoot(app), 'INVENTORY');
}

function slotRow(slot, id, game) {
  // 空手等同于「没有装备武器」：不显示卸下按钮，也不该作为装备出现在背包。
  const shownId = slot === 'weapon' && id === 'fists' ? null : id;
  // 武器要用「当前实际武器」：保温杯的伤害会随剩余水量变化。
  const def = slot === 'weapon' ? game.weapon() : getEquip(shownId);
  return h(
    'div',
    { class: `slot ${shownId ? '' : 'slot--empty'}`.trim() },
    h('div', { class: 'slot__label' }, SLOT_LABEL[slot] || slot),
    h('div', { class: 'slot__name' }, shownId ? equipName(shownId) : slot === 'weapon' ? '空手' : '空'),
    def && slot === 'weapon'
      ? h(
          'div',
          { class: 'slot__sub' },
          `伤害 ${def.damage} · ${DAMAGE_TYPES[def.damageType]?.name || '—'} · 命中 ${Math.round(def.acc * 100)}% · ${def.speed}t`,
        )
      : null,
    shownId
      ? h('button', { class: 'btn btn--small btn--quiet', onclick: () => game.unequip(slot, 0) }, '卸下')
      : null,
    shownId ? equipTip(def, { weapon: slot === 'weapon' }) : null,
  );
}

function codexEntryCard(game, app, categoryId, def) {
  const unlocked = game.codexHas(categoryId, def.id);
  if (!unlocked) {
    return h(
      'div',
      { class: 'codex-entry codex-entry--locked' },
      h('div', { class: 'codex-entry__name' }, '？？？'),
      h('div', { class: 'codex-entry__hint' }, getCodexCategory(categoryId).hint),
    );
  }

  if (categoryId === 'documents') {
    return h(
      'div',
      { class: 'codex-entry codex-entry--doc' },
      h(
        'div',
        { class: 'codex-entry__head' },
        h('div', { class: 'codex-entry__name' }, def.name),
        h('div', { class: 'codex-entry__en' }, def.en || ''),
      ),
      h('div', { class: 'tag-row' }, h('span', { class: 'tag' }, def.typeName || '文件')),
      def.excerpt ? h('div', { class: 'codex-entry__desc' }, def.excerpt) : null,
      h(
        'div',
        { class: 'codex-entry__actions' },
        h(
          'button',
          {
            class: 'btn btn--small btn--quiet',
            dataset: { sfx: 'confirm' },
            onclick: () => app.openDocument(def.id),
          },
          '阅 读',
        ),
      ),
    );
  }

  const tags = [];
  let desc = def.desc || def.text || def.flavor || '';
  if (categoryId === 'enemies') {
    tags.push(`HP ${def.maxHp}`, `POW ${def.pow}`, `弱点 ${DAMAGE_TYPES[def.weakness] ? DAMAGE_TYPES[def.weakness].name : def.weakness}`);
    tags.push(`XP ${def.xp}`, `硬币 ${def.coins}`);
    if (def.pattern) tags.push(def.pattern.map((attack) => `${attack.type === 'hp' ? 'HP' : 'SAN'} ${attack.dmg}`).join(' → '));
    desc = def.intro || desc;
  } else if (categoryId === 'weapons') {
    tags.push(`武器属性 ${ATTR_NAME[def.attr] || def.attr}`);
    tags.push(`伤害 ${def.damage}`, `命中 ${Math.round(def.acc * 100)}%`, `${def.speed}t`);
    tags.push(`伤害类型 ${DAMAGE_TYPES[def.damageType] ? DAMAGE_TYPES[def.damageType].name : def.damageType}`);
    const skillNames = [def.basic, ...(def.skills || [])].filter(Boolean).map((id) => {
      const skill = getSkill(id);
      return `${skill.name} ${skill.cost}t`;
    });
    if (skillNames.length) tags.push(`技能：${skillNames.join(' / ')}`);
  } else if (categoryId === 'outfits' || categoryId === 'trinkets') {
    tags.push(...modText(def.mods));
  } else if (categoryId === 'items') {
    if (def.heal) tags.push(def.heal > 0 ? `回复 ${def.heal} HP` : `HP ${def.heal}`);
    if (def.san) tags.push(def.san > 0 ? `回复 ${def.san} SAN` : `SAN ${def.san}`);
    tags.push(def.maxUses ? `${def.maxUses} 次` : '一次性');
    if (def.refillable) tags.push('可在安全屋补充');
  } else if (categoryId === 'talents') {
    tags.push('专长', def.tag || '');
    desc = def.flavor || def.effectText || '';
    if (def.effectText) tags.push(def.effectText);
  } else if (categoryId === 'madness') {
    tags.push('常驻', ...modText(def.mods));
  } else if (categoryId === 'virtue') {
    tags.push('一次性', def.onceText || '');
  }

  return h(
    'div',
    { class: 'codex-entry' },
    h(
      'div',
      { class: 'codex-entry__head' },
      h('div', { class: 'codex-entry__name' }, def.name),
      h('div', { class: 'codex-entry__en' }, def.en || ''),
    ),
    tags.filter(Boolean).length ? h('div', { class: 'tag-row' }, tags.filter(Boolean).map((tag) => h('span', { class: 'tag' }, tag))) : null,
    desc ? h('div', { class: 'codex-entry__desc' }, desc) : null,
    categoryId === 'enemies'
      ? h(
          'div',
          { class: 'codex-entry__actions' },
          h(
            'button',
            {
              class: 'btn btn--small btn--quiet',
              dataset: { sfx: 'confirm' },
              title: '不推进剧情，用当前角色状态打一场；结束后状态完整还原。',
              onclick: () => {
                app.closePanel();
                game.startTestFight(def.id);
              },
            },
            '再 战',
          ),
        )
      : null,
  );
}

export function codexPanel(game, app) {
  const activeId = app.ui.codexTab || 'enemies';
  const active = getCodexCategory(activeId);
  const entries = active.entries();
  const unlocked = entries.filter((entry) => game.codexHas(active.id, entry.id)).length;
  let allUnlocked = 0;
  let allTotal = 0;
  for (const category of CODEX_CATEGORIES) {
    const list = category.entries();
    allTotal += list.length;
    allUnlocked += list.filter((entry) => game.codexHas(category.id, entry.id)).length;
  }
  const percent = Math.round((allUnlocked / Math.max(1, allTotal)) * 100);
  const body = h(
    'div',
    { class: 'codex' },
    h(
      'div',
      { class: 'codex__head' },
      h('div', {}, h('div', { class: 'codex__sub' }, '遇到、获得、抽到或拾取到的东西会记录在这里，跨周目保留。')),
      h('div', { class: 'codex__score' }, h('b', {}, `${allUnlocked} / ${allTotal}`), h('span', {}, `收集率 ${percent}%`)),
    ),
    h(
      'div',
      { class: 'codex__tabs' },
      CODEX_CATEGORIES.map((category) => {
        const list = category.entries();
        const got = list.filter((entry) => game.codexHas(category.id, entry.id)).length;
        return h(
          'button',
          {
            class: `codex__tab ${category.id === active.id ? 'codex__tab--on' : ''}`.trim(),
            onclick: () => app.setCodexTab(category.id),
          },
          h('span', {}, category.name),
          h('b', {}, `${got} / ${list.length}`),
        );
      }),
    ),
    h(
      'div',
      { class: 'codex__meta' },
      h('span', {}, `${active.name} · 已记录 ${unlocked} / ${entries.length}`),
      h('span', { class: 'faint' }, active.hint),
    ),
    h('div', { class: 'codex__grid' }, entries.map((entry) => codexEntryCard(game, app, active.id, entry))),
  );
  return appPanel('图鉴', body, closeFoot(app), 'CODEX');
}

export function tasksPanel(game, app) {
  const body = h(
    'div',
    { class: 'tasks' },
    h(
      'div',
      { class: 'tasks__empty' },
      h('div', { class: 'tasks__mark' }, '◇'),
      h('b', {}, '任务系统尚未开放'),
      h('p', { class: 'list__desc' }, '这里之后会放区域目标、委托和支线提示。'),
      h('p', { class: 'list__desc' }, '图鉴与收集记录只在标题菜单里查看；对局中不再打开图鉴。'),
    ),
  );
  return appPanel('任务', body, closeFoot(app), 'TASKS');
}

export function savePanel(game, app) {
  const mode = app.ui.saveMode === 'load' ? 'load' : 'save';
  const slots = game.getSaves();
  const flash = app.ui.saveFlash;
  const slotCard = (slot, { readOnly = false } = {}) => {
    const empty = slot.empty;
    const isAuto = slot.slot === 'auto';
    const name = isAuto ? '自动存档' : `存档位 ${slot.slot}`;
    const confirmSave = app.ui.confirmSaveSlot === slot.slot;
    const confirmDelete = app.ui.confirmDeleteSlot === slot.slot;
    const actions = [];
    const loadAction = h(
      'button',
      {
        class: `btn btn--small ${empty ? 'btn--quiet' : 'btn--primary'}`,
        disabled: empty,
        dataset: { sfx: empty ? null : 'confirm' },
        onclick: () => {
          if (!empty) app.loadSlot(slot.slot);
        },
      },
      '读取',
    );
    if (readOnly) {
      actions.push(loadAction);
    } else if (mode === 'save') {
      actions.push(
        h(
          'button',
          {
            class: `btn btn--small ${empty ? 'btn--primary' : 'btn--quiet'}`,
            dataset: { sfx: 'confirm' },
            onclick: () => {
              if (!empty && !confirmSave) {
                app.ui.confirmSaveSlot = slot.slot;
                app.render();
                return;
              }
              app.saveSlot(slot.slot);
            },
          },
          empty ? '保存到此位' : confirmSave ? '确认覆盖？' : '覆盖存档',
        ),
      );
    } else {
      actions.push(loadAction);
    }
    if (!empty) {
      actions.push(
        h(
          'button',
          {
            class: 'btn btn--small btn--quiet',
            dataset: { sfx: 'menu' },
            onclick: () => {
              if (!confirmDelete) {
                app.ui.confirmDeleteSlot = slot.slot;
                app.render();
                return;
              }
              app.deleteSlot(slot.slot);
            },
          },
          confirmDelete ? '确认删除？' : '删除',
        ),
      );
    }
    return h(
      'article',
      { class: `save-slot ${empty ? 'save-slot--empty' : ''} ${isAuto ? 'save-slot--auto' : ''}`.trim() },
      h(
        'div',
        { class: 'save-slot__head' },
        h('div', { class: 'save-slot__name' }, name),
        h(
          'div',
          { class: 'save-slot__meta' },
          empty ? '空' : `LV.${slot.level} · ${slot.areaName} · ${slot.progress}%`,
        ),
      ),
      empty
        ? h('p', { class: 'save-slot__desc' }, mode === 'save' ? '还没有写入任何进度。' : '这个位置还没有存档。')
        : h(
            'div',
            { class: 'save-slot__rows' },
            isAuto
              ? h('div', {}, h('span', {}, '触发'), h('b', {}, AUTO_SAVE_LABELS[slot.trigger] || slot.trigger || '自动'))
              : null,
            h('div', {}, h('span', {}, '记录时间'), h('b', {}, formatSaveTime(slot.savedAt))),
            h('div', {}, h('span', {}, '游玩时长'), h('b', {}, formatPlayTime(slot.playSeconds))),
            h('div', {}, h('span', {}, '当前区域'), h('b', {}, slot.areaName || '校园')),
            h('div', {}, h('span', {}, '探索度'), h('b', {}, `${slot.progress}%`)),
          ),
      h('div', { class: 'save-slot__actions' }, actions),
    );
  };
  const auto = game.getAutoSave();
  const cards = [];
  if (auto) cards.push(slotCard(auto, { readOnly: true }));
  for (const slot of slots) cards.push(slotCard(slot));
  return appPanel(
    mode === 'load' ? '读取存档' : '存档',
    h(
      'div',
      { class: 'saves' },
      h(
        'p',
        { class: 'list__desc' },
        mode === 'load'
          ? '读取会覆盖当前进度。存档包含角色状态、探索度与当前事件；战斗与临时浮层不会写入。'
          : '选择一个位置写入当前进度。战斗、结局与结算画面不能存档；自动存档在进入安全屋时写入。',
      ),
      flash ? h('div', { class: 'save-flash' }, flash) : null,
      h('div', { class: 'saves__list' }, cards),
    ),
    closeFoot(app),
    mode === 'load' ? 'LOAD GAME' : 'SAVE GAME',
  );
}

const AUTO_SAVE_LABELS = {
  prologue: '序章结束',
  event: '事件结算',
  fixed: '区域剧情',
  safe: '进入安全屋',
  combat: '战斗胜利',
};

export function settingsPanel(game, app) {
  const body = h(
    'div',
    { class: 'settings' },
    h(
      'div',
      { class: 'settings__row' },
      h(
        'div',
        { class: 'settings__text' },
        h('b', {}, '显示检定数值'),
        h('p', { class: 'list__desc' }, '开启时，检定会显示 1d12 的骰面与需要掷出的目标值；关闭后只告诉你成功还是失败。战斗中的命中率不受影响。'),
      ),
      h(
        'button',
        {
          class: `toggle ${game.settings.showRolls ? 'toggle--on' : ''}`.trim(),
          role: 'switch',
          'aria-checked': String(Boolean(game.settings.showRolls)),
          dataset: { sfx: 'settings' },
          onclick: () => game.toggleSetting('showRolls'),
        },
        h('span', { class: 'toggle__dot' }),
        h('span', { class: 'toggle__label' }, game.settings.showRolls ? '开' : '关'),
      ),
    ),
    h(
      'div',
      { class: 'settings__row' },
      h(
        'div',
        { class: 'settings__text' },
        h('b', {}, '放大字号'),
        h('p', { class: 'list__desc' }, '把全部界面文字整体放大一档，适合看不清小字的时候。布局会跟着变宽，不用缩放浏览器。'),
      ),
      h(
        'button',
        {
          class: `toggle ${game.settings.textScale === 'lg' ? 'toggle--on' : ''}`.trim(),
          role: 'switch',
          'aria-checked': String(game.settings.textScale === 'lg'),
          dataset: { sfx: 'settings' },
          onclick: () => game.setSetting('textScale', game.settings.textScale === 'lg' ? 'md' : 'lg'),
        },
        h('span', { class: 'toggle__dot' }),
        h('span', { class: 'toggle__label' }, game.settings.textScale === 'lg' ? '开' : '关'),
      ),
    ),
    audioRow(game, '背景音乐', 'bgmVolume'),
    audioRow(game, '音效', 'sfxVolume'),
    h(
      'div',
      { class: 'settings__row' },
      h(
        'div',
        { class: 'settings__text' },
        h('b', {}, '全部静音'),
        h('p', { class: 'list__desc' }, '保留画面与日志，只关掉音乐和音效。'),
      ),
      h(
        'button',
        {
          class: `toggle ${game.settings.muted ? 'toggle--on' : ''}`.trim(),
          role: 'switch',
          'aria-checked': String(Boolean(game.settings.muted)),
          dataset: { sfx: 'settings' },
          onclick: () => game.toggleSetting('muted'),
        },
        h('span', { class: 'toggle__dot' }),
        h('span', { class: 'toggle__label' }, game.settings.muted ? '开' : '关'),
      ),
    ),
    h(
      'div',
      { class: 'settings__section' },
      h('b', {}, '存档与进度'),
      h('p', { class: 'list__desc' }, '存档记录角色状态、探索度与当前事件；战斗和临时浮层不会写入。'),
      h(
        'div',
        { class: 'rest-row', style: { marginTop: '10px' } },
        game.state
          ? h(
              'button',
              { class: 'btn btn--small btn--quiet', dataset: { sfx: 'menu' }, onclick: () => app.openSaves('save') },
              '存档',
            )
          : null,
        h(
          'button',
          { class: 'btn btn--small btn--quiet', dataset: { sfx: 'menu' }, onclick: () => app.openSaves('load') },
          '读取存档',
        ),
      ),
      app.ui.titleConfirm
        ? h(
            'div',
            { class: 'settings__confirm' },
            h('p', { class: 'list__desc' }, '返回标题会放弃当前这一局的未保存进度，确定吗？'),
            h(
              'div',
              { class: 'rest-row' },
              h(
                'button',
                {
                  class: 'btn btn--small btn--danger',
                  dataset: { sfx: 'confirm' },
                  onclick: () => {
                    app.ui.titleConfirm = false;
                    app.closePanel();
                    game.backToTitle();
                  },
                },
                '确认返回',
              ),
              h(
                'button',
                {
                  class: 'btn btn--small btn--quiet',
                  dataset: { sfx: 'menu' },
                  onclick: () => {
                    app.ui.titleConfirm = false;
                    app.render();
                  },
                },
                '取消',
              ),
            ),
          )
        : h(
            'button',
            {
              class: 'btn btn--small btn--quiet settings__titleback',
              dataset: { sfx: 'menu' },
              onclick: () => {
                app.ui.titleConfirm = true;
                app.render();
              },
            },
            '返回标题画面',
          ),
    ),
    h('p', { class: 'faint', style: { marginTop: '14px', fontSize: '11.5px' } }, '设置会保存在本机浏览器里，下次打开仍然有效。'),
  );
  return appPanel('设置', body, closeFoot(app), 'OPTIONS');
}

function audioRow(game, label, key) {
  return h(
    'div',
    { class: 'settings__row' },
    h('div', { class: 'settings__text' }, h('b', {}, label), h('p', { class: 'list__desc' }, `${game.settings[key] == null ? 60 : game.settings[key]} / 100`)),
    h('input', {
      class: 'settings__range',
      type: 'range',
      dataset: { sfx: 'settings' },
      min: '0',
      max: '100',
      step: '5',
      value: String(game.settings[key] == null ? 60 : game.settings[key]),
      onchange: (event) => game.setSetting(key, Number(event.target.value)),
    }),
  );
}

function skillCard(skill, weapon, { universal = false } = {}) {
  const cost = `${skill.cost}t`;
  let damage = null;
  if (skill.hits) damage = skill.hits.reduce((sum, n) => sum + n, 0);
  else if (skill.fromWeapon) damage = (weapon.damage || 1) * (skill.multiplier || 1);
  else if (skill.damage) damage = skill.damage;
  return h(
    'div',
    { class: `skillbook-card ${skill.kind === 'buff' ? 'skillbook-card--buff' : ''}`.trim() },
    h(
      'div',
      { class: 'skillbook-card__head' },
      h('div', {}, h('div', { class: 'skillbook-card__name' }, skill.name), h('div', { class: 'skillbook-card__en' }, skill.en || '')),
      h('div', { class: 'skillbook-card__cost' }, cost),
    ),
    h(
      'div',
      { class: 'tag-row' },
      h('span', { class: 'tag' }, skill.kind === 'buff' ? '辅助' : '攻击'),
      damage ? h('span', { class: 'tag tag--warn' }, `伤害 ${damage}${(DAMAGE_TYPES[skill.damageType || weapon.damageType] || {}).name ? ` · ${DAMAGE_TYPES[skill.damageType || weapon.damageType].name}` : ''}`) : null,
      skill.hitBonus ? h('span', { class: 'tag' }, `命中 +${skill.hitBonus}%`) : null,
      skill.sureHit ? h('span', { class: 'tag' }, '必定命中') : null,
      skill.execute ? h('span', { class: 'tag' }, `处决 <${Math.round(skill.execute.threshold * 100)}% +${skill.execute.bonus}`) : null,
    ),
    h('div', { class: 'skillbook-card__desc' }, skill.desc),
    universal ? h('div', { class: 'skillbook-card__note' }, '通用技能 · 与装备无关') : null,
  );
}

export function skillsPanel(game, app) {
  const weapon = game.weapon();
  const weaponSkills = [weapon.basic, ...(weapon.skills || [])].filter(Boolean).map((id) => getSkill(id));
  const universalSkills = UNIVERSAL_SKILLS.map((id) => getSkill(id));
  const body = h(
    'div',
    { class: 'skillbook' },
    h(
      'div',
      { class: 'skillbook__head' },
      h('div', {}, h('div', { class: 'skillbook__title' }, `当前武器 · ${weapon.name}`), h('div', { class: 'skillbook__sub' }, '切换武器会整组替换武器技能；通用技能始终保留。')),
    ),
    h('div', { class: 'skillbook__label' }, '武器技能组'),
    h('div', { class: 'skillbook__grid' }, weaponSkills.map((skill) => skillCard(skill, weapon))),
    h('div', { class: 'skillbook__label' }, '通用技能组'),
    h('div', { class: 'skillbook__grid' }, universalSkills.map((skill) => skillCard(skill, weapon, { universal: true }))),
    h('p', { class: 'faint skillbook__hint' }, '战斗中每个技能都会显示实际伤害与命中拆解；辅助技能不造成伤害，也不会落空。'),
  );
  return appPanel('技能', body, closeFoot(app), 'SKILLS');
}

export function cluesPanel(game, app) {
  const clues = game.state.clues;
  const body = h(
    'div',
    { class: 'clues' },
    clues.length
      ? clues.map((entry) => {
          const clue = resolveClue(entry);
          return h(
            'div',
            { class: 'clue' },
            h('div', { class: 'clue__title' }, clue.title || '线索'),
            h('div', { class: 'clue__text' }, clue.text || ''),
          );
        })
      : emptyRow('还没有找到任何线索。'),
  );
  return appPanel('线索', body, closeFoot(app), 'CLUES');
}
