/* 성능 — 화질 자동 조절 (느린 컴퓨터·휴대폰에서 끊기지 않게)
 * 시작할 때 기기 성능(그래픽 칩 · 메모리 · 휴대폰 여부)을 보고 첫 단계를 고르고, 그래도 게임이 눈에 띄게 느리면(한 장면에 25ms 넘게 걸림) 한 단계씩 더 낮춤.
 * 이 기기에서 낮춘 단계는 기억해 두었다가 다음에 켤 때 거기서 시작.
 *   0: 화면 해상도 최대 2배 · 그림자 매 장면  (원래 화질)
 *   1: 해상도 최대 1.5배
 *   2: 해상도 최대 1.25배 · 그림자는 두 장면에 한 번 새로 그림
 *   3: 해상도 1배 · 그림자 지도 크기 절반
 * 낮췄는데도 빨라지지 않으면(예: 브라우저가 초당 30장으로 묶어 둔 경우) 원래 단계로 되돌리고 더는 바꾸지 않음.
 * 주소 끝에 ?quality=0~3 을 붙이면 그 단계로 고정 (시험용). 설정 창에서 고른 단계도 고정 (PERF.choose, 자동으로 되돌릴 수 있음).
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

  /* 시작할 때 기기 성능을 보고 첫 단계를 고름 — 그래픽 칩 이름 · 메모리 · CPU 코어 수 · 휴대폰 여부
   * (브라우저가 알려 주는 만큼만 봄. 모르는 기기는 높은 단계로 시작하고, 실제로 느리면 아래 자동 조절이 낮춤) */
  var gpu = '';
  try {
    var gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
  } catch (e) {}
  var mem = navigator.deviceMemory || 0, cores = navigator.hardwareConcurrency || 0;
  function detect() {
    var g = gpu.toLowerCase();
    var soft = /swiftshader|llvmpipe|software|basic render/.test(g);                                           // 그래픽 카드 없이 CPU 로 그림
    var weakMobile = /mali-[t4]|mali-g[57]\d\b|adreno \(tm\) [1-5]\d\d|adreno [1-5]\d\d|powervr|videocore/.test(g);   // 보급형 폰 칩
    var oldIntel = /intel.*hd graphics( [2-5]\d{2,3})?\b(?! 6)|intel.*gma/.test(g) && !/uhd|iris|hd graphics 6/.test(g);
    var igpu = /intel|uhd|iris|radeon\(tm\) graphics|vega \d+ graphics/.test(g) && !/arc/.test(g);            // 내장 그래픽
    if (soft || (mem && mem <= 2) || (cores && cores <= 2)) return 3;
    if (mobile) return weakMobile || (mem && mem <= 4) ? 3 : (mem >= 8 ? 1 : 2);   // 고급 폰(메모리 8GB 이상)은 한 단계 높게
    if (oldIntel || (mem && mem <= 4)) return 2;
    if (igpu) return 1;
    return 0;                                                                                                  // 외장 그래픽 · Apple 칩 · 모르는 기기
  }
  var KEY = 'gomoku.perf.' + gpu, saved = -1;
  try { var sv = localStorage.getItem(KEY); if (sv != null) saved = +sv; } catch (e) {}
  var detected = detect(), CHOICE_KEY = 'gomoku.quality', choice = -1;   // choice: 설정 창에서 직접 고른 단계 (-1 = 자동)
  try { var cv = localStorage.getItem(CHOICE_KEY); if (cv != null && +cv >= 0 && +cv < LEVELS.length) choice = +cv; } catch (e) {}
  if (forced < 0 && choice >= 0) forced = choice;
  var P = {
    mobile: mobile, gpu: gpu, detected: detected, choice: choice,
    level: forced >= 0 ? forced : Math.max(detected, saved),          // 지난번에 이 기기에서 더 낮췄다면 거기서 시작
    locked: forced >= 0,
    frame: 0,
    count: LEVELS.length
  };
  function remember() { if (forced < 0) try { localStorage.setItem(KEY, String(P.level)); } catch (e) {} }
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
    if (window.console) console.info('[perf] quality level ' + P.level + ' (detected ' + detected + ', gpu: ' + gpu + ')');
  }
  P.choose = function (lv) {                                  // 설정 창: lv = 0~3 이면 그 단계로 고정, -1 이면 자동으로
    P.choice = lv; samples.length = 0; prev = null;
    try { if (lv >= 0) localStorage.setItem(CHOICE_KEY, String(lv)); else localStorage.removeItem(CHOICE_KEY); } catch (e) {}
    if (lv >= 0) { forced = lv; P.locked = true; P.set(lv); }
    else { forced = -1; P.locked = false; P.set(detected); }
  };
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
      if (med > prev.med * 0.9) { P.level = prev.level; P.locked = true; apply(); remember(); return; }   // 그대로면 되돌리고 멈춤
      prev = null;
    }
    if (med > SLOW) {
      if (P.level >= LEVELS.length - 1) { P.locked = true; return; }
      prev = { level: P.level, med: med }; P.set(P.level + 1); remember();
    }
  };
  apply();
  return P;
})();
function perfTick() { PERF.tick(); }
