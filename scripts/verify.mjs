// 一次性回归检查：装备分栏、消耗品、开局数值、商店节点。
import { installDom } from './dom-shim.mjs';
installDom();
process.env.ALICE_TEST = '1';

const { Game } = await import('../src/game/game.js');
const { nextStop, passedStop } = await import('../src/data/areas.js');
const { PROLOGUE_ENEMIES } = await import('../src/data/prologue/enemies.js');
const { PROLOGUE_EVENTS } = await import('../src/data/prologue/events.js');
const { EROSION_CARDS, AWAKENING_CARDS } = await import('../src/data/prologue/cards.js');
const { TALENT_LIST } = await import('../src/data/talents.js');
const { rollCheck, checkTarget } = await import('../src/game/checks.js');
const { getCheckValue, modSources } = await import('../src/game/stats.js');
const { prologueHud, prologueCardsScreen, prologueCardRevealScreen, prologueDialogueScreen, dialogueView } = await import('../src/ui/screens/prologue.js');
const { characterPanel, cluesPanel, codexPanel } = await import('../src/ui/screens/panel.js');
const { combatScreen } = await import('../src/ui/screens/combat.js');
const { titleScreen } = await import('../src/ui/screens/meta.js');
const {
  applySaveBundle,
  blankSaves,
  createSaveBundle,
  parseSaveBundle,
  writeSaves,
} = await import('../src/game/save.js');

const results = [];
function ok(name, cond, detail = '') {
  results.push({ name, pass: Boolean(cond), detail });
}

function textOf(node) {
  if (node.constructor.name === 'DomText') return node.textContent;
  return (node.childNodes || []).map(textOf).join(' ');
}

function skipStory(g, pick = 0) {
  let guard = 0;
  while (guard++ < 60) {
    // 残响获得 / 失去演出：确认后继续，跳过剧情时当作自动点掉。
    if (g.screen === 'pro-card-reveal') {
      g.prologue.continueCardReveal();
      continue;
    }
    if (g.screen !== 'pro-dialogue') break;
    const pro = g.prologue;
    const scene = g.state.pro && g.state.pro.scene;
    if (scene && scene.choosing) pro.chooseOption(pick);
    else pro.skipDialogue();
  }
}

const game = new Game();
game.newGame();
game.startGame();
const s = game.state;

// 6) 开局满血满理智（含发带 +5）
ok('开局 SAN = 上限 25', s.san === game.maxSan && game.maxSan === 25, `${s.san}/${game.maxSan}`);
ok('开局 HP = 上限', s.hp === game.maxHp, `${s.hp}/${game.maxHp}`);

// 4) 别针能进背包
ok('获得校徽别针', game.addItem('pin') === true && s.inventory.some((e) => e.id === 'pin'));
game.equipItem('pin');
ok('别针可装备到饰品栏', s.equipment.trinkets.includes('pin'));

// 1) 武器不会被装进饰品栏
game.addItem('scissors');
game.equipItem('scissors');
ok('装备剪刀（武器）', s.equipment.weapon === 'scissors');
ok('武器栏替换而非塞饰品', s.equipment.trinkets.includes('scissors') === false);
game.unequip('weapon');
ok('卸下武器回到背包', s.inventory.some((e) => e.id === 'scissors'));
ok('卸空武器后空手作战', game.weapon().id === 'fists');
game.equipItem('scissors');
ok('重新装备武器', s.equipment.weapon === 'scissors');

// 服装
game.addItem('coat');
game.equipItem('coat');
ok('装备服装', s.equipment.outfit === 'coat');
ok('服装不进饰品栏', !s.equipment.trinkets.includes('coat'));

// 2) 消耗品不能当装备
game.addItem('bandage');
ok('绷带不能装备', game.equipItem('bandage') === false || !Object.values(s.equipment).flat().includes('bandage'));

// 保温杯：3 次、可用、可当武器、伤害随水量
const beforeUses = s.inventory.find((e) => e.id === 'thermos').uses;
s.hp = 5;
game.useItem('thermos');
const afterUses = s.inventory.find((e) => e.id === 'thermos').uses;
ok('保温杯用一次只减一次', beforeUses === 3 && afterUses === 2, `${beforeUses}->${afterUses}`);
ok('保温杯回 2 HP', s.hp === 7, `hp=${s.hp}`);

game.equipItem('thermos');
ok('保温杯不能装备为武器', s.equipment.weapon !== 'thermos');
ok('保温杯仍在背包且只有一件', s.inventory.filter((e) => e.id === 'thermos').length === 1);

// 7) 探索节点：50 / 90 两次安全屋
ok('0% 下一个节点 50 安全屋', nextStop(0, []).at === 50 && nextStop(0, []).kind === 'safe');
ok('50% 已访问 → 90', nextStop(50, [50]).at === 90);
ok('90% 已访问 → 100 固定剧情', nextStop(90, [50, 90]).kind === 'fixed');

// 5) 设置开关
ok('默认显示检定值', game.settings.showRolls === true);
game.toggleSetting('showRolls');
ok('关闭后 false', game.settings.showRolls === false);

// 8) 理智侵蚀计数：每 5 点 SAN 损失抽一张，恢复会倒扣
const gainSamples = [
  game.explorationGain({ ok: true, check: { success: true }, hpBefore: s.hp, sanBefore: s.san, chips: [] }),
  game.explorationGain({ ok: false, check: { success: false }, hpBefore: s.hp + 3, sanBefore: s.san + 3, chips: [] }),
];
ok('探索度增量在 5%–10%', gainSamples.every((gain) => gain >= 5 && gain <= 10), gainSamples.join(','));
ok('越过 50% 会触发安全屋', passedStop(55, []) && passedStop(55, []).at === 50, JSON.stringify(passedStop(55, [])));
ok('已访问的安全屋不会重复触发', passedStop(95, [50]) && passedStop(95, [50]).at === 90, JSON.stringify(passedStop(95, [50])));
ok('跨过 90% 后下一个节点是固定剧情', nextStop(95, [50, 90]).kind === 'fixed', JSON.stringify(nextStop(95, [50, 90])));
ok('初始硬币 20', s.coins === 20, `coins=${s.coins}`);
s.sanMark = 0;
s.san = game.maxSan;
game.changeSan(-3);
ok('损失 3 SAN → 侵蚀 3/5', game.sanityMark().value === 3, `${game.sanityMark().value}/5`);
game.changeSan(2);
ok('回复 2 SAN → 侵蚀退回 1', game.sanityMark().value === 1);
const cardsBefore = s.cards.length;
const origChance = game.rng.chance.bind(game.rng);
game.rng.chance = () => false; // 固定抽疯狂卡，便于断言
game.changeSan(-4);
game.rng.chance = origChance;
ok('侵蚀满 5 → 抽一张卡', s.cards.length === cardsBefore + 1, `cards=${s.cards.length}`);
ok('抽卡后侵蚀清零', s.sanMark === 0);

// 9) 商店：过滤已拥有装备、买完下架、消耗品可补、心理咨询
s.currentArea = 'gate';
s.cards = []; // 清掉刚才抽到的卡，避免卡牌修正影响回复量
game.enterSafeRoom(50);
const ids = game.safe.stock.map((g) => g.id);
ok('商店不出现已拥有的装备', !ids.includes('scissors') && !ids.includes('pin') && !ids.includes('coat'));
ok('商店有 5 件随机货', ids.length === 5);
ok('进入安全屋少量回复 2 HP / 2 SAN', game.safe.healed.hp === 2 && game.safe.healed.san === 2);

const target = game.safe.stock[0];
const coinsBefore = s.coins;
game.buy(target.id);
ok('买下后商品下架', !game.safe.stock.some((g) => g.id === target.id));
ok('买下后扣除硬币', s.coins === coinsBefore - target.price, `coins=${s.coins}`);

s.cards.push({ id: 'hallucination', kind: 'madness' });
const coinsBeforeTherapy = s.coins;
game.therapy('hallucination');
ok('心理咨询移除玩家指定的疯狂', !s.cards.some((c) => c.kind === 'madness'));
ok('心理咨询扣 6 硬币', s.coins === coinsBeforeTherapy - 6, `coins=${s.coins}`);
const coinsAfterTherapy = s.coins;
game.therapy('hallucination');
ok('每次安全屋只能咨询一次', s.coins === coinsAfterTherapy && game.safe.therapyUsed);

s.hp = 5;
s.san = 5;
s.coins = 20;
game.buy('rest');
ok('休息回复 5 HP / 6 SAN', s.hp === 10 && s.san === 11, `${s.hp} HP / ${s.san} SAN`);

// 10) 重复获得物品折算硬币
const { applyEffects } = await import('../src/game/effects.js');
game.addItem('charm');
s.coins = 0;
const res = applyEffects(game, { item: 'charm' });
ok('重复装备折算硬币', s.coins === 4, `coins=${s.coins}`);
ok('重复时提示已拥有', res.chips.some((c) => c.label.includes('已经有了')));

// 11) 伤害类型 / 敌人弱点 / 事件日志
const { DAMAGE_TYPES, WEAPONS } = await import('../src/data/equipment.js');
const { ENEMIES } = await import('../src/data/enemies.js');
const { Combat } = await import('../src/game/combat.js');

// 战斗内演出会在结算的检查点挂起；规则测试不关心演出内容，
// 这里统一当作「玩家点了跳过」。演出本身在「战斗内演出」一节单独验证。
const rawExecute = Combat.prototype.execute;
Combat.prototype.execute = function executeSkippingCues() {
  rawExecute.call(this);
  while (this.pendingCue) this.skipCue();
};

