/* 증강 오목 3D 프로토타입 — 시작 · 초기화 · 메인 루프
 * 규칙은 js/rules.js(엔진), 화면은 setup/scene/stones/fx/audio/card-art/hand/board3d/draft-alk/flow/maps 가 담당.
 * (모두 같은 전역 공간을 쓰는 일반 스크립트라서 index.html 의 불러오는 순서가 중요함)
 */
'use strict';

/* ---------------- 초기화 ---------------- */
// opts 가 없으면 기본 시작: 전설 카드 고르기 + 무작위 시작 능력 (테스트는 reset({}) 로 바로 시작)
function reset(opts) {
  for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) { if (meshes[r][c]) scene.remove(meshes[r][c]); meshes[r][c] = null; }
  if (alkUI) alkUI.meshes.forEach(function (m) { if (m) scene.remove(m); });
  Object.keys(giantMeshes).forEach(function (k) { scene.remove(giantMeshes[k]); }); giantMeshes = {};
  if (typeof histReset === 'function') histReset();
  G = Rules.create(opts === undefined || (opts && opts.type) ? { legends: true, ability: 'random', risk: 'random', map: 'random' } : opts); anims.length = 0; busy = 0; tradeFirst = null; alkUI = null; alkAcc = 0;
  closeDraftUI(); aimBand.visible = aimDir.visible = false;
  elBanner.style.display = 'none'; setTopView(false, true); clearPlayed(); clearBurns();
  applyThemeFor(G.map);
  hideLegendHint(); hideDraftCaption(); pendingCounterSnap = null; inspectLegend = false;
  ['counterBox', 'choiceBox', 'slotBox'].forEach(function (id) { document.getElementById(id).classList.remove('show'); });
  handDirty = false; inspectIdx = -1; syncAll(); rebuildHand(); infoReveal.t = 0; rebuildInfo();
  runEvents(Rules.drain(G));                                // 시작: 전설 카드 고르기 · 시작 능력 표시
}

/* ---------------- 루프 ---------------- */
function resize() {
  var w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h); camera.aspect = w / h;
  // 세로 화면(모바일): 시야각을 넓히고 카메라를 조금 뒤로 — 판 전체가 폭에 들어오게
  camDist = camera.aspect < 1.5 ? Math.min(1.9, 1.5 / camera.aspect) : 1;
  camera.fov = camera.aspect < 1.2 ? 62 : 45;
  camera.updateProjectionMatrix();
  // 직부감: 패는 숨기므로 판(17칸 폭)이 화면 86% 높이·94% 폭 안에 들어오는 높이
  var th = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  topH = Math.max((17 / 0.86) / (2 * th), (17 / 0.94) / (2 * th * camera.aspect));
  if (IS_TOUCH) topH = Math.max((15.6 / 0.86) / (2 * th), (15.6 / 0.98) / (2 * th * camera.aspect));   // 폰·태블릿: 판 테두리는 조금 잘라도 칸이 크게 보이게
  topDz = -0.025 * 2 * topH * th;     // 위쪽 안내 문구를 피해 살짝 아래로
}
window.addEventListener('resize', resize);

