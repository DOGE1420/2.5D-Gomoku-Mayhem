/* 오두막 방 — 판 주변을 둘러싼 어두운 방 (벽 · 바닥 · 테이블 · 의자 · 쇠사슬 문 · 괘종시계 · 책장 · 금고 · 서랍장 · 규칙서 · 세계 지도)
 * 도구 없이 기본 도형과 캔버스 그림으로 만든 장면. js/config.js 의 맵에 room: true 를 주면 그 맵에서 나타남 (기본: 평원).
 * 좌표: 테이블 윗면 y = -0.6, 바닥 y = -18, 뒤쪽 벽 z = -32, 좌우 벽 x = ±26. 카메라는 +z 쪽에서 바라봄.
 */
'use strict';

var roomGroup = new THREE.Group(); roomGroup.visible = false; scene.add(roomGroup);
var roomLight = new THREE.PointLight(0xff9a50, 0, 80, 1.2); roomLight.position.set(0, 14, -16); scene.add(roomLight);
var roomPendulum = null, roomT = 0;
(function buildRoom() {
  var FLOOR = -18, TOP = -0.6, BACK = -32, SIDE = 26;
  function canvas(w, h, fn) { var c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; }
  function std(color, rough, map) { return new THREE.MeshStandardMaterial({ color: color, roughness: rough == null ? 0.9 : rough, map: map || null }); }
  var PART = 'struct';                                     // 'struct' = 방 구조물(벽·바닥·벽 소품: 오두막 모델이 오면 숨김), 'keep' = 게임 테이블·의자
  function add(mesh, x, y, z) { mesh.position.set(x, y, z); mesh.userData.roomPart = PART; roomGroup.add(mesh); return mesh; }
  function box(w, h, d, mat, x, y, z) { return add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), x, y, z); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  var wood = std(0x3a2616, 0.95), woodDark = std(0x241608, 0.95), woodLight = std(0x5a3d22, 0.9), iron = std(0x1a1a1c, 0.5), brass = std(0x7a6030, 0.45), black = std(0x020202, 0.9);

  // 판자 무늬 (세로/가로)
  function planks(vertical, base, w, h) {
    return canvas(512, 512, function (g, W, H) {
      g.fillStyle = base; g.fillRect(0, 0, W, H);
      var n = 9, step = (vertical ? W : H) / n;
      for (var i = 0; i < n; i++) {
        g.fillStyle = 'rgba(' + (i % 2 ? '255,200,140' : '0,0,0') + ',' + (0.03 + Math.random() * 0.05) + ')';
        if (vertical) g.fillRect(i * step, 0, step, H); else g.fillRect(0, i * step, W, step);
        g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineWidth = 3; g.beginPath();
        if (vertical) { g.moveTo(i * step, 0); g.lineTo(i * step, H); } else { g.moveTo(0, i * step); g.lineTo(W, i * step); }
        g.stroke();
        for (var k = 0; k < 14; k++) {                       // 나뭇결
          g.strokeStyle = 'rgba(0,0,0,' + rnd(0.05, 0.2) + ')'; g.lineWidth = rnd(0.6, 2); g.beginPath();
          var o = i * step + rnd(2, step - 2), s = rnd(0, 480);
          if (vertical) { g.moveTo(o, s); g.lineTo(o + rnd(-3, 3), s + rnd(20, 90)); } else { g.moveTo(s, o); g.lineTo(s + rnd(20, 90), o + rnd(-3, 3)); }
          g.stroke();
        }
      }
    });
  }
  function repeat(tex, x, y) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(x, y); return tex; }

  /* ---- 바닥 · 벽 ---- */
  var floor = add(new THREE.Mesh(new THREE.PlaneGeometry(80, 80), std(0xffffff, 0.95, repeat(planks(false, '#2c1c0f'), 4, 4))), 0, FLOOR, -4); floor.rotation.x = -Math.PI / 2;
  var back = add(new THREE.Mesh(new THREE.PlaneGeometry(SIDE * 2, 44), std(0xffffff, 0.95, repeat(planks(false, '#33200f'), 3, 3))), 0, FLOOR + 22, BACK);
  var wl = add(new THREE.Mesh(new THREE.PlaneGeometry(80, 44), std(0xffffff, 0.95, repeat(planks(false, '#2e1c0d'), 4, 3))), -SIDE, FLOOR + 22, -4); wl.rotation.y = Math.PI / 2;
  var wr = add(new THREE.Mesh(new THREE.PlaneGeometry(80, 44), std(0xffffff, 0.95, repeat(planks(false, '#2e1c0d'), 4, 3))), SIDE, FLOOR + 22, -4); wr.rotation.y = -Math.PI / 2;
  [-SIDE + 0.6, SIDE - 0.6].forEach(function (x) { box(1.6, 44, 1.6, woodDark, x, FLOOR + 22, BACK + 0.8); });      // 모서리 기둥
  box(SIDE * 2, 1.4, 1.6, woodDark, 0, FLOOR + 0.7, BACK + 0.8);                                                     // 걸레받이
  box(1.6, 44, 1.6, woodDark, -11, FLOOR + 22, BACK + 0.8);                                                           // 가운데 기둥
  // 판자로 막은 벽 (비스듬한 널빤지)
  [[-15.5, 4, 0.5], [-15.5, -1, -0.45], [-15.5, 9, -0.3]].forEach(function (p) { var b = box(13, 1.5, 0.5, woodLight, p[0], p[1], BACK + 0.4); b.rotation.z = p[2]; });

  /* ---- 테이블 · 의자 ---- */
  PART = 'keep';
  box(40, 1.4, 28, std(0xffffff, 0.9, repeat(planks(false, '#4a301c'), 1, 1)), 0, TOP - 0.7, 0).userData.desk = true;   // desk = GLB 책상이 오면 숨기는 코드 책상
  [[-18, -12], [18, -12], [-18, 12], [18, 12]].forEach(function (p) { box(2, TOP - 1.4 - FLOOR, 2, woodDark, p[0], (TOP - 1.4 + FLOOR) / 2, p[1]).userData.desk = true; });
  box(34, 0.8, 1, woodDark, 0, FLOOR + 5, 12).userData.desk = true; box(34, 0.8, 1, woodDark, 0, FLOOR + 5, -12).userData.desk = true;
  // 맞은편 안락의자 (까만 윤곽)
  var cz = -24, cx = 4, seat = FLOOR + 8.5;
  box(7, 1.4, 7, black, cx, seat, cz);
  box(7, 11, 1.4, black, cx, seat + 6.2, cz - 3.5);
  box(1.5, 4, 6.4, black, cx - 3.6, seat + 2.6, cz); box(1.5, 4, 6.4, black, cx + 3.6, seat + 2.6, cz);
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) { box(1, 7.8, 1, black, cx + p[0] * 3.1, FLOOR + 3.9, cz + p[1] * 3.1); });
  var wingL = box(1.8, 6, 2.4, black, cx - 3.6, seat + 9, cz - 3), wingR = box(1.8, 6, 2.4, black, cx + 3.6, seat + 9, cz - 3); wingL.rotation.y = 0.35; wingR.rotation.y = -0.35;

  // 테이블 위: 종 · 카드 몇 장 · 열쇠
  var bell = add(new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10, 0, 6.283, 0, 1.5), brass), -13, TOP + 0.9, 8); bell.scale.set(1, 1.2, 1);
  add(new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.2, 16), brass), -13, TOP + 0.1, 8);
  var cardBack = canvas(64, 96, function (g, W, H) { g.fillStyle = '#9b8458'; g.fillRect(0, 0, W, H); g.strokeStyle = '#4a3a1c'; g.lineWidth = 3; g.strokeRect(5, 5, W - 10, H - 10); g.beginPath(); g.arc(W / 2, H / 2, 14, 0, 7); g.stroke(); });
  for (var i = 0; i < 5; i++) { var c = add(new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.6), std(0xffffff, 0.9, cardBack)), 12 + rnd(-2, 3), TOP + 0.02 + i * 0.01, 9 + rnd(-1, 1.5)); c.rotation.x = -Math.PI / 2; c.rotation.z = rnd(-0.6, 0.6); }

  PART = 'struct';
  /* ---- 뒤쪽 벽: 세계 지도 · 메모 · 괘종시계 · 쇠사슬 문 ---- */
  var mapTex = canvas(512, 330, function (g, W, H) {
    g.fillStyle = '#b79a68'; g.fillRect(0, 0, W, H);
    for (var k = 0; k < 90; k++) { g.fillStyle = 'rgba(80,50,20,' + rnd(0.02, 0.07) + ')'; g.beginPath(); g.arc(rnd(0, W), rnd(0, H), rnd(10, 50), 0, 7); g.fill(); }
    g.fillStyle = '#5a4a2c';
    [[120, 120, 70, 50], [150, 220, 30, 60], [290, 110, 50, 45], [310, 190, 45, 60], [400, 120, 80, 50], [440, 230, 30, 20]].forEach(function (b) { g.beginPath(); g.ellipse(b[0], b[1], b[2], b[3], rnd(-0.4, 0.4), 0, 7); g.fill(); });
    g.strokeStyle = 'rgba(40,24,8,.8)'; g.lineWidth = 4; g.strokeRect(6, 6, W - 12, H - 12);
    g.beginPath(); g.arc(64, 262, 26, 0, 7); g.moveTo(64, 232); g.lineTo(64, 292); g.moveTo(34, 262); g.lineTo(94, 262); g.stroke();
  });
  var mapMesh = add(new THREE.Mesh(new THREE.PlaneGeometry(15, 9.7), std(0xffffff, 0.9, mapTex)), -19, FLOOR + 25, BACK + 0.05);
  [[-24, 20, -0.08], [-23.5, 15, 0.1], [-13.5, 21, 0.06]].forEach(function (p) { var n = add(new THREE.Mesh(new THREE.PlaneGeometry(3, 3.8), std(0xc8b88a, 0.9)), p[0], p[1], BACK + 0.06); n.rotation.z = p[2]; });
  // 괘종시계
  box(4.4, 10, 1.8, woodDark, -5, FLOOR + 22, BACK + 0.9);
  var face = canvas(128, 128, function (g, W) {
    g.fillStyle = '#d8c9a0'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.strokeStyle = '#2a1a0a'; g.lineWidth = 6; g.stroke();
    for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6; g.beginPath(); g.moveTo(64 + Math.sin(a) * 48, 64 - Math.cos(a) * 48); g.lineTo(64 + Math.sin(a) * 56, 64 - Math.cos(a) * 56); g.lineWidth = 4; g.stroke(); }
    g.lineWidth = 5; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 28); g.moveTo(64, 64); g.lineTo(88, 74); g.stroke();
  });
  add(new THREE.Mesh(new THREE.CircleGeometry(1.7, 24), std(0xffffff, 0.8, face)), -5, FLOOR + 25, BACK + 1.82);
  box(2.6, 4.4, 0.2, black, -5, FLOOR + 20.2, BACK + 1.82);
  roomPendulum = new THREE.Group(); roomPendulum.userData.roomPart = 'struct'; roomPendulum.position.set(-5, FLOOR + 21.8, BACK + 1.9); roomGroup.add(roomPendulum);
  var rod = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3, 0.1), brass); rod.position.y = -1.5; roomPendulum.add(rod);
  var bob = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 16), brass); bob.rotation.x = Math.PI / 2; bob.position.y = -3.1; roomPendulum.add(bob);
  // 쇠사슬로 잠긴 문
  var doorTex = canvas(256, 512, function (g, W, H) {
    g.fillStyle = '#2a190b'; g.fillRect(0, 0, W, H);
    for (var i = 0; i < 6; i++) { g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 4; g.beginPath(); g.moveTo(i * 43, 0); g.lineTo(i * 43, H); g.stroke(); }
    g.fillStyle = '#0e0a06'; for (var y = 40; y < H; y += 110) for (var x = 22; x < W; x += 43) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, 0, W, 14);
  });
  box(11.6, 20.6, 1, woodDark, 14, FLOOR + 10.3, BACK + 0.5);
  add(new THREE.Mesh(new THREE.PlaneGeometry(9.6, 19), std(0xffffff, 0.9, doorTex)), 14, FLOOR + 9.9, BACK + 1.02);
  box(9.6, 0.7, 0.3, iron, 14, FLOOR + 14, BACK + 1.2); box(9.6, 0.7, 0.3, iron, 14, FLOOR + 5, BACK + 1.2);
  [[34, 1], [-34, -1]].forEach(function (a) {                                            // X 자로 감긴 쇠사슬
    var ch = box(15, 0.55, 0.45, iron, 14, FLOOR + 9.5, BACK + 1.5); ch.rotation.z = a[0] * Math.PI / 180;
    for (var k = -6; k <= 6; k++) { var l = add(new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.1, 6, 10), iron), 14 + Math.cos(a[0] * Math.PI / 180) * k * 1.1, FLOOR + 9.5 + Math.sin(a[0] * Math.PI / 180) * k * 1.1, BACK + 1.75); l.rotation.z = a[0] * Math.PI / 180; l.rotation.x = k % 2 ? 1.4 : 0; }
  });
  box(1.9, 2.3, 1, brass, 14, FLOOR + 9.5, BACK + 2.2);                                    // 자물쇠
  var shackle = add(new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.15, 8, 14, Math.PI), iron), 14, FLOOR + 10.6, BACK + 2.2);

  /* ---- 오른쪽 벽: 선반(늑대 · 새장 · 책 · 병) · 서랍장 · 금고 ---- */
  var RZ = BACK + 6;
  box(1, 0.6, 12, woodLight, SIDE - 0.7, FLOOR + 22, RZ + 2); box(1, 0.6, 12, woodLight, SIDE - 0.7, FLOOR + 17, RZ + 2);
  for (var b = 0; b < 8; b++) { var h = rnd(2.2, 3.6), bk = box(0.9, h, 0.55, std([0x5a2a1a, 0x2a3a4a, 0x4a3a1a, 0x3a1a2a][b % 4], 0.8), SIDE - 1.1, FLOOR + 17.3 + h / 2, RZ + 2 + b * 0.62 - 1); bk.rotation.x = b === 7 ? 0.3 : 0; }
  for (var q = 0; q < 3; q++) add(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 1.8, 10), std(0x2a4a3a, 0.4)), SIDE - 1.2, FLOOR + 22.9, RZ + 5 + q * 1.1);
  var wolfM = std(0x6a5a48, 0.8);                                                         // 늑대 조각상
  box(2.8, 1.3, 1.1, wolfM, SIDE - 1.2, FLOOR + 23.4, RZ - 1.5); box(1, 1, 0.9, wolfM, SIDE - 1.2, FLOOR + 24.1, RZ - 0.4); [[-1, -.4], [1, -.4], [-1, .4], [1, .4]].forEach(function (p) { box(0.3, 0.8, 0.3, wolfM, SIDE - 1.2 + p[1], FLOOR + 22.8, RZ - 1.5 + p[0]); });
  var cage = add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 2.6, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0x8a7a50, wireframe: true })), SIDE - 1.5, FLOOR + 18.6, RZ + 6.5);
  box(11, 9, 6, woodDark, SIDE - 3.4, FLOOR + 4.5, RZ - 1);                                // 서랍장
  for (var d = 0; d < 3; d++) { box(0.3, 2.4, 5, woodLight, SIDE - 6.9, FLOOR + 2 + d * 2.8, RZ - 1); add(new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.1, 6, 10), brass), SIDE - 7.2, FLOOR + 2 + d * 2.8, RZ - 1); }
  box(8.5, 8.5, 8, iron, SIDE - 4.6, FLOOR + 4.25, RZ + 8);                                // 금고
  var dial = add(new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.2, 8, 20), brass), SIDE - 8.9, FLOOR + 5, RZ + 8); dial.rotation.y = Math.PI / 2;
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.4, 12), brass), SIDE - 8.9, FLOOR + 5, RZ + 8).rotation.z = Math.PI / 2;

  /* ---- 왼쪽 벽: 규칙서가 놓인 독서대 ---- */
  var LZ = -22;
  box(3.4, 8, 3.4, woodDark, -SIDE + 4, FLOOR + 4, LZ); box(5, 0.8, 5, woodLight, -SIDE + 4, FLOOR + 8.4, LZ);
  var bookTex = canvas(128, 96, function (g, W, H) { g.fillStyle = '#4a2a14'; g.fillRect(0, 0, W, H); g.strokeStyle = '#c8a860'; g.lineWidth = 3; g.strokeRect(8, 8, W - 16, H - 16); g.beginPath(); g.arc(W / 2, H / 2, 16, 0, 7); g.stroke(); });
  var rb = add(new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.7, 3.6), [std(0xd8c8a0), std(0xd8c8a0), std(0xffffff, 0.8, bookTex), std(0xd8c8a0), std(0xd8c8a0), std(0xd8c8a0)]), -SIDE + 4, FLOOR + 9.4, LZ); rb.rotation.z = -0.35;
  box(0.7, 2, 0.7, std(0xcfc3a0, 0.8), -SIDE + 2.8, FLOOR + 10.2, LZ + 2.6);               // 독서대 위 촛불
  add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffd08a })), -SIDE + 2.8, FLOOR + 11.4, LZ + 2.6);
})();

