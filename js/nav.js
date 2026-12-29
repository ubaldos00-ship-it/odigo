/* 어디고 v8.4 (2026-12-26) 안내 막대에 현재 주행 도로 이름과 제한속도 표시 */
/* 어디고 v6.6 (2026-12-21) 길 안내 중 경로 위 돌발상황(공사·사고·기상·재난)·주의운전구간을 지도에 표시하고 미리 음성으로 알림 (자료: nearby.js OdigoITS)
   어디고 v7.0 (2026-12-23) 경유지 최대 5곳 — 구간마다 계산해 이어 붙임(중계 서버는 그대로), 안내 중 경유지 도착·건너뛰기
   어디고 v6.5 (2026-12-20) 안내 중 경로 범위를 주변정보(교통상황)에 알려 줌 — OdigoNav.routeBox()
   어디고 v6.4 (2026-12-20) — 🏠 집·🏢 사무실 저장(누르면 현재 위치 → 바로 경로), 출발 순서 현재 위치·내 조사구·지도에서·검색 / 도착 순서 내 조사구·지도에서·검색,
   「경로 보기」 누르면 추천·고속도로 우선·최단거리·무료도로 4가지 거리·시간을 한 번에 계산(카카오면 4건 사용), 안내 막대 화살표·거리 크게
   어디고 v5.3 — 카카오모빌리티 자동차 길찾기(회전 제한·실시간 교통 반영) 연결. 중계 서버(KAKAO_RELAY)가 하루 9,500건까지만 받고,
   실패·한도 초과·주소 미설정이면 예전처럼 무료 경로(Valhalla → OSRM)로 계산
   어디고 v4.5 — 검색어로 출발·도착 고르기, 아래쪽 남은 시간·거리·도착 예정, 잘못된 재탐색 고침(선분 거리·2번 연속·GPS 정확도), 단속카메라·과속방지턱 표시·음성
   어디고 v4.3 — 안내 모드: 자동차 표시(진행 방향)·3D 기울임·차는 화면 아래쪽, 경로 위 화살표, 지나온 길 지우기, 위·아래 메뉴 숨김(안내창은 끌어서 옮기기)
   어디고 v4.2 — 경로 「추천(고속도로+최단)」 추가·기본값
   어디고 v4.1 — 경로 고르기(고속도로 우선·최단거리·무료도로, Valhalla 공개 서버 · 실패하면 OSRM) + 음성 안내(휴대폰 내장 한국어 음성)
   어디고 v4.0 — 어디고 지도 안 길찾기 (사용자 요청 2026-11-09: 「네비게이션 보면서 전체 핀을 보고 싶다」)
   · 출발(현재 위치·지도에서 고르기·내 조사구) → 도착(조사구·지도에서 고르기·현재 위치) → 자동차 경로 선·거리·예상 시간·갈림길 안내
   · 경로 계산: OSRM 공개 경로 서버(router.project-osrm.org, 키 없음, OpenStreetMap 도로 기준)
     ※ 실시간 교통·통행료·단속 정보는 반영되지 않음 → 운전 중 정확한 안내는 카카오맵·네이버지도·T맵을 함께 쓰도록 안내
     ※ 공개 서버라 요청을 아껴 씀: 경로를 벗어났을 때만 다시 계산(30초에 한 번까지)
   · 안내 중에도 조사구 핀은 모두 그대로 보임 (경로 선은 핀 아래) */
