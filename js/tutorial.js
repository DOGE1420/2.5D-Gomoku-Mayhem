/* 튜토리얼 — 9단계 지시형 (캠페인 1단계 견습생과 처음 붙기 전에)
 * ① 조작 ② 5목 ③ 막기 ④ 카드 사용 ⑤ 카드 고르기 ⑥ 날씨·시작 상황 ⑦ 전설 카드 ⑧ 자기장 ⑨ 데스매치
 * 단계마다: 짧은 대사(캠페인 대화창) → 위쪽 안내 상자에 할 일 하나씩 → 해야 할 칸은 빛나고, 다른 곳을 누르면 막고 힌트
 */
'use strict';

var tut = null;   // { step, task, info, hud, adv, wBusy, hintUntil, token }
function TT(p) { return lang === 'en' ? p[1] : p[0]; }
var TUT_HINT_CELL = ['빛나는 칸을 눌러 주세요.', 'Click a glowing cell.'];
var TUT_HINT_WAIT = ['위 안내부터 따라 주세요.', 'Follow the instruction above first.'];

/* ---------------- 판 도우미 ---------------- */
function tutPut(list, v) { list.forEach(function (q) { G.board[q[0]][q[1]] = v; }); }
function tutEmpty(r, c) { return Rules.inb(r, c) && G.board[r][c] === Rules.EMPTY; }
// row 줄에서 color 의 가장 긴 가로 줄: { len, ends: 비어 있는 양 끝 칸 }
function tutRun(row, color) {
  var best = { len: 0, a: 0, b: -1 };
  for (var c = 0; c < Rules.SIZE; c++) {
    if (G.board[row][c] !== color) continue;
    var e = c; while (e + 1 < Rules.SIZE && G.board[row][e + 1] === color) e++;
    if (e - c + 1 > best.len) best = { len: e - c + 1, a: c, b: e };
    c = e;
  }
  var ends = [];
  if (best.len) { if (tutEmpty(row, best.a - 1)) ends.push([row, best.a - 1]); if (tutEmpty(row, best.b + 1)) ends.push([row, best.b + 1]); }
  return { len: best.len, ends: ends };
}
function tutFirstEmpty(list) { for (var i = 0; i < list.length; i++) if (tutEmpty(list[i][0], list[i][1]) && Rules.canPlace(G, list[i][0], list[i][1])) return list[i]; return null; }
function tutStones(color) { var out = []; for (var r = 0; r < Rules.SIZE; r++) for (var c = 0; c < Rules.SIZE; c++) if (G.board[r][c] === color) out.push([r, c]); return out; }
function tutTop(on) { return function () { setTopView(on, true); }; }

