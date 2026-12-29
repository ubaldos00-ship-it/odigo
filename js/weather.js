/* 어디고 v6.8 — 날씨 (v6.9 날씨 창 맨 위 아이콘 버튼, v7.4 미세먼지, v8.0 미세먼지 실측값, v8.1 기상청 단기·중기예보와 특보)
   · 지도 왼쪽 위 작은 표시: 현재 위치(못 받으면 지도 가운데)의 지금 기온·날씨 아이콘·오늘 최고/최저, 비·눈·강풍이면 표시
   · 누르면 날씨 창: 지금(체감·습도·바람·구름), 오늘·내일 시간별(48시간), 7일 예보, 기상청 위성·레이더 바로가기
   · 자료: Open-Meteo 예보 API(키 없음·무료, 여러 수치예보 모델을 합친 값) — 좌표만 보냄(이름·기록은 보내지 않음)
   · 호출 아끼기: 같은 곳(약 5km 칸) 15분 안이면 다시 부르지 않음, 켜진 화면에서만 15분마다 갱신 */
(function () {
  'use strict';
  var API = 'https://api.open-meteo.com/v1/forecast';
  var TTL = 15 * 60000, CELL = 0.05;
  var cache = {}, cur = null, chip = null, timer = null, busy = false;
  function A() { return window.OdigoApp; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* WMO 날씨 코드 → 한국어·아이콘 */
  function wx(code, day) {
    var c = +code, d = day !== 0;
    if (c === 0) return [d ? '☀️' : '🌙', '맑음'];
    if (c === 1) return [d ? '🌤️' : '🌙', '대체로 맑음'];
    if (c === 2) return ['⛅', '구름 조금'];
    if (c === 21) return ['🌥️', '구름 많음'];   /* v8.1 기상청 하늘상태 3 */
    if (c === 68) return ['🌨️', '비/눈'];
    if (c === 3) return ['☁️', '흐림'];
    if (c === 45 || c === 48) return ['🌫️', '안개'];
    if (c >= 51 && c <= 55) return ['🌦️', '이슬비'];
    if (c === 56 || c === 57) return ['🌧️', '어는 이슬비'];
    if (c === 61) return ['🌧️', '약한 비'];
    if (c === 63) return ['🌧️', '비'];
    if (c === 65) return ['🌧️', '강한 비'];
    if (c === 66 || c === 67) return ['🌧️', '어는 비'];
    if (c === 71) return ['🌨️', '약한 눈'];
    if (c === 73) return ['🌨️', '눈'];
    if (c === 75) return ['❄️', '많은 눈'];
    if (c === 77) return ['🌨️', '싸락눈'];
    if (c === 80) return ['🌦️', '약한 소나기'];
    if (c === 81) return ['🌧️', '소나기'];
    if (c === 82) return ['⛈️', '강한 소나기'];
    if (c === 85 || c === 86) return ['🌨️', '소낙눈'];
    if (c === 95) return ['⛈️', '뇌우'];
    if (c === 96 || c === 99) return ['⛈️', '우박·뇌우'];
    return ['🌡️', '정보 없음'];
  }
  function isRain(c) { c = +c; return (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95; }
  function isSnow(c) { c = +c; return c === 68 || (c >= 71 && c <= 77) || c === 85 || c === 86; }
  /* 강풍: 평균 9m/s 이상 또는 순간 14m/s 이상 (기상청 강풍주의보 기준 평균 14m/s·순간 20m/s보다 낮게 잡아 미리 알림) */
  function windy(ws, wg) { return (ws || 0) >= 9 || (wg || 0) >= 14; }
  function r0(v) { return v == null || isNaN(v) ? '—' : Math.round(v); }
  function r1(v) { return v == null || isNaN(v) ? '—' : (Math.round(v * 10) / 10); }
  function dirKo(deg) { if (deg == null) return ''; return ['북', '북동', '동', '남동', '남', '남서', '서', '북서'][Math.round(((deg % 360) + 360) % 360 / 45) % 8] + '풍'; }

  /* ───── v8.1 기상청 자료 ─────
     · GitHub Actions(.github/workflows/odigo-weather.yml)가 1시간에 2번 받아 air 가지에 저장 → 앱은 그 파일만 읽음(키·좌표를 보내지 않음)
     · 단기예보: 에어코리아 측정소가 있는 5km 칸 약 530곳 가운데 가장 가까운 칸(30km 안). 기온·하늘·비·눈·바람·습도와 일별 최저·최고를 Open-Meteo 값 위에 덮어씀
     · 중기예보: 단기예보가 끝난 뒤 날의 하늘상태·비 올 확률만 (기온은 Open-Meteo 그대로)
     · 못 받거나 12시간 넘게 묵은 자료면 Open-Meteo 값을 그대로 씀. 순간풍속·구름·해 뜨고 지는 시각은 언제나 Open-Meteo */
  var LIVE = 'https://raw.githubusercontent.com/ubaldos00-ship-it/odigo/air/', liveC = {};
  function live(name, min) {   /* 파일 하나를 min분 보관, 못 받으면 지난 것이나 null */
    var c = liveC[name] || (liveC[name] = {});
    if (c.d && Date.now() - c.at < min * 60000) return Promise.resolve(c.d);
    if (c.p) return c.p;
    if (c.bad && Date.now() - c.bad < 60000) return Promise.resolve(c.d || null);
    var ac = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ac) ac.abort(); }, 6000);
    c.p = fetch(LIVE + name, ac ? { signal: ac.signal } : {}).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (d) { c.d = d; c.at = Date.now(); }).catch(function () { c.bad = Date.now(); })
      .then(function () { clearTimeout(t); c.p = null; return c.d || null; });
    return c.p;
  }
  function kstOf(s) { s = String(s); return Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8), +(s.slice(8, 10) || 0), +(s.slice(10, 12) || 0)) - 9 * 3600e3; }
  function kma(lat, lng) {   /* → { name, km, reg, cell, mid } 또는 null */
    return live('idx.json', 360).then(function (x) {
      if (!x || !Array.isArray(x.p)) return null;
      var b = null; x.p.forEach(function (p) { var k = km(lat, lng, p[2], p[3]); if (!b || k < b.km) b = { km: k, p: p }; });
      if (!b || b.km > 30) return null;
      return Promise.all([live('f/' + b.p[0] + '_' + b.p[1] + '.json', 20), live('mid.json', 60)]).then(function (y) {
        var c = y[0]; if (!c || !c.h || Date.now() - kstOf(c.b) > 12 * 3600e3) c = null;
        var m = y[1]; if (!m || !m.land || Date.now() - kstOf(m.fc) > 36 * 3600e3) m = null;
        return { name: b.p[4], km: b.km, reg: b.p[5], cell: c, mid: m };
      });
    }).catch(function () { return null; });
  }
  function midCode(t) { return /소나기/.test(t) ? 80 : /비\/눈|눈\/비/.test(t) ? 68 : /눈/.test(t) ? 71 : /비/.test(t) ? 61 : /흐/.test(t) ? 3 : /구름/.test(t) ? 21 : 0; }
  var SEV = [65, 81, 63, 75, 73, 68, 71, 61, 80];
  function merge(d0, K) {
    if (!K || (!K.cell && !K.mid)) return d0;
    var d = JSON.parse(JSON.stringify(d0)), h = d.hourly, dl = d.daily, at = {}, cover = {}, src = {};
    h.time.forEach(function (t, i) { at[t.slice(0, 13)] = i; });
    d.kma = { name: K.name, km: K.km, reg: K.reg, b: K.cell ? K.cell.b : null, mid: K.mid };
    if (K.cell) {
      var prev = null;
      K.cell.h.forEach(function (x) {
        var ms = kstOf(x[0]), gap = prev ? Math.round((ms - prev.ms) / 3600e3) : 1; if (gap < 1 || gap > 3) gap = 1;
        for (var g = gap - 1; g >= 0; g--) {   /* 3시간 간격 구간: 기온은 고르게 잇고 나머지는 뒤 시각 값 */
          var key = new Date(ms - g * 3600e3 + 9 * 3600e3).toISOString().slice(0, 13), i = at[key]; if (i == null) continue;
          var old = h.temperature_2m[i], tp = prev && g ? prev.t + (x[1] - prev.t) * (gap - g) / gap : x[1];
          h.temperature_2m[i] = Math.round(tp * 10) / 10; h.weather_code[i] = x[2]; h.precipitation_probability[i] = x[3];
          if (num(x[4])) h.precipitation[i] = x[4]; if (num(x[5])) h.snowfall[i] = x[5];
          if (num(x[6])) { h.wind_speed_10m[i] = x[6]; if (h.wind_gusts_10m[i] < x[6]) h.wind_gusts_10m[i] = x[6]; }
          cover[key.slice(0, 10)] = (cover[key.slice(0, 10)] || 0) + 1;
          if (i === nowIdx(h)) {
            var c = d.current; if (num(old) && num(c.apparent_temperature) && num(c.temperature_2m)) c.apparent_temperature += h.temperature_2m[i] - c.temperature_2m;
            c.temperature_2m = h.temperature_2m[i]; c.weather_code = x[2]; if (num(x[4])) c.precipitation = x[4];
            if (num(x[6])) { c.wind_speed_10m = x[6]; c.wind_direction_10m = x[7]; c.wind_gusts_10m = Math.max(c.wind_gusts_10m || 0, x[6]); } if (num(x[8])) c.relative_humidity_2m = x[8];
            d.kma.now = true;
          }
        }
        prev = { ms: ms, t: x[1] };
      });
    }
    dl.time.forEach(function (t, k) {
      if (cover[t] >= 20 || (k === 0 && cover[t] > 0)) {
        var I = h.time.map(function (x, i) { return x.slice(0, 10) === t ? i : -1; }).filter(function (i) { return i >= 0; }), mx = function (a) { return Math.max.apply(null, I.map(function (i) { return a[i] || 0; })); }, sm = function (a) { return I.reduce(function (z, i) { return z + (a[i] || 0); }, 0); };
        var m = K.cell.d[t] || [null, null], T = I.map(function (i) { return h.temperature_2m[i]; });
        dl.temperature_2m_min[k] = num(m[0]) ? m[0] : Math.min.apply(null, T); dl.temperature_2m_max[k] = num(m[1]) ? m[1] : Math.max.apply(null, T);
        dl.precipitation_probability_max[k] = mx(h.precipitation_probability); dl.precipitation_sum[k] = sm(h.precipitation); dl.snowfall_sum[k] = sm(h.snowfall);
        dl.wind_speed_10m_max[k] = mx(h.wind_speed_10m); dl.wind_gusts_10m_max[k] = mx(h.wind_gusts_10m);
        var C = I.map(function (i) { return h.weather_code[i]; }), wet = SEV.filter(function (c) { return C.indexOf(c) >= 0; })[0];
        if (wet == null) { var n = {}, best = null; I.forEach(function (i) { var hh = +h.time[i].slice(11, 13), c = h.weather_code[i]; if (hh < 6 || hh > 20) return; n[c] = (n[c] || 0) + 1; if (best == null || n[c] > n[best]) best = c; }); wet = best; }
        if (wet != null) dl.weather_code[k] = +wet;
        src[t] = 1;
      } else if (K.mid) {
        var z = (K.mid.land[K.reg] || {})[t]; if (!z) return;
        dl.weather_code[k] = midCode(z[0]); dl.precipitation_probability_max[k] = z[1]; src[t] = 2;
        if (!/비|눈|소나기/.test(z[0])) { dl.precipitation_sum[k] = 0; dl.snowfall_sum[k] = 0; }
      }
    });
    d.kma.src = src;
    return d;
  }

  /* 특보: 기상청 「특보 현황」 글에서 이곳에 해당하는 것만 골라냄 */
  function sido2(s) { s = String(s || '').trim(); return /^(전남|전라남|광주)/.test(s) ? '전남광주' : /^경상북/.test(s) ? '경북' : /^경상남/.test(s) ? '경남' : /^충청북/.test(s) ? '충북' : /^충청남/.test(s) ? '충남' : /^전라북/.test(s) ? '전북' : s.slice(0, 2); }
  function splitTop(s) { var o = [], n = 0, b = ''; String(s).split('').forEach(function (c) { if (c === '(') n++; if (c === ')') n--; if (c === ',' && n === 0) { o.push(b.trim()); b = ''; } else b += c; }); if (b.trim()) o.push(b.trim()); return o; }
  function core(g) { return g.length > 2 ? g.replace(/[시군구]$/, '') : g; }
  /* 한 구역 글이 이곳에 해당하면 그 이름, 아니면 '' */
  function hitArea(item, sd, sg) {
    var m = /^([^(]+?)\s*(?:\((.*)\))?$/.exec(item.trim()); if (!m || /바다/.test(m[1])) return '';
    var nm = m[1].trim(), inner = m[2];
    if (/^울릉/.test(nm)) return sd === '경북' && /^울릉/.test(sg) ? item : '';
    if (/^서해5도/.test(nm)) return sd === '인천' && /^옹진/.test(sg) ? item : '';
    if (/^흑산도|^거문도/.test(nm)) return sd === '전남광주' && (/^신안/.test(sg) && /^흑산/.test(nm) || /^여수/.test(sg) && /^거문/.test(nm)) ? item : '';
    if (sido2(nm) !== sd) return '';
    if (!inner) return nm;
    /* 전남광주에서 구 이름은 옛 광주광역시 */
    var c = sd === '전남광주' && /구$/.test(sg) ? '광주' : core(sg), full = /제주도|세종/.test(nm) ? nm : '';
    var L = splitTop(inner), ex = / ?제외$/.test(L[L.length - 1]) && !/\)$/.test(L[L.length - 1]);
    var bare = function (x) { x = x.replace(/ ?제외$/, '').trim(); if (sd !== '전남광주' && x.indexOf(full || sd) === 0 && x.length > (full || sd).length) x = x.slice((full || sd).length).trim(); return x; };
    if (ex) { return L.some(function (x) { var y = bare(x); return y === c || (c === '울릉' && /^울릉/.test(y)); }) ? '' : nm + (L.length ? ' (' + L.join(', ') + ')' : ''); }
    var f = L.filter(function (x) { var y = bare(x); return (c && y.indexOf(c) === 0) || /^(동남|동북|서남|서북|동|서|남|북|중)(부|권)|^산지|^중산간/.test(y); });
    return f.join(', ');
  }
  function pwnParse(t, sd, sg) {   /* 'o 강풍주의보 : 구역, 구역' 줄들 → [{ kind, area }] */
    var out = [], head = '';
    String(t || '').split(/\r?\n/).forEach(function (ln) {
      var q = /^\(\d+\)\s*(.+)$/.exec(ln.trim()); if (q) { head = q[1].trim(); return; }
      var i = ln.indexOf(' : '); if (!/^\s*o\s/.test(ln) || i < 0) return;
      var k = ln.slice(0, i).replace(/^\s*o\s*/, '').trim(), a = splitTop(ln.slice(i + 3)).map(function (x) { return hitArea(x, sd, sg); }).filter(Boolean);
      if (a.length) out.push({ kind: head ? head : k, when: head ? k : '', area: a.join(', ') });
    });
    return out;
  }
  var regC = {};
  function regionOf(lat, lng) {   /* [시도, 시군구, 추정?] : 주소 → 안 되면 가장 가까운 예보 칸 */
    var k = lat.toFixed(2) + '_' + lng.toFixed(2); if (regC[k]) return Promise.resolve(regC[k]);
    var ad = app0() ? Promise.race([app0().reverseGeocode(lat, lng).catch(function () { return ''; }), new Promise(function (r) { setTimeout(function () { r(''); }, 4000); })]) : Promise.resolve('');
    return ad.then(function (a) {
      var w = String(a || '').trim().split(/\s+/);
      if (w.length > 1) { var sd = sido2(w[0]); return (regC[k] = [sd, sd === '세종' ? '' : w[1], false]); }
      return kma(lat, lng).then(function (K) { if (!K) return null; var z = K.name.split(' '); return [z[0], z[1] || '', true]; });
    });
  }
  function pwn(lat, lng) {
    if (app0() && app0().inKorea && !app0().inKorea(lat, lng)) return Promise.resolve({ ok: false });   /* v9.6 특보는 우리나라만 */
      /* → { ok, now:[], pre:[], fc, reg, est, t6, t7 } */
    return Promise.all([live('warn.json', 10), regionOf(lat, lng)]).then(function (x) {
      var w = x[0], g = x[1];
      if (!w || !(Date.now() - Date.parse(w.at) < 3 * 3600e3)) return { ok: false };
      return { ok: !!g, fc: w.fc, t6: w.t6, t7: w.t7, reg: g ? (g[0] + ' ' + g[1]).trim() : '', est: g && g[2], now: g ? pwnParse(w.t6, g[0], g[1]) : [], pre: g ? pwnParse(w.t7, g[0], g[1]) : [] };
    }).catch(function () { return { ok: false }; });
  }
  function pwnTag(w) { return w && w.ok && w.now.length ? '<i class="wx-t pw">' + esc(w.now[0].kind.replace(/(주의보|경보)$/, ' $1').split(' ')[0]) + (/경보$/.test(w.now[0].kind) ? '경보' : '특보') + (w.now.length > 1 ? ' +' + (w.now.length - 1) : '') + '</i>' : ''; }
  function fcTxt(s) { s = String(s); return (+s.slice(4, 6)) + '/' + (+s.slice(6, 8)) + ' ' + (+s.slice(8, 10)) + '시' + (+s.slice(10, 12) ? ' ' + (+s.slice(10, 12)) + '분' : ''); }
  function fillPwn(el, w) {
    var x = el.querySelector('#wxPwn'); if (!x) return;
    if (!w || !w.ok) { x.innerHTML = '<p class="muted sm">특보를 확인하지 못했습니다. 아래 「⚠️ 특보」에서 확인하세요.</p>'; return; }
    var li = function (a) { return '<b>' + esc(a.kind) + '</b>' + (a.when ? ' ' + esc(a.when) : '') + ' <small>' + esc(a.area) + '</small>'; };
    x.innerHTML = (w.now.length ? '<div class="wx-pwn">🚨 ' + w.now.map(li).join('<br>🚨 ') + '</div>' : '') + (w.pre.length ? '<div class="wx-warn">⚠️ ' + w.pre.map(li).join('<br>⚠️ ') + '</div>' : '') +
      '<p class="muted sm">' + (w.now.length || w.pre.length ? '' : '육상 특보 없음 · ') + esc(w.reg) + (w.est ? '(가까운 곳 기준)' : '') + ' · 기상청 ' + fcTxt(w.fc) + ' 발표 · 늦을 수 있음</p>' +
      '<details class="wx-all"><summary>전국 특보 보기 (바다 포함)</summary><p>' + esc((w.t6 || '없음') + (w.t7 && !/^o 없음/.test(w.t7) ? '\n\n[예비특보]\n' + w.t7 : '')).replace(/\r?\n/g, '<br>') + '</p></details>';
  }

  function load(lat, lng, force) {
    var k = Math.round(lat / CELL) + '_' + Math.round(lng / CELL), c = cache[k];
    if (c && !force && Date.now() - c.at < TTL) return Promise.resolve(c.d);
    var q = '?latitude=' + lat.toFixed(3) + '&longitude=' + lng.toFixed(3) +
      '&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day' +
      '&hourly=temperature_2m,precipitation_probability,precipitation,snowfall,weather_code,wind_speed_10m,wind_gusts_10m,is_day' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,sunrise,sunset' +
      '&timezone=Asia%2FSeoul&wind_speed_unit=ms&forecast_days=7';
    var om = fetch(API + q).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); });
    return Promise.all([om, kma(lat, lng)]).then(function (x) {
      var d = x[0];
      if (!d || !d.current || !d.daily) throw new Error('data');
      try { d = merge(d, x[1]); } catch (e) { /* 합치지 못하면 Open-Meteo 값 그대로 */ }
      cache[k] = { at: Date.now(), d: d };
      return d;
    });
  }

  /* ───── v7.4 미세먼지 ─────
     · 자료: Open-Meteo 대기질 API(키 없음) — 유럽 코페르니쿠스 CAMS 예측 모델 값. 측정소 실측이 아님. 좌표만 보냄
     · 등급: 환경부 기준(㎍/㎥) 미세(PM10) 30·80·150, 초미세(PM2.5) 15·35·75
     · 1시간 자료라 30분 보관. 못 받아도 날씨는 그대로 보임 */
  var AIR = 'https://air-quality-api.open-meteo.com/v1/air-quality', airCache = {};
  var GR = ['좋음', '보통', '나쁨', '매우 나쁨'];
  function num(v) { return v != null && !isNaN(v); }
  function grade(v, lim) { if (!num(v)) return -1; v = Math.round(v); return v <= lim[0] ? 0 : v <= lim[1] ? 1 : v <= lim[2] ? 2 : 3; }
  function g10(v) { return grade(v, [30, 80, 150]); }
  function g25(v) { return grade(v, [15, 35, 75]); }
  function gAll(a, b) { return Math.max(g10(a), g25(b)); }   /* 둘 중 나쁜 쪽, 둘 다 없으면 -1 */
  function loadModel(lat, lng, force) {
    var k = Math.round(lat / CELL) + '_' + Math.round(lng / CELL), c = airCache[k];
    if (c && !force && Date.now() - c.at < 2 * TTL) return Promise.resolve(c.d);
    return fetch(AIR + '?latitude=' + lat.toFixed(3) + '&longitude=' + lng.toFixed(3) + '&current=pm10,pm2_5&hourly=pm10,pm2_5&forecast_days=5&timezone=Asia%2FSeoul')
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); }).then(function (d) {
        if (!d || !d.current || !d.hourly || !d.hourly.time) throw new Error('data');
        var a = { p10: d.current.pm10, p25: d.current.pm2_5, h: {}, day: {} }, sum = {};
        d.hourly.time.forEach(function (t, i) {
          var x = d.hourly.pm10[i], y = d.hourly.pm2_5[i], q = t.slice(0, 10);
          a.h[t.slice(0, 13)] = [x, y];
          if (num(x) && num(y)) { var z = sum[q] || (sum[q] = [0, 0, 0]); z[0] += x; z[1] += y; z[2]++; }
        });
        /* 하루 평균: 12시간 넘게 있을 때만 */
        Object.keys(sum).forEach(function (q) { var z = sum[q]; if (z[2] >= 12) a.day[q] = [z[0] / z[2], z[1] / z[2]]; });
        airCache[k] = { at: Date.now(), d: a };
        return a;
      });
  }
  /* ───── v8.0 미세먼지 실측값 (에어코리아) ─────
     · GitHub Actions(.github/workflows/odigo-weather.yml)가 1시간에 2번 전국 측정소 값을 air 가지의 air.json 으로 저장 → 앱은 그 파일만 읽음(키·좌표를 보내지 않음)
     · 가까운 측정소: 도시·교외·국가배경 측정소만(도로변·항만은 그 자리 값이라 뺌), 40km 안, 3시간 안에 잰 값. PM10·PM2.5를 따로 골라 한쪽이 점검 중이면 다음 측정소
     · 없으면 예측 모델 값을 쓰고 화면에 「예측」으로 표시. 시간별·5일 예보는 언제나 예측 모델 */
  var REAL_KM = 40, REAL_H = 3;
  function loadReal() { return live('air.json', 10).then(function (d) { return d && Array.isArray(d.s) ? d : null; }); }
  function kstMs(t) { return Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10), +t.slice(11, 13)) - 9 * 3600e3; }   /* '2026-12-25 24' = 다음 날 0시 */
  function km(a, b, c, d) { var r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2); return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y)); }
  function nearest(d, lat, lng, i) {
    var best = null;
    d.s.forEach(function (s) {
      if (s[7] > 2 || !num(s[i])) return;
      var at = kstMs(s[6]); if (Date.now() - at > REAL_H * 3600e3 + 30 * 60000) return;
      var k = km(lat, lng, s[2], s[3]); if (k <= REAL_KM && (!best || k < best.km)) best = { name: s[0], sido: s[1], km: k, at: at, v: s[i] };
    });
    return best;
  }
  function loadAir(lat, lng, force) {
    return Promise.all([loadModel(lat, lng, force).catch(function () { return null; }), loadReal()]).then(function (x) {
      var m = x[0], a = m ? { p10: m.p10, p25: m.p25, h: m.h, day: m.day } : { p10: null, p25: null, h: {}, day: {} };
      if (x[1]) { a.r10 = nearest(x[1], lat, lng, 4); a.r25 = nearest(x[1], lat, lng, 5); if (a.r10) a.p10 = a.r10.v; if (a.r25) a.p25 = a.r25.v; }
      if (!m && !a.r10 && !a.r25) throw new Error('air');
      return a;
    });
  }
  function staTxt(r) { return esc(r.name) + ' 측정소 (' + esc(r.sido) + ' · ' + (r.km < 10 ? Math.round(r.km * 10) / 10 : Math.round(r.km)) + 'km) · ' + new Date(r.at + 9 * 3600e3).getUTCHours() + '시'; }
  function realNote(a) {
    var x = a.r10, y = a.r25, M = '예측 모델 값';
    if (!x && !y) return '가까운 측정소의 최근 값이 없어 ' + M + '을 보여 줍니다.';
    if (x && y && x.name === y.name) return '📍 실측 · ' + staTxt(x);
    return '미세먼지: ' + (x ? '📍 실측 · ' + staTxt(x) : num(a.p10) ? M : '값 없음') + '<br>초미세먼지: ' + (y ? '📍 실측 · ' + staTxt(y) : num(a.p25) ? M : '값 없음');
  }
  function airTag(g) { return g < 0 ? '' : '<i class="wx-t aq' + g + '">먼지 ' + GR[g] + '</i>'; }
  function airBox(nm, sub, v, g) {
    return '<div class="wx-aq"><small>' + nm + ' <span>' + sub + '</span></small><b>' + r0(v) + '</b><small>㎍/㎥</small>' + (g < 0 ? '' : '<i class="wx-t aq' + g + '">' + GR[g] + '</i>') + '</div>';
  }
  /* 날씨 창의 빈자리(지금·시간별·일별)를 채움 — 창을 다시 그리지 않음 */
  function fillAir(el, a) {
    var box = el.querySelector('#wxAir'); if (!box) return;
    if (!a) { box.innerHTML = '<p class="muted">미세먼지를 불러오지 못했습니다.</p>'; return; }
    var g = gAll(a.p10, a.p25);
    box.innerHTML = '<div class="wx-aqs">' + airBox('미세먼지', 'PM10', a.p10, g10(a.p10)) + airBox('초미세먼지', 'PM2.5', a.p25, g25(a.p25)) + '</div><p class="muted sm" id="wxSta">' + realNote(a) + '</p>' +
      (g >= 2 ? '<div class="wx-warn">😷 미세먼지 ' + GR[g] + '. 야외 조사 때 보건용 마스크(KF80 이상)를 쓰세요.</div>' : '');
    el.querySelectorAll('[data-ah]').forEach(function (x) { var v = a.h[x.getAttribute('data-ah')], q = v ? gAll(v[0], v[1]) : -1; if (q >= 0) { x.className = 'wx-t aq' + q; x.textContent = q === 3 ? '매우' : GR[q]; } });
    el.querySelectorAll('[data-ad]').forEach(function (x) { var v = a.day[x.getAttribute('data-ad')]; if (v) x.innerHTML = '미세 <i class="wx-t aq' + g10(v[0]) + '">' + GR[g10(v[0])] + '</i> 초미세 <i class="wx-t aq' + g25(v[1]) + '">' + GR[g25(v[1])] + '</i>'; });
  }

  /* 위치: GPS(10분 안 값 허용) → 안 되면 지도 가운데 */
  function where() {
    return new Promise(function (res) {
      var m = A() && A().map, c = m ? m.getCenter() : null, fb = c ? { lat: c.lat, lng: c.lng, gps: false } : null;
      if (!navigator.geolocation) { res(fb); return; }
      var done = false, t = setTimeout(function () { if (!done) { done = true; res(fb); } }, 8000);
      navigator.geolocation.getCurrentPosition(function (p) { if (done) return; done = true; clearTimeout(t); res({ lat: p.coords.latitude, lng: p.coords.longitude, gps: true }); },
        function () { if (done) return; done = true; clearTimeout(t); res(fb); }, { enableHighAccuracy: false, maximumAge: 600000, timeout: 7000 });
    });
  }

  function chipHtml(d) {
    var c = d.current, dl = d.daily, w = wx(c.weather_code, c.is_day), tags = [];
    if (isSnow(c.weather_code)) tags.push('<i class="wx-t sn">눈</i>');
    else if (isRain(c.weather_code) || (c.precipitation || 0) > 0) tags.push('<i class="wx-t rn">비</i>');
    if (windy(c.wind_speed_10m, c.wind_gusts_10m)) tags.push('<i class="wx-t wd">강풍</i>');
    /* 앞으로 6시간 안에 비·눈 확률 60% 이상이면 미리 표시 */
    if (!tags.length) {
      var h = d.hourly, i0 = nowIdx(h), soon = null;
      for (var i = i0 + 1; i < Math.min(h.time.length, i0 + 7); i++) if ((h.precipitation_probability[i] || 0) >= 60) { soon = i - i0; break; }
      if (soon) tags.push('<i class="wx-t rn">' + soon + '시간 뒤 ' + (isSnow(h.weather_code[i0 + soon]) ? '눈' : '비') + '</i>');
    }
    return '<span class="wx-i">' + w[0] + '</span><b>' + r0(c.temperature_2m) + '°</b>' +
      '<small><em class="hi">' + r0(dl.temperature_2m_max[0]) + '°</em>/<em class="lo">' + r0(dl.temperature_2m_min[0]) + '°</em></small>' + pwnTag(d.pwn) + tags.join('') + (d.air ? airTag(gAll(d.air.p10, d.air.p25)) : '');
  }
  function nowIdx(h) {
    var now = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 13);
    for (var i = 0; i < h.time.length; i++) if (h.time[i].slice(0, 13) === now) return i;
    return 0;
  }

  function ensureChip() {
    if (chip) return chip;
    chip = document.createElement('button');
    chip.type = 'button'; chip.id = 'wxChip'; chip.className = 'wx-chip'; chip.title = '날씨 (누르면 시간별·7일 예보)';
    chip.innerHTML = '<span class="wx-i">🌡️</span><small>날씨…</small>';
    chip.addEventListener('click', function () { openSheet(cur ? { lat: cur.lat, lng: cur.lng, gps: cur.gps } : null); });
    document.body.appendChild(chip);
    return chip;
  }
  function refresh(force) {
    if (busy || document.hidden) return;
    busy = true; ensureChip();
    where().then(function (p) {
      if (!p) throw new Error('nopos');
      return load(p.lat, p.lng, force).then(function (d) { cur = { lat: p.lat, lng: p.lng, gps: p.gps, d: d }; chip.innerHTML = chipHtml(d); chip.classList.toggle('mc', !p.gps); chip.title = (p.gps ? '현재 위치' : '지도 가운데') + ' 날씨 · 누르면 자세히';
        pwn(p.lat, p.lng).then(function (w) { d.pwn = w; if (cur && cur.d === d) chip.innerHTML = chipHtml(d); });
        loadAir(p.lat, p.lng, force).then(function (a) { d.air = a; if (cur && cur.d === d) chip.innerHTML = chipHtml(d); }, function () {}); });
    }).catch(function () { if (!cur) chip.innerHTML = '<span class="wx-i">🌡️</span><small>날씨 —</small>'; })
      .then(function () { busy = false; });
  }

  /* ───── 날씨 창 ───── */
  function openSheet(p) {
    var app = A();
    var body = app.openSheet('🌤️ 날씨', '<div id="wxBody"><p class="muted">날씨를 불러오는 중…</p></div>');
    (p ? Promise.resolve(p) : where()).then(function (pos) {
      if (!pos) throw new Error('nopos');
      return load(pos.lat, pos.lng).then(function (d) { render(body, pos, d); });
    }).catch(function () {
      var el = body.querySelector('#wxBody'); if (el) el.innerHTML = '<p class="muted">날씨를 불러오지 못했습니다 (인터넷 확인).</p>';
    });
  }
  function render(body, pos, d) {
    var el = body.querySelector('#wxBody'); if (!el) return;
    var c = d.current, h = d.hourly, dl = d.daily, w = wx(c.weather_code, c.is_day), i0 = nowIdx(h);
    var warn = [];
    if (windy(c.wind_speed_10m, c.wind_gusts_10m)) warn.push('💨 바람이 강합니다 (순간 ' + r1(c.wind_gusts_10m) + 'm/s). 운전·사다리 작업 조심.');
    if ((dl.snowfall_sum[0] || 0) > 0) warn.push('❄️ 오늘 눈 ' + r1(dl.snowfall_sum[0]) + 'cm 예상. 빙판길 조심.');
    else if ((c.temperature_2m || 0) <= 0 && ((dl.precipitation_sum[0] || 0) > 0)) warn.push('🧊 영하에 비·눈 예보. 다리 위·그늘 빙판 조심.');
    if ((dl.temperature_2m_max[0] || 0) >= 33) warn.push('🥵 낮 최고 ' + r0(dl.temperature_2m_max[0]) + '°. 한낮 현장 조사는 쉬어 가며.');
    if ((dl.temperature_2m_min[0] || 0) <= -10) warn.push('🥶 아침 최저 ' + r0(dl.temperature_2m_min[0]) + '°. 한파 대비.');
    /* 시간별: 지금부터 36시간 */
    var hrs = '';
    for (var i = i0; i < Math.min(h.time.length, i0 + 36); i++) {
      var hw = wx(h.weather_code[i], h.is_day[i]), t = h.time[i], hh = +t.slice(11, 13), pp = h.precipitation_probability[i];
      hrs += '<div class="wx-h' + (hh === 0 ? ' d0' : '') + '"><small>' + (i === i0 ? '지금' : (hh === 0 ? (+t.slice(5, 7)) + '/' + (+t.slice(8, 10)) : hh + '시')) + '</small>' +
        '<span>' + hw[0] + '</span><b>' + r0(h.temperature_2m[i]) + '°</b>' +
        '<em class="' + (pp >= 60 ? 'p hi' : pp >= 30 ? 'p' : 'p lo') + '">' + (pp == null ? '' : '☂' + pp + '%') + '</em>' +
        (windy(h.wind_speed_10m[i], h.wind_gusts_10m[i]) ? '<em class="w">💨' + r0(h.wind_gusts_10m[i]) + '</em>' : '') + '<i data-ah="' + t.slice(0, 13) + '"></i></div>';
    }
    var days = dl.time.map(function (t, k) {
      var dw = wx(dl.weather_code[k], 1), wd = '일월화수목금토'.charAt(new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10))).getUTCDay());
      var nm = k === 0 ? '오늘' : k === 1 ? '내일' : (+t.slice(5, 7)) + '/' + (+t.slice(8, 10)) + ' (' + wd + ')';
      var ex = [];
      if ((dl.snowfall_sum[k] || 0) > 0) ex.push('눈 ' + r1(dl.snowfall_sum[k]) + 'cm');
      else if ((dl.precipitation_sum[k] || 0) >= 0.5) ex.push('비 ' + r1(dl.precipitation_sum[k]) + 'mm');
      if (windy(dl.wind_speed_10m_max[k], dl.wind_gusts_10m_max[k])) ex.push('강풍 ' + r0(dl.wind_gusts_10m_max[k]) + 'm/s');
      return '<div class="wx-d"><b>' + nm + (d.kma && d.kma.src && !d.kma.src[t] ? '<sup>*</sup>' : '') + '</b><span>' + dw[0] + ' ' + dw[1] + '</span><em>☂' + r0(dl.precipitation_probability_max[k]) + '%</em>' +
        '<i><em class="lo">' + r0(dl.temperature_2m_min[k]) + '°</em> / <em class="hi">' + r0(dl.temperature_2m_max[k]) + '°</em></i>' +
        (ex.length ? '<small>' + ex.join(' · ') + '</small>' : '') + '<div class="wx-da" data-ad="' + t + '"></div></div>';
    }).join('');
    el.innerHTML =
      /* v6.9 주소 옆에 🗺️ 지도 가운데 · 📍 현재 위치 · ↻ 새로 고침 (아이콘 버튼, 예전엔 창 아래쪽) */
      '<div class="wx-top"><p class="wx-where" id="wxWhere">' + (pos.name ? '🏁 ' + esc(pos.name) : pos.gps ? '📍 현재 위치' : '🗺️ 지도 가운데') + ' <small class="muted">(' + pos.lat.toFixed(3) + ', ' + pos.lng.toFixed(3) + ')</small></p>' +
        '<span class="wx-ibs"><button type="button" class="wx-ib" id="wxMc" title="지도 가운데 날씨" aria-label="지도 가운데 날씨">🗺️</button>' +
        '<button type="button" class="wx-ib" id="wxMe" title="현재 위치 날씨" aria-label="현재 위치 날씨">📍</button>' +
        '<button type="button" class="wx-ib" id="wxRe" title="새로 고침" aria-label="새로 고침">↻</button></span></div>' +
      '<div id="wxPwn"></div>' +
      '<div class="wx-now"><span class="wx-big">' + w[0] + '</span><div><b class="wx-tmp">' + r0(c.temperature_2m) + '°</b> <span>' + w[1] + '</span>' +
        '<div class="wx-hl">최고 <em class="hi">' + r0(dl.temperature_2m_max[0]) + '°</em> · 최저 <em class="lo">' + r0(dl.temperature_2m_min[0]) + '°</em> · 체감 ' + r0(c.apparent_temperature) + '°</div></div></div>' +
      '<table class="kv wx-kv"><tr><th>바람</th><td>' + dirKo(c.wind_direction_10m) + ' ' + r1(c.wind_speed_10m) + 'm/s <small class="muted">(순간 ' + r1(c.wind_gusts_10m) + ')</small></td></tr>' +
        '<tr><th>습도</th><td>' + r0(c.relative_humidity_2m) + '%</td></tr><tr><th>구름</th><td>' + r0(c.cloud_cover) + '%</td></tr>' +
        '<tr><th>강수</th><td>' + r1(c.precipitation) + 'mm <small class="muted">' + (d.kma && d.kma.now ? '(이 시각 1시간)' : '(지금 15분)') + '</small></td></tr>' +
        '<tr><th>해</th><td>' + String(dl.sunrise[0] || '').slice(11, 16) + ' 뜸 · ' + String(dl.sunset[0] || '').slice(11, 16) + ' 짐</td></tr></table>' +
      (d.kma && d.kma.b ? '<p class="muted sm" id="wxKma">기상청 단기예보 · ' + esc(d.kma.name) + ' (' + (d.kma.km < 10 ? Math.round(d.kma.km * 10) / 10 : Math.round(d.kma.km)) + 'km) · ' + fcTxt(d.kma.b) + ' 발표</p>' : '<p class="muted sm" id="wxKma">기상청 예보를 받지 못해 Open-Meteo 예보를 보여 줍니다.</p>') +
      '<h4 class="pi-h">미세먼지 <small class="muted">(지금)</small></h4><div id="wxAir"><p class="muted">미세먼지를 불러오는 중…</p></div>' +
      (warn.length ? '<div class="wx-warn">' + warn.map(esc).join('<br>') + '</div>' : '') +
      '<h4 class="pi-h">시간별 <small class="muted">(옆으로 밀기 · ☂ 비 올 확률 · 맨 아래 미세먼지 예측)</small></h4><div class="wx-hrs">' + hrs + '</div>' +
      '<h4 class="pi-h">7일 예보 <small class="muted">(미세먼지는 5일까지 · 하루 평균 · 예측)</small></h4><div class="wx-days">' + days + '</div>' + (d.kma ? '<p class="muted sm">하늘·비 확률은 기상청 단기·중기예보. 중기예보 날의 기온·강수량과 * 표시한 날은 Open-Meteo.</p>' : '') +
      (d.kma && d.kma.mid && d.kma.mid.txt[d.kma.name.split(' ')[0]] ? '<details class="wx-all"><summary>📆 기상청 중기전망 (' + fcTxt(d.kma.mid.fc) + ' 발표)</summary><p>' + esc(d.kma.mid.txt[d.kma.name.split(' ')[0]]).replace(/\r?\n/g, '<br>') + '</p></details>' : '') +
      /* v6.9 장기 예보: 누를 때만 받음 (8~16일 일별 + 3개월 주별 경향) */
      '<button type="button" class="btn full wx-longb" id="wxLong">📅 장기 예보 보기 (16일 · 3개월)</button><div id="wxLongOut"></div>' +
      '<h4 class="pi-h">기상청·에어코리아 바로가기</h4><div class="row">' +
        '<button class="btn sm" data-wl="https://www.weather.go.kr/w/image/sat/gk2a.do">🛰️ 위성 영상</button>' +
        '<button class="btn sm" data-wl="https://www.weather.go.kr/w/image/radar.do">📡 레이더(비구름)</button>' +
        '<button class="btn sm" data-wl="https://www.weather.go.kr/w/special-report/overall.do">⚠️ 특보</button>' +
        '<button class="btn sm" data-wl="https://www.weather.go.kr/w/weather/forecast/mid-term.do">📆 중기예보</button>' +
        '<button class="btn sm" data-wl="https://www.airkorea.or.kr/">😷 에어코리아(측정값)</button></div>' +
      '<div class="src">예보·특보 자료: 기상청(공공데이터포털), Open-Meteo(여러 기관 수치예보 모델 종합) · 가까운 예보 칸의 값이라 이 자리와 다를 수 있음 · 미세먼지 실측: 한국환경공단 에어코리아(확정 전 자료) · 미세먼지 예측: 유럽 코페르니쿠스(CAMS) 모델(Open-Meteo 제공)이라 실측과 다를 수 있음 · ' + new Date(Date.now()).toTimeString().slice(0, 5) + ' 조회</div>';
    pwn(pos.lat, pos.lng).then(function (w) { d.pwn = w; if (el.isConnected) fillPwn(el, w); if (cur && cur.d === d && chip) chip.innerHTML = chipHtml(d); });
    loadAir(pos.lat, pos.lng, pos.fresh).then(function (a) { d.air = a; if (el.isConnected) fillAir(el, a); if (cur && cur.d === d && chip) chip.innerHTML = chipHtml(d); }, function () { fillAir(el, null); });
    if (app0() && !pos.name) app0().reverseGeocode(pos.lat, pos.lng).then(function (a) { var x = body.querySelector('#wxWhere'); if (a && x) x.innerHTML = (pos.gps ? '📍 ' : '🗺️ ') + esc(a) + ' <small class="muted">' + (pos.gps ? '현재 위치' : '지도 가운데') + '</small>'; }, function () {});
    body.querySelector('#wxMc').addEventListener('click', function () { var m = A().map.getCenter(); openSheet({ lat: m.lat, lng: m.lng, gps: false }); });
    body.querySelector('#wxMe').addEventListener('click', function () { el.innerHTML = '<p class="muted">현재 위치 확인 중…</p>'; where().then(function (p2) { if (p2) load(p2.lat, p2.lng).then(function (d2) { render(body, p2, d2); }); }); });
    body.querySelector('#wxRe').addEventListener('click', function () { el.innerHTML = '<p class="muted">새로 받는 중…</p>'; load(pos.lat, pos.lng, true).then(function (d2) { pos.fresh = true; render(body, pos, d2); pos.fresh = false; if (pos.gps) { cur = { lat: pos.lat, lng: pos.lng, gps: true, d: d2 }; if (chip) chip.innerHTML = chipHtml(d2); } }); });
    var lb = body.querySelector('#wxLong');
    lb.addEventListener('click', function () {
      var out = body.querySelector('#wxLongOut');
      if (lb.dataset.open) { out.innerHTML = ''; delete lb.dataset.open; lb.textContent = '📅 장기 예보 보기 (16일 · 3개월)'; return; }
      lb.dataset.open = '1'; lb.textContent = '📅 장기 예보 접기';
      out.innerHTML = '<p class="muted">장기 예보를 받는 중… (3개월 자료는 몇 초 걸림)</p>';
      loadLong(pos.lat, pos.lng).then(function (L) { if (lb.dataset.open) out.innerHTML = longHtml(L); },
        function () { out.innerHTML = '<p class="muted">장기 예보를 불러오지 못했습니다 (인터넷 확인).</p>'; });
    });
    body.querySelectorAll('[data-wl]').forEach(function (b) { b.addEventListener('click', function () { window.open(b.getAttribute('data-wl'), '_blank', 'noopener'); }); });
  }
  function app0() { return A() && A().reverseGeocode ? A() : null; }

  function start() {
    if (!A() || !A().map) { setTimeout(start, 500); return; }
    ensureChip();
    setTimeout(function () { refresh(false); }, 1500);   /* 지도·위치가 먼저 뜬 뒤 */
    clearInterval(timer); timer = setInterval(function () { refresh(false); }, TTL);
    document.addEventListener('visibilitychange', function () { if (!document.hidden && (!cur || Date.now() - (cache[Math.round(cur.lat / CELL) + '_' + Math.round(cur.lng / CELL)] || { at: 0 }).at > TTL)) refresh(false); });
  }
  /* ───── v6.9 장기 예보 ─────
     · 8~16일: Open-Meteo 예보(16일) 일별
     · 17일~3개월: Open-Meteo 계절 예보(ECMWF SEAS5, 51개 앙상블) → 주별 평균 최고·최저, 강수량 합, 비 오는 날 수(1mm 넘는 날, 앙상블 평균)
     · 같은 곳(약 5km 칸) 6시간 보관 */
  var longCache = {};
  function loadLong(lat, lng) {
    var k = Math.round(lat / CELL) + '_' + Math.round(lng / CELL), c = longCache[k];
    if (c && Date.now() - c.at < 6 * 3600e3) return Promise.resolve(c.d);
    var ll = '?latitude=' + lat.toFixed(3) + '&longitude=' + lng.toFixed(3) + '&timezone=Asia%2FSeoul';
    var a = fetch(API + ll + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum,precipitation_probability_max,wind_gusts_10m_max&forecast_days=16&wind_speed_unit=ms')
      .then(function (r) { if (!r.ok) throw 0; return r.json(); });
    var b = fetch('https://seasonal-api.open-meteo.com/v1/seasonal' + ll + '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&forecast_days=92')
      .then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function () { return null; });   /* 3개월은 실패해도 16일은 보여 줌 */
    return Promise.all([a, b]).then(function (x) { var d = { f: x[0].daily, s: x[1] && x[1].daily }; longCache[k] = { at: Date.now(), d: d }; return d; });
  }
  function memMean(dl, base, i) {
    var sum = 0, n = 0;
    Object.keys(dl).forEach(function (key) { if (key === base || key.indexOf(base + '_member') === 0) { var v = dl[key][i]; if (v != null && !isNaN(v)) { sum += v; n++; } } });
    return n ? sum / n : null;
  }
  function wetDays(dl, from, to) {   /* 앙상블 멤버마다 1mm 넘는 날 수 → 평균 */
    var keys = Object.keys(dl).filter(function (key) { return key === 'precipitation_sum' || key.indexOf('precipitation_sum_member') === 0; }), tot = 0, n = 0;
    keys.forEach(function (key) { var c = 0, ok = false; for (var i = from; i < to; i++) { var v = dl[key][i]; if (v != null) { ok = true; if (v >= 1) c++; } } if (ok) { tot += c; n++; } });
    return n ? tot / n : null;
  }
  function md(t) { return (+t.slice(5, 7)) + '/' + (+t.slice(8, 10)); }
  function wdKo(t) { return '일월화수목금토'.charAt(new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10))).getUTCDay()); }
  function longHtml(L) {
    var f = L.f, out = '<h4 class="pi-h">8~16일 <small class="muted">(일별 · 멀수록 덜 정확)</small></h4><div class="wx-days">';
    for (var k = 7; k < f.time.length; k++) {
      if (f.temperature_2m_max[k] == null) continue;
      var w = wx(f.weather_code[k], 1), ex = [];
      if ((f.snowfall_sum[k] || 0) > 0) ex.push('눈 ' + r1(f.snowfall_sum[k]) + 'cm'); else if ((f.precipitation_sum[k] || 0) >= 0.5) ex.push('비 ' + r1(f.precipitation_sum[k]) + 'mm');
      if ((f.wind_gusts_10m_max[k] || 0) >= 14) ex.push('강풍 ' + r0(f.wind_gusts_10m_max[k]) + 'm/s');
      out += '<div class="wx-d"><b>' + md(f.time[k]) + ' (' + wdKo(f.time[k]) + ')</b><span>' + w[0] + ' ' + w[1] + '</span><em>☂' + r0(f.precipitation_probability_max[k]) + '%</em>' +
        '<i><em class="lo">' + r0(f.temperature_2m_min[k]) + '°</em> / <em class="hi">' + r0(f.temperature_2m_max[k]) + '°</em></i>' + (ex.length ? '<small>' + ex.join(' · ') + '</small>' : '') + '</div>';
    }
    out += '</div>';
    var s = L.s;
    if (!s || !s.time) return out + '<p class="muted">3개월 경향은 지금 불러오지 못했습니다.</p>';
    /* 17일째부터 7일씩 묶음 */
    var start = Math.max(0, s.time.indexOf(f.time[f.time.length - 1]) + 1); if (start <= 0) start = 16;
    out += '<h4 class="pi-h">3개월 경향 <small class="muted">(주별 평균 · 계절 예보)</small></h4><div class="wx-wk"><div class="wx-wr wx-wh"><b>기간</b><span>최저 / 최고</span><span>비 오는 날</span><span>강수량</span></div>';
    for (var i = start; i + 4 <= s.time.length; i += 7) {
      var e = Math.min(s.time.length, i + 7), hi = 0, lo = 0, pr = 0, n = 0;
      for (var j = i; j < e; j++) { var a = memMean(s, 'temperature_2m_max', j), b = memMean(s, 'temperature_2m_min', j), p = memMean(s, 'precipitation_sum', j); if (a != null && b != null) { hi += a; lo += b; pr += p || 0; n++; } }
      if (!n) continue;
      var wd = wetDays(s, i, e);
      out += '<div class="wx-wr"><b>' + md(s.time[i]) + '~' + md(s.time[e - 1]) + '</b><span><em class="lo">' + r0(lo / n) + '°</em> / <em class="hi">' + r0(hi / n) + '°</em></span>' +
        '<span>' + (wd == null ? '—' : (Math.round(wd * 10) / 10) + '일') + '</span><span>' + r0(pr) + 'mm</span></div>';
    }
    out += '</div><p class="pi-note">3개월 경향은 유럽중기예보센터(ECMWF) 계절 예보 51개 결과의 평균입니다. 날짜별 날씨가 아니라 「평년보다 춥다·비가 많다」 같은 경향만 참고하세요. 공식 장기예보(1개월·3개월 전망)는 기상청 날씨누리에서 확인하세요.</p>';
    return out;
  }

  /* v6.8 출장 가는 곳 날씨: 짧은 한 줄(조사구 카드·길찾기·출장 창) — at(밀리초)이 있으면 그 시각(도착 예정) 날씨 */
  function brief(lat, lng, at) {
    return Promise.all([load(+lat, +lng), Promise.race([loadAir(+lat, +lng).catch(function () { return null; }), new Promise(function (r) { setTimeout(r, 4000); })]), Promise.race([pwn(+lat, +lng), new Promise(function (r) { setTimeout(r, 4000); })])]   /* 미세먼지·특보는 4초까지만 기다림 */
    ).then(function (x) {
      var d = x[0], air = x[1], h = d.hourly, dl = d.daily, i = nowIdx(h), k = 0;
      if (at) {
        var key = new Date(at + 9 * 3600e3).toISOString().slice(0, 13);
        for (var j = 0; j < h.time.length; j++) if (h.time[j].slice(0, 13) === key) { i = j; break; }
        k = Math.max(0, dl.time.indexOf(h.time[i].slice(0, 10)));
      }
      var c = at ? { t: h.temperature_2m[i], code: h.weather_code[i], day: h.is_day[i], ws: h.wind_speed_10m[i], wg: h.wind_gusts_10m[i] }
        : { t: d.current.temperature_2m, code: d.current.weather_code, day: d.current.is_day, ws: d.current.wind_speed_10m, wg: d.current.wind_gusts_10m };
      /* 비 확률: 그 시각부터 3시간 중 가장 높은 값 */
      var pp = 0; for (var q = i; q < Math.min(h.time.length, i + 3); q++) pp = Math.max(pp, h.precipitation_probability[q] || 0);
      var w = wx(c.code, c.day), tags = [];
      if (isSnow(c.code)) tags.push('<i class="wx-t sn">눈</i>'); else if (isRain(c.code) || pp >= 60) tags.push('<i class="wx-t rn">비 ' + pp + '%</i>');
      if (windy(c.ws, c.wg)) tags.push('<i class="wx-t wd">강풍 ' + r0(c.wg) + 'm/s</i>');
      if (x[2] && (!at || at - Date.now() < 6 * 3600e3)) tags.unshift(pwnTag(x[2]));   /* 한참 뒤 도착이면 지금 특보는 붙이지 않음 */
      if (air) { var av = at ? air.h[h.time[i].slice(0, 13)] : [air.p10, air.p25]; if (av) tags.push(airTag(gAll(av[0], av[1]))); }
      return '<span class="wx-i">' + w[0] + '</span><b>' + r0(c.t) + '°</b> ' + w[1] +
        ' <small>최고 <em class="hi">' + r0(dl.temperature_2m_max[k]) + '°</em> 최저 <em class="lo">' + r0(dl.temperature_2m_min[k]) + '°</em> ☂' + pp + '%</small> ' + tags.join('');
    });
  }
  /* 한 줄 날씨를 el에 채우고, 누르면 그곳 날씨 창 */
  function fill(el, lat, lng, name, at, label) {
    if (!el || !isFinite(lat) || !isFinite(lng)) return;
    el.classList.add('wx-line'); el.innerHTML = '<small class="muted">' + esc(label || '🌤 날씨') + ' 불러오는 중…</small>';
    brief(lat, lng, at).then(function (h) { el.innerHTML = '<span class="wx-lb">' + esc(label || '🌤 날씨') + '</span>' + h + '<span class="wx-more">›</span>'; },
      function () { el.innerHTML = '<small class="muted">날씨를 불러오지 못했습니다</small>'; });
    el.onclick = function () { openSheet({ lat: +lat, lng: +lng, gps: false, name: name || '' }); };
  }
  window.OdigoWeather = { _pwnParse: pwnParse, _load: load, open: function () { openSheet(cur ? { lat: cur.lat, lng: cur.lng, gps: cur.gps } : null); },
    openAt: function (lat, lng, name) { openSheet({ lat: +lat, lng: +lng, gps: false, name: name || '' }); }, brief: brief, fill: fill, refresh: refresh, wx: wx };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
