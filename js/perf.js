/* 성능 — 화질 자동 조절 (느린 컴퓨터·휴대폰에서 끊기지 않게)
 * 처음엔 지금까지와 똑같은 최고 화질로 시작하고, 게임이 눈에 띄게 느릴 때(한 장면에 25ms 넘게 걸림)만 한 단계씩 낮춤.
 *   0: 화면 해상도 최대 2배 · 그림자 매 장면  (원래 화질)
 *   1: 해상도 최대 1.5배
 *   2: 해상도 최대 1.25배 · 그림자는 두 장면에 한 번 새로 그림
 *   3: 해상도 1배 · 그림자 지도 크기 절반
 * 낮췄는데도 빨라지지 않으면(예: 브라우저가 초당 30장으로 묶어 둔 경우) 원래 단계로 되돌리고 더는 바꾸지 않음.
 * 주소 끝에 ?quality=0~3 을 붙이면 그 단계로 고정 (시험용).
 * scene.js 다음, room.js 앞에서 불러옴. 매 장면 perfTick() 을 main.js 의 frame() 에서 부름. */
'use strict';

var PERF = (function () {
  var mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (window.matchMedia && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900);
  var LEVELS = [
    { pr: 2, shadowEvery: 1, smallShadow: false },
    { pr: 1.5, shadowEvery: 1, smallShadow: false },
    { pr: 1.25, shadowEvery: 2, smallShadow: false },
    { pr: 1, shadowEvery: 2, smallShadow: true }
  ];
  var m = /[?&]quality=(\d)/.exec(location.search), forced = m ? Math.min(LEVELS.length - 1, +m[1]) : -1;
  var P = {
    mobile: mobile,
    level: forced >= 0 ? forced : (mobile ? 1 : 0),
    locked: forced >= 0,
    frame: 0
  };
  var samples = [], last = 0, prev = null, WINDOW = 90, SLOW = 25;   // 90장면마다 가운데값으로 판단, 25ms(초당 40장)보다 느리면 낮춤

  renderer.shadowMap.autoUpdate = false;     // 그림자는 perfTick 이 언제 새로 그릴지 정함
  function shadowLights() { var a = [spot]; candles.forEach(function (c) { if (c.light.castShadow) a.push(c.light); }); return a; }
  function apply() {
    var L = LEVELS[P.level];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, L.pr));
    shadowLights().forEach(function (l) {
      if (!l.userData.fullShadow) l.userData.fullShadow = l.shadow.mapSize.x;
      var want = L.smallShadow ? l.userData.fullShadow / 2 : l.userData.fullShadow;
      if (l.shadow.mapSize.x !== want) {
        l.shadow.mapSize.set(want, want);
        if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; }   // 다음 장면에서 새 크기로 다시 만듦
      }
    });
    if (window.console) console.info('[perf] quality level ' + P.level);
  }
  P.set = function (lv) { P.level = Math.max(0, Math.min(LEVELS.length - 1, lv)); apply(); };
  P.tick = function () {
    P.frame++;
    renderer.shadowMap.needsUpdate = P.frame % LEVELS[P.level].shadowEvery === 0;
    var now = performance.now(), dt = now - last; last = now;
    if (P.locked || document.hidden) return;
    var ld = document.getElementById('loading');
    if (ld && !ld.classList.contains('hide')) { samples.length = 0; return; }     // 불러오는 동안은 재지 않음
    if (dt <= 0 || dt > 250) return;                                              // 탭 전환 등으로 멈췄던 장면은 빼고
    samples.push(dt);
    if (samples.length < WINDOW) return;
    var med = samples.sort(function (a, b) { return a - b; })[WINDOW >> 1]; samples.length = 0;
    if (prev) {                                                                   // 방금 낮춘 효과가 있었나?
      if (med > prev.med * 0.9) { P.level = prev.level; P.locked = true; apply(); return; }   // 그대로면 되돌리고 멈춤
      prev = null;
    }
    if (med > SLOW) {
      if (P.level >= LEVELS.length - 1) { P.locked = true; return; }
      prev = { level: P.level, med: med }; P.set(P.level + 1);
    }
  };
  apply();
  return P;
})();
function perfTick() { PERF.tick(); }