// ── 剧情：剧本引用的角色、表情、背景都必须存在 ───────────────
const { SCENES } = await import('../src/data/prologue/script.js');
const { CAST, NARRATOR } = await import('../src/data/cast.js');
const { ART } = await import('../src/data/art.js');
const badLines = [];
const FIXED_STORY_TARGETS = ['map', 'shop', 'battleCat', 'battleDoll', 'battleFirst', 'battlePhantom', 'ending'];
for (const [sid, scene] of Object.entries(SCENES)) {
  if (scene.bg && !ART[scene.bg]) badLines.push(`${sid} 的背景 ${scene.bg}`);
  for (const id of scene.cast || []) if (!CAST[id]) badLines.push(`${sid} 的出场角色 ${id}`);
  for (const ln of scene.lines || []) {
    if (ln.who !== NARRATOR && !CAST[ln.who]) badLines.push(`${sid} 的说话者 ${ln.who}`);
    if (ln.face && CAST[ln.who] && !CAST[ln.who].faces[ln.face]) badLines.push(`${sid} 的表情 ${ln.who}.${ln.face}`);
  }
  for (const [index, option] of (scene.choice?.options || []).entries()) {
    if (!option.goto) badLines.push(`${sid} 的选项 ${index + 1} 没有跳转目标`);
    else if (option.goto === sid) badLines.push(`${sid} 的选项 ${index + 1} 跳回自己`);
    else if (!SCENES[option.goto] && !FIXED_STORY_TARGETS.includes(option.goto)) {
      badLines.push(`${sid} 的选项 ${index + 1} 跳转到不存在的 ${option.goto}`);
    }
  }
}
ok('剧本里的角色 / 表情 / 背景 / 选项去处都在表里', badLines.length === 0, badLines.join('；'));
ok(
  '每个角色的表情数不超过 8',
  Object.values(CAST).every((c) => Object.keys(c.faces).length <= 8),
);
const { existsSync: faceFileExists } = await import('node:fs');
const { faceSrc } = await import('../src/data/cast.js');
const missingFaces = [];
for (const id of Object.keys(CAST)) {
  for (const name of Object.keys(CAST[id].faces)) {
    if (!faceFileExists(faceSrc(id, name))) missingFaces.push(faceSrc(id, name));
  }
}
ok('角色表里登记的表情图都在磁盘上', missingFaces.length === 0, missingFaces.join('；'));

// ── 编辑器：剧情场景与角色也在覆盖范围内，现有数据能过校验 ──
{
  const { readFile } = await import('node:fs/promises');
  const { KINDS, FILES } = await import('../src/editor/schema.js');
  const { loadData } = await import('../src/editor/data.js');
  const { validate, countByLevel } = await import('../src/editor/validate.js');
  const ids = KINDS.map((kind) => kind.id);
  ok('编辑器覆盖剧情场景与角色', ids.includes('scenes') && ids.includes('cast'));
  ok(
    '编辑器会读写剧本与角色表',
    FILES.includes('src/data/prologue/script.json') && FILES.includes('src/data/cast.json'),
  );
  const data = await loadData(async (file) => JSON.parse(await readFile(new URL(`../${file}`, import.meta.url), 'utf8')));
  const counts = countByLevel(validate(data));
  ok('现有数据通过编辑器校验', counts.error === 0, `${counts.error} 个错误，${counts.warn} 个提示`);
}

// ── 战斗内演出：挂起 → 逐句播 → 收起并重画 ──────────────────
{
  const { getScene } = await import('../src/data/prologue/script.js');
  const cueGame = new Game();
  cueGame.newGame();
  const cueCombat = new Combat(cueGame, 'doll');
  let emits = 0;
  cueGame.subscribe(() => { emits += 1; });
  let resumed = false;
  cueCombat.cueQueue.push('cue_break_doll');
  cueCombat.flushCues(() => { resumed = true; });
  ok('有待播演出时结算被挂起', Boolean(cueCombat.pendingCue) && !resumed);
  const scene = getScene('cue_break_doll');
  while (cueCombat.pendingCue && cueCombat.pendingCue.index < scene.lines.length - 1) {
    cueCombat.advanceCue();
  }
  const before = emits;
  cueCombat.advanceCue();
  // 关键：播完必须自己重画一次，否则叠层会留在屏幕上（要点别的地方才消失）。
  ok('演出播完后继续结算', resumed && cueCombat.pendingCue === null);
  ok('演出收起时重画界面', emits > before, `${before} → ${emits}`);
}
ok('四类伤害类型齐备', ['slash', 'blunt', 'pierce', 'arcane'].every((k) => DAMAGE_TYPES[k]));
ok(
  '所有武器都有合法伤害类型',
  Object.values(WEAPONS).every((w) => DAMAGE_TYPES[w.damageType]),
);
ok(
  '敌人弱点均为合法伤害类型',
  Object.values(ENEMIES).every((e) => !e.weakness || DAMAGE_TYPES[e.weakness]),
);
ok('匍匐的影子弱斩击', ENEMIES.crawler.weakness === 'slash');
ok('指挥棒是奥术武器', WEAPONS.baton.damageType === 'arcane' && WEAPONS.baton.type === 'weapon');

s.equipment.weapon = 'keychain';
s.hp = 15;
s.san = 20;
s.cards = [];
s.talents = [];
const weakCombat = new Combat(game, 'crawler');
const weakDamage = weakCombat.damageOf({ id: 'swing', hits: [3] });
const toughCombat = new Combat(game, 'doll');
const normalDamage = toughCombat.damageOf({ id: 'swing', hits: [3] });
ok('弱点武器 +1 伤害', weakDamage === normalDamage + 1, `${weakDamage} vs ${normalDamage}`);

const buffCombat = new Combat(game, 'crawler');
const chainAction = buffCombat.actions.find((action) => action.id === 'chain');
const hpBeforeChain = buffCombat.enemyHp;
const logBeforeChain = buffCombat.log.length;
buffCombat.playerAct(chainAction, chainAction.cost);
ok('甩链不造成伤害', buffCombat.enemyHp === hpBeforeChain, `HP=${buffCombat.enemyHp}`);
ok('甩链提供 +10% 命中', buffCombat.buffs.hitBonus === 10, `hitBonus=${buffCombat.buffs.hitBonus}`);
const chainLog = buffCombat.log.slice(logBeforeChain).map((entry) => entry.text).join(' ');
ok('甩链不写命中/落空结算', !/落空|造成 .*伤害/.test(chainLog), chainLog);

s.hp = 15;
const enemyCombat = new Combat(game, 'crawler');
enemyCombat.enemyAct();
ok('敌人攻击会扣 HP', s.hp < 15, `HP=${s.hp}`);

ok('事件日志有记录', s.log.length > 0, `${s.log.length} 条`);
ok('日志保留最近 100 条可读', s.log.slice(-100).length <= 100);
ok('日志记录 HP 变化', s.log.some((entry) => entry.kind === 'damage' && entry.text.includes('HP')));

// 11) 命中成长与通用技能
s.level = 1;
const levelCombat = new Combat(game, 'crawler');
ok('等级每级只加 1% 命中', levelCombat.hitBreakdown.level === 1, `level=${levelCombat.hitBreakdown.level}`);
const aimSkill = levelCombat.actions.find((action) => action.id === 'aim');
ok('通用技能「准备动作」40t', Boolean(aimSkill) && aimSkill.cost === 40 && aimSkill.sureHit === true);
levelCombat.playerAct(aimSkill, 40);
const sure = levelCombat.rollHit();
ok('准备动作后下一击必中', sure.hit === true && sure.chance === 100 && levelCombat.sureHit === false);

// 12) 图鉴解锁
ok('新游戏已解锁初始武器', game.codexHas('weapons', 'keychain'));
ok('新游戏已解锁初始饰品', game.codexHas('trinkets', 'hairband'));
ok('新游戏已解锁初始专长', game.codexHas('talents', 'courage'));
ok('图鉴默认未记录未见过的敌人', game.codexHas('enemies', 'matron') === false);
game.startCombat('doll');
ok('遭遇敌人后进入图鉴', game.codexHas('enemies', 'doll'));
game.combat = null;
const codexWeaponCount = game.codexCount('weapons');
game.unlockCodex('weapons', 'baseball_bat');
ok('解锁装备后图鉴计数增加', game.codexCount('weapons') === codexWeaponCount + 1, `${codexWeaponCount} -> ${game.codexCount('weapons')}`);
game.newGame();
ok('图鉴跨周目保留', game.codexHas('weapons', 'baseball_bat') && game.codexHas('enemies', 'doll'));
const reopened = new Game();
ok('图鉴写入本地存储并在新实例读取', reopened.codexHas('weapons', 'baseball_bat') && reopened.codexHas('enemies', 'doll'));

// ── 图鉴「文件」与文档阅读器接入 ─────────────────────────
{
  const { CODEX_CATEGORIES } = await import('../src/data/codex.js');
  const { DOCUMENT_LIST, DOCUMENTS, DOCUMENT_TYPES, getDocument, isDocument } = await import('../src/data/documents.js');
  ok(
    '图鉴包含「文件」分类',
    CODEX_CATEGORIES.some((category) => category.id === 'documents' && category.name === '文件'),
  );
  ok(
    '文件表每条都有 id / 标题 / 合法类型 / 正文块',
    DOCUMENT_LIST.length === 14 &&
      Object.entries(DOCUMENTS).every(([id, doc]) => doc.id === id) &&
      DOCUMENT_LIST.every((doc) =>
        doc.name && DOCUMENT_TYPES[doc.type] && Array.isArray(doc.content) && doc.content.length > 0),
  );
  ok('文件查询接口可用', isDocument('doc_letter_01') && !isDocument('nope') && getDocument('doc_letter_01').name === '信·十月');
  ok('文档表不把下划线注释当文件', !Object.keys(DOCUMENTS).some((id) => id.startsWith('_')));

  ok(
    '文件默认全部解锁',
    reopened.hasDocument('doc_letter_01') && reopened.codexCount('documents') === DOCUMENT_LIST.length,
    `${reopened.codexCount('documents')} / ${DOCUMENT_LIST.length}`,
  );

  const docGame = new Game();
  docGame.resetCodex();
  ok('重置图鉴后文件回到未解锁', docGame.codexCount('documents') === 0 && docGame.hasDocument('doc_letter_01') === false);
  const lockedText = textOf(codexPanel(docGame, { ui: { codexTab: 'documents' } })).replace(/\s+/g, ' ');
  ok('未拾取的文件在图鉴里显示 ？？？与拾取提示', lockedText.includes('？？？') && lockedText.includes('拾取后记录') && !lockedText.includes('信·十月'));

  ok('拾取接口首次收录返回 true', docGame.collectDocument('doc_letter_01') === true && docGame.hasDocument('doc_letter_01'));
  ok('重复拾取不重复记录', docGame.collectDocument('doc_letter_01') === false && docGame.codexCount('documents') === 1);
  ok('不存在的文件不会被收录', docGame.collectDocument('doc_not_exist') === false && docGame.codexCount('documents') === 1);
  const docReopened = new Game();
  ok(
    '文件收录写入本地存储，且未拾取的仍保持锁定',
    docReopened.hasDocument('doc_letter_01') && !docReopened.hasDocument('doc_letter_02'),
  );
  // 清掉这组试验写入的图鉴，后面的用例重新从默认（文件全解锁）开始。
  localStorage.removeItem('alice.codex.v1');
  const freshAfterDocs = new Game();
  ok('清空本地记录后恢复默认全部解锁', freshAfterDocs.codexCount('documents') === DOCUMENT_LIST.length);
}

