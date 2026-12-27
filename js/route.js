/* 어디고 v8.5 (2026-12-26) — 순서 안내 · 번호 정하기 · 최적경로 (텐아르 v385 방식)
   · 순서 안내: 지역·번호 순(사용자가 정한 번호) / 가까운 순 / 최적경로
   · 최적경로: 현재 위치에서 출발해 모든 곳을 도로 기준으로 가장 빨리 도는 순서 (돌아오지 않음)
     - 농비·농가경제 = 농가마다 「대지」 중 첫 번째로 등록한 곳 1곳 (대지가 없으면 첫 등록 핀), 그 외 업무 = 목록 그대로
     - 도로 소요시간표: OSRM 공개 서버(table, 키 없음) — 좌표만 보냄. 90곳이 넘으면 가까운 곳끼리 나누어 계산
     - 순서는 오늘 하루 기억. 이 기기에 해시값만 저장 (이름·주소·좌표는 저장하지 않음) */
(function () {
  'use strict';
  var KEY = 'odigo_route_v1', HOME = { farmcost: 1, farmecon: 1 }, MAX = 90;
  var SRV = ['https://router.project-osrm.org/table/v1/driving/', 'https://routing.openstreetmap.de/routed-car/table/v1/driving/'];
  SRV.push(SRV[0]);   /* 통신이 잠깐 끊긴 때를 대비해 첫 서버를 한 번 더 */
  var TITLE = '🧭 순서 안내';
  var cur = null, run = 0;   /* cur = { o, mode: 'no'|'near'|'opt', idx, ref, opt } */
  function A() { return window.OdigoApp; }
  function D() { return A().data; }
  function R() { return A().route; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function okLL(s) { return s.lat != null && s.lng != null && isFinite(s.lat) && isFinite(s.lng) && Math.abs(s.lat) > 1; }
  function hash(t) { var a = 5381, b = 52711; for (var i = 0; i < t.length; i++) { var c = t.charCodeAt(i); a = (a * 33 ^ c) >>> 0; b = (b * 31 + c) >>> 0; } return a.toString(36) + b.toString(36); }
  function hid(s) { return hash(s.id + '|' + (+s.lat).toFixed(5) + '|' + (+s.lng).toFixed(5)); }   /* 위치를 옮기면 다시 계산 */
  function day() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function reg(s) { return s.region && s.region.status === 'ok' ? s.region : {}; }
  function regText(s) { var r = reg(s); return [r.sido, r.sigungu, r.emd].filter(Boolean).join(' ') || '지역 미확인'; }
  function emdKey(s) { var r = reg(s); return r.sido ? [r.sido, r.sigungu || '', r.emd || ''].join('|') : ''; }
  function clsText(s) { var t = D().typeOf(s.division, s.type); return [t && t.name, s.crop].filter(Boolean).join(' '); }
  function title(s) { var n = R().noOf(s); return (n ? n + '번 · ' : '') + (A().dispName(s).replace(/\s*#\d+\s*$/, '') || '없음'); }

  /* ───── 지역·번호 순 ───── */
  function cmpEmd(ka, kb) {   /* 사용자가 옮긴 지역 순서 → 나머지는 가나다 순 → 지역 미확인 */
    if (ka === kb) return 0;
    if (!ka || !kb) return ka ? -1 : 1;
    var p = D().profile(), L = (p && p.emdOrder) || [], a = L.indexOf(ka), b = L.indexOf(kb);
    if (a >= 0 && b >= 0) return a - b;
    if (a >= 0 || b >= 0) return a >= 0 ? -1 : 1;
    return ka < kb ? -1 : 1;
  }
  function typeIdx(s) { var d = D().divOf(s.division); if (!d) return 99; for (var i = 0; i < d.types.length; i++) if (d.types[i].id === s.type) return i; return 98; }
  function byNo(list) {
    var pos = {}; R().sortByNo(list).forEach(function (s, i) { pos[s.id] = i; });
    return list.slice().sort(function (a, b) {
      return cmpEmd(emdKey(a), emdKey(b)) || typeIdx(a) - typeIdx(b) || String(a.crop || '').localeCompare(String(b.crop || ''), 'ko') || pos[a.id] - pos[b.id];
    });
  }
  function siteList(o) { return byNo(D().filterSites(o).filter(okLL)); }

  /* ───── 최적경로 대상 ───── */
  function isHome(s) { return s.division === 'agri' && HOME[s.type]; }
  function isDaeji(s) { return String(s.kind || '').indexOf('대지') >= 0 || /지목 [^\/]*대지/.test(String(s.memo || '')); }   /* 텐아르에서 온 「대지…」 지목은 메모에 있음 */
  function telOf(s) { var c = (s.contacts || [])[0] || {}; return String(c.mobile || c.home || c.office || '').replace(/\D/g, ''); }
  function targets(o) {
    var f = o.f || {}, pick = D().filterSites(o).filter(function (s) { return !isHome(s); }), noHome = 0, homes = 0;
    var all = D().filterSites({ div: o.div, type: o.type, crop: o.crop }).filter(isHome), memo = {}, gs = [];
    if (o.memo) D().filterSites({ div: o.div, memo: true }).forEach(function (s) { memo[s.id] = 1; });
    all.map(function (s, i) { return { s: s, i: i, at: String(s.createdAt || '') }; })
      .sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : a.i - b.i; })   /* 등록한 순서 */
      .forEach(function (x) {
        var s = x.s, nm = String(s.name || '').replace(/#\d+/g, '').trim(), tel = telOf(s), r = reg(s);
        if (nm === '이름 없는 조사구' || nm === '없음') nm = '';
        var k = [s.type, nm, r.sido || '', r.sigungu || ''].join('|');
        var g = s.fid && gs.filter(function (y) { return y.type === s.type && y.fid === s.fid; })[0] ||   /* v8.9 「이 농가에 추가」로 묶은 것 먼저 */
          nm && gs.filter(function (y) { return y.k === k && (!y.tel || !tel || y.tel === tel) && (!y.fid || !s.fid || y.fid === s.fid); })[0];   /* 같은 이름이라도 전화번호가 다르면 다른 농가 */
        if (!g) gs.push(g = { k: k, nm: nm, type: s.type, tel: tel, l: [] });
        if (!g.tel) g.tel = tel;
        if (!g.fid) g.fid = s.fid || '';
        g.l.push(s);
      });
    gs.forEach(function (g) { var h = g.l.filter(isDaeji); g.home = h.length > 0; g.rep = h.filter(okLL)[0] || h[0] || g.l.filter(okLL)[0] || g.l[0]; });
    gs.forEach(function (g) {
      /* 다른 시군구에 있는 논·밭만 따로 묶인 것은 뺌 (같은 농가의 대지가 이미 있음) */
      if (!g.home && g.nm && gs.some(function (x) { return x.home && x.type === g.type && x.nm === g.nm && (!x.tel || !g.tel || x.tel === g.tel) && (!x.fid || !g.fid || x.fid === g.fid); })) return;
      if (o.memo && !g.l.some(function (s) { return memo[s.id]; })) return;
      var r = reg(g.rep);
      if ((f.sido && r.sido !== f.sido) || (f.sigungu && r.sigungu !== f.sigungu) || (f.emd && r.emd !== f.emd)) return;
      homes++; if (!g.home) noHome++;
      pick.push(g.rep);
    });
    var good = pick.filter(okLL);
    return { list: good, skip: pick.length - good.length, noHome: noHome, homes: homes };
  }
  function sig(o) { var f = o.f || {}; return hash([o.div, o.type, o.crop, f.sido, f.sigungu, f.emd, f.floor, f.josaguNo, f.kind, o.memo ? 1 : '', day()].map(function (x) { return x || ''; }).join('|')); }

  /* ───── 계산 ───── */
  function air(a, b) { var k = Math.cos(a.lat * Math.PI / 180) * 111320, x = (b.lng - a.lng) * k, y = (b.lat - a.lat) * 110540, d = Math.sqrt(x * x + y * y) * 1.35; return { d: d, t: d / 11 }; }   /* 직선 ×1.35, 시속 40km */
  function airTable(pts) { return pts.map(function (a) { return pts.map(function (b) { return a === b ? { d: 0, t: 0 } : air(a, b); }); }); }
  /* 도로 소요시간표: 서버를 차례로. 모두 안 되면 null */
  function table(pts, n) {
    n = n || 0; if (n >= SRV.length) return Promise.resolve(null);
    var ac = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ac) ac.abort(); }, 15000);
    return fetch(SRV[n] + pts.map(function (p) { return p.lng.toFixed(5) + ',' + p.lat.toFixed(5); }).join(';') + '?annotations=duration,distance', ac ? { signal: ac.signal } : {})
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) {
        clearTimeout(tm); if (j.code !== 'Ok' || !j.durations || j.durations.length !== pts.length) throw 0;
        return pts.map(function (a, i) { return pts.map(function (b, k) { var t = j.durations[i][k], d = j.distances && j.distances[i][k]; if (t == null) { var x = air(a, b); return { d: x.d, t: x.t + 36000 }; } return { t: t, d: d == null ? air(a, b).d : d }; }); });   /* 길이 없는 곳(섬)은 맨 나중에 */
      }).catch(function () { clearTimeout(tm); return table(pts, n + 1); });
  }
  /* 순서 찾기: 0번에서 출발, 돌아오지 않음. fixEnd = 마지막 점 고정. 가까운 곳부터 → 구간 뒤집기·옮기기 → 흔들어 다시 찾기 */
  function solve(M, fixEnd, ms) {
    var n = M.length, last = fixEnd ? n - 2 : n - 1, t0 = Date.now(), seed = 7;
    if (n < 3) return M.map(function (_, i) { return i; });
    function c(i, j) { return M[i][j].t; }
    function rnd(k) { seed = (seed * 16807) % 2147483647; return seed % k; }
    function cost(a) { var s = 0; for (var i = 1; i < n; i++) s += c(a[i - 1], a[i]); return s; }
    function better(a) {
      var F = [], R = [], go = true;
      function pre() { F[0] = R[0] = 0; for (var i = 1; i < n; i++) { F[i] = F[i - 1] + c(a[i - 1], a[i]); R[i] = R[i - 1] + c(a[i], a[i - 1]); } }
      while (go && Date.now() - t0 < ms) {
        go = false; pre();
        for (var i = 1; i < last; i++) for (var j = i + 1; j <= last; j++) {
          var d = c(a[i - 1], a[j]) + R[j] - R[i] + (j < n - 1 ? c(a[i], a[j + 1]) : 0) - c(a[i - 1], a[i]) - (F[j] - F[i]) - (j < n - 1 ? c(a[j], a[j + 1]) : 0);
          if (d < -0.01) { for (var x = i, y = j; x < y; x++, y--) { var h = a[x]; a[x] = a[y]; a[y] = h; } pre(); go = true; }
        }
        for (var L = 1; L <= 3; L++) for (var s = 1; s + L - 1 <= last; s++) {
          var e = s + L - 1, A = a[s - 1], B = a[s], E = a[e], N = e < n - 1 ? a[e + 1] : -1, gain = c(A, B) + (N >= 0 ? c(E, N) - c(A, N) : 0), bd = -0.01, bp = -1;
          for (var p = 0; p <= last; p++) {
            if (p >= s - 1 && p <= e) continue;
            var P = a[p], Q = p < n - 1 ? a[p + 1] : -1, add = c(P, B) + (Q >= 0 ? c(E, Q) - c(P, Q) : 0) - gain;
            if (add < bd) { bd = add; bp = p; }
          }
          if (bp >= 0) { var sg = a.splice(s, L), at = bp > e ? bp - L + 1 : bp + 1; a.splice.apply(a, [at, 0].concat(sg)); go = true; }
        }
      }
      return a;
    }
    var used = {}, a = [0], k; used[0] = 1; if (fixEnd) used[n - 1] = 1;
    while (a.length <= last) { var q = -1; for (k = 1; k < n; k++) if (!used[k] && (q < 0 || c(a[a.length - 1], k) < c(a[a.length - 1], q))) q = k; used[q] = 1; a.push(q); }
    if (fixEnd) a.push(n - 1);
    var best = better(a), bc = cost(best);
    for (var it = 0; it < 400 && last > 4 && Date.now() - t0 < ms; it++) {
      var u = [1 + rnd(last), 1 + rnd(last), 1 + rnd(last)].sort(function (x, y) { return x - y; });
      if (u[0] === u[1] || u[1] === u[2]) continue;
      var z = better(best.slice(0, u[0]).concat(best.slice(u[1], u[2]), best.slice(u[0], u[1]), best.slice(u[2]))), zc = cost(z);
      if (zc < bc - 0.01) { best = z; bc = zc; }
    }
    return best;
  }
  /* 전체 계산 → { ids, legs{id:{d,t}}, road } */
  function calc(start, sites) {
    var pts = sites.map(function (s) { return { id: s.id, lat: +s.lat, lng: +s.lng }; });
    var out = { ids: [], legs: {}, road: true }, groups = [pts], i;
    if (pts.length > MAX) {
      var all = [start].concat(pts), o = solve(airTable(all), false, 1200).slice(1).map(function (k) { return all[k]; }), n = Math.ceil(o.length / (MAX - 5)), z = Math.ceil(o.length / n);
      for (groups = [], i = 0; i < o.length; i += z) groups.push(o.slice(i, i + z));
    }
    var from = start, g = 0;
    function next() {
      if (g >= groups.length) return Promise.resolve(out);
      var end = groups[g + 1] ? groups[g + 1].shift() : null, list = [from].concat(groups[g], end ? [end] : []);
      if (g && list.length === 1) { g++; return next(); }
      return table(list).then(function (M) {
        if (!M) { out.road = false; M = airTable(list); }
        solve(M, !!end, groups.length > 1 ? 300 : 700).forEach(function (k, m, a) { if (m) { out.ids.push(list[k].id); var v = M[a[m - 1]][k]; out.legs[list[k].id] = { d: Math.round(v.d), t: Math.round(v.t >= 36000 ? v.t - 36000 : v.t) }; } });
        from = end || from; g++;
        return new Promise(function (ok) { setTimeout(ok, g < groups.length ? 400 : 0); }).then(next);   /* 공개 서버는 천천히 */
      });
    }
    return next();
  }
  function here() {
    return new Promise(function (ok) {
      var done = false; function mid() { if (done) return; done = true; var c = A().map.getCenter(); ok({ lat: c.lat, lng: c.lng, mid: true }); }
      if (!navigator.geolocation) { mid(); return; }
      navigator.geolocation.getCurrentPosition(function (p) { if (done) return; done = true; ok({ lat: p.coords.latitude, lng: p.coords.longitude }); }, mid, { enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 });
      setTimeout(mid, 9000);
    });
  }
  /* 오늘 순서 기억: 해시값만 */
  function saveOpt() {
    if (!cur || !cur.opt) return;
    var p = cur.opt;
    try { localStorage.setItem(KEY, JSON.stringify({ sig: p.sig, ids: p.ids.map(function (id) { var s = R().findSite(id); return s ? hid(s) : ''; }), legs: p.ids.map(function (id) { var g = p.legs[id]; return g ? [g.d, g.t] : 0; }), road: p.road, mid: p.mid, idx: p.idx })); } catch (e) {}
  }
  function loadOpt(o) {
    var x = null; try { x = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!x || x.sig !== sig(o) || !Array.isArray(x.ids) || !Array.isArray(x.legs)) return null;
    var t = targets(o), m = {}; t.list.forEach(function (s) { m[hid(s)] = s.id; });
    if (x.ids.length !== t.list.length || !x.ids.every(function (h) { return m[h]; })) return null;   /* 조사구가 바뀌었으면 다시 계산 */
    var p = { sig: x.sig, ids: x.ids.map(function (h) { return m[h]; }), legs: {}, road: x.road, mid: x.mid, idx: x.idx || 0, skip: t.skip, noHome: t.noHome, homes: t.homes };
    p.ids.forEach(function (id, i) { if (x.legs[i]) p.legs[id] = { d: x.legs[i][0], t: x.legs[i][1] }; });
    return p;
  }
  function openOpt(o) {
    var p = loadOpt(o);
    if (p) { run++; cur = { o: o, mode: 'opt', idx: p.idx, opt: p }; step(); return; }
    startOpt(o, false);
  }
  /* rest = 지나온 곳은 그대로 두고 지금 순서부터 남은 곳만 다시 */
  function startOpt(o, rest) {
    var t = targets(o), my = ++run, list = t.list, keep = [], old = cur && cur.opt, from = cur;
    if (!list.length) { A().toast('위치가 있는 조사구가 없습니다'); return; }
    if (rest && old) { keep = old.ids.slice(0, cur.idx).filter(function (id) { return R().findSite(id); }); list = list.filter(function (s) { return keep.indexOf(s.id) < 0; }); if (!list.length) return; }
    var body = A().openSheet(TITLE, '<div class="rt-wait"><b>🛣 최적경로 계산 중…</b><p class="muted">현재 위치에서 ' + list.length + '곳을 도는 순서를 찾습니다.</p><button class="btn cancel" data-x>취소</button></div>');
    body.querySelector('[data-x]').addEventListener('click', function () { run++; if (from && from.o === o) step(); else R().openList(o); });
    here().then(function (st) { return my !== run ? null : calc(st, list).then(function (r) {
      if (my !== run) return;
      if (!shown(body)) { run++; A().toast('화면을 닫아 최적경로 계산을 멈췄습니다'); return; }
      keep.forEach(function (id) { if (old.legs[id]) r.legs[id] = old.legs[id]; });
      cur = { o: o, mode: 'opt', idx: keep.length, opt: { sig: sig(o), ids: keep.concat(r.ids), legs: r.legs, road: r.road, mid: !!st.mid, skip: t.skip, noHome: t.noHome, homes: t.homes, idx: keep.length } };
      saveOpt(); step();
      A().toast(!r.road ? '도로 서버가 응답하지 않아 직선거리로 순서를 정했습니다' : st.mid ? '현재 위치를 못 잡아 지도 중심에서 출발합니다' : '최적경로 순서를 정했습니다');
    }); }).catch(function (e) { console.error(e); if (my !== run) return; A().toast('최적경로를 계산하지 못했습니다. 다시 눌러 주세요'); if (shown(body)) R().openList(o); });
  }
  function shown(b) { return b.isConnected && !document.getElementById('sheet').hidden; }   /* 창을 닫았으면 false */
  function km(m) { return m < 1000 ? Math.round(m / 10) * 10 + 'm' : (m / 1000).toFixed(m < 10000 ? 1 : 0) + 'km'; }
  function mins(s) { var m = Math.max(1, Math.round(s / 60)); return m < 60 ? m + '분' : Math.floor(m / 60) + '시간' + (m % 60 ? ' ' + m % 60 + '분' : ''); }

  /* ───── 순서 안내 창 ───── */
  function nowList() {
    if (cur.mode === 'opt') return cur.opt.ids.map(R().findSite).filter(function (s) { return s && okLL(s); });
    var l = siteList(cur.o);
    if (cur.mode === 'near' && cur.ref) { var d = {}; l.forEach(function (s) { d[s.id] = air(cur.ref, { lat: +s.lat, lng: +s.lng }).d; }); l.sort(function (a, b) { return d[a.id] - d[b.id]; }); }
    return l;
  }
  function openGuide(o) {
    var id = R().selected(), same = cur && cur.mode !== 'opt' && sig(cur.o) === sig(o) ? cur : null;
    run++;
    if (same) { cur.o = o; step(); return; }   /* 같은 목록이면 보던 곳부터 이어서 */
    cur = { o: o, mode: 'no', idx: 0 };
    goTo(id); step();
  }
  function goTo(id) { var l = nowList(); for (var i = 0; i < l.length; i++) if (l[i].id === id) { cur.idx = i; return; } }
  function step() {
    var list = nowList();
    if (!list.length) { A().toast('위치가 있는 조사구가 없습니다'); return; }
    cur.idx = Math.max(0, Math.min(list.length - 1, cur.idx || 0));
    var s = list[cur.idx], opt = cur.mode === 'opt' ? cur.opt : null, i = cur.idx;
    if (opt && opt.idx !== i) { opt.idx = i; saveOpt(); }
    cur.at = { lat: +s.lat, lng: +s.lng };
    function m(k, t) { return '<button class="btn sm' + (cur.mode === k ? ' primary' : '') + '" data-mode="' + k + '">' + t + '</button>'; }
    var html = '<div class="rt-modes">' + m('no', '지역·번호 순') + m('near', '가까운 순') + m('opt', '🛣 최적경로') + '</div>' +
      '<div class="rt-now"><span class="rt-c">' + (i + 1) + ' / ' + list.length + '</span><b>' + esc(title(s)) + '</b>' + (R().visitedToday(s.id) ? '<span class="chip done">오늘 방문함</span>' : '') +
      '<div class="muted">' + esc(regText(s)) + ' · ' + esc(clsText(s)) + '</div>' + (s.addr ? '<div class="addr">' + esc(s.addr) + '</div>' : '') + '</div>' +
      (s.memo ? '<div class="memo">📝 ' + esc(s.memo) + '</div>' : '') +
      '<div class="rt-go"><button class="btn" data-mv="-1"' + (i ? '' : ' disabled') + '>◀ 이전</button><button class="btn primary" data-nav>🚗 길찾기</button><button class="btn" data-mv="1"' + (i < list.length - 1 ? '' : ' disabled') + '>다음 ▶</button></div>' +
      '<div class="row"><button class="btn" style="flex:1" data-visit>✔ 방문 기록(메모)</button><button class="btn" style="flex:1" data-card>상세 정보</button></div>';
    if (opt) {
      var d = 0, t = 0; list.slice(i).forEach(function (x) { var g = opt.legs[x.id]; if (g) { d += g.d; t += g.t; } });
      var note = [opt.homes ? '농비·농가경제는 농가마다 첫 번째로 등록한 대지 1곳만 들릅니다.' : '', opt.noHome ? '대지가 없는 농가 ' + opt.noHome + '곳은 첫 등록 핀을 씁니다.' : '', opt.skip ? '위치 없는 ' + opt.skip + '곳은 뺐습니다.' : '', opt.mid ? '현재 위치 대신 지도 중심에서 출발합니다.' : '', opt.road ? '' : '도로 서버가 안 되어 직선거리로 정했습니다.'].filter(Boolean).join(' ');
      html += '<div class="rt-sum"><b>🛣 남은 ' + (list.length - i) + '곳 · 약 ' + km(d) + ' · 운전 약 ' + mins(t) + '</b>' + (note ? '<small>' + note + '</small>' : '') + '</div>';
    }
    html += '<div class="rt-list">' + list.map(function (x, k) {
      var g = opt && opt.legs[x.id];
      return '<button type="button" class="rt-row' + (k === i ? ' on' : '') + (k < i ? ' past' : '') + '" data-k="' + k + '"><b>' + (k + 1) + '</b><span>' + esc(title(x)) + ' · ' + esc(reg(x).emd || '지역 미확인') + (R().visitedToday(x.id) ? ' ✔' : '') + '</span>' + (g ? '<small>' + km(g.d) + ' · ' + mins(g.t) + '</small>' : '') + '</button>';
    }).join('') + '</div>';
    html += '<div class="row">' + (opt ? (i > 0 ? '<button class="btn" style="flex:1" data-re="1">🔄 남은 곳만 다시</button>' : '') + '<button class="btn" style="flex:1" data-re="0">🔄 전체 다시 계산</button>' : cur.mode === 'no' ? '<button class="btn" style="flex:1" data-set>🔢 번호 정하기</button>' : '') + '<button class="btn" style="flex:1" data-list>목록으로</button></div>';
    var body = A().openSheet(TITLE, html);
    R().showPin(s);
    var on = body.querySelector('.rt-row.on'), box = body.querySelector('.rt-list'); if (on) box.scrollTop = Math.max(0, on.offsetTop - box.offsetTop - 60);
    function q(a, fn) { body.querySelectorAll(a).forEach(function (b) { b.addEventListener('click', function () { fn(b); }); }); }
    q('[data-mode]', function (b) {
      var k = b.getAttribute('data-mode'); if (k === cur.mode) return;
      if (k === 'opt') { openOpt(cur.o); return; }
      var my = ++run, o = cur.o;
      if (k === 'no') { cur = { o: o, mode: 'no', idx: 0 }; goTo(s.id); step(); return; }
      A().toast('현재 위치를 확인하는 중…');
      here().then(function (p) { if (my !== run || !shown(body)) return; cur = { o: o, mode: 'near', idx: 0, ref: p }; step(); if (p.mid) A().toast('현재 위치를 못 잡아 지도 중심 기준으로 정렬합니다'); });
    });
    q('[data-mv]', function (b) { run++; cur.idx += +b.getAttribute('data-mv'); step(); });
    q('[data-k]', function (b) { run++; cur.idx = +b.getAttribute('data-k'); step(); });
    q('[data-nav]', function () { A().openNav(A().dispName(s), +s.lat, +s.lng); });
    q('[data-visit]', function () { R().openVisitForm(s, function () { step(); }); });
    q('[data-card]', function () { A().openSite(s.id); });
    q('[data-re]', function (b) { startOpt(cur.o, b.getAttribute('data-re') === '1'); });
    q('[data-set]', function () { openNumbers(cur.o); });
    q('[data-list]', function () { run++; R().openList(cur.o); });
  }
  /* 길 안내를 끝내면 순서 안내로 돌아옴 (안내한 곳이 지금 순서의 조사구일 때만) */
  function afterNav(end) {
    if (!cur || !cur.at || !end || Math.abs(end.lat - cur.at.lat) > 1e-6 || Math.abs(end.lng - cur.at.lng) > 1e-6) return;
    step();
  }

  /* ───── 번호 정하기: 지역 순서와 지역 안 번호 ───── */
  function openNumbers(o, top) {
    var f = o.f || {}, list = byNo(D().filterSites({ div: o.div, type: o.type, crop: o.crop, f: { sido: f.sido, sigungu: f.sigungu, emd: f.emd } }));
    var regs = [], by = {};
    list.forEach(function (s) {
      var k = emdKey(s), g = R().groupKey(s);
      if (!by[k]) { by[k] = { k: k, name: regText(s), gs: [], m: {} }; regs.push(by[k]); }
      if (!by[k].m[g]) by[k].gs.push(by[k].m[g] = { name: clsText(s), l: [] });
      by[k].m[g].l.push(s);
    });
    var known = regs.filter(function (r) { return r.k; }).length;
    var html = '<p class="muted">번호를 고치거나 ▲▼를 누르면 바로 저장합니다. 같은 지역의 다른 번호는 밀리거나 당겨집니다. 핀 번호도 함께 바뀝니다.</p>' +
      regs.map(function (r, i) {
        return '<div class="rt-reg"><b>' + esc(r.name) + '</b>' + (r.k && known > 1 ? '<span><button type="button" class="ra" data-rg="' + i + '" data-d="-1"' + (i ? '' : ' disabled') + ' aria-label="지역 위로">▲</button><button type="button" class="ra" data-rg="' + i + '" data-d="1"' + (i < known - 1 ? '' : ' disabled') + ' aria-label="지역 아래로">▼</button></span>' : '') + '</div>' +
          r.gs.map(function (g) {
            return '<div class="rt-grp">' + esc(g.name) + ' ' + g.l.length + '곳</div>' + g.l.map(function (s, k) {
              return '<div class="rt-num"><input class="inp" inputmode="numeric" data-n="' + esc(s.id) + '" value="' + (R().noOf(s) || k + 1) + '" aria-label="번호"><span><b>' + esc(title(s).replace(/^\d+번 · /, '')) + '</b><small>' + esc(s.addr || '') + '</small></span>' +
                '<button type="button" class="ra" data-up="' + esc(s.id) + '" data-to="' + k + '"' + (k ? '' : ' disabled') + ' aria-label="위로">▲</button><button type="button" class="ra" data-up="' + esc(s.id) + '" data-to="' + (k + 2) + '"' + (k < g.l.length - 1 ? '' : ' disabled') + ' aria-label="아래로">▼</button></div>';
            }).join('');
          }).join('');
      }).join('') +
      '<div class="row"><button class="btn primary" style="flex:1" data-go>🧭 이 순서로 안내</button><button class="btn" style="flex:1" data-list>목록으로</button></div>';
    var body = A().openSheet('🔢 번호 정하기', html), sc = body.parentNode;
    if (top != null) sc.scrollTop = top;
    function redo() { openNumbers(o, sc.scrollTop); }
    function set(id, n) { var s = R().findSite(id); if (!s) return; R().renumber(s, n); redo(); }
    body.querySelectorAll('[data-n]').forEach(function (b) {
      b.addEventListener('focus', function () { b.select(); });
      b.addEventListener('change', function () { var n = parseInt(b.value, 10); if (n > 0) set(b.getAttribute('data-n'), n); else { A().toast('1 이상의 숫자를 넣어 주세요'); redo(); } });
      b.addEventListener('keydown', function (e) { if (e.key === 'Enter') b.blur(); });
    });
    body.querySelectorAll('[data-up]').forEach(function (b) { b.addEventListener('click', function () { set(b.getAttribute('data-up'), +b.getAttribute('data-to')); }); });
    body.querySelectorAll('[data-rg]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = +b.getAttribute('data-rg'), d = +b.getAttribute('data-d'), a = regs[i], c = regs[i + d]; if (!a || !c || !c.k) return;
        var m = {}; D().sites().forEach(function (s) { var k = emdKey(s); if (k) m[k] = 1; });
        var L = Object.keys(m).sort(cmpEmd).filter(function (k) { return k !== a.k; });
        L.splice(L.indexOf(c.k) + (d > 0 ? 1 : 0), 0, a.k);
        if (R().setEmdOrder(L)) redo(); else A().toast('먼저 내 설정을 해 주세요');
      });
    });
    body.querySelector('[data-go]').addEventListener('click', function () { run++; cur = { o: o, mode: 'no', idx: 0 }; step(); });
    body.querySelector('[data-list]').addEventListener('click', function () { R().openList(o); });
  }

  window.OdigoRoute = { guide: openGuide, opt: openOpt, numbers: openNumbers, afterNav: afterNav };
})();