/* ---------------- 9단계 ---------------- */
var TUT_STEPS = [
  { title: ['조작', 'Controls'],
    setup: function () { reset({ cards: false, zone: false, map: 'classic' }); },
    intro: [['촛불 아래 판이 놓여 있어요.', 'The board waits under the candlelight.'], ['먼저 판을 다루는 법부터 익혀요.', 'First, learn how to handle it.']],
    tasks: [
      { text: ['판을 눌러 위에서 내려다보세요.', 'Click the board to look down on it.'], check: function () { return topGoal > 0.5 && topT > 0.85; } },
      { text: ['빛나는 칸에 흑돌을 두세요.', 'Place a black stone on the glowing cell.'], cells: function () { return [[7, 7]]; }, check: function () { return G.board[7][7] === Rules.BLACK; } },
      { text: ['판 바깥을 누르면 원래 자리로 돌아와요.', 'Click outside the board to sit back.'], white: function () { return tutFirstEmpty([[6, 8], [8, 6]]); }, check: function () { return topGoal < 0.5 && G.current === Rules.BLACK; } }
    ] },
  { title: ['5목', 'Five in a row'],
    setup: function () { reset({ cards: false, zone: false, map: 'classic' }); tutPut([[7, 5], [7, 6], [7, 7]], Rules.BLACK); tutPut([[6, 6], [8, 7], [6, 8]], Rules.WHITE); },
    intro: [['같은 색 돌 5개를 한 줄로 이으면 이겨요.', 'Five stones of one color in a row wins.'], ['가로, 세로, 대각선 모두 돼요.', 'Across, down or diagonal. Any line.']],
    tasks: [
      { start: tutTop(true), text: ['빛나는 칸에 둬서 흑돌 5개를 이으세요.', 'Use the glowing cells to make five black in a row.'],
        cells: function () { return tutRun(7, Rules.BLACK).ends; }, white: function () { return tutFirstEmpty([[4, 4], [10, 10], [4, 10], [10, 4]]); },
        check: function () { return G.gameOver && G.winner === Rules.BLACK; } }
    ] },
  { title: ['막기', 'Blocking'],
    setup: function () { reset({ cards: false, zone: false, map: 'classic' }); tutPut([[6, 5], [6, 6], [6, 7]], Rules.WHITE); tutPut([[7, 6], [8, 5]], Rules.BLACK); },
    intro: [['상대의 줄은 미리 끊어야 해요.', 'Cut your rival\'s line before it grows.'], ['양 끝이 열린 3은 곧 4가 되죠.', 'An open three soon becomes a four.']],
    tasks: [
      { start: tutTop(true), text: ['백의 3, 빛나는 끝 하나를 막으세요.', 'Block one glowing end of White\'s three.'],
        cells: function () { return G.current === Rules.BLACK ? tutRun(6, Rules.WHITE).ends : []; },
        white: function () { return tutRun(6, Rules.WHITE).ends[0] || null; },
        check: function () { return tutRun(6, Rules.WHITE).len >= 4 && G.current === Rules.BLACK; } },
      { text: ['백이 4가 됐어요. 남은 끝을 막으세요.', 'White made four. Block the other end.'],
        cells: function () { return tutRun(6, Rules.WHITE).ends; }, check: function () { return !tutRun(6, Rules.WHITE).ends.length; } }
    ] },
  { title: ['카드 사용', 'Using cards'],
    setup: function () { reset({ zone: false, map: 'classic', hand: { 1: ['wall'] } }); tutPut([[6, 5], [6, 6], [6, 7], [6, 8]], Rules.WHITE); tutPut([[7, 6], [7, 7], [5, 7], [8, 9]], Rules.BLACK); },
    intro: [['이번엔 백의 4가 양쪽 다 열렸어요.', 'Now White\'s four is open at both ends.'], ['돌 하나로는 못 막죠. 카드를 써요.', 'One stone can\'t stop it. Use a card.']],
    tasks: [
      { start: tutTop(false), text: ['아래 패의 장벽 카드를 한 번 누르세요.', 'Click the Wall card in your hand once.'], check: function () { return inspectIdx === 0 || !!G.pending; } },
      { text: ['한 번 더 누르면 카드가 발동해요.', 'Click it again to play it.'], check: function () { return !!G.pending && G.pending.type === 'wall' && topT > 0.85; } },
      { text: ['빛나는 끝 칸 하나에 장벽을 세우세요.', 'Raise the wall on one glowing end.'],
        cells: function () { return G.pending ? tutRun(6, Rules.WHITE).ends : []; },
        check: function () { return G.board[6][4] === Rules.WALL || G.board[6][9] === Rules.WALL; } },
      { text: ['남은 끝은 돌로 막으세요.', 'Block the other end with a stone.'],
        cells: function () { return tutRun(6, Rules.WHITE).ends; }, check: function () { return !tutRun(6, Rules.WHITE).ends.length; } }
    ],
    outro: [['카드는 한 턴에 한 장만 쓸 수 있어요.', 'You can play one card per turn.']] },
  { title: ['카드 고르기', 'Picking cards'],
    setup: function () { reset({ zone: false, map: 'classic' }); tutPut([[7, 7], [8, 8]], Rules.BLACK); tutPut([[7, 8], [6, 6]], Rules.WHITE); G.placedCount = { 1: 2, 2: 2 }; },
    intro: [['돌을 3개 둘 때마다 카드를 받아요.', 'Every third stone, you draw a card.'], ['세 장 중 한 장을 골라 패에 넣어요.', 'Pick one of three for your hand.']],
    tasks: [
      { start: tutTop(true), text: ['흑돌을 하나 두세요. 세 번째 돌이에요.', 'Place a black stone. It\'s your third.'], any: true, check: function () { return !!G.draft; } },
      { text: ['세 장 중 한 장을 골라 패에 넣으세요.', 'Pick one of the three for your hand.'], check: function () { return !G.draft && G.hand[1].length > 0; } }
    ],
    outro: [['고른 카드는 아래 패에 쌓여요.', 'Picked cards go to your hand below.']] },
  { title: ['날씨 · 시작 상황', 'Weather & start'], info: true, hud: true,
    setup: function () {
      reset({ zone: false, map: 'summer', ability: 'clover' }); G.round = 4;   // 여름: 5라운드마다 녹음 → 한 라운드 뒤에 녹는 걸 보여 줌
      tutPut([[7, 6], [7, 7], [8, 8]], Rules.BLACK); tutPut([[6, 6], [6, 8], [8, 6]], Rules.WHITE);
    },
    intro: [['판마다 날씨가 정해져요. 이번엔 여름이죠.', 'Each game has its weather. Tonight, summer.'], ['여름엔 5라운드마다 돌이 녹아요.', 'In summer, stones melt every 5 rounds.']],
    tasks: [
      { start: tutTop(true), text: ['돌을 하나 두고 라운드를 넘기세요.', 'Place a stone and let the round pass.'], any: true,
        white: function () { return tutFirstEmpty([[5, 5], [9, 9], [5, 9], [9, 5]]); }, check: function () { return G.round >= 5 && G.current === Rules.BLACK; } },
      { say: [['흑과 백이 하나씩 녹아 사라졌죠?', 'One black and one white melted away.'], ['판마다 시작 능력도 하나 정해져요.', 'Each game also sets a start ability.'], ['이번 능력은 행운. 카드를 네 장 중에 골라요.', 'Tonight it\'s Luck: pick from four cards.']],
        start: function () { G.placedCount[Rules.BLACK] = 2; setTopView(true, true); },
        text: ['흑돌을 하나 두세요. 세 번째 돌이에요.', 'Place a black stone. It\'s your third.'], any: true, check: function () { return !!G.draft; } },
      { text: ['네 장 중 한 장을 고르세요.', 'Pick one of the four.'], check: function () { return !G.draft && G.hand[1].length > 0; } }
    ],
    outro: [['보통은 세 장, 행운이면 네 장이에요.', 'Usually three cards. With Luck, four.'], ['날씨와 능력은 왼쪽 위 카드에서 봐요.', 'Weather and ability sit at the top left.']] },
  { title: ['전설 카드', 'Legend cards'],
    setup: function () {
      reset({ cards: false, zone: false, map: 'classic' });
      tutPut([[5, 4], [5, 5], [5, 6], [5, 7]], Rules.WHITE); tutPut([[5, 8], [8, 5], [9, 7], [8, 9], [10, 6]], Rules.BLACK);
    },
    intro: [['판을 시작할 때 전설 카드를 하나 받아요.', 'At the start you get one legend card.'], ['조건이 맞으면 판마다 한 번 쓸 수 있어요.', 'Meet its condition to use it once a game.']],
    tasks: [
      { start: function () { setTopView(false, true); G.startQueue = [Rules.BLACK]; G.draft = { player: Rules.BLACK, picks: ['obelisk'], kind: 'legend' }; openDraftUI(['obelisk'], 'legend', 0, Rules.BLACK); },
        text: ['가운데 전설 카드를 눌러 받으세요.', 'Click the legend card to take it.'], check: function () { return G.lg.card[1] === 'obelisk' && !G.draft && !G.startQueue; } },
      { start: tutTop(false), text: ['오른쪽 아래 전설 카드를 누르세요.', 'Click your legend card at bottom right.'], check: function () { return inspectLegend || !!G.pending; } },
      { text: ['조건이 맞았어요. 한 번 더 눌러 쓰세요.', 'Condition met. Click again to use it.'], check: function () { return !!G.pending && G.pending.type === 'sacrifice' && topT > 0.85; } },
      { text: ['바칠 흑돌 3개를 고르세요.', 'Pick three black stones to sacrifice.'], cells: function () { return G.pending ? tutStones(Rules.BLACK).filter(function (q) { return !(G.pending.picks || []).some(function (k) { return k.r === q[0] && k.c === q[1]; }); }) : []; },
        check: function () { return !!G.pending && G.pending.stage === 'line'; } },
      { text: ['백의 줄 양 끝, 빛나는 두 칸을 누르세요.', 'Click the two glowing ends of White\'s line.'],
        cells: function () { var a = G.pending && G.pending.anchor; return G.pending ? [[5, 4], [5, 7]].filter(function (q) { return !a || a.r !== q[0] || a.c !== q[1]; }) : []; }, check: function () { return !G.pending && tutRun(5, Rules.WHITE).len === 0; } }
    ],
    outro: [['백의 줄이 통째로 무너졌어요.', 'White\'s whole line crumbled.']] },
  { title: ['자기장', 'The zone'], hud: true,
    setup: function () {
      reset({ cards: false, map: 'classic', zoneStart: 1 }); G.zoneWarn = true;
      tutPut([[10, 0], [7, 7], [14, 10]], Rules.BLACK); tutPut([[4, 0], [7, 8], [10, 14]], Rules.WHITE);
    },
    intro: [['판이 길어지면 자기장이 조여 와요.', 'As the game drags on, the zone closes in.'], ['흰 선 바깥은 곧 닫혀요.', 'Everything outside the white line closes soon.']],
    tasks: [
      { start: tutTop(true), text: ['돌을 하나 두고 라운드를 넘기세요.', 'Place a stone and let the round pass.'], any: true,
        white: function () { return tutFirstEmpty([[6, 7], [8, 8], [6, 9], [8, 6], [6, 6]]); }, check: function () { return G.zone >= 1; } }
    ],
    outro: [['닫힌 칸의 돌은 사라지고 막혀요.', 'Stones in the closed cells are gone.'], ['몇 라운드마다 한 줄씩 더 좁아져요.', 'Every few rounds, one more ring closes.']] },
  { title: ['데스매치', 'Deathmatch'],
    setup: function () {
      reset({ cards: false, zone: false, map: 'classic' });
      G.zone = 3;                                                // 자기장이 다 닫힌 끝판: 안쪽 9×9
      for (var r = 0; r < Rules.SIZE; r++) for (var c = 0; c < Rules.SIZE; c++) {
        if (Rules.ringOf(r, c) < 3) { G.board[r][c] = Rules.WALL; continue; }
        var k = (r + 2 * c) % 5;                                 // 어느 5칸 줄에도 흑·백이 하나씩 끼어 있음 → 아무도 5목 불가
        if (k === 0) G.board[r][c] = Rules.BLACK; else if (k === 2) G.board[r][c] = Rules.WHITE;
      }
    },
    intro: [['누구도 5목을 만들 수 없는 판이에요.', 'Neither side can make five here.'], ['이럴 땐 데스매치가 시작돼요.', 'That\'s when the deathmatch begins.']],
    tasks: [
      { start: tutTop(true), text: ['돌을 하나 두세요.', 'Place a stone.'], any: true, check: function () { return G.dm >= 1; } }
    ],
    outro: [['턴마다 무작위 돌이 사라져요.', 'Each turn, random stones vanish.'], ['1개부터 늘어나 최대 5개까지예요.', 'One at first, then more, up to five.']] }
];
var TUT_END = ['튜토리얼 끝!', 'Tutorial complete!'];