const { App } = await import('../src/ui/app.js');
const appRoot = document.createElement('div');
const app = new App(appRoot);
app.openPanel('codex');
ok('标题界面也能打开图鉴', app.ui.panel === 'codex');
app.setCodexTab('weapons');
ok('图鉴分类可切换', app.ui.codexTab === 'weapons' && app.ui.panel === 'codex');
app.closePanel();
app.game.unlockCodex('enemies', 'crawler');
app.setCodexTab('enemies');
app.openPanel('codex');
const collectText = (node, out = []) => {
  const kids = node.childNodes || [];
  if (!kids.length && node.textContent) out.push(String(node.textContent));
  kids.forEach((kid) => collectText(kid, out));
  return out;
};
ok('标题界面（无对局）也能看到再战按钮', collectText(appRoot).some((text) => text.includes('再 战')));
app.setCodexTab('documents');
const documentsTabText = collectText(appRoot).join(' ').replace(/\s+/g, ' ');
ok(
  '图鉴文件页列出文件卡片与阅读入口',
  documentsTabText.includes('文件 · 已记录 14 / 14')
    && documentsTabText.includes('旧报纸·四月十一日')
    && documentsTabText.includes('信·十月')
    && documentsTabText.includes('阅 读'),
);
ok('打开不存在的文件 id 不会报错', (await app.openDocument('doc_not_exist')) === null);
ok('Node 垫片下没有 body 时打开文件安全返回 null', (await app.openDocument('doc_letter_01')) === null);
app.closePanel();
app.game.newGame({ skipPrologue: true });
app.openPanel('codex');
ok('对局中的图鉴入口改为任务占位', app.ui.panel === 'tasks');
app.closePanel();

const buildGame = new Game();
buildGame.newGame({
  attrs: { str: 9, dex: 3, per: 7, knw: 6, chr: 8, luk: 6 },
  talents: ['focused'],
  equipment: { weapon: 'scissors', outfit: 'coat', trinkets: ['charm'] },
  inventory: [{ id: 'bandage', uses: 1 }],
  skipPrologue: true,
});
ok('角色设定覆盖属性', buildGame.attr('str') === 9 && buildGame.attr('dex') === 3);
ok('角色设定覆盖专长', buildGame.state.talents.includes('focused') && !buildGame.state.talents.includes('courage'));
ok('角色设定覆盖装备与道具', buildGame.state.equipment.weapon === 'scissors' && buildGame.state.inventory.some((e) => e.id === 'bandage'));
ok('跳过序章直接进入地图', buildGame.screen === 'map');

const codexGame = new Game();
codexGame.newGame();
codexGame.unlockAllCodex();
ok('解锁全部图鉴', codexGame.codexCount('enemies') === 5 && codexGame.codexCount('weapons') === 5);
codexGame.resetCodex();
ok('重置图鉴为未解锁', codexGame.codexCount('enemies') === 0 && codexGame.codexCount('weapons') === 0);

const { bgmEventFor } = await import('../src/data/audio.js');
ok('战斗 BGM 按敌人分流', bgmEventFor({ screen: 'combat', combat: { enemy: { id: 'chorus' } } }) === 'bossFinal');
ok('普通战斗 BGM', bgmEventFor({ screen: 'combat', combat: { enemy: { id: 'crawler' } } }) === 'battle');
ok('标题 BGM', bgmEventFor({ screen: 'title' }) === 'title');
ok('普通事件卡沿用探索 BGM（不切歌）', bgmEventFor({ screen: 'event', event: { event: { id: 'gate_marks' } } }) === 'explore');
ok('长剧情事件卡可通过 bgm 字段切曲', bgmEventFor({ screen: 'event', event: { event: { id: 'later', bgm: 'eerie' } } }) === 'eerie');
const { AUDIO_EVENTS } = await import('../src/data/audio.js');
const { existsSync } = await import('node:fs');
ok(
  '音频事件表指向真实文件',
  Object.values(AUDIO_EVENTS).every((event) => existsSync(new URL(`../${event.src}`, import.meta.url))),
);
const { SFX_EVENTS } = await import('../src/data/audio.js');
ok(
  '音效文件表指向真实文件',
  Object.values(SFX_EVENTS)
    .filter((event) => event.src)
    .every((event) => existsSync(new URL(`../${event.src}`, import.meta.url))),
);

const testGame = new Game();
testGame.newGame({ skipPrologue: true });
testGame.addItem('pipe');
const beforeWeapon = testGame.state.equipment.weapon;
const beforeHp = testGame.state.hp;
const beforeItems = testGame.state.inventory.length;
testGame.startTestFight('crawler');
ok('测试战斗进入战斗画面', testGame.screen === 'combat' && Boolean(testGame.testFight));
const testCombat = testGame.combat;
ok('切手技目标包含背包武器', testCombat.switchTargets.some((target) => target.id === 'pipe'));
ok('切手技可安排', testCombat.addAction('switchWeapon', 'pipe') === true);
ok('切手技后不能再安排行动', testCombat.addAction('swing') === false);
testCombat.execute();
ok('切手技切换了武器', testGame.state.equipment.weapon === 'pipe');
testCombat.finished = true;
testCombat.result = 'win';
testGame.finishCombat();
ok('测试战斗进入结算页', testGame.screen === 'testresult' && testGame.testResult && testGame.testResult.win === true);
ok('测试战斗还原角色状态', testGame.state.hp === beforeHp && testGame.state.equipment.weapon === beforeWeapon && testGame.state.inventory.length === beforeItems);
testGame.endTestFight();
ok('退出测试战斗回地图', testGame.screen === 'map');

// ── 存档 ──────────────────────────────────────────────
const saveGame = new Game();
saveGame.newGame({ skipPrologue: true });
saveGame.state.hp = 9;
saveGame.state.coins = 33;
saveGame.enterArea('gate');
saveGame.state.areas.gate.progress = 37;
ok('存档写入成功', saveGame.saveGame(1) === true);
const saveMeta = saveGame.getSaves()[0];
ok(
  '存档记录等级/区域/探索度',
  saveMeta.empty === false && saveMeta.level === saveGame.state.level && saveMeta.areaName === '校门·前庭' && saveMeta.progress === 37,
);
saveGame.state.hp = 1;
saveGame.state.coins = 0;
saveGame.state.areas.gate.progress = 99;
ok('读档恢复角色状态与探索度', saveGame.loadGame(1) === true && saveGame.state.hp === 9 && saveGame.state.coins === 33 && saveGame.state.areas.gate.progress === 37);
ok('最近存档指向存档位 1', saveGame.latestSave() && saveGame.latestSave().slot === 1);
saveGame.openEvent('gate_scratch');
ok('存档可以记录当前事件', saveGame.saveGame(2) === true);
saveGame.loadGame(2);
ok('读档回到当前事件', saveGame.screen === 'event' && saveGame.event && saveGame.event.event.id === 'gate_scratch');
const combatSave = new Game();
combatSave.newGame({ skipPrologue: true });
combatSave.startCombat('crawler');
ok('战斗中不能存档', combatSave.canSave() === false && combatSave.saveGame(3) === false);
const safeSave = new Game();
safeSave.newGame({ skipPrologue: true });
safeSave.enterArea('gate');
safeSave.enterSafeRoom(50);
ok('安全屋可以存档', safeSave.saveGame(3) === true);
safeSave.loadGame(3);
ok('读档回到安全屋', safeSave.screen === 'safe' && safeSave.safe && safeSave.safe.at === 50);
ok('删除存档', saveGame.deleteSave(1) === true && saveGame.getSaves()[0].empty === true);

const autoGame = new Game();
autoGame.deleteSave('auto');
autoGame.newGame();
autoGame.startGame();
ok('默认不在序章后写自动存档', autoGame.getAutoSave() === null);
autoGame.enterArea('gate');
autoGame.enterSafeRoom(50);
const auto = autoGame.getAutoSave();
ok('进入安全屋时自动存档', auto && auto.slot === 'auto' && auto.trigger === 'safe' && auto.screen === 'safe');
autoGame.state.hp = 3;
ok('读档可以读取自动存档', autoGame.loadGame('auto') === true && autoGame.state.hp !== 3);
ok('剧情代码可调用自动存档接口', autoGame.autoSave('custom') === true && autoGame.getAutoSave().trigger === 'custom');
ok('删除自动存档', autoGame.deleteSave('auto') === true && autoGame.getAutoSave() === null);

// ── 存档导出 / 导入 ────────────────────────────────────
const exportGame = new Game();
exportGame.newGame({ skipPrologue: true });
exportGame.state.hp = 7;
exportGame.enterArea('gate');
exportGame.saveGame(2);
const saveBundle = createSaveBundle();
ok(
  '存档导出包含手动档',
  saveBundle.kind === 'echoes-of-ophelia.save-bundle' && saveBundle.count >= 1 && Boolean(saveBundle.saves[2]),
);
const parsedBundle = parseSaveBundle(JSON.stringify(saveBundle));
ok('存档备份可以被解析', parsedBundle.ok === true && parsedBundle.manualCount >= 1);
writeSaves(blankSaves());
ok(
  '存档导入恢复档位',
  applySaveBundle(parsedBundle) === true && exportGame.loadGame(2) === true && exportGame.state.hp === 7,
);
ok('损坏的存档包被拒绝', parseSaveBundle('not json').ok === false);
ok(
  '版本不匹配的存档包被拒绝',
  parseSaveBundle(JSON.stringify({ ...saveBundle, saveVersion: 999 })).ok === false,
);
const fakeTitle = titleScreen({ latestSave: () => null }, { ui: { titleFlash: '' } });
ok(
  '标题界面提供存档导出/导入',
  textOf(fakeTitle).includes('导 出 存 档') && textOf(fakeTitle).includes('导 入 存 档'),
);
exportGame.deleteSave(2);