var clock = new THREE.Clock(), time = 0;
var focusT = 0, alkT = 0, alkCam = { x: 0, z: 0 }, Y_UP = new THREE.Vector3(0, 1, 0), lookDir = new THREE.Vector3(), lookRight = new THREE.Vector3();
function frame() {
  var dt = Math.min(0.05, clock.getDelta()); time += dt;
  stepAnims(dt); stepRoom(dt); zoneGas.step(dt); botTick(dt); stepParticles(dt); stepCards(dt); stepTotems(dt); stepCardFx(dt); stepEnemy(dt); stepDialog(dt); stepBurns(dt); if (typeof stepTut === 'function') stepTut(dt); placeToast();

  // 촛불 일렁임
  candles.forEach(function (c) {
    var fl = 1 + Math.sin(time * 13 + c.phase) * 0.06 + Math.sin(time * 31 + 1.7 + c.phase) * 0.05 + (Math.random() - 0.5) * 0.05;
    c.light.intensity = c.off ? 0 : candleBase * c.k * fl; c.flame.scale.set(1, 1.8 * fl, 1);
    c.light.position.x = c.x + Math.sin(time * 5 + c.phase) * 0.06;
  });
  stars.material.opacity = starBase + Math.sin(time * 1.3) * 0.08; stepPrecip(dt);

  // 카메라: 앉은 시점(마우스 시차) ↔ 직부감 부드럽게 전환
  topT += (topGoal - topT) * (1 - Math.pow(0.002, dt));
  if (Math.abs(topGoal - topT) < 0.0008) topT = topGoal;
  parX += (mouseN.x * 0.9 - parX) * 0.06; parY += (mouseN.y * 0.5 - parY) * 0.06;
  var k = 1 - topT;
  camera.position.set(
    (CAM_BASE.x * camDist + parX * k) * k,
    (CAM_BASE.y * camDist + parY * k) * k + topH * topT,
    (CAM_BASE.z * camDist) * k + topDz * topT);
  camera.up.set(0, k, -topT).normalize();
  if (camShake > 0) { camera.position.x += (Math.random() - 0.5) * camShake * 0.35; camera.position.y += (Math.random() - 0.5) * camShake * 0.25; camShake = Math.max(0, camShake - dt * 2.2); }
  var lx = CAM_LOOK.x * k, ly = CAM_LOOK.y * k, lz = CAM_LOOK.z * k + topDz * topT;
  // 둘러보기: 끌어서 돌린 만큼 바라보는 방향을 좌우(yaw)·위아래(pitch)로 돌림 (직부감으로 갈수록 효과가 사라짐)
  var ease = 1 - Math.pow(0.0008, dt);
  look.yaw += (look.ty - look.yaw) * ease; look.pitch += (look.tp - look.pitch) * ease;
  if (k > 0.001 && (Math.abs(look.yaw) > 1e-4 || Math.abs(look.pitch) > 1e-4)) {
    lookDir.set(lx - camera.position.x, ly - camera.position.y, lz - camera.position.z).applyAxisAngle(Y_UP, look.yaw * k);
    lookRight.crossVectors(lookDir, Y_UP).normalize();
    lookDir.applyAxisAngle(lookRight, look.pitch * k);
    lx = camera.position.x + lookDir.x; ly = camera.position.y + lookDir.y; lz = camera.position.z + lookDir.z;
  }
  // 알까기: 쏠 돌 뒤쪽 낮은 곳으로 카메라가 물러나 돌 너머를 바라봄 (끌어 당기면 앞으로 날아감)
  alkT += (((G && G.alk && alkUI) ? 1 : 0) - alkT) * (1 - Math.pow(0.004, dt));
  if (G && G.alk && G.alk.phase === 'aim') { var as = G.alk.stones[G.alk.newIndex]; if (as) { alkCam.x = as.x; alkCam.z = as.z; } }
  if (alkT > 0.001) {
    var ae = alkT * alkT * (3 - 2 * alkT), cx = alkCam.x * 0.85, cz = alkCam.z + 7;
    camera.position.x += (cx - camera.position.x) * ae; camera.position.y += (14 - camera.position.y) * ae; camera.position.z += (cz - camera.position.z) * ae;
    lx += (alkCam.x - lx) * ae; ly += (0 - ly) * ae; lz += (alkCam.z - 4 - lz) * ae;
    camera.up.lerp(Y_UP, ae).normalize();
  }
  // 캠페인: 대사 · 로봇의 카드 사용 때 화면이 뒤로 물러나 맞은편 로봇이 보이게 (내가 카드를 고를 때는 시점 그대로)
  var fGoal = (gameMode === 'campaign' && enemy.root && enemy.root.visible && (dlgOpen() || enemy.focusUntil > performance.now())) ? 1 : 0;
  focusT += (fGoal - focusT) * (1 - Math.pow(0.01, dt));
  if (focusT > 0.001) {
    var fe = focusT * focusT * (3 - 2 * focusT);
    camera.position.x += (0 - camera.position.x) * fe; camera.position.y += (10.5 - camera.position.y) * fe; camera.position.z += (27 - camera.position.z) * fe;
    lx += (0 - lx) * fe; ly += (3.2 - ly) * fe; lz += (-12 - lz) * fe;
    camera.up.lerp(Y_UP, fe).normalize();
  }
  camera.lookAt(lx, ly, lz);
  if (scene.fog) { scene.fog.near = fogBase.near + 30 * topT; scene.fog.far = fogBase.far + 70 * topT; }

  // 고스트 / 링 표시
  ghost.visible = false; ring.visible = false; ring2.visible = false;
  if (!G.gameOver && humanTurn() && hoverCell && hoverCard < 0 && topT > 0.85 && inspectIdx < 0 && !draftMeshes.length && !G.alk && busy === 0) {
    var rr = hoverCell[1], cc = hoverCell[0], hp = cellAt(rr, cc);
    if (G.pending) {
      if (Rules.isValidTarget(G, rr, cc)) { ring.visible = true; ring.position.set(hp.x, 0.05, hp.z); ring.material.color.set(PEND_COLOR[G.pending.type] || 0xffd27a); }
    } else if (Rules.canPlace(G, rr, cc)) { ghost.visible = true; ghost.position.copy(hp); ghost.material.color.set(G.current === BLACK ? 0x17130f : 0xece4d2); }
  }
  syncChainZone();
  obeliskPreview(G.pending && G.pending.type === 'sacrifice' && G.pending.stage === 'line' && G.pending.anchor && hoverCell && topT > 0.85 && busy === 0 ? { r: hoverCell[1], c: hoverCell[0] } : null);
  if (tradeFirst && G.pending) { var tp = cellAt(tradeFirst.r, tradeFirst.c); ring2.visible = true; ring2.position.set(tp.x, 0.055, tp.z); }
  spinners.forEach(function (bl) { bl.rotation.y += dt * 2.4; });
  if (G.alk && G.alk.phase === 'sim' && busy === 0) {                       // 알까기 물리 (60Hz 고정 간격)
    alkAcc += dt; var steps = Math.min(10, Math.floor(alkAcc * 60)); alkAcc -= steps / 60;
    for (var si = 0; si < steps; si++) {
      if (Rules.alkTick(G)) { runEvents(Rules.drain(G)); break; }
      updateAlkMeshes();
    }
  }
  perfTick();                                                              // 화질 자동 조절 · 그림자 갱신 (js/perf.js)
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// 테스트/디버그용 접근
window.__game = { showScreen: showScreen, startLocal: startLocal, startTutorial: startTutorial, tut: function () { return tut; }, screen: function () { return curScreen; }, onLegendClick: onLegendClick, answerCounter: answerCounterUI, onReroll: onRerollClick, get G() { return G; }, get S() { return S; }, Rules: Rules, onCardClick: onCardClick, onCell: onCell, onDraftClick: onDraftClick, cancelMode: cancelMode, sync: function () { syncAll(); rebuildHand(); }, runEvents: runEvents, setTopView: setTopView, view: function () { return topT; }, inspect: function () { return inspectIdx; }, played: function () { return playedMesh ? playedMesh.userData.id : null; }, cardCanvas: function (id) { return cardTexture(id).image; }, reset: reset, busy: function () { return busy; }, draftOpen: function () { return draftMeshes.length; }, meshGrid: function () { return meshes.map(function (row) { return row.map(function (m) { return !m ? 0 : m.userData.kind === 'wall' ? 3 : m.userData.color; }); }); }, markers: function () { return markerGroup.children.length; }, alkUI: function () { return alkUI; } };

resize(); frame();
buildMapSelect();
var fontReady = (document.fonts && document.fonts.load) ? Promise.all([document.fonts.load('40px GameFont', '가나다 연속 착수'), document.fonts.load('21px GameFont', '공격 턴 유지')]).catch(function () {}) : Promise.resolve();
Promise.all([loadCardAssets(), applyMap(getMaps()[curMapIdx]), fontReady]).then(function () {
  texCache = {}; reset({}); showAssetNotice(); applyStaticI18n(); showScreen('menu');
});
