/* 게임 흐름 · 입력 — 카드/칸 클릭, 시점 전환, 마우스·키보드 */
'use strict';

/* ---------------- 게임 흐름 ---------------- */
function cancelMode() {
  if (!G.pending) return;
  Rules.cancel(G); Rules.drain(G); tradeFirst = null; clearPlayed(); syncS(); updateHUD(); syncMarkers(); syncMarkersExtra();
}
// 카드/전설 카드를 쓴 결과를 화면에 반영
var pendingCounterSnap = null, HIDDEN_CARDS = ['trap', 'blockade'];
function afterUse(res, evs, snap) {
  if (res.counter) { pendingCounterSnap = snap; runEvents(evs); return; }          // 'counterAsk' 이벤트가 대응 창을 엶
  if (HIDDEN_CARDS.indexOf(snap.id) >= 0 && !humanTurn()) {                     // 상대(봇)가 쓴 함정·봉쇄: 아무것도 보여 주지 않음 (발동할 때만 나타남)
    syncS(); runEvents(evs); return;
  }
  if (res.pending) { showPlayed(snap); syncS(); runEvents(evs); return; }          // 대상을 고르는 카드는 왼쪽 아래에서 기다림
  busy++; burnSnap(snap, function () { busy--; runEvents(evs); });                 // 바로 발동: 가운데서 다 타고 난 뒤에 효과 적용
}
// 🧘 무소유 대응 창의 답: 막으면 카드가 무효, 넘기면 그대로 발동
function answerCounterUI(yes) {
  var snap = pendingCounterSnap; pendingCounterSnap = null;
  var res = Rules.answerCounter(G, yes), evs = Rules.drain(G);
  setTopView(true, true);
  if (res.ok && snap) afterUse(res, evs, snap); else runEvents(evs);
}
// 카드: 1번 누르면 크게 확대, 확대된 카드를 한 번 더 누르면 발동
function onCardClick(i) {
  if (curScreen !== 'game' || !humanTurn() || G.gameOver || busy > 0 || G.draft || G.alk || G.counter || G.startQueue) return;
  var spent = G.used[G.current] && !(G.pending && !G.pending.legend && G.pending.handIndex === i);
  if (inspectIdx !== i) { inspectIdx = i; inspectLegend = false; hideLegendHint(); if (spent) showUsedHint(); sfx('card'); return; }
  if (spent) { showUsedHint(); return; }                                         // 이번 턴에 이미 카드를 씀
  var mesh = cardMeshes[i], id = G.hand[viewer()][i];
  var snap = { id: id, x: mesh.position.x, y: mesh.position.y, s: mesh.scale.x };
  if (G.pending && !G.pending.legend && G.pending.handIndex === i) { cancelMode(); inspectIdx = -1; return; }   // 대기 중인 카드를 다시 누르면 취소
  var res = Rules.useCard(G, i), evs = Rules.drain(G);
  if (!res.ok) return;
  inspectIdx = -1; setTopView(true, true);
  afterUse(res, evs, snap);
}
// 전설 칸(오른쪽 아래): 누르면 확대(조건 표시), 한 번 더 누르면 사용
function onLegendClick() {
  if (!humanTurn() || G.gameOver || busy > 0 || G.draft || G.alk || G.counter || G.startQueue) return;
  if (!inspectLegend) { inspectLegend = true; inspectIdx = -1; sfx('card'); showLegendHint(); return; }
  var o = legendMeshes.filter(function (x) { return x.own; })[0]; if (!o) return;
  var snap = { id: G.lg.card[viewer()], x: o.m.position.x, y: o.m.position.y, s: o.m.scale.x };
  if (G.pending && G.pending.legend) { cancelMode(); inspectLegend = false; hideLegendHint(); return; }
  if (!Rules.canUseLegend(G)) return;
  var res = Rules.useLegend(G), evs = Rules.drain(G);
  if (!res.ok) return;
  inspectLegend = false; hideLegendHint();
  if (res.choice) {                                                                  // 올인: 패 또는 돌 중 무엇을 걸지
    askAllin(function (c) {
      if (!c) return;
      var r2 = Rules.useLegend(G, c), e2 = Rules.drain(G);
      if (!r2.ok) return;
      setTopView(true, true); afterUse(r2, e2, snap);
    }, res.maxStones);
    return;
  }
  setTopView(true, true); afterUse(res, evs, snap);
}
// 판의 칸 (r=행, c=열): 직부감에서만 동작
function onCell(r, c) {
  if (curScreen !== 'game' || !humanTurn() || G.gameOver || busy > 0 || G.draft || G.alk || G.counter || G.startQueue || topGoal < 0.5 || topT < 0.85) return;
  if (typeof tutAllowCell === 'function' && !tutAllowCell(r, c)) return;   // 튜토리얼: 지금 할 일에 맞는 칸만
  if (G.pending) {
    var res = Rules.target(G, r, c), evs = Rules.drain(G);
    if (!res.ok) return;
    if (!res.resolved) { runEvents(evs); return; }
    busy++; burnPlayed(function () { busy--; runEvents(evs); });   // 효과는 카드가 불붙는 순간에
    return;
  }
  var res2 = Rules.place(G, r, c), evs2 = Rules.drain(G);
  if (!res2.ok) return;
  runEvents(evs2);
}