// ── 序章：西馆的午后 ─────────────────────────────────────
const pro = new Game();
pro.startPrologue();
ok('序章以对话开场', pro.mode === 'prologue' && pro.screen === 'pro-dialogue');
ok('序章初始空手、心为满值', pro.state.equipment.weapon === 'fists' && pro.state.san === pro.maxSan);
ok('序章初始没有专长与饰品', pro.state.talents.length === 0 && pro.state.equipment.trinkets.length === 0);
ok('序章初始没有残响（执手同往要等 a0_path 选完才获得）', pro.state.cards.length === 0);
skipStory(pro);
ok('序章开场后进入地图', pro.screen === 'pro-map');
ok('序章开场后获得执手同往', pro.state.cards.some((c) => c.id === 'encouragement'));
ok('序章开场没有主线线索', pro.state.pro.tasks.main.clues.length === 0);

// ── 剧情分支选项：停在选项、按选项跳转、跳过不替玩家选 ─────────
{
  const branch = new Game();
  branch.startPrologue();
  const bp = branch.prologue;
  const bstate = branch.state.pro;
  ok('开场从 A0 序章开始', branch.screen === 'pro-dialogue' && bstate.scene.id === 'a0_prologue');
  for (let i = 0; i < SCENES.a0_prologue.lines.length; i += 1) bp.advanceDialogue();
  ok('序章播完进入 A0 侧门', bstate.scene.id === 'a0_gate' && bstate.scene.index === 0);
  const gate = SCENES.a0_gate;
  while (bstate.scene.index < gate.lines.length - 1) bp.advanceDialogue();
  ok('最后一句台词还没播完时不显示选项', !bstate.scene.choosing);
  bp.advanceDialogue();
  ok('台词播完停在结尾选项上', bstate.scene.choosing === true && branch.screen === 'pro-dialogue');
  const stuckIndex = bstate.scene.index;
  bp.advanceDialogue();
  ok('停在选项上时点文本框不会翻页或跳过', bstate.scene.choosing === true && bstate.scene.index === stuckIndex);
  ok('停在选项上时选不存在的选项无效', bp.chooseOption(9) === false && bstate.scene.choosing === true);
  ok(
    '选择第一个选项进入 a0_path',
    bp.chooseOption(0) === true && bstate.scene.id === 'a0_path' && bstate.scene.index === 0 && !bstate.scene.choosing,
  );
  ok('不在选项状态时 chooseOption 无效', bp.chooseOption(0) === false && bstate.scene.id === 'a0_path');

  const second = new Game();
  second.startPrologue();
  const sp = second.prologue;
  sp.skipDialogue();
  ok(
    '一次跳过连续无选项场景（a0_prologue → a0_gate），停在选项上不替玩家选',
    second.state.pro.scene.id === 'a0_gate' && second.state.pro.scene.choosing === true,
  );
  sp.skipDialogue();
  ok('选项界面上再点跳过没有副作用', second.state.pro.scene.choosing === true && second.state.pro.scene.id === 'a0_gate');
  sp.chooseOption(1);
  ok('选择第二个选项进入 a0_ask', second.state.pro.scene.id === 'a0_ask' && second.state.pro.scene.index === 0);
  for (let i = 0; i < SCENES.a0_ask.lines.length; i += 1) sp.advanceDialogue();
  ok('a0_ask 没有选项，播完按 next 进入 a0_path', second.state.pro.scene.id === 'a0_path' && second.state.pro.scene.index === 0);
  sp.skipDialogue();
  ok('a0_path 播完同样停在选项上', second.state.pro.scene.choosing === true);
  sp.chooseOption(1);
  ok(
    'a0_path 的选项先触发获得残响演出',
    second.screen === 'pro-card-reveal'
      && second.state.pro.phase === 'reveal'
      && second.state.pro.cardReveal?.mode === 'gain'
      && second.state.pro.cardReveal?.cardId === 'encouragement'
      && second.state.cards.some((c) => c.id === 'encouragement'),
  );
  const revealText = textOf(prologueCardRevealScreen(second, {}));
  ok(
    '获得残响演出席醒目显示「获得残响 · 执手同往」',
    revealText.includes('获得残响 · 执手同往') && revealText.includes('HELD FAST') && revealText.includes('每回合回复 1 心'),
  );
  sp.continueCardReveal();
  ok(
    '获得残响演出结束后前往地图',
    second.screen === 'pro-map' && second.state.pro.phase === 'map' && second.state.pro.scene === null && second.state.pro.cardReveal === null,
  );
  ok(
    '分支选择记进事件日志',
    second.state.log.some((entry) => entry.kind === 'choice' && entry.text.includes('A0 · 侧门') && entry.text.includes('约会……？和你？')),
  );

  // 选项界面：用游戏自己的 dialogueView 渲染，点选项按钮就能走分支。
  const ui = new Game();
  ui.startPrologue();
  ui.prologue.skipDialogue();
  const view = prologueDialogueScreen(ui, {});
  const viewText = textOf(view);
  ok(
    '选项界面渲染出提示语与全部选项',
    viewText.includes('女孩在等着你的回应。') && viewText.includes('约好了……吧') && viewText.includes('约会……？和你？') && viewText.includes('选择后继续'),
  );
  const optionButtons = [];
  const walk = (node) => {
    if (node && typeof node.className === 'string' && node.className.split(/\s+/).includes('dlg__option')) optionButtons.push(node);
    (node && node.childNodes ? node.childNodes : []).forEach(walk);
  };
  walk(view);
  ok('选项渲染为可点击按钮', optionButtons.length === 2 && typeof optionButtons[0].__on?.click === 'function');
  optionButtons[1].__on.click();
  ok('点第二个选项按钮后进入对应分支', ui.state.pro.scene.id === 'a0_ask' && !ui.state.pro.scene.choosing);

  const countClass = (node, cls) => {
    let count = 0;
    const visit = (n) => {
      if (!n) return;
      if (typeof n.className === 'string' && n.className.split(/\s+/).includes(cls)) count += 1;
      (n.childNodes || []).forEach(visit);
    };
    visit(node);
    return count;
  };
  const emptyCastGame = new Game();
  emptyCastGame.startPrologue();
  const emptyCastView = prologueDialogueScreen(emptyCastGame, {});
  ok(
    '未选出场角色时只显示背景不显示立绘',
    emptyCastGame.state.pro.scene.id === 'a0_prologue'
      && countClass(emptyCastView, 'dlg__actor') === 0
      && countClass(emptyCastView, 'dlg__bg-img') === 1,
  );
  ok(
    '有出场角色的场景正常显示立绘',
    countClass(dialogueView(emptyCastGame, {}, SCENES.a0_gate, 0), 'dlg__actor') === 2,
  );
  const wakeView = dialogueView(emptyCastGame, {}, SCENES.a0_gate, 0);
  ok(
    'a0_gate 开场带梦醒眨眼转场',
    String(wakeView.className).includes('dlg--wake')
      && countClass(wakeView, 'dlg__wake') === 1
      && countClass(wakeView, 'dlg__lid') === 2,
  );
  ok(
    '梦醒转场只在 a0_gate 第一句出现',
    !String(emptyCastView.className).includes('dlg--wake')
      && countClass(emptyCastView, 'dlg__wake') === 0
      && countClass(dialogueView(emptyCastGame, {}, SCENES.a0_gate, 1), 'dlg__lid') === 0,
  );
  const typingDelays = [];
  const typingStub = {
    prepareTyping: (key, text, delay) => typingDelays.push(delay),
    isTyping: () => false,
    visibleTyping: (key, text) => text,
  };
  dialogueView(emptyCastGame, typingStub, SCENES.a0_gate, 0);
  dialogueView(emptyCastGame, typingStub, SCENES.a0_gate, 1);
  dialogueView(emptyCastGame, typingStub, SCENES.a0_prologue, 0);
  ok(
    '梦醒转场时打字机延后开打，其余场景/台词不等',
    typingDelays[0] > 0 && typingDelays[1] === 0 && typingDelays[2] === 0,
    JSON.stringify(typingDelays),
  );
}

ok('序章任务进度可读', pro.prologue.taskProgress('main') === 0);
// 走廊是枢纽：从房间里出发只能先走回走廊（抽一张走廊卡），站在走廊时推门进别的房间不抽卡。
ok('从门厅只能走回走廊', pro.prologue.canReach('hall') && !pro.prologue.canReach('council'));
pro.prologue.explore('council');
ok('不连通的房间不能直接走', pro.screen === 'pro-map' && pro.state.pro.eventId === null);
pro.prologue.explore('hall');
ok('序章可以抽事件', pro.screen === 'pro-event' && Boolean(pro.prologue.event()));
ok('序章走回走廊抽的是走廊的卡', pro.state.pro.eventRoom === 'hall' && pro.state.pro.travel === 'hall');
const firstPick = pro.prologue.event().choices.findIndex((c) => pro.prologue.choiceAvailable(c).ok);
pro.prologue.choose(firstPick);
ok('序章事件进入结算', pro.screen === 'pro-outcome');
const beforeProgress = pro.state.pro.progress;
pro.prologue.continueOutcome();
ok('序章走回走廊不涨探索度', pro.state.pro.progress === beforeProgress && pro.state.pro.room === 'hall');
ok('站在走廊可以直达别的房间', pro.prologue.canReach('gate') && !pro.prologue.needsCorridor('gate'));
pro.prologue.explore('gate');
ok('从走廊去别的房间不抽走廊卡', pro.state.pro.room === 'gate' && pro.state.pro.travel === null && pro.state.pro.eventRoom === 'gate');
pro.prologue.choose(pro.prologue.event().choices.findIndex((c) => pro.prologue.choiceAvailable(c).ok));
pro.prologue.continueOutcome();
ok('在非推进房间调查不涨探索度', pro.state.pro.progress === beforeProgress && pro.state.pro.room === 'gate');
pro.prologue.explore('hall');
pro.prologue.choose(pro.prologue.event().choices.findIndex((c) => pro.prologue.choiceAvailable(c).ok));
pro.prologue.continueOutcome();
pro.prologue.explore('hall');
pro.prologue.choose(pro.prologue.event().choices.findIndex((c) => pro.prologue.choiceAvailable(c).ok));
pro.prologue.continueOutcome();
ok('序章在推进房间调查才涨探索度', pro.state.pro.progress > beforeProgress);

