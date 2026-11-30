/* 사용한 카드 기록 — 오른쪽 위 카드 버튼으로 여는 옆 창.
 * 줄에 마우스를 올리면 옆에 카드가 크게 보이고, 누르면(폰: 탭) 화면 가운데에 카드가 크게 뜸.
 * 봇이 숨겨 쓴 함정·봉쇄는 발동하기 전까지 뒷면으로 보임. */
'use strict';

var histLog = [], histImgs = {};

function histImg(id) {                                     // 카드 그림 (언어별로 한 번만 만듦)
  var k = id ? lang + ':' + id : '__back';
  if (!histImgs[k]) histImgs[k] = (id ? cardTexture(id) : cardBackTexture()).image.toDataURL('image/png');
  return histImgs[k];
}
function histReset() { histLog = []; histRender(); }
function histOnEvent(e) {
  if (e.t === 'spend' || e.t === 'legend') {
    histLog.push({ id: e.id, p: e.p, hidden: e.t === 'spend' && !!botColor && e.p === botColor && HIDDEN_CARDS.indexOf(e.id) >= 0 });
  } else if (e.t === 'trapHit' || e.t === 'blocked') {      // 숨긴 카드가 발동하면 공개
    var id = e.t === 'trapHit' ? 'trap' : 'blockade', owner = e.t === 'trapHit' ? e.owner : Rules.other(e.p);
    for (var i = 0; i < histLog.length; i++) if (histLog[i].hidden && histLog[i].id === id && histLog[i].p === owner) { histLog[i].hidden = false; break; }
  } else return;
  histRender();
}
function histRender() {
  var list = $('historyList'); if (!list) return;
  $('historyCount').textContent = histLog.length ? histLog.length : '';
  if (!histLog.length) { list.innerHTML = '<div class="hempty">' + H(t('history.empty')) + '</div>'; return; }
  list.innerHTML = histLog.map(function (o, i) {
    var name = o.hidden ? '?' : cardText(o.id).name;
    return '<button class="hrow" data-i="' + i + '"><img src="' + histImg(o.hidden ? null : o.id) + '" alt=""><span class="hwho">' + ico(o.p === Rules.BLACK ? 'black' : 'white') + '</span><span class="hname">' + name + '</span></button>';
  }).reverse().join('');                                    // 최근 것이 위
}
function histSrc(btn) { var o = histLog[+btn.dataset.i]; return histImg(o && !o.hidden ? o.id : null); }

function historyOpen() { return $('historyPanel').classList.contains('show'); }
function openHistory() {
  if (historyOpen()) return;
  if (typeof closeSettings === 'function') closeSettings();
  histRender();
  $('historyPanel').classList.add('show'); $('historyShade').classList.add('show');
  if (typeof look !== 'undefined') look.down = null;
  if (typeof hoverCard !== 'undefined') { hoverCard = -1; hoverInfo = -1; hoverCell = null; hoverTable = false; }
}
function closeHistory() {
  closePeek(); hideHover();
  if (!historyOpen()) return;
  $('historyPanel').classList.remove('show'); $('historyShade').classList.remove('show');
  if (document.activeElement && $('historyPanel').contains(document.activeElement)) document.activeElement.blur();
}
function peekOpen() { return $('cardPeek').classList.contains('show'); }
function closePeek() { $('cardPeek').classList.remove('show'); }
function hideHover() { $('cardHover').classList.remove('show'); }

$('historyBtn').addEventListener('click', function (e) { e.stopPropagation(); if (historyOpen()) closeHistory(); else openHistory(); });
$('historyClose').addEventListener('click', closeHistory);
$('historyPanel').addEventListener('click', function (e) {
  e.stopPropagation();
  var b = e.target.closest('.hrow'); if (!b) return;
  hideHover(); $('cardPeekImg').src = histSrc(b); $('cardPeek').classList.add('show'); sfx('card');
});
$('historyList').addEventListener('pointerover', function (e) {   // 마우스: 올려 두면 옆에 크게
  if (e.pointerType !== 'mouse') return;
  var b = e.target.closest('.hrow'); if (!b) return;
  var hv = $('cardHover'), r = b.getBoundingClientRect(), pr = $('historyPanel').getBoundingClientRect();
  var h = Math.min(window.innerHeight * 0.62, 460), w = h * 2 / 3;
  if (pr.left - w - 24 < 0) return;                            // 옆에 자리가 없으면 (좁은 화면) 누를 때만
  hv.src = histSrc(b); hv.style.height = h + 'px';
  hv.style.left = (pr.left - w - 18) + 'px';
  hv.style.top = Math.max(12, Math.min(window.innerHeight - h - 12, r.top + r.height / 2 - h / 2)) + 'px';
  hv.classList.add('show');
});
$('historyList').addEventListener('pointerleave', hideHover);
$('cardPeek').addEventListener('click', function (e) { e.stopPropagation(); closePeek(); });
$('historyShade').addEventListener('click', function (e) { e.stopPropagation(); closeHistory(); });
['pointerdown', 'pointermove', 'wheel', 'touchstart'].forEach(function (k) {   // 뒤의 판으로 입력이 새지 않게
  ['historyShade', 'historyPanel', 'cardPeek'].forEach(function (id) { $(id).addEventListener(k, function (e) { e.stopPropagation(); }, { passive: true }); });
});
window.addEventListener('keydown', function (e) {                // ESC: 큰 카드 → 기록 창 순서로 닫음
  if (e.key !== 'Escape' || e.repeat || !historyOpen()) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (peekOpen()) closePeek(); else closeHistory();
}, true);
window.addEventListener('keydown', function (e) { if (historyOpen() && e.key !== 'Tab') e.stopImmediatePropagation(); }, true);
