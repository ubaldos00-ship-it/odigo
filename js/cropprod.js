/* 어디고 v7.8 — 농작물생산량 조사표 양식 (업무: 생산량, 한 해 = 한 건)
   · 원문: 2025년 농작물생산조사 조사표.pdf (논벼·밭벼·감자·마늘양파·가을배추무·콩 = 실측, 농작물생산량 청취 = 7작물)
   · 산식·조사시기·건조율: 2025년 농작물생산조사 지침서 8·34·38·46·49·55·59·60·63·64·66·67·131쪽. 텐아르 실측·청취 계산기와 같은 식
   · 조사표의 검산계(입력 확인용 합계)는 넣지 않음. 난수 재료추출은 텐아르 계산기를 씀
   · 저장: survey.js 와 같은 자리(OdigoStore.surveyPut, 기록별 암호화)
   · body = { crop, v:{칸:값}, rows:{harv,ship,past}, noharv, base:{farmer}, note, harvestDue, period }. A·B 표본구역 칸은 키 끝에 A·B */
(function () {
  'use strict';
  var SV = window.OdigoSurvey; if (!SV || !SV.register) return;
  function A() { return window.OdigoApp; }
  function S() { return window.OdigoStore; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v) { if (v === '' || v == null) return null; var n = Number(String(v).replace(/,/g, '')); return isFinite(n) ? n : NaN; }
  function ok(v) { return v != null && !isNaN(v); }
  function rd(v, d) { var p = Math.pow(10, d || 0); return Math.round(v * p + 1e-9) / p; }
  function fmt(v, d) { return ok(v) ? rd(v, d == null ? 2 : d).toLocaleString('ko-KR') : '–'; }
  function op(t) { return t.split('/').map(function (x) { var m = /^(.*) (\S+)$/.exec(x.trim()); return [m[2], m[1] + '(' + m[2] + ')']; }); }

  /* ───── 작물 ───── code = 조사표 작물부호, when = 수확시기, due = 보고기일(지방청→본청) */
  var CROP = {
    '논벼': { type: 'rice', code: '11126', when: '예상량 9월 중순, 생산량 9월 중순~10월 하순', due: '예상량 9월 22일, 생산량 10월 30일' },
    '밭벼': { type: 'upland', code: '11207', when: '예상량 9월 중순, 생산량 9월 중순~10월 하순', due: '예상량 9월 22일, 생산량 10월 30일' },
    '봄감자': { type: 'potato', code: '15211', when: '4월 중순~8월 하순', due: '8월 21일' },
    '고랭지감자': { type: 'potato', code: '15229', when: '8월 하순~10월 하순', due: '10월 30일' },
    '마늘': { type: 'bulb', code: '24200', when: '5월 상순~6월 하순', due: '7월 10일', kinds: op('한지형 1/난지형 2') },
    '양파': { type: 'bulb', code: '24300', when: '5월 상순~6월 하순', due: '7월 10일', kinds: op('조생종 1/중만생종 2') },
    '가을배추': { type: 'cabbage', code: '21130', when: '10월 중순~12월 상순', due: '12월 4일' },
    '가을무': { type: 'radish', code: '23132', when: '10월 중순~12월 상순', due: '12월 4일' },
    '콩': { type: 'bean', code: '13129', when: '8월 하순~11월 하순', due: '12월 2일' },
    '겉보리': { type: 'hear', code: '12106', when: '6월 중순~7월 상순', due: '7월 10일' },
    '쌀보리': { type: 'hear', code: '12301', when: '6월 중순~7월 상순', due: '7월 10일' },
    '맥주보리': { type: 'hear', code: '12203', when: '6월 중순~7월 상순', due: '7월 10일' },
    '참깨': { type: 'hear', code: '31330', when: '7월 하순~10월 하순', due: '11월 6일' },
    '고추': { type: 'hear', code: '24121', when: '7월 상순~11월 상순', due: '11월 6일' },
    '사과': { type: 'hear', code: '41106', when: '조생종 7~9월 상순, 만생종 9~11월 하순', due: '12월 2일' },
    '배': { type: 'hear', code: '42102', when: '조생종 7~9월 상순, 만생종 9~11월 하순', due: '12월 2일' },
    '밀': { type: 'hear', code: '', when: '', due: '' }, '고구마': { type: 'hear', code: '', when: '', due: '' }
  };
  /* 핀의 작물 이름 → 조사표 작물. 「감자」는 봄·고랭지가 나뉘어 고르게 함 */
  function cropOf(s) { var c = (s.crop || '').trim(); return CROP[c] ? c : { '배추': '가을배추', '무': '가을무', '벼': '논벼', '건고추': '고추' }[c] || ''; }
  var DMG = op('정상 01/병해 02/충해 03/수해 04/한해 05/냉해 06/풍해 07/약해 08/조수해 09/습해 10/우박해 11/기타 12');
  /* 건조율 % (지침서 별첨3): [고추, 마늘, 양파] */
  var DRY = { '서울': [17.8, 68.7, 93.7], '부산': [18.8, 68.8, 93.3], '대구': [19.4, 68.1, 95.3], '인천': [17.8, 68.4, 94.6], '광주': [19.3, 67, 94.5], '대전': [19.1, 68.4, 94.5], '울산': [18.8, 67.6, 92.9], '세종': [19.1, 68.3, 94.5], '경기': [17.8, 68.7, 93.7], '강원': [18.8, 69.1, 95.4],
    '충북': [19, 65.1, 93.9], '충남': [19.1, 68.3, 94.5], '전북': [19, 67.1, 95.5], '전남': [19.3, 64.1, 93.8], '경북': [19.4, 70.6, 95.8], '경남': [18.8, 67, 93.3], '제주': [19.3, 61.4, 89.8] };
  function sidoOf(s) {
    var t = String(s.addr || '').trim().split(/\s+/)[0] || '', m = { '충청북': '충북', '충청남': '충남', '전라북': '전북', '전라남': '전남', '경상북': '경북', '경상남': '경남' }[t.slice(0, 3)] || t.slice(0, 2);
    return DRY[m] ? m : '';
  }

  /* ───── 칸 ───── F(키, 이름, 종류, {o:목록, a:자동식(g,ab), r:필수, h:자리표시, w:넓게})
     종류: int·dec·pct·sel·date·text·amt(자동 제안, 고칠 수 있음)·auto(자동만) */
  function F(k, n, t, x) { x = x || {}; x.k = k; x.n = n; x.t = t; return x; }
  function mul(a, b) { return ok(a) && ok(b) ? a * b : null; }
  function div(a, b) { return ok(a) && ok(b) && b > 0 ? a / b : null; }
  function r0(v, d) { return ok(v) ? rd(v, d || 0) : null; }
  function dm(rate) { return [F('dc', '피해명', 'sel', { o: DMG, r: 1, w: !rate })].concat(rate ? [F('dr', '피해율 (%)', 'pct')] : []); }
  var DATE = F('dt', '조사 월일', 'date', { r: 1 });
  function site(row) {   /* 표본구역 선정: row = 이랑으로 셈 */
    var u = row ? '이랑' : 'cm';
    function ax(g) { return mul(g('L'), g('ra')); }
    var f = [F('L', '가~나 ' + (row ? '전체 이랑수' : '길이 (cm)'), 'dec', { w: 1 }), F('ra', '비율 가 (A가로)', 'dec', { h: '예: 0.21' }), F('rb', '비율 나 (A세로)', 'dec'), F('rc', '비율 다 (B세로)', 'dec'), F('iv', '추출간격 (' + u + ')', 'auto', { a: function (g) { return r0(div(g('L'), 2), 1); } }),
      F('LA', 'A지점 세로 총길이 (cm)', 'dec'), F('LB', 'B지점 세로 총길이 (cm)', 'dec'),
      F('ax', 'A기점 가로 (' + u + ')', 'auto', { a: function (g) { return r0(ax(g)); } }), F('ay', 'A기점 세로 (cm)', 'auto', { a: function (g) { return r0(mul(g('LA'), g('rb'))); } }),
      F('bx', 'B기점 가로 (' + u + ')', 'auto', { a: function (g) { var x = ax(g), L = g('L'); return ok(x) ? r0(x + L / 2) : null; } }), F('by', 'B기점 세로 (cm)', 'auto', { a: function (g) { return r0(mul(g('LB'), g('rc'))); } })];
    if (row) f.push(F('wA', 'A 10이랑 평균너비 (cm)', 'dec'), F('wB', 'B 10이랑 평균너비 (cm)', 'dec'), F('lA', 'A 3㎡당 이랑길이 (cm)', 'auto', { a: function (g) { return r0(div(30000, g('wA')), 1); } }), F('lB', 'B 3㎡당 이랑길이 (cm)', 'auto', { a: function (g) { return r0(div(30000, g('wB')), 1); } }));
    return { id: 'site', t: '표본구역 선정', f: f, note: '비율은 나라통계시스템의 추출표본조회에서 확인. 1번 비율로 정할 수 없으면 2번 비율을 넣음' + (row ? '. 전체가 2이랑이면 A·B를 한 이랑씩' : '') };
  }
  function mr(x) { return Math.round(x * 2) / 2; }   /* 포기수 조견표 간격 0.5cm */
  function hills(g, ab) { var x = g('gx' + ab), y = g('gy' + ab); return ok(x) && ok(y) && mr(x) > 0 && mr(y) > 0 ? rd(10000 / (mr(x) * mr(y)), 1) : null; }
  function avg(a, b) { return ok(a) && ok(b) ? (a + b) / 2 : ok(a) ? a : ok(b) ? b : null; }
  function ears(g) { var t = 0, n = 0; for (var i = 1; i <= 10; i++) { var x = g('e' + i); if (ok(x)) { t += x; n++; } } return n ? [t, n] : null; }
  function wet(g) { var a = g('m1'), b = g('m2'); return ok(a) && ok(b) ? rd((a + b) / 2, 2) : null; }
  function milled(k, m) { return function (g) { var x = g(k), w = wet(g); return ok(x) && ok(w) ? x * m / 6 * (100 - w) / 85 : null; }; }
  var MOIST = [F('m1', '수분 1회 (%)', 'pct', { r: 1 }), F('m2', '수분 2회 (%)', 'pct', { r: 1 }), F('ms', '수분 합계 (%)', 'auto', { a: function (g) { var a = g('m1'), b = g('m2'); return ok(a) && ok(b) ? rd(a + b, 1) : null; } })];
  function riceOut(k, m, dry) { return function (g) { var b = milled(k, m)(g); return [['10a당 생산량 (백미 92.9%)', ok(b) ? b * 0.929 : null], ['현미', b], ['조곡', milled(dry, m)(g)]]; }; }
  function abOut(f) { return function (g) { return [['10a당 생산량 A', f(g, 'A')], ['10a당 생산량 B', f(g, 'B')], ['A·B 평균 (참고)', ok(f(g, 'A')) && ok(f(g, 'B')) ? (f(g, 'A') + f(g, 'B')) / 2 : null]]; }; }
  function smp(def) { return function (g, ab) { var n = g('n' + ab), k = typeof def === 'function' ? def(g, ab) : def; return ok(n) && ok(k) ? Math.min(n, k) : k; }; }
  function has(k) { return function (g, ab) { return !(g(k + ab) === 0); }; }   /* 포기수가 0이면 중량은 없어도 됨 */
  function w3(g, ab) { return g('n' + ab) === 0 ? 0 : mul(g('n' + ab), div(g('w' + ab), g('k' + ab))); }
  function third(g, ab) { return div(w3(g, ab), 3); }

  var TYPE = {
    rice: { name: '논벼 생산량 조사표', secs: [site(false),
      { id: 'est', t: '1. 예상량 조사 — 포기수', ab: 1, f: [F('gx', '포기간 가로 (cm)', 'dec'), F('gy', '포기간 세로 (cm)', 'dec'), F('hl', '1㎡당 포기수', 'amt', { a: hills, w: 1 })], note: '10포기 길이를 재어 10으로 나눔(소수 첫째 자리까지). 흩어 심은 논은 포기수를 직접 넣음' },
      { id: 'ear', t: '1. 예상량 조사 — 이삭수·낟알수 (A)', f: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (i) { return F('e' + i, i + '번 포기 이삭수', 'int'); }).concat([F('es', '이삭수 합계', 'auto', { a: function (g) { var e = ears(g); return e && e[0]; } }), F('ea', '포기당 평균 이삭수', 'auto', { a: function (g) { var e = ears(g); return e && e[0] / e[1]; } }),
        F('ef', '유효 이삭수', 'int'), F('tg', '총 낟알수', 'int'), F('cg', '완전 낟알수', 'int'), F('tw', '천립중 (백미, g)', 'dec', { h: '예: 21.5' }),
        F('ey', '10a당 예상생산량 (백미, kg)', 'amt', { w: 1, a: function (g) { var e = ears(g), h = avg(g('hlA'), g('hlB')), c = div(g('cg'), g('ef')), t = g('tw'); return e && ok(h) && ok(c) && ok(t) ? r0(h * e[0] / e[1] * c * t / 1000) : null; } })]), note: '낟알수는 이삭수가 평균에 가장 가까운 포기에서 셈. 예상생산량 = 포기수 × 평균 이삭수 × (완전낟알수 ÷ 유효이삭수) × 천립중 ÷ 1,000. 천립중은 조사표에 없는 계산용 칸' },
      { id: 'edm', t: '1. 예상량 조사 — 피해·품종', ab: 1, f: [F('ec', '피해명', 'sel', { o: DMG }), F('er', '피해율 (%)', 'pct'), F('vn', '품종명', 'text'), F('vc', '품종 부호', 'text')], note: '10% 이상 줄 것으로 보이면 5% 단위로 넣음' },
      { id: 'pl', t: '모내기', f: [F('pm', '방법', 'sel', { o: op('기계 1/손 2/직파 3') }), F('pd', '모내기 날짜', 'date')] },
      { id: 'act', t: '2. 실수확량 조사', f: [F('w6', '6㎡당 조제벼 (g)', 'dec', { r: 1 }), F('w8', '1/8 조제벼 (g)', 'amt', { a: function (g) { return r0(div(g('w6'), 8), 1); } }), F('d8', '1/8 건조벼 (g)', 'dec', { r: 1 }), F('st', '6㎡당 생볏짚 (g)', 'dec'), F('sz', '크기별 총량 (g)', 'dec'), F('bm', '1.6mm 이상 현미 (g)', 'dec', { r: 1 }),
        F('sm', '1.6mm 미만 설미 (g)', 'auto', { a: function (g) { var a = g('sz'), b = g('bm'); return ok(a) && ok(b) ? a - b : null; } })].concat(MOIST), note: '생볏짚은 지번이 빠른 1개 필지만' },
      { id: 'dmg', t: '2. 실수확량 조사 — 피해·예취', ab: 1, f: dm(1).concat([F('hc', '3㎡당 예취포기수', 'dec'), F('cl', '3줄 예취길이 (cm)', 'auto', { a: function (g, ab) { return r0(div(10000, g('gx' + ab)), 1); } })]), note: '피해율은 5% 단위' }],
      out: riceOut('bm', 8, 'd8') },
    upland: { name: '밭벼 생산량 조사표', secs: [site(true),
      { id: 'est', t: '1. 예상량 조사', f: [F('ec', '피해명', 'sel', { o: DMG }), F('ey', '10a당 예상생산량 (백미, kg)', 'int')], note: '비슷한 과거연도 자료, 생육상태, 농가·농업기술센터 의견을 보고 넣음' },
      { id: 'act', t: '2. 실수확량 조사', f: [F('w6', '6㎡당 생벼 (g)', 'dec', { r: 1 }), F('w4', '1/4 생벼 (g)', 'amt', { a: function (g) { return r0(div(g('w6'), 4), 1); } }), F('d4', '1/4 건조벼 (g)', 'dec', { r: 1 }), F('bm', '1/4 현미 1.6mm 이상 (g)', 'dec', { r: 1 })].concat(MOIST) },
      { id: 'dmg', t: '2. 실수확량 조사 — 피해', ab: 1, f: dm(1), note: '피해율은 5% 단위' }], out: riceOut('bm', 4, 'd4') },
    potato: { name: '봄감자, 고랭지감자 생산량 조사표', secs: [site(true),
      { id: 'act', t: '3㎡당 중량', ab: 1, f: [DATE, F('g1', '20g 이상 (g)', 'dec', { r: 1 }), F('g2', '20g 미만 (g)', 'dec'), F('g3', '피해 감자 (g)', 'dec')].concat(dm()), note: '10a당 생산량 = 20g 이상 ÷ 3. 캘 때 상처 난 감자는 정상으로 봄' }], out: abOut(function (g, ab) { return div(g('g1' + ab), 3); }) },
    bulb: { name: '마늘, 양파 생산량 조사표', secs: [site(true),
      { id: 'act', t: '3㎡당 포기수·생중량', ab: 1, f: [F('vt', '품종구분', 'sel', { r: 1 }), DATE, F('n', '정상 포기수', 'int', { r: 1 }), F('nb', '양파종 포기수', 'int', { only: '양파' }), F('w', '20개당 생중량 (g)', 'dec', { r: has('n') }),
        F('w3', '3㎡당 생중량 (g)', 'amt', { a: function (g, ab) { return g('n' + ab) === 0 ? 0 : r0(mul(g('n' + ab), div(g('w' + ab), 20))); } }), F('dy', '건조율 (%)', 'pct', { r: 1, a: function (g) { return g('$dry'); } })].concat(dm()), note: '줄기는 마늘 2cm·양파 1cm, 뿌리는 1cm 남기고 자름. 10a당 생산량 = 3㎡당 생중량 ÷ 3 × 건조율' }],
      out: abOut(function (g, ab) { return mul(div(g('w3' + ab), 3), div(g('dy' + ab), 100)); }) },
    cabbage: { name: '가을배추·무 생산량 조사표 (가을배추)', secs: [site(true),
      { id: 'act', t: '3㎡당 포기수·중량', ab: 1, f: [DATE, F('n', '결구 포기수', 'int', { r: 1 }), F('k', '조사 포기수', 'int', { a: smp(6) }), F('w', '조사포기 중량 (g)', 'dec', { r: has('n') }), F('un', '미결구 포기수', 'int')].concat(dm()), note: '6포기를 뽑아 잼. 6포기가 안 되면 있는 포기만. 10a당 생산량 = 결구 포기수 × 포기당 중량 ÷ 3' }], out: abOut(third) },
    radish: { name: '가을배추·무 생산량 조사표 (가을무)', secs: [site(true),
      { id: 'act', t: '3㎡당 개수·중량', ab: 1, f: [F('vt', '구분', 'sel', { o: op('가을 일반무 1/가을 총각무 2'), r: 1 }), DATE, F('n', '개수', 'int', { r: 1 }), F('k', '조사 개수', 'int', { a: smp(function (g, ab) { var t = g('vt' + ab); return t === 1 ? 10 : t === 2 ? 20 : null; }) }), F('w', '조사 개수의 중량 (g)', 'dec', { r: has('n') })].concat(dm()), note: '일반무는 10개를 잎 없이, 총각무는 20개를 먹을 수 있는 잎까지 잼' }], out: abOut(third) },
    bean: { name: '콩 생산량 조사표', secs: [site(true),
      { id: 'act', t: '6㎡당 건조곡', f: [F('dt', '조사 월일 (수확일)', 'date', { r: 1 }), F('w6', '6㎡당 건조곡 (g)', 'dec', { r: 1 })].concat(dm()), note: '피해·부패한 낟알은 뺌. 흑태·서리태처럼 차이가 큰 콩은 비고에 적음. 10a당 생산량 = 건조곡 ÷ 6' }], out: function (g) { return [['10a당 생산량', div(g('w6'), 6)]]; } },
    hear: { name: '농작물생산량 청취 조사표', secs: [
      { id: 'act', t: '청취 내용', f: [F('pl', '필지구분', 'sel', { o: op('표본필지만 1/농가 전체 2'), r: 1, w: 1 }), F('ar', '재배면적 (㎡)', 'dec', { r: 1 }), F('q', '생산량 (kg)', 'dec', { r: 1, a: function (g) { var h = g('$harv'), s = g('$ship'); return ok(h) ? h : ok(s) ? s : r0(mul(g('fw'), div(g('fd'), 100)), 1); } }),
        F('fw', '생고추 중량 (kg)', 'dec', { only: '고추', h: '건고추를 모를 때' }), F('fd', '고추 건조율 (%)', 'pct', { only: '고추', a: function (g) { return g('$dry'); } })].concat(dm()), note: '두렁을 뺀 면적. 상품성이 없는 것은 빼고 자가소비는 넣음. 보리·고추·참깨는 건조한 무게' }],
      tabs: [{ id: 'harv', t: '수확할 때마다', f: [F('d', '월일', 'date'), F('q', '수확량 (kg)', 'dec', { r: 1 })], sum: 'q', note: '사과·배·고추처럼 여러 번 수확할 때. 합계가 생산량에 들어감' }, { id: 'ship', t: '출하처별', f: [F('p', '출하처', 'text', { h: 'RPC, 친인척, 직접출하, 자가소비' }), F('q', '출하량 (kg)', 'dec', { r: 1 })], sum: 'q', note: '보리·참깨처럼 나간 곳이 여럿일 때. 수확 기록이 없으면 합계가 생산량에 들어감' },
        { id: 'past', t: '과거연도 조사 결과', f: [F('y', '연도', 'int', { r: 1 }), F('pl', '필지구분', 'sel', { o: op('표본필지만 1/농가 전체 2') }), F('ar', '재배면적 (㎡)', 'dec'), F('q', '생산량 (kg)', 'dec'), F('t', '10a당 생산량 (kg)', 'auto', { a: function (g) { return r0(mul(div(g('q'), g('ar')), 1000), 1); } }), F('dc', '피해상황', 'sel', { o: DMG })], note: '어디고에 완료로 저장한 지난 조사는 새로 만들 때 자동으로 들어감' }],
      out: function (g) { return [['10a당 생산량', mul(div(g('q'), g('ar')), 1000)]]; } }
  };
  /* 칸 하나하나로 펼침: [{키, 칸, 표본구역}] */
  function flat(sec, crop) { var o = []; (sec.ab ? ['A', 'B'] : ['']).forEach(function (ab) { sec.f.forEach(function (f) { if (!f.only || f.only === crop) o.push({ k: f.k + ab, f: f, ab: ab }); }); }); return o; }
  function sumRows(L, k) { var t = 0, on = false; (L || []).forEach(function (r) { var x = num(r[k]); if (ok(x)) { t += x; on = true; } }); return on ? t : null; }
  /* 값 읽기: 넣은 값 → 없으면 자동식 */
  function getter(b, sido) {
    var map = {}, T = b.crop && TYPE[CROP[b.crop].type]; if (T) T.secs.forEach(function (s) { flat(s, b.crop).forEach(function (x) { map[x.k] = x; }); });
    return function g(k) {
      if (k === '$dry') return sido ? DRY[sido][{ '고추': 0, '마늘': 1, '양파': 2 }[b.crop]] : null;
      if (k === '$harv' || k === '$ship') return sumRows(b.rows[k.slice(1)], 'q');
      var x = map[k], v = num(b.v[k]); if (v != null || !x) return v; return x.f.a ? x.f.a(g, x.ab) : null;
    };
  }
  function rowG(r) { return function (k) { return num(r[k]); }; }

  var FORM = {
    id: 'cropprod', ver: '2025', title: '농작물생산량 조사표', source: '2025년 농작물생산조사 조사표.pdf, 산식은 2025년 지침서',
    cardNote: function (s) { var c = CROP[cropOf(s)]; return c && c.when ? '연 1회 · 수확시기 ' + c.when + ' · 보고 ' + c.due : '연 1회'; },
    blank: function (s, task, period) {
      var b = { crop: cropOf(s), v: {}, rows: {}, noharv: false, base: { farmer: s.farmName || (s.name && s.name !== '없음' ? s.name : '') }, note: '', harvestDue: '', period: period };
      if (!b.crop || CROP[b.crop].type !== 'hear') return b;
      return S().surveyList(s.id).then(function (L) {
        return Promise.all(L.filter(function (m) { return m.task === task && m.formId === FORM.id && m.period < period && m.status === 'done'; }).sort(function (x, y) { return x.period < y.period ? 1 : -1; }).slice(0, 5).map(function (m) { return S().surveyGet(m.id); }));
      }).then(function (R) {
        var P = []; R.forEach(function (r) { if (!r || r.body.crop !== b.crop) return; var g = getter(r.body, sidoOf(s)); P.push({ y: r.meta.period, pl: r.body.v.pl, ar: g('ar'), q: r.body.noharv ? 0 : g('q'), dc: r.body.v.dc }); });
        if (P.length) b.rows.past = P; return b;
      }).catch(function () { return b; });
    },
    render: render, _calc: function (b, sido) { return TYPE[CROP[b.crop].type].out(getter(b, sido)); }, _get: getter
  };

  function render(c) {
    var s = c.site, task = c.task, period = c.period, b = c.body, rev = c.rev, status = c.status, id = S().surveyId(s.id, task, period), dirty = false, dT = null, open = { act: 1, dmg: 1 }, sido = sidoOf(s);
    ['v', 'rows', 'base'].forEach(function (k) { if (!b[k]) b[k] = {}; });
    var g = getter(b, sido);
    var root = A().openSheet('📋 ' + SV.periodLabel(period) + ' 생산량', '<div class="sv-ed lc"><div class="sv-top"><b id="cpT"></b> · ' + esc(SV.periodLabel(period)) + ' ' + SV.chip(status) +
      '<div class="muted sm">' + esc(A().dispName(s)) + ' · ' + esc(s.addr || '') + '</div><div class="muted sm" id="cpW"></div></div>' +
      '<div class="sv-2"><div><label class="fld">작물</label><select class="inp" id="cpCrop"><option value="">선택</option>' + Object.keys(CROP).map(function (k) { return '<option value="' + k + '">' + k + (CROP[k].code ? ' (' + CROP[k].code + ')' : '') + '</option>'; }).join('') + '</select></div><div><label class="fld">경작자</label><input class="inp" id="cpFarm" value="' + esc(b.base.farmer || '') + '"></div></div>' +
      '<div class="sv-2"><div><label class="fld">수확예정일</label><input class="inp" type="date" id="cpDue" value="' + esc(b.harvestDue || '') + '"></div><div></div></div>' +
      '<div id="cpOut"></div><label class="chk-all"><input type="checkbox" id="cpNone"' + (b.noharv ? ' checked' : '') + '> 수확을 전혀 못 함 (유실·매몰·병충해 등, 10a당 0kg)</label><div id="cpBody"></div>' +
      '<label class="fld">비고 <small class="muted">(기상, 생육상황, 피해, 기타 특이사항)</small></label><textarea class="inp" id="cpNote" rows="2">' + esc(b.note || '') + '</textarea>' +
      '<p class="muted sm">빈칸 = 응답 없음, 0 = 없음. 재료를 뽑는 난수 계산은 텐아르 실측조사표에서 합니다. 원문: ' + esc(FORM.source) + '</p>' +
      '<div class="sv-bar"><button class="btn" id="svTmp">임시저장</button><button class="btn primary" id="svDone">완료 저장</button><button class="btn cancel" id="svClose">닫기</button></div><div id="svMsg" class="sv-msg"></div></div>', { view: 'sv:' + id });
    function $(q) { return root.querySelector(q); }
    var box = $('#cpBody'); $('#cpCrop').value = b.crop || '';
    function type() { return b.crop ? TYPE[CROP[b.crop].type] : null; }
    function touch() { dirty = true; clearTimeout(dT); dT = setTimeout(function () { S().draftPut(id, b).catch(function () {}); }, 600); }

    function ph(f, a) { return ok(a) ? '자동 ' + fmt(a) : f.h || ''; }
    function cell(f, attr, v, a) {
      if (f.t === 'auto') return '<b class="lc-auto" ' + attr + '>' + fmt(a) + '</b>';
      if (f.t === 'sel') return '<select class="inp sm" ' + attr + '><option value="">선택</option>' + (f.o || CROP[b.crop].kinds || []).map(function (o) { return '<option value="' + o[0] + '"' + (v != null && String(v) === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
      return '<input class="inp sm' + (f.t === 'text' || f.t === 'date' ? '' : ' n') + '" ' + (f.t === 'date' ? 'type="date"' : f.t === 'text' ? '' : 'inputmode="' + (f.t === 'int' ? 'numeric' : 'decimal') + '"') + ' ' + attr + ' value="' + esc(v == null ? '' : v) + '" placeholder="' + esc(ph(f, a)) + '">';
    }
    function lbl(f, inner) { return '<label' + (f.w ? ' class="w"' : '') + '><span>' + esc(f.n) + (f.r ? ' *' : '') + '</span>' + inner + '</label>'; }
    function secSum(sec) { var n = flat(sec, b.crop).filter(function (x) { return x.f.t !== 'auto' && b.v[x.k] != null; }).length; return n ? n + '칸 입력' : '입력 없음'; }
    function rowName(t, r) { var a = r.d ? r.d.slice(5).replace('-', '/') : r.y ? r.y + '년' : r.p || ''; return esc(a || '새 줄') + (r.q != null ? '<small>' + fmt(num(r.q)) + ' kg' + (t.id === 'past' ? ' · 10a당 ' + fmt(t.f[4].a(rowG(r))) + ' kg' : '') + '</small>' : ''); }
    function tabSum(t) { var L = b.rows[t.id] || []; return L.length + '건' + (t.sum && L.length ? ' · 합계 ' + fmt(sumRows(L, t.sum)) + ' kg' : ''); }
    function sheet(k, title, sum, inner, note) { return '<details class="lc-sec" data-sec="' + k + '"' + (open[k] ? ' open' : '') + '><summary><b>' + esc(title) + '</b><small data-sum="' + k + '">' + sum + '</small></summary>' + inner + (note ? '<p class="muted sm">' + esc(note) + '</p>' : '') + '</details>'; }
    function head() {
      var T = type(), C = CROP[b.crop]; $('#cpT').textContent = T ? T.name : FORM.title;
      $('#cpW').textContent = '양식 ' + FORM.ver + '년' + (C && C.when ? ' · 수확시기 ' + C.when + ' · 보고 ' + C.due : C && !C.code ? ' · 이 작물은 2025년 조사표에 작물부호가 없음(행정조사 작물)' : '');
    }
    function result() {
      var T = type(); if (!T) { $('#cpOut').innerHTML = ''; return; }
      $('#cpOut').innerHTML = '<div class="sv-t">' + T.out(g).map(function (r) { var x = b.noharv ? 0 : r[1]; return '<div class="sv-f tot"><span>' + esc(r[0]) + '</span><b>' + (ok(x) ? rd(x).toLocaleString('ko-KR') + ' kg' : '–') + '</b></div>' + (ok(x) && Math.abs(x - rd(x)) > 0.004 ? '<div class="muted sm" style="text-align:right">소수 ' + fmt(x) + '</div>' : ''); }).join('') + '</div>';
    }
    function draw() {
      head(); result(); var T = type(); if (!T) { box.innerHTML = '<p class="muted">작물을 고르면 조사표가 나옵니다.</p>'; return; }
      box.innerHTML = T.secs.map(function (sec) {
        var F2 = flat(sec, b.crop), inner = (sec.ab ? ['A', 'B'] : ['']).map(function (ab) { return (ab ? '<div class="lc-mt">' + ab + ' 표본구역</div>' : '') + '<div class="lc-g">' + F2.filter(function (x) { return x.ab === ab; }).map(function (x) { return lbl(x.f, cell(x.f, 'data-k="' + x.k + '"', b.v[x.k], x.f.a ? x.f.a(g, x.ab) : null)); }).join('') + '</div>'; }).join('');
        return sheet(sec.id, sec.t, secSum(sec), inner, sec.note);
      }).join('') + (T.tabs || []).map(function (t) {
        return sheet(t.id, t.t, tabSum(t), (b.rows[t.id] || []).map(function (r, i) { var key = t.id + ':' + i; return '<details class="lc-r" data-sec="' + key + '"' + (open[key] ? ' open' : '') + '><summary data-rs>' + rowName(t, r) + '</summary><div class="lc-g">' + t.f.map(function (f) { return lbl(f, cell(f, 'data-t="' + t.id + '" data-i="' + i + '" data-c="' + f.k + '"', r[f.k], f.a ? f.a(rowG(r)) : null)); }).join('') + '</div><button type="button" class="btn sm lc-del" data-del="' + key + '">🗑 이 줄 지우기</button></details>'; }).join('') +
          '<button type="button" class="btn full lc-add" data-add="' + t.id + '">＋ 한 줄 추가</button>', t.note);
      }).join('');
    }
    function recalc() {   /* 자동 칸·자리표시·요약만 다시 씀 (입력 중인 칸은 그대로) */
      var T = type(); if (!T) return; result();
      T.secs.forEach(function (sec) { $('[data-sum="' + sec.id + '"]').textContent = secSum(sec); flat(sec, b.crop).forEach(function (x) { if (!x.f.a) return; var e = $('[data-k="' + x.k + '"]'), a = x.f.a(g, x.ab); if (x.f.t === 'auto') e.textContent = fmt(a); else e.placeholder = ph(x.f, a); }); });
      (T.tabs || []).forEach(function (t) { $('[data-sum="' + t.id + '"]').textContent = tabSum(t); });
    }
    draw();

    box.addEventListener('toggle', function (e) { var k = e.target.getAttribute && e.target.getAttribute('data-sec'); if (k) { if (e.target.open) open[k] = 1; else delete open[k]; } }, true);
    box.addEventListener('input', function (e) {
      var i = e.target, k = i.getAttribute('data-k'), t = i.getAttribute('data-t'), v = i.value.trim(); v = v === '' ? null : v;
      if (k) b.v[k] = v;
      else if (t) { var r = b.rows[t][+i.getAttribute('data-i')], tb = type().tabs.filter(function (x) { return x.id === t; })[0], el = i.closest('.lc-r'); r[i.getAttribute('data-c')] = v; el.querySelector('[data-rs]').innerHTML = rowName(tb, r); tb.f.forEach(function (f) { if (f.t === 'auto') el.querySelector('[data-c="' + f.k + '"]').textContent = fmt(f.a(rowG(r))); }); }
      else return;
      touch(); recalc();
    });
    function shut(t) { Object.keys(open).forEach(function (k) { if (k.indexOf(t + ':') === 0) delete open[k]; }); }
    box.addEventListener('click', function (e) {
      var a = e.target.closest('[data-add]'), d = e.target.closest('[data-del]');
      if (a) { var t = a.getAttribute('data-add'), L = b.rows[t] || (b.rows[t] = []); shut(t); L.push({}); open[t] = 1; open[t + ':' + (L.length - 1)] = 1; touch(); draw(); $('[data-sec="' + t + ':' + (L.length - 1) + '"]').scrollIntoView({ block: 'center' }); }
      if (d) { var q = d.getAttribute('data-del').split(':'), R = b.rows[q[0]][+q[1]]; if (Object.keys(R).some(function (k) { return R[k] != null; }) && !confirm('이 줄을 지울까요?')) return; b.rows[q[0]].splice(+q[1], 1); shut(q[0]); touch(); draw(); }
    });
    $('#cpCrop').addEventListener('change', function (e) {
      var n = e.target.value, was = Object.keys(b.v).some(function (k) { return b.v[k] != null; }) || Object.keys(b.rows).some(function (k) { return b.rows[k].length; });
      if (was && !confirm('작물을 바꾸면 이 조사표에 넣은 값이 지워집니다. 바꿀까요?')) { e.target.value = b.crop || ''; return; }
      b.crop = n; if (was) { b.v = {}; b.rows = {}; } touch(); g = getter(b, sido); draw();
    });
    $('#cpFarm').addEventListener('input', function (e) { b.base.farmer = e.target.value; touch(); });
    $('#cpDue').addEventListener('change', function (e) { b.harvestDue = e.target.value; touch(); });
    $('#cpNote').addEventListener('input', function (e) { b.note = e.target.value; touch(); });
    $('#cpNone').addEventListener('change', function (e) { b.noharv = e.target.checked; touch(); result(); });

    /* 확인: err = 완료 저장을 막음, warn = 알리고 물어봄 */
    function check() {
      var err = [], warn = [], T = type(); if (!T) return { err: ['작물을 고르세요'], warn: warn };
      function one(f, raw, nm) {
        if (raw == null || f.t === 'text' || f.t === 'sel' || f.t === 'auto') return;
        if (f.t === 'date') { if (raw.slice(0, 4) !== period) warn.push(nm + ': ' + period + '년 날짜가 아닙니다'); return; }
        var x = num(raw); if (isNaN(x)) err.push(nm + ': 숫자가 아닙니다'); else if (x < 0) err.push(nm + ': 0 이상이어야 합니다'); else if (f.t === 'int' && Math.floor(x) !== x) err.push(nm + ': 정수로 넣으세요'); else if (f.t === 'pct' && x > 100) err.push(nm + ': 0~100 사이여야 합니다');
      }
      T.secs.forEach(function (sec) { flat(sec, b.crop).forEach(function (x) {
        var nm = (x.ab ? x.ab + ' 표본구역 ' : '') + x.f.n, v = x.f.t === 'sel' || x.f.t === 'date' ? b.v[x.k] : g(x.k), need = typeof x.f.r === 'function' ? x.f.r(g, x.ab) : x.f.r;
        if (need && !b.noharv && v == null) err.push(nm + ' 없음'); one(x.f, b.v[x.k], nm);
      }); });
      (T.tabs || []).forEach(function (t) { (b.rows[t.id] || []).forEach(function (r, i) { t.f.forEach(function (f) { var nm = t.t + ' ' + (i + 1) + '번째 줄 ' + f.n; if (f.r && r[f.k] == null) err.push(nm + ' 없음'); if (!(t.id === 'past' && f.t === 'date')) one(f, r[f.k], nm); }); }); });
      function gt(a, c2, m) { if (ok(g(a)) && ok(g(c2)) && g(a) > g(c2)) err.push(m); }
      ['ra', 'rb', 'rc'].forEach(function (k) { if (ok(g(k)) && g(k) > 1) err.push('표본구역 비율은 0~1 사이여야 합니다'); });
      if (T === TYPE.rice) { gt('cg', 'tg', '완전 낟알수가 총 낟알수보다 많습니다'); gt('bm', 'sz', '현미가 크기별 총량보다 무겁습니다'); gt('bm', 'd8', '현미가 건조벼보다 무겁습니다'); gt('d8', 'w8', '1/8 건조벼가 1/8 조제벼보다 무겁습니다'); }
      if (T === TYPE.upland) { gt('bm', 'd4', '현미가 건조벼보다 무겁습니다'); gt('d4', 'w4', '1/4 건조벼가 1/4 생벼보다 무겁습니다'); }
      ['m1', 'm2'].forEach(function (k, i) { var x = g(k); if (ok(x) && (x <= 11 || x >= 17)) warn.push('수분 ' + (i + 1) + '회가 ' + x + '%입니다'); });
      ['A', 'B'].forEach(function (ab) {
        [['dc', 'dr'], ['ec', 'er']].forEach(function (p) { var c3 = b.v[p[0] + ab], r = g(p[1] + ab); if (ok(r) && r % 5) warn.push(ab + ' 표본구역 피해율이 5% 단위가 아닙니다'); if (ok(r) && r > 0 && (!c3 || c3 === '01')) warn.push(ab + ' 표본구역에 피해율이 있는데 피해명이 정상입니다'); });
        if ((T === TYPE.cabbage || T === TYPE.radish) && b.v['k' + ab] != null) { gt('k' + ab, 'n' + ab, ab + ' 표본구역 조사 개수가 전체보다 많습니다'); if (g('k' + ab) === 0 && g('n' + ab) > 0) err.push(ab + ' 표본구역 조사 개수가 0입니다'); }
      });
      if (T === TYPE.hear) { var h = g('$harv'), sh = g('$ship'), q = g('q'); if (!b.noharv && g('ar') === 0) err.push('재배면적이 0입니다'); if (ok(h) && ok(q) && Math.abs(h - q) > 0.05) warn.push('수확량 합계 ' + fmt(h) + 'kg, 생산량 ' + fmt(q) + 'kg이 다릅니다'); if (ok(sh) && ok(q) && Math.abs(sh - q) > 0.05) warn.push('출하량 합계 ' + fmt(sh) + 'kg, 생산량 ' + fmt(q) + 'kg이 다릅니다'); }
      if (b.noharv) { if (!(b.note || '').trim()) err.push('수확을 못 한 까닭을 비고에 적으세요'); }
      return { err: err, warn: warn };
    }
    function save(st) {
      var msg = $('#svMsg'); msg.innerHTML = '';
      if (st === 'done') {
        var ck = check();
        if (ck.err.length) { msg.innerHTML = '<b>완료 전에 확인하세요</b><ul>' + ck.err.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; msg.scrollIntoView({ block: 'nearest' }); return; }
        if (ck.warn.length && !confirm('다음 값을 확인하세요.\n\n· ' + ck.warn.slice(0, 8).join('\n· ') + (ck.warn.length > 8 ? '\n· 그 밖에 ' + (ck.warn.length - 8) + '개' : '') + '\n\n맞으면 [확인]을 눌러 완료로 저장하세요.')) return;
      }
      b.savedAt = new Date().toISOString();
      S().surveyPut({ siteId: s.id, task: task, period: period, formId: FORM.id, formVer: FORM.ver, status: st }, b, rev).then(function (m) {
        rev = m.rev; dirty = false; clearTimeout(dT); A().toast(st === 'done' ? '완료로 저장했습니다' : '임시저장했습니다');
        if (st === 'done') A().openSite(s.id); else { var x = $('.sv-top .sv-st'); if (x) x.outerHTML = SV.chip('draft'); }
      }, function (e) {
        S().draftPut(id, b).catch(function () {});
        msg.innerHTML = e && e.code === 'conflict' ? '<b>다른 창에서 이 조사표가 먼저 바뀌었습니다.</b> 지금 입력은 보관했습니다. 닫고 다시 열어 확인하세요.' : '<b>저장하지 못했습니다.</b> 입력은 보관했습니다. 저장공간을 확인하고 다시 누르세요.';
      });
    }
    $('#svTmp').addEventListener('click', function () { save('draft'); });
    $('#svDone').addEventListener('click', function () { save('done'); });
    $('#svClose').addEventListener('click', function () { if (dirty) { clearTimeout(dT); S().draftPut(id, b).then(function () { A().toast('저장하지 않은 입력은 보관했습니다 (다시 열면 이어서)'); }, function () {}); } A().openSite(s.id); });
  }

  SV.register('agri/prod', FORM);
})();
