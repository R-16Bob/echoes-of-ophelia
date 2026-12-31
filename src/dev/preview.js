// 开发预览：通过 ?dev=xxx 直接跳到某个界面，方便截图与调 UI。
// 正式游玩不带这个参数，不会触发。

export const PREVIEW_VIEWS = [
  'title',
  'prologue',
  'map',
  'explore',
  'event',
  'outcome',
  'combat',
  'safe',
  'gameover',
  'ending',
  'character',
  'inventory',
  'skills',
  'codex',
  'document',
  'tasks',
  'clues',
  'levelup',
  'card',
  'settings',
  'saves',
  'log',
  'build',
  'testcombat',
  'testresult',
  'prologue-dialogue',
  'prologue-map',
  'prologue-milestone',
  'prologue-event',
  'prologue-outcome',
  'prologue-battle',
  'prologue-cards',
  'prologue-shop',
  'prologue-tasks',
  'prologue-ending',
];

export function applyPreview(app) {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  const view = params.get('dev');
  if (!view || !PREVIEW_VIEWS.includes(view)) return false;

  const game = app.game;
  if (params.get('text') === 'lg') game.settings.textScale = 'lg';
  if (params.get('tips') === '1' && typeof document !== 'undefined') {
    document.body.classList.add('show-tips');
  }
  if (view === 'title') return true;
  if (view === 'build') {
    app.openBuild();
    return true;
  }
  if (view === 'document') {
    app.openDocument(params.get('id') || 'doc_letter_01');
    return true;
  }
  if (view.startsWith('prologue-')) {
    previewPrologue(app, view, params);
    return true;
  }

  game.newGame();

  if (view === 'prologue') {
    game.page = Number(params.get('page') || 0);
    return true;
  }

  game.startGame();
  if (params.get('rolls') === '0') {
    game.settings.showRolls = false;
  }

  switch (view) {
    case 'map':
      if (params.has('san')) game.changeSan(-Math.max(1, Number(params.get('san')) || 3));
      break;
    case 'explore':
      game.enterArea('gate');
      game.areaRuntime.progress = 50;
      game.areaRuntime.safeVisited = [50];
      break;
    case 'event':
      game.enterArea('gate');
      game.openEvent(params.get('id') || 'gate_scratch');
      break;
    case 'outcome':
      game.enterArea('gate');
      game.openEvent(params.get('id') || 'gate_scratch');
      game.chooseChoice(0);
      break;
    case 'combat': {
      game.startCombat(params.get('enemy') || 'crawler', {});
      const combat = game.combat;
      if (combat && !params.has('empty')) {
        combat.addAction(combat.actions[0].id);
        combat.addAction(combat.actions[1] ? combat.actions[1].id : combat.actions[0].id);
        combat.addAction(combat.actions[0].id);
      }
      break;
    }
    case 'testcombat': {
      game.addItem('pipe');
      game.startTestFight(params.get('enemy') || 'crawler');
      app.ui.switchPicker = true;
      break;
    }
    case 'testresult': {
      game.startTestFight(params.get('enemy') || 'matron');
      const duel = game.combat;
      if (duel) {
        duel.round = 4;
        duel.damageDealt = 39;
        duel.damageTaken = 14;
        duel.finished = true;
        duel.result = 'win';
      }
      game.finishCombat();
      break;
    }
    case 'safe':
      game.enterArea('gate');
      game.areaRuntime.progress = 50;
      if (params.has('therapy')) game.state.cards.push({ id: 'hallucination', kind: 'madness' });
      game.enterSafeRoom();
      if (params.has('therapy')) app.ui.therapy = true;
      break;
    case 'gameover':
      game.changeHp(-99);
      break;
    case 'ending':
      game.finishDemo();
      break;
    case 'character':
    case 'inventory':
    case 'skills':
    case 'codex':
    case 'tasks':
    case 'clues':
      if (view === 'character') {
        game.state.cards.push({ id: 'hallucination', kind: 'madness' });
      }
      if (view === 'clues') {
        game.state.clues.push(
          { id: 'c_marks', title: '铁门上的刻痕', text: '七道身高刻痕，最后一道是今年春天。旁边刻着 O＋A。' },
          { id: 'c_locker_note', title: '储物柜里的便条', text: '「去音乐教室。别相信穿校服的人。」字迹是奥菲莉亚的，写得很急。' },
          { id: 'c_photo_back', title: '照片背面', text: '照片背面是奥菲莉亚的字：「等我们长大，就一起离开这里。」' },
        );
      }
      if (view === 'inventory') {
        ['bandage', 'sedative', 'pin', 'charm', 'key_old', 'scissors'].forEach((id) => game.addItem(id));
      }
      if (view === 'codex') {
        game.unlockCodex('enemies', 'crawler');
        game.unlockCodex('enemies', 'chorus');
        game.unlockCodex('weapons', 'scissors');
        game.unlockCodex('weapons', 'baton');
        game.unlockCodex('items', 'bandage');
        game.unlockCodex('talents', 'focused');
        game.unlockCodex('madness', 'hallucination');
        game.unlockCodex('virtue', 'warmth');
      }
      if (view === 'codex') {
        app.ui.codexTab = params.get('tab') || 'enemies';
        app.ui.panel = 'codex';
        app.render();
      } else {
        app.openPanel(view);
      }
      break;
    case 'settings':
      game.settings.showRolls = params.get('rolls') !== '0';
      if (params.get('confirm') === '1') app.ui.titleConfirm = true;
      app.openPanel('settings');
      break;
    case 'saves':
      game.state.level = 3;
      game.state.xp = 42;
      game.state.currentArea = 'hall';
      game.state.areas.hall.progress = 62;
      game.saveGame(1);
      game.state.level = 2;
      game.state.currentArea = 'gate';
      game.state.areas.gate.progress = 50;
      game.autoSaveTrigger = 'safe';
      game.saveGame('auto', { auto: true });
      game.state.areas.gate.progress = 28;
      game.saveGame(2);
      app.ui.panel = 'saves';
      app.ui.saveMode = params.get('mode') === 'load' ? 'load' : 'save';
      app.render();
      break;
    case 'levelup':
      game.addXp(100);
      break;
    case 'card':
      game.changeSan(-8);
      break;
    case 'log': {
      const samples = [
        ['explore', '探索 校门·前庭 → 50%'],
        ['event', '事件「铁门上的划痕」'],
        ['choice', '选择「蹲下来，仔细辨认那些刻痕」'],
        ['check', '检定 感知 成功（1d12=3 / ≤7）'],
        ['xp', 'XP +3（3 / 100）'],
        ['damage', 'SAN -2（18 / 25）'],
        ['combat', '遭遇「匍匐的影子」（弱点 斩击）'],
        ['combat', '挥打 → 匍匐的影子 4 伤害，弱点加成 +1'],
        ['damage', '匍匐的影子 → HP -3'],
        ['item', '获得「干净绷带」'],
        ['coin', '硬币 +6（26）'],
        ['clue', '线索「铁门上的刻痕」'],
        ['safe', '进入安全屋（50% · 第 1 次补给）'],
        ['shop', '购买「补充保温杯」'],
        ['level', '等级提升至 LV 2'],
        ['card', '疯狂卡「幻听」'],
      ];
      samples.forEach(([kind, text]) => game.logEvent(kind, text));
      app.logOpen = true;
      break;
    }
    default:
      return false;
  }
  if (params.get('log') === '1') app.logOpen = true;
  game.emit();
  return true;
}