/* ---------- 3D 모델 (GLB): 방에 놓는 소품 · 방 전체 ----------
 * file 이 http(s) 주소면 어디서 열든 불러옴 (GitHub LFS 원본은 media.githubusercontent.com 주소로 바로 읽힘),
 * 상대 경로(assets/models/...)는 http(s) 로 열 때만 (file:// 더블클릭은 브라우저가 막음).
 * kind 'prop': size(높이)·at(바닥 가운데 위치)·rotY·lights(촛불 불빛)
 * kind 'room': 방 전체를 이 모델로 바꿈 — 코드로 만든 벽·바닥·소품은 숨기고 게임 테이블·의자만 남김.
 *   unit(모델 1m = 게임 몇 단위), floorY(모델 바닥 높이), center(방 가운데로 둘 메시 이름 규칙), rotY, offset(가운데에서 더 옮길 양, 게임 단위) */
var CABIN_URL = (window.Capacitor || location.protocol === 'app:') ? 'assets/models/Cabin.glb' : 'https://media.githubusercontent.com/media/DOGE1420/2.5D-Gomoku-Mayhem/main/assets/models/Cabin.glb';   // 통나무 오두막 원본 (LFS, 약 200MB)
var ROOM_MODELS = [
  { kind: 'room', file: CABIN_URL, unit: 20, floorY: 443.93, center: /^(House|Foundation)/, remove: /^(SM_Table_Small|simple_candle)/, rotY: Math.PI / 2, offset: [0, 0] },
  { kind: 'desk', file: 'assets/models/desk_candle.glb', top: [40, 28], topY: -0.6, floorY: -18 }   // 게임 책상: 탁자를 판 아래 책상 크기로 늘리고, 초 2개는 판 옆 촛불 자리에
];
var roomModelLights = [], roomModelProps = [], roomModelActive = false;
// 방 분위기: 어둡게 가라앉히고, 촛불·난롯불 주변만 따뜻하게. 벽·구석은 어렴풋이 보임
// hemi: 전체 밝기, warm/fill: 은은한 실내 불빛, fire: 난롯불 세기, fog: 아주 먼 곳만 살짝 어둠에 묻힘
var ROOM_MOOD = { hemi: 0.05, hemiSky: '#3a2c22', hemiGround: '#050302', warm: 0.1, fill: 0.03, fire: 1.5, fogColor: '#060403', fogNear: 110, fogFar: 560 };
function addCandleLights(obj) {                                   // 초 심지 위에 불꽃 · 불빛 (탁자 위 다른 촛불처럼 일렁임)
  obj.updateMatrixWorld(true);
  var made = [];
  obj.traverse(function (m) {
    if (!m.isMesh || !/candle/i.test(m.name + (m.material && m.material.name))) return;
    var b = new THREE.Box3().setFromObject(m), top = new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2);
    var flame = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffd08a }));
    flame.scale.set(1, 1.8, 1); flame.position.set(top.x, top.y + 0.22, top.z); roomGroup.add(flame);
    var light = new THREE.PointLight(0xffa550, 0.9, 34, 1.5); light.position.set(top.x, top.y + 0.6, top.z); roomGroup.add(light);
    var body = new THREE.Object3D(); roomGroup.add(body);
    var c = { body: body, flame: flame, light: light, x: top.x, phase: Math.random() * 6, k: 0.7 }; candles.push(c); made.push(c);
  });
  return made;
}
function useCabinRoom(holder) {                                  // 방을 오두막으로: 코드로 만든 구조물 숨김 · 안개를 멀리 · 실내 조명
  roomModelActive = true;
  roomGroup.children.forEach(function (o) { if (o.userData.roomPart === 'struct') o.visible = false; });
  roomModelProps.forEach(function (p) { if (p.spec.hideWithRoom) { p.holder.visible = false; p.candles.forEach(function (c) { c.flame.visible = c.light.visible = false; c.light.intensity = 0; c.k = 0; }); } });
  var warm = new THREE.PointLight(0xff9a50, ROOM_MOOD.warm, 400, 1); warm.position.set(0, 60, -60); roomGroup.add(warm);       // 실내를 은은히 밝히는 불빛
  var fill = new THREE.PointLight(0xffc89a, ROOM_MOOD.fill, 400, 1); fill.position.set(-60, 50, 50); roomGroup.add(fill);
  roomModelLights.push(warm, fill);
  // 난롯불: 난로(정면 왼쪽 안쪽) 근처에서 주황빛이 일렁임 — 촛불과 같은 흔들림 계산을 씀
  holder.updateMatrixWorld(true);
  var stove = null; holder.traverse(function (m) { if (!stove && m.isMesh && /xg4kedss/i.test(m.name)) stove = m; });
  var fp = new THREE.Vector3(-40, -6, -70);
  if (stove) { new THREE.Box3().setFromObject(stove).getCenter(fp); fp.y += 6; }
  var fire = new THREE.PointLight(0xff7a2a, 0, 130, 2); fire.position.copy(fp); roomGroup.add(fire);
  var fb = new THREE.Object3D(), ff = new THREE.Object3D(); roomGroup.add(fb); roomGroup.add(ff);
  candles.push({ body: fb, flame: ff, light: fire, x: fp.x, phase: 1.3, k: ROOM_MOOD.fire / 1.2 });
  applyRoomMood();
}
var RAW_BASE = 'https://raw.githubusercontent.com/DOGE1420/2.5D-Gomoku-Mayhem/main/';
// GLB 책상: 탁자 윗면을 spec.top(가로·세로) 크기로, 높이는 바닥(floorY)~윗면(topY)에 맞게 늘림. 코드로 만든 책상은 숨김
function useDeskModel(obj, spec) {
  obj.updateMatrixWorld(true);
  var tableMesh = null, candleMeshes = [];
  obj.traverse(function (m) { if (!m.isMesh) return; if (/candle/i.test(m.name + (m.material && m.material.name))) candleMeshes.push(m); else if (!tableMesh) tableMesh = m; });
  if (tableMesh) {
    var t = tableMesh.clone(); t.matrixAutoUpdate = true;
    tableMesh.matrixWorld.decompose(t.position, t.quaternion, t.scale);
    var g = new THREE.Group(); g.add(t); g.updateMatrixWorld(true);
    var b = new THREE.Box3().setFromObject(g), sz = new THREE.Vector3(), ct = new THREE.Vector3(); b.getSize(sz); b.getCenter(ct);
    t.position.sub(new THREE.Vector3(ct.x, b.min.y, ct.z));
    var holder = new THREE.Group(); holder.add(g);
    holder.scale.set(spec.top[0] / sz.x, (spec.topY - spec.floorY) / sz.y, spec.top[1] / sz.z);
    holder.position.set(0, spec.floorY, 0);
    roomGroup.add(holder);
    roomGroup.children.forEach(function (o) { if (o.userData.desk) o.visible = false; });
  }
  // 초: 판 옆 촛불(js/scene.js 의 makeCandle) 몸통을 GLB 초로 바꿈 — 불꽃·불빛은 그대로
  var cs = candles.filter(function (c) { return c.body && c.body.isMesh && c.body.geometry.type === 'CylinderGeometry'; });
  cs.forEach(function (c, i) {
    var src = candleMeshes[i % Math.max(1, candleMeshes.length)]; if (!src) return;
    var m = src.clone(); m.matrixAutoUpdate = true; m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1);
    var bx = new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position), s = new THREE.Vector3(), cc = new THREE.Vector3(); bx.getSize(s); bx.getCenter(cc);
    var h = c.body.geometry.parameters.height, w = 0.62;                 // 원래 초와 같은 높이 · 굵기
    var k = new THREE.Group(); k.add(m); m.position.set(-cc.x, -bx.min.y, -cc.z); k.scale.set(w / s.x, h / s.y, w / s.z); k.position.y = -h / 2;
    m.castShadow = true; m.receiveShadow = true;
    c.body.material.visible = false; c.body.add(k);
  });
}
function loadRoomModels() {
  if (!THREE.GLTFLoader) return;
  var loader = new THREE.GLTFLoader();
  ROOM_MODELS.forEach(function (spec) {
    var remote = /^https?:/.test(spec.file), file = spec.file;
    if (!remote && location.protocol === 'file:') file = RAW_BASE + spec.file;    // 파일을 더블클릭해 열면 GitHub 의 같은 파일을 읽음
    roomLoad.items[spec.file] = { l: 0, t: 0, done: false };
    loader.load(file, function (gltf) { try { (function () {
      var obj = gltf.scene, holder = new THREE.Group();
      obj.traverse(function (m) {
        if (!m.isMesh) return;
        var mt = m.material; if (mt && mt.map) mt.map.anisotropy = 4;
        // 그늘(AO) 텍스처는 첫 번째 UV 를 쓰도록: 언리얼에서 온 모델은 두 번째 UV(라이트맵용)가 따로 있어서 그대로 두면 그늘이 엉뚱하게 찍힘
        if (mt && mt.aoMap && m.geometry.attributes.uv) m.geometry.setAttribute('uv2', m.geometry.attributes.uv);
        if (mt && mt.transparent) { mt.depthWrite = true; mt.alphaTest = 0.3; }
        m.receiveShadow = true; m.castShadow = spec.kind !== 'room';       // 방 전체는 그림자를 만들지 않음 (무거움)
      });
      if (spec.kind === 'desk') { useDeskModel(obj, spec); return; }
      if (spec.kind === 'room') {
        // 오두막 안에 원래 있던 작은 탁자·초는 지움 (그 탁자는 desk_candle.glb 로 판 아래 책상이 됨)
        var drop = []; obj.traverse(function (m) { if (spec.remove && spec.remove.test(m.name)) drop.push(m); });
        drop.forEach(function (m) { if (m.parent) m.parent.remove(m); });
        var cb = new THREE.Box3(); obj.updateMatrixWorld(true);
        obj.traverse(function (m) { if (m.isMesh && spec.center.test(m.name)) cb.expandByObject(m); });
        var cx = (cb.min.x + cb.max.x) / 2, cz = (cb.min.z + cb.max.z) / 2;
        obj.position.set(-cx, -spec.floorY, -cz);
        holder.add(obj); holder.scale.setScalar(spec.unit); holder.rotation.y = spec.rotY || 0;
        holder.position.set(spec.offset[0], -18, spec.offset[1]);
        roomGroup.add(holder);
        addCandleLights(holder);
        useCabinRoom(holder);
        return;
      }
      var box = new THREE.Box3().setFromObject(obj), size = new THREE.Vector3(), ctr = new THREE.Vector3();
      box.getSize(size); box.getCenter(ctr);
      obj.position.set(-ctr.x, -box.min.y, -ctr.z);               // 바닥 가운데를 원점으로
      holder.add(obj); holder.scale.setScalar(spec.size / size.y); holder.rotation.y = spec.rotY || 0;
      holder.position.set(spec.at[0], spec.at[1], spec.at[2]);
      if (roomModelActive && spec.hideWithRoom) holder.visible = false;
      roomGroup.add(holder);
      var made = spec.lights && !(roomModelActive && spec.hideWithRoom) ? addCandleLights(holder) : [];
      roomModelProps.push({ spec: spec, holder: holder, candles: made });
    })(); } finally { roomLoadDone(spec); } }, function (x) { roomLoadProgress(spec, x); },
    function () { roomLoadDone(spec); });                          // 불러오기 실패(오프라인 등): 코드로 만든 방 그대로
  });
  roomLoadRender();
}
/* 로딩 화면: 방 모델(오두막 · 책상)을 다 불러올 때까지 화면을 덮고 진행률을 보여 줌 — 다 되면 걷힘 */
var roomLoad = { items: {}, done: false };
function roomLoadProgress(spec, x) { var it = roomLoad.items[spec.file]; if (it) { it.l = x.loaded || 0; it.t = x.total || 0; roomLoadRender(); } }
function roomLoadDone(spec) { var it = roomLoad.items[spec.file]; if (it) { it.done = true; if (it.t) it.l = it.t; } roomLoadRender(); }
function roomLoadRender() {
  var keys = Object.keys(roomLoad.items), l = 0, tt = 0, all = true;
  keys.forEach(function (k) { var it = roomLoad.items[k]; l += it.l; tt += it.t; if (!it.done) all = false; });
  roomLoad.done = all;
  var el = document.getElementById('loading'); if (!el) return;
  var pct = tt ? Math.min(100, Math.floor(l / tt * 100)) : 0, mb = function (b) { return (b / 1048576).toFixed(0); };
  document.getElementById('loadBar').style.width = (all ? 100 : pct) + '%';
  document.getElementById('loadText').textContent = all ? '' : (tt ? pct + '%  ·  ' + mb(l) + ' / ' + mb(tt) + ' MB' : mb(l) + ' MB');
  if (all && !el.classList.contains('hide')) { if (typeof syncBgm === 'function') syncBgm(); el.classList.add('hide'); setTimeout(function () { el.style.display = 'none'; }, 700); }
}
loadRoomModels();

function applyRoomMood() {                                      // 지금 맵 조명 위에 방 분위기를 덮어씀 (applyMap 에서도 부름)
  if (!roomGroup.visible) return;
  hemi.intensity = ROOM_MOOD.hemi; hemi.color.set(ROOM_MOOD.hemiSky); hemi.groundColor.set(ROOM_MOOD.hemiGround);
  scene.background.set(ROOM_MOOD.fogColor);
  fogBase.near = ROOM_MOOD.fogNear; fogBase.far = ROOM_MOOD.fogFar; scene.fog = new THREE.Fog(ROOM_MOOD.fogColor, fogBase.near, fogBase.far);
}
function setRoom(on) {
  roomGroup.visible = !!on; roomLight.intensity = on ? 0.55 : 0;
  slab.visible = true;
}
function stepRoom(dt) { if (roomPendulum && roomGroup.visible) { roomT += dt; roomPendulum.rotation.z = Math.sin(roomT * 2.4) * 0.28; } }