pro.prologue.startBattle('cat');
ok('序章进入战斗', pro.screen === 'combat' && pro.combat.enemy.id === 'cat');
ok('黑猫拥有抚摸特殊行动', pro.combat.actions.some((a) => a.kind === 'special'));
const catIntents = pro.combat.enemy.pattern;
ok('黑猫的每个意图都有专属动作文本', catIntents.every((a) => typeof a.text === 'string' && a.text.length > 0));
ok('意图文本不再写伤害数字', catIntents.every((a) => !/(HP|SAN|心)\s*[-−]\s*\d/.test(a.text)));
ok('黑猫第一个意图是伸懒腰', catIntents[0].type === 'none');
pro.rng.d = () => 1;
pro.combat.addAction('pet', null);
pro.combat.execute();
ok('第一次抚摸让黑猫崩解', pro.combat.broken === true && pro.combat.result === null);
pro.combat.enemyAct();
const idleDamage = pro.combat.damageTaken;
pro.combat.enemyAct();
ok('崩解后的下一个回合敌人仍能行动', pro.combat.damageTaken > idleDamage);
const hazeLine = [...pro.combat.log].reverse().find((l) => l.kind === 'enemy' && l.text.includes('弓起背'));
ok('敌人行动文本自动接伤害结果', Boolean(hazeLine) && /——心 -\d+。$/.test(hazeLine.text));
ok('不再输出通用心伤句', !pro.combat.log.some((l) => l.text.includes('不属于人的声音')));
pro.combat.clearQueue();
pro.combat.addAction('pet', null);
pro.combat.execute();
ok('第二次抚摸成功送走黑猫', pro.combat.result === 'win');
pro.finishCombat();
ok('序章战斗结束进入剧情', pro.screen === 'pro-dialogue');
ok('送走黑猫后获得铃铛项圈', pro.state.inventory.some((e) => e.id === 'bell_collar'));
pro.equipItem('bell_collar');
ok('铃铛项圈提供幸运与免伤', pro.maxSan === 20 && pro.mods().attr.luk === 1 && pro.mods().firstHitWard === 12);
ok(
  '装备中的铃铛项圈仍满足「持有」条件',
  pro.prologue.choiceAvailable(PROLOGUE_EVENTS.gen_bell.choices[0]).ok,
);

const leanSave = new Game(9091);
leanSave.startPrologue();
skipStory(leanSave);
leanSave.state.cards.push({ id: 'tremor', name: '旧卡名', text: '旧文本', mods: { dmgBonus: 9 } });
leanSave.state.clues.push({ id: 'm_gate', title: '旧标题', text: '旧正文', task: 'main' });
leanSave.state.pro.shopStock = [{ id: 'candy', price: 99, label: '旧价格', sold: true }];
const leanEntry = leanSave.buildSaveEntry();
const leanCards = leanEntry.state.cards;
const leanClues = leanEntry.state.clues;
const leanShop = leanEntry.state.pro.shopStock;
ok(
  '存档卡牌只保留 id 与运行时计数',
  leanCards.every((card) => Object.keys(card).every((key) => ['id', 'rounds', 'battles'].includes(key)))
    && !leanCards.some((card) => card.name || card.text || card.mods),
);
ok('存档线索只保留 id', leanClues.every((clue) => Object.keys(clue).length === 1 && clue.id));
ok('存档商店只保留 id 与售出状态', leanShop.every((goods) => Object.keys(goods).every((key) => ['id', 'sold'].includes(key))));
ok('线索面板按 id 显示当前标题', textOf(cluesPanel(leanSave, {})).includes('铁门上的刻痕'));
leanSave.state.pro.shopStock = [{ id: 'candy', sold: true }];
leanSave.prologue.restore();
ok('读档按 id 补回商店价格与文案', leanSave.state.pro.shopStock[0].price === 2 && leanSave.state.pro.shopStock[0].label === '水果糖');

const dodgeGame = new Game(6666);
dodgeGame.startPrologue();
skipStory(dodgeGame);
dodgeGame.prologue.startBattle('cat');
const dodgeCombat = dodgeGame.combat;
dodgeCombat.enemyTurnIndex = 1; // 下一次是哈气（心伤）
const dodgeAction = dodgeCombat.actions.find((action) => action.id === 'dodge');
ok('闪避率在 15%–75% 之间', dodgeAction && dodgeAction.dodgeChance >= 15 && dodgeAction.dodgeChance <= 75, `chance=${dodgeAction && dodgeAction.dodgeChance}`);
dodgeGame.rng.d = () => 1;
const dodgeSanBefore = dodgeGame.state.san;
dodgeCombat.addAction('dodge');
dodgeCombat.execute();
ok('闪避成功免除本回合伤害', dodgeGame.state.san === dodgeSanBefore && dodgeCombat.dodged === false);

const wardGame = new Game(7777);
wardGame.startPrologue();
skipStory(wardGame);
wardGame.addItem('bell_collar');
wardGame.equipItem('bell_collar');
wardGame.prologue.startBattle('cat');
const wardCombat = wardGame.combat;
wardCombat.enemyTurnIndex = 1;
wardGame.rng.chance = () => true;
const wardSanBefore = wardGame.state.san;
wardCombat.addAction('aim');
wardCombat.execute();
ok('铃铛项圈免除第一次伤害', wardGame.state.san === wardSanBefore && wardCombat.wardUsed === true);
const wardHpBefore = wardGame.state.hp;
wardCombat.addAction('aim');
wardCombat.execute();
ok('铃铛项圈只免除第一次伤害', wardGame.state.hp < wardHpBefore && wardCombat.wardUsed === true);

const wardMissGame = new Game(7778);
wardMissGame.startPrologue();
skipStory(wardMissGame);
wardMissGame.addItem('bell_collar');
wardMissGame.equipItem('bell_collar');
wardMissGame.prologue.startBattle('cat');
const wardMissCombat = wardMissGame.combat;
wardMissCombat.enemyTurnIndex = 1;
wardMissGame.rng.chance = () => false;
const wardMissDamageBefore = wardMissCombat.damageTaken;
wardMissCombat.addAction('aim');
wardMissCombat.execute();
ok('铃铛项圈首次未触发后不再补掷', wardMissCombat.damageTaken > wardMissDamageBefore && wardMissCombat.wardUsed === true);
const wardMissHpBefore = wardMissGame.state.hp;
wardMissCombat.addAction('aim');
wardMissCombat.execute();
ok('铃铛项圈失败后第二次也不再触发', wardMissGame.state.hp < wardMissHpBefore && wardMissCombat.wardUsed === true);
const prologueIntents = Object.values(PROLOGUE_ENEMIES).flatMap((enemy) => [
  ...(enemy.pattern || []),
  ...((enemy.phase2 && enemy.phase2.pattern) || []),
]);
ok('所有敌人意图都有专属动作文本', prologueIntents.every((a) => typeof a.text === 'string' && a.text.length > 0));
ok('所有敌人意图都不写伤害数字', prologueIntents.every((a) => !/(HP|SAN|心)\s*[-−]\s*\d/.test(a.text)));
ok('猫的专属残响在卡池里', EROSION_CARDS.nightwatch?.name === '共守空室' && AWAKENING_CARDS.purr?.name === '余温未散');

// 残响池：已持有排除、单人卡、敌人专属优先、伤害分键、处决经验、回合到期
const dedupeGame = new Game(9210);
dedupeGame.startPrologue();
skipStory(dedupeGame);
dedupeGame.state.cards.push({ id: 'nightwatch', kind: 'erosion', name: '共守空室', mods: EROSION_CARDS.nightwatch.mods });
dedupeGame.prologue.offerCards(true, 'cat');
ok('残响抽取排除已持有', !dedupeGame.state.pro.cardChoices.includes('nightwatch'), dedupeGame.state.pro.cardChoices.join(','));

const exclusiveGame = new Game(9211);
exclusiveGame.startPrologue();
skipStory(exclusiveGame);
for (const id of Object.keys(EROSION_CARDS)) {
  exclusiveGame.state.cards.push({ id, kind: 'erosion', name: EROSION_CARDS[id].name, mods: EROSION_CARDS[id].mods });
}
for (const id of Object.keys(AWAKENING_CARDS)) {
  if (id !== 'purr') exclusiveGame.state.cards.push({ id, kind: 'awakening', name: AWAKENING_CARDS[id].name, mods: AWAKENING_CARDS[id].mods });
}
exclusiveGame.prologue.offerCards(false, 'cat');
ok('敌人专属残响优先进入候选', exclusiveGame.state.pro.cardChoices.includes('purr'), exclusiveGame.state.pro.cardChoices.join(','));
ok('单人专属卡有标记', AWAKENING_CARDS.warmth?.solo === true && AWAKENING_CARDS.resolve?.solo === true);

const sanCardGame = new Game(9212);
sanCardGame.startPrologue();
skipStory(sanCardGame);
sanCardGame.state.cards.push({ id: 'warmth', kind: 'awakening', name: '掌心余烬', mods: AWAKENING_CARDS.warmth.mods, battles: 1 });
sanCardGame.prologue.startBattle('cat');
sanCardGame.combat.enemyTurnIndex = 1;
const sanCardBefore = sanCardGame.state.san;
sanCardGame.combat.addAction('aim');
sanCardGame.combat.execute();
ok('掌心余烬只减心伤（SAN 攻击被挡下）', sanCardGame.state.san === sanCardBefore);

const hpCardGame = new Game(9213);
hpCardGame.startPrologue();
skipStory(hpCardGame);
hpCardGame.state.talents.push('thickhide');
hpCardGame.prologue.startBattle('cat');
hpCardGame.combat.enemyTurnIndex = 2;
const hpCardBefore = hpCardGame.state.hp;
hpCardGame.combat.addAction('aim');
hpCardGame.combat.execute();
ok('皮糙肉厚只减 HP 伤害（HP 攻击被挡下）', hpCardGame.state.hp === hpCardBefore);

const perGame = new Game(9214);
perGame.startPrologue();
skipStory(perGame);
perGame.state.attrs.per = 6;
perGame.state.attrs.knw = 6;
perGame.state.cards.push({ id: 'vigilance', kind: 'erosion', name: '过度警觉', mods: EROSION_CARDS.vigilance.mods });
ok(
  '过度警觉只加感知属性，不动知识',
  getCheckValue(perGame.state, 'per') === 7 && getCheckValue(perGame.state, 'knw') === 6,
);
ok(
  '角色卡把残响标成残响而不是疯狂',
  modSources(perGame.state).some((source) => source.label === '过度警觉' && source.kind === '残响'),
);