function previewPrologue(app, view, params) {
  const game = app.game;
  game.startPrologue();
  const pro = game.prologue;
  if (view === 'prologue-dialogue') {
    const sceneId = params.get('scene');
    if (sceneId) pro.playScene(sceneId);
    const line = Number(params.get('line') || 0);
    if (line > 0) {
      pro.p.scene.index = Math.min(line, pro.sceneLength(pro.p.scene.id) - 1);
      game.emit();
    }
    // ?choice=1：直接停在当前场景的结尾选项界面
    if (params.get('choice') === '1' && pro.p.scene) {
      pro.skipDialogue();
      game.emit();
    }
    return;
  }

  // 离开开场演出（遇到选项选第一项），后面各预览直接摆到目标界面。
  let guard = 0;
  while (pro.p.scene && guard < 20) {
    guard += 1;
    if (pro.p.scene.choosing) pro.chooseOption(0);
    else pro.skipDialogue();
  }
  const p = game.state.pro;

  switch (view) {
    case 'prologue-milestone':
      p.flags.cat = false;
      p.progress = 10;
      pro.openMilestone('b1_cat');
      break;
    case 'prologue-map':
      p.progress = Number(params.get('progress') || 18);
      p.flags.cat = true;
      p.flags.club = true;
      p.flags.a2 = true;
      if (params.get('alone') === '1') p.duo = false;
      if (params.has('red') || params.has('blue')) {
        p.yearning.red = Number(params.get('red') || 0);
        p.yearning.blue = Number(params.get('blue') || 0);
        p.yearning.count = p.yearning.red + p.yearning.blue;
      }
      pro.toMap();
      if (params.has('log')) {
        game.logEvent('event', '事件「裁缝台」');
        game.logEvent('choice', '选择「顺着线头找」');
        game.logEvent('combat', '遭遇「手工社的人偶」');
      }
      break;
    case 'prologue-event':
      pro.explore();
      break;
    case 'prologue-outcome': {
      pro.explore();
      const choices = pro.event() ? pro.event().choices : [];
      const checked = choices.findIndex((c) => c.check);
      pro.choose(checked >= 0 ? checked : 0);
      break;
    }
    case 'prologue-battle':
      p.progress = 50;
      pro.startBattle(params.get('enemy') || 'doll');
      break;
    case 'prologue-cards':
      pro.offerCards(params.get('erosion') === '1');
      break;
    case 'prologue-shop':
      p.phase = 'shop';
      p.bgm = 'prologueShop';
      game.setScreen('pro-shop');
      break;
    case 'prologue-tasks':
      pro.addClue({ id: 'm_gate', task: 'main', title: '铁门上的刻痕', text: '七道刻痕，最后一道是今年春天。旁边刻着 O＋A。' });
      pro.addClue({ id: 'c_club_note', task: 'club', title: '手工社的值日表', text: '五个名字被划掉了四个，只剩社长。' });
      app.openPanel('tasks');
      break;
    case 'prologue-ending':
      pro.finish();
      break;
    default:
      return;
  }
  if (params.get('log') === '1') app.logOpen = true;
  game.emit();
}