/* ---------------- 입력 ---------------- */
var pointer = new THREE.Vector2(0, 0), raycaster = new THREE.Raycaster();
var groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
var hoverCell = null, hoverTable = false, hitPoint = new THREE.Vector3(), camShake = 0;
// 시점: 0 = 앉은 시점(시네마틱), 1 = 직부감(판 전체). 테이블/버튼/V키로 전환
var topT = 0, topGoal = 0, topH = 30, topDz = 2, parX = 0, parY = 0;
function setTopView(on, quiet) {
  topGoal = on ? 1 : 0;
  if (on && typeof look !== 'undefined') lookReset();           // 판을 내려다볼 때는 둘러보던 고개를 정면으로
}
var mouseN = { x: 0, y: 0 };

function setPointer(e) {
  var r = dom.getBoundingClientRect();
  pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
  pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
  // 카메라 시차는 마우스일 때만 (터치하면 화면이 흔들리지 않게)
  if (e.pointerType !== 'touch') { mouseN.x = pointer.x; mouseN.y = pointer.y; }
}
function updateHover() {
  camera.updateMatrixWorld();
  raycaster.setFromCamera(pointer, camera);
  var dh = draftMeshes.length ? raycaster.intersectObjects(draftMeshes, false) : [];
  hoverDraft = dh.length ? dh[0].object.userData.draftIdx : -1;
  var hits = (topGoal > 0.5 || draftMeshes.length) ? [] : raycaster.intersectObjects(cardMeshes, false);
  hoverCard = hits.length ? hits[0].object.userData.i : -1;
  var own = legendMeshes.filter(function (o) { return o.own; }).map(function (o) { return o.m; });
  var lh = (topGoal > 0.5 || draftMeshes.length || !own.length) ? [] : raycaster.intersectObjects(own, false);
  hoverLegend = lh.length > 0;
  if (hoverLegend) hoverCard = -1;
  var ih = (topGoal > 0.5 || draftMeshes.length || infoRevealing() || inspectInfo >= 0) ? [] : raycaster.intersectObjects(infoMeshes.map(function (o) { return o.m; }), false);
  hoverInfo = ih.length ? ih[0].object.userData.info : -1;
  if (hoverInfo >= 0) { hoverCard = -1; hoverLegend = false; }
  handUp = topGoal < 0.5 && !draftMeshes.length && (hoverCard >= 0 || (Math.abs(pointer.x) < 0.5 && pointer.y < -0.3));
  hoverCell = null; hoverTable = false;
  var hasGround = hoverCard < 0 && !hoverLegend && hoverInfo < 0 && hoverDraft < 0 && !draftMeshes.length && raycaster.ray.intersectPlane(groundPlane, hitPoint);
  if (hasGround) {
    var x = Math.round(hitPoint.x + HALF), y = Math.round(hitPoint.z + HALF);
    if (inb(x, y) && Math.abs(hitPoint.x + HALF - x) < 0.5 && Math.abs(hitPoint.z + HALF - y) < 0.5) hoverCell = [x, y];
    else hoverTable = true;                 // 격자 밖(판 테두리·테이블) = 시점 전환 영역
  }
  dom.style.cursor = (hoverCard >= 0 || hoverLegend || hoverInfo >= 0 || hoverDraft >= 0 || (hoverCell && humanTurn()) || hoverTable) ? 'pointer' : 'default';
  if (alkUI && alkUI.dragging && raycaster.ray.intersectPlane(groundPlane, hitPoint)) aimUpdate(hitPoint);
}
dom.addEventListener('pointermove', function (e) { if (e.pointerType === 'touch' && !(alkUI && alkUI.dragging)) return; setPointer(e); updateHover(); });
// 알까기: 새 돌을 눌러 당겼다 놓으면 발사
dom.addEventListener('pointerdown', function (e) {
  if (curScreen !== 'game' || !G || !G.alk || (botColor && G.alk.order[G.alk.idx] === botColor) || G.alk.phase !== 'aim' || (topT < 0.85 && alkT < 0.85) || busy > 0) return;
  setPointer(e); updateHover();
  if (!raycaster.ray.intersectPlane(groundPlane, hitPoint)) return;
  var s = G.alk.stones[G.alk.newIndex];
  if (Math.hypot(hitPoint.x - s.x, hitPoint.z - s.z) <= 0.95) { alkUI.dragging = true; aimUpdate(hitPoint); sfx('card'); }
});
window.addEventListener('pointerup', function (e) {
  if (!alkUI || !alkUI.dragging) return;
  alkUI.dragging = false; setPointer(e); updateHover();
  var s = G.alk && G.alk.stones[G.alk.newIndex];
  if (s && raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
    if (Rules.alkLaunch(G, hitPoint.x - s.x, hitPoint.z - s.z)) { alkAcc = 0; sfx('boom'); }
  }
  aimBand.visible = aimDir.visible = false;
});
/* ---------------- 둘러보기: 앉은 시점에서 화면을 누른 채 끌면 고개를 돌려 방을 둘러봄 (손가락으로 밀어도 됨) ----------------
 * 살짝 누르기(끌지 않음)는 지금처럼 카드·판 누르기로 동작. 더블클릭하거나 판을 누르면(직부감) 정면으로 돌아옴. */
