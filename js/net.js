/* 온라인 1:1 대전 (Firebase Realtime Database) — 방 코드로 만나고, 두 기기가 같은 수를 똑같이 따라 둠
 * - 두 기기는 같은 씨앗(seed)의 난수로 같은 판을 만들고(맵·시작 능력·카드 뽑기), 각자 한 행동(Rules 호출)을 서로 보냄.
 * - 상대의 행동은 봇과 같은 길(봇 자리 = 상대)로 화면에 보여 줌. 그래서 손패·함정 숨기기도 봇전과 같음.
 * - 행동마다 보내기 직전 판 상태도 함께 보내, 혹시 어긋나면 상대 판으로 맞춤.
 * - 설정: js/firebase-config.js · 규칙: database.rules.json · 시험: ?emu=localhost:9000 (Firebase 에뮬레이터)
 * 데이터: rooms/<코드> = { seed, host(방장 색), guest, p1/p2(접속 중), moves/<push> = { by, f, a, h, s } }
 */
'use strict';

var NET = { on: false, db: null, ref: null, code: null, me: 0, started: false, applying: 0, depth: 0, queue: [], oppTimer: null, offs: [], wait: null, sent: 0 };
var NET_FNS = ['place', 'target', 'useCard', 'useLegend', 'answerCounter', 'cancel', 'pickDraft', 'reroll', 'alkLaunch', 'resign'];
var NET_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
var NET_LEAVE_MS = 20000;                       // 상대 접속이 이만큼 끊기면 나간 것으로 봄

/* ---------------- 같은 난수 (mulberry32) ---------------- */
var netRngS = 0;
function netRng() {
  netRngS = (netRngS + 0x6D2B79F5) | 0;
  var x = netRngS;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}

/* ---------------- 판 상태 비교 ---------------- */
function netState() { return JSON.stringify(G, function (k, v) { return (k === 'rng' || k === 'ev') ? undefined : v; }) + '#' + netRngS; }
function netHash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }
function netAdopt(s) {                           // 어긋났을 때: 상대가 보낸 판 상태로 맞춤
  var i = s.lastIndexOf('#'), o = JSON.parse(s.slice(0, i));
  Object.keys(G).forEach(function (k) { if (k !== 'rng') delete G[k]; });
  Object.keys(o).forEach(function (k) { G[k] = o[k]; });
  G.ev = []; netRngS = parseInt(s.slice(i + 1), 10) | 0;
  if (G.alk && typeof startAlkUI === 'function' && !alkUI) startAlkUI();
  handDirty = true; syncAll(); if (typeof rebuildInfo === 'function') rebuildInfo();
  console.warn('[net] 판 상태를 상대에 맞춤');
}

/* ---------------- 내 행동 기록: Rules 를 감싸서 성공한 호출만 보냄 ---------------- */
NET_FNS.forEach(function (f) {
  var orig = Rules[f];
  Rules[f] = function (G0) {
    var rec = NET.on && NET.started && G0 === G && !NET.applying && NET.depth === 0;
    var pre = rec ? netState() : null;
    NET.depth++;
    try { var res = orig.apply(Rules, arguments); } finally { NET.depth--; }
    if (rec && (res === true || (res && res.ok))) netSend(f, [].slice.call(arguments, 1), pre);
    return res;
  };
});
function netSend(f, args, pre) {
  if (!NET.ref) return;
  NET.sent++;
  NET.ref.child('moves').push({ by: NET.me, f: f, a: JSON.stringify(args), h: netHash(pre), s: pre });
}

