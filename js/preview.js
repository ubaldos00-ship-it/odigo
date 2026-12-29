/* 어디고 v9.4 — 🔭 현장 미리보기: 브이월드 3D · 카카오 로드뷰 · 네이버 거리뷰
   · 버튼을 누를 때만 불러옴(view3d.html · street.html을 iframe으로). 한 번에 한 화면, 바꾸거나 닫으면 iframe을 없앰
     → 늦게 온 응답은 지금 iframe의 것이 아니면 버림. 어디고 지도의 카카오·네이버 SDK와 섞이지 않음
   · 3D에서 도로를 누르면 그 자리 거리뷰(sub)가 3D 아래에 바로 열림. 이때만 두 화면을 함께 보여 줌
   · v9.3 3D와 거리뷰를 함께 볼 때 한쪽을 돌리면 다른 쪽도 같은 방향(dir, 북쪽 0도)으로 돌아감
     거리뷰만 볼 때는 작은 지도(mini)에 촬영 지점과 보는 방향을 부채꼴로 표시
   · 어디고 지도 위에 덮어서 보여 주므로 닫으면 지도·선택한 핀·카드가 그대로 있음
   · 조사 핀(pin)은 바꾸지 않음. 「지도에서 지점 고르기」로 고른 곳(q)은 이 화면을 연 동안만 기억 */
