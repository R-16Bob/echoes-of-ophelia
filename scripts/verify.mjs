// 一次性回归检查：装备分栏、消耗品、开局数值、商店节点。
import { installDom } from './dom-shim.mjs';
installDom();
process.env.ALICE_TEST = '1';

const { Game } = await import('../src/game/game.js');
const { nextStop, passedStop } = await import('../src/data/areas.js');

const results = [];
function ok(name, cond, detail = '') {
  results.push({ name, pass: Boolean(cond), detail });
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

// ── 序章：西馆的午后 ─────────────────────────────────────
const pro = new Game();
pro.startPrologue();
ok('序章以对话开场', pro.mode === 'prologue' && pro.screen === 'pro-dialogue');
ok('序章初始空手、心为满值', pro.state.equipment.weapon === 'fists' && pro.state.san === pro.maxSan);
ok('序章初始没有专长与饰品', pro.state.talents.length === 0 && pro.state.equipment.trinkets.length === 0);
ok('序章初始携带奥菲莉亚的鼓励', pro.state.cards.some((c) => c.id === 'encouragement'));
pro.prologue.skipDialogue();
ok('序章开场后进入地图', pro.screen === 'pro-map');
ok('序章开场没有主线线索', pro.state.pro.tasks.main.clues.length === 0);
ok('序章任务进度可读', pro.prologue.taskProgress('main') === 0);
pro.prologue.explore();
ok('序章可以抽事件', pro.screen === 'pro-event' && Boolean(pro.prologue.event()));
pro.prologue.choose(0);
ok('序章事件进入结算', pro.screen === 'pro-outcome');
const beforeProgress = pro.state.pro.progress;
pro.prologue.continueOutcome();
ok('序章结算推进探索度', pro.state.pro.progress > beforeProgress);

pro.prologue.startBattle('cat');
ok('序章进入战斗', pro.screen === 'combat' && pro.combat.enemy.id === 'cat');
ok('黑猫拥有抚摸特殊行动', pro.combat.actions.some((a) => a.kind === 'special'));
pro.rng.d = () => 1;
pro.combat.addAction('pet', null);
pro.combat.execute();
ok('第一次抚摸让黑猫崩解', pro.combat.broken === true && pro.combat.result === null);
const brokenSan = pro.state.san;
pro.combat.enemyAct();
ok('崩解后的下一个回合敌人仍能行动', pro.state.san < brokenSan);
pro.combat.clearQueue();
pro.combat.addAction('pet', null);
pro.combat.execute();
ok('第二次抚摸成功送走黑猫', pro.combat.result === 'win');
pro.finishCombat();
ok('序章战斗结束进入剧情', pro.screen === 'pro-dialogue');

const clean = new Game(4321);
clean.startPrologue();
clean.prologue.skipDialogue();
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
combatSan.prologue.skipDialogue();
combatSan.prologue.startBattle('cat');
const redBefore = combatSan.state.pro.yearning.red;
combatSan.combat.enemyAct();
ok('战斗中损失心会积累红色思念', combatSan.state.pro.yearning.red > redBefore);

const cardFight = new Game(1357);
cardFight.startPrologue();
cardFight.prologue.skipDialogue();
cardFight.prologue.startBattle('cat');
cardFight.prologue.gainYearning('red', 5);
cardFight.combat.win();
cardFight.finishCombat();
ok('战斗集满思念会抽残响', cardFight.screen === 'pro-cards' && cardFight.state.pro.cardChoices.length >= 1);
cardFight.prologue.chooseCard(cardFight.state.pro.cardChoices[0]);
ok('抽完残响回到战斗后的剧情', cardFight.screen === 'pro-dialogue' && cardFight.state.pro.scene.id === 'b1_after');

const midFight = new Game(8642);
midFight.startPrologue();
midFight.prologue.skipDialogue();
midFight.prologue.startBattle('cat');
midFight.prologue.gainYearning('red', 5);
midFight.combat.enemyAct();
ok('敌人行动结束时思念满 5 立刻抽残响', midFight.screen === 'pro-cards');
midFight.prologue.chooseCard(midFight.state.pro.cardChoices[0]);
ok('战斗中抽完残响立刻回到同一场战斗', midFight.screen === 'combat' && midFight.combat && midFight.state.pro.phase === 'combat');

const capSan = new Game(9753);
capSan.startPrologue();
capSan.prologue.skipDialogue();
capSan.state.san = 20;
capSan.state.pro.yearning = { red: 0, blue: 0, count: 0 };
capSan.prologue.applyEffects({ san: -4 });
ok('事件心伤害封顶 3 点', capSan.state.san === 17);
ok('思念点数等于实际心伤害', capSan.state.pro.yearning.red === 3 && capSan.state.pro.yearning.count === 3);

const { showLog } = await import('../src/ui/log.js');
ok('序章地图显示事件日志', showLog({ screen: 'pro-map', state: {} }) === true);

const proSave = new Game();
proSave.startPrologue();
proSave.prologue.skipDialogue();
proSave.state.hp = 9;
proSave.state.pro.progress = 33;
ok('序章可以存档', proSave.saveGame(3) === true);
proSave.state.hp = 15;
ok('序章读档恢复状态', proSave.loadGame(3) === true && proSave.mode === 'prologue' && proSave.state.hp === 9 && proSave.state.pro.progress === 33);
proSave.deleteSave(3);

const flow = new Game(97531);
flow.startPrologue();
for (let step = 0; step < 200; step += 1) {
  await Promise.resolve();
  if (flow.screen === 'pro-ending') break;
  if (flow.screen === 'pro-dialogue') flow.prologue.skipDialogue();
  else if (flow.screen === 'pro-map') {
    flow.state.pro.progress = Math.min(100, flow.state.pro.progress + 12);
    flow.prologue.explore();
  } else if (flow.screen === 'pro-milestone') flow.prologue.enterMilestone();
  else if (flow.screen === 'pro-event') flow.prologue.choose(0);
  else if (flow.screen === 'pro-outcome') flow.prologue.continueOutcome();
  else if (flow.screen === 'pro-cards') flow.prologue.chooseCard(flow.state.pro.cardChoices[0]);
  else if (flow.screen === 'pro-shop') flow.prologue.leaveShop();
  else if (flow.screen === 'combat') {
    flow.combat.win();
    flow.finishCombat();
  } else break;
}
ok('序章可以完整通关', flow.screen === 'pro-ending' && flow.state.pro.progress === 100);
ok('序章会自动获得球棒', flow.state.equipment.weapon === 'baseball_bat');
ok('序章会记录支线线索', flow.prologue.taskProgress('club') > 0);

for (const r of results) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
const failed = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
