/* 어디고 v1.8 — 「주변정보」 모듈
   · 설계: 설계/v1.5/어디고맵_주변정보_설계_v1.5.md
   · v1.9: 치안·안전정보 — 경찰청 범죄 발생 지역별 통계 표 (data/crime/crime.json)
   · v2.0: CCTV 설치 위치 (data/cctv/, 매주 자동 갱신)
   · v2.1: 교통 CCTV 영상 (ITS 실시간, 누를 때만 재생)
   · v2.2: 교통상황 (ITS 실시간 속도 + 표준노드링크 도로 모양)
   · v2.3: 치안·안전정보 지도 (생활안전지도 치안사고통계(전체) WMS)
   · v3.6: ITS 월 호출 한도 초과(4001)를 알아보고 「다음 달 1일 재개」 안내
   · v3.5: 교통상황 색 기준을 ITS 지도와 같은 제한속도 대비(80%/40%)로, 선 굵게
   · v2.6: 교통상황을 레이어 패널에서도 켜고 끌 수 있게 setTraffic·isOn 공개
   · v2.4: 치안 지도를 레이어 패널(layers.js)의 브이월드 중첩(경계·지적 등)보다 아래에 놓음
   · 연결 전 항목은 스위치 잠금·「준비 중」 — 임의 자료를 실제처럼 그리지 않는다.
   · 이 모듈이 실패해도 장소 저장·방문 기록(odigo.js)은 계속 동작하도록 분리. */
/* 어디고 v6.6 (2026-12-21) 돌발상황·주의운전구간(ITS eventInfo·posIncidentInfo) 추가 — 주변정보 「돌발상황·주의구간」, 길 안내 중 경로 위 알림(nav.js)
   · ITS 호출은 itsUrl() 한 곳에서 만듦. ITS_VIA_RELAY=true 로 바꾸면 AWS 중계 서버(/its/…)로 부름(키를 화면에서 뺌).
     2026-12-21 AWS에서 ITS 서버 접속이 시간 초과 → 지금은 false(직접 호출)
   어디고 v6.5 (2026-12-20) 교통상황 호출 더 줄임: 자동 갱신 2분→10분, 최소 간격 30초→2분, 길 안내 중에는 경로 전체 범위를 한 번에 받아 둠
   어디고 v6.4 (2026-12-20)
   · 교통상황·교통 CCTV API 아끼기: 지도를 움직일 때마다(안내 중엔 거의 1초마다) 부르던 것을 고침
     - 교통상황: 화면보다 넓은 범위(사방 50%)를 한 번 받아 두고, 그 안에서 움직이면 2분까지 다시 부르지 않음 · 최소 30초 간격
     - 교통 CCTV 위치: 받아 둔 범위 안이면 다시 부르지 않음, 이 기기에 12시간 보관
   · 주변정보 켜기·끄기 기억: 처음엔 기본값(주차장·치안·교통 CCTV), 사용자가 바꾸면 그 상태를 이 기기에 저장해 다음에도 그대로
   · 치안·안전정보: 생활안전지도 그림을 그대로 깔지 않고, 그림에서 경광등 위치·등급만 읽어 🚨 표시로 새로 그림
     (지도를 돌려도 똑바로, 불빛이 도는 효과, 누르면 등급·가까운 경찰관서 팝업) */