perGame.state.talents.push('thickhide');
perGame.state.cards.push({
  id: 'warmth', kind: 'awakening', name: '掌心余烬', mods: { sanOnHeal: 1, sanDmgTaken: -1 },
});
const panelText = textOf(characterPanel(perGame, {})).replace(/\s+/g, ' ');
ok(
  '角色卡修正一览含受伤/治疗/六属性检定',
  panelText.includes('修正一览')
    && panelText.includes('HP 受伤修正 +1')
    && panelText.includes('心受伤修正 +1')
    && panelText.includes('心治疗加成')
    // 「过度警觉」给的是感知属性（面板属性表里直接看得到），
    // 检定加值只统计 checkBonus / perCheckBonus，所以这一行应当是空的。
    && panelText.includes('PER 检定 —')
    && panelText.includes('STR 检定'),
);

const perCostGame = new Game(9217);
perCostGame.startPrologue();
skipStory(perCostGame);
perCostGame.state.cards.push({ id: 'vigilance', kind: 'erosion', name: '过度警觉', mods: EROSION_CARDS.vigilance.mods });
perCostGame.state.pro.eventId = 'vending';
perCostGame.state.pro.phase = 'event';
perCostGame.rng.d = () => 1;
const perCostHp = perCostGame.state.hp;
perCostGame.prologue.choose(1);
ok(
  '感知检定后扣 1 HP',
  perCostGame.state.hp === perCostHp - 1 && perCostGame.state.pro.outcome.lines.some((line) => line.includes('过度警觉')),
);

// 检定后效果统一模板：老式打火机（感知检定成功回心）与旧键兼容。
const lighterGame = new Game(9220);
lighterGame.startPrologue();
skipStory(lighterGame);
lighterGame.state.equipment.trinkets = ['lighter'];
lighterGame.state.san = 10;
lighterGame.state.hp = 10;
lighterGame.state.pro.eventId = 'vending';
lighterGame.state.pro.phase = 'event';
lighterGame.rng.d = () => 1;
lighterGame.prologue.choose(1);
ok(
  '老式打火机：感知检定成功回复 1 心',
  lighterGame.state.san === 11
    && lighterGame.state.pro.outcome.lines.some((line) => line.includes('老式打火机') && line.includes('心 +1')),
  `san=${lighterGame.state.san} · ${lighterGame.state.pro.outcome.lines.join(' / ')}`,
);

const lighterFailGame = new Game(9221);
lighterFailGame.startPrologue();
skipStory(lighterFailGame);
lighterFailGame.state.equipment.trinkets = ['lighter'];
lighterFailGame.state.san = 10;
lighterFailGame.state.hp = 10;
lighterFailGame.state.pro.eventId = 'vending';
lighterFailGame.state.pro.phase = 'event';
lighterFailGame.rng.d = () => 12;
lighterFailGame.prologue.choose(1);
ok(
  '老式打火机只在感知检定成功时生效',
  lighterFailGame.state.san === 9 && lighterFailGame.state.hp === 9,
  `hp=${lighterFailGame.state.hp} san=${lighterFailGame.state.san}`,
);

const lighterKnwGame = new Game(9222);
lighterKnwGame.startPrologue();
skipStory(lighterKnwGame);
lighterKnwGame.state.equipment.trinkets = ['lighter'];
lighterKnwGame.state.san = 10;
lighterKnwGame.state.pro.eventId = 'locker';
lighterKnwGame.state.pro.phase = 'event';
lighterKnwGame.rng.d = () => 1;
lighterKnwGame.prologue.choose(0);
ok('老式打火机不响应非感知检定', lighterKnwGame.state.san === 10, `san=${lighterKnwGame.state.san}`);

const { normalizeCheckEffects, checkEffectApplies } = await import('../src/game/checkEffects.js');
const { modText, TRINKETS } = await import('../src/data/equipment.js');
const normalizedCheckFx = normalizeCheckEffects({
  checkEffects: [{ attr: 'knw', when: 'fail', hp: -2, san: 1 }],
  perCheckHpCost: 1,
  sanOnPerCheckSuccess: 2,
}, '测试来源');
ok(
  '检定后效果统一模板：新规则 + 旧键兼容',
  normalizedCheckFx.length === 3
    && normalizedCheckFx.some((e) => e.attr === 'knw' && e.when === 'fail' && e.hp === -2 && e.san === 1 && e.source === '测试来源')
    && normalizedCheckFx.some((e) => e.attr === 'per' && e.when === 'always' && e.hp === -1)
    && normalizedCheckFx.some((e) => e.attr === 'per' && e.when === 'success' && e.san === 2),
  JSON.stringify(normalizedCheckFx),
);
ok(
  '检定后效果支持任意属性与成功/失败条件',
  checkEffectApplies({ attr: 'any', when: 'success' }, { attrKey: 'dex', success: true })
    && !checkEffectApplies({ attr: 'any', when: 'success' }, { attrKey: 'dex', success: false })
    && checkEffectApplies({ attr: 'knw', when: 'fail' }, { attrKey: 'knw', success: false })
    && !checkEffectApplies({ attr: 'knw', when: 'fail' }, { attrKey: 'per', success: false }),
);
const lighterText = modText(TRINKETS.lighter.mods).join(' ');
ok('老式打火机显示为感知检定成功时 心 +1', lighterText.includes('感知检定成功时 心 +1'), lighterText);

const execGame = new Game(9215);
execGame.startPrologue();
skipStory(execGame);
execGame.state.talents.push('specimen');
execGame.prologue.startBattle('cat');
const execXpBefore = execGame.state.xp;
execGame.combat.awardExecuteXp();
ok('标本制作：处决额外 +5 经验', execGame.state.xp === execXpBefore + 5, `${execXpBefore}→${execGame.state.xp}`);

const petExecGame = new Game(9218);
petExecGame.startPrologue();
skipStory(petExecGame);
petExecGame.state.talents.push('specimen');
petExecGame.prologue.startBattle('cat');
petExecGame.combat.broken = true;
petExecGame.rng.d = () => 1;
const petXpBefore = petExecGame.state.xp;
petExecGame.combat.performSpecial({ name: '抚摸', attr: 'chr' });
ok('黑猫第二次抚摸也吃处决经验', petExecGame.state.xp === petXpBefore + 5 && petExecGame.combat.finished);

const roundsGame = new Game(9216);
roundsGame.startPrologue();
skipStory(roundsGame);
roundsGame.state.cards.push({ id: 'intuition', kind: 'awakening', name: '先知微光', mods: AWAKENING_CARDS.intuition.mods, rounds: 3 });
roundsGame.prologue.startBattle('cat');
roundsGame.combat.tickCardRounds();
roundsGame.combat.tickCardRounds();
roundsGame.combat.tickCardRounds();
ok('三回合觉醒到期后离场', !roundsGame.state.cards.some((card) => card.id === 'intuition'));

const cardsUiGame = new Game(9219);
cardsUiGame.startPrologue();
skipStory(cardsUiGame);
cardsUiGame.state.pro.cardChoices = ['intuition'];
const cardsUiText = textOf(prologueCardsScreen(cardsUiGame, {})).replace(/\s+/g, ' ');
ok('残响卡面按 rounds 标三回合', cardsUiText.includes('觉醒 · 三回合'));

// 商店 v2：价格、免费服务、硬币回收与战斗掉落
const shop = new Game(9101);
shop.startPrologue();
skipStory(shop);
const batGoods = shop.state.pro.shopStock.find((goods) => goods.id === 'baseball_bat');
ok(
  '序章商店价格与初始硬币',
  shop.state.coins === 6 &&
    shop.state.pro.shopStock.find((goods) => goods.id === 'candy').price === 2 &&
    shop.state.pro.shopStock.find((goods) => goods.id === 'bandage').price === 3 &&
    batGoods.price === 0,
);
shop.prologue.buy('baseball_bat');
ok(
  '0 元球棒不扣硬币并记下旗标',
  shop.state.coins === 6 &&
    shop.state.pro.flags.baton === true &&
    shop.state.equipment.weapon === 'baseball_bat',
);

const svc = new Game(9102);
svc.startPrologue();
skipStory(svc);
svc.state.hp = 10;
svc.state.san = 15;
svc.state.pro.yearning = { red: 0, blue: 0, count: 0 };
const svcThermos = svc.state.inventory.find((entry) => entry.id === 'thermos');
svcThermos.uses = 1;
ok('饮水机把保温杯补满', svc.prologue.refillThermos() === true && svcThermos.uses === 3);
ok('接水每次商店只能一次', svc.prologue.refillThermos() === false && svcThermos.uses === 3);
ok('床上休息回复 3 HP / 3 心', svc.prologue.restAtBed() === true && svc.state.hp === 13 && svc.state.san === 18);
ok('休息每次商店只能一次', svc.prologue.restAtBed() === false && svc.state.hp === 13);

const sell = new Game(9103);
sell.startPrologue();
skipStory(sell);
sell.addItem('candy');
sell.addItem('bell_collar');
const sellCoinsBefore = sell.state.coins;
ok('泛用商品可以卖出', sell.sellItem('candy') === true && sell.state.coins === sellCoinsBefore + 1);
ok('专属饰品不进入回收池', sell.sellItem('bell_collar') === false && !sell.sellableItems().some(({ def }) => def.id === 'bell_collar'));

const coinCat = new Game(9104);
coinCat.startPrologue();
skipStory(coinCat);
coinCat.state.pro.yearning = { red: 0, blue: 0, count: 0 };
const coinCatBefore = coinCat.state.coins;
coinCat.prologue.startBattle('cat');
coinCat.combat.win();
coinCat.finishCombat();
ok('黑猫战斗给 2 枚硬币', coinCat.state.coins === coinCatBefore + 2);

const scav = new Game(9105);
scav.startPrologue();
skipStory(scav);
scav.state.talents.push('scavenger');
scav.state.pro.yearning = { red: 0, blue: 0, count: 0 };
const scavBefore = scav.state.coins;
scav.prologue.startBattle('cat');
scav.combat.win();
scav.finishCombat();
ok('拾荒者每场战斗额外 1 枚硬币', scav.state.coins === scavBefore + 3);