(function () {
  'use strict';
  function A() { return window.OdigoApp; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var TAB = [['3d', '🏔 3D'], ['k', '카카오 로드뷰'], ['n', '네이버 거리뷰']];
  var NAME = { '3d': '브이월드 3D', k: '카카오 로드뷰', n: '네이버 거리뷰' };
  var SK = 'odigo_pvStreet';   /* 마지막에 고른 거리뷰 회사 (k·n) */
  var st = null, box = null, bar = null, timer = null, marks = [];

  function dist(a, b) { var k = Math.cos(a.lat * Math.PI / 180) * 111320; return Math.hypot((a.lng - b.lng) * k, (a.lat - b.lat) * 110540); }
  function wind(a, b) { var k = Math.cos(a.lat * Math.PI / 180), d = Math.atan2((b.lng - a.lng) * k, b.lat - a.lat) * 180 / Math.PI; return ['북', '북동', '동', '남동', '남', '남서', '서', '북서'][Math.round((d + 360) / 45) % 8]; }
  function fm(d) { return d < 1000 ? Math.round(d) + 'm' : (d / 1000).toFixed(1) + 'km'; }

  /* o = { name, lat, lng, pin: 조사구·고른 위치면 true, range } */
  function open(o, kind) {
    if (!isFinite(o.lat) || !isFinite(o.lng)) return;
    if (A().inKorea && !A().inKorea(+o.lat, +o.lng)) { A().openGoogle(kind === '3d' ? 'pin' : 'pano', o.lat, o.lng); return; }   /* v9.6 해외 */
    if (st) close(true);
    var m = A().map, c = m.getCenter();
    st = { name: o.name || '', pin: { lat: +o.lat, lng: +o.lng }, isPin: o.pin !== false, range: o.range || 450, link: true, mini: true, q: null, spot: null, kind: null, frame: null,
      cam: { center: [c.lng, c.lat], zoom: m.getZoom(), bearing: m.getBearing(), pitch: m.getPitch() }, moved: false };
    box = document.createElement('section'); box.className = 'pv'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '현장 미리보기');
    box.innerHTML = '<div class="pv-head"><b>🔭 ' + esc(st.isPin ? st.name || '고른 위치' : '지도 중심') + '</b><button type="button" class="pv-x" data-x>✕ 닫기</button></div>' +
      '<div class="pv-tabs">' + TAB.map(function (t) { return '<button type="button" data-k="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      '<div class="pv-info" aria-live="polite"></div><div class="pv-view"></div><div class="pv-btns"></div>';
    document.body.appendChild(box); document.body.classList.add('pv-open');
    box.querySelector('[data-x]').addEventListener('click', function () { close(); });
    box.querySelectorAll('[data-k]').forEach(function (b) { b.addEventListener('click', function () { if (b.getAttribute('data-k') !== st.kind || st.failed) show(b.getAttribute('data-k')); }); });
    /* 휴대폰 뒤로 버튼으로 닫기 */
    try { history.pushState({ odigoPv: 1 }, ''); st.hist = true; } catch (e) {}
    show(kind || '3d');
  }
  /* ───── 3D 아래 거리뷰 ───── */
  function streetUrl(kind, q, dir) { return 'street.html?v=9.7#' + [kind, q.lat.toFixed(6), q.lng.toFixed(6), st.pin.lat.toFixed(6), st.pin.lng.toFixed(6), dir == null ? '' : dir.toFixed(1)].join(','); }
  function mkFrame(kind, src) { var f = document.createElement('iframe'); f.title = NAME[kind]; f.setAttribute('allow', 'fullscreen; accelerometer; gyroscope'); f.src = src; return f; }
  function subOff() {
    if (!st || !st.sub) return;
    clearTimeout(st.sub.timer); st.sub.el.remove(); st.sub = null;
    box.classList.remove('split'); call('OD3', 'spot'); btns();
  }
  /* 방향 맞추기: 방금 한쪽이 돌린 뒤 0.4초 동안은 다른 쪽에서 뒤늦게 온 값을 버려 서로 밀고 당기지 않게 함 */
  function gap(a, b) { return Math.abs(((a - b + 540) % 360) - 180); }
  function fromStreet(d) {
    var u = st.sub; if (!u || !st.link || !u.at || (u.who === '3d' && Date.now() - u.when < 400)) return;
    if (u.dir != null && gap(d, u.dir) < 1 && u.put) return;
    u.dir = d; u.who = 's'; u.when = Date.now(); u.put = true; call('OD3', 'turn', d, u.at.lat, u.at.lng);
  }
  function from3d(d) {
    var u = st.sub; if (!u || !st.link || !u.at || !u.frame || (u.who === 's' && Date.now() - u.when < 400)) return;
    u.dir = d; u.who = '3d'; u.when = Date.now(); try { u.frame.contentWindow.ODS.turn(d); } catch (e) {}
  }
  function subOpen(q, kind, dir) {
    if (!kind) { try { kind = localStorage.getItem(SK); } catch (e) {} kind = kind === 'n' ? 'n' : 'k'; }
    try { localStorage.setItem(SK, kind); } catch (e) {}
    var u = st.sub, fresh = !u;
    if (fresh) {
      u = st.sub = { el: document.createElement('div') }; u.el.className = 'pv-sub';
      u.el.innerHTML = '<div class="pv-sh"><button type="button" data-s="k">카카오</button><button type="button" data-s="n">네이버</button><span></span><button type="button" data-s="aim">🎯 핀 쪽</button><button type="button" data-s="x" aria-label="거리뷰 닫기">✕</button></div><div class="pv-sv"></div>';
      box.querySelector('.pv-view').appendChild(u.el); box.classList.add('split');
      u.el.querySelectorAll('[data-s]').forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-s'); if (k === 'x') subOff(); else if (k === 'aim') { try { st.sub.frame.contentWindow.ODS.aim(); } catch (e) {} } else subOpen(st.sub.at || st.sub.q, k, st.sub.dir); }); });
    }
    u.q = q; u.kind = kind; u.at = null; u.put = false; u.who = ''; u.dir = dir == null ? null : dir; clearTimeout(u.timer);
    u.el.querySelectorAll('[data-s]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-s') === kind); });
    u.el.querySelector('span').textContent = '촬영 지점을 찾는 중…';
    var v = u.el.querySelector('.pv-sv'); v.innerHTML = ''; u.frame = mkFrame(kind, streetUrl(kind, q, dir)); v.appendChild(u.frame);
    u.timer = setTimeout(function () { subFail('net'); }, 20000);
    if (fresh) btns();
  }
  function subFail(why) {
    var u = st && st.sub; if (!u) return;
    clearTimeout(u.timer); u.frame = null; call('OD3', 'spot');
    var w = WHY[why] || WHY.net;
    u.el.querySelector('span').textContent = '';
    u.el.querySelector('.pv-sv').innerHTML = '<div class="pv-fail"><b>' + NAME[u.kind] + ' · ' + w[0] + '</b><p>' + (why === 'none' ? '300m 안에 찍은 사진이 없습니다. 3D에서 큰길을 눌러 보세요.' : w[1]) + '</p><button type="button" class="btn primary">' + (why === 'none' ? NAME[u.kind === 'k' ? 'n' : 'k'] + '로 찾기' : '다시 시도') + '</button></div>';
    u.el.querySelector('.pv-fail button').addEventListener('click', function () { subOpen(u.q, why === 'none' ? (u.kind === 'k' ? 'n' : 'k') : u.kind); });
  }
  function subSpot(d) {
    var u = st.sub; clearTimeout(u.timer);
    var p = { lat: d.lat, lng: d.lng }, m = dist(st.pin, p), dt = photoDay(d.date);
    u.el.querySelector('span').textContent = (st.isPin ? '핀에서 ' + (m < 5 ? '바로 앞' : wind(st.pin, p) + '쪽 ' + fm(m)) : '누른 곳에서 ' + fm(dist(u.q, p))) + (dt ? ' · 촬영 ' + dt : '');
    call('OD3', 'spot', p.lat, p.lng);
    var moved = u.at && dist(u.at, p) > 1; u.at = p;
    if (moved && st.link && u.dir != null) call('OD3', 'turn', u.dir, p.lat, p.lng);   /* 거리뷰에서 앞으로 가면 3D도 따라감 */
  }
  function photoDay(s) { return String(s || '').replace(/^(\d{4})-?(\d\d)-?(\d\d).*$/, '$1.$2.$3'); }
  function drop() { subOff0(); miniOff(); clearTimeout(timer); if (st && st.frame) { st.frame.remove(); st.frame = null; } }
  function subOff0() { if (st && st.sub) { clearTimeout(st.sub.timer); st.sub.el.remove(); st.sub = null; if (box) box.classList.remove('split'); } }
  function info(h, cls) { var e = box.querySelector('.pv-info'); e.innerHTML = h; e.className = 'pv-info' + (cls ? ' ' + cls : ''); }
  function show(kind) {
    drop(); st.kind = kind; st.failed = false; st.spot = null; st.dir = null; st.t0 = Date.now();
    box.querySelectorAll('[data-k]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-k') === kind); });
    var v = box.querySelector('.pv-view'), q = st.q || st.pin; v.innerHTML = '';
    var f = mkFrame(kind, kind === '3d' ? 'view3d.html?v=9.7#' + [st.pin.lat.toFixed(6), st.pin.lng.toFixed(6), Math.round(st.range), st.isPin ? 1 : 0].join(',') : streetUrl(kind, q));
    st.frame = f; v.appendChild(f);
    info(kind === '3d' ? '3D 지도를 불러오는 중… (처음 열 때 5MB 넘게 받습니다)' : NAME[kind] + '에서 가까운 촬영 지점을 찾는 중…');
    btns();
    timer = setTimeout(function () { fail('net'); }, kind === '3d' ? 40000 : 20000);
  }
  function call(k, fn, a, b, c) { try { return st.frame.contentWindow[k][fn](a, b, c); } catch (e) { return null; } }
  function btns() {
    var b = box.querySelector('.pv-btns'), h = st.kind === '3d'
      ? [['street', st.sub ? '✕ 거리뷰 닫기' : '👀 거리뷰 함께 보기'], ['top', '⬇ 위에서 보기'], ['home', st.isPin ? '📍 조사 핀으로' : '📍 처음 위치로'], ['build', '🏢 3D 건물 끄기'], ['flat', '🗺 2D 지도로']].concat(st.sub ? [['link', linkTxt()]] : [])
      : [['pick', '👆 지도에서 지점 고르기'], ['aim', '🎯 핀 쪽 보기']].concat(st.q ? [['orig', '📍 조사 핀 기준으로']] : []).concat(st.kind === 'k' ? [['kapp', 'K 카카오맵에서 열기']] : []);
    b.innerHTML = h.map(function (x) { return '<button type="button" class="btn sm" data-b="' + x[0] + '">' + x[1] + '</button>'; }).join('');
    b.querySelectorAll('[data-b]').forEach(function (e) { e.addEventListener('click', function () { act(e.getAttribute('data-b'), e); }); });
  }
  function linkTxt() { return st.link ? '🔗 방향 함께: 켬' : '🔗 방향 함께: 끔'; }
  function act(k, e) {
    if (k === 'link') { st.link = !st.link; e.textContent = linkTxt(); if (st.link && st.sub) { var h = call('OD3', 'head'); if (h != null) from3d(h); } return; }
    if (k === 'street') { if (st.sub) subOff(); else subOpen(st.pin); }   /* 핀 쪽을 보며 열림 */
    else if (k === 'top') { var t = call('OD3', 'top'); if (e) e.textContent = t ? '⤢ 비스듬히 보기' : '⬇ 위에서 보기'; }
    else if (k === 'home') { call('OD3', 'home'); var b = box.querySelector('[data-b="top"]'); if (b) b.textContent = '⬇ 위에서 보기'; }
    else if (k === 'build') { var on = call('OD3', 'build'); if (on != null) e.textContent = on ? '🏢 3D 건물 끄기' : '🏢 3D 건물 켜기'; }
    else if (k === 'flat') close();
    else if (k === 'aim') call('ODS', 'aim');
    else if (k === 'pick') pick();
    else if (k === 'orig') { st.q = null; show(st.kind); }
    else if (k === 'kapp') { var q = st.q || st.pin; window.open('https://map.kakao.com/link/roadview/' + q.lat.toFixed(6) + ',' + q.lng.toFixed(6), '_blank', 'noopener'); }
    else if (k === 'retry') show(st.kind);
    else if (k === 'k' || k === 'n' || k === '3d') show(k);
  }
  var WHY = {
    nogl: ['3D를 쓸 수 없는 기기입니다', '이 브라우저는 3D 화면(WebGL)을 지원하지 않습니다.'],
    lost: ['3D 화면이 멈췄습니다', '휴대폰 메모리가 부족하면 멈출 수 있습니다. 다른 앱을 닫고 다시 여세요.'],
    auth: ['사용 권한 오류입니다', '지도 회사가 이 주소의 사용을 허용하지 않았습니다. 사진이 없는 것이 아닙니다.'],
    net: ['불러오지 못했습니다', '인터넷 연결이 느리거나 지도 회사 서버가 응답하지 않습니다.'],
    none: ['가까운 촬영 사진이 없습니다', '300m 안에 찍은 사진이 없습니다. 지도에서 큰길 쪽 지점을 골라 다시 찾으세요.']
  };
  function fail(why) {
    if (!st) return;
    drop(); st.failed = true;
    var w = WHY[why] || WHY.net, o = st.kind === '3d' ? [['retry', '다시 시도'], ['k', '카카오 로드뷰'], ['flat', '2D 지도로 돌아가기']]
      : (why === 'none' ? [['pick', '👆 지도에서 지점 고르기']] : [['retry', '다시 시도']]).concat([[st.kind === 'k' ? 'n' : 'k', st.kind === 'k' ? '네이버 거리뷰로' : '카카오 로드뷰로']], st.kind === 'k' && why !== 'none' ? [['kapp', '카카오맵에서 열기']] : [], [['flat', '2D 지도로 돌아가기']]);
    info(NAME[st.kind] + ' · ' + w[0], 'bad');
    box.querySelector('.pv-btns').innerHTML = '';
    var v = box.querySelector('.pv-view');
    v.innerHTML = '<div class="pv-fail"><b>' + w[0] + '</b><p>' + w[1] + '</p>' + o.map(function (x, i) { return '<button type="button" class="btn full' + (i ? '' : ' primary') + '" data-b="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    v.querySelectorAll('[data-b]').forEach(function (e) { e.addEventListener('click', function () { act(e.getAttribute('data-b')); }); });
  }
  var BUILD = { wait: '건물을 불러오는 중…', fine: '🏢 세부 건물(고정밀) 자료가 있는 곳', base: '🏢 기본 건물(모양만 있는 단순 모형)', none: '이 주변 300m에는 건물 자료가 없습니다', err: '건물 자료를 받지 못했습니다. 잠시 뒤 다시 여세요', off: '건물 표시를 껐습니다' };
  function spot(d) {
    st.spot = { lat: d.lat, lng: d.lng }; mini();
    var m = dist(st.pin, st.spot), dt = photoDay(d.date);
    info('<b>' + NAME[st.kind] + '</b> · 핀에서 ' + (m < 5 ? '바로 앞' : wind(st.pin, st.spot) + '쪽 직선 <b>' + fm(m) + '</b>') + (d.road ? ' · ' + esc(d.road) : '') + (dt ? ' · 촬영 ' + esc(dt) : '') +
      (st.q ? '<br>지도에서 고른 지점 기준으로 찾은 사진입니다.' : '') + (m > 100 ? '<br>⚠ 핀에서 떨어진 도로에서 찍었습니다. 물 건너편이나 다른 길일 수 있습니다.' : ''), m > 100 ? 'far' : '');
  }
  window.addEventListener('message', function (ev) {
    var d = ev.data;
    if (ev.origin !== location.origin || !d || !d.odigoPv || !st) return;
    if (st.sub && st.sub.frame && ev.source === st.sub.frame.contentWindow) { if (d.t === 'fail') subFail(d.why); else if (d.t === 'spot') subSpot(d); else if (d.t === 'pov') { call('OD3', 'cone', d.pan); fromStreet(d.pan); } return; }
    if (!st.frame || ev.source !== st.frame.contentWindow || d.kind !== st.kind) return;
    if (d.t === 'fail') { fail(d.why); return; }
    clearTimeout(timer);
    if (d.t === 'ready') { st.ms = Date.now() - st.t0; info('<b>브이월드 3D</b> · ' + BUILD.wait); }
    if (d.t === 'build') info('<b>브이월드 3D</b> · ' + (BUILD[d.s] || '') + '<br>👆 도로를 누르면 그 자리 거리뷰가 바로 열립니다. 돌리기: 두 손가락(PC는 오른쪽 단추로 끌기)');
    if (d.t === 'tap') subOpen({ lat: d.lat, lng: d.lng }, null, st.link ? call('OD3', 'head') : null);   /* 3D에서 보던 방향 그대로 */
    if (d.t === 'cam') from3d(d.head);
    if (d.t === 'pov') { st.dir = d.pan; miniTurn(); }
    if (d.t === 'spot') spot(d);
  });

  /* ───── v9.3 거리뷰 위 작은 지도: 북쪽이 위. 파란 점 = 촬영 지점, 부채꼴 = 보는 방향, 주황 점 = 조사 핀 ───── */
  function miniOff() { if (st && st.mm) { try { st.mm.map.remove(); } catch (e) {} st.mm.el.remove(); st.mm = null; } }
  function miniTurn() { if (st.mm && st.mm.cone && st.dir != null) st.mm.cone.setRotation(st.dir); if (st.mm) st.mm.el.querySelector('small').textContent = st.dir == null ? '' : ['북', '북동', '동', '남동', '남', '남서', '서', '북서'][Math.round(st.dir / 45) % 8] + '쪽'; }
  function mini() {
    if (st.mm) { st.mm.cone.setLngLat([st.spot.lng, st.spot.lat]); if (st.mm.map) st.mm.map.easeTo({ center: [st.spot.lng, st.spot.lat], duration: 300 }); miniTurn(); return; }
    var el = document.createElement('div'); el.className = 'pv-mini' + (st.mini ? '' : ' off') + (st.miniBig ? ' big' : '');
    el.innerHTML = '<div class="pv-mm"></div><small></small><button type="button" data-m="big" aria-label="작은 지도 크기 바꾸기">⤢</button><button type="button" data-m="off" aria-label="작은 지도 숨기기">✕</button><button type="button" data-m="on">🗺 방향 지도</button>';
    box.querySelector('.pv-view').appendChild(el);
    var key = A().sdkKey('vworld'), src = function (l, x) { return { type: 'raster', tileSize: 256, maxzoom: 19, tiles: ['https://api.vworld.kr/req/wmts/1.0.0/' + key + '/' + l + '/{z}/{y}/{x}.' + x] }; };
    var mp;
    try {
      mp = new maplibregl.Map({ container: el.firstChild, center: [st.spot.lng, st.spot.lat], zoom: 16.5, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false,
        style: { version: 8, sources: { s: src('Satellite', 'jpeg'), h: src('Hybrid', 'png') }, layers: [{ id: 's', type: 'raster', source: 's' }, { id: 'h', type: 'raster', source: 'h' }] } });
    } catch (e) { el.remove(); return; }   /* 작은 지도를 못 만들어도 거리뷰는 그대로 */
    mp.touchZoomRotate.disableRotation(); mp.keyboard.disable();
    var c = document.createElement('div'); c.className = 'pv-cone'; c.innerHTML = '<svg viewBox="0 0 80 80" width="80" height="80" aria-hidden="true"><path d="M40 40 L18 6 A40 40 0 0 1 62 6 Z" fill="#1c7ed6" fill-opacity=".6" stroke="#fff" stroke-width="1.5"/><circle cx="40" cy="40" r="7" fill="#1c7ed6" stroke="#fff" stroke-width="3"/></svg>';
    var p = document.createElement('div'); p.className = 'pv-dot pin';
    if (st.isPin) new maplibregl.Marker({ element: p }).setLngLat([st.pin.lng, st.pin.lat]).addTo(mp);
    st.mm = { el: el, map: mp, cone: new maplibregl.Marker({ element: c, rotationAlignment: 'map' }).setLngLat([st.spot.lng, st.spot.lat]).addTo(mp) };
    el.querySelectorAll('[data-m]').forEach(function (b) { b.addEventListener('click', function () {
      var k = b.getAttribute('data-m'); if (k === 'big') st.miniBig = !st.miniBig; else st.mini = k === 'on';
      el.classList.toggle('off', !st.mini); el.classList.toggle('big', !!st.miniBig); mp.resize(); mp.jumpTo({ center: [st.spot.lng, st.spot.lat] });
    }); });
    miniTurn();
  }

  /* ───── 지도에서 지점 고르기: 화면을 잠깐 숨기고 어디고 지도를 한 번 누르게 함 ───── */
  function dot(cls, txt, p) { var e = document.createElement('div'); e.className = 'pv-dot ' + cls; e.innerHTML = '<span>' + txt + '</span>'; marks.push(new maplibregl.Marker({ element: e }).setLngLat([p.lng, p.lat]).addTo(A().map)); }
  function pick() {
    var m = A().map, cv = m.getContainer(), kind = st.kind, x0 = 0, y0 = 0;
    drop(); box.hidden = true; document.body.classList.add('pv-pick'); st.moved = true;
    dot('pin', '조사 핀', st.pin); if (st.spot) dot('spot', '촬영 지점', st.spot);
    m.jumpTo({ center: [st.pin.lng, st.pin.lat], zoom: Math.max(16, m.getZoom()) });
    bar = document.createElement('div'); bar.className = 'pv-bar'; bar.innerHTML = '<span>도로 입구나 건물 앞을 한 번 누르세요. 조사 핀은 옮겨지지 않습니다.</span><button type="button" class="btn sm">취소</button>';
    document.body.appendChild(bar);
    /* 지도의 다른 누르기 기능(토지정보·핀 카드)이 함께 열리지 않게 먼저 받음 */
    function down(e) { x0 = e.clientX; y0 = e.clientY; }
    function click(e) {
      if (e.target.closest('.maplibregl-ctrl')) return;
      e.stopPropagation(); e.preventDefault();
      if (Math.hypot(e.clientX - x0, e.clientY - y0) > 10) return;
      var r = cv.getBoundingClientRect(), ll = m.unproject([e.clientX - r.left, e.clientY - r.top]);
      st.q = { lat: ll.lat, lng: ll.lng }; back();
    }
    function back() { st.unpick(); show(kind); }
    st.unpick = function () { st.unpick = null; cv.removeEventListener('pointerdown', down, true); cv.removeEventListener('click', click, true); bar.remove(); marks.forEach(function (k) { k.remove(); }); marks = []; document.body.classList.remove('pv-pick'); box.hidden = false; };
    cv.addEventListener('pointerdown', down, true); cv.addEventListener('click', click, true);
    bar.querySelector('button').addEventListener('click', back);
  }

  function close(fromHist) {
    if (!st) return;
    if (st.unpick) st.unpick();
    drop(); box.remove(); box = null; document.body.classList.remove('pv-open');
    var s = st; st = null;
    if (s.moved) A().map.jumpTo(s.cam);
    if (s.hist && fromHist !== true) try { history.back(); } catch (e) {}
  }
  window.addEventListener('popstate', function () { if (st) close(true); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && st) { e.stopImmediatePropagation(); close(); } }, true);

  /* 지도 확대 단계 → 3D에서 핀까지의 거리(m) */
  function rangeOf() { var m = A().map, c = m.getCenter(); return Math.max(300, Math.min(20000, 78271.5 * Math.cos(c.lat * Math.PI / 180) / Math.pow(2, m.getZoom()) * m.getContainer().clientHeight * 0.9)); }
  function openCenter() { var c = A().map.getCenter(); open({ lat: c.lat, lng: c.lng, pin: false, range: rangeOf() }, '3d'); }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-pv3d]'); if (b) { if (window.OdigoLayers) OdigoLayers.closePanel(); openCenter(); } });

  function openStreet(o) { var k = 'k'; try { if (localStorage.getItem(SK) === 'n') k = 'n'; } catch (e) {} open(o, k); }
  window.OdigoPreview = { open: open, openStreet: openStreet, openCenter: openCenter, close: close, name: function () { return st ? st.name : ''; }, state: function () { return st; },
    key: function (k) { return k === 'naver' ? OdigoLayers.naverKey() : A().sdkKey(k); } };
})();