(function () {
  'use strict';
  var OSRM = 'https://router.project-osrm.org/route/v1/driving/';
  var VALHALLA = 'https://valhalla1.openstreetmap.de/route';
  /* v5.3 카카오 길찾기 중계 서버 주소 (Cloudflare Worker). 비어 있으면 카카오를 쓰지 않음. 키는 중계 서버에만 있음 */
  var KAKAO_RELAY = 'https://zx2y566rc3m73wmtfmvsqmrjdi0mpbyx.lambda-url.ap-northeast-2.on.aws';
  var KAKAO_OFF_KEY = 'odigo_kakaoRouteOff';   /* 한도 초과한 날(한국 날짜) — 그날은 카카오를 부르지 않음 */
  var KPRI = { mix: ['RECOMMEND', ''], hw: ['TIME', ''], short: ['DISTANCE', ''], free: ['RECOMMEND', 'toll'] };
  var MODES = [
    { id: 'mix', name: '추천', sub: '고속도로+최단', opt: { use_highways: 1, use_distance: 0.7 } },   /* v4.2: 고속도로 우선 + 거리 비중 0.7 */
    { id: 'hw', name: '고속도로 우선', opt: { use_highways: 1, use_tolls: 1 } },
    { id: 'short', name: '최단거리', opt: { shortest: true } },
    { id: 'free', name: '무료도로', opt: { use_tolls: 0, use_highways: 0.5 } }
  ];
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function A() { return window.OdigoApp; }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function distM(a1, o1, a2, o2) { var R = 6371000, dA = (a2 - a1) * Math.PI / 180, dO = (o2 - o1) * Math.PI / 180, x = Math.sin(dA / 2) * Math.sin(dA / 2) + Math.cos(a1 * Math.PI / 180) * Math.cos(a2 * Math.PI / 180) * Math.sin(dO / 2) * Math.sin(dO / 2); return 2 * R * Math.asin(Math.min(1, Math.sqrt(x))); }
  function fmtD(m) { return m < 1000 ? Math.round(m / 10) * 10 + 'm' : (m / 1000).toFixed(m < 10000 ? 1 : 0) + 'km'; }
  function fmtT(s) { var m = Math.round(s / 60); return m < 60 ? m + '분' : Math.floor(m / 60) + '시간 ' + (m % 60) + '분'; }

  var VIA_MAX = 5;   /* v7.0 경유지 최대 개수 */
  var st = { start: null, end: null, via: [], picking: false, route: null, steps: [], idx: 0, guiding: false, watch: null, lastReroute: 0, markers: [],
    mode: lsGet('odigo_navMode2', 'mix'), alt: {}, ci: 0, car: null, carH: 0, prev: null, follow: true, prog: false, voice: lsGet('odigo_navVoice', '1') === '1', said: {} };
  function modeOf(id) { return MODES.filter(function (m) { return m.id === id; })[0] || MODES[0]; }

  /* ───── 음성 안내 (Web Speech · 한국어) ───── */
  function koVoice() {
    if (!window.speechSynthesis) return null;
    var vs = speechSynthesis.getVoices() || [];
    return vs.filter(function (v) { return /^ko/i.test(v.lang); })[0] || null;
  }
  function say(txt, force) {
    if (!txt || !window.speechSynthesis || (!st.voice && !force)) return;
    try {
      var u = new SpeechSynthesisUtterance(txt.replace(/[「」]/g, ''));
      u.lang = 'ko-KR'; u.rate = 1.05; var v = koVoice(); if (v) u.voice = v;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch (e) {}
  }
  function sayDist(m) { return m >= 1000 ? (Math.round(m / 100) / 10) + '킬로미터' : (m < 200 ? Math.max(10, Math.round(m / 10) * 10) : Math.round(m / 50) * 50) + '미터'; }

  /* ───── 갈림길 안내 문장 ───── */
  var MOD = { left: ['좌회전', '↰'], right: ['우회전', '↱'], 'slight left': ['왼쪽 방향', '↖'], 'slight right': ['오른쪽 방향', '↗'], 'sharp left': ['급좌회전', '↰'], 'sharp right': ['급우회전', '↱'], straight: ['직진', '↑'], uturn: ['유턴', '↶'] };
  function osrmText(s) {
    var m = s.maneuver || {}, t = m.type, md = MOD[m.modifier] || ['', '↑'], road = s.name ? '「' + s.name + '」' : '';
    if (t === 'depart') return ['출발' + (road ? ' · ' + road + ' 방향' : ''), '🚗'];
    if (t === 'arrive') return ['목적지 도착', '🏁'];
    if (t === 'roundabout' || t === 'rotary') return ['회전교차로에서 ' + (m.exit ? m.exit + '번째 출구' : '나가기') + (road ? ' → ' + road : ''), '⟳'];
    if (t === 'merge') return [(road || '도로') + '로 합류', md[1]];
    if (t === 'on ramp') return [(road || '') + ' 진입로로 ' + (md[0] || '진입'), md[1]];
    if (t === 'off ramp') return [(md[0] || '') + ' 출구로 나가기' + (road ? ' → ' + road : ''), md[1]];
    if (t === 'fork') return ['갈림길에서 ' + (md[0] || '진행') + (road ? ' → ' + road : ''), md[1]];
    if (t === 'end of road') return ['길 끝에서 ' + (md[0] || '진행') + (road ? ' → ' + road : ''), md[1]];
    if (t === 'continue' || t === 'new name') return [(road ? road + ' 따라 ' : '') + (md[0] && md[0] !== '직진' ? md[0] : '직진'), md[1]];
    return [(md[0] || '진행') + (road ? ' → ' + road : ''), md[1]];
  }

  /* ───── 지점 고르기 ───── */
  function ptHtml(p) { return p ? esc(p.name) + (p.cur && p.acc ? ' <small class="muted">(GPS ±' + Math.round(p.acc || 0) + 'm)</small>' : '') : '<span class="muted">고르세요</span>'; }
  function myPos() {
    return new Promise(function (res) {
      if (!navigator.geolocation) { res(null); return; }
      navigator.geolocation.getCurrentPosition(function (p) { res({ name: '현재 위치', lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, cur: true }); },
        function () { res(null); }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 });
    });
  }
  /* v6.4 which = 'start'·'end' 또는 고른 지점을 받는 함수(집·사무실 저장). 함수면 label에 이름 */
  function lbl(which) { return typeof which === 'function' ? which.label : which === 'via' ? '경유지' : which === 'start' ? '출발' : '도착'; }
  function setPt(which, p) {
    if (typeof which === 'function') { which(p); return; }
    if (which === 'via') { setVia(st.via.concat([{ name: p.name, lat: +p.lat, lng: +p.lng }])); return; }
    if (which === 'end') hereStart();
    st[which] = p; st.alt = {}; open();
  }
  /* ───── v7.0 경유지 (최대 5곳, 순서대로 들름) ─────
     목록은 바꿀 때마다 새 배열로 만듦(계산 중에 바뀌었는지 st.via === 로 확인). no = 화면·음성에 쓰는 번호 */
  function setVia(l) { l = l.slice(0, VIA_MAX); l.forEach(function (v, i) { v.no = i + 1; }); hereStart(); st.via = l; st.alt = {}; open(); }
  /* 안내 중에 지점을 바꾸면 처음 출발지가 아니라 지금 위치에서 다시 계산 */
  function hereStart() { if (st.guiding && st.prev) st.start = { name: '현재 위치', lat: st.prev[0], lng: st.prev[1], cur: true }; }
  function viaHtml() {
    return st.via.map(function (v, i) {
      return '<div class="nv-pick"><b>🟡 경유' + v.no + '</b><div class="val">' + ptHtml(v) + '</div><span class="nv-vb">' + (i ? '<button class="btn sm" data-vup="' + i + '" title="한 칸 위로" aria-label="경유지 ' + v.no + ' 한 칸 위로">▲</button>' : '') +
        '<button class="btn sm" data-vdel="' + i + '" title="경유지 빼기" aria-label="경유지 ' + v.no + ' 빼기">✕</button></span></div>';
    }).join('') + (st.via.length < VIA_MAX ? '<div class="row nv-vadd" style="margin-top:0"><b>＋ 경유지</b><button class="btn sm" data-p="via:site">내 조사구</button><button class="btn sm" data-p="via:map">지도에서</button><button class="btn sm" data-p="via:search">🔍 검색</button></div>' : '<p class="muted">경유지는 ' + VIA_MAX + '곳까지 넣을 수 있습니다.</p>');
  }
  function pickOnMap(which) {
    var map = A().map; st.picking = true;
    A().toast(lbl(which) + ' 위치를 지도에서 누르세요');
    if (!$('sheet').hidden && !$('sheet').classList.contains('min')) $('sheetMin').click();
    map.once('click', function (e) {
      var p = { name: '지도에서 고른 위치', lat: +e.lngLat.lat.toFixed(6), lng: +e.lngLat.lng.toFixed(6) };
      Promise.race([A().reverseGeocode(p.lat, p.lng), new Promise(function (r) { setTimeout(r, 3000); })]).then(function (a) { if (a) p.name = a; }, function () {}).then(function () { setPt(which, p); });
    });
  }
  function pickSite(which) {
    st.picking = true;
    var list = A().data.sites().filter(function (s) { return isFinite(s.lat); });
    var body = A().openSheet(lbl(which) + ' · 내 조사구에서 고르기',
      '<input class="inp" id="nvQ" placeholder="이름·주소·조사구 검색">' + '<div id="nvList"></div>');
    function draw() {
      var q = body.querySelector('#nvQ').value.trim().toLowerCase();
      var hit = list.filter(function (s) { return !q || (A().dispName(s) + ' ' + (s.addr || '') + ' ' + (s.josaguNo || '')).toLowerCase().indexOf(q) >= 0; }).slice(0, 60);
      body.querySelector('#nvList').innerHTML = hit.map(function (s) { return '<button type="button" class="sr-item" data-id="' + s.id + '"><b>' + esc(A().dispName(s)) + '</b><span>' + esc(s.addr || '') + '</span></button>'; }).join('') || '<p class="muted">없습니다.</p>';
      body.querySelectorAll('[data-id]').forEach(function (b) {
        b.addEventListener('click', function () { var s = list.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0]; setPt(which, { name: A().dispName(s), lat: s.lat, lng: s.lng }); });
      });
    }
    body.querySelector('#nvQ').addEventListener('input', draw); draw();
  }

  /* v4.5 검색어로 고르기 (장소·주소·내 조사구) */
  function pickSearch(which, q0) {
    st.picking = true;
    var body = A().openSheet(lbl(which) + ' · 검색해서 고르기',
      '<form id="nvSF" class="row" style="flex-wrap:nowrap"><input class="inp" id="nvSQ" placeholder="장소·주소 (예: 성주군청, 경산리 100)" enterkeyhint="search" style="flex:1"><button class="btn primary" type="submit">검색</button></form><div id="nvSList"></div>');
    var inp = body.querySelector('#nvSQ'), out = body.querySelector('#nvSList');
    function go(q) {
      q = (q || '').trim(); if (!q) return;
      out.innerHTML = '<p class="muted">검색 중…</p>';
      Promise.resolve(A().search ? A().search(q) : []).then(function (list) {
        list = (list || []).filter(function (r) { return r && isFinite(r.lat) && isFinite(r.lng); });
        if (!list.length) { out.innerHTML = '<p class="muted">「' + esc(q) + '」 검색 결과가 없습니다.</p>'; return; }
        out.innerHTML = list.slice(0, 20).map(function (r, i) { return '<button type="button" class="sr-item" data-i="' + i + '"><b>' + (r.kind ? '<small class="muted">' + esc(r.kind) + '</small> ' : '') + esc(r.name) + '</b><span>' + esc(r.addr || '') + '</span></button>'; }).join('');
        out.querySelectorAll('[data-i]').forEach(function (b) {
          b.addEventListener('click', function () { var r = list[+b.getAttribute('data-i')]; setPt(which, { name: r.name, lat: +r.lat, lng: +r.lng }); });
        });
      }, function () { out.innerHTML = '<p class="muted">검색하지 못했습니다 (인터넷 확인).</p>'; });
    }
    body.querySelector('#nvSF').addEventListener('submit', function (e) { e.preventDefault(); inp.blur(); go(inp.value); });
    if (q0) { inp.value = q0; go(q0); } else setTimeout(function () { try { inp.focus(); } catch (e) {} }, 200);
  }

  /* ───── v6.4 🏠 집 · 🏢 사무실 (이 기기에만 저장) ───── */
  var FAV = { home: { key: 'odigo_navHome', ico: '🏠', ko: '집' }, work: { key: 'odigo_navWork', ico: '🏢', ko: '사무실' } };
  function favGet(k) { try { var v = JSON.parse(lsGet(FAV[k].key, 'null')); return v && isFinite(v.lat) && isFinite(v.lng) ? v : null; } catch (e) { return null; } }
  function favSet(k, p) { if (p) lsSet(FAV[k].key, JSON.stringify({ name: p.name, lat: +(+p.lat).toFixed(6), lng: +(+p.lng).toFixed(6) })); else try { localStorage.removeItem(FAV[k].key); } catch (e) {} }
  /* 누르면: 출발 = 지금 현재 위치, 도착 = 집·사무실 → 바로 경로 계산 */
  function goFav(k) {
    var f = favGet(k); if (!f) { favSetup(k); return; }
    st.end = { name: FAV[k].ico + ' ' + FAV[k].ko + (f.name ? ' · ' + f.name : ''), lat: f.lat, lng: f.lng }; st.alt = {};
    A().toast('현재 위치를 확인하는 중…');
    myPos().then(function (p) {
      if (!p) { A().toast('현재 위치를 확인하지 못했습니다 (위치 권한 확인)'); open({ noAuto: true }); return; }
      st.start = p; open({ noAuto: true });   /* v6.8 open()이 바로 계산 */
    });
  }
  function favSetup(k) {
    var F = FAV[k], cur = favGet(k);
    var body = A().openSheet(F.ico + ' ' + F.ko + ' 주소 저장',
      '<p>' + (cur ? '지금 저장된 ' + F.ko + ': <b>' + esc(cur.name || '') + '</b>' : '아직 ' + F.ko + ' 주소가 없습니다.') + '</p>' +
      '<p class="muted">저장해 두면 길찾기 창의 「' + F.ico + ' ' + F.ko + '」을 한 번 눌러 현재 위치에서 바로 경로를 봅니다. 이 기기에만 저장됩니다.</p>' +
      '<div class="row"><button class="btn" data-fs="cur">◎ 현재 위치로</button><button class="btn" data-fs="site">내 조사구에서</button><button class="btn" data-fs="map">지도에서</button><button class="btn" data-fs="search">🔍 검색</button></div>' +
      (cur ? '<div class="row"><button class="btn danger" data-fs="del">' + F.ko + ' 주소 지우기</button></div>' : '') +
      '<div class="row"><button class="btn" data-fs="back">← 길찾기 창</button></div>');
    function save(p) { favSet(k, p); A().toast(F.ico + ' ' + F.ko + ' 주소를 저장했습니다'); open({ noAuto: true }); }
    save.label = F.ico + ' ' + F.ko;
    body.querySelectorAll('[data-fs]').forEach(function (b) {
      b.addEventListener('click', function () {
        var m = b.getAttribute('data-fs');
        if (m === 'map') pickOnMap(save); else if (m === 'site') pickSite(save); else if (m === 'search') pickSearch(save, '');
        else if (m === 'del') { favSet(k, null); A().toast(F.ko + ' 주소를 지웠습니다'); open({ noAuto: true }); }
        else if (m === 'back') open({ noAuto: true });
        else { A().toast('현재 위치를 확인하는 중…'); myPos().then(function (p) { if (!p) { A().toast('현재 위치를 확인하지 못했습니다 (위치 권한 확인)'); return; } A().reverseGeocode(p.lat, p.lng).then(function (a) { save({ name: a || '현재 위치', lat: p.lat, lng: p.lng }); }, function () { save({ name: '현재 위치', lat: p.lat, lng: p.lng }); }); }); }
      });
    });
  }

  /* ───── v8.8 최근 목적지: 경로를 계산한 도착지 10곳 (이 기기에만). 집·사무실은 위에 버튼이 있어 뺌 ───── */
  function rememberEnd(p) {
    var R = A().recentDest; if (!R || !p) return;
    if (['home', 'work'].some(function (k) { var f = favGet(k); return f && distM(f.lat, f.lng, p.lat, p.lng) < 5; })) return;
    R.add(p);
  }
  function recentHtml() {
    var l = A().recentDest ? A().recentDest.list() : []; if (!l.length) return '';
    return '<details class="nv-rc"' + (st.end ? '' : ' open') + '><summary>🕘 최근 목적지 <em>' + l.length + '</em><button type="button" data-rdall>모두 지우기</button></summary>' + l.map(function (x, i) {
      return '<div class="rc-row"><button type="button" class="sr-item" data-rd="' + i + '"><b>' + (x.site ? '<small class="muted">내 조사구</small> ' : '') + esc(x.name) + '</b>' + (x.addr && x.addr !== x.name ? '<span>' + esc(x.addr) + '</span>' : '') + '</button><button type="button" class="rc-x" data-rdx="' + i + '" aria-label="' + esc(x.name) + ' 지우기">✕</button></div>';
    }).join('') + '</details>';
  }
  function bindRecent(body) {
    var box = body.querySelector('.nv-rc'); if (!box) return;
    var l = A().recentDest.list();
    function redraw() {
      var t = document.createElement('div'), o = box.open; t.innerHTML = recentHtml();
      if (!t.firstChild) { box.remove(); return; }
      t.firstChild.open = o; box.replaceWith(t.firstChild); bindRecent(body);
    }
    box.querySelectorAll('[data-rd]').forEach(function (b) { b.addEventListener('click', function () { var x = l[+b.getAttribute('data-rd')]; setPt('end', { name: x.name, lat: +x.lat, lng: +x.lng }); }); });
    box.querySelectorAll('[data-rdx]').forEach(function (b) { b.addEventListener('click', function () { A().recentDest.del(l[+b.getAttribute('data-rdx')].key); redraw(); }); });
    box.querySelector('[data-rdall]').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); A().recentDest.del(); redraw(); A().toast('최근 목적지를 모두 지웠습니다'); });
  }

  /* ───── 길찾기 창 ───── */
  function open(o) {
    o = o || {};
    if (o.searchQ) { pickSearch('end', o.searchQ); if (!st.start) myPos().then(function (p) { if (p && !st.start) st.start = p; }); return; }
    st.picking = false;
    if (o.end && o.end !== st.end) { if (st.end) st.via = []; hereStart(); st.end = o.end; st.alt = {}; }   /* v7.0 핀에서 새 도착지로 열면 지난 경유지는 비움 */
    if (o.start) st.start = o.start;
    var hf = favGet('home'), wf = favGet('work');
    var html = '<div class="nv-fav"><button type="button" class="nv-favb" data-fav="home">🏠 <b>집</b><small>' + (hf ? esc(hf.name || '') : '눌러서 저장') + '</small></button>' +
      '<button type="button" class="nv-favb" data-fav="work">🏢 <b>사무실</b><small>' + (wf ? esc(wf.name || '') : '눌러서 저장') + '</small></button>' +
      '<button type="button" class="nv-favset" data-favset title="집·사무실 주소 바꾸기">✎</button></div>' +
      '<div class="nv-pick"><b>🟢 출발</b><div class="val">' + ptHtml(st.start) + '</div><span></span></div>' +
      '<div class="row" style="margin-top:0"><button class="btn sm" data-p="start:cur">◎ 현재 위치</button><button class="btn sm" data-p="start:site">내 조사구</button><button class="btn sm" data-p="start:map">지도에서</button><button class="btn sm" data-p="start:search">🔍 검색</button></div>' +
      viaHtml() +
      '<div class="nv-pick"><b>🔴 도착</b><div class="val">' + ptHtml(st.end) + '</div><button class="btn sm" id="nvSwap" title="출발·도착 바꾸기">⇅</button></div>' +
      '<div class="row" style="margin-top:0"><button class="btn sm" data-p="end:site">내 조사구</button><button class="btn sm" data-p="end:map">지도에서</button><button class="btn sm" data-p="end:search">🔍 검색</button></div>' +
      recentHtml() +
      '<label class="fld">경로 고르기</label><div class="nv-modes">' + MODES.map(function (m) {
        var a = st.alt[m.id];
        return '<button type="button" class="nv-mode' + (st.mode === m.id ? ' on' : '') + '" data-mode="' + m.id + '"><b>' + m.name + '</b>' + (m.sub ? '<i>' + m.sub + '</i>' : '') + '<small>' + (a ? fmtD(a.distance) + ' · ' + fmtT(a.duration) : (st.start && st.end ? '…' : '')) + '</small></button>';
      }).join('') + '</div>' +
      /* v6.8 「경로 보기」 버튼 없앰 — 출발·도착이 정해지면 4가지 경로를 바로 계산 */
      '<div id="nvOut">' + (st.route && st.alt[st.mode] === st.route ? summaryHtml() : (st.start && st.end ? '<p class="muted">🧭 경로를 계산하는 중…</p>' : '')) + '</div>' +
      (st.route ? '<div class="row"><button class="btn sm" id="nvClear">경로 지우기</button></div>' : '') +
      '<p class="muted">경로는 <b>카카오모빌리티 길찾기</b>(실시간 교통·회전 제한 반영)로 계산합니다. 카카오가 안 되거나 하루 무료 한도를 넘으면 OpenStreetMap 도로 자료(Valhalla·OSRM 공개 서버)로 계산하며, 이때는 교통 상황이 반영되지 않습니다. 운전 중에는 카카오맵·네이버지도·T맵 안내도 함께 확인하세요.</p>';
    var body = A().openSheet('🧭 어디고 길찾기', html);
    bindRecent(body);
    body.querySelectorAll('[data-p]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-p').split(':'), which = k[0];
        if (k[1] === 'map') pickOnMap(which);
        else if (k[1] === 'site') pickSite(which);
        else if (k[1] === 'search') pickSearch(which, '');
        else { A().toast('현재 위치를 확인하는 중…'); myPos().then(function (p) { if (!p) { A().toast('현재 위치를 확인하지 못했습니다 (위치 권한 확인)'); return; } setPt(which, p); }); }
      });
    });
    body.querySelectorAll('[data-vdel]').forEach(function (b) { b.addEventListener('click', function () { var i = +b.getAttribute('data-vdel'); setVia(st.via.filter(function (v, j) { return j !== i; })); }); });
    body.querySelectorAll('[data-vup]').forEach(function (b) { b.addEventListener('click', function () { var i = +b.getAttribute('data-vup'), l = st.via.slice(), t = l[i - 1]; l[i - 1] = l[i]; l[i] = t; setVia(l); }); });
    body.querySelectorAll('[data-fav]').forEach(function (b) { b.addEventListener('click', function () { goFav(b.getAttribute('data-fav')); }); });
    body.querySelector('[data-favset]').addEventListener('click', function () {
      var bd = A().openSheet('✎ 집·사무실 주소', '<div class="row"><button class="btn" style="flex:1" data-k="home">🏠 집 주소 저장·바꾸기</button><button class="btn" style="flex:1" data-k="work">🏢 사무실 주소 저장·바꾸기</button></div><div class="row"><button class="btn" data-k="back">← 길찾기 창</button></div>');
      bd.querySelectorAll('[data-k]').forEach(function (x) { x.addEventListener('click', function () { var k = x.getAttribute('data-k'); if (k === 'back') open({ noAuto: true }); else favSetup(k); }); });
    });
    body.querySelectorAll('[data-mode]').forEach(function (b) {
      b.addEventListener('click', function () {
        st.mode = b.getAttribute('data-mode'); lsSet('odigo_navMode2', st.mode);
        if (st.alt[st.mode]) { useRoute(st.alt[st.mode]); open(); }
        else if (st.start && st.end) go(); else open();
      });
    });
    body.querySelector('#nvSwap').addEventListener('click', function () { var t = st.start; st.start = st.end; st.end = t; st.via = st.via.slice().reverse(); st.via.forEach(function (v, i) { v.no = i + 1; }); st.alt = {}; open(); });
    var cl = body.querySelector('#nvClear'); if (cl) cl.addEventListener('click', function () { stop(); clearRoute(); st.end = null; st.via = []; st.calcKey = null; open({ noAuto: true }); });
    bindSummary(body);
    /* v6.8 출발·도착이 있고 지금 경로가 없으면 바로 계산 (같은 출발·도착·경로 종류는 한 번만) */
    if (st.start && st.end && !st.alt[st.mode]) {
      var ck = [st.start.lat, st.start.lng, st.end.lat, st.end.lng, st.mode].concat(st.via.map(function (v) { return v.lat + '/' + v.lng; })).join(',');
      if (st.calcKey !== ck) { st.calcKey = ck; setTimeout(go, 50); }
    }
    if (!st.start && !o.noAuto) myPos().then(function (p) { if (p && !st.start) { st.start = p; if (!st.picking) open({ noAuto: true }); } });
  }
  /* 고른 경로 먼저 계산 → 나머지 경로도 차례로 계산해 거리·시간 비교 표시
     v6.4 카카오 경로여도 나머지 3가지를 바로 계산(사용자 요청: 4가지 거리·시간 한 번에) → 한 번 보기에 카카오 4건 · 하루 9,500건 한도
     v7.0 경유지가 있으면 구간마다 1건씩 → 4 × (경유지 수 + 1)건 */
  function go() {
    var a = st.start, b = st.end, v = st.via, me = st.mode;
    function same() { return st.start === a && st.end === b && st.via === v; }
    route(a, b, me, false, false, v).then(function (r) {
      if (!same()) return;   /* 계산하는 사이 지점이 바뀌면 버림 */
      if (!r) { var o = $('nvOut'); if (o) o.innerHTML = '<p class="muted">경로를 찾지 못했습니다. <button class="btn sm" id="nvRetry">다시 계산</button></p>', o.querySelector('#nvRetry').addEventListener('click', function () { st.calcKey = null; go(); }); return; }
      st.alt[me] = r; rememberEnd(b);
      if (st.mode === me) { useRoute(r); fitRoute(); if (!st.picking) open(); }
      /* 카카오 경로면 다른 경로는 미리 계산하지 않음(무료 한도 아끼기) — 버튼을 누를 때 계산 */
      var rest = MODES.filter(function (m) { return m.id !== me && !st.alt[m.id]; }), k = 0, useK = r.src === 'kakao';
      (function next() {
        if (k >= rest.length || !same()) return;
        var m = rest[k++];
        setTimeout(function () {
          route(a, b, m.id, true, !useK, v).then(function (r2) {
            if (r2 && same()) { st.alt[m.id] = r2; var bt = document.querySelector('.nv-mode[data-mode="' + m.id + '"] small'); if (bt) bt.textContent = fmtD(r2.distance) + ' · ' + fmtT(r2.duration); }
            next();
          });
        }, useK ? 250 : 700);
      })();
    });
  }
  function summaryHtml() {
    var r = st.route;
    return '<div class="gift-sum">🚗 <b>' + esc(modeOf(r.mode).name) + '</b> · <b>' + fmtD(r.distance) + '</b> · 약 <b>' + fmtT(r.duration) + '</b> <small class="muted">(' + (r.src === 'kakao' ? '카카오 경로 · 실시간 교통·회전 제한 반영' : '교통 상황 미반영' + (r.src === 'osrm' ? ' · 보조 서버(빠른 길)' : '') + (KAKAO_RELAY && lsGet(KAKAO_OFF_KEY, '') === kstDay() ? ' · 오늘 카카오 무료 한도 다 씀' : KAKAO_RELAY && kakaoFailAt ? ' · 카카오 연결 안 됨' : '')) + ')</small>' +
      (r.src === 'kakao' ? '<div class="muted" style="font-size:12px;margin-top:3px">경로 색: ' + [[4, '원활'], [3, '서행'], [2, '지체'], [1, '정체'], [6, '사고'], [0, '정보 없음']].map(function (x) { return '<span style="display:inline-block;width:16px;height:6px;border-radius:3px;vertical-align:middle;background:' + (TS_COL[x[0]] || TS_NONE) + '"></span> ' + x[1]; }).join(' ') + '<br>경로를 계산한 때의 상태입니다</div>' : '') + '</div>' +
      (r.legs && r.legs.length > 1 ? '<div class="nv-legs">' + r.legs.map(function (l) { return '<div><span>' + esc(l.to) + '</span><b>' + fmtD(l.d) + ' · ' + fmtT(l.t) + '</b></div>'; }).join('') + '<small class="muted">경유지에 머무는 시간은 빠져 있습니다.</small></div>' : '') +
      '<div id="nvWx"></div>' +   /* v6.8 도착지 날씨(도착 예정 시각) */
      '<div class="row"><button class="btn primary" id="nvStart" style="flex:1">▶ 안내 시작 (핀 함께 보기)</button><button class="btn" id="nvFit">경로 전체 보기</button></div>' +
      '<label class="chk-all"><input type="checkbox" id="nvVoice"' + (st.voice ? ' checked' : '') + '> 🔊 음성 안내</label>' +
      '<label class="chk-all"><input type="checkbox" id="nvHz"' + (st.hzOn ? ' checked' : '') + '> 📷 단속카메라·🚧 돌발상황 표시·알림 <small class="muted" id="nvHzN">' + hzText() + '</small></label>' +
      '<details><summary class="muted">갈림길 ' + st.steps.length + '곳 보기</summary><div class="nv-steps">' + st.steps.map(function (s) { return '<div>' + s.icon + ' ' + esc(s.text) + ' <small class="muted">' + fmtD(s.distance) + '</small></div>'; }).join('') + '</div></details>' +
      '<div class="row"><button class="btn sm" data-ext="k">카카오맵으로</button><button class="btn sm" data-ext="n">네이버지도로</button><button class="btn sm" data-ext="t">T맵으로</button></div>' +
      (st.via.length ? '<p class="muted">네이버지도에는 경유지도 함께 보냅니다. 카카오맵·T맵은 도착지만 보냅니다.</p>' : '');
  }
  function bindSummary(body) {
    var sb = body.querySelector('#nvStart'); if (sb) sb.addEventListener('click', startGuide);
    var wx = body.querySelector('#nvWx');
    if (wx && st.route && st.end && window.OdigoWeather) {
      var at = Date.now() + (st.route.duration || 0) * 1000, t = new Date(at);
      OdigoWeather.fill(wx, st.end.lat, st.end.lng, st.end.name, at, '🌤 도착(' + t.getHours() + ':' + ('0' + t.getMinutes()).slice(-2) + ') 날씨');
    }
    var fb = body.querySelector('#nvFit'); if (fb) fb.addEventListener('click', fitRoute);
    var vb = body.querySelector('#nvVoice'); if (vb) vb.addEventListener('change', function () { setVoice(vb.checked); });
    var hb = body.querySelector('#nvHz'); if (hb) hb.addEventListener('change', function () { st.hzOn = hb.checked; lsSet(HZ_KEY, hb.checked ? '1' : '0'); hzDraw(); });
    body.querySelectorAll('[data-ext]').forEach(function (b) {
      b.addEventListener('click', function () {
        var e = st.end, n = encodeURIComponent(e.name || '목적지'), k = b.getAttribute('data-ext');
        var apps = { n: ['nmap://route/car?dlat=' + e.lat + '&dlng=' + e.lng + '&dname=' + n + st.via.map(function (v, i) { return '&v' + (i + 1) + 'lat=' + v.lat + '&v' + (i + 1) + 'lng=' + v.lng + '&v' + (i + 1) + 'name=' + encodeURIComponent(v.name || '경유지'); }).join('') + '&appname=odigo', 'https://map.naver.com/p/search/' + n],
          k: ['kakaomap://route?ep=' + e.lat + ',' + e.lng + '&by=CAR', 'https://map.kakao.com/link/to/' + n + ',' + e.lat + ',' + e.lng],
          t: ['tmap://route?goalname=' + n + '&goalx=' + e.lng + '&goaly=' + e.lat, 'https://tmap.life/route?goalx=' + e.lng + '&goaly=' + e.lat] }[k];
        A().openAppOrWeb(apps[0], apps[1]);
      });
    });
  }
  function setVoice(on) {
    st.voice = !!on; lsSet('odigo_navVoice', on ? '1' : '0');
    if (on) say('음성 안내를 켰습니다', true); else if (window.speechSynthesis) speechSynthesis.cancel();
  }

  /* ───── 경로 계산 (Valhalla → 실패하면 OSRM) ───── */
  function decode6(str) {
    var i = 0, la = 0, lo = 0, out = [];
    while (i < str.length) {
      var b, sh = 0, r = 0; do { b = str.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); la += (r & 1) ? ~(r >> 1) : (r >> 1);
      sh = 0; r = 0; do { b = str.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); lo += (r & 1) ? ~(r >> 1) : (r >> 1);
      out.push([lo / 1e6, la / 1e6]);
    }
    return out;
  }
  var VICON = { 1: '🚗', 2: '🚗', 3: '🚗', 4: '🏁', 5: '🏁', 6: '🏁', 9: '↗', 10: '↱', 11: '↱', 12: '↶', 13: '↶', 14: '↰', 15: '↰', 16: '↖', 18: '↗', 19: '↖', 20: '↗', 21: '↖', 23: '↗', 24: '↖', 26: '⟳', 27: '⟳', 37: '↗', 38: '↖' };
  function valhalla(a, b, mode) {
    var q = { locations: [{ lat: +a.lat.toFixed(6), lon: +a.lng.toFixed(6) }, { lat: +b.lat.toFixed(6), lon: +b.lng.toFixed(6) }],
      costing: 'auto', costing_options: { auto: modeOf(mode).opt }, language: 'ko-KR', units: 'kilometers' };
    return fetch(VALHALLA + '?json=' + encodeURIComponent(JSON.stringify(q))).then(function (r) { return r.json(); }).then(function (d) {
      var leg = d && d.trip && d.trip.legs && d.trip.legs[0]; if (!leg) return null;
      var c = decode6(leg.shape);
      return { src: 'valhalla', mode: mode, distance: d.trip.summary.length * 1000, duration: d.trip.summary.time, coords: c,
        steps: leg.maneuvers.map(function (m) {
          var v = m.verbal_pre_transition_instruction || m.instruction || '';
          if (/[A-Za-z]{3}/.test(v)) v = m.instruction || '';
          return { text: m.instruction || '', voice: v.trim(), icon: VICON[m.type] || '↑', distance: (m.length || 0) * 1000, time: m.time || 0, si: Math.min(m.begin_shape_index || 0, c.length - 1), loc: c[Math.min(m.begin_shape_index || 0, c.length - 1)] };
        }) };
    });
  }
  function osrm(a, b, mode) {
    var url = OSRM + a.lng.toFixed(6) + ',' + a.lat.toFixed(6) + ';' + b.lng.toFixed(6) + ',' + b.lat.toFixed(6) + '?overview=full&geometries=geojson&steps=true';
    return fetch(url).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || d.code !== 'Ok' || !d.routes || !d.routes[0]) return null;
      var r = d.routes[0];
      return { src: 'osrm', mode: mode, distance: r.distance, duration: r.duration, coords: r.geometry.coordinates,
        steps: (r.legs[0] && r.legs[0].steps || []).filter(function (s) { return s.maneuver; }).map(function (s) { var t = osrmText(s); return { text: t[0], voice: t[0], icon: t[1], distance: s.distance, time: s.duration || 0, loc: s.maneuver.location }; }) };
    });
  }
  function kstDay() { return new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); }
  var kakaoFailAt = 0;   /* 연결 오류가 나면 10분 동안 카카오를 다시 부르지 않음 (한도 아끼기) */
  function kakaoReady() { return !!KAKAO_RELAY && lsGet(KAKAO_OFF_KEY, '') !== kstDay() && Date.now() - kakaoFailAt > 600000; }
  /* 카카오 안내 타입 → 화살표 (문서 guide type 표) */
  function kIcon(t) {
    if (t === 100) return '🚗'; if (t === 101) return '🏁'; if (t === 1000) return '📍';
    if (t === 1 || t === 26 || t === 25 || t === 24) return '↰'; if (t === 2 || t === 20 || t === 21 || t === 22) return '↱';
    if (t === 5 || t === 27 || t === 28 || t === 82 || t === 8 || t === 11 || t === 43 || t === 46 || t === 48) return '↖';
    if (t === 6 || t === 18 || t === 19 || t === 83 || t === 9 || t === 12 || t === 44 || t === 47 || t === 49) return '↗';
    if (t === 3) return '↶'; if ((t >= 30 && t <= 41) || (t >= 70 && t <= 81)) return '⟳';
    return '↑';
  }
  /* 카카오모빌리티 자동차 길찾기 — 회전 금지·실시간 교통 반영. 화면 형식(coords·steps)으로 바꿔 돌려줌 */
  function kakao(a, b, mode) {
    var pm = KPRI[mode] || KPRI.mix;
    var o = a.lng.toFixed(6) + ',' + a.lat.toFixed(6) + (a.cur && st.guiding && isFinite(st.carH) ? ',angle=' + Math.round(st.carH) % 360 : '');
    var q = 'origin=' + encodeURIComponent(o) + '&destination=' + encodeURIComponent(b.lng.toFixed(6) + ',' + b.lat.toFixed(6)) + '&priority=' + pm[0] + (pm[1] ? '&avoid=' + pm[1] : '');
    return fetch(KAKAO_RELAY.replace(/\/$/, '') + '/directions?' + q).then(function (r) {
      if (r.status === 429) { lsSet(KAKAO_OFF_KEY, kstDay()); return null; }   /* 오늘 무료 한도 다 씀 → 오늘은 무료 경로 */
      if (!r.ok) { if (r.status >= 500) kakaoFailAt = Date.now(); return null; }
      return r.json();
    }).then(function (d) {
      var rt = d && d.routes && d.routes[0];
      if (!rt || rt.result_code !== 0) return null;
      var c = [], ts = [], ns = [], steps = [], gs = [];   /* ts[i] = c[i]→c[i+1] 구간의 교통 상태 */
      (rt.sections || []).forEach(function (sec) {
        (sec.roads || []).forEach(function (rd) { var v = rd.vertexes || []; for (var i = 0; i + 1 < v.length; i += 2) { var p = [v[i], v[i + 1]]; var l = c[c.length - 1]; if (!l || l[0] !== p[0] || l[1] !== p[1]) { if (l) { ts[c.length - 1] = rd.traffic_state || 0; ns[c.length - 1] = rd.name || ''; } c.push(p); } } });
        gs = gs.concat(sec.guides || []);
      });
      if (c.length < 2) return null;
      gs.forEach(function (g, i) {
        var nx = gs[i + 1], txt = g.guidance || g.name || '';
        if (g.type === 101) txt = '목적지 도착';
        steps.push({ text: txt, voice: txt, icon: kIcon(g.type), distance: nx ? nx.distance || 0 : 0, time: nx ? nx.duration || 0 : 0, loc: [g.x, g.y] });
      });
      return { src: 'kakao', mode: mode, distance: rt.summary.distance, duration: rt.summary.duration, coords: c, ts: ts, ns: ns, steps: steps };
    });
  }
  /* 한 구간(두 지점): 카카오 → Valhalla → OSRM */
  function leg(a, b, mode, noKakao) {
    if (distM(a.lat, a.lng, b.lat, b.lng) < 15) {   /* 거의 같은 자리면 서버를 부르지 않음 */
      var c = [[a.lng, a.lat], [b.lng, b.lat]];
      return Promise.resolve({ src: 'same', mode: mode, distance: 0, duration: 0, coords: c, steps: [{ text: '출발', voice: '출발', icon: '🚗', distance: 0, time: 0, loc: c[0] }, { text: '목적지 도착', voice: '목적지 도착', icon: '🏁', distance: 0, time: 0, loc: c[1] }] });
    }
    var KR = A().inKorea;   /* v9.6 해외 구간은 카카오를 부르지 않음 */
    var first = !noKakao && kakaoReady() && KR(a.lat, a.lng) && KR(b.lat, b.lng) ? kakao(a, b, mode).catch(function () { kakaoFailAt = Date.now(); return null; }) : Promise.resolve(null);
    return first.then(function (r) { return r || valhalla(a, b, mode); }).catch(function () { return null; }).then(function (r) {
      return r || osrm(a, b, mode).catch(function () { return null; });
    });
  }
  /* 갈림길의 경로 위 번호(si)가 없으면 가장 가까운 점(앞쪽으로)을 찾음 — 구간마다 따로 해야 왔던 길을 되돌아갈 때 다른 구간과 섞이지 않음 */
  function fixSi(r) {
    var c = r.coords, last = 0;
    r.steps.forEach(function (sp) {
      if (sp.si == null) { var b = 1e9, bi = last; for (var j = last; j < c.length; j++) { var d = distM(sp.loc[1], sp.loc[0], c[j][1], c[j][0]); if (d < b) { b = d; bi = j; } if (d < 2) break; } sp.si = bi; }
      last = sp.si;
    });
    return r;
  }
  /* v7.0 구간들을 한 경로로 이어 붙임. viaSi = 경유지마다 경로 위 번호 */
  function join(rs, pts, mode) {
    var out = { mode: mode, distance: 0, duration: 0, coords: [], ts: [], ns: [], steps: [], viaSi: [], legs: [] }, src = {};
    rs.forEach(function (r, i) {
      fixSi(r); src[r.src] = 1;
      var base = out.coords.length, v = pts[i + 1], lastLeg = i === rs.length - 1;
      r.steps.forEach(function (sp, k) {
        var q = {}; for (var x in sp) q[x] = sp[x]; q.si = sp.si + base;
        if (!lastLeg) { q.text = String(q.text || '').replace(/목적지/g, '경유지'); q.voice = String(q.voice || '').replace(/목적지/g, '경유지'); }
        if (k === 0 && i > 0) { var pv = out.steps[out.steps.length - 1]; pv.distance = q.distance; pv.time = q.time; return; }   /* 다음 구간의 「출발」은 경유지 안내에 합침 */
        if (k === r.steps.length - 1 && !lastLeg) { q.text = '경유지 ' + v.no + ' · ' + v.name; q.voice = '경유지 ' + v.no + ', ' + v.name; q.icon = '📍'; q.si = base + r.coords.length - 1; q.distance = q.time = 0; }
        out.steps.push(q);
      });
      for (var t = 0; t < r.coords.length; t++) { out.ts.push((r.ts && r.ts[t]) || 0); out.ns.push((r.ns && r.ns[t]) || ''); }
      out.coords = out.coords.concat(r.coords);
      if (!lastLeg) out.viaSi.push(out.coords.length - 1);
      out.distance += r.distance; out.duration += r.duration;
      out.legs.push({ to: (i ? '경유' + pts[i].no : '출발') + ' → ' + (lastLeg ? '도착' : '경유' + v.no + ' ' + v.name), d: r.distance, t: r.duration });
    });
    out.src = src.osrm ? 'osrm' : src.valhalla ? 'valhalla' : 'kakao';
    return out;
  }
  function route(a, b, mode, quiet, noKakao, via) {
    if (!a || !b) return Promise.resolve(null);
    if (!quiet) A().toast('경로를 계산하는 중…');
    var pts = [a].concat(via || [], [b]), rs = [];
    function next() {
      var i = rs.length; if (i >= pts.length - 1) return Promise.resolve(join(rs, pts, mode));
      return leg(pts[i], pts[i + 1], mode, noKakao).then(function (r) {
        if (!r) return null;   /* 한 구간이라도 없으면 경로 없음 */
        rs.push(r);
        var wait = rs.length < pts.length - 1 && (r.src === 'valhalla' || r.src === 'osrm') ? 500 : 0;   /* 공개 서버는 천천히 */
        return new Promise(function (ok) { setTimeout(ok, wait); }).then(next);
      });
    }
    return next().then(function (r) {
      if (!r && !quiet) A().toast('경로를 찾지 못했습니다 (인터넷 확인, 도로에서 너무 먼 위치일 수 있습니다)');
      return r;
    });
  }
  function arrowImg() {
    var c = document.createElement('canvas'); c.width = 44; c.height = 44; var g = c.getContext('2d');
    g.translate(22, 22); g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-7, -11); g.lineTo(7, 0); g.lineTo(-7, 11);   /* 오른쪽(=선 방향)을 가리키는 꺾쇠 */
    g.lineWidth = 9; g.strokeStyle = '#0b3a67'; g.stroke();
    g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke();
    return g.getImageData(0, 0, 44, 44);
  }
  /* 지나온 길 지우기: 경로에서 지금 위치와 가장 가까운 점(앞쪽으로만 찾음)부터 남은 선만 그림 */
  /* v4.5 진행 위치 = 경로 선분 중 가장 가까운 곳(앞쪽 위주로 찾음) → 지나온 길 지우기·갈림길 넘기기·남은 거리에 씀 */
  /* v6.8 정확도: ① 진행 위치는 지금 위치에서 앞쪽 400m(빠르면 더) 안에서만 찾음
     — 인터체인지처럼 경로가 자기 자신 가까이 지나갈 때 앞 구간으로 건너뛰어 고리 길을 건너질러 그리던 문제
     ② 경로 25m 안이면 자동차·남은 선을 경로 위 점에 붙여 그림 (GPS 흔들림으로 선이 풀밭을 가로지르지 않게) */
  function trim(la, lo, spd) {
    var c = st.route.coords, best = 1e9, bi = st.ci, bt = 0, from = Math.max(0, st.ci - 3), base = st.cum[st.ci] || 0;
    var ahead = 400 + Math.max(0, spd || 0) * 8;
    /* v7.0 다음 경유지에 닿기 전에는 그 뒤 구간으로 넘어가지 않음 (같은 길로 되돌아 나올 때 경유지를 건너뛰지 않게) */
    var hi = st.via.length && st.route.viaSi && st.route.viaSi.length ? st.route.viaSi[0] : c.length - 1; from = Math.max(0, Math.min(from, hi - 1));
    for (var i = from; i < hi; i++) {
      if (st.cum[i] - base > ahead) break;
      var q = segP(la, lo, c[i], c[i + 1]); if (q[0] < best - 0.5) { best = q[0]; bi = i; bt = q[1]; }
    }
    if (best >= 80) {   /* 앞쪽에 없으면(터널·GPS 끊김 뒤) 넓게 찾되 아주 가까울 때만 인정 */
      var b2 = 1e9, i2 = -1, t2 = 0;
      for (var j = from; j < Math.min(hi, st.ci + 2000); j++) { var q2 = segP(la, lo, c[j], c[j + 1]); if (q2[0] < b2) { b2 = q2[0]; i2 = j; t2 = q2[1]; } }
      if (b2 < 30) { best = b2; bi = i2; bt = t2; }
    }
    if (best < 80) st.ci = bi; else bt = 0;
    bi = st.ci;
    var a = c[bi], nx = c[Math.min(bi + 1, c.length - 1)];
    var sp = [a[0] + (nx[0] - a[0]) * bt, a[1] + (nx[1] - a[1]) * bt];   /* 경로 위 가장 가까운 점 */
    st.pg = st.cum[bi] + (st.cum[Math.min(bi + 1, c.length - 1)] - st.cum[bi]) * bt;
    var on = best < 25, head = on ? sp : [lo, la];
    var src = A().map.getSource('nv-route');
    if (src) src.setData(routeData([head].concat(c.slice(bi + 1)), st.route.ts, bi));
    return { d: best, snap: on ? [sp[1], sp[0]] : null };
  }
  function bearing(a1, o1, a2, o2) {
    var f1 = a1 * Math.PI / 180, f2 = a2 * Math.PI / 180, dl = (o2 - o1) * Math.PI / 180;
    return (Math.atan2(Math.sin(dl) * Math.cos(f2), Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl)) * 180 / Math.PI + 360) % 360;
  }
  /* 자동차 표시 (진행 방향으로 회전) */
  function carMarker(la, lo) {
    if (!st.car) {
      var el = document.createElement('div'); el.className = 'nv-car';
      el.innerHTML = '<svg viewBox="0 0 48 48" width="48" height="48"><circle cx="24" cy="24" r="21" fill="#e03131" stroke="#fff" stroke-width="3.5"/><path d="M24 10 L33 34 L24 29 L15 34 Z" fill="#fff" stroke-linejoin="round"/></svg>';   /* v5.9 빨간 원 안에 흰 화살표 */
      st.car = new maplibregl.Marker({ element: el, rotationAlignment: 'map', pitchAlignment: 'map', anchor: 'center' }).setLngLat([lo, la]).addTo(A().map);
    }
    st.car.setLngLat([lo, la]); st.car.setRotation(st.carH);
  }
  /* 3D 따라가기: 기울임 55°, 진행 방향이 위, 차는 화면 아래쪽(위 여백을 크게) */
  function camera(la, lo, quick) {
    if (!st.follow) return;
    var map = A().map; st.prog = true;
    map.easeTo({ center: [lo, la], bearing: st.carH, pitch: 55, zoom: Math.max(16, Math.min(map.getZoom(), 18)), padding: { top: Math.round(window.innerHeight * 0.42), bottom: 0, left: 0, right: 0 }, duration: quick ? 400 : 900, essential: true });
    setTimeout(function () { st.prog = false; }, quick ? 450 : 950);
  }
  function navMode(on) {
    document.body.classList.toggle('nav-mode', !!on);
    var map = A().map;
    if (!on) {
      if (st.car) { st.car.remove(); st.car = null; }
      st.prog = true; map.easeTo({ pitch: 0, bearing: 0, padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 600 }); setTimeout(function () { st.prog = false; }, 650);
      var nb = $('navBar'); nb.style.transform = '';
    }
  }
  function useRoute(r) {
    st.route = r; st.steps = r.steps; st.idx = 1; st.said = {}; st.ci = 0; st.offCnt = 0; st.pg = 0;
    var c = r.coords; st.cum = [0]; for (var i = 1; i < c.length; i++) st.cum.push(st.cum[i - 1] + distM(c[i - 1][1], c[i - 1][0], c[i][1], c[i][0]));
    draw(); hzLoad(r);
  }
  /* v8.3 경로를 교통 상태 색으로: 카카오 응답의 도로별 traffic_state (0 정보 없음 · 1 정체 · 2 지체 · 3 서행 · 4 원활 · 6 사고)
     색은 교통상황 지도와 같음. 정보 없음과 카카오가 아닌 경로는 예전처럼 파랑
     k 'a' = 전체 선(테두리·화살표), k 's' = 같은 상태끼리 묶은 색 선 */
  var TS_COL = { 1: '#d9230f', 2: '#f76707', 3: '#f2b705', 4: '#2b9a3e', 6: '#862e9c' }, TS_NONE = '#1c7ed6';
  function routeData(co, ts, from) {
    function line(p, a) { return { type: 'Feature', properties: p, geometry: { type: 'LineString', coordinates: a } }; }
    var out = [line({ k: 'a', h: ts && ts.some(Boolean) ? 1 : 0 }, co)], i = 0;
    while (i < co.length - 1) {
      var t = (ts && ts[from + i]) || 0, j = i + 1;
      while (j < co.length - 1 && ((ts && ts[from + j]) || 0) === t) j++;
      out.push(line({ k: 's', t: t }, co.slice(i, j + 1))); i = j;
    }
    return { type: 'FeatureCollection', features: out };
  }
  function draw() {
    /* v8.4 지도가 다 열리기 전에 경로가 먼저 나오면 지도를 기다렸다가 그림 */
    if (!A().map.style || !A().map.style._loaded) { setTimeout(function () { if (st.route) draw(); }, 400); return; }
    var map = A().map, data = routeData(st.route.coords, st.route.ts, 0);
    if (map.getSource('nv-route')) map.getSource('nv-route').setData(data);
    else {
      var under = window.OdigoIconBase ? OdigoIconBase(map) : undefined;   /* v8.2 주차장·CCTV·영상보기 아이콘 밑에 */
      map.addSource('nv-route', { type: 'geojson', data: data });
      map.addLayer({ id: 'nv-route-case', type: 'line', source: 'nv-route', filter: ['==', ['get', 'k'], 'a'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['match', ['get', 'h'], 1, '#0b3a67', '#fff'],   /* 교통 색 경로는 남색 테두리 → 교통상황 선과 구분 */ 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 8, 16, 19]   /* v5.9 더 굵게 */ } }, under);
      map.addLayer({ id: 'nv-route', type: 'line', source: 'nv-route', filter: ['==', ['get', 'k'], 's'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['match', ['get', 't'], 1, TS_COL[1], 2, TS_COL[2], 3, TS_COL[3], 4, TS_COL[4], 6, TS_COL[6], TS_NONE], 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 5, 16, 13] } }, under);
      /* v4.3 경로 위 진행 방향 화살표 (중간중간) */
      if (!map.hasImage('nv-arrow')) map.addImage('nv-arrow', arrowImg(), { pixelRatio: 2 });
      map.addLayer({ id: 'nv-arrows', type: 'symbol', source: 'nv-route', filter: ['==', ['get', 'k'], 'a'], layout: { 'symbol-placement': 'line', 'symbol-spacing': ['interpolate', ['linear'], ['zoom'], 10, 70, 16, 120], 'icon-image': 'nv-arrow', 'icon-size': ['interpolate', ['linear'], ['zoom'], 10, .6, 16, 1], 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true } }, under);
    }
    st.markers.forEach(function (m) { m.remove(); }); st.markers = [];
    [['s', '출', st.start]].concat(st.via.map(function (v) { return ['v', String(v.no), v]; }), [['e', '도', st.end]]).forEach(function (x) {
      if (!x[2]) return;
      var el = document.createElement('div'); el.className = 'nv-flag ' + x[0]; el.textContent = x[1];
      st.markers.push(new maplibregl.Marker({ element: el }).setLngLat([x[2].lng, x[2].lat]).addTo(map));
    });
  }
  function clearRoute() {
    var map = A().map;
    ['nv-arrows', 'nv-route', 'nv-route-case'].forEach(function (id) { if (map.getLayer(id)) map.removeLayer(id); });
    if (map.getSource('nv-route')) map.removeSource('nv-route');
    st.markers.forEach(function (m) { m.remove(); }); st.markers = [];
    st.route = null; st.steps = []; st.alt = {};
    hzClear();
  }
  function fitRoute() {
    if (!st.route) return;
    try { A().map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); } catch (e) {}
    var b = new maplibregl.LngLatBounds(); st.route.coords.forEach(function (c) { b.extend(c); });
    var sh = document.getElementById('sheet').hidden ? 0 : document.getElementById('sheet').getBoundingClientRect().height;
    A().map.fitBounds(b, { pitch: 0, bearing: 0, padding: { top: st.guiding ? 140 : 80, left: 40, right: 70, bottom: Math.min(window.innerHeight - 220, sh + 40) }, maxZoom: 16, duration: 600 });
  }

  /* ───── 안내 (위쪽 막대 + 음성) ───── */
  function startGuide() {
    if (!st.route) return;
    st.guiding = true; st.idx = 1; st.said = {}; st.ci = 0; st.follow = true; st.prev = null;
    A().closeSheet();
    if (A().stopLocate) A().stopLocate();   /* 안내 중에는 파란 점 대신 자동차 표시 */
    navMode(true);
    var c0 = st.route.coords; st.carH = c0.length > 1 ? bearing(c0[0][1], c0[0][0], c0[Math.min(3, c0.length - 1)][1], c0[Math.min(3, c0.length - 1)][0]) : 0;
    carMarker(c0[0][1], c0[0][0]); camera(c0[0][1], c0[0][0]);
    if (st.watch == null && navigator.geolocation) st.watch = navigator.geolocation.watchPosition(onPos, function () {}, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
    spNow(); bar(null);
    /* 휴대폰은 버튼을 누른 순간에 처음 말해야 음성이 열림 */
    var s1 = st.steps[1];
    say('경로 안내를 시작합니다. ' + modeOf(st.route.mode).name + ', ' + sayDist(st.route.distance) + '.' + (s1 ? ' ' + sayDist(st.steps[0].distance) + ' 앞, ' + s1.voice : ''));
    A().toast('안내를 시작합니다 · 조사구 핀은 그대로 보입니다');
  }
  function stop() {
    st.guiding = false;
    if (st.watch != null) { try { navigator.geolocation.clearWatch(st.watch); } catch (e) {} st.watch = null; }
    if (window.speechSynthesis) try { speechSynthesis.cancel(); } catch (e) {}
    $('navBar').hidden = true;
    bottom(null);
    navMode(false);
  }
  /* v4.5 경로까지 거리 = 꼭짓점이 아니라 선분까지 거리 (고속도로처럼 꼭짓점이 드문 곳에서 잘못 「벗어남」 되던 것 고침) */
  /* 선분까지 거리와 선분 위 위치(0~1) */
  function segP(la, lo, a, b) {
    var k = Math.cos(la * Math.PI / 180) * 111320, M = 110540;
    var ax = (a[0] - lo) * k, ay = (a[1] - la) * M, bx = (b[0] - lo) * k, by = (b[1] - la) * M;
    var dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
    var x = ax + t * dx, y = ay + t * dy; return [Math.sqrt(x * x + y * y), t];
  }
  function segD(la, lo, a, b) {
    var k = Math.cos(la * Math.PI / 180) * 111320, M = 110540;
    var ax = (a[0] - lo) * k, ay = (a[1] - la) * M, bx = (b[0] - lo) * k, by = (b[1] - la) * M;
    var dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
    var x = ax + t * dx, y = ay + t * dy; return Math.sqrt(x * x + y * y);
  }
  function offRoute(la, lo) {
    var best = 1e9, c = st.route.coords, from = Math.max(0, st.ci - 20), to = Math.min(c.length - 1, st.ci + 800);
    for (var i = from; i < to; i++) { var d = segD(la, lo, c[i], c[i + 1]); if (d < best) { best = d; if (d < 5) break; } }
    return best;
  }
  /* 지금 위치에서 남은 경유지 → 도착지로 다시 계산 */
  function reroute(pos) {
    var a = st.start, b = st.end, v = st.via, md = st.mode;
    route(a, b, md, true, false, v).then(function (r) {
      if (!st.guiding || st.start !== a || st.end !== b || st.via !== v) return;
      if (r) { st.alt = {}; st.alt[md] = r; useRoute(r); A().toast('새 경로로 안내합니다'); }
      bar(pos);
    });
  }
  /* v7.0 경유지 도착: 경유지 또는 그 앞 도로에서 40m(빠르거나 GPS가 흔들리면 조금 더) 안 */
  function viaCheck(la, lo, spd, acc) {
    var v = st.via[0], q = st.route.viaSi && st.route.viaSi.length ? st.route.coords[st.route.viaSi[0]] : null, lim = Math.max(40, Math.min(80, acc * 1.5), spd * 1.5);
    if (Math.min(distM(la, lo, v.lat, v.lng), q ? distM(la, lo, q[1], q[0]) : 1e9) > lim) return;
    if (st.route.viaSi) st.route.viaSi = st.route.viaSi.slice(1);
    st.start = { name: '현재 위치', lat: la, lng: lo, cur: true };
    st.via = st.via.slice(1); st.alt = {}; st.alt[st.mode] = st.route;   /* 다른 종류 경로는 지난 경유지가 들어 있어 버림 */
    var nx = st.via[0];
    say('경유지 ' + v.no + '에 도착했습니다. 다음은 ' + (nx ? '경유지 ' + nx.no + ', ' + nx.name : '목적지') + '입니다.');
    A().toast('📍 경유지 ' + v.no + ' 도착 · ' + v.name);
  }
  function viaSkip() {
    var v = st.via[0]; if (!v) return;
    var pos = st.prev || [st.start.lat, st.start.lng];
    st.start = { name: '현재 위치', lat: pos[0], lng: pos[1], cur: true }; if (st.route.viaSi) st.route.viaSi = st.route.viaSi.slice(1);
    st.via = st.via.slice(1); st.lastReroute = Date.now(); st.offCnt = 0;
    A().toast('경유지 ' + v.no + '을 건너뛰고 다시 계산합니다');
    reroute(pos);
  }
  function onPos(p) {
    if (!st.guiding || !st.route) return;
    var la = p.coords.latitude, lo = p.coords.longitude, spd = p.coords.speed || 0, gh = p.coords.heading;
    /* 진행 방향: GPS 방향(움직일 때) → 없으면 직전 위치에서 5m 넘게 움직인 방향 */
    if (gh != null && !isNaN(gh) && spd > 1) st.carH = gh;
    else if (st.prev && distM(st.prev[0], st.prev[1], la, lo) > 5) st.carH = bearing(st.prev[0], st.prev[1], la, lo);
    if (!st.prev || distM(st.prev[0], st.prev[1], la, lo) > 5) st.prev = [la, lo];
    /* v4.5 갈림길 넘기기: 경로 위 진행 위치가 갈림길을 10m 넘게 지나면 다음으로 (예전: 갈림길 25m 안에 GPS가 찍혀야만 → 고속에서 놓쳐 안내가 멈추던 문제) */
    var tr = trim(la, lo, spd), cp = tr.snap || [la, lo];   /* v6.8 경로 가까이면 차를 경로 위에 */
    carMarker(cp[0], cp[1]); camera(cp[0], cp[1], true);
    if (st.via.length) viaCheck(la, lo, spd, p.coords.accuracy || 0);
    while (st.idx < st.steps.length - 1 && st.pg > st.cum[st.steps[st.idx].si] + 10) st.idx++;
    var end = st.end, left = distM(la, lo, end.lat, end.lng);
    if (left < 30 && !st.via.length) { /* v7.0 경유지가 남았으면 도착이 아님 (같은 곳으로 돌아오는 출장) */ if (!st.said.arr) { st.said.arr = 1; say('목적지 근처에 도착했습니다. 안내를 마칩니다.'); } bar(null, true); return; }
    /* 경로에서 80m 넘게 벗어나면 다시 계산 (30초에 한 번까지) */
    /* 다시 탐색: 경로 선에서 (60m 또는 GPS 오차의 2배) 넘게 떨어진 위치가 2번 연속일 때만 · 오차 100m 넘는 위치는 무시 */
    var acc = p.coords.accuracy || 0, offD = offRoute(la, lo), lim = Math.max(60, acc * 2);
    if (acc <= 100 && offD > lim) st.offCnt = (st.offCnt || 0) + 1; else if (offD <= lim) st.offCnt = 0;
    if (st.offCnt >= 2 && Date.now() - st.lastReroute > 15000) {
      st.offCnt = 0;
      st.lastReroute = Date.now(); A().toast('경로를 벗어나 다시 계산합니다'); say('경로를 벗어나 다시 계산합니다');
      st.start = { name: '현재 위치', lat: la, lng: lo, cur: true };
      reroute([la, lo]);
      return;
    }
    /* 음성: 빠르면(시속 60km 넘게) 1km·300m 앞, 아니면 500m·150m 앞에서 한 번씩 */
    var s = st.steps[st.idx];
    if (s) {
      var dN = Math.max(0, st.cum[s.si] - st.pg), far = spd > 16 ? 1000 : 500, near = spd > 16 ? 300 : 150, k = st.idx;
      if (dN <= near && !st.said['n' + k]) { st.said['n' + k] = st.said['f' + k] = 1; say(s.voice); }
      else if (dN <= far && dN > near * 1.5 && !st.said['f' + k]) { st.said['f' + k] = 1; say(sayDist(dN) + ' 앞, ' + s.voice); }
    }
    hzCheck(la, lo, spd);
    spNow(!tr.snap);
    bar([la, lo]);
  }
  function bar(pos, arrived) {
    var el = $('navBar'); el.hidden = false;
    var s = st.steps[Math.min(st.idx, st.steps.length - 1)], t = arrived ? ['목적지 근처에 도착했습니다', '🏁'] : [s ? s.text : '', s ? s.icon : '↑'];
    var total = st.cum[st.cum.length - 1] || st.route.distance, pg = st.pg || 0;
    var dNext = s ? Math.max(0, st.cum[s.si] - pg) : 0;
    var remain = Math.max(0, total - pg), rtime = 0, cur = st.steps[st.idx - 1];
    for (var i = st.idx; i < st.steps.length; i++) rtime += st.steps[i].time || 0;
    if (cur) { var segL = Math.max(1, st.cum[s ? s.si : st.cum.length - 1] - st.cum[cur.si]); rtime += (cur.time || 0) * Math.min(1, dNext / segL); }
    if (!rtime && st.route.distance) rtime = st.route.duration * remain / st.route.distance;
    bottom(arrived ? null : { d: remain, t: rtime });
    el.innerHTML = '<div class="nv-main"><span class="nv-turn">' + t[1] + '</span><span class="nv-txt">' + (arrived ? '' : '<span class="nv-dist">' + fmtD(dNext) + '</span>') + '<b>' + esc(t[0]) + '</b>' +
      '<span class="nv-sum">' + esc(st.end.name) + (st.hzNext ? ' <span class="nv-hz">' + st.hzNext + '</span>' : '') + '</span></span>' +
      '<button class="nv-voice" id="nbVoice" title="음성 안내 켜기·끄기">' + (st.voice ? '🔊' : '🔇') + '</button></div>' +
      (arrived ? '' : spHtml()) +
      (st.via.length && !arrived ? '<div class="nv-next">📍 경유' + st.via[0].no + ' <b>' + esc(st.via[0].name) + '</b>' + (st.route.viaSi && st.route.viaSi.length ? ' <span>' + fmtD(Math.max(0, st.cum[st.route.viaSi[0]] - pg)) + '</span>' : '') + '<button class="btn sm" id="nbSkip">건너뛰기</button></div>' : '') +
      '<div class="row">' + (st.follow ? '' : '<button class="btn primary" id="nbMe">🚗 현위치</button>') + '<button class="btn" id="nbFit">경로 전체</button><button class="btn" id="nbInfo">길찾기 창</button><button class="btn danger" id="nbEnd" style="margin-left:auto">안내 끝내기</button></div>';
    el.querySelector('#nbVoice').onclick = function () { setVoice(!st.voice); this.textContent = st.voice ? '🔊' : '🔇'; };
    el.querySelector('#nbFit').onclick = function () { st.follow = false; navMode(true); fitRoute(); bar(pos, arrived); };
    var me = el.querySelector('#nbMe'); if (me) me.onclick = function () { st.follow = true; var q = st.prev || (pos ? pos : null); if (q) camera(q[0], q[1]); bar(pos, arrived); };
    var sk = el.querySelector('#nbSkip'); if (sk) sk.onclick = viaSkip;
    el.querySelector('#nbInfo').onclick = function () { open({ noAuto: true }); };
    el.querySelector('#nbEnd').onclick = function () { var end = st.end; stop(); clearRoute(); A().toast('안내를 끝냈습니다'); if (window.OdigoRoute) OdigoRoute.afterNav(end); };
    bindDrag(el);
    if (arrived) { st.guiding = false; if (st.watch != null) { try { navigator.geolocation.clearWatch(st.watch); } catch (e) {} st.watch = null; } }
  }
  if (window.speechSynthesis) try { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = function () {}; } catch (e) {}

  /* ───── v4.5 아래쪽 남은 시간·거리·도착 예정 ───── */
  function bottom(v) {
    var el = document.getElementById('nvBottom');
    if (!v) { if (el) el.hidden = true; return; }
    if (!el) { el = document.createElement('div'); el.id = 'nvBottom'; el.className = 'nv-bottom'; document.body.appendChild(el); }
    var eta = new Date(Date.now() + v.t * 1000);
    el.innerHTML = '<span><small>남은 시간</small><b>' + fmtT(v.t) + '</b></span><span><small>남은 거리</small><b>' + fmtD(v.d) + '</b></span><span><small>도착 예정</small><b>' + eta.getHours() + ':' + ('0' + eta.getMinutes()).slice(-2) + '</b></span>';
    el.hidden = false;
  }

  /* ───── v4.5 단속카메라·과속방지턱 ─────
     ① 공공데이터 「전국무인교통단속카메라표준데이터」 → GitHub Actions가 만든 정적 파일(CAM_BASE/{격자}.json, [[위도,경도,제한속도,구분],…]) — 파일이 없으면 건너뜀
     (OpenStreetMap Overpass 공개 서버는 앱 요청을 막고(502) 한국 자료도 거의 없어 쓰지 않음 · 과속방지턱은 전국 공공데이터가 없어 지자체 자료를 모아야 함)
     경로에서 35m 안의 것만 표시, 앞쪽 카메라 300m(빠르면 600m)·방지턱 100m 앞에서 음성 */
  var HZ_KEY = 'odigo_navHz', CAM_BASE = (location.pathname.indexOf('/odigo') === 0 || location.hostname === 'localhost' && !/\/home\//.test(location.pathname) ? 'data/cameras/' : 'https://ubaldos00-ship-it.github.io/odigo/data/cameras/');
  st.hzOn = lsGet(HZ_KEY, '1') === '1'; st.hz = []; st.hzMk = [];
  function hzText() {
    if (!st.hz.length) return st.route ? '(경로 위 자료 없음)' : '';
    function n(k) { return st.hz.filter(function (h) { return h.k === k; }).length; }
    return '(카메라 ' + n('cam') + ' · 돌발 ' + n('ev') + ' · 주의구간 ' + n('ct') + (n('bump') ? ' · 방지턱 ' + n('bump') : '') + ')';
  }
  /* v6.6 돌발·주의구간 이름과 음성 */
  function evName(h) { return h.k === 'ct' ? '주의운전구간' : /공사/.test(h.et) ? '공사 구간' : /사고/.test(h.et) ? '교통사고' : h.et === '기상' ? '기상 악화 구간' : h.et === '재난' ? '재난 통제 구간' : '돌발 상황'; }
  function evSay(h) {
    if (h.k === 'ct') return '주의운전구간입니다' + (h.msg ? '. ' + h.msg.slice(0, 40) : '');
    return evName(h) + (h.blk && h.blk !== '0' ? ', ' + h.blk + (/차로/.test(h.blk) ? '' : ' 차로') + ' 통제' : '') + '가 있습니다';
  }
  function evIco(h) { return window.OdigoITS ? OdigoITS.ico(h) : '⚠️'; }
  function hzClear() { st.hzMk.forEach(function (m) { m.remove(); }); st.hzMk = []; st.hz = []; st.hzNext = ''; }
  function nearIdx(la, lo, c) { var best = 1e9, bi = -1; for (var i = 0; i < c.length - 1; i++) { var d = segD(la, lo, c[i], c[i + 1]); if (d < best) { best = d; bi = i; } } return [best, bi]; }
  /* v8.2 가는 방향 차로를 단속하는 카메라만
     · 자료의 5번째 값(단속하는 진행 방향, 북 0·동 90)이 있으면 경로 방향과 60° 안인 곳만 인정, -1 = 양방향
     · 방향을 모르는 카메라: 우측통행이므로 경로 왼쪽으로 12m보다 멀리 있으면 반대 차로 것으로 봄
       (방향을 아는 4,403대로 검산: 반대 방향의 61%를 빼고, 같은 방향의 5%를 잘못 뺌) */
  function camIdx(h, c) {
    var best = 1e9, bi = -1, known = h.a != null && h.a >= 0;
    for (var i = 0; i < c.length - 1; i++) {
      var d = segD(h.lat, h.lng, c[i], c[i + 1]); if (d > 35 || d >= best) continue;
      if (known) { var df = Math.abs((bearing(c[i][1], c[i][0], c[i + 1][1], c[i + 1][0]) - h.a + 540) % 360 - 180); if (df > 60) continue; }
      best = d; bi = i;
    }
    if (bi >= 0 && h.a == null) {
      var p = c[bi], q = c[bi + 1], k = Math.cos(h.lat * Math.PI / 180), dx = (q[0] - p[0]) * k, dy = q[1] - p[1], L = Math.sqrt(dx * dx + dy * dy);
      if (L > 0 && (dx * (h.lat - p[1]) - dy * (h.lng - p[0]) * k) / L * 111000 > 12) return [1e9, -1];
    }
    return [best, bi];
  }
  function hzLoad(r) {
    hzClear();
    var c = r.coords, bb = [90, 180, -90, -180];
    c.forEach(function (p) { bb[0] = Math.min(bb[0], p[1]); bb[1] = Math.min(bb[1], p[0]); bb[2] = Math.max(bb[2], p[1]); bb[3] = Math.max(bb[3], p[0]); });
    var cells = {}; for (var a = Math.floor(bb[0] / 0.5); a <= Math.floor(bb[2] / 0.5); a++) for (var b = Math.floor(bb[1] / 0.5); b <= Math.floor(bb[3] / 0.5); b++) cells[a + '_' + b] = 1;
    var pubs = Object.keys(cells).slice(0, 12).map(function (k) {
      return fetch(CAM_BASE + k + '.json').then(function (x) { return x.ok ? x.json() : []; }).then(function (rows) { return (rows || []).map(function (q) { return { k: 'cam', lat: q[0], lng: q[1], lim: q[2] || 0, t: q[3] || '', a: q[4] }; }); }, function () { return []; });
    });
    /* v6.6 경로 범위의 돌발·주의구간 (너무 긴 경로 1.5° 넘으면 건너뜀) */
    if (window.OdigoITS && bb[2] - bb[0] <= 1.5 && bb[3] - bb[1] <= 1.5)
      pubs.push(OdigoITS.incidents({ w: bb[1] - 0.01, e: bb[3] + 0.01, s: bb[0] - 0.01, n: bb[2] + 0.01 }, true).then(function (l) { return (l || []).map(function (x) { var y = {}; for (var k in x) y[k] = x[k]; return y; }); }, function () { return []; }));
    Promise.all(pubs).then(function (all) {
      if (st.route !== r) return;
      var out = [], seen = {};
      [].concat.apply([], all).forEach(function (h) {
        if (!isFinite(h.lat) || !isFinite(h.lng)) return;
        var key = h.k + h.lat.toFixed(4) + h.lng.toFixed(4); if (seen[key]) return;
        var ni = h.k === 'cam' ? camIdx(h, c) : nearIdx(h.lat, h.lng, c); if (ni[0] > (h.k === 'cam' ? 35 : 60)) return;
        seen[key] = 1; h.i = ni[1]; out.push(h);
      });
      st.hz = out.sort(function (a, b) { return a.i - b.i; }); hzDraw();
      var n = document.getElementById('nvHzN'); if (n) n.textContent = hzText();
    });
  }
  function hzDraw() {
    st.hzMk.forEach(function (m) { m.remove(); }); st.hzMk = [];
    if (!st.hzOn) return;
    st.hz.forEach(function (h) {
      var el = document.createElement('div'); el.className = 'nv-hzm ' + h.k;
      el.innerHTML = h.k === 'cam' ? (h.t === 'l' ? '🚦' : '📷') + (h.lim ? '<b>' + h.lim + '</b>' : '') : h.k === 'ev' || h.k === 'ct' ? evIco(h) : '⚠︎';
      el.title = h.k === 'cam' ? camName(h) + (h.lim ? ' ' + h.lim + 'km/h' : '') : h.k === 'ev' || h.k === 'ct' ? evName(h) + (h.msg ? ' · ' + h.msg : '') : '과속방지턱';
      if (h.k === 'ev' || h.k === 'ct') { el.style.pointerEvents = 'auto'; el.style.cursor = 'pointer'; el.addEventListener('click', function () { A().toast(evIco(h) + ' ' + evName(h) + (h.road ? ' · ' + h.road : '') + (h.msg ? ' · ' + h.msg : '')); }); }
      st.hzMk.push(new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([h.lng, h.lat]).addTo(A().map));
    });
  }
  /* v6.4 단속 구분 (data/cameras 의 4번째 값): s 과속 · sl 신호·과속 · l 신호 */
  function camName(h) { return h.t === 'l' ? '신호 단속 카메라' : h.t === 'sl' ? '신호·과속 단속 카메라' : '과속 단속 카메라'; }
  function hzCheck(la, lo, spd) {
    st.hzNext = '';
    if (!st.hzOn || !st.hz.length) return;
    for (var j = 0; j < st.hz.length; j++) {
      var h = st.hz[j]; if (h.i < st.ci - 1) continue;
      var isEv = h.k === 'ev' || h.k === 'ct';
      var d = Math.max(0, st.cum[Math.min(h.i + 1, st.cum.length - 1)] - st.pg), lim = isEv ? (spd > 22 ? 1000 : 500) : h.k === 'cam' ? (spd > 22 ? 600 : 300) : 100;
      if (d > 1500) break;
      if (isEv) {
        if (d < 1500 && !st.hzNext) st.hzNext = evIco(h) + ' ' + fmtD(d);
        if (d <= lim && !h.said) { h.said = 1; say(sayDist(d) + ' 앞, ' + evSay(h)); }
        continue;
      }
      if (h.k === 'cam' && d < 1000 && !st.hzNext) st.hzNext = (h.t === 'l' ? '🚦 ' : '📷 ') + fmtD(d) + (h.lim ? ' · ' + h.lim + 'km' : '');
      if (d <= lim && !h.said) { h.said = 1; say(h.k === 'cam' ? sayDist(d) + ' 앞, ' + camName(h) + (h.lim ? ', 제한 속도 ' + h.lim + '킬로미터' : '') + ' 입니다' : '과속방지턱이 있습니다'); }
    }
  }

  /* ───── 현재 주행 도로 이름과 제한속도 (어디고 v8.4 · 텐아르 v294) ─────
     자료: 표준노드링크 MAX_SPD (data/links, 링크마다 한 방향). 안내 중에 앞쪽 8km 격자만 받음
     ① 경로를 25m마다 찍고 30m 안·진행 방향 45° 안의 링크를 찾음 ② 이어지는 링크를 우선해 한 줄로 고름(고가·옆길·교차로에서 튀지 않게)
     ③ 단속카메라 300m 앞~50m 뒤는 카메라의 제한속도를 씀 (표준노드링크와 카메라 값은 약 78%만 같음) */
  var LINK_BASE = CAM_BASE.replace('cameras/', 'links/'), SP_STEP = 25, spCells = {};
  function spCell(id) {
    if (!spCells[id]) spCells[id] = Promise.all(['major', 'minor'].map(function (g) {
      return fetch(LINK_BASE + g + '/' + id + '.json').then(function (r) { if (r.status === 404) return null; if (!r.ok) throw 0; return r.json(); });
    })).then(function (a) { return a.filter(Boolean); }).catch(function () { delete spCells[id]; return null; });
    return spCells[id];
  }
  function spBuild(r) {
    var c = r.coords, cum = st.cum, tot = cum[cum.length - 1], sp = { r: r, s: [], runs: [], cur: null }, i = 0;
    function at(d) {
      d = Math.max(0, Math.min(tot, d)); while (i > 0 && cum[i] > d) i--; while (i < c.length - 2 && cum[i + 1] < d) i++;
      var L = cum[i + 1] - cum[i], t = L ? (d - cum[i]) / L : 0; return [c[i][1] + (c[i + 1][1] - c[i][1]) * t, c[i][0] + (c[i + 1][0] - c[i][0]) * t];
    }
    for (var d = 0; d <= tot; d += SP_STEP) {
      var a = at(d - 10), b = at(d + 10), p = at(d), id = Math.floor(p[0] / 0.5) + '_' + Math.floor(p[1] / 0.5), last = sp.runs[sp.runs.length - 1];
      if (!last || last.id !== id) sp.runs.push(last = { id: id, a: sp.s.length, st: 0, at: 0 });
      last.b = sp.s.length; sp.s.push({ la: p[0], lo: p[1], h: bearing(a[0], a[1], b[0], b[1]), n: (r.ns && r.ns[i]) || '' });
    }
    return sp;
  }
  function spName(n) { n = String(n || '').trim(); return n === '-' ? '' : n; }
  function spMatch(S, a, b, files) {
    var G = 0.001, want = {}, near = {}, k, x, y;
    for (k = a; k <= b; k++) for (x = -1; x <= 1; x++) for (y = -1; y <= 1; y++) want[(Math.floor(S[k].la / G) + x) + '_' + (Math.floor(S[k].lo / G) + y)] = 1;
    files.forEach(function (f) {
      f.l.forEach(function (l) {
        var e = l[3], px = e[0] / 1e5, py = e[1] / 1e5, X = e[0], Y = e[1], L = null;
        for (var j = 2; j < e.length; j += 2) {
          X += e[j]; Y += e[j + 1]; var qx = X / 1e5, qy = Y / 1e5, n = Math.ceil(Math.max(Math.abs(qx - px), Math.abs(qy - py)) / G * 2) || 1, seen = '';
          for (var t = 0; t <= n; t++) {
            var key = Math.floor((py + (qy - py) * t / n) / G) + '_' + Math.floor((px + (qx - px) * t / n) / G); if (key === seen || !want[key]) continue; seen = key;
            if (!L) L = { id: l[0], n: spName(f.n[l[1]]), rk: l[2], ms: l[4] || 0, s: e[0] + ',' + e[1] };
            (near[key] = near[key] || []).push([[px, py], [qx, qy], L]);
          }
          px = qx; py = qy;
        }
        if (L) L.e = X + ',' + Y;
      });
    });
    var prev = null, back = [];
    for (k = a; k <= b; k++) {
      var q = S[k], by = {}, cs = [{ L: null, c: 4 }], gy = Math.floor(q.la / G), gx = Math.floor(q.lo / G), qn = spName(q.n).replace(/\s/g, '');
      for (x = -1; x <= 1; x++) for (y = -1; y <= 1; y++) (near[(gy + x) + '_' + (gx + y)] || []).forEach(function (g) {
        var dist = segD(q.la, q.lo, g[0], g[1]); if (dist > 30) return;
        var df = Math.abs((bearing(g[0][1], g[0][0], g[1][1], g[1][0]) - q.h + 540) % 360 - 180); if (df > 45) return;
        var co = dist / 8 + df / 25 + (qn && g[2].n && g[2].n.replace(/\s/g, '') !== qn ? 1.5 : 0), o = by[g[2].id];
        if (!o) { by[g[2].id] = o = { L: g[2], c: co }; cs.push(o); } else if (co < o.c) o.c = co;
      });
      cs.forEach(function (o) {
        o.t = o.c; o.p = -1; if (!prev) return; var m = 1e9;
        prev.forEach(function (v, vi) {
          var tr = v.L === o.L ? 0 : !v.L || !o.L ? 1 : v.L.e === o.L.s ? 0.3 : 2.5; if (v.t + tr < m) { m = v.t + tr; o.p = vi; }
        });
        o.t += m;
      });
      back.push(cs); prev = cs;
    }
    var bi = 0; prev.forEach(function (o, n) { if (o.t < prev[bi].t) bi = n; });
    for (k = b; k >= a; k--) { var w = back[k - a][bi]; S[k].L = w.L; bi = w.p; }
  }
  /* 다듬기: 앞뒤 제한속도가 같은 짧은 빈칸(1km까지)을 채우고, 고속도로에서 잠깐(300m까지) 섞인 옆 연결로 값을 앞뒤 값으로 바꿈 */
  function spSmooth(S, a, b) {
    var g = [], k;
    for (k = a; k <= b; k++) {
      var L = S[k].L; S[k].ms = L ? L.ms : 0; S[k].rk = L ? L.rk : 0;
    }
    function put(w, o) { for (var j = w.a; j <= w.b; j++) { S[j].ms = o.ms; S[j].rk = o.rk; } }
    function runs() { g = []; for (var j = a; j <= b; j++) { var l = g[g.length - 1]; if (l && l.ms === S[j].ms) l.b = j; else g.push({ a: j, b: j, ms: S[j].ms, rk: S[j].rk }); } }
    function pass(ok) { runs(); for (var i = 1; i < g.length - 1; i++) { var p = g[i - 1], w = g[i], n = g[i + 1]; if (p.ms && p.ms === n.ms && spName(S[p.b].n) === spName(S[n.a].n) && ok(w, (w.b - w.a + 1) * SP_STEP, p)) put(w, p); } }
    function fill() { pass(function (w, m) { return !w.ms && m <= 1000; }); }
    fill(); pass(function (w, m, p) { return w.ms < p.ms && p.ms >= 80 && m <= 300 && /고속도로/.test(S[w.a].n); }); fill();
  }
  /* 앞쪽 8km 안에 드는 격자를 받아 맞춤. 실패하면 30초 뒤 다시 */
  function spLoad(sp) {
    sp.runs.forEach(function (u, n) {
      if (u.st || u.a * SP_STEP > st.pg + 8000 || u.b * SP_STEP < st.pg - 200 || Date.now() - u.at < 30000) return;
      u.st = 1; u.at = Date.now();
      var ids = {}; [n - 1, n, n + 1].forEach(function (j) { if (sp.runs[j]) ids[sp.runs[j].id] = 1; });   /* 링크는 가운데 점의 격자에 들어 있어 이웃 격자도 봄 */
      Promise.all(Object.keys(ids).map(spCell)).then(function (fs) {
        if (sp !== st.sp) return;
        if (fs.some(function (f) { return !f; })) { u.st = 0; return; }
        spMatch(sp.s, u.a, u.b, [].concat.apply([], fs)); spSmooth(sp.s, u.a, u.b); u.st = 2;
        if (st.guiding) { spNow(); bar(st.prev); }
      }).catch(function () { u.st = 3; });
    });
  }
  function spCam(rk) {
    var best = 0, bd = 1e9, hw = rk === 101 || rk === 102;
    st.hz.forEach(function (h) {
      if (h.k !== 'cam' || !h.lim) return;
      if (h.pg == null) { var c = st.route.coords, q = segP(h.lat, h.lng, c[h.i], c[h.i + 1]); h.off = q[0]; h.pg = st.cum[h.i] + (st.cum[h.i + 1] - st.cum[h.i]) * q[1]; }
      if (!(h.a >= 0) && (hw || h.off > 20)) return;   /* 방향을 모르는 카메라는 옆길·아랫길 것일 수 있음 */
      var d = h.pg - st.pg; if (d < -50 || d > 300) return;
      if (Math.abs(d) < bd) { bd = Math.abs(d); best = h.lim; }
    });
    return best;
  }
  /* 지금 달리는 도로 → st.sp.cur = { n 도로 이름, ms 제한속도, cam 카메라 값인지 } */
  function spNow(off) {
    if (!st.route) return;
    if (!st.sp || st.sp.r !== st.route) st.sp = spBuild(st.route);
    var sp = st.sp; spLoad(sp);
    if (off) { sp.cur = null; return; }   /* 경로에서 벗어나면 표시하지 않음 */
    var k = Math.min(sp.s.length - 1, Math.round((st.pg || 0) / SP_STEP)), q = sp.s[k], L = q.L, v = q;
    for (var j = 1; !v.ms && j <= 4 && k - j >= 0; j++) v = sp.s[k - j];   /* 빈칸은 100m까지만 앞 값 */
    var cam = spCam(v.rk);
    sp.cur = { n: spName(q.n) || (L ? L.n : ''), ms: cam || v.ms || 0, cam: !!cam };
  }
  function spHtml() {
    var c = st.sp && st.sp.r === st.route && st.sp.cur; if (!c || (!c.n && !c.ms)) return '';
    return '<div class="nv-road">' + (c.ms ? '<span class="nv-lim' + (c.ms > 99 ? ' w' : '') + '">' + c.ms + '</span>' : '') + '<span class="nv-rn"><small>현재 주행 도로</small><b>' + esc(c.n || '이름 없는 도로') + '</b></span><span class="nv-lt">' + (c.ms ? '제한속도 <b>' + c.ms + '</b>km/h' + (c.cam ? '<small>단속카메라 기준</small>' : '') : '제한속도 정보 없음') + '</span></div>';
  }

  /* 안내창 끌어서 옮기기 (위아래로) */
  var dragBound = false;
  function bindDrag(el) {
    if (dragBound) return; dragBound = true;
    var y0 = null, t0 = 0;
    el.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) return; y0 = e.clientY; var m = /translateY\((-?[\d.]+)px\)/.exec(el.style.transform || ''); t0 = m ? +m[1] : 0; try { el.setPointerCapture(e.pointerId); } catch (x) {} });
    el.addEventListener('pointermove', function (e) { if (y0 == null) return; var t = Math.max(0, Math.min(window.innerHeight - el.offsetHeight - 30, t0 + e.clientY - y0)); el.style.transform = 'translateY(' + t + 'px)'; });
    function up() { y0 = null; }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  /* 안내 중 손으로 지도를 움직이면 따라가기 멈춤 → 「🚗 현위치」로 다시 */
  function hookMap() {
    var map = A() && A().map; if (!map) { setTimeout(hookMap, 500); return; }
    map.on('dragstart', function () { if (st.guiding && !st.prog && st.follow) { st.follow = false; bar(st.prev); } });
  }
  hookMap();

  /* v6.5 안내 중인 경로의 범위 {w,s,e,n} (안내 중이 아니면 null) */
  function routeBox() {
    if (!st.guiding || !st.route) return null;
    var b = { w: 180, s: 90, e: -180, n: -90 };
    st.route.coords.forEach(function (c) { b.w = Math.min(b.w, c[0]); b.e = Math.max(b.e, c[0]); b.s = Math.min(b.s, c[1]); b.n = Math.max(b.n, c[1]); });
    return b;
  }
  window.OdigoNav = { open: open, routeBox: routeBox };
})();