const kindhands = new Game(9106);
kindhands.startPrologue();
skipStory(kindhands);
kindhands.state.talents.push('kindhands');
kindhands.state.hp = 10;
kindhands.state.san = 15;
kindhands.state.pro.yearning = { red: 0, blue: 0, count: 0 };
const candyEntry = kindhands.state.inventory.find((entry) => entry.id === 'candy');
candyEntry.uses = 1;
kindhands.useItem('candy');
ok('温柔的手只加成 HP，不额外回复心', kindhands.state.hp === 12 && kindhands.state.san === 17);

// 回复值可以为负：负值按原值扣除，不吃治疗加成。
const blackVial = new Game(9107);
blackVial.startPrologue();
skipStory(blackVial);
blackVial.state.hp = 10;
blackVial.state.san = 5;
blackVial.state.talents.push('kindhands');
blackVial.addItem('black_vial');
blackVial.useItem('black_vial');
ok(
  '回复为负的消耗品按扣除结算，不吃治疗加成（黑色小瓶：HP -2 / 心 +10）',
  blackVial.state.hp === 8 && blackVial.state.san === 15,
  `hp=${blackVial.state.hp} san=${blackVial.state.san}`,
);

const clean = new Game(4321);
clean.startPrologue();
skipStory(clean);
const prologueCardsBefore = clean.state.cards.length;
for (let i = 0; i < 4; i += 1) clean.changeSan(-5);
ok('序章不再触发旧疯狂 / 美德卡', clean.state.cards.length === prologueCardsBefore);
clean.prologue.startBattle('phantom');
ok('幻影战使用 ED 曲', clean.state.pro.bgm === 'prologueED');
clean.state.hp = 0;
clean.combat.enemyAct();
await Promise.resolve();
await Promise.resolve();
ok('幻影战失败直接进入序章 ED', clean.screen === 'pro-ending' && clean.combat === null);

const combatSan = new Game(2468);
combatSan.startPrologue();
skipStory(combatSan);
combatSan.prologue.startBattle('cat');
// 去掉「执手同往」的每回合回心，单独验证战斗掉心会累积红色思念。
combatSan.state.cards = combatSan.state.cards.filter((card) => card.id !== 'encouragement');
const redBefore = combatSan.state.pro.yearning.red;
combatSan.combat.enemyTurnIndex = 1;
combatSan.combat.enemyAct();
ok('战斗中损失心会积累红色思念', combatSan.state.pro.yearning.red > redBefore);

const cardFight = new Game(1357);
cardFight.startPrologue();
skipStory(cardFight);
cardFight.prologue.startBattle('cat');
cardFight.prologue.gainYearning('red', 5);
cardFight.combat.win();
cardFight.finishCombat();
ok('战斗集满思念会抽残响', cardFight.screen === 'pro-cards' && cardFight.state.pro.cardChoices.length >= 1);
cardFight.prologue.chooseCard(cardFight.state.pro.cardChoices[0]);
ok('抽完残响回到战斗后的剧情', cardFight.screen === 'pro-dialogue' && cardFight.state.pro.scene.id === 'b1_after');

const midFight = new Game(8642);
midFight.startPrologue();
skipStory(midFight);
midFight.prologue.startBattle('cat');
midFight.prologue.gainYearning('red', 5);
midFight.combat.enemyTurnIndex = 1;
midFight.combat.enemyAct();
ok('敌人行动结束时思念满 5 立刻抽残响', midFight.screen === 'pro-cards');
midFight.prologue.chooseCard(midFight.state.pro.cardChoices[0]);
ok('战斗中抽完残响立刻回到同一场战斗', midFight.screen === 'combat' && midFight.combat && midFight.state.pro.phase === 'combat');

const capSan = new Game(9753);
capSan.startPrologue();
skipStory(capSan);
capSan.state.san = 20;
capSan.state.pro.yearning = { red: 0, blue: 0, count: 0 };
capSan.prologue.applyEffects({ san: -4 });
ok('事件心伤害封顶 3 点', capSan.state.san === 17);
ok('思念点数等于实际心伤害', capSan.state.pro.yearning.red === 3 && capSan.state.pro.yearning.count === 3);

const blueOk = new Game(1111);
blueOk.startPrologue();
skipStory(blueOk);
blueOk.state.pro.yearning = { red: 0, blue: 0, count: 0 };
blueOk.rng.d = () => 1;
blueOk.prologue.p.eventId = 'vending';
blueOk.prologue.choose(1);
ok('探索检定成功获得 1 点蓝思念', blueOk.state.pro.yearning.blue === 1 && blueOk.state.pro.yearning.count === 1);

const blueFail = new Game(2222);
blueFail.startPrologue();
skipStory(blueFail);
blueFail.state.pro.yearning = { red: 0, blue: 0, count: 0 };
blueFail.rng.d = () => 12;
blueFail.prologue.p.eventId = 'vending';
blueFail.prologue.choose(1);
ok(
  '检定失败不产生蓝思念',
  blueFail.state.pro.yearning.blue === 0 && blueFail.state.pro.yearning.count === blueFail.state.pro.yearning.red,
  JSON.stringify(blueFail.state.pro.yearning),
);

const blueClue = new Game(3333);
blueClue.startPrologue();
skipStory(blueClue);
blueClue.state.pro.yearning = { red: 0, blue: 0, count: 0 };
blueClue.prologue.p.eventId = 'notice_board';
blueClue.prologue.choose(0);
ok('无检定但获得线索也给 1 点蓝思念', blueClue.state.pro.yearning.blue === 1 && blueClue.state.pro.yearning.count === 1);

const blueCap = new Game(4444);
blueCap.startPrologue();
skipStory(blueCap);
blueCap.state.pro.yearning = { red: 0, blue: 0, count: 0 };
blueCap.rng.d = () => 1;
blueCap.prologue.p.eventId = 'sewing_table';
blueCap.prologue.choose(0);
ok('成功与线索同时只给 1 点蓝思念', blueCap.state.pro.yearning.blue === 1 && blueCap.state.pro.yearning.red === 1);

const phBreak = new Game(5555);
phBreak.startPrologue();
skipStory(phBreak);
phBreak.state.pro.yearning = { red: 0, blue: 0, count: 0 };
phBreak.state.san = 20;
// 单独验证转阶段固定失去 5 点心；每回合回心在别的用例里验证。
phBreak.state.cards = phBreak.state.cards.filter((card) => card.id !== 'encouragement');
phBreak.prologue.startBattle('phantom');
phBreak.combat.sureHit = true;
phBreak.combat.enemyHp = 1;
phBreak.combat.addAction('punch');
phBreak.combat.execute();
ok('幻影第一次崩解转阶段仍固定失去 5 点心', phBreak.state.san === 15 && phBreak.state.pro.yearning.red === 5);
ok('幻影转阶段后立刻抽残响', phBreak.screen === 'pro-cards' && phBreak.state.pro.cardChoices.length >= 1);
phBreak.prologue.chooseCard(phBreak.state.pro.cardChoices[0]);
ok('幻影转阶段抽完残响回到同一场战斗', phBreak.screen === 'combat' && phBreak.state.pro.phase === 'combat' && phBreak.combat.phase === 2);

// 最初之作崩解：当回合跳过的是它自己，爬行者下一回合才出场
const fw = new Game(5656);
fw.startPrologue();
skipStory(fw);
fw.state.pro.yearning = { red: 0, blue: 0, count: 0 };
fw.prologue.startBattle('firstwork');
fw.combat.enemyHp = 1;
fw.combat.enterBreak();
ok(
  '最初之作崩解当回合仍是自己',
  fw.combat.enemy.id === 'firstwork' && Boolean(fw.combat.pendingPhase2) && fw.combat.skipTurn,
);
fw.combat.enemyAct();
const fwLog = fw.combat.log.map((entry) => entry.text).join('\n');
ok(
  '爬行者下一回合才出场',
  fw.combat.enemy.id === 'crawler' &&
    fw.combat.phase === 2 &&
    fw.combat.round === 2 &&
    !fw.combat.pendingPhase2,
);
ok(
  '崩解跳过的是最初之作的回合',
  fwLog.includes('最初之作的稳态刚散') &&
    fwLog.includes('人偶的背从中间裂开') &&
    !fwLog.includes('爬行者的稳态刚散'),
);

const fw0 = new Game(5657);
fw0.startPrologue();
skipStory(fw0);
fw0.prologue.startBattle('firstwork');
fw0.combat.enemyHp = 0;
fw0.combat.checkBreak();
ok('最初之作被打空也先走二阶段', fw0.combat.enemy.id === 'firstwork' && Boolean(fw0.combat.pendingPhase2));

const fwHit = new Game(5658);
fwHit.startPrologue();
skipStory(fwHit);
fwHit.prologue.startBattle('firstwork');
fwHit.combat.sureHit = true;
fwHit.combat.enemyHp = 15;
fwHit.combat.addAction('punch');
fwHit.combat.execute();
ok(
  '玩家打破稳态后爬行者下一回合出场',
  fwHit.combat.enemy.id === 'crawler' && fwHit.combat.round === 2 && fwHit.combat.phase === 2,
);

// 升级抽卡：偶数专长、奇数数值（初始 Lv1，第一次升到 Lv2 先拿专长）
const draft = new Game(8080);
draft.newGame();
draft.state.level = 2;
draft.queueLevelUp();
const talentModal = draft.modals[0];
ok(
  '偶数级抽三张专长',
  talentModal.kind === 'talent' &&
    talentModal.options.length === 3 &&
    talentModal.options.every((card) => card.kind === 'talent'),
);
const talentId = talentModal.options[0].talent.id;
draft.pickLevelCard(0);
ok('专长卡入手', draft.state.talents.includes(talentId));

draft.state.level = 3;
draft.queueLevelUp();
const attrModal = draft.modals[0];
ok(
  '奇数级抽三张数值卡',
  attrModal.kind === 'attr' &&
    attrModal.options.length === 3 &&
    attrModal.options.every((card) => card.kind === 'attr'),
);
const drafted = attrModal.options[0];
const draftedBefore = draft.state.attrs[drafted.key];
draft.pickLevelCard(0);
ok('数值卡提升属性', draft.state.attrs[drafted.key] === draftedBefore + 1);

