/* 캠페인 — 상대 6명을 차례로 꺾음. 상대마다 규칙 하나를 새로 가르침 (이기면 다음 상대가 열림, 진행은 브라우저에 저장)
 * 사람은 흑(선공), 봇은 백. 보스(딜러)는 두 판: 두 번째 판은 딜러가 흑으로 전세 역전 카드를 들고 시작 */
'use strict';

var CAMPAIGN = [
  { name: '견습생', en: 'The Apprentice', lv: 1, ico: 'book', learn: '순수 오목', learnEn: 'Pure Gomoku',
    line: '"촛불 하나면 충분하죠. 다섯 개를 먼저 잇는 쪽이 이기는 거 맞죠?"', lineEn: '"One candle is light enough. First to five wins, right?"',
    rule: ['같은 색 돌 다섯 개를 한 줄로 먼저 잇는 쪽이 이겨요.', '가로, 세로, 대각선. 어느 줄이든 좋아요.'],
    ruleEn: ['Five stones of one color in a row wins.', 'Across, down, or diagonal. Any line will do.'],
    win: '...촛불이 흔들리네요. 다음 자리로 가세요. 누가 기다리고 있어요.', winEn: '...The candle flickers. Go on. Someone waits at the next table.',
    opts: { cards: false, zone: false, map: 'classic' } },
  { name: '사기꾼', en: 'The Swindler', lv: 3, ico: 'cards', learn: '일반 카드', learnEn: 'Cards',
    line: '"어둠 속에선 보이는 게 다가 아니지."', lineEn: '"In the dark, what you see is never all there is."',
    rule: ['이번엔 카드다. 돌 세 개마다 한 장 고르고, 턴마다 한 장 쓸 수 있지.', '패의 카드를 눌러 들여다보고, 한 번 더 누르면 발동이다.', '내 함정과 봉쇄는 그림자 속에 있다. 밟기 전까진 안 보이지.'],
    ruleEn: ['Now, cards. Pick one every 3 stones; play one per turn.', 'Click a card to look closer. Click again to play it.', 'My traps and blockades hide in the shadows. Watch your step.'],
    win: '쳇... 촛불에 속임수가 다 비쳤군. 가라, 다음 놈이 기다린다.', winEn: 'Tch... the candlelight gave my tricks away. Go. The next one is waiting.',
    opts: { zone: false, map: 'classic', hand: { 2: ['trap', 'blockade'] } } },
  { name: '기상술사', en: 'The Weatherwitch', lv: 5, ico: 'weather', learn: '맵 · 날씨', learnEn: 'Maps & weather',
    line: '"창밖에 바람 소리 들리지? 오늘 밤 하늘은 내 편이야."', lineEn: '"Hear the wind at the window? Tonight the sky is mine."',
    rule: ['판마다 날씨가 바뀐다. 왼쪽 위 카드를 누르면 오늘의 하늘이 보이지.', '여름엔 돌이 녹고, 겨울엔 얼어붙고, 사막엔 모래폭풍이 분다.'],
    ruleEn: ['The weather changes every game. Click the card at top left to read the sky.', 'Stones melt in summer, freeze in winter, and sandstorms sweep the desert.'],
    win: '폭풍이 잦아드는군... 하늘이 너를 골랐어. 다음 문으로 가.', winEn: 'The storm is dying down... The sky chose you. On to the next door.',
    opts: { zone: false, map: 'weathery', hand: { 2: ['weather'] } } },
  { name: '문지기', en: 'The Gatekeeper', lv: 7, ico: 'bolt', learn: '시작 능력 · 자기장', learnEn: 'Start abilities & the zone',
    line: '"이 문 너머엔 촛불도 닿지 않는다. 길이 좁아질 거다."', lineEn: '"Beyond this door, no candle reaches. The path grows narrow."',
    rule: ['시작할 때 둘 다 같은 능력을 받는다. 왼쪽 위 두 번째 카드다.', '6라운드부터 자기장이 바깥 줄을 삼킨다. 흰 선이 다음 차례다.'],
    ruleEn: ['At the start we both get the same start ability: the second card at top left.', 'From round 6 the zone swallows the edge. The white line goes next.'],
    win: '...문이 열렸다. 지나가라. 그 너머엔 왕이 있다.', winEn: '...The gate is open. Pass. A king waits beyond.',
    opts: { map: 'random', ability: 'random', zoneStart: 6 } },
  { name: '몰락한 왕', en: 'The Fallen King', lv: 10, ico: 'crown', learn: '전설 카드', learnEn: 'Legend cards',
    line: '"이 오두막도 한때는 내 궁전이었지. 왕좌는 다시 내 것이 된다."', lineEn: '"This cabin was once my palace. The throne will be mine again."',
    rule: ['판을 시작할 때 전설 카드를 하나 고른다. 오른쪽 아래에 놓이지.', '조건이 맞으면 판마다 한 번 쓸 수 있다. 내 전설은... 왕의 귀환이다.'],
    ruleEn: ['At the start you pick a legend card. It sits at the bottom right.', 'Meet its condition, then use it once. Mine... the Return of the King.'],
    win: '왕관이... 바닥을 구르는군. 가라. 딜러가 카드를 섞고 있다.', winEn: 'The crown... rolls across the floor. Go. The Dealer is shuffling.',
    opts: { map: 'random', ability: 'random', legends: true, forceLegend: { 2: 'king' } } },
  { name: '딜러', en: 'The Dealer', lv: 20, ico: 'slot', learn: '모든 규칙', learnEn: 'Every rule', boss: true,
    line: '"앉아라. 촛불이 다 타기 전에, 마지막 판이다."', lineEn: '"Sit. One last game, before the candle burns out."',
    rule: ['여기까지 온 건 칭찬하지. 이번엔 모든 규칙이 테이블 위에 있다.'], ruleEn: ['You made it this far. I\'ll give you that. Every rule is on the table now.'],
    win: '...내가 졌다. 이 오두막의 판도, 촛불도, 이제 네 것이다.', winEn: '...I lose. This cabin\'s games, and its candle, are yours now.',
    opts: { map: 'random', ability: 'random', legends: true },
    phase2: { line: '"재미있군. 패를 다시 돌리지. 이번엔 내가 먼저다."', lineEn: '"Amusing. I\'ll deal again. This time, I go first."',
      opts: { map: 'random', ability: 'random', legends: true, hand: { 1: ['reversal'] } } } }
];
var CAMP_LOSE = ['촛불은 아직 타고 있다. 다시 앉아라.', 'The candle still burns. Sit back down.'];
var camp = null;             // 지금 캠페인 { i, phase, result: 'win' | 'lose' | null }
function campCleared() { try { return Math.max(0, Math.min(CAMPAIGN.length, parseInt(localStorage.getItem('omok_campaign'), 10) || 0)); } catch (e) { return 0; } }
function campSave(n) { try { if (n > campCleared()) localStorage.setItem('omok_campaign', String(n)); } catch (e) {} }
function campText(s, key) { return lang === 'en' && s[key + 'En'] ? s[key + 'En'] : s[key]; }
function campName(s) { return lang === 'en' ? s.en : s.name; }