/* ---------------- 안내 상자 ---------------- */
function tutCur() { return tut && tut.step < TUT_STEPS.length && tut.task >= 0 ? TUT_STEPS[tut.step].tasks[tut.task] : null; }
function tutRender() {
  if (!tut) return;
  var box = $('tutBox'), b = $('tutBtn');
  if (tut.step >= TUT_STEPS.length) {                                   // 끝 화면
    box.classList.add('show', 'full'); box.classList.remove('hint'); box.style.top = '';
    $('tutText').textContent = TT(TUT_END); b.style.display = 'inline-block'; b.textContent = t('tut.play'); return;
  }
  var task = tutCur();
  box.classList.remove('full'); b.style.display = 'none';
  if (!task || dlgOpen()) { box.classList.remove('show'); return; }
  var hint = tut.hint && performance.now() < tut.hintUntil;
  box.classList.toggle('hint', !!hint);
  var hs = document.getElementById('hudSub');                           // 날씨·자기장 예고 줄이 보이면 그 아래로
  box.style.top = tut.hud && hs && hs.firstChild ? Math.round(hs.getBoundingClientRect().bottom + 6) + 'px' : '';
  $('tutText').innerHTML = '<span class="tstep">' + (tut.step + 1) + '/' + TUT_STEPS.length + ' · ' + TT(TUT_STEPS[tut.step].title) + '</span>' + H(TT(hint ? tut.hint : task.text));
  box.classList.add('show');
}
function tutHint(p) { if (!tut) return; tut.hint = p; tut.hintUntil = performance.now() + 1800; sfx('card'); tutRender(); }
function tutShow() { tutRender(); }                                     // 언어를 바꿨을 때 (menu.js)
function endTutorial() { tut = null; $('tutBox').classList.remove('show', 'full', 'hint'); $('tutBox').style.top = ''; $('tutBtn').style.display = 'none'; tutRings(null); }