/* ---------------- 상대 행동 적용 (봇과 같은 연출) ---------------- */
function netApply(m) {
  var a = JSON.parse(m.a || '[]'), p = m.by;
  if (m.s && netHash(netState()) !== m.h) netAdopt(m.s);
  NET.applying++;
  try {
    switch (m.f) {
      case 'place': if (Rules.place(G, a[0], a[1]).ok) runEvents(Rules.drain(G)); break;
      case 'useCard': {
        var id = G.hand[p][a[0]], r1 = Rules.useCard(G, a[0]);
        if (r1.ok) afterUse(r1, Rules.drain(G), B_SNAP(id)); break;
      }
      case 'useLegend': {
        var lid = G.lg.card[p], r2 = Rules.useLegend(G, a[0]), e2 = Rules.drain(G);
        if (r2.ok && !r2.choice) afterUse(r2, e2, B_SNAP(lid)); break;
      }
      case 'target': {
        var r3 = Rules.target(G, a[0], a[1]), e3 = Rules.drain(G);
        if (!r3.ok) break;
        if (!r3.resolved) { runEvents(e3); break; }
        busy++; burnPlayed(function () { busy--; runEvents(e3); }); break;
      }
      case 'answerCounter': answerCounterUI(!!a[0]); break;
      case 'cancel': cancelMode(); break;
      case 'pickDraft': if (Rules.pickDraft(G, a[0]).ok) runEvents(Rules.drain(G)); break;
      case 'reroll': if (Rules.reroll(G).ok) runEvents(Rules.drain(G)); break;
      case 'alkLaunch': if (Rules.alkLaunch(G, a[0], a[1])) { alkAcc = 0; sfx('boom'); } break;
      case 'resign':
        closeDraftUI(); clearPlayed(); hideLegendHint(); hideDraftCaption();
        ['counterBox', 'choiceBox', 'slotBox'].forEach(function (id) { $(id).classList.remove('show'); });
        if (Rules.resign(G, a[0])) runEvents(Rules.drain(G)); break;
    }
  } catch (e) { console.error('[net]', e); }
  NET.applying--;
}
// 매 프레임 (bot.js 의 botTick 에서 부름): 화면 연출이 끝났을 때 상대 행동을 하나씩
function netTick() {
  if (!NET.queue.length || curScreen !== 'game' || !G || busy > 0) return;
  if (G.alk && G.alk.phase === 'sim') return;                     // 알까기 물리가 끝난 뒤에
  netApply(NET.queue.shift());
}

/* ---------------- Firebase 연결 ---------------- */
function netDb() {
  if (NET.db) return NET.db;
  var emu = /[?&]emu=([^&]+)/.exec(location.search), cfg = window.FIREBASE_CONFIG || {};
  if (!window.firebase) return null;
  if (!emu && (!cfg.databaseURL || /YOUR_/.test(String(cfg.databaseURL) + cfg.apiKey))) return null;
  try {
    var app = firebase.apps.length ? firebase.app() : firebase.initializeApp(emu ? { apiKey: 'demo', projectId: 'demo-gomoku', databaseURL: 'https://demo-gomoku.firebaseio.com' } : cfg);
    NET.db = app.database();
    if (emu) { var hp = decodeURIComponent(emu[1]).split(':'); NET.db.useEmulator(hp[0], parseInt(hp[1], 10) || 9000); }
  } catch (e) { console.error('[net]', e); return null; }
  return NET.db;
}
function netOn(ref, ev, fn) { ref.on(ev, fn); NET.offs.push(function () { ref.off(ev, fn); }); }
function netNote(key) { clearTimeout(NET.wait); NET.wait = null; setLobbyNote(key); }
function netTimeout() { clearTimeout(NET.wait); NET.wait = setTimeout(function () { netNote('net.error'); netReset(); }, 12000); }
function netCode() { var s = ''; for (var i = 0; i < 5; i++) s += NET_CODE_CHARS[Math.floor(Math.random() * NET_CODE_CHARS.length)]; return s; }

// 방 만들기: first = 'me' | 'opp' | 'random'
function netCreate(first) {
  if (NET.ref) return;
  var db = netDb(); if (!db) { setLobbyNote('net.noConfig'); return; }
  var host = first === 'me' ? BLACK : first === 'opp' ? WHITE : (Math.random() < 0.5 ? BLACK : WHITE);
  var seed = (Math.random() * 4294967296) | 0, tries = 0;
  netNote('net.connecting'); netTimeout();
  (function attempt() {
    var code = netCode(), ref = db.ref('rooms/' + code);
    ref.transaction(function (cur) {
      if (cur) return;                                              // 이미 있는 코드 → 다른 코드로
      return { v: 1, seed: seed, host: host, guest: false, t: firebase.database.ServerValue.TIMESTAMP };
    }, function (err, ok) {
      if (err || !ok) { if (!err && ++tries < 6) return attempt(); netNote('net.error'); return; }
      NET.ref = ref; NET.code = code; NET.me = host;
      ref.onDisconnect().remove();                                  // 기다리다 나가면 방을 지움
      netPresence();
      $('roomCodeValue').textContent = code; $('roomCodeBox').classList.add('show');
      netNote('net.waiting');
      netOn(ref.child('guest'), 'value', function (s) {
        if (s.val() !== true || NET.started) return;
        ref.onDisconnect().cancel(); ref.child('p' + NET.me).onDisconnect().remove();   // 이제 방은 남기고 내 접속 표시만 지움
        netStart(seed);
      });
    }, false);
  })();
}
// 방 들어가기
function netJoin(code) {
  if (NET.ref) return;
  var db = netDb(); if (!db) { setLobbyNote('net.noConfig'); return; }
  if (!/^[A-Z0-9]{5}$/.test(code)) { setLobbyNote(code ? 'net.noRoom' : 'lobby.noCode'); return; }
  var ref = db.ref('rooms/' + code);
  netNote('net.connecting'); netTimeout();
  ref.child('host').once('value', function (h) {
    if (h.val() === null) { netNote('net.noRoom'); return; }
    netJoinTx(ref);
  }, function () { netNote('net.error'); });
}
function netJoinTx(ref) {
  var why = null, code = ref.key;
  ref.transaction(function (cur) {
    if (cur === null) { why = 'net.noRoom'; return null; }
    if (cur.guest) { why = 'net.full'; return; }
    why = null; cur.guest = true; return cur;
  }, function (err, ok, snap) {
    var room = snap && snap.val();
    if (err || !ok || !room || why) { netNote(err ? 'net.error' : (why || 'net.noRoom')); return; }
    NET.ref = ref; NET.code = code; NET.me = Rules.other(room.host);
    netPresence(); netStart(room.seed);
  }, false);
}
// 접속 표시: p1/p2 — 끊기면 서버가 지움, 다시 연결되면 다시 씀
function netPresence() {
  var ref = NET.ref, me = ref.child('p' + NET.me), conn = NET.db.ref('.info/connected');
  if (NET.presOn) return; NET.presOn = true;
  netOn(conn, 'value', function (s) {
    if (s.val() !== true || NET.ref !== ref) return;
    me.onDisconnect().remove(); me.set(true);
  });
}