var look = { yaw: 0, pitch: 0, ty: 0, tp: 0, down: null, dragged: false };
function lookReset() { var t = Math.PI * 2; look.yaw = ((look.yaw % t) + t + Math.PI) % t - Math.PI; look.ty = 0; look.tp = 0; }   // 몇 바퀴 돌았든 가까운 쪽으로 정면 복귀
dom.addEventListener('pointerdown', function (e) {
  look.dragged = false;
  if (curScreen !== 'game' || topGoal > 0.5 || (G && G.alk) || draftMeshes.length || inspectIdx >= 0 || inspectLegend || inspectInfo >= 0 || infoRevealing() || hoverInfo >= 0) { look.down = null; return; }
  look.down = { x: e.clientX, y: e.clientY, id: e.pointerId, ty: look.ty, tp: look.tp };
});
window.addEventListener('pointermove', function (e) {
  if (!look.down || e.pointerId !== look.down.id) return;
  var dx = e.clientX - look.down.x, dy = e.clientY - look.down.y;
  if (!look.dragged && Math.hypot(dx, dy) < 8) return;                     // 이만큼은 움직여야 '끌기'로 봄
  look.dragged = true;
  var s = 2.4 / Math.max(window.innerWidth, 360);                           // 화면 폭만큼 끌면 약 140도
  look.ty = look.down.ty + dx * s;                                           // 좌우는 제한 없이 한 바퀴
  look.tp = Math.max(-1.2, Math.min(1.2, look.down.tp + dy * s * 0.8));
});
window.addEventListener('pointerup', function () { look.down = null; });
window.addEventListener('pointercancel', function () { look.down = null; });
dom.addEventListener('dblclick', function () { if (curScreen === 'game') lookReset(); });
/* ---------------- 카드 길게 누르기: 설명을 크게 보여 줌 (패 · 뽑기 · 전설 칸 · 날씨/능력 카드) ---------------- */
var lp = null, lpFired = false;
function cardIdUnderPointer() {
  if (draftMeshes.length) return hoverDraft >= 0 ? draftIds[hoverDraft] : null;
  if (hoverInfo >= 0 && infoMeshes[hoverInfo]) return infoMeshes[hoverInfo].id;
  if (hoverLegend) return G.lg.card[viewer()];
  if (hoverCard >= 0) return G.hand[viewer()][hoverCard];
  if (inspectIdx >= 0) return G.hand[viewer()][inspectIdx];
  if (inspectLegend) return G.lg.card[viewer()];
  if (inspectInfo >= 0 && infoMeshes[inspectInfo]) return infoMeshes[inspectInfo].id;
  return null;
}
function showCardInfo(id) {
  var T = cardText(id), c = CARDS[id], L = Rules.LEGEND_BY_ID[id], sub = [];
  if (L && L.cond) sub.push(t('hint.condOnly', { cond: lang === 'en' && LEGEND_COND_EN[id] ? LEGEND_COND_EN[id] : L.cond }));
  if (!L && !c.foot) sub.push(T.foot);
  document.getElementById('cardInfoImg').src = histImg(id);
  document.getElementById('cardInfoName').textContent = T.name;
  document.getElementById('cardInfoDesc').textContent = T.desc.replace(/\s*\n\s*/g, ' ');
  document.getElementById('cardInfoSub').textContent = sub.join(' · ');
  document.getElementById('cardInfo').classList.add('show'); sfx('card');
}
document.getElementById('cardInfo').addEventListener('click', function (e) { e.stopPropagation(); document.getElementById('cardInfo').classList.remove('show'); });
['pointerdown', 'pointerup'].forEach(function (k) { document.getElementById('cardInfo').addEventListener(k, function (e) { e.stopPropagation(); }); });
dom.addEventListener('contextmenu', function (e) { e.preventDefault(); });
dom.addEventListener('pointerdown', function (e) {
  if (lp) clearTimeout(lp.t);
  lp = null; lpFired = false;
  if (curScreen !== 'game' || !G || G.alk) return;
  var x = e.clientX, y = e.clientY, pt = e.pointerType;
  lp = { x: x, y: y, t: setTimeout(function () {
    lp = null;
    setPointer({ clientX: x, clientY: y, pointerType: pt }); updateHover();
    var id = cardIdUnderPointer();
    if (pt === 'touch') { hoverCard = -1; hoverInfo = -1; hoverCell = null; hoverTable = false; handUp = false; }
    if (!id || !CARDS[id]) return;
    lpFired = true; look.down = null; showCardInfo(id);
  }, 450) };
});
window.addEventListener('pointermove', function (e) { if (lp && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 10) { clearTimeout(lp.t); lp = null; } });
window.addEventListener('pointerup', function () { if (lp) { clearTimeout(lp.t); lp = null; } });
window.addEventListener('pointercancel', function () { if (lp) { clearTimeout(lp.t); lp = null; } });
dom.addEventListener('click', function (e) {
  if (lpFired) { lpFired = false; return; }                               // 길게 누른 것은 누르기로 치지 않음
  if (look.dragged) { look.dragged = false; return; }                     // 둘러보려고 끈 것은 누르기로 치지 않음
  if (curScreen !== 'game') return;
  ac(); if (actx && actx.state === 'suspended') actx.resume();
  if (typeof dlgOpen === 'function' && dlgOpen()) { dlgNext(); return; }   // 캠페인 대화 중: 화면을 눌러도 다음 줄
  if (G.alk) return;                                                       // 알까기 중에는 클릭 대신 당기기
  setPointer(e); updateHover();
  if (infoRevealing()) { infoReveal.t = 0; return; }                      // 날씨·능력 소개 중 누르면 바로 제자리로
  if (inspectInfo >= 0) { inspectInfo = -1; return; }
  if (hoverInfo >= 0) { inspectInfo = hoverInfo; inspectIdx = -1; inspectLegend = false; hideLegendHint(); sfx('card'); return; }
  if (draftMeshes.length) { if (hoverDraft >= 0) onDraftClick(hoverDraft); return; }
  if (hoverLegend) onLegendClick();
  else if (hoverCard >= 0) onCardClick(hoverCard);
  else if (inspectLegend) { inspectLegend = false; hideLegendHint(); }
  else if (inspectIdx >= 0) inspectIdx = -1;                              // 확대 중 다른 곳을 누르면 닫기
  else if (hoverCell || hoverTable) {
    if (topGoal < 0.5) setTopView(true);                                  // 뒤 시점에서 판/테이블을 누르면 직부감으로
    else if (hoverCell) onCell(hoverCell[1], hoverCell[0]);               // 직부감에서만 돌을 둠 (행, 열)
    else setTopView(false);                                               // 직부감에서 테이블을 누르면 카드 화면으로
  }
  // 터치는 '호버'가 없으므로 탭이 끝나면 호버 효과를 지움
  if (e.pointerType === 'touch') { hoverCard = -1; hoverInfo = -1; hoverCell = null; hoverTable = false; handUp = false; }
});
function escBusy() { return document.getElementById('cardInfo').classList.contains('show') || infoRevealing() || inspectInfo >= 0 || inspectLegend || inspectIdx >= 0 || !!G.pending; }   // ESC 로 먼저 닫을 것이 있나 (없으면 ESC 는 설정 창을 엶, menu.js)
window.addEventListener('keydown', function (e) {
  if (curScreen !== 'game') return;
  if (e.key === 'Escape' && document.getElementById('cardInfo').classList.contains('show')) { document.getElementById('cardInfo').classList.remove('show'); return; }
  if (e.key === 'Escape') { if (infoRevealing() || inspectInfo >= 0) { infoReveal.t = 0; inspectInfo = -1; } else if (inspectLegend) { inspectLegend = false; hideLegendHint(); } else if (inspectIdx >= 0) inspectIdx = -1; else if (G.pending) cancelMode(); }
  else if (e.key === 'v' || e.key === 'V') setTopView(topGoal < 0.5);
});
document.getElementById('again').addEventListener('click', function () { $('banner').style.display = 'none'; restartGame(); });