/* ---------------- 캠페인 버튼: 단계를 고르지 않고 늘 1단계부터 바로 시작 ---------------- */
function renderCampaign() {}
$('modeCamp').addEventListener('click', function () {
  setMenuNote(null);
  var i = 0;                                                     // 캠페인은 늘 1단계(견습생)부터
  camp = { i: i, phase: 1, result: null };
  if (i === 0 && !tutDone()) askSkipTut(); else campEnter();       // 견습생과 처음이면 튜토리얼 건너뛸지 묻기
});

/* ---------------- 튜토리얼 건너뛰기: 예 → 바로 캠페인, 아니요 → 튜토리얼 ---------------- */
function skipTutOpen() { return $('skipTut').classList.contains('show'); }
function askSkipTut() { $('skipTut').classList.add('show'); $('skipTutNo').focus(); }
function answerSkipTut(skip) {
  $('skipTut').classList.remove('show');
  if (skip) { tutMarkDone(); campEnter(); } else startTutorial();
}
$('skipTutYes').addEventListener('click', function (e) { e.stopPropagation(); answerSkipTut(true); });
$('skipTutNo').addEventListener('click', function (e) { e.stopPropagation(); answerSkipTut(false); });
$('skipTut').addEventListener('click', function (e) { e.stopPropagation(); });
window.addEventListener('keydown', function (e) {                    // 창이 열려 있으면 ESC 는 닫기(메뉴로), 다른 단축키는 막음
  if (!skipTutOpen()) return;
  if (e.key === 'Escape') { e.preventDefault(); $('skipTut').classList.remove('show'); camp = null; }
  if (e.key !== 'Tab' && e.key !== 'Enter' && e.key !== ' ') e.stopImmediatePropagation();
}, true);