/* ---------------- 게임 시작 · 끝 ---------------- */
function netStart(seed) {
  clearTimeout(NET.wait); NET.wait = null;
  NET.on = true; NET.started = true; NET.queue = []; NET.sent = 0;
  endGameScreens(); gameMode = 'online';
  humanColor = NET.me; botColor = Rules.other(NET.me); botThinking = false; botJob++;
  netRngS = seed | 0;
  setLobbyNote(null); $('roomCodeBox').classList.remove('show');
  bgmNewGame(); showScreen('game'); reset({ legends: true, ability: 'random', risk: 'random', map: 'random', rng: netRng });
  toast(t('net.youAre', { who: t(NET.me === BLACK ? 'who.black' : 'who.white') }), 3200);
  netOn(NET.ref.child('moves'), 'child_added', function (s) {
    var m = s.val(); if (!m || m.by === NET.me) return;
    NET.queue.push(m);
  });
  netOn(NET.ref.child('p' + botColor), 'value', function (s) {
    if (s.val() === true) { clearTimeout(NET.oppTimer); NET.oppTimer = null; return; }
    if (NET.oppTimer) return;
    NET.oppTimer = setTimeout(netOppLeft, NET.leaveMs || NET_LEAVE_MS);
  });
}
function netOppLeft() {
  NET.oppTimer = null;
  if (!NET.on || !G || G.gameOver) return;
  NET.queue.length = 0;
  NET.applying++;
  try {
    if (G.pending) { Rules.cancel(G); Rules.drain(G); }
    closeDraftUI(); clearPlayed(); hideLegendHint(); hideDraftCaption();
    ['counterBox', 'choiceBox', 'slotBox'].forEach(function (id) { $(id).classList.remove('show'); });
    if (Rules.resign(G, botColor)) runEvents(Rules.drain(G));
  } finally { NET.applying--; }
  toast(t('net.left'), 4000);
}
// 방에서 나가기 (메뉴로 · 로비 뒤로 · 다시 하기). 게임 중이면 기권을 보내고 나감
function netLeave() {
  clearTimeout(NET.wait); NET.wait = null;
  if (!NET.ref) { netReset(); return; }
  var ref = NET.ref, opp = Rules.other(NET.me);
  if (NET.started && G && !G.gameOver && NET.on) { Rules.resign(G, NET.me); Rules.drain(G); }
  ref.child('p' + NET.me).onDisconnect().cancel(); ref.child('p' + NET.me).remove();
  if (!NET.started) ref.remove();
  else ref.child('p' + opp).once('value', function (s) { if (s.val() !== true) ref.remove(); });   // 둘 다 나갔으면 방을 지움
  netReset();
}
function netReset() {
  NET.offs.forEach(function (f) { try { f(); } catch (e) {} }); NET.offs = [];
  if (NET.ref) { try { NET.ref.onDisconnect().cancel(); } catch (e) {} }
  clearTimeout(NET.oppTimer); NET.oppTimer = null;
  NET.on = false; NET.started = false; NET.ref = null; NET.code = null; NET.queue = []; NET.presOn = false;
  if (gameMode === 'online') { botColor = humanColor = 0; gameMode = 'local'; }
  if ($('roomCodeBox')) $('roomCodeBox').classList.remove('show');
}