const capped = new Game(8181);
capped.newGame();
for (const key of ['str', 'dex', 'per', 'knw', 'chr', 'luk']) capped.state.attrs[key] = 10;
capped.state.level = 3;
capped.queueLevelUp();
ok('属性到顶后不再抽该属性', capped.modals[0].options.every((card) => card.kind !== 'attr'));

const exhausted = new Game(8282);
exhausted.newGame();
exhausted.state.talents = TALENT_LIST.map((talent) => talent.id);
exhausted.state.level = 2;
exhausted.queueLevelUp();
ok(
  '专长抽完用数值卡补位',
  exhausted.modals[0].options.length === 3 &&
    exhausted.modals[0].options.every((card) => card.kind !== 'talent'),
);

// 序章经验：线索与战斗同一量级
const xpClue = new Game(8383);
xpClue.startPrologue();
skipStory(xpClue);
const clueXpBefore = xpClue.state.xp;
xpClue.prologue.addClue({ id: 'xp_check', task: 'main', title: '经验测试', text: '测试线索。' });
ok('线索给 10 经验', xpClue.state.xp === clueXpBefore + 10);

const xpCat = new Game(8484);
xpCat.startPrologue();
skipStory(xpCat);
xpCat.prologue.startBattle('cat');
const catXpBefore = xpCat.state.xp;
xpCat.combat.win();
xpCat.finishCombat();
ok('普通战斗给 10 经验', xpCat.state.xp === catXpBefore + 10);

const xpBoss = new Game(8585);
xpBoss.startPrologue();
skipStory(xpBoss);
xpBoss.prologue.startBattle('firstwork');
const bossXpBefore = xpBoss.state.xp;
xpBoss.combat.win();
xpBoss.finishCombat();
ok('最初之作给 20 经验', xpBoss.state.xp === bossXpBefore + 20);
ok(
  '击败最初之作后失去执手同往并弹出失去演出',
  xpBoss.screen === 'pro-card-reveal'
    && xpBoss.state.pro.cardReveal?.mode === 'lose'
    && xpBoss.state.pro.cardReveal?.cardId === 'encouragement'
    && !xpBoss.state.cards.some((c) => c.id === 'encouragement'),
);
const lossText = textOf(prologueCardRevealScreen(xpBoss, {}));
ok(
  '失去残响演出席醒目显示「失去残响 · 执手同往」',
  lossText.includes('失去残响 · 执手同往') && lossText.includes('已失去') && lossText.includes('从你身上消散了'),
);
xpBoss.prologue.continueCardReveal();
ok('失去演出结束后进入 a3_after', xpBoss.screen === 'pro-dialogue' && xpBoss.state.pro.scene?.id === 'a3_after');

// 序章 HUD：经验放在心旁边，探索度只留在 map 上
const hudGame = new Game(8787);
hudGame.startPrologue();
skipStory(hudGame);
hudGame.state.level = 2;
hudGame.state.xp = 40;
const hudText = textOf(prologueHud(hudGame)).replace(/\s+/g, ' ').trim();
ok(
  '序章 HUD 显示经验且不重复探索度',
  hudText.includes('经验 · LV.2') && hudText.includes('40 / 100') && !hudText.includes('探索度'),
  hudText,
);

// 旧专长改成机制
const instinct = new Game(8686);
instinct.newGame();
instinct.state.talents = ['instinct'];
instinct.state.attrs.per = 5;
const instinctBase = checkTarget(instinct.state, 'per');
instinct.rng.d = () => 12;
rollCheck(instinct.rng, instinct.state, 'per');
ok('直觉失败后同类检定 +1', checkTarget(instinct.state, 'per') === instinctBase + 1);
rollCheck(instinct.rng, instinct.state, 'per');
ok('直觉最多叠到 +2', checkTarget(instinct.state, 'per') === instinctBase + 2);
instinct.rng.d = () => 1;
rollCheck(instinct.rng, instinct.state, 'per');
ok('直觉成功后清零', checkTarget(instinct.state, 'per') === instinctBase);

const stubborn = new Game(8787);
stubborn.newGame();
stubborn.state.talents = ['stubborn'];
stubborn.state.hp = 3;
stubborn.combat = {};
stubborn.changeHp(-3);
ok('倔强第一次倒下留 1 HP', stubborn.state.hp === 1 && stubborn.combat.stubbornUsed === true);
stubborn.changeHp(-1);
ok('倔强每场只救一次', stubborn.state.hp === 0);

const clearheaded = new Game(8888);
clearheaded.newGame();
clearheaded.state.talents = ['clearheaded'];
clearheaded.state.san = 5;
clearheaded.state.sanMark = 0;
clearheaded.combat = {};
clearheaded.changeSan(-1);
ok('清醒的间隙免第一次心伤', clearheaded.state.san === 5 && clearheaded.combat.clearheadedUsed === true);
clearheaded.changeSan(-1);
ok('清醒的间隙每场只免一次', clearheaded.state.san === 4);

const reworked = TALENT_LIST.filter((talent) => ['instinct', 'stubborn', 'clearheaded'].includes(talent.id));
ok(
  '三个旧专长都不再是裸数值',
  reworked.every((talent) => !talent.mods.checkBonus && !talent.mods.maxHp && !talent.mods.maxSan),
);

const { showLog } = await import('../src/ui/log.js');
ok('序章地图显示事件日志', showLog({ screen: 'pro-map', state: {} }) === true);

const proSave = new Game();
proSave.startPrologue();
skipStory(proSave);
proSave.state.hp = 9;
proSave.state.pro.progress = 33;
ok('序章可以存档', proSave.saveGame(3) === true);
proSave.state.hp = 15;
ok('序章读档恢复状态', proSave.loadGame(3) === true && proSave.mode === 'prologue' && proSave.state.hp === 9 && proSave.state.pro.progress === 33);
proSave.deleteSave(3);

// ── 战斗系统细节：空手、回合结算顺序、战斗记录分回合 ─────────────
{
  const fistsGame = new Game(3131);
  fistsGame.startPrologue();
  skipStory(fistsGame);
  ok(
    '序章初始空手只作为默认状态，不在背包里',
    fistsGame.state.equipment.weapon === 'fists' && !fistsGame.state.inventory.some((e) => e.id === 'fists'),
  );
  fistsGame.prologue.giveItem('baseball_bat');
  ok(
    '自动装备球棒后背包不出现空手',
    fistsGame.state.equipment.weapon === 'baseball_bat' &&
      !fistsGame.state.inventory.some((e) => e.id === 'fists'),
  );
  fistsGame.unequip('weapon');
  ok(
    '卸下武器后回到空手，空手仍不进入背包',
    fistsGame.weapon().id === 'fists' && !fistsGame.state.inventory.some((e) => e.id === 'fists'),
  );
  fistsGame.state.inventory.push({ id: 'fists', uses: 1 });
  fistsGame.prologue.restore();
  ok('旧存档里的空手在恢复时被清理', !fistsGame.state.inventory.some((e) => e.id === 'fists'));
}
{
  const orderGame = new Game(4242);
  orderGame.startPrologue();
  skipStory(orderGame);
  orderGame.state.san = 10;
  // 执手同往：每回合回复 1 心；幻听：每回合失去 1 心。
  orderGame.state.cards.push({ id: 'hallucination' });
  orderGame.prologue.startBattle('cat');
  const oc = orderGame.combat;
  oc.addAction('aim');
  oc.execute();
  const texts = oc.log.map((entry) => entry.text);
  const at = (part) => texts.findIndex((text) => text.includes(part));
  const iPlayer = at('深吸一口气');
  const iEnemy = at('前爪伸得很长');
  const iRegen = at('让你缓过来');
  const iDrain = at('脑子里的声音');
  ok(
    '回合顺序：我方行动 → 敌方行动 → 每回合回复 → 每回合失去心',
    iPlayer >= 0 && iPlayer < iEnemy && iEnemy < iRegen && iRegen < iDrain,
    `${iPlayer},${iEnemy},${iRegen},${iDrain}`,
  );
  ok('首回合的战斗记录带第 1 回合标记', oc.log.every((entry) => entry.round === 1) && oc.round === 2);
  const beforeSecond = oc.log.length;
  oc.addAction('aim');
  oc.execute();
  const secondLogs = oc.log.slice(beforeSecond);
  ok(
    '第二回合的战斗记录带第 2 回合标记',
    secondLogs.length > 0 && secondLogs.every((entry) => entry.round === 2) && oc.round === 3,
  );
  const uiText = textOf(combatScreen(orderGame, { ui: {}, openPanel() {} }));
  ok('战斗记录界面按回合分组显示', uiText.includes('第 1 回合') && uiText.includes('第 2 回合'));
}

const flow = new Game(97531);
flow.startPrologue();
for (let step = 0; step < 200; step += 1) {
  await Promise.resolve();
  if (flow.screen === 'pro-ending') break;
  if (flow.screen === 'pro-dialogue') skipStory(flow);
  else if (flow.screen === 'pro-map') {
    // 跟着流程走：剧情就绪就去触发，否则去推进房间调查；不连通就先回走廊。
    const node = flow.prologue.currentNode();
    const want = node ? node.room : flow.state.pro.room;
    flow.prologue.explore(flow.prologue.canReach(want) ? want : 'hall');
  } else if (flow.screen === 'pro-milestone') flow.prologue.enterMilestone();
  else if (flow.screen === 'pro-event') {
    const event = flow.prologue.event();
    const pick = event.choices.findIndex((c) => flow.prologue.choiceAvailable(c).ok);
    flow.prologue.choose(pick >= 0 ? pick : 0);
  }
  else if (flow.screen === 'pro-outcome') flow.prologue.continueOutcome();
  else if (flow.screen === 'pro-cards') flow.prologue.chooseCard(flow.state.pro.cardChoices[0]);
  else if (flow.screen === 'pro-card-reveal') flow.prologue.continueCardReveal();
  else if (flow.screen === 'pro-shop') flow.prologue.leaveShop();
  else if (flow.screen === 'combat') {
    flow.combat.win();
    flow.finishCombat();
  } else break;
}
ok('序章可以完整通关', flow.screen === 'pro-ending' && flow.state.pro.progress === 100);
ok('序章会自动获得球棒', flow.state.equipment.weapon === 'baseball_bat');
ok('序章会记录支线线索', flow.prologue.taskProgress('club') > 0);
ok('序章流程拿到的线索也只存 id', flow.state.clues.every((clue) => Object.keys(clue).length === 1));

for (const r of results) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
const failed = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