/* ---------------- 대화창: 화면 아래 글 상자 (누르면 다음 줄) ---------------- */
var dlg = { open: false, lines: [], idx: 0, shown: 0, full: '', done: null, acc: 0 };
function dlgOpen() { return dlg.open; }
// lines: [{ who, text, anim }] — anim 은 로봇 동작 (Wave, Yes, No, Punch, ThumbsUp ...)
function dialog(lines, done) {
  dlg.open = true; dlg.lines = lines; dlg.idx = 0; dlg.done = done || null;
  $('dlg').classList.add('show'); dlgLine();
}
function dlgLine() {
  var l = dlg.lines[dlg.idx];
  $('dlgWho').textContent = l.who || ''; $('dlgWho').style.display = l.who ? 'block' : 'none';
  dlg.full = l.text; dlg.shown = 0; dlg.acc = 0; $('dlgText').textContent = '';
  if (l.anim && typeof enemyPlay === 'function' && enemy.root && !enemy.down) enemyPlay(l.anim, true);
}
function dlgNext() {
  if (!dlg.open) return;
  if (dlg.shown < dlg.full.length) { dlg.shown = dlg.full.length; $('dlgText').textContent = dlg.full; return; }   // 글이 다 안 나왔으면 한 번에 다 보여 줌
  if (++dlg.idx < dlg.lines.length) return dlgLine();
  dlg.open = false; $('dlg').classList.remove('show');
  var cb = dlg.done; dlg.done = null; if (cb) cb();
}
function stepDialog(dt) {                                            // 글자가 한 자씩 나옴
  if (!dlg.open || dlg.shown >= dlg.full.length) return;
  dlg.acc += dt * 38; var n = Math.min(dlg.full.length, Math.floor(dlg.acc));
  if (n !== dlg.shown) { dlg.shown = n; $('dlgText').textContent = dlg.full.slice(0, n); }
}
$('dlg').addEventListener('click', function (e) { e.stopPropagation(); dlgNext(); });
window.addEventListener('keydown', function (e) { if (dlg.open && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); dlgNext(); } });
function campSay(s, text, anim) { return { who: campName(s), text: text, anim: anim }; }

/* ---------------- 한 상대와의 판: 대사 → 판 시작 ---------------- */
function campEnter() {                                                // 게임 화면으로 들어와 로봇이 말을 걸고 시작
  var s = CAMPAIGN[camp.i];
  if (curScreen !== 'game') { endGameScreens(); gameMode = 'campaign'; botStop(); bgmNewGame(); showScreen('game'); reset({ cards: false, zone: false, map: 'classic' }); }
  gameMode = 'campaign'; enemyShow(camp.i, true);
  var p2 = camp.phase === 2, lines = [campSay(s, (p2 ? campText(s.phase2, 'line') : campText(s, 'line')).replace(/^"|"$/g, ''), 'Wave')];
  if (!p2) (lang === 'en' ? s.ruleEn : s.rule).forEach(function (t2, k) { lines.push(campSay(s, t2, k === 0 ? 'Yes' : null)); });
  dialog(lines, campStart);
}
function campOpts(s, phase) {
  var o = JSON.parse(JSON.stringify(phase === 2 ? s.phase2.opts : s.opts));
  if (o.map === 'weathery') { var ms = Rules.MAP_LIST.filter(function (m) { return m.id !== 'classic'; }); o.map = ms[Math.floor(Math.random() * ms.length)].id; }   // 기상술사: 평원이 아닌 맵
  return o;
}
function campStart() {
  var s = CAMPAIGN[camp.i];
  endGameScreens(); gameMode = 'campaign'; camp.result = null;
  botLevel = s.lv;                                          // 봇전에서 고른 단계는 건드리지 않음 (저장 안 함)
  botStart(camp.phase === 2 ? 'second' : 'first');
  if (curScreen !== 'game') { bgmNewGame(); showScreen('game'); }
  reset(campOpts(s, camp.phase));
  enemyShow(camp.i, true);
}

/* ---------------- 판이 끝났을 때: 결과 창 대신 로봇의 대사 → 다음 상대(또는 다시) ---------------- */
function campOnEnd(winner) {
  if (gameMode !== 'campaign' || !camp || camp.result) return;
  var s = CAMPAIGN[camp.i], won = winner === humanColor;
  camp.result = won ? 'win' : 'lose';
  setTimeout(function () {
    if (gameMode !== 'campaign' || !camp) return;
    if (!won) return dialog([campSay(s, CAMP_LOSE[lang === 'en' ? 1 : 0])], function () { campStart(); });
    if (s.boss && camp.phase === 1) { camp.phase = 2; return campEnter(); }
    campSave(camp.i + 1);
    var endLines = [campSay(s, campText(s, 'win'))];
    if (camp.i + 1 >= CAMPAIGN.length) endLines.push(campSay(s, t('camp.unlock'), 'ThumbsUp'));   // 딜러를 꺾으면 울트라 짱짱 봇전이 열림
    dialog(endLines, function () {
      if (camp.i + 1 < CAMPAIGN.length) { camp.i++; camp.phase = 1; campEnter(); }
      else { camp = null; showMenu(); }                       // 딜러까지 꺾음 → 메뉴로
    });
  }, 1600);
}
function campAfterBanner() { if (camp) campStart(); }
