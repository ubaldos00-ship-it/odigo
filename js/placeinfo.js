/* 어디고 v6.4 (2026-12-20) 행정구역에 시도·시군구 줄, 공공기관에 시군구 농업기술센터(관할 먼저) 추가
   어디고 v5.7 위치정보 창 (2026-12-19) · v5.8 행정복지센터를 행정동 이름으로 먼저 찾고(관할 표시) 무인민원발급창구 등은 뺌
   · 지도에서 고른 위치(롱프레스·검색 결과)의 「ⓘ 위치정보」 버튼 → 아래 시트
   · 주소: 도로명·건물명·지번·우편번호·좌표 (카카오 좌표→주소)
   · 행정구역: 행정동·법정동 (카카오 좌표→행정구역)
   · 토지: 지목·개별공시지가·용도지역·농업진흥 (브이월드 연속지적도·용도지역, layers.js landData 공용)
   · 해: 오늘 해 뜨는·지는 시각 (기기 안에서 계산, NOAA 식, 몇 분 오차)
   · 가까운 공공기관 전화: 경찰서·지구대/파출소·행정복지센터·119안전센터·보건소 (카카오 장소 검색, 반경 20km 거리순)
     ※ 가장 가까운 곳일 뿐 관할 기관과 다를 수 있음 — 화면에 알림
   · 범죄 통계·주변 주차장: 기존 nearby.js 창으로 연결
   보내는 것: 좌표와 고정 낱말(경찰서 등)만 카카오·브이월드로 보냄. 이름·연락처는 보내지 않음 */