/* ---------------- 단계 진행 ---------------- */
function tutStage(step) {
  var token = {};
  tut = { step: step, task: -1, token: token, adv: false, wBusy: false, hint: null, hintUntil: 0 };
  if (step >= TUT_STEPS.length) { tutMarkDone(); tutRings(null); tutRender(); return; }
  var S = TUT_STEPS[step];
  tut.info = !!S.info; tut.hud = !!S.hud;
  S.setup();
  handDirty = true; syncAll(); rebuildInfo();
  tutRender();
  dialog(S.intro.map(function (l) { return { text: TT(l) }; }), function () { if (tut && tut.token === token) tutTask(0); });
}
function tutTask(i) {
  tut.task = i; tut.adv = false; tut.hint = null;
  var task = tutCur(), token = tut.token;
  var go = function () { if (!tut || tut.token !== token) return; if (task.start) task.start(); tutRender(); };
  if (task.say) { dialog(task.say.map(function (l) { return { text: TT(l) }; }), go); tutRender(); }   // 할 일 전에 짧은 대사
  else go();
}
function tutAdvance() {
  var token = tut.token, S = TUT_STEPS[tut.step];
  if (tut.task + 1 < S.tasks.length) { tutTask(tut.task + 1); return; }
  tut.task = -1; tutRender();
  var next = function () { if (tut && tut.token === token) tutStage(tut.step + 1); };
  if (S.outro) dialog(S.outro.map(function (l) { return { text: TT(l) }; }), next); else next();
}
// 매 프레임 (main.js): 할 일을 마쳤는지 확인 · 백의 정해진 수 · 빛나는 칸
function stepTut(dt) {
  if (!tut || curScreen !== 'game') { tutRings(null); return; }
  var task = tutCur();
  tutRings(task && task.cells && !dlgOpen() && busy === 0 && !G.draft ? task.cells() : null, dt);
  if (tut.hint && performance.now() >= tut.hintUntil) { tut.hint = null; tutRender(); }
  if (!task || tut.adv || dlgOpen() || busy > 0) return;
  if (task.check()) {
    tut.adv = true; var token = tut.token;
    setTimeout(function () { if (tut && tut.token === token) tutAdvance(); }, 700);
    return;
  }
  if (task.white && G.current === Rules.WHITE && !G.gameOver && !G.draft && !G.pending && !tut.wBusy) {
    tut.wBusy = true; var tk = tut.token;
    setTimeout(function () {
      if (!tut || tut.token !== tk) return;
      var q = task.white();
      if (!q || busy > 0 || G.current !== Rules.WHITE) { tut.wBusy = false; return; }
      var res = Rules.place(G, q[0], q[1]), evs = Rules.drain(G);
      if (res.ok) runEvents(evs, function () { if (tut && tut.token === tk) tut.wBusy = false; }); else tut.wBusy = false;
    }, 550);
  }
}
// 판의 칸을 눌렀을 때 (flow.js onCell): 지금 할 일에 맞는 칸이 아니면 막고 힌트
function tutAllowCell(r, c) {
  if (!tut) return true;
  var task = tutCur();
  if (!task || tut.adv || dlgOpen() || G.current !== Rules.BLACK) return false;
  if (task.any && !G.pending) return true;
  var cells = task.cells ? task.cells() : null;
  if (cells && cells.some(function (q) { return q[0] === r && q[1] === c; })) return true;
  if (cells && G.pending && G.pending.type === 'sacrifice' && G.pending.stage === 'line' && r === 5) return true;
  if (G.pending && G.pending.picks && G.pending.stage !== 'line' && G.pending.picks.some(function (k) { return k.r === r && k.c === c; })) return true;   // 고른 돌을 다시 눌러 취소   // 거신병 줄: 백의 줄 위면 됨
  tutHint(cells && cells.length ? TUT_HINT_CELL : TUT_HINT_WAIT);
  return false;
}
function tutOnWin() { return !!tut; }                                  // 튜토리얼에서는 승리 배너 없이 다음 단계로