(function () {
  'use strict';

  /* status: 'wait' = 연결 전(스위치 비활성) / 'live' = 실제 자료 연결됨 */
  var LAYERS = [
    { id: 'parking', ico: 'P', color: '#1971c2', name: '주차장', stage: '1차',
      provider: '공공데이터포털 · 전국주차장정보표준데이터 (각 지자체)',
      basis: '기준일 불러오는 중…', status: 'live',
      note: '전체 주차면수는 빈자리 수가 아닙니다. 실시간 잔여면수는 제공하지 않습니다.' },
    { id: 'cctvLoc', ico: '◉', color: '#495057', name: 'CCTV 설치 위치', stage: '1차',
      provider: '행정안전부 · CCTV정보 조회서비스',
      basis: '기준일 불러오는 중…', status: 'live',
      note: '설치 위치 안내만 합니다. 작동 여부·촬영 범위는 알 수 없습니다.' },
    { id: 'traffic', ico: '≋', color: '#2f9e44', name: '교통상황', stage: '2차',
      provider: '국가교통정보센터(ITS) · 교통소통정보 + 표준노드링크',
      basis: '실시간 · 켜져 있을 때 5분마다 갱신 · 15분 지난 관측은 정보 없음', status: 'live',
      note: '상태는 국가교통정보센터 지도와 같은 제한속도 대비 기준: 원활 80% 이상 · 서행 40~80% · 정체 40% 미만. 경로 계산은 하지 않습니다.' },
    { id: 'cctvVideo', ico: '▶', color: '#1c7ed6', name: '교통 CCTV 영상', stage: '2차',
      provider: '국가교통정보센터(ITS) · 고속도로·국도 CCTV',
      basis: '실시간 · 재생을 누를 때만 영상을 불러옵니다', status: 'live',
      note: '점검·장애로 영상이 나오지 않을 수 있으며, 목적지 전체를 비추지 않습니다.' },
    { id: 'incident', ico: '🚧', color: '#e8590c', name: '돌발상황·주의구간', stage: '2차',
      provider: '국가교통정보센터(ITS) · 돌발상황정보 + 주의운전구간 정보(고속도로)',
      basis: '실시간 · 켜져 있을 때 10분마다 갱신 · 길 안내 중에는 경로 위 돌발을 미리 알림', status: 'live',
      note: '공사·사고·기상·재난 등 도로 관리기관이 올린 정보입니다. 늦게 올라오거나 끝난 뒤에도 남아 있을 수 있습니다.' },
    { id: 'safety', ico: '🚨', color: '#7048e8', name: '치안·안전정보', stage: '3차',
      provider: '생활안전지도(행정안전부) · 경찰청 치안사고통계(전체)',
      basis: '최근 3년 9대 범죄 발생을 경찰서·지구대·파출소별 5등급으로 표시 · 갱신 1년', status: 'live',
      note: '표시 위치는 경찰관서이며, 개별 사건 발생 장소나 현재 위험도가 아닙니다.' }
  ];

  var state = {};   /* id → 켜짐 여부 */
  /* v6.4 켜기·끄기 기억 (이 기기) — 없으면 기본값 */
  var NB_KEY = 'odigo_nbOn', NB_DEF = ['parking', 'safety', 'cctvVideo'], restoring = false;
  var want = {};   /* 사용자가 원한 상태 — 불러오기 실패로 꺼져도 저장값은 그대로 */
  function saveState() { if (restoring) return; try { localStorage.setItem(NB_KEY, JSON.stringify(Object.keys(want).filter(function (k) { return want[k]; }))); } catch (e) {} }
  function savedState() { try { var v = JSON.parse(localStorage.getItem(NB_KEY)); return Array.isArray(v) ? v : null; } catch (e) { return null; } }

  function app() { return window.OdigoApp; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ═════════════ 주차장 ═════════════ */
  var PARK_DIR = 'data/parking/';
  var PARK_MIN_ZOOM = 12;          /* 이보다 멀리 보면 받지 않음 (전국 자료를 한꺼번에 받지 않기) */
  var parkMeta = null, parkMetaP = null;
  var parkCells = {};              /* 격자 id → Promise<[주차장]> */
  var parkAll = {};                /* 'la,lo,n' → 주차장 (지도에 올린 것) */
  var parkLayersAdded = false, parkTimer = null, parkHintShown = false;

  function loadMeta() {
    if (parkMetaP) return parkMetaP;
    parkMetaP = fetch(PARK_DIR + 'meta.json').then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (m) {
        parkMeta = m; m._set = {}; m.cells.forEach(function (c) { m._set[c] = true; });
        var ds = Object.keys(m.referenceDates || {}).sort();
        LAYERS[0].basis = '전국 ' + m.count.toLocaleString() + '곳 · 기준일 지자체별 ' + (ds.length ? ds[0].slice(0, 7) + ' ~ ' + ds[ds.length - 1].slice(0, 7) : m.referenceDate) + ' · 반기 갱신';
        return m;
      })
      .catch(function () { parkMetaP = null; throw new Error('meta'); });
    return parkMetaP;
  }
  function loadCell(id) {
    if (!parkMeta._set[id]) return Promise.resolve([]);
    if (!parkCells[id]) {
      parkCells[id] = fetch(PARK_DIR + id + '.json').then(function (r) { if (!r.ok) throw 0; return r.json(); })
        .catch(function () { delete parkCells[id]; throw new Error('cell'); });
    }
    return parkCells[id];
  }
  function cellsInBox(s, w, n, e, cell) {
    var c = cell || parkMeta.cell, out = [];
    for (var a = Math.floor(s / c); a <= Math.floor(n / c); a++)
      for (var b = Math.floor(w / c); b <= Math.floor(e / c); b++) out.push(a + '_' + b);
    return out;
  }

  /* 지도 아이콘(P) — 글꼴 서버 없이 캔버스로 그림 */
  function makeIcon(bg) {
    var r = 2, s = 26 * r, cv = document.createElement('canvas'); cv.width = cv.height = s;
    var g = cv.getContext('2d');
    g.fillStyle = '#fff'; roundRect(g, 1 * r, 1 * r, 24 * r, 24 * r, 6 * r); g.fill();
    g.fillStyle = bg; roundRect(g, 3 * r, 3 * r, 20 * r, 20 * r, 5 * r); g.fill();
    g.fillStyle = '#fff'; g.font = 'bold ' + (15 * r) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('P', 13 * r, 13.5 * r);
    return { width: s, height: s, data: g.getImageData(0, 0, s, s).data };
  }
  /* v4.0 묶음(동그라미) 가운데 글자·이모지 그림 (지도 글꼴 없이 그림으로) */
  function makeGlyph(t, px) {
    var r = 2, s = 24 * r, cv = document.createElement('canvas'); cv.width = cv.height = s;
    var g = cv.getContext('2d');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = (t === 'P' ? 'bold ' : '') + (px * r) + 'px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    g.fillStyle = '#fff'; g.fillText(t, 12 * r, 13 * r);
    return { width: s, height: s, data: g.getImageData(0, 0, s, s).data };
  }
  function addClusterIcon(map, src, img, glyph, px, minzoom, sizes, before) {
    if (!map.hasImage(img)) map.addImage(img, makeGlyph(glyph, px), { pixelRatio: 2 });
    map.addLayer({ id: src + '-clico', type: 'symbol', source: src, filter: ['has', 'point_count'], minzoom: minzoom,
      layout: { 'icon-image': img, 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'icon-size': ['step', ['get', 'point_count']].concat(sizes) } }, before);
  }
  /* v8.2 주차장·CCTV·영상보기 아이콘 층 — 교통상황·길찾기 선보다 늘 위 */
  var ICON_LAYER = /^nb-(parking|cctv|vcam)-/;
  function firstIconLayer(map) { return map.getLayersOrder().filter(function (id) { return ICON_LAYER.test(id); })[0]; }
  function onIcon(map, pt) {   /* 누른 자리에 아이콘이 있으면 교통상황 창을 열지 않음 */
    var ids = map.getLayersOrder().filter(function (id) { return ICON_LAYER.test(id); });
    return ids.length > 0 && map.queryRenderedFeatures(pt, { layers: ids }).length > 0;
  }
  function roundRect(g, x, y, w, h, rad) { g.beginPath(); g.moveTo(x + rad, y); g.arcTo(x + w, y, x + w, y + h, rad); g.arcTo(x + w, y + h, x, y + h, rad); g.arcTo(x, y + h, x, y, rad); g.arcTo(x, y, x + w, y, rad); g.closePath(); }

  function ensureParkLayers() {
    var map = app().map;
    if (parkLayersAdded) return;
    parkLayersAdded = true;
    if (!map.hasImage('nb-park-pub')) map.addImage('nb-park-pub', makeIcon('#1971c2'), { pixelRatio: 2 });
    if (!map.hasImage('nb-park-pri')) map.addImage('nb-park-pri', makeIcon('#868e96'), { pixelRatio: 2 });
    map.addSource('nb-parking', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, cluster: true, clusterMaxZoom: 14, clusterRadius: 42 });
    map.addLayer({ id: 'nb-parking-cluster', type: 'circle', source: 'nb-parking', filter: ['has', 'point_count'], minzoom: PARK_MIN_ZOOM,
      paint: { 'circle-color': 'rgba(25,113,194,.78)', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2,
        'circle-radius': ['step', ['get', 'point_count'], 11, 10, 15, 30, 19, 100, 24] } });
    map.addLayer({ id: 'nb-parking-pt', type: 'symbol', source: 'nb-parking', filter: ['!', ['has', 'point_count']], minzoom: PARK_MIN_ZOOM,
      layout: { 'icon-image': ['case', ['==', ['get', 'se'], '공영'], 'nb-park-pub', 'nb-park-pri'], 'icon-allow-overlap': true, 'icon-size': 1 } });
    addClusterIcon(map, 'nb-parking', 'nb-cl-p', 'P', 15, PARK_MIN_ZOOM, [0.85, 10, 1.05, 30, 1.3, 100, 1.6]);
    map.on('click', 'nb-parking-clico', function (e) { var f = e.features[0]; Promise.resolve(map.getSource('nb-parking').getClusterExpansionZoom(f.properties.cluster_id)).then(function (z) { map.easeTo({ center: f.geometry.coordinates, zoom: Math.min(z, 18) }); }); });
    map.on('click', 'nb-parking-pt', function (e) { var f = e.features && e.features[0]; if (f) showParkPopup(parkAll[f.properties.k]); });
    map.on('click', 'nb-parking-cluster', function (e) {
      var f = e.features[0];
      Promise.resolve(map.getSource('nb-parking').getClusterExpansionZoom(f.properties.cluster_id))
        .then(function (z) { map.easeTo({ center: f.geometry.coordinates, zoom: Math.min(z, 18) }); });
    });
    ['nb-parking-pt', 'nb-parking-cluster'].forEach(function (id) {
      map.on('mouseenter', id, function () { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', id, function () { map.getCanvas().style.cursor = ''; });
    });
    map.on('moveend', function () { if (state.parking) { clearTimeout(parkTimer); parkTimer = setTimeout(refreshParking, 400); } });
  }

  /* 지도 스타일이 다 읽힌 뒤에만 레이어를 추가 */
  /* 지도 스타일이 바쁜 동안(처음 로딩·다른 레이어 추가 직후)에는 레이어를 추가할 수 없으므로 한가해질 때까지 기다림.
     ('load'는 처음 한 번만 오므로, 이미 지난 경우를 위해 'idle'과 짧은 재확인을 함께 사용) */
  function styleReady() {
    var map = app().map;
    /* isStyleLoaded()는 타일까지 다 받아야 true라, 레이어 추가 가능 여부는 스타일 자체(_loaded)로 판단 */
    function canAdd() { return (map.style && map.style._loaded) || map.isStyleLoaded(); }
    if (canAdd()) return Promise.resolve();
    return new Promise(function (res) {
      var done = false;
      function ok() { if (!done && canAdd()) { done = true; clearInterval(t); res(); } }
      var t = setInterval(ok, 200);
      map.once('idle', ok);
      map.once('load', ok);
      setTimeout(function () { if (!done) { done = true; clearInterval(t); res(); } }, 15000);
    });
  }

  function setParkVisible(on) {
    var map = app().map;
    ['nb-parking-cluster', 'nb-parking-clico', 'nb-parking-pt'].forEach(function (id) { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'); });
  }

  function pushToMap(list) {
    var changed = false;
    list.forEach(function (p) { var k = p.la + ',' + p.lo + ',' + p.n; if (!parkAll[k]) { parkAll[k] = p; changed = true; } });
    if (!changed) return;
    var feats = Object.keys(parkAll).map(function (k) {
      var p = parkAll[k];
      return { type: 'Feature', geometry: { type: 'Point', coordinates: [p.lo, p.la] }, properties: { k: k, se: p.se } };
    });
    app().map.getSource('nb-parking').setData({ type: 'FeatureCollection', features: feats });
  }

  function refreshParking() {
    var map = app().map;
    if (!state.parking) return;
    if (map.getZoom() < PARK_MIN_ZOOM) {
      if (!parkHintShown) { parkHintShown = true; app().toast('지도를 더 확대하면 주차장이 보입니다'); }
      return;
    }
    var b = map.getBounds();
    var ids = cellsInBox(b.getSouth(), b.getWest(), b.getNorth(), b.getEast());
    if (ids.length > 30) return;   /* 안전장치 */
    Promise.all(ids.map(function (id) { return loadCell(id).catch(function () { return null; }); })).then(function (res) {
      if (res.some(function (x) { return x === null; })) app().toast('일부 주차장 정보를 불러오지 못했습니다');
      pushToMap([].concat.apply([], res.filter(Boolean)));
    });
  }

  function setParking(on, quiet) {
    state.parking = on; want.parking = on; saveState();
    if (!on) { setParkVisible(false); return Promise.resolve(); }
    return Promise.all([loadMeta(), styleReady()]).then(function () {
      ensureParkLayers(); setParkVisible(true); parkHintShown = false; refreshParking();
    }).catch(function () { state.parking = false; app().toast('주차장 정보를 불러오지 못했습니다 · 잠시 후 다시 시도'); throw new Error('park'); });
  }

  /* 표시용 문구 */
  function hours(p) {
    function one(a) { return a[0] && a[1] ? (a[0] === '00:00' && (a[1] === '23:59' || a[1] === '24:00') ? '24시간' : a[0] + '~' + a[1]) : ''; }
    var wk = one(p.wk), sa = one(p.sa), ho = one(p.ho);
    if (!wk && !sa && !ho) return '정보 없음';
    if (wk && wk === sa && wk === ho) return wk;
    return ['평일 ' + (wk || '정보 없음'), '토 ' + (sa || '정보 없음'), '공휴일 ' + (ho || '정보 없음')].join(' · ');
  }
  function won(v) { var n = parseInt(v, 10); return isFinite(n) ? n.toLocaleString() + '원' : ''; }
  function fees(p) {
    if (p.fee === '무료') return '무료';
    var out = [];
    if (p.bt || p.bc) out.push('기본 ' + (p.bt ? p.bt + '분 ' : '') + (won(p.bc) || '요금 정보 없음'));
    if (p.ut || p.uc) out.push('추가 ' + (p.ut ? p.ut + '분당 ' : '') + (won(p.uc) || '정보 없음'));
    if (p.dt) out.push('1일 ' + won(p.dt));
    if (p.mt) out.push('월 ' + won(p.mt));
    return (p.fee || '요금') + (out.length ? ' · ' + out.join(' · ') : ' · 요금 상세 정보 없음');
  }
  function dist(aLat, aLng, bLat, bLng) {
    var R = 6371000, toR = Math.PI / 180, dLa = (bLat - aLat) * toR, dLo = (bLng - aLng) * toR;
    var h = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(aLat * toR) * Math.cos(bLat * toR) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function fmtDist(m) { return m < 1000 ? Math.round(m / 10) * 10 + 'm' : (m / 1000).toFixed(1) + 'km'; }

  function parkHtml(p) {
    return '<div class="pub-tag">공공데이터 · 주차장</div>' +
      '<b>' + esc(p.n) + '</b>' +
      '<div class="pop-addr">' + esc(p.a || '') + ' ' + (app().copyBtn ? app().copyBtn(p.a || '') : '') + '</div>' +
      '<table class="kv">' +
      '<tr><th>구분</th><td>' + esc([p.se, p.ty].filter(Boolean).join(' · ') || '정보 없음') + '</td></tr>' +
      '<tr><th>요금</th><td>' + esc(fees(p)) + '</td></tr>' +
      '<tr><th>운영</th><td>' + esc((p.od ? p.od + ' · ' : '') + hours(p)) + '</td></tr>' +
      '<tr><th>주차면</th><td>' + (p.c ? '전체 ' + p.c.toLocaleString() + '면 <span class="muted">(빈자리 아님)</span>' : '정보 없음') + '</td></tr>' +
      '<tr><th>장애인전용</th><td>' + (p.dis === 'Y' ? '있음' : p.dis === 'N' ? '없음' : '정보 없음') + '</td></tr>' +
      (p.pay ? '<tr><th>결제</th><td>' + esc(p.pay) + '</td></tr>' : '') +
      (p.sp ? '<tr><th>특기</th><td>' + esc(p.sp) + '</td></tr>' : '') +
      '<tr><th>문의</th><td>' + esc([p.org, p.tel].filter(Boolean).join(' ') || '정보 없음') + '</td></tr>' +
      '</table>' +
      '<div class="src">기준일 ' + esc(p.ref || '정보 없음') + ' · 전국주차장정보표준데이터</div>';
  }
  var parkPopup = null;
  function showParkPopup(p) {
    if (!p) return;
    var map = app().map;
    if (parkPopup) parkPopup.remove();
    var wrap = document.createElement('div');
    wrap.className = 'pub-pop';
    wrap.innerHTML = parkHtml(p) + (app().mapAppBtns ? app().mapAppBtns(p.n, p.la, p.lo) : '') + '<button class="btn primary full" data-nav>🚗 이 주차장으로 길찾기</button>';
    wrap.querySelector('[data-nav]').addEventListener('click', function () { app().openNav(p.n, p.la, p.lo); });
    /* 팝업이 위쪽 검색창에 가리지 않도록 주차장을 화면 아래쪽(약 3/4 높이)으로 옮긴 뒤 띄움 */
    map.easeTo({ center: [p.lo, p.la], offset: [0, Math.round(map.getContainer().clientHeight * 0.22)], duration: 300 });
    parkPopup = new maplibregl.Popup({ offset: 16, maxWidth: '300px', closeOnClick: true, anchor: 'bottom' }).setLngLat([p.lo, p.la]).setDOMContent(wrap).addTo(map);
  }

  /* 주변 주차장 목록: kind = 'place'(선택한 조사 장소 기준) | 'me'(현재 위치 기준) */
  function parkingNear(lat, lng, label, kind) {
    var A = app();
    var body = A.openSheet('🅿 주변 주차장', '<p class="muted">주차장 정보를 불러오는 중…</p>');
    loadMeta().then(function () {
      var dLat = 0.02, dLng = 0.025;   /* 약 2km */
      var ids = cellsInBox(lat - dLat, lng - dLng, lat + dLat, lng + dLng);
      return Promise.all(ids.map(loadCell));
    }).then(function (res) {
      var all = [].concat.apply([], res).map(function (p) { return { p: p, d: dist(lat, lng, p.la, p.lo) }; });
      var radius = 500, list = [];
      [500, 1000, 2000].some(function (r) { radius = r; list = all.filter(function (x) { return x.d <= r; }); return list.length >= 3; });
      list.sort(function (a, b) { return a.d - b.d; });
      list = list.slice(0, 30);
      var head = (kind === 'me' ? '🧭 현재 위치' : '📍 ' + esc(label || '선택한 장소')) + ' 기준 · 반경 ' + fmtDist(radius) + ' · 직선거리';
      var html = '<div class="nb-intro">' + head + '<br>조사 목적지는 그대로 유지됩니다. 주차장을 누르면 지도에서 보고 길찾기를 열 수 있습니다.</div>';
      if (!list.length) html += '<p class="muted">반경 2km 안에 등록된 주차장 정보가 없습니다 (공공데이터 기준).</p>';
      list.forEach(function (x, i) {
        var p = x.p;
        html += '<button class="plist-item" data-i="' + i + '"><span class="num" style="background:' + (p.se === '공영' ? '#1971c2' : '#868e96') + '">P</span>' +
          '<span class="t"><b>' + esc(p.n) + '</b><span>' + esc([p.se, p.fee || '요금 정보 없음', p.c ? '전체 ' + p.c + '면' : ''].filter(Boolean).join(' · ')) + '</span></span>' +
          '<span class="chip">' + fmtDist(x.d) + '</span></button>';
      });
      html += '<p class="muted" style="margin-top:10px">전체 주차면수는 빈자리 수가 아닙니다 · 출처: 전국주차장정보표준데이터</p>';
      body.innerHTML = html;
      body.querySelectorAll('[data-i]').forEach(function (b) {
        b.addEventListener('click', function () {
          var p = list[+b.getAttribute('data-i')].p;
          A.closeSheet();
          setParking(true).catch(function () {}).then(function () {
            A.map.jumpTo({ zoom: Math.max(A.map.getZoom(), 16) });   /* 위치 이동은 showParkPopup이 함 */
            pushToMap([p]);
            showParkPopup(p);
          });
        });
      });
    }).catch(function () {
      body.innerHTML = '<p class="muted">주차장 정보를 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요. 장소 저장·방문 기록은 그대로 사용할 수 있습니다.</p>';
    });
  }
  function parkingNearMe() {
    if (!navigator.geolocation) { app().toast('이 기기에서는 위치를 확인할 수 없습니다'); return; }
    app().toast('현재 위치를 찾는 중…');
    navigator.geolocation.getCurrentPosition(function (pos) {
      parkingNear(pos.coords.latitude, pos.coords.longitude, '', 'me');
    }, function (err) {
      app().toast(err && err.code === 1 ? '위치 권한이 꺼져 있습니다' : '현재 위치를 찾지 못했습니다');
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  }

  /* ═════════════ CCTV 설치 위치 (v2.0) ═════════════
     · data/cctv/ 0.05° 격자 정적 파일 — 도구/odigo_data.py (GitHub Actions 매주 자동 갱신)
     · 행 = [위도, 경도, 대수, [설치목적 번호…], 주소, 관리기관, 전화, 촬영방면, 기준일]
     · 위치 안내만 함: 영상 버튼 없음, 작동 여부·촬영 범위를 단정하지 않음 */
  var CCTV_DIR = 'data/cctv/';
  var CCTV_MIN_ZOOM = 14;          /* 도심은 매우 촘촘해서 주차장보다 더 확대했을 때만 */
  var cctvMeta = null, cctvMetaP = null, cctvCells = {}, cctvAll = {};
  var cctvLayersAdded = false, cctvTimer = null, cctvHintShown = false, cctvPopup = null;

  function loadCctvMeta() {
    if (cctvMetaP) return cctvMetaP;
    cctvMetaP = fetch(CCTV_DIR + 'meta.json').then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (m) {
        cctvMeta = m; m._set = {}; m.cells.forEach(function (c) { m._set[c] = true; });
        LAYERS[1].basis = '전국 ' + m.places.toLocaleString() + '곳 · 카메라 ' + m.cameras.toLocaleString() + '대 · 기준일 ' + m.referenceDate + ' · 매주 자동 갱신';
        return m;
      })
      .catch(function () { cctvMetaP = null; throw new Error('meta'); });
    return cctvMetaP;
  }
  function loadCctvCell(id) {
    if (!cctvMeta._set[id]) return Promise.resolve([]);
    if (!cctvCells[id]) cctvCells[id] = fetch(CCTV_DIR + id + '.json').then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .catch(function () { delete cctvCells[id]; throw new Error('cell'); });
    return cctvCells[id];
  }
  /* n 있으면(v6.8 묶음) 같은 카메라 동그라미 + 오른쪽 위 개수 */
  function makeCamIcon(n) {
    var r = 2, txt = n ? (n > 999 ? '999+' : String(n)) : '', bw = n ? [0, 13, 16, 20, 24][Math.min(txt.length, 4)] : 0;
    var W = n ? 22 + bw - 6 : 22, H = n ? 27 : 22, oy = n ? 5 : 0;
    var cv = document.createElement('canvas'); cv.width = W * r; cv.height = H * r;
    var g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.beginPath(); g.arc(11 * r, (oy + 11) * r, 10 * r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#495057'; g.beginPath(); g.arc(11 * r, (oy + 11) * r, 8.5 * r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; roundRect(g, 5 * r, (oy + 8) * r, 9 * r, 6.5 * r, 1.5 * r); g.fill();          /* 몸체 */
    g.beginPath(); g.moveTo(14 * r, (oy + 10) * r); g.lineTo(17.5 * r, (oy + 8) * r); g.lineTo(17.5 * r, (oy + 14.5) * r); g.lineTo(14 * r, (oy + 12.5) * r); g.closePath(); g.fill();   /* 렌즈 */
    if (n) {
      var bx = W - bw - 0.5;
      g.fillStyle = '#fff'; roundRect(g, bx * r, 0.5 * r, bw * r, 13 * r, 6.5 * r); g.fill();
      g.fillStyle = '#e8590c'; roundRect(g, (bx + 1.2) * r, 1.7 * r, (bw - 2.4) * r, 10.6 * r, 5.3 * r); g.fill();
      g.fillStyle = '#fff'; g.font = 'bold ' + (8.5 * r) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(txt, (bx + bw / 2) * r, 7.4 * r);
    }
    return { width: W * r, height: H * r, data: g.getImageData(0, 0, W * r, H * r).data };
  }
  function ensureCctvLayers() {
    var map = app().map;
    if (cctvLayersAdded) return;
    cctvLayersAdded = true;
    if (!map.hasImage('nb-cam')) map.addImage('nb-cam', makeCamIcon(), { pixelRatio: 2 });
    map.addSource('nb-cctv', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, cluster: true, clusterMaxZoom: 16, clusterRadius: 36 });
    /* 주차장 레이어보다 아래에 깔리도록 (있으면 그 앞에 추가) */
    var before = map.getLayer('nb-parking-cluster') ? 'nb-parking-cluster' : undefined;
    map.addLayer({ id: 'nb-cctv-cluster', type: 'circle', source: 'nb-cctv', filter: ['has', 'point_count'], minzoom: CCTV_MIN_ZOOM,
      paint: { 'circle-opacity': 0, 'circle-stroke-width': 0, 'circle-radius': 14 } }, before);   /* v6.8 동그라미는 숨기고 누르는 자리로만 */
    map.addLayer({ id: 'nb-cctv-pt', type: 'symbol', source: 'nb-cctv', filter: ['!', ['has', 'point_count']], minzoom: CCTV_MIN_ZOOM,
      layout: { 'icon-image': 'nb-cam', 'icon-allow-overlap': true } }, before);
    /* v6.8 묶음도 낱개와 같은 카메라 동그라미 + 묶인 개수 (예전: 회색 동그라미 안 📷) */
    map.addLayer({ id: 'nb-cctv-clico', type: 'symbol', source: 'nb-cctv', filter: ['has', 'point_count'], minzoom: CCTV_MIN_ZOOM,
      layout: { 'icon-image': ['concat', 'nb-cam-n', ['to-string', ['get', 'point_count']]], 'icon-allow-overlap': true, 'icon-ignore-placement': true } }, before);
    map.on('styleimagemissing', function (e) { var m = /^nb-cam-n(\d+)$/.exec(e.id || ''); if (m && !map.hasImage(e.id)) map.addImage(e.id, makeCamIcon(+m[1]), { pixelRatio: 2 }); });
    map.on('click', 'nb-cctv-clico', function (e) { var f = e.features[0]; Promise.resolve(map.getSource('nb-cctv').getClusterExpansionZoom(f.properties.cluster_id)).then(function (z) { map.easeTo({ center: f.geometry.coordinates, zoom: Math.min(z, 19) }); }); });
    map.on('click', 'nb-cctv-pt', function (e) { var f = e.features && e.features[0]; if (f) showCctvPopup(cctvAll[f.properties.k]); });
    map.on('click', 'nb-cctv-cluster', function (e) {
      var f = e.features[0];
      Promise.resolve(map.getSource('nb-cctv').getClusterExpansionZoom(f.properties.cluster_id))
        .then(function (z) { map.easeTo({ center: f.geometry.coordinates, zoom: Math.min(z, 19) }); });
    });
    ['nb-cctv-pt', 'nb-cctv-cluster'].forEach(function (id) {
      map.on('mouseenter', id, function () { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', id, function () { map.getCanvas().style.cursor = ''; });
    });
    map.on('moveend', function () { if (state.cctvLoc) { clearTimeout(cctvTimer); cctvTimer = setTimeout(refreshCctv, 400); } });
  }
  function setCctvVisible(on) {
    var map = app().map;
    ['nb-cctv-cluster', 'nb-cctv-clico', 'nb-cctv-pt'].forEach(function (id) { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'); });
  }
  function refreshCctv() {
    var map = app().map;
    if (!state.cctvLoc) return;
    if (map.getZoom() < CCTV_MIN_ZOOM) {
      if (!cctvHintShown) { cctvHintShown = true; app().toast('지도를 더 확대하면 CCTV 위치가 보입니다'); }
      return;
    }
    var b = map.getBounds();
    var ids = cellsInBox(b.getSouth(), b.getWest(), b.getNorth(), b.getEast(), cctvMeta.cell);
    if (ids.length > 16) return;
    Promise.all(ids.map(function (id) { return loadCctvCell(id).catch(function () { return null; }); })).then(function (res) {
      if (res.some(function (x) { return x === null; })) app().toast('일부 CCTV 정보를 불러오지 못했습니다');
      var changed = false;
      res.filter(Boolean).forEach(function (lst) {
        lst.forEach(function (c) { var k = c[0] + ',' + c[1]; if (!cctvAll[k]) { cctvAll[k] = c; changed = true; } });
      });
      if (!changed) return;
      map.getSource('nb-cctv').setData({ type: 'FeatureCollection', features: Object.keys(cctvAll).map(function (k) {
        var c = cctvAll[k];
        return { type: 'Feature', geometry: { type: 'Point', coordinates: [c[1], c[0]] }, properties: { k: k } };
      }) });
    });
  }
  function setCctv(on, quiet) {
    state.cctvLoc = on; want.cctvLoc = on; saveState();
    if (!on) { setCctvVisible(false); if (cctvPopup) cctvPopup.remove(); return Promise.resolve(); }
    return Promise.all([loadCctvMeta(), styleReady()]).then(function () {
      ensureCctvLayers(); setCctvVisible(true); cctvHintShown = false; refreshCctv();
    }).catch(function () { state.cctvLoc = false; app().toast('CCTV 정보를 불러오지 못했습니다 · 잠시 후 다시 시도'); throw new Error('cctv'); });
  }
  function showCctvPopup(c) {
    if (!c) return;
    var map = app().map;
    if (cctvPopup) cctvPopup.remove();
    var purposes = (c[3] || []).map(function (i) { return cctvMeta.purposes[i]; }).join(' · ') || '정보 없음';
    var wrap = document.createElement('div');
    wrap.className = 'pub-pop';
    wrap.innerHTML = '<div class="pub-tag">공공데이터 · CCTV 설치 위치</div>' +
      '<b>' + esc(purposes) + '</b>' +
      '<div class="pop-addr">' + esc(c[4] || '') + ' ' + (app().copyBtn ? app().copyBtn(c[4] || '') : '') + '</div>' + (app().mapAppBtns ? app().mapAppBtns('CCTV ' + (c[4] || ''), c[0], c[1]) : '') +
      '<table class="kv">' +
      '<tr><th>카메라</th><td>' + c[2] + '대</td></tr>' +
      (c[7] ? '<tr><th>촬영방면</th><td>' + esc(c[7]) + ' <span class="muted">(제공값)</span></td></tr>' : '') +
      '<tr><th>관리기관</th><td>' + esc([c[5], c[6]].filter(Boolean).join(' ') || '정보 없음') + '</td></tr>' +
      '</table>' +
      '<p class="crime-note" style="margin:0 0 6px">설치 위치 정보입니다. 현재 작동 여부와 촬영 범위는 알 수 없습니다.</p>' +
      '<div class="src">기준일 ' + esc(c[8] || '정보 없음') + ' · 행정안전부 CCTV정보 조회서비스</div>';
    map.easeTo({ center: [c[1], c[0]], offset: [0, Math.round(map.getContainer().clientHeight * 0.2)], duration: 300 });
    cctvPopup = new maplibregl.Popup({ offset: 12, maxWidth: '290px', closeOnClick: true, anchor: 'bottom' }).setLngLat([c[1], c[0]]).setDOMContent(wrap).addTo(map);
  }

  /* ═════════════ 교통상황 — ITS 교통소통정보 + 표준노드링크 도로 모양 (v2.2) ═════════════
     · 도로 모양: data/links/major(고속·국도·시도 등, 확대 11↑), minor(시군도, 확대 14↑) — 도구/build_links.py
     · 속도(v7.6): 가까이 볼 때 = 교통소통정보(신) newTrafficInfo(구간 약 2배), 넓게 볼 때·신 API 실패 = trafficInfo(응답이 작음)
     · 속도: 화면 범위만 실시간 조회, 켜져 있고 화면이 보일 때만 2분마다 갱신
     · 상태(v3.5): 국가교통정보센터 지도와 같은 「제한속도 대비」 기준 — 원활 80% 이상, 서행 40~80%, 정체 40% 미만
       (제한속도 = 표준노드링크 MAX_SPD. 제한속도가 없는 구간만 예전 어디고 기준 고속 70/40·그 외 30/15km/h)
     · 15분보다 오래된 관측·속도 없음 = 「정보 없음」(회색 점선) — 오래된 자료를 실시간처럼 칠하지 않음
     · v5.2 (2026-12-18, 카카오·네이버 비교 요청): 양방향을 두 줄로 확실히 나눔(진행 방향 오른쪽으로 선 폭만큼 띄움),
       선마다 흰 테두리(항공영상에서도 보이게), 「정보 없음」은 끊겨 보이지 않게 회색 실선,
       15~60분 지난 관측은 흐린 색으로 표시(끊김 방지, 실시간 아님 표시), 확대 15↑ 진행 방향 화살표 */
  var LINK_DIR = 'data/links/';
  /* v7.6 조회 범위(도²)가 이보다 넓으면 옛 API — 신 API는 확대 11 폰 화면에서 약 8.5MB라 무거움 */
  var TRAFFIC_NEW_MAX = 0.05, trafficNewFail = 0;
  /* ITS 응답 공통 확인 (v3.6): 월 호출 한도 초과(resultCode 4001)를 알아보고 언제 재개되는지 안내 */
  var itsQuotaAt = 0;
  function itsResumeText() {
    var d = new Date(), n = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    return (n.getMonth() + 1) + '월 1일';
  }
  function itsJson(r) {
    return r.json().catch(function () { return null; }).then(function (j) {
      var code = j && j.header && String(j.header.resultCode);
      if (code === '4001' || r.status === 429) { var e = new Error('quota'); e.quota = true; throw e; }   /* 429 = 중계 서버 월 한도 */
      if (!r.ok || !j) throw new Error('http');
      return j;
    });
  }
  function itsQuotaToast() {
    if (Date.now() - itsQuotaAt < 60000) return;
    itsQuotaAt = Date.now();
    app().toast('국가교통정보센터 이번 달 호출 한도가 다 차서 교통상황·교통 CCTV를 잠시 쓸 수 없습니다 · ' + itsResumeText() + ' 다시 열립니다(한도를 늘리면 바로 재개)');
  }
  var TRAFFIC_MIN_ZOOM = 11, MINOR_MIN_ZOOM = 14, TRAFFIC_REFRESH_MS = 300000,   /* v6.5 2분 → 10분, v6.8 → 5분 */ STALE_MIN = 15, OLD_MIN = 60;
  var TRAFFIC_COLORS = { 1: '#2b9a3e', 2: '#f2b705', 3: '#d9230f', 0: '#adb5bd' };   /* ITS 지도와 비슷한 초록·노랑·빨강 */
  var TRAFFIC_LABEL = { 1: '원활', 2: '서행', 3: '정체', 0: '정보 없음' };
  var linkMeta = null, linkMetaP = null, linkCells = {}, links = {};   /* links[linkId] = {name, rank, coords} */
  var trafficBox = null, trafficTry = 0, TRAFFIC_MIN_GAP = 120000;   /* v6.5 30초 → 2분 */   /* v6.4 받아 둔 범위 {w,s,e,n,at} */
  var speeds = {}, trafficObservedAt = '', trafficLayersAdded = false, trafficTimer = null, trafficInterval = null, trafficAbort = null, trafficPopup = null, trafficHintShown = false;

  function loadLinkMeta() {
    if (!linkMetaP) linkMetaP = fetch(LINK_DIR + 'meta.json').then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (m) { m._major = {}; m._minor = {}; m.major.forEach(function (c) { m._major[c] = 1; }); m.minor.forEach(function (c) { m._minor[c] = 1; }); linkMeta = m; return m; })
      .catch(function () { linkMetaP = null; throw new Error('meta'); });
    return linkMetaP;
  }
  function loadLinkCell(group, id) {
    if (!linkMeta['_' + group][id]) return Promise.resolve(false);
    var key = group + '/' + id;
    if (!linkCells[key]) linkCells[key] = fetch(LINK_DIR + key + '.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
      d.l.forEach(function (r) {
        var e = r[3], co = [], x = 0, y = 0;
        for (var i = 0; i < e.length; i += 2) { x += e[i]; y += e[i + 1]; co.push([x / 1e5, y / 1e5]); }
        links[r[0]] = { name: d.n[r[1]] || '', rank: r[2], coords: co, ms: r[4] || 0 };
      });
      return true;
    }).catch(function () { delete linkCells[key]; throw new Error('cell'); });
    return linkCells[key];
  }
  function obsAge(t) { if (!t) return 1e9; var y = +t.slice(0, 4), mo = +t.slice(4, 6) - 1, d = +t.slice(6, 8), h = +t.slice(8, 10), mi = +t.slice(10, 12); return (Date.now() - new Date(y, mo, d, h, mi).getTime()) / 60000; }   /* 기기 시각 = 한국 시간 가정 */
  function trafficStatus(rank, spd, t, ms, maxAge) {
    if (spd == null || !t) return 0;
    if (obsAge(t) > (maxAge || STALE_MIN)) return 0;
    if (ms > 0) { var q = spd / ms; return q >= 0.8 ? 1 : q >= 0.4 ? 2 : 3; }   /* ITS 지도와 같은 제한속도 대비 */
    var fast = rank === 101 || rank === 102;   /* 고속국도·도시고속도로 */
    if (fast) return spd >= 70 ? 1 : spd >= 40 ? 2 : 3;
    return spd >= 30 ? 1 : spd >= 15 ? 2 : 3;
  }
  function fmtObs(t) { return t ? t.slice(0, 4) + '.' + t.slice(4, 6) + '.' + t.slice(6, 8) + ' ' + t.slice(8, 10) + ':' + t.slice(10, 12) : '정보 없음'; }

  function ensureTrafficLayers() {
    var map = app().map;
    if (trafficLayersAdded) return;
    trafficLayersAdded = true;
    map.addSource('nb-traffic', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    /* v8.2 아이콘 층(주차장·CCTV·영상보기) 가운데 맨 아래 것 밑에 넣음 (예전: 주차장을 먼저 찾아, 켠 순서에 따라 영상보기를 가렸음) */
    var before = firstIconLayer(map);
    /* v5.2 선 폭·띄움: 두 방향 선 사이가 겹치지 않게 띄움(offset) ≥ 폭/2 + 테두리 */
    var W = ['interpolate', ['linear'], ['zoom'], 11, 2, 14, 3.5, 17, 6];
    var OFF = ['interpolate', ['linear'], ['zoom'], 11, 1.8, 14, 3, 17, 4.8];
    var CASE = ['interpolate', ['linear'], ['zoom'], 11, 3.2, 14, 5, 17, 8];
    map.addLayer({ id: 'nb-traffic-case', type: 'line', source: 'nb-traffic', minzoom: TRAFFIC_MIN_ZOOM,
      layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: { 'line-color': '#ffffff', 'line-width': CASE, 'line-offset': OFF, 'line-opacity': 0.85 } }, before);
    map.addLayer({ id: 'nb-traffic-none', type: 'line', source: 'nb-traffic', filter: ['==', ['get', 'st'], 0], minzoom: TRAFFIC_MIN_ZOOM,
      layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: { 'line-color': TRAFFIC_COLORS[0], 'line-width': W, 'line-offset': OFF, 'line-opacity': 0.9 } }, before);
    map.addLayer({ id: 'nb-traffic-line', type: 'line', source: 'nb-traffic', filter: ['>', ['get', 'st'], 0], minzoom: TRAFFIC_MIN_ZOOM,
      layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: { 'line-color': ['match', ['get', 'st'], 1, TRAFFIC_COLORS[1], 2, TRAFFIC_COLORS[2], 3, TRAFFIC_COLORS[3], TRAFFIC_COLORS[0]],
        'line-width': W, 'line-offset': OFF, 'line-opacity': ['case', ['==', ['get', 'old'], 1], 0.5, 0.97] } }, before);
    /* 진행 방향 화살표 (확대 15↑) — 링크 모양은 시작 노드 → 끝 노드 방향 */
    if (!map.hasImage('nb-tr-arrow')) {
      var cv = document.createElement('canvas'); cv.width = 24; cv.height = 24; var g = cv.getContext('2d');
      g.translate(12, 12); g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#ffffff';
      g.beginPath(); g.moveTo(-4, -5); g.lineTo(3, 0); g.lineTo(-4, 5); g.stroke();
      map.addImage('nb-tr-arrow', g.getImageData(0, 0, 24, 24), { pixelRatio: 2 });
    }
    map.addLayer({ id: 'nb-traffic-arrow', type: 'symbol', source: 'nb-traffic', minzoom: 15,
      layout: { 'symbol-placement': 'line', 'symbol-spacing': 90, 'icon-image': 'nb-tr-arrow', 'icon-size': ['interpolate', ['linear'], ['zoom'], 15, 0.8, 18, 1.2],
        'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true,
        'icon-offset': [0, 4.6] },   /* 선 방향 기준 오른쪽(= 그 방향 선 위)으로 옮김 · 확대 15~18 에서 OFF 와 거의 같음 */
      paint: { 'icon-translate': [0, 0], 'icon-opacity': 0.9 } }, before);
    ['nb-traffic-line', 'nb-traffic-none'].forEach(function (id) {
      map.on('click', id, function (e) { var f = e.features && e.features[0]; if (f && !onIcon(map, e.point)) showTrafficPopup(f.properties.lid, e.lngLat); });
      map.on('mouseenter', id, function () { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', id, function () { map.getCanvas().style.cursor = ''; });
    });
    map.on('moveend', function () { if (state.traffic) { clearTimeout(trafficTimer); trafficTimer = setTimeout(function () { refreshTraffic(false); }, 500); } });
    document.addEventListener('visibilitychange', function () {
      if (!state.traffic) return;
      if (document.hidden) stopTrafficTimer(); else { refreshTraffic(true); startTrafficTimer(); }
    });
  }
  function setTrafficVisible(on) {
    var map = app().map;
    ['nb-traffic-case', 'nb-traffic-line', 'nb-traffic-none', 'nb-traffic-arrow'].forEach(function (id) { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'); });
  }
  function startTrafficTimer() { stopTrafficTimer(); trafficInterval = setInterval(function () { if (!document.hidden) refreshTraffic(true); }, TRAFFIC_REFRESH_MS); }
  function stopTrafficTimer() { if (trafficInterval) { clearInterval(trafficInterval); trafficInterval = null; } }

  function renderTraffic() {
    var map = app().map, b = map.getBounds(), z = map.getZoom();
    var s = b.getSouth(), w = b.getWest(), n = b.getNorth(), e = b.getEast(), feats = [];
    Object.keys(links).forEach(function (lid) {
      var L = links[lid];
      if (L.rank === 107 && z < MINOR_MIN_ZOOM) return;
      var c = L.coords, inView = false;
      for (var i = 0; i < c.length; i++) { if (c[i][0] >= w && c[i][0] <= e && c[i][1] >= s && c[i][1] <= n) { inView = true; break; } }
      if (!inView) return;
      if (!speeds[lid] && trafficBox && trafficBox.old) return;   /* v7.6 옛 API에 없는 구간은 회색으로 그리지 않음 */
      var sp = speeds[lid], st = trafficStatus(L.rank, sp ? sp.v : null, sp ? sp.t : '', L.ms), old = 0;
      if (!st && sp) { st = trafficStatus(L.rank, sp.v, sp.t, L.ms, OLD_MIN); old = st ? 1 : 0; }   /* 15~60분 전 관측 = 흐리게 */
      feats.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: c },
        properties: { lid: lid, st: st, old: old } });
    });
    map.getSource('nb-traffic').setData({ type: 'FeatureCollection', features: feats });
  }

  function refreshTraffic(speedOnly) {
    var map = app().map;
    if (!state.traffic) return;
    var z = map.getZoom();
    if (z < TRAFFIC_MIN_ZOOM) {
      if (!trafficHintShown) { trafficHintShown = true; app().toast('지도를 더 확대하면 교통상황이 보입니다'); }
      return;
    }
    var b = map.getBounds();
    if ((b.getEast() - b.getWest()) > 0.8) return;   /* 너무 넓은 범위는 조회하지 않음 */
    var ids = cellsInBox(b.getSouth(), b.getWest(), b.getNorth(), b.getEast(), linkMeta.cell);
    var shapes = speedOnly ? Promise.resolve() : Promise.all(ids.map(function (id) { return loadLinkCell('major', id); })
      .concat(z >= MINOR_MIN_ZOOM ? ids.map(function (id) { return loadLinkCell('minor', id); }) : []));
    var pw = Math.min(0.5, (b.getEast() - b.getWest()) * 0.5), ph = Math.min(0.5, (b.getNorth() - b.getSouth()) * 0.5);
    var box = { w: b.getWest() - pw, e: b.getEast() + pw, s: b.getSouth() - ph, n: b.getNorth() + ph, at: Date.now() };
    /* v6.5 길 안내 중: 경로 전체 범위(+약 1km)를 한 번에 받아 둠 → 차가 움직여도 범위를 벗어나지 않음. 너무 긴 경로(1.5° 넘음)는 화면 기준 */
    var rb = window.OdigoNav && OdigoNav.routeBox && OdigoNav.routeBox();
    if (rb && rb.e - rb.w <= 1.5 && rb.n - rb.s <= 1.5) box = { w: Math.min(rb.w, b.getWest()) - 0.01, e: Math.max(rb.e, b.getEast()) + 0.01, s: Math.min(rb.s, b.getSouth()) - 0.01, n: Math.max(rb.n, b.getNorth()) + 0.01, at: Date.now() };
    var useNew = (box.e - box.w) * (box.n - box.s) <= TRAFFIC_NEW_MAX && Date.now() - trafficNewFail > 600000;
    box.old = !useNew;
    /* v6.4 받아 둔 범위 안이고 2분이 안 지났으면(또는 30초 안) API를 부르지 않고 그리기만 */
    var now = Date.now(), tb = trafficBox, inside = tb && !(tb.old && useNew) && b.getWest() >= tb.w && b.getEast() <= tb.e && b.getSouth() >= tb.s && b.getNorth() <= tb.n;
    var gap = tb && tb.old && useNew ? 15000 : TRAFFIC_MIN_GAP;   /* v7.6 넓게 보다가 확대하면 신 API로 바로 바꿔 받음 */
    if ((tb && inside && now - tb.at < TRAFFIC_REFRESH_MS - 5000) || now - trafficTry < gap) {
      if (!speedOnly) shapes.then(function () { renderTraffic(); }, function () {});
      if (!inside && now - trafficTry < gap) { clearTimeout(trafficTimer); trafficTimer = setTimeout(function () { refreshTraffic(false); }, gap - (now - trafficTry) + 200); }
      return;
    }
    trafficTry = now;   /* 실패해도 30초 안에는 다시 부르지 않음 */
    if (trafficAbort) trafficAbort.abort();
    trafficAbort = new AbortController();
    var sig = trafficAbort.signal;
    var q = itsBoxQ(box); q.type = 'all';
    function ask(path) { if (path === 'newTrafficInfo') q.drcType = 'all'; else delete q.drcType; return fetch(itsUrl(path, q), { signal: sig }).then(itsJson); }
    var got = useNew ? ask('newTrafficInfo').catch(function (e) {   /* 신 API만 막히면 옛 API로 (10분 뒤 다시 시도) */
      if (sig.aborted || (e && e.quota)) throw e;
      trafficNewFail = Date.now(); box.old = true; return ask('trafficInfo');
    }) : ask('trafficInfo');
    var sp = got.then(function (j) {
      trafficBox = box;
      var items = ((j.body || (j.response && j.response.body) || {}).items) || [];
      if (!Array.isArray(items)) items = [items];
      var latest = '';
      items.forEach(function (it) {
        var v = parseFloat(it.speed);
        speeds[String(it.linkId)] = { v: isFinite(v) ? v : null, t: String(it.createdDate || ''), dir: it.roadDrcType || '', s: it.startNodeId, e: it.endNodeId };
        if (it.createdDate > latest) latest = String(it.createdDate);
      });
      if (latest) trafficObservedAt = latest;
    });
    Promise.all([shapes, sp]).then(function () { if (!sig.aborted) renderTraffic(); })
      .catch(function (err) {
        if (err && err.name === 'AbortError') return;
        if (err && err.quota) itsQuotaToast(); else app().toast('교통상황을 불러오지 못했습니다 · 잠시 후 다시 시도');
        if (!sig.aborted) renderTraffic();   /* 도로 모양은 그대로, 속도 없으면 「정보 없음」 */
      });
  }
  function setTraffic(on, quiet) {
    state.traffic = on; want.traffic = on; saveState();
    if (!on) { setTrafficVisible(false); stopTrafficTimer(); if (trafficAbort) trafficAbort.abort(); if (trafficPopup) trafficPopup.remove(); return Promise.resolve(); }
    return Promise.all([loadLinkMeta(), styleReady()]).then(function () {
      ensureTrafficLayers(); setTrafficVisible(true); trafficHintShown = !!quiet; refreshTraffic(false); startTrafficTimer();
    }).catch(function () { state.traffic = false; app().toast('교통상황을 불러오지 못했습니다 · 잠시 후 다시 시도'); throw new Error('traffic'); });
  }
  function showTrafficPopup(lid, lngLat) {
    var L = links[lid]; if (!L) return;
    var sp = speeds[lid] || {}, st = trafficStatus(L.rank, sp.v, sp.t, L.ms);
    var RANK = { 101: '고속국도', 102: '도시고속도로', 103: '일반국도', 104: '특별·광역시도', 105: '국가지원지방도', 106: '지방도', 107: '시군도' };
    var wrap = document.createElement('div');
    wrap.className = 'pub-pop';
    wrap.innerHTML = '<div class="pub-tag">공공데이터 · 교통상황</div><b>' + esc(L.name || '도로명 없음') + '</b>' +
      '<table class="kv">' +
      '<tr><th>상태</th><td><span class="tr-dot" style="background:' + TRAFFIC_COLORS[st] + '"></span>' + TRAFFIC_LABEL[st] + '</td></tr>' +
      '<tr><th>평균속도</th><td>' + (sp.v != null && st ? sp.v + ' km/h' + (L.ms ? ' <small>(제한 ' + L.ms + ' 의 ' + Math.round(sp.v / L.ms * 100) + '%)</small>' : '') : '정보 없음') + '</td></tr>' +
      '<tr><th>도로</th><td>' + esc(RANK[L.rank] || '기타') + (sp.dir ? ' · ' + esc(sp.dir) : '') + '</td></tr>' +
      '<tr><th>관측시각</th><td>' + esc(fmtObs(sp.t)) + '</td></tr>' +
      '</table>' +
      '<div class="src">국가교통정보센터(ITS) · 상태 = 제한속도 대비(원활 80%↑·서행 40~80%·정체 40%↓, ITS 지도와 같은 기준) · 구간 ' + esc(lid) + '</div>';
    if (trafficPopup) trafficPopup.remove();
    trafficPopup = new maplibregl.Popup({ maxWidth: '280px', closeOnClick: true }).setLngLat(lngLat).setDOMContent(wrap).addTo(app().map);
  }

  /* ═════════════ 교통 CCTV 영상 — 국가교통정보센터 ITS (v2.1) ═════════════
     · 화면에 보이는 범위만 실시간 조회(고속도로 ex + 국도 its, 실시간 스트리밍 cctvType=1)
     · 재생은 사용자가 누를 때만, 그 순간 새 영상 주소를 받아 https로 바꿔 재생(주소에 시간 제한 토큰 있음)
     · 창을 닫거나 레이어를 끄면 재생·통신 중단
     · ※ ITS 키는 도메인 제한이 없어 화면에 노출됨 — 추후 중계 서버로 옮길 예정(사용자 결정 2026-11-06) */
  var ITS_KEY = '94125f6fec5e421f9e74a6fe697afdb1';
  var ITS_VIA_RELAY = false;   /* v6.6 AWS 중계가 ITS에 닿으면 true 로 바꾸고 위 ITS_KEY 를 지움 */
  var ITS_RELAY = 'https://zx2y566rc3m73wmtfmvsqmrjdi0mpbyx.lambda-url.ap-northeast-2.on.aws/its';
  var ITS_RELAY_PATH = { trafficInfo: 'traffic', newTrafficInfo: 'newtraffic', cctvInfo: 'cctv', eventInfo: 'event', posIncidentInfo: 'caution' };
  function itsUrl(path, q) {
    var qs = Object.keys(q).map(function (k) { return k + '=' + encodeURIComponent(q[k]); }).join('&');
    return ITS_VIA_RELAY ? ITS_RELAY + '/' + ITS_RELAY_PATH[path] + '?' + qs
      : 'https://openapi.its.go.kr:9443/' + path + '?apiKey=' + encodeURIComponent(ITS_KEY) + '&' + qs + '&getType=json';
  }
  function itsBoxQ(b) { return { minX: b.w.toFixed(5), maxX: b.e.toFixed(5), minY: b.s.toFixed(5), maxY: b.n.toFixed(5) }; }
  var VCAM_MIN_ZOOM = 9;
  /* v6.4 받아 둔 범위 목록 [{w,s,e,n,at}] + 위치를 이 기기에 12시간 보관 → 같은 곳은 다시 부르지 않음 */
  var VCAM_KEY = 'odigo_vcamCache', VCAM_TTL = 12 * 3600e3, vcamBoxes = [];
  var vcamAll = {}, vcamLayersAdded = false, vcamTimer = null, vcamAbort = null, vcamPopup = null, vcamHintShown = false;
  var hlsP = null, player = null;

  function itsCctv(type, s, w, n, e, signal) {
    var q = itsBoxQ({ w: w, e: e, s: s, n: n }); q.type = type; q.cctvType = '1';
    var u = itsUrl('cctvInfo', q);
    return fetch(u, { signal: signal }).then(itsJson).then(function (j) {
      var d = (j.response && j.response.data) || j.data || [];
      if (!Array.isArray(d)) d = [d];
      return d.filter(function (x) { return x && x.cctvname; }).map(function (x) {
        return { name: x.cctvname, lng: +x.coordx, lat: +x.coordy, url: x.cctvurl || '', fmt: x.cctvformat || '', type: type };
      });
    });
  }
  /* n 있으면(v6.8 묶음) 오른쪽 위에 개수 동그라미 */
  function makeVcamIcon(n) {
    var r = 2, txt = n ? (n > 99 ? '99+' : String(n)) : '', bw = n ? (txt.length > 2 ? 20 : txt.length > 1 ? 16 : 13) : 0;
    var W = n ? 22 + bw - 6 : 22, H = n ? 27 : 22, ox = 0, oy = n ? 5 : 0;
    var cv = document.createElement('canvas'); cv.width = W * r; cv.height = H * r;
    var g = cv.getContext('2d');
    g.fillStyle = '#fff'; roundRect(g, (ox + 1) * r, (oy + 1) * r, 20 * r, 20 * r, 5 * r); g.fill();
    g.fillStyle = '#1c7ed6'; roundRect(g, (ox + 2.5) * r, (oy + 2.5) * r, 17 * r, 17 * r, 4 * r); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo((ox + 8.5) * r, (oy + 6.5) * r); g.lineTo((ox + 15.5) * r, (oy + 11) * r); g.lineTo((ox + 8.5) * r, (oy + 15.5) * r); g.closePath(); g.fill();
    if (n) {
      var bx = W - bw - 0.5;
      g.fillStyle = '#fff'; roundRect(g, bx * r, 0.5 * r, bw * r, 13 * r, 6.5 * r); g.fill();
      g.fillStyle = '#e8590c'; roundRect(g, (bx + 1.2) * r, 1.7 * r, (bw - 2.4) * r, 10.6 * r, 5.3 * r); g.fill();
      g.fillStyle = '#fff'; g.font = 'bold ' + (8.5 * r) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(txt, (bx + bw / 2) * r, 7.4 * r);
    }
    return { width: W * r, height: H * r, data: g.getImageData(0, 0, W * r, H * r).data };
  }
  function ensureVcamLayers() {
    var map = app().map;
    if (vcamLayersAdded) return;
    vcamLayersAdded = true;
    if (!map.hasImage('nb-vcam')) map.addImage('nb-vcam', makeVcamIcon(), { pixelRatio: 2 });
    map.addSource('nb-vcam', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, cluster: true, clusterMaxZoom: 12, clusterRadius: 30 });
    map.addLayer({ id: 'nb-vcam-cluster', type: 'circle', source: 'nb-vcam', filter: ['has', 'point_count'], minzoom: VCAM_MIN_ZOOM,
      paint: { 'circle-opacity': 0, 'circle-stroke-width': 0, 'circle-radius': 14 } });   /* v6.8 동그라미는 숨기고 누르는 자리로만 */
    map.addLayer({ id: 'nb-vcam-pt', type: 'symbol', source: 'nb-vcam', filter: ['!', ['has', 'point_count']], minzoom: VCAM_MIN_ZOOM,
      layout: { 'icon-image': 'nb-vcam', 'icon-allow-overlap': true } });
    /* v6.8 묶음도 낱개와 같은 ▶ 네모 + 묶인 개수 (예전: 🎥 영화 카메라) */
    map.addLayer({ id: 'nb-vcam-clico', type: 'symbol', source: 'nb-vcam', filter: ['has', 'point_count'], minzoom: VCAM_MIN_ZOOM,
      layout: { 'icon-image': ['concat', 'nb-vcam-n', ['to-string', ['get', 'point_count']]], 'icon-allow-overlap': true, 'icon-ignore-placement': true } });
    map.on('styleimagemissing', function (e) { var m = /^nb-vcam-n(\d+)$/.exec(e.id || ''); if (m && !map.hasImage(e.id)) map.addImage(e.id, makeVcamIcon(+m[1]), { pixelRatio: 2 }); });
    map.on('click', 'nb-vcam-clico', function (e) { var f = e.features[0]; Promise.resolve(map.getSource('nb-vcam').getClusterExpansionZoom(f.properties.cluster_id)).then(function (z) { map.easeTo({ center: f.geometry.coordinates, zoom: Math.min(z, 16) }); }); });
    map.on('click', 'nb-vcam-pt', function (e) { var f = e.features && e.features[0]; if (f) showVcamPopup(vcamAll[f.properties.k]); });
    map.on('click', 'nb-vcam-cluster', function (e) {
      var f = e.features[0];
      Promise.resolve(map.getSource('nb-vcam').getClusterExpansionZoom(f.properties.cluster_id))
        .then(function (z) { map.easeTo({ center: f.geometry.coordinates, zoom: Math.min(z, 16) }); });
    });
    ['nb-vcam-pt', 'nb-vcam-cluster'].forEach(function (id) {
      map.on('mouseenter', id, function () { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', id, function () { map.getCanvas().style.cursor = ''; });
    });
    map.on('moveend', function () { if (state.cctvVideo) { clearTimeout(vcamTimer); vcamTimer = setTimeout(refreshVcam, 600); } });
  }
  function setVcamVisible(on) {
    var map = app().map;
    ['nb-vcam-cluster', 'nb-vcam-clico', 'nb-vcam-pt'].forEach(function (id) { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'); });
  }
  function refreshVcam() {
    var map = app().map;
    if (!state.cctvVideo) return;
    if (map.getZoom() < VCAM_MIN_ZOOM) {
      if (!vcamHintShown) { vcamHintShown = true; app().toast('지도를 더 확대하면 교통 CCTV가 보입니다'); }
      return;
    }
    var b = map.getBounds(), now = Date.now();
    vcamBoxes = vcamBoxes.filter(function (x) { return now - x.at < VCAM_TTL; });
    if (vcamBoxes.some(function (x) { return b.getWest() >= x.w && b.getEast() <= x.e && b.getSouth() >= x.s && b.getNorth() <= x.n; })) { vcamPaint(); return; }
    if (vcamAbort) vcamAbort.abort();
    vcamAbort = new AbortController();
    var sig = vcamAbort.signal;
    var pw = Math.min(0.6, (b.getEast() - b.getWest()) * 0.5), ph = Math.min(0.6, (b.getNorth() - b.getSouth()) * 0.5);
    var box = { w: b.getWest() - pw, e: b.getEast() + pw, s: b.getSouth() - ph, n: b.getNorth() + ph, at: now };
    Promise.all(['ex', 'its'].map(function (t) { return itsCctv(t, box.s, box.w, box.n, box.e, sig).catch(function (e) { if (e && e.quota) itsQuotaToast(); return e && (e.name === 'AbortError' || e.quota) ? [] : null; }); }))
      .then(function (res) {
        if (sig.aborted) return;
        if (res.every(function (x) { return x === null; })) { app().toast('교통 CCTV 정보를 불러오지 못했습니다'); return; }
        if (res.every(function (x) { return x !== null; })) vcamBoxes.push(box);   /* 둘 다 받았을 때만 「받은 범위」로 기억 */
        var changed = false;
        res.filter(Boolean).forEach(function (lst) { lst.forEach(function (c) { var k = c.name + '@' + c.lat.toFixed(4) + ',' + c.lng.toFixed(4); if (!vcamAll[k]) { vcamAll[k] = c; changed = true; } }); });
        vcamSave();
        if (changed) vcamPaint();
      });
  }
  function vcamPaint() {
    var src = app().map.getSource('nb-vcam'); if (!src) return;
    src.setData({ type: 'FeatureCollection', features: Object.keys(vcamAll).map(function (k) {
      var c = vcamAll[k]; return { type: 'Feature', geometry: { type: 'Point', coordinates: [c.lng, c.lat] }, properties: { k: k } };
    }) });
  }
  function vcamSave() {
    try {
      var ks = Object.keys(vcamAll).slice(-4000);
      localStorage.setItem(VCAM_KEY, JSON.stringify({ boxes: vcamBoxes.slice(-40), items: ks.map(function (k) { var c = vcamAll[k]; return [c.name, +c.lat.toFixed(5), +c.lng.toFixed(5), c.type, c.url ? 1 : 0, c.fmt || '']; }) }));
    } catch (e) {}
  }
  (function vcamLoad() {
    try {
      var d = JSON.parse(localStorage.getItem(VCAM_KEY)); if (!d) return;
      var now = Date.now(); vcamBoxes = (d.boxes || []).filter(function (x) { return now - x.at < VCAM_TTL; });
      if (!vcamBoxes.length) return;
      (d.items || []).forEach(function (a) { var c = { name: a[0], lat: a[1], lng: a[2], type: a[3], url: a[4] ? 'cached' : '', fmt: a[5] }; vcamAll[c.name + '@' + c.lat.toFixed(4) + ',' + c.lng.toFixed(4)] = c; });
    } catch (e) {}
  })();
  function setVcam(on, quiet) {
    state.cctvVideo = on; want.cctvVideo = on; saveState();
    if (!on) { setVcamVisible(false); stopPlayer(); if (vcamPopup) vcamPopup.remove(); if (vcamAbort) vcamAbort.abort(); return Promise.resolve(); }
    return styleReady().then(function () { ensureVcamLayers(); setVcamVisible(true); vcamHintShown = !!quiet; vcamPaint(); refreshVcam(); });
  }
  function showVcamPopup(c) {
    if (!c) return;
    var map = app().map;
    if (vcamPopup) vcamPopup.remove();
    var wrap = document.createElement('div');
    wrap.className = 'pub-pop';
    wrap.innerHTML = '<div class="pub-tag">공공데이터 · 교통 CCTV</div><b>' + esc(c.name) + '</b>' + (app().mapAppBtns ? app().mapAppBtns(c.name, c.lat, c.lng) : '') +
      '<table class="kv"><tr><th>도로</th><td>' + (c.type === 'ex' ? '고속도로' : '국도') + '</td></tr>' +
      '<tr><th>영상 제공</th><td>' + (c.url ? '예 · 실시간 (' + esc(c.fmt || '스트리밍') + ')' : '아니오') + '</td></tr></table>' +
      '<p class="crime-note" style="margin:0 0 6px">점검·장애로 영상이 나오지 않을 수 있으며, 카메라가 목적지 전체를 비추지 않습니다.</p>' +
      (c.url ? '<button class="btn primary full" data-play>▶ 영상 보기</button>' : '') +
      '<div class="src" style="margin-top:6px">국가교통정보센터(ITS)</div>';
    var pb = wrap.querySelector('[data-play]');
    if (pb) pb.addEventListener('click', function () { if (vcamPopup) vcamPopup.remove(); playVcam(c); });
    map.easeTo({ center: [c.lng, c.lat], offset: [0, Math.round(map.getContainer().clientHeight * 0.18)], duration: 300 });
    vcamPopup = new maplibregl.Popup({ offset: 12, maxWidth: '280px', closeOnClick: true, anchor: 'bottom' }).setLngLat([c.lng, c.lat]).setDOMContent(wrap).addTo(map);
  }
  function loadHls() {
    if (window.Hls) return Promise.resolve(window.Hls);
    if (!hlsP) hlsP = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/hls.js/1.5.13/hls.min.js';
      s.onload = function () { res(window.Hls); }; s.onerror = function () { hlsP = null; rej(new Error('hls')); };
      document.head.appendChild(s);
    });
    return hlsP;
  }
  function stopPlayer() {
    if (!player) return;
    try { if (player.hls) player.hls.destroy(); } catch (e) {}
    try { player.video.pause(); player.video.removeAttribute('src'); player.video.load(); } catch (e) {}
    if (player.obs) player.obs.disconnect();
    player = null;
  }
  function playVcam(c) {
    var A = app();
    stopPlayer();
    var body = A.openSheet('▶ ' + c.name, '<div class="vbox"><video playsinline muted controls autoplay></video><div class="vmsg">영상 주소를 받는 중…</div></div>' +
      '<p class="muted" style="margin-top:8px">국가교통정보센터 공개 교통 CCTV · 점검·장애로 영상이 나오지 않을 수 있습니다 · 창을 닫으면 재생이 멈춥니다.</p>' +
      '<p class="muted"><a href="https://www.its.go.kr/" target="_blank" rel="noopener">국가교통정보센터에서 보기 ↗</a></p>');
    var video = body.querySelector('video'), msg = body.querySelector('.vmsg');
    var me = player = { video: video, hls: null, obs: null };
    /* 시트가 닫히거나 다른 내용으로 바뀌면 재생 중단 */
    var sheet = document.getElementById('sheet');
    me.obs = new MutationObserver(function () { if (sheet.hidden || !document.body.contains(video)) { if (player === me) stopPlayer(); } });
    me.obs.observe(sheet, { attributes: true, attributeFilter: ['hidden'] });
    me.obs.observe(document.getElementById('sheetBody'), { childList: true });
    function fail(t) { if (player === me) { msg.textContent = t; msg.hidden = false; } }

    /* 재생 순간 새 주소 받기 (같은 카메라를 좁은 범위로 다시 조회) */
    var d = 0.003;
    itsCctv(c.type, c.lat - d, c.lng - d, c.lat + d, c.lng + d).then(function (lst) {
      var hit = lst.filter(function (x) { return x.name === c.name; })[0] || lst[0];
      var url = (hit && hit.url) || (c.url !== 'cached' ? c.url : '');
      if (!url) throw new Error('nourl');
      url = url.replace(/^http:\/\//, 'https://');      /* https 페이지에서 재생 가능하도록 (실측: 같은 주소 https 제공) */
      if (player !== me) return;
      if (video.canPlayType('application/vnd.apple.mpegurl')) {           /* Safari·iOS: 기본 재생 */
        video.src = url; video.addEventListener('playing', function () { msg.hidden = true; }, { once: true });
        video.addEventListener('error', function () { fail('영상을 재생하지 못했습니다. 잠시 후 다시 시도하거나 국가교통정보센터에서 확인해 주세요.'); }, { once: true });
        return;
      }
      return loadHls().then(function (Hls) {
        if (player !== me) return;
        if (!Hls.isSupported()) { fail('이 브라우저에서는 영상을 재생할 수 없습니다.'); return; }
        var h = me.hls = new Hls({ lowLatencyMode: false, maxBufferLength: 10 });
        h.loadSource(url); h.attachMedia(video);
        h.on(Hls.Events.MANIFEST_PARSED, function () { msg.hidden = true; video.play().catch(function () {}); });
        h.on(Hls.Events.ERROR, function (ev, data) { if (data && data.fatal) { fail('영상을 재생하지 못했습니다 (카메라 점검 또는 연결 문제).'); try { h.destroy(); } catch (e) {} } });
      });
    }).catch(function (e) { fail(e && e.quota ? '국가교통정보센터 이번 달 호출 한도가 다 차서 영상을 열 수 없습니다. ' + itsResumeText() + ' 다시 열립니다.' : '영상 주소를 받지 못했습니다. 잠시 후 다시 시도해 주세요.'); });
  }

  /* ═════════════ 치안·안전정보 지도 — 생활안전지도 WMS 치안사고통계(전체) IF_0075 (v2.3) ═════════════
     · v8.2 생활안전지도를 직접 부르지 않음 → 인증키가 화면 코드에 없음.
       PC에서 원본 그림을 그대로 받아 둔 data/safety/a(넓게)·b(확대 13↑, 자세히)/{i}_{j}.png(도구/build_safety.py)를 읽어 경광등 위치·등급만 찾음
     · 공공누리 4유형(출처표시·상업적 이용 금지·변경 금지)
     · 기본 불투명도 90%(투명도 10%), 사용자가 조절 */
  var SAFETY_MIN_ZOOM = 11, safetyOpacity = 0.9;
  /* v6.4 그림(WMS)에서 경광등 테두리 색으로 위치·등급을 읽음 (아이콘 원본 색: security_2~10.svg) */
  var SF_COL = [[0x32, 0xC9, 0x1A], [0x1D, 0x9E, 0xE7], [0xF1, 0xDB, 0x15], [0xF1, 0x7F, 0x15], [0xF1, 0x3D, 0x15]];
  var SF_CSS = ['#32c91a', '#1d9ee7', '#e8c800', '#f17f15', '#f13d15'];
  var sfMarks = {}, sfTimer = null, sfSeq = 0, sfMetaP = null, sfCells = {}, sfHooked = false, sfPopup = null;
  function merc(lng, lat) { return [lng * 20037508.34 / 180, Math.log(Math.tan((90 + lat) * Math.PI / 360)) * 20037508.34 / Math.PI]; }
  function unmerc(x, y) { return [x / 20037508.34 * 180, Math.atan(Math.exp(y / 20037508.34 * Math.PI)) * 360 / Math.PI - 90]; }
  function sfGrade(d, i) {
    if (d[i + 3] < 160) return 0;
    for (var g = 0; g < 5; g++) { var c = SF_COL[g]; if (Math.abs(d[i] - c[0]) + Math.abs(d[i + 1] - c[1]) + Math.abs(d[i + 2] - c[2]) < 40) return g + 1; }
    return 0;
  }
  /* 색 점을 모아 아이콘 하나(지름 29px)로 묶음 → 가운데 = 경광등 위치 */
  function sfScan(img, W, H) {
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var g = cv.getContext('2d'); g.drawImage(img, 0, 0, W, H);
    var d = g.getImageData(0, 0, W, H).data, cl = [];
    for (var y = 0; y < H; y += 2) for (var x = 0; x < W; x += 2) {
      var gr = sfGrade(d, (y * W + x) * 4); if (!gr) continue;
      for (var k = 0; k < cl.length; k++) { var c = cl[k]; if (c.g === gr && Math.abs(c.x / c.n - x) < 24 && Math.abs(c.y / c.n - y) < 24) { c.x += x; c.y += y; c.n++; break; } }
      if (k === cl.length) cl.push({ x: x, y: y, n: 1, g: gr });
    }
    var out = [];
    cl.forEach(function (c) {   /* 같은 아이콘이 둘로 나뉜 것 합치기 */
      var cx = c.x / c.n, cy = c.y / c.n;
      for (var k = 0; k < out.length; k++) { var o = out[k]; if (o.g === c.g && Math.abs(o.x / o.n - cx) < 24 && Math.abs(o.y / o.n - cy) < 24) { o.x += c.x; o.y += c.y; o.n += c.n; return; } }
      out.push({ x: c.x, y: c.y, n: c.n, g: c.g });
    });
    return out.filter(function (o) { return o.n >= 12; }).map(function (o) { return { x: o.x / o.n, y: o.y / o.n, g: o.g }; });
  }
  function sfClear() { Object.keys(sfMarks).forEach(function (k) { sfMarks[k].remove(); }); sfMarks = {}; if (sfPopup) sfPopup.remove(); }
  function sfDraw(list) {
    var keep = {};
    list.forEach(function (p) {
      var key = p.lng.toFixed(4) + ',' + p.lat.toFixed(4); keep[key] = 1;
      if (sfMarks[key]) return;
      var el = document.createElement('div'); el.className = 'sf-mk'; el.style.setProperty('--c', SF_CSS[p.g - 1]);
      el.title = '치안사고 ' + p.g + '등급'; el.innerHTML = '<i class="sf-beam"></i><span>🚨</span><b>' + p.g + '</b>';
      el.addEventListener('click', function (e) { e.stopPropagation(); sfShow(p); });
      sfMarks[key] = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([p.lng, p.lat]).addTo(app().map);
      sfMarks[key].setOpacity(String(safetyOpacity), String(safetyOpacity));   /* v8.2 지도가 움직일 때마다 지도 엔진이 style.opacity 를 덮어쓰므로 핀 기능으로 정함 · 기본 = 화면 기준 → 지도를 돌려도 똑바로 */
    });
    Object.keys(sfMarks).forEach(function (k) { if (!keep[k]) { sfMarks[k].remove(); delete sfMarks[k]; } });
  }
  function refreshSafety() {
    var map = app().map;
    if (!state.safety) return;
    var z = map.getZoom();
    if (z < SAFETY_MIN_ZOOM) { sfClear(); return; }
    var b = map.getBounds(), pw = (b.getEast() - b.getWest()) * 0.25, ph = (b.getNorth() - b.getSouth()) * 0.25, seq = ++sfSeq;
    var p1 = merc(b.getWest() - pw, b.getSouth() - ph), p2 = merc(b.getEast() + pw, b.getNorth() + ph);
    sfMeta().then(function (m) {
      var v = m.levels.filter(function (x) { return z >= x.z; }).pop(), T = v.res * m.px, ids = [];
      for (var i = Math.floor(p1[0] / T); i <= Math.floor(p2[0] / T); i++) for (var j = Math.floor(p1[1] / T); j <= Math.floor(p2[1] / T); j++) if (v.cells.indexOf(i + '_' + j) >= 0) ids.push([i, j]);
      return Promise.all(ids.map(function (c) { return sfCell(m, v, c[0], c[1]); }));
    }).then(function (L) {
      if (seq !== sfSeq || !state.safety) return;
      sfDraw([].concat.apply([], L).filter(function (q) { return q.x >= p1[0] && q.x <= p2[0] && q.y >= p1[1] && q.y <= p2[1]; }));
    }).catch(function () { if (seq === sfSeq && state.safety) app().toast('치안정보를 불러오지 못했습니다 · 잠시 후 다시 시도'); });
  }
  function sfMeta() {
    if (!sfMetaP) sfMetaP = fetch('data/safety/meta.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function (e) { sfMetaP = null; throw e; });
    return sfMetaP;
  }
  /* 그림 한 칸 → 경광등 목록. 네 변에 여유(pad)가 있어 경계의 아이콘도 온전함 → 칸 안에 가운데가 있는 것만 씀 */
  function sfCell(m, v, i, j) {
    var k = v.dir + '/' + i + '_' + j;
    if (!sfCells[k]) sfCells[k] = new Promise(function (ok, no) {
      var img = new Image(), S = m.px + 2 * m.pad;
      img.onload = function () {
        try {
          ok(sfScan(img, S, S).filter(function (q) { return q.x >= m.pad && q.x < m.pad + m.px && q.y >= m.pad && q.y < m.pad + m.px; }).map(function (q) {
            var x = i * v.res * m.px + (q.x - m.pad) * v.res, y = (j + 1) * v.res * m.px - (q.y - m.pad) * v.res, ll = unmerc(x, y);
            return { x: x, y: y, lng: ll[0], lat: ll[1], g: q.g };
          }));
        } catch (e) { no(e); }
      };
      img.onerror = no;
      img.src = 'data/safety/' + k + '.png?b=' + m.built;
    }).catch(function (e) { delete sfCells[k]; throw e; });
    return sfCells[k];
  }
  /* 경광등 누르면: 등급 설명 + 가까운 경찰관서(카카오) + 범죄 통계·위치정보 */
  function sfShow(p) {
    var map = app().map, A = app();
    if (sfPopup) sfPopup.remove();
    var wrap = document.createElement('div'); wrap.className = 'pub-pop';
    wrap.innerHTML = '<div class="pub-tag">공공데이터 · 치안사고통계(전체)</div>' +
      '<b style="display:block;margin:2px 0">🚨 치안사고 <span style="color:' + SF_CSS[p.g - 1] + '">' + p.g + '등급</span> <small class="muted">(1 낮음 ~ 5 높음)</small></b>' +
      '<div class="sf-off muted">가까운 경찰관서 찾는 중…</div>' +
      '<p class="crime-note" style="margin:4px 0 6px">최근 3년 9대 범죄 발생을 경찰서·지구대·파출소 관할별로 나눈 등급입니다. 표시 위치는 경찰관서이며, 지금의 위험도가 아닙니다.</p>' +
      '<div class="row" style="margin:0"><button class="btn sm" data-c>📊 범죄 통계</button><button class="btn sm" data-i>ⓘ 위치정보</button></div>' +
      /* v6.7 성범죄자 거주지: 법(청소년성보호법 제55조)상 공개 정보를 옮겨 실을 수 없어 공식 사이트로만 연결 (본인인증 필요) */
      '<a class="btn sm" style="display:inline-block;margin-top:6px;text-decoration:none" href="https://www.sexoffender.go.kr/" target="_blank" rel="noopener">👁 성범죄자 알림e에서 이 주변 확인 ↗</a>' +
      '<div class="muted" style="font-size:11.5px;margin-top:3px">여성가족부 공식 사이트 · 본인인증 뒤 주소로 검색 · 법에 따라 어디고 지도에는 표시하지 않습니다</div>' +
      '<div class="src" style="margin-top:6px">생활안전지도(행정안전부)·경찰청 · 경찰관서 이름: 카카오</div>';
    wrap.querySelector('[data-c]').addEventListener('click', function () { crimeSheet(p.lat, p.lng, '이 경찰관서 주변', ''); });
    wrap.querySelector('[data-i]').addEventListener('click', function () { if (window.OdigoPlaceInfo) OdigoPlaceInfo.open({ name: wrap.getAttribute('data-name') || '', lat: p.lat, lng: p.lng }); });
    sfPopup = new maplibregl.Popup({ offset: 18, maxWidth: '290px', closeOnClick: true }).setLngLat([p.lng, p.lat]).setDOMContent(wrap).addTo(map);
    var off = wrap.querySelector('.sf-off');
    (A.ensureKakao ? A.ensureKakao() : Promise.resolve(false)).then(function (ok) {
      if (!ok) { off.textContent = '경찰관서 이름은 카카오 연결 뒤 보입니다.'; return; }
      var P = new kakao.maps.services.Places(), all = [];
      return Promise.all(['파출소', '지구대', '경찰서', '치안센터'].map(function (q) {
        return new Promise(function (res) { P.keywordSearch(q, function (r, st) { if (st === kakao.maps.services.Status.OK) all = all.concat(r); res(); }, { location: new kakao.maps.LatLng(p.lat, p.lng), radius: 600, sort: kakao.maps.services.SortBy.DISTANCE }); });
      })).then(function () {
        var hit = all.filter(function (x) { return /(경찰서|지구대|파출소|치안센터)$/.test(String(x.place_name || '').trim()); }).sort(function (a, b) { return a.distance - b.distance; })[0];
        if (!hit) { off.textContent = '600m 안에서 경찰관서 이름을 찾지 못했습니다.'; return; }
        wrap.setAttribute('data-name', hit.place_name);
        off.className = 'sf-off';
        off.innerHTML = '<b>' + esc(hit.place_name) + '</b> <small class="muted">' + fmtDist(+hit.distance) + '</small>' + (hit.phone ? ' · <a href="tel:' + esc(hit.phone.replace(/[^\d+]/g, '')) + '">📞 ' + esc(hit.phone) + '</a>' : '');
      });
    }).catch(function () { off.textContent = '경찰관서 이름을 찾지 못했습니다.'; });
  }
  function setSafety(on, quiet) {
    state.safety = on; want.safety = on; saveState();
    var map = app().map;
    if (map.getLayer('nb-safety')) map.setLayoutProperty('nb-safety', 'visibility', 'none');   /* 예전 그림 레이어는 쓰지 않음 */
    if (!on) { clearTimeout(sfTimer); sfSeq++; sfClear(); return Promise.resolve(); }
    if (!sfHooked) { sfHooked = true; map.on('moveend', function () { if (state.safety) { clearTimeout(sfTimer); sfTimer = setTimeout(refreshSafety, 700); } }); }
    return styleReady().then(function () {
      refreshSafety();
      if (!quiet && map.getZoom() < SAFETY_MIN_ZOOM) app().toast('지도를 더 확대하면 치안정보가 보입니다');
    });
  }
  function setSafetyOpacity(v) {
    safetyOpacity = v;
    Object.keys(sfMarks).forEach(function (k) { sfMarks[k].setOpacity(String(v), String(v)); });
  }

  /* ═════════════ 치안·안전정보 — 경찰청 범죄 발생 지역별 통계 (v1.9) ═════════════
     · data/crime/crime.json (도구/build_crime.py) — 시군구별 연간 발생 건수, 키 불필요
     · 지도에 색칠·순위·자체 위험지표를 만들지 않고, 장소가 속한 시군구의 표만 보여 준다. */
  var crimeP = null;
  function loadCrime() {
    if (!crimeP) crimeP = fetch('data/crime/crime.json').then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .catch(function () { crimeP = null; throw new Error('crime'); });
    return crimeP;
  }
  /* 행정구역 1단계 이름(정식·약칭·개편 전후) → 통계의 시도 표기 */
  var SIDO = {
    '서울': '서울', '서울특별시': '서울', '부산': '부산', '부산광역시': '부산', '대구': '대구', '대구광역시': '대구',
    '인천': '인천', '인천광역시': '인천', '광주': '광주', '광주광역시': '광주', '대전': '대전', '대전광역시': '대전',
    '울산': '울산', '울산광역시': '울산', '세종': '세종', '세종특별자치시': '세종',
    '경기': '경기도', '경기도': '경기도', '강원': '강원도', '강원도': '강원도', '강원특별자치도': '강원도',
    '충북': '충북', '충청북도': '충북', '충남': '충남', '충청남도': '충남',
    '전북': '전북', '전라북도': '전북', '전북특별자치도': '전북', '전남': '전남', '전라남도': '전남',
    '경북': '경북', '경상북도': '경북', '경남': '경남', '경상남도': '경남', '제주': '제주', '제주특별자치도': '제주'
  };
  var GWANGJU_GU = { '동구': 1, '서구': 1, '남구': 1, '북구': 1, '광산구': 1 };
  function crimeKey(data, r1, r2) {
    r1 = (r1 || '').trim(); r2 = (r2 || '').trim().split(/\s+/)[0] || '';   /* '수원시 장안구' → '수원시' */
    var sido = SIDO[r1];
    if (!sido && /광주/.test(r1) && /전남|전라남/.test(r1)) sido = GWANGJU_GU[r2] ? '광주' : '전남';   /* 통합 시도명 대비 */
    if (sido === '세종') return data.regions['세종시'] ? '세종시' : null;
    if (sido && data.regions[sido + ' ' + r2]) return sido + ' ' + r2;
    if (!r2) return null;
    var hit = Object.keys(data.regions).filter(function (k) { return k.split(' ')[1] === r2; });   /* 시도 표기가 달라도 시군구가 하나뿐이면 사용 */
    return hit.length === 1 ? hit[0] : null;
  }
  /* 주소 문자열에서 1·2단계 추출 (카카오 연결 실패 시 대비) */
  function regionFromAddr(addr) {
    var t = String(addr || '').trim().split(/\s+/);
    return t.length >= 2 ? { r1: t[0], r2: t[1] } : null;
  }

  function crimeSheet(lat, lng, label, addr) {
    var A = app();
    var body = A.openSheet('🛡 치안·안전정보', '<p class="muted">지역을 확인하는 중…</p>');
    var regionP = (A.regionOf ? A.regionOf(lat, lng) : Promise.resolve(null)).then(function (r) { return r || regionFromAddr(addr); });
    Promise.all([loadCrime(), regionP]).then(function (res) {
      var data = res[0], rg = res[1];
      var key = rg ? crimeKey(data, rg.r1, rg.r2) : null;
      var m = data.meta;
      var foot = '<p class="muted" style="margin-top:10px">' + esc(m.source) + ' · ' + m.year + '년 · ' + esc(m.scope) +
        ' · 공공데이터포털 등록 ' + esc(m.updated) + ' · <a href="' + esc(m.url) + '" target="_blank" rel="noopener">원자료</a></p>';
      if (!key) {
        body.innerHTML = '<div class="nb-intro">' + esc(label || '선택한 위치') + '</div>' +
          '<p class="muted">' + (rg ? esc(rg.r1 + ' ' + rg.r2) + ' 지역의 통계를 찾지 못했습니다.' : '이 위치의 시·군·구를 확인하지 못했습니다. 인터넷 연결을 확인해 주세요.') + '</p>' + foot;
        return;
      }
      var v = data.regions[key], groups = [], gi = {}, total = 0;
      data.types.forEach(function (t, i) {
        if (gi[t[0]] == null) { gi[t[0]] = groups.length; groups.push({ name: t[0], sum: 0, items: [] }); }
        var g = groups[gi[t[0]]]; g.sum += v[i]; g.items.push([t[1], v[i]]); total += v[i];
      });
      var html = '<div class="nb-intro">📍 ' + esc(label || '선택한 위치') + '<br><b>' + esc(key) + '</b> · ' + m.year + '년 범죄 발생 건수 합계 <b>' + total.toLocaleString() + '건</b></div>' +
        '<p class="crime-note">인구·면적을 반영하지 않은 <b>시·군·구 전체</b>의 연간 발생 건수입니다. 개별 사건의 발생 장소나 이 장소의 위험도를 뜻하지 않습니다.</p>';
      groups.forEach(function (g) {
        var single = g.items.length === 1 && g.items[0][0] === g.name;
        if (single) {
          html += '<div class="crime-row"><span>' + esc(g.name) + '</span><b>' + g.sum.toLocaleString() + '</b></div>';
        } else {
          html += '<details class="crime-grp"><summary class="crime-row"><span>' + esc(g.name) + ' <small>▾</small></span><b>' + g.sum.toLocaleString() + '</b></summary>' +
            g.items.map(function (it) { return '<div class="crime-row sub"><span>' + esc(it[0]) + '</span><b>' + it[1].toLocaleString() + '</b></div>'; }).join('') + '</details>';
        }
      });
      body.innerHTML = html + foot;
    }).catch(function () {
      body.innerHTML = '<p class="muted">범죄 통계를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요. 장소 저장·방문 기록은 그대로 사용할 수 있습니다.</p>';
    });
  }
  function crimeAtCenter() {
    var c = app().map.getCenter();
    crimeSheet(c.lat, c.lng, '지도 가운데 위치', '');
  }

  /* ═════════════ 돌발상황·주의운전구간 — 국가교통정보센터 ITS (v6.6) ═════════════
     · eventInfo(공사·사고·기상·재난…) + posIncidentInfo(고속도로 주의운전구간: 졸음쉼터·갓길차로·터널 역광 등)
     · 교통상황과 같은 절약 규칙: 받아 둔 범위 안 + 10분 안이면 다시 부르지 않음, 최소 2분 간격
     · 길 안내(nav.js)도 OdigoITS.incidents(경로 범위)로 같은 캐시를 씀 */
  var INC_MIN_ZOOM = 9, INC_TTL = 600000, INC_MIN_GAP = 120000;
  var inc = { box: null, at: 0, tryAt: 0, list: [], p: null }, incMk = [], incPopup = null, incTimer = null, incTick = null, incHint = false, incMoveBound = false;
  var EV_ICO = { '공사': '🚧', '교통사고': '💥', '사고': '💥', '기상': '🌧️', '재난': '⛔', '기타돌발': '⚠️', '기타': '⚠️' };
  function incIco(x) { return x.k === 'ct' ? '⚠️' : EV_ICO[x.et] || (/공사/.test(x.et) ? '🚧' : /사고/.test(x.et) ? '💥' : /기상|강설|결빙|안개/.test(x.et + x.dt) ? '🌧️' : /재난|통제/.test(x.et + x.dt) ? '⛔' : '⚠️'); }
  function itsItems(j) {
    var b = j.body || (j.response && (j.response.body || j.response)) || {};
    var it = b.items || b.data || j.items || j.data || [];
    if (it && !Array.isArray(it) && it.item) it = it.item;
    return Array.isArray(it) ? it : it ? [it] : [];
  }
  function ymdText(s) { s = String(s || ''); return s.length >= 12 ? (+s.slice(4, 6)) + '/' + (+s.slice(6, 8)) + ' ' + s.slice(8, 10) + ':' + s.slice(10, 12) : ''; }
  function inBox(o, b) { return o.w >= b.w && o.e <= b.e && o.s >= b.s && o.n <= b.n; }
  /* box 범위의 돌발·주의구간 목록. 받아 둔 범위 안이고 10분 안이면 캐시, 2분 안 재시도는 캐시(없으면 빈 목록) */
  function itsIncidents(box, force) {   /* force = 길 안내 시작·재탐색(드묾) → 최소 간격 무시, 30초 간격만 */
    var now = Date.now();
    if (inc.box && inBox(box, inc.box) && now - inc.at < INC_TTL) return Promise.resolve(inc.list);
    if (inc.p) return inc.p;
    if (now - inc.tryAt < (force ? 30000 : INC_MIN_GAP)) return Promise.resolve(inc.list);
    inc.tryAt = now;
    var q = itsBoxQ(box), qe = itsBoxQ(box); qe.type = 'all'; qe.eventType = 'all';
    function bad(e) { if (e && e.quota) itsQuotaToast(); return null; }
    var ev = fetch(itsUrl('eventInfo', qe)).then(itsJson).then(function (j) {
      return itsItems(j).map(function (x) { return { k: 'ev', lat: +x.coordY, lng: +x.coordX, et: String(x.eventType || ''), dt: String(x.eventDetailType || ''), msg: String(x.message || ''), road: String(x.roadName || ''), no: String(x.roadNo || ''), blk: String(x.lanesBlocked || ''), bt: String(x.lanesBlockType || ''), st: x.startDate, en: x.endDate }; });
    }).catch(bad);
    var ct = fetch(itsUrl('posIncidentInfo', q)).then(itsJson).then(function (j) {
      return itsItems(j).map(function (x) { return { k: 'ct', lat: +x.startY, lng: +x.startX, et: '주의운전구간', dt: String(x.outbrkType || ''), msg: String(x.message || ''), road: String(x.routeName || ''), id: String(x.occrrncId || '') }; });
    }).catch(bad);
    inc.p = Promise.all([ev, ct]).then(function (r) {
      inc.p = null;
      if (r[0] === null && r[1] === null) return inc.list;
      var seen = {}, out = [];
      [].concat(r[0] || [], r[1] || []).forEach(function (x) {
        if (!isFinite(x.lat) || !isFinite(x.lng) || !x.lat || !x.lng) return;
        var k = x.k + (x.id || x.et + x.msg) + x.lat.toFixed(4) + x.lng.toFixed(4); if (seen[k]) return;
        seen[k] = 1; out.push(x);
      });
      if (r[0] !== null && r[1] !== null) { inc.box = box; inc.at = Date.now(); }
      inc.list = out; return out;
    });
    return inc.p;
  }
  function incClear() { incMk.forEach(function (m) { m.remove(); }); incMk = []; }
  function incPaint() {
    incClear();
    if (!state.incident) return;
    var map = app().map, b = map.getBounds();
    inc.list.filter(function (x) { return x.lng >= b.getWest() && x.lng <= b.getEast() && x.lat >= b.getSouth() && x.lat <= b.getNorth(); }).slice(0, 300).forEach(function (x) {
      var el = document.createElement('div'); el.className = 'inc-mk' + (x.k === 'ct' ? ' ct' : ''); el.textContent = incIco(x);
      el.title = (x.k === 'ct' ? '주의운전구간' : x.et) + (x.msg ? ' · ' + x.msg : '');
      el.addEventListener('click', function (e) { e.stopPropagation(); showIncPopup(x); });
      incMk.push(new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([x.lng, x.lat]).addTo(map));
    });
  }
  function showIncPopup(x) {
    var map = app().map; if (incPopup) incPopup.remove();
    var rows = [['도로', (x.road || '') + (x.no && x.road.indexOf(x.no) < 0 ? ' (' + x.no + ')' : '')], ['내용', x.msg], ['구분', x.dt && x.dt !== x.et ? x.dt : ''],
      ['통제', x.blk ? x.blk + (x.bt ? ' · ' + x.bt : '') : x.bt], ['발생', ymdText(x.st)], ['종료 예정', ymdText(x.en)]].filter(function (r) { return r[1]; });
    var wrap = document.createElement('div'); wrap.className = 'pub-pop';
    wrap.innerHTML = '<div class="pub-tag">공공데이터 · ' + (x.k === 'ct' ? '주의운전구간' : '돌발상황') + '</div><b style="display:block">' + incIco(x) + ' ' + esc(x.k === 'ct' ? '주의운전구간' : x.et || '돌발상황') + '</b>' +
      '<table class="kv">' + rows.map(function (r) { return '<tr><th>' + r[0] + '</th><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</table>' +
      '<div class="src" style="margin-top:6px">국가교통정보센터(ITS) · 실제 현장과 다를 수 있습니다</div>';
    incPopup = new maplibregl.Popup({ closeButton: true, maxWidth: '300px', offset: 14 }).setLngLat([x.lng, x.lat]).setDOMContent(wrap).addTo(map);
  }
  function refreshIncident() {
    if (!state.incident) return;
    var map = app().map;
    if (map.getZoom() < INC_MIN_ZOOM) { incClear(); if (!incHint) { incHint = true; app().toast('지도를 더 확대하면 돌발상황이 보입니다'); } return; }
    var b = map.getBounds(), pw = Math.min(0.5, (b.getEast() - b.getWest()) * 0.5), ph = Math.min(0.5, (b.getNorth() - b.getSouth()) * 0.5);
    var box = { w: b.getWest() - pw, e: b.getEast() + pw, s: b.getSouth() - ph, n: b.getNorth() + ph };
    var rb = window.OdigoNav && OdigoNav.routeBox && OdigoNav.routeBox();
    if (rb && rb.e - rb.w <= 1.5 && rb.n - rb.s <= 1.5) box = { w: Math.min(rb.w, box.w) - 0.01, e: Math.max(rb.e, box.e) + 0.01, s: Math.min(rb.s, box.s) - 0.01, n: Math.max(rb.n, box.n) + 0.01 };
    incPaint();
    itsIncidents(box).then(incPaint);
  }
  function setIncident(on, quiet) {
    state.incident = on; want.incident = on; saveState();
    clearInterval(incTick);
    if (!on) { incClear(); if (incPopup) incPopup.remove(); return Promise.resolve(); }
    var map = app().map;
    if (!incMoveBound) { incMoveBound = true; map.on('moveend', function () { if (state.incident) { clearTimeout(incTimer); incTimer = setTimeout(refreshIncident, 700); } }); }
    incHint = !!quiet;
    incTick = setInterval(refreshIncident, INC_TTL + 2000);
    refreshIncident();
    return Promise.resolve();
  }
  window.OdigoIconBase = firstIconLayer;   /* 길찾기 선을 넣을 자리 */
  window.OdigoITS = { incidents: itsIncidents, ico: incIco };

  /* ═════════════ 패널 ═════════════ */
  function render(body) {
    /* v4.0: 맨 위 작은 버튼 — 기본값(주차장·치안·교통 CCTV) · 전체 켜기 · 전체 끄기 */
    var html = '<div class="nb-quick"><button type="button" class="nbq" data-nbq="def">기본값</button><button type="button" class="nbq" data-nbq="all">전체 켜기</button><button type="button" class="nbq off" data-nbq="off">전체 끄기</button></div>' +
      '<div class="nb-intro">필요한 정보만 켜서 겹쳐 봅니다. 기본값 = 주차장·치안 안전정보·교통 CCTV 영상.</div>';
    LAYERS.forEach(function (L) {
      var wait = L.status !== 'live';
      html += '<div class="nb-item">' +
        '<div class="nb-ico" style="background:' + L.color + '">' + esc(L.ico) + '</div>' +
        '<div class="nb-main"><b>' + esc(L.name) + '</b>' + (wait ? '<span class="badge-wait">준비 중 · ' + esc(L.stage) + '</span>' : '') +
        '<div class="nb-meta" data-basis="' + L.id + '">' + esc(L.provider) + '<br>' + esc(L.basis) + (L.note ? '<br>' + esc(L.note) : '') + '</div>' +
        (L.id === 'parking' ? '<div class="nb-legend"><span class="lg" style="background:#1971c2">P</span>공영 <span class="lg" style="background:#868e96">P</span>민영 · 확대 ' + PARK_MIN_ZOOM + ' 이상에서 표시</div>' +
          '<div class="row" style="margin:8px 0 0"><button class="btn" id="nbParkMe">🧭 내 주변 주차장</button></div>' : '') +
        (L.id === 'cctvLoc' ? '<div class="nb-legend"><span class="lg" style="background:#495057">◉</span>설치 위치 · 확대 ' + CCTV_MIN_ZOOM + ' 이상에서 표시 · 영상 없음</div>' : '') +
        (L.id === 'traffic' ? '<div class="nb-legend"><span class="tr-bar" style="background:' + TRAFFIC_COLORS[1] + '"></span>원활 <span class="tr-bar" style="background:' + TRAFFIC_COLORS[2] + '"></span>서행 <span class="tr-bar" style="background:' + TRAFFIC_COLORS[3] + '"></span>정체 <span class="tr-bar" style="background:' + TRAFFIC_COLORS[0] + '"></span>정보 없음 · 흐린 색 = 15~60분 전 관측 · 길 한쪽 = 한 방향(오른쪽 통행) · 확대 ' + TRAFFIC_MIN_ZOOM + ' 이상 (시군도 ' + MINOR_MIN_ZOOM + ' 이상)</div>' : '') +
        (L.id === 'incident' ? '<div class="nb-legend">🚧 공사 · 💥 사고 · 🌧️ 기상 · ⛔ 재난·통제 · ⚠️ 기타·주의운전구간 · 확대 ' + INC_MIN_ZOOM + ' 이상에서 표시</div>' : '') +
        (L.id === 'cctvVideo' ?'<div class="nb-legend"><span class="lg" style="background:#1c7ed6">▶</span>고속도로·국도 · 확대 ' + VCAM_MIN_ZOOM + ' 이상에서 표시</div>' : '') +
        (L.id === 'safety' ? '<div class="nb-legend sf-legend">' + [1, 2, 3, 4, 5].map(function (g) {
            return '<span><i class="sf-dot" style="background:' + SF_CSS[g - 1] + '">🚨</i>' + g + '등급</span>'; }).join('') +
            '<br>경찰청 요청으로 건수 대신 등급(Jenks 자연 분류)으로 제공 · 확대 ' + SAFETY_MIN_ZOOM + ' 이상 · 🚨를 누르면 등급과 가까운 경찰관서</div>' +
          '<label class="sf-op">투명도 <input type="range" id="nbSafetyOp" min="0" max="80" step="10" value="' + Math.round((1 - safetyOpacity) * 100) + '"> <span id="nbSafetyOpV">' + Math.round((1 - safetyOpacity) * 100) + '%</span></label>' +
          '<div class="row" style="margin:8px 0 0"><button class="btn" id="nbCrimeCenter">📊 지도 가운데 지역 범죄 통계 (시·군·구)</button></div>' : '') +
        '</div>' +
        '<label class="switch" title="' + (wait ? '아직 연결되지 않았습니다' : '켜기/끄기') + '">' +
        '<input type="checkbox" data-nb="' + L.id + '"' + (state[L.id] ? ' checked' : '') + (wait ? ' disabled' : '') + '><span></span></label>' +
        '</div>';
    });
    html += '<p class="muted">※ 실제 자료가 연결되지 않은 항목은 예시 위치·영상·교통 상태를 보여 주지 않습니다.</p>';
    body.innerHTML = html;

    /* 기준일은 meta를 받은 뒤 채움 */
    loadMeta().then(function () {
      var el = body.querySelector('[data-basis="parking"]');
      if (el) el.innerHTML = esc(LAYERS[0].provider) + '<br>' + esc(LAYERS[0].basis) + '<br>' + esc(LAYERS[0].note);
    }).catch(function () {});
    loadCctvMeta().then(function () {
      var el = body.querySelector('[data-basis="cctvLoc"]');
      if (el) el.innerHTML = esc(LAYERS[1].provider) + '<br>' + esc(LAYERS[1].basis) + '<br>' + esc(LAYERS[1].note);
    }).catch(function () {});

    body.querySelectorAll('input[data-nb]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        var id = inp.getAttribute('data-nb');
        if (id === 'parking') {
          setParking(inp.checked).then(function () {
            if (inp.checked) app().toast(app().map.getZoom() < PARK_MIN_ZOOM ? '주차장을 켰습니다 · 지도를 확대하면 보입니다' : '주차장을 켰습니다');
          }).catch(function () { inp.checked = false; });
        } else if (id === 'safety') {
          setSafety(inp.checked).then(function () { if (inp.checked && app().map.getZoom() >= SAFETY_MIN_ZOOM) app().toast('치안정보를 켰습니다'); });
        } else if (id === 'traffic') {
          setTraffic(inp.checked).then(function () {
            if (inp.checked) app().toast(app().map.getZoom() < TRAFFIC_MIN_ZOOM ? '교통상황을 켰습니다 · 지도를 확대하면 보입니다' : '교통상황을 켰습니다');
          }).catch(function () { inp.checked = false; });
        } else if (id === 'cctvVideo') {
          setVcam(inp.checked).then(function () {
            if (inp.checked) app().toast(app().map.getZoom() < VCAM_MIN_ZOOM ? '교통 CCTV를 켰습니다 · 지도를 확대하면 보입니다' : '교통 CCTV를 켰습니다');
          }).catch(function () { inp.checked = false; });
        } else if (id === 'incident') {
          setIncident(inp.checked).then(function () {
            if (inp.checked) app().toast(app().map.getZoom() < INC_MIN_ZOOM ? '돌발상황을 켰습니다 · 지도를 확대하면 보입니다' : '돌발상황을 켰습니다');
          }).catch(function () { inp.checked = false; });
        } else if (id === 'cctvLoc') {
          setCctv(inp.checked).then(function () {
            if (inp.checked) app().toast(app().map.getZoom() < CCTV_MIN_ZOOM ? 'CCTV 위치를 켰습니다 · 지도를 더 확대하면 보입니다' : 'CCTV 위치를 켰습니다');
          }).catch(function () { inp.checked = false; });
        } else state[id] = inp.checked;
      });
    });
    var me = body.querySelector('#nbParkMe');
    if (me) me.addEventListener('click', parkingNearMe);
    var op = body.querySelector('#nbSafetyOp');
    if (op) op.addEventListener('input', function () { body.querySelector('#nbSafetyOpV').textContent = op.value + '%'; setSafetyOpacity(1 - op.value / 100); });
    var cc = body.querySelector('#nbCrimeCenter');
    if (cc) cc.addEventListener('click', crimeAtCenter);
    var DEF = ['parking', 'safety', 'cctvVideo'];
    body.querySelectorAll('[data-nbq]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-nbq');
        body.querySelectorAll('input[data-nb]').forEach(function (inp) {
          if (inp.disabled) return;
          var want = k === 'all' ? true : k === 'off' ? false : DEF.indexOf(inp.getAttribute('data-nb')) >= 0;
          if (inp.checked !== want) { inp.checked = want; inp.dispatchEvent(new Event('change')); }
        });
        if (k === 'off') { allOff(); app().toast('주변정보를 모두 껐습니다'); }
        else app().toast(k === 'all' ? '주변정보를 모두 켰습니다' : '기본값(주차장·치안·교통 CCTV)으로 켰습니다');
      });
    });
  }

  function allOff() {
    if (state.parking) { setParking(false); if (parkPopup) parkPopup.remove(); }
    if (state.cctvLoc) setCctv(false);
    if (state.cctvVideo) setVcam(false);
    if (state.traffic) setTraffic(false);
    if (state.incident) setIncident(false);
    if (state.safety) setSafety(false);
    Object.keys(state).forEach(function (k) { state[k] = false; });
    Object.keys(want).forEach(function (k) { want[k] = false; });
    saveState();
  }
  /* v6.4 앱을 열면 기억한 상태(없으면 기본값)로 켬 · 실패해도 저장값은 그대로(다음에 다시 시도) */
  function restore() {
    var A = app(); if (!A || !A.map) { setTimeout(restore, 400); return; }
    var on = savedState() || NB_DEF, fns = { parking: setParking, cctvLoc: setCctv, traffic: setTraffic, cctvVideo: setVcam, safety: setSafety, incident: setIncident };
    on.forEach(function (k) { want[k] = true; });
    restoring = true;
    var ps = on.filter(function (k) { return fns[k]; }).map(function (k) { return fns[k](true, true).catch(function () {}); });
    Promise.all(ps).then(function () { restoring = false; }, function () { restoring = false; });
    if (!savedState()) { restoring = false; saveState(); restoring = true; }
  }
  setTimeout(restore, 800);
  function anyOn() { return Object.keys(state).some(function (k) { return state[k]; }); }

  window.OdigoNearby = { render: render, allOff: allOff, anyOn: anyOn, layers: LAYERS, parkingNear: parkingNear, parkingNearMe: parkingNearMe, crimeSheet: crimeSheet,
    /* v2.6: 레이어 패널(layers.js)의 「교통상황(ITS)」 버튼이 같은 상태를 씀 */
    setTraffic: function (on) {
      return setTraffic(on).then(function () {
        if (on) app().toast(app().map.getZoom() < TRAFFIC_MIN_ZOOM ? '교통상황을 켰습니다 · 지도를 확대하면 보입니다' : '교통상황을 켰습니다');
      });
    },
    isOn: function (id) { return !!state[id]; } };
})();
