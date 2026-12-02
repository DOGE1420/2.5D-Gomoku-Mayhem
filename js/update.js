/* 앱 업데이트 알림 — 앱(Android · PC)에서 릴리스에 더 새 빌드가 있으면 묻고, 예를 누르면 내려받음 */
'use strict';
(function () {
  var B = window.APP_BUILD, D = window.desktop;
  if (!B || !B.v) return;
  var tag, name;
  if (window.Capacitor) { tag = 'apk'; name = 'gomoku-mayhem.apk'; }
  else if (D) { tag = 'pc'; name = D.platform === 'win32' ? 'GomokuMayhem.exe' : 'GomokuMayhem-mac-' + (D.arch === 'arm64' ? 'arm64' : 'x64') + '.zip'; }
  else return;

  var box = document.getElementById('updBox'), q = document.getElementById('updQ'),
      yes = document.getElementById('updYes'), no = document.getElementById('updNo');
  function close() { box.classList.remove('show'); }

  function ask(url, v) {
    q.textContent = t('upd.ask'); yes.textContent = t('upd.go'); no.textContent = t('upd.later');
    yes.style.display = no.style.display = '';
    no.onclick = close;
    yes.onclick = function () {
      if (!D) { close(); location.href = url; return; }   // Android: 브라우저가 APK 를 내려받음
      yes.style.display = no.style.display = 'none';
      q.textContent = t('upd.dl', { p: 0 });
      D.download(url, v, function (p) { q.textContent = t('upd.dl', { p: p }); }).then(function (ok) {
        q.textContent = t(ok ? 'upd.done' : 'upd.fail');
        no.textContent = t('upd.ok'); no.style.display = '';
      });
    };
    box.classList.add('show');
  }

  var last = 0, asked = false;
  function check() {
    if (asked || Date.now() - last < 60000) return;
    last = Date.now();
    fetch('https://api.github.com/repos/DOGE1420/2.5D-Gomoku-Mayhem/releases/tags/' + tag, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rel) {
        if (!rel) return;
        var a = rel.assets.filter(function (x) { return x.name === name; })[0];
        var m = a && /build (\d+)/.exec(a.label || '');
        if (m && +m[1] > +B.v && !asked) { asked = true; ask(a.browser_download_url, m[1]); }
      }).catch(function () {});
  }
  setTimeout(check, 3000);
  // 앱을 다시 열거나 돌아올 때도 확인 (폰은 앱이 꺼지지 않고 백그라운드에 남아 있음)
  document.addEventListener('visibilitychange', function () { if (!document.hidden) check(); });
  window.addEventListener('focus', check);
})();