/* ---------------- 빛나는 칸 ---------------- */
var tutRingMeshes = [], tutRingT = 0, tutRingGeo = new THREE.RingGeometry(0.34, 0.5, 32), tutDotGeo = new THREE.CircleGeometry(0.34, 32);
function tutRings(cells, dt) {
  cells = cells || [];
  while (tutRingMeshes.length < cells.length) {
    var g = new THREE.Group();
    var ring = new THREE.Mesh(tutRingGeo, new THREE.MeshBasicMaterial({ color: 0xffc45a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    var dot = new THREE.Mesh(tutDotGeo, new THREE.MeshBasicMaterial({ color: 0xffa83a, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = dot.rotation.x = -Math.PI / 2; g.add(ring); g.add(dot); scene.add(g); tutRingMeshes.push(g);
  }
  tutRingT += dt || 0;
  var pulse = 0.55 + 0.4 * Math.sin(tutRingT * 5), s = 1 + 0.08 * Math.sin(tutRingT * 5);
  tutRingMeshes.forEach(function (g, i) {
    var q = cells[i]; g.visible = !!q; if (!q) return;
    var p = cellAt(q[0], q[1]); g.position.set(p.x, 0.07, p.z); g.scale.set(s, 1, s);
    g.children[0].material.opacity = pulse;
  });
}

/* ---------------- 시작 · 끝 ---------------- */
function tutDone() { try { return localStorage.getItem('omok_tut_done') === '1'; } catch (e) { return false; } }
function tutMarkDone() { try { localStorage.setItem('omok_tut_done', '1'); } catch (e) {} }
function startTutorial() { endGameScreens(); botStop(); gameMode = 'tutorial'; bgmNewGame(); showScreen('game'); tutStage(0); }
$('tutBtn').addEventListener('click', function () {                     // 끝: 튜토리얼 판을 치우고 캠페인 1단계(견습생)와 대결
  var c = typeof camp !== 'undefined' && camp; endTutorial();
  if (c) { gameMode = 'campaign'; reset({ cards: false, zone: false, map: 'classic' }); campEnter(); } else startLocal();
});