(function () {
  'use strict';
  function A() { return window.OdigoApp; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  var OFFICES = [
    { ko: '경찰서', kw: ['경찰서'], ok: /경찰서$/, n: 1 },
    { ko: '지구대·파출소', kw: ['지구대', '파출소'], ok: /(지구대|파출소|치안센터)$/, n: 2 },
    { ko: '행정복지센터', kw: ['행정복지센터', '주민센터'], ok: /(행정복지센터|주민센터|읍사무소|면사무소|동사무소)$/, no: /무인|민원발급|발급기|별관|분소/, n: 1, byRegion: true },
    { ko: '119안전센터', kw: ['119안전센터', '소방서'], ok: /(119안전센터|119지역대|소방서)$/, n: 1 },
    { ko: '보건소', kw: ['보건소', '보건지소'], ok: /(보건소|보건지소|보건진료소)$/, n: 1 },
    { ko: '농업기술센터', kw: ['농업기술센터'], ok: /농업기술센터$/, no: /분소|상담소|분원/, n: 1, bySgg: true }   /* v6.4 시군구 이름으로 먼저 찾음(관할) */
  ];

  function kw(q, lat, lng, wide) {
    return new Promise(function (res) {
      try {
        /* wide: 반경 없이 전국에서 이름으로 찾되 거리는 계산(관할 기관이 20km보다 멀 수 있음) */
        var op = wide ? { location: new kakao.maps.LatLng(lat, lng), size: 15 } : { location: new kakao.maps.LatLng(lat, lng), radius: 20000, sort: kakao.maps.services.SortBy.DISTANCE, size: 15 };
        new kakao.maps.services.Places().keywordSearch(q, function (r, st) {
          res(st === kakao.maps.services.Status.OK ? r : []);
        }, op);
      } catch (e) { res([]); }
    });
  }
  /* v5.8 행정복지센터는 행정동 이름으로 먼저 찾음 (「동천동 행정복지센터」 = 관할) · 무인민원발급창구 등은 뺌 */
  function nearOffice(o, lat, lng, dong, sgg) {
    var kws = o.kw.slice(), own = '', wide = {};
    if (o.byRegion && dong) { own = dong.replace(/\s+/g, ''); kws.unshift(dong + ' 행정복지센터'); }
    /* v6.4 농업기술센터: 「성주군 농업기술센터」처럼 시군구 이름으로 먼저. 구가 있는 시(수원시 장안구)는 시 이름, 광역시의 구·군은 군이면 군, 구면 광역시 이름 */
    if (o.bySgg && sgg) { own = sgg.replace(/\s+/g, ''); kws.unshift(sgg + ' 농업기술센터'); wide[0] = 1; }
    return Promise.all(kws.map(function (k, i) { return kw(k, lat, lng, !!wide[i]); })).then(function (lists) {
      var seen = {}, all = [];
      lists.forEach(function (l) { l.forEach(function (x) {
        var nm = String(x.place_name || '').trim();
        if (seen[x.id] || !o.ok.test(nm) || (o.no && o.no.test(nm))) return;
        seen[x.id] = 1;
        all.push({ name: nm, tel: x.phone || '', d: +x.distance || 0, mine: !!own && nm.replace(/\s+/g, '').indexOf(own) === 0, lat: +x.y, lng: +x.x, addr: x.road_address_name || x.address_name || '' });
      }); });
      all.sort(function (a, b) { return (b.mine - a.mine) || a.d - b.d; });
      return all.slice(0, o.n);
    });
  }
  function regionAt(lat, lng) {
    return new Promise(function (res) {
      try {
        new kakao.maps.services.Geocoder().coord2RegionCode(lng, lat, function (r, st) {
          if (st !== kakao.maps.services.Status.OK) { res(null); return; }
          var h = r.filter(function (x) { return x.region_type === 'H'; })[0], b = r.filter(function (x) { return x.region_type === 'B'; })[0];
          res({ h: h, b: b });
        });
      } catch (e) { res(null); }
    });
  }

  /* v6.4 농업기술센터를 찾을 시군구 이름: 성주군 → 성주군, 수원시 장안구 → 수원시, 대구 달성군 → 달성군, 대구 북구 → 대구광역시 */
  function agriSgg(h) {
    if (!h) return '';
    var s1 = h.region_1depth_name || '', s2 = (h.region_2depth_name || '').split(' ')[0];
    if (/구$/.test(s2) && /(특별시|광역시)$/.test(s1)) return s1;
    return s2 || s1;
  }

  /* 해 뜨는·지는 시각 (NOAA 간이식). 반환: Date 두 개 또는 null(백야·극야) */
  function sunTimes(lat, lng, day) {
    var rad = Math.PI / 180, d = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12);
    var n = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2000, 0, 1, 12)) / 864e5) + 1;
    var Js = n - lng / 360, M = (357.5291 + 0.98560028 * Js) % 360;
    var C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
    var L = (M + C + 180 + 102.9372) % 360;
    var Jt = 2451545 + Js + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad);
    var dec = Math.asin(Math.sin(L * rad) * Math.sin(23.4397 * rad));
    var cw = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec));
    if (cw < -1 || cw > 1) return null;
    var w = Math.acos(cw) / rad / 360;
    function toDate(j) { return new Date((j - 2440587.5) * 864e5); }
    return { rise: toDate(Jt - w), set: toDate(Jt + w) };
  }
  function hm(t) { return pad2(t.getHours()) + ':' + pad2(t.getMinutes()); }
  function dist(m) { return m >= 1000 ? (m / 1000).toFixed(1) + 'km' : Math.round(m) + 'm'; }

  function open(o) {
    var lat = +o.lat, lng = +o.lng, app = A();
    var ll = lat.toFixed(6) + ', ' + lng.toFixed(6);
    var sun = sunTimes(lat, lng, new Date());
    var body = app.openSheet('ⓘ 위치정보',
      (o.name ? '<p class="pi-name">' + esc(o.name) + '</p>' : '') +
      '<h4 class="pi-h">주소</h4><div id="piAddr"><p class="muted">주소 확인 중…</p></div>' +
      '<h4 class="pi-h">행정구역</h4><div id="piReg"><p class="muted">확인 중…</p></div>' +
      '<h4 class="pi-h">토지</h4><div id="piLand"><p class="muted">브이월드에서 조회 중…</p></div>' +
      '<h4 class="pi-h">오늘 해</h4><table class="kv"><tr><th>해 뜸</th><td>' + (sun ? hm(sun.rise) : '—') + '</td></tr><tr><th>해 짐</th><td>' + (sun ? hm(sun.set) : '—') + ' <small class="muted">(계산값, 몇 분 차이 날 수 있음)</small></td></tr></table>' +
      '<h4 class="pi-h">가까운 공공기관</h4><div id="piOff"><p class="muted">카카오에서 찾는 중…</p></div>' +
      '<p class="pi-note">가장 가까운 곳입니다. 관할 기관과 다를 수 있습니다. 긴급 신고는 112·119.</p>' +
      '<div class="row"><button class="btn" style="flex:1" id="piCrime">🛡 이 지역 범죄 통계</button><button class="btn" style="flex:1" id="piPark">🅿 주변 주차장</button></div>' +
      '<div class="src">출처 카카오(주소·행정구역·공공기관), 브이월드·국토교통부(토지)</div>');
    function $(id) { return body.querySelector('#' + id); }
    function alive() { return body.isConnected; }

    $('piCrime').addEventListener('click', function () { try { window.OdigoNearby.crimeSheet(lat, lng, o.name || '이 위치', addrForCrime); } catch (e) { app.toast('범죄 통계를 불러오지 못했습니다'); } });
    $('piPark').addEventListener('click', function () { try { window.OdigoNearby.parkingNear(lat, lng, o.name || '이 위치', 'place'); } catch (e) { app.toast('주차장 정보를 불러오지 못했습니다'); } });

    var addrForCrime = '';
    var kakaoOk = app.ensureKakao ? app.ensureKakao() : Promise.resolve(false);

    (app.addrDetail ? app.addrDetail(lat, lng) : Promise.resolve(null)).then(function (d) {
      if (!alive()) return;
      d = d || {};
      addrForCrime = d.road || d.jibun || '';
      $('piAddr').innerHTML = '<table class="kv">' +
        '<tr><th>도로명</th><td>' + (d.road ? esc(d.road) + (d.bldg ? ' <small class="muted">(' + esc(d.bldg) + ')</small>' : '') + ' ' + app.copyBtn(d.road) : '<span class="muted">없음</span>') + '</td></tr>' +
        '<tr><th>지번</th><td>' + (d.jibun ? esc(d.jibun) + ' ' + app.copyBtn(d.jibun) : '<span class="muted">없음</span>') + '</td></tr>' +
        '<tr><th>우편번호</th><td>' + (d.zip ? esc(d.zip) + ' ' + app.copyBtn(d.zip) : '<span class="muted">없음 (도로명주소가 없는 곳)</span>') + '</td></tr>' +
        '<tr><th>좌표</th><td>' + ll + ' ' + app.copyBtn(ll) + '</td></tr></table>';
    });

    var regP = kakaoOk.then(function (ok) { return ok ? regionAt(lat, lng) : null; });
    regP.then(function (r) {
      if (!alive()) return;
      if (!r) { $('piReg').innerHTML = '<p class="muted">확인하지 못했습니다.</p>'; return; }
      var h = r.h, b = r.b;
      $('piReg').innerHTML = '<table class="kv">' +
        (h ? '<tr><th>시도</th><td>' + esc(h.region_1depth_name) + '</td></tr><tr><th>시군구</th><td>' + esc(h.region_2depth_name || '—') + '</td></tr>' : '') +
        (h ? '<tr><th>행정동</th><td>' + esc([h.region_1depth_name, h.region_2depth_name, h.region_3depth_name].filter(Boolean).join(' ')) + '</td></tr>' : '') +
        (b ? '<tr><th>법정동</th><td>' + esc([b.region_3depth_name, b.region_4depth_name].filter(Boolean).join(' ')) + ' <small class="muted">' + esc(b.code) + '</small></td></tr>' : '') +
        '</table>';
    });

    var L = window.OdigoLayers;
    (L && L.landData ? L.landData(lat, lng) : Promise.resolve({ f: null })).then(function (x) {
      if (!alive()) return;
      if (!x || !x.f) { $('piLand').innerHTML = '<p class="muted">필지 정보를 찾지 못했습니다. 브이월드가 점검 중이면 나중에 다시 보세요.</p>'; return; }
      $('piLand').innerHTML = '<table class="kv">' +
        '<tr><th>지목</th><td>' + esc(x.jimok) + '</td></tr>' +
        '<tr><th>공시지가</th><td>' + L.jigaHtml(x) + '</td></tr>' +
        '<tr><th>용도지역</th><td>' + (x.uses.length ? esc(x.uses.join(', ')) : '정보 없음') + '</td></tr>' +
        '<tr><th>농업진흥</th><td>' + (x.agri.length ? esc(x.agri.join(', ')) : '해당 없음') + '</td></tr>' +
        '</table>' + (x.basis === '카카오 주소 기준' ? '<p class="pi-note">지적도가 밀린 지역이라 카카오 주소 기준으로 찾았습니다.</p>' : '');
    });

    Promise.all([kakaoOk, regP]).then(function (a) {
      if (!a[0]) return null;
      var dong = a[1] && a[1].h ? a[1].h.region_3depth_name : '', sgg = agriSgg(a[1] && a[1].h);
      return Promise.all(OFFICES.map(function (of) { return nearOffice(of, lat, lng, dong, sgg).then(function (l) { return { of: of, l: l }; }); }));
    }).then(function (rs) {
      if (!alive()) return;
      if (!rs) { $('piOff').innerHTML = '<p class="muted">카카오 검색에 연결하지 못했습니다.</p>'; return; }
      var offs = [];
      $('piOff').innerHTML = rs.map(function (r) {
        if (!r.l.length) return '<div class="pi-off"><b>' + esc(r.of.ko) + '</b><span class="muted">' + (r.of.bySgg ? '찾지 못함' : '20km 안에서 찾지 못함') + '</span></div>';
        return r.l.map(function (x) {
          /* v6.8 이름·거리를 누르면 지도에서 그 기관 위치로 이동(핀 팝업의 🚗 길찾기로 바로 안내) */
          var i = offs.push(x) - 1, go = isFinite(x.lat) && isFinite(x.lng);
          return '<div class="pi-off"><b>' + esc(r.of.ko) + '</b>' + (go ? '<button type="button" class="pi-go" data-off="' + i + '">' : '<span>') + esc(x.name) + ' <small class="muted">' + (x.d ? dist(x.d) : '') + (x.mine ? (x.d ? ' · ' : '') + '관할' : '') + '</small>' + (go ? ' <i>📍지도</i></button>' : '</span>') +
            (x.tel ? '<a class="pi-tel" href="tel:' + esc(x.tel.replace(/[^\d+]/g, '')) + '">📞 ' + esc(x.tel) + '</a>' : '<span class="muted">번호 없음</span>') + '</div>';
        }).join('');
      }).join('');
      $('piOff').querySelectorAll('[data-off]').forEach(function (b) {
        b.addEventListener('click', function () {
          var x = offs[+b.getAttribute('data-off')]; if (!x) return;
          if (app.showPlace) app.showPlace({ kind: '장소', name: x.name, addr: x.addr, lat: x.lat, lng: x.lng });
        });
      });
    });
  }

  window.OdigoPlaceInfo = { open: open, sunTimes: sunTimes };
})();
