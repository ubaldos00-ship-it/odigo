/* 어디고 v7.5 — 축산물생산비 조사표(일계부) 양식
   · 원문: 2024년 축산물생산비 조사표(일계부).pdf — 표 9개·부호·단위를 그대로 옮김 (원부는 연 단위라 아직 없음)
   · 저장: survey.js 와 같은 자리(OdigoStore.surveyPut, 기록별 암호화). 한 달 = 한 건
   · body = { kinds:[축종], herd:{축종:{부호:{s,b,p,i,o,l,c,d,gz,gd}}}, mon:{축종:{…}}, rows:{표:[{…}]}, base, note, surveyDate }
   · 월말 = 월초 + 증가 - 감소 (자동). 새 달을 열면 지난달 월말을 월초로 이어받음(사육현황·조사료 재고) */
(function () {
  'use strict';
  var SV = window.OdigoSurvey; if (!SV || !SV.register) return;
  function A() { return window.OdigoApp; }
  function S() { return window.OdigoStore; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v) { if (v === '' || v == null) return null; var n = Number(String(v).replace(/,/g, '')); return isFinite(n) ? n : NaN; }
  function n0(v) { v = num(v); return v == null || isNaN(v) ? 0 : v; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function fmt(v) { return v == null || isNaN(v) ? '–' : r2(v).toLocaleString('ko-KR'); }

  /* ───── 1. 사육현황 ───── [부호, 이름, 방목 칸 있음] */
  var HERD = {
    bun: { label: '한우 번식우', rows: [['01', '송아지 암컷'], ['02', '송아지 수컷'], ['03', '육성우 암컷', 1], ['04', '육성우 수컷'], ['05', '초임우', 1], ['06', '경산우', 1], ['07', '번식용 수소']],
      mon: [['nat', '자연종부 (회)'], ['ai', '인공수정 (회)'], ['b1', '초임분만 (두)'], ['b2', '경산분만 (두)'], ['fat', '암컷비육 (두)']] },
    bi: { label: '한우 비육우', rows: [['01', '이유후~12개월'], ['02', '13~24개월'], ['03', '25개월 이상']] },
    yuk: { label: '육우', rows: [['01', '이유후~12개월'], ['02', '13~24개월'], ['03', '25개월 이상']] },
    milk: { label: '젖소', rows: [['01', '송아지 암컷'], ['02', '송아지 수컷'], ['03', '육성우 암컷', 1], ['04', '육성우 수컷'], ['05', '초임우', 1], ['06', '경산우 4산 미만', 1], ['07', '경산우 4산 이상', 1], ['08', '번식용 수소']],
      mon: [['nat', '자연종부 (회)'], ['ai', '인공수정 (회)'], ['b1', '초임분만 (두)'], ['b2', '경산분만 (두)'], ['milking', '착유우 (두)'], ['dry', '건유우 (두)']] },
    pig: { label: '돼지', rows: [['01', '포유자돈'], ['02', '이유자돈'], ['03', '육성돈'], ['04', '비육돈'], ['05', '후보모돈'], ['06', '모돈'], ['08', '번식용 수퇘지']],
      mon: [['nat', '자연종부 (월중 회)'], ['ai', '인공수정 (월중 회)'], ['b1', '모돈분만 (월중 마리)']] },
    egg: { label: '산란계', flock: 'layer' },
    broil: { label: '육계', flock: 'broiler' }
  };
  var HC = [['s', '월초'], ['b', '분만 (+)'], ['p', '구입 (+)'], ['i', '편입 (+)'], ['o', '편입 (-)'], ['l', '판매 (-)'], ['c', '도태 (-)'], ['d', '폐사 (-)']];
  function herdEnd(x) { x = x || {}; return n0(x.s) + n0(x.b) + n0(x.p) + n0(x.i) - n0(x.o) - n0(x.l) - n0(x.c) - n0(x.d); }
  function any(x, ks) { return !!x && ks.some(function (k) { return num(x[k]) != null; }); }
  var HK = HC.map(function (c) { return c[0]; });

  /* ───── 부호표 ───── */
  function cow(b, milk) { var r = [[b + 1, '송아지 암'], [b + 2, '송아지 수'], [b + 3, '육성우 암'], [b + 4, '육성우 수'], [b + 5, '초임우']]; return r.concat(milk ? [[b + 6, '초산후~4산 미만'], [b + 7, '4산 이상'], [b + 8, '번식용 수소']] : [[b + 6, '경산우'], [b + 7, '번식용 수소']]); }
  function beef(b) { return [[b + 1, '이유후~12개월'], [b + 2, '13~24개월'], [b + 3, '25개월 이상']]; }
  function pre(nm, a) { return a.map(function (x) { return [String(x[0]), nm + ' ' + x[1]]; }); }
  var BUY = [].concat(pre('번식우', cow(310)), pre('비육우', beef(320)), pre('육우', beef(330)), pre('젖소', cow(340, 1)),
    pre('비육돈', [[352, '이유자돈'], [353, '육성돈'], [354, '비육돈']]), pre('번식돈', [[356, '포유자돈'], [357, '후보모돈'], [358, '모돈'], [360, '번식용 수퇘지']]),
    pre('산란계', [[372, '성계'], [376, '중추'], [377, '초생추'], [373, '초생추 편입'], [374, '중추 편입']]), [['381', '육계']]);
  var SELL = [].concat(pre('번식우', cow(610)), pre('비육우', beef(620)), pre('육우', beef(630)), pre('젖소', cow(640, 1)),
    pre('비육돈', [[651, '이유자돈'], [652, '육성돈'], [653, '비육돈']]), pre('번식돈', [[661, '포유자돈'], [662, '후보모돈'], [663, '모돈'], [665, '번식용 수퇘지']]),
    pre('산란계', [[672, '성계'], [676, '중추'], [677, '초생추']]), [['681', '육계']]);
  /* 부호마다 쓸 수 있는 구분 (원문 부호표의 회색 줄) */
  function buyDiv(c) { c = +c; if (c === 373 || c === 374) return [['31', '편입(31)']];
    return [313, 314, 321, 331, 343, 344, 352, 356, 357, 360].indexOf(c) >= 0 ? [['11', '구입(11)'], ['31', '편입(31)']] : [['11', '구입(11)']]; }
  function sellDiv(c) { c = +c;
    if (c === 611 || c === 612 || (c >= 641 && c <= 644)) return [['11', '판매(11)'], ['31', '편입(31)']];
    if (c >= 613 && c <= 617) return [['11', '판매(11)']];
    if (c >= 621 && c <= 633) return [['11', '거세·비육완료(11)'], ['21', '미거세·비육완료(21)'], ['12', '거세·비육중도태(12)'], ['22', '미거세·비육중도태(22)']];
    if (c >= 645 && c <= 648) return [['11', '판매(11)'], ['21', '도태판매(21)']];
    if (c >= 651 && c <= 653) return [['11', '비육완료판매(11)'], ['21', '도태판매(21)'], ['31', '편입(31)']];
    if (c >= 661 && c <= 665) return [['11', '판매(11)'], ['21', '도태판매(21)'], ['31', '편입(31)']];
    return [['11', '판매(11)'], ['31', '자가소비(31)']]; }
  /* 사육현황과 맞춰 볼 때: 부호 → [축종, 사육현황 부호] */
  function herdOf(c) { c = +c; if (c >= 600) { c -= 300; var p = { 351: '02', 352: '03', 353: '04', 361: '01', 362: '05', 363: '06', 365: '08' }[c]; if (p) return ['pig', p]; if (c >= 350) return null; }
    else { var q = { 352: '02', 353: '03', 354: '04', 356: '01', 357: '05', 358: '06', 360: '08' }[c]; if (q) return ['pig', q]; if (c >= 350) return null; }
    return [{ 31: 'bun', 32: 'bi', 33: 'yuk', 34: 'milk' }[Math.floor(c / 10)], '0' + c % 10]; }
  function op(a) { return a.map(function (x) { return [String(x[0]), x[1] + '(' + x[0] + ')']; }); }
  var GET = op([[1, '구입'], [2, '자급(부산물)'], [3, '자가생산']]);
  var FEEDKIND = op([[310, '한우 번식우'], [320, '한우 비육우'], [330, '육우'], [340, '젖소'], [351, '비육돈'], [355, '후보모돈·모돈'], [356, '포유자돈'], [360, '번식용 수퇘지'], [371, '산란계 산란용'], [375, '산란계 육성용'], [380, '육계']]);
  var FEED = op([[10, '배합사료'], [11, '강류'], [12, '곡류'], [13, '가공부산물'], [14, '사료첨가제'], [15, '농후 기타'], [21, 'TMR사료']]);
  var ROUGH = op([[16, '청예류'], [17, '볏짚'], [18, '건초'], [19, '엔시레지(사일리지)'], [20, '기타']]);
  var CROP = op([[10, '혼합목초'], [20, '옥수수'], [21, '사료용 피'], [22, '총체벼'], [30, '호맥'], [31, '청보리'], [32, '귀리(연맥)'], [40, '이탈리안라이그라스'], [50, '수단그라스'], [60, '국내산 기타'],
    [70, '수입 페스큐'], [71, '수입 티모시'], [72, '수입 귀리(연맥)'], [73, '수입 알팔파'], [79, '수입 기타'], [80, '부산물 볏짚'], [89, '부산물 기타'], [90, '초지방목']]);
  var COST = op([[31, '수도광열비'], [32, '방역치료비'], [33, '자동차 수리유지비'], [34, '자동차 임차료'], [35, '농구 수리유지비'], [36, '농구 임차료'], [37, '소농구비'], [41, '영농시설 수리유지비'], [42, '영농시설 임차료'], [45, '기타재료비'], [46, '종부료'],
    [47, '차입금 이자'], [48, '토지 임차료'], [57, '분뇨 자체처리'], [58, '분뇨 공동자원화 위탁'], [59, '분뇨 공공처리 위탁'], [60, '분뇨 민간처리 위탁'], [61, '협회비·영농교육'], [62, '정보통신'], [63, '사무용품·수리·임차료'], [64, '생산관리 기타'], [71, '세금'], [72, '보험료']]);
  var LABOR = op([[10, '착유'], [11, '먹이주기'], [12, '방역·위생관리'], [13, '청소·퇴비처리'], [14, '생초 예취·운반'], [15, '방목'], [16, '생산'], [17, '직접 기타'], [21, '출하준비'], [22, '구입·판매'], [23, '기획·관리'], [24, '교육 참석'], [25, '자재 구입·관리'], [26, '간접 기타']]);
  var BYP = op([[10, '부산물(구비)'], [11, '비정상란'], [12, '도태계'], [30, '기타']]);

  /* ───── 줄을 늘려 쓰는 표 ─────
     칸 = [키, 이름, 종류, 고르기 목록/자동식]  종류: day 날짜(일) · text · int 정수 · dec 소수 · pct · sel · date · amt 자동 제안(직접 고쳐도 됨) · auto 자동(고칠 수 없음)
     need = 완료할 때 꼭 있어야 할 칸, sum = 아래에 합계로 보일 칸 */
  var DAY = ['day', '일자 (일)', 'day'], RA = ['ra', '부담 비육용·산란계 (%)', 'pct'], RB = ['rb', '부담 번식용·육성계 (%)', 'pct'];
  function qp(k, p) { return function (r) { var a = num(r[k]), b = num(r[p]); return a == null || b == null ? null : Math.round(a * b); }; }
  function sumK(ks) { return function (r) { return any(r, ks) ? ks.reduce(function (t, k) { return t + n0(r[k]); }, 0) : null; }; }
  var EQ = ['q1', 'q2', 'q3', 'q4', 'q5'], EA = ['a1', 'a2', 'a3', 'a4', 'a5'], EN = ['왕란(68g↑)', '특란(60~67g)', '대란(52~59g)', '중란(44~51g)', '소란(43g↓)'];
  var FL = [['date', '무리 입추일', 'date']], FLN = [['s', '월초', 'int'], ['p', '구입 (+)', 'int'], ['i', '편입 (+)', 'int'], ['l', '판매 (-)', 'int'], ['o', '편입 (-)', 'int'], ['c', '도태 (-)', 'int'], ['d', '폐사 (-)', 'int'], ['end', '월말', 'auto', function (r) { return any(r, HK) ? herdEnd(r) : null; }]];
  var T = {
    layer: { no: '1', kind: 'egg', title: '산란계 사육현황 (무리별)', unit: '마리', need: ['code'], sum: ['s', 'end'],
      cols: FL.concat([['code', '구분', 'sel', op([['01', '성계'], ['02', '중추'], ['03', '초생추']])]], FLN, [['gd', '육성일수', 'int'], ['mo', '산란월령', 'dec'], ['mt', '환우일수', 'int'], ['rate', '월중 산란율 (%)', 'pct']]),
      note: '초생추에서 중추로의 편입은 기입하지 않고 초생추에서 성계로의 편입만 기입. 육성일수는 중추·초생추, 산란월령·환우일수·산란율은 성계만' },
    broiler: { no: '1', kind: 'broil', title: '육계 사육현황 (무리별)', unit: '마리', need: [], sum: ['s', 'end'], cols: FL.concat(FLN) },
    buy: { no: '2', title: '구입·편입', unit: '마리, 원', need: ['code', 'div', 'q'], sum: ['q', 'net'],
      cols: [DAY, ['code', '품명·부호', 'sel', BUY.map(function (x) { return [x[0], x[1] + '(' + x[0] + ')']; })], ['div', '구분', 'sel', function (r) { return r.code ? buyDiv(r.code) : [['11', '구입(11)'], ['31', '편입(31)']]; }], ['q', '수량', 'int'], ['kg', '체중', 'dec'], ['age', '축령', 'dec'], ['a', '금액 (A)', 'int'], ['b', '구입시비용 (B)', 'int'],
        ['net', '실구입·평가금액 (A+B)', 'auto', sumK(['a', 'b'])]], note: '사육현황 편입 칸의 *표(육성우·이유후~12개월·이유자돈·후보모돈·번식용수퇘지)는 여기서 반드시 평가' },
    sell: { no: '2', title: '판매·편입', unit: '마리, 원', need: ['code', 'div', 'q'], sum: ['q', 'net'],
      cols: [DAY, ['code', '품명·부호', 'sel', SELL.map(function (x) { return [x[0], x[1] + '(' + x[0] + ')']; })], ['div', '구분', 'sel', function (r) { return r.code ? sellDiv(r.code) : [['11', '판매(11)'], ['31', '편입(31)']]; }], ['q', '수량', 'int'], ['kg', '체중', 'dec'], ['age', '축령', 'dec'], ['a', '금액 (A)', 'int'], ['b', '판매시 비용 (B)', 'int'],
        ['net', '실판매금액 (A-B)', 'auto', function (r) { return any(r, ['a', 'b']) ? n0(r.a) - n0(r.b) : null; }], ['bd', '구입당시 일자', 'date'], ['days', '두당평균 사육일수', 'int'], ['gain', '두당평균 일당증체량 (g)', 'dec']] },
    milk: { no: '3', kind: 'milk', title: '유대 판매수입', unit: '마리수, ℓ, 원', need: ['q'], sum: ['tot', 'q', 'a'],
      cols: [DAY, ['n', '착유두수', 'int'], ['tot', '총생산량 (ℓ)', 'dec'], ['div', '납유 구분', 'sel', op([[1, '정상 납유량'], [2, '기타 납유량']])], ['g1', '세균수 등급', 'text'], ['g2', '체세포 등급', 'text'], ['fat', '유지방율 (%)', 'pct'], ['q', '납유 수량 (ℓ)', 'dec'], ['a', '금액 (원)', 'int'], ['own', '자가소비량 (ℓ)', 'dec'], ['calf', '송아지 포유량 (ℓ)', 'dec'], ['lost', '폐기량 (ℓ)', 'dec']] },
    egg: { no: '3', kind: 'egg', title: '계란 판매수입', unit: '개, 천원', need: [], sum: ['qs', 'as', 'net'],
      cols: [DAY].concat(EN.reduce(function (o, nm, i) { return o.concat([[EQ[i], nm + ' 수량', 'int'], [EA[i], nm + ' 금액(천원)', 'dec']]); }, []), [['qs', '수량 계', 'auto', sumK(EQ)], ['as', '금액 계 (A, 천원)', 'auto', sumK(EA)], ['b', '판매시 비용 (B, 천원)', 'dec'],
        ['net', '실판매액 (A-B, 천원)', 'auto', function (r) { return any(r, EA.concat('b')) ? sumK(EA)(r) - n0(r.b) : null; }]]) },
    byp: { no: '4', title: '축산부산물 판매·자가소비', unit: 'kg, 개, 마리, 원', need: ['code'], sum: ['a', 'oa'],
      cols: [DAY, ['nm', '수입내용', 'text'], ['code', '부호', 'sel', BYP], RA, RB, ['q', '판매 수량', 'dec'], ['u', '판매 단위', 'text'], ['a', '판매 금액 (원)', 'int'], ['oq', '자가소비 수량', 'dec'], ['ou', '자가소비 단위', 'text'], ['oa', '자가소비 금액 (원)', 'int']] },
    feed: { no: '5-1', title: '사료비 (농후사료·TMR)', unit: 'kg, 원', need: ['kind', 'code', 'get', 'q'], sum: ['q', 'amt'],
      cols: [DAY, ['kind', '축종', 'sel', FEEDKIND], ['nm', '사료명', 'text'], ['code', '사료 구분', 'sel', FEED], ['get', '구입 구분', 'sel', GET], ['q', '급여량 (kg)', 'dec'], ['p', '단가 (원)', 'dec'], ['amt', '평가액 (원)', 'amt', qp('q', 'p')]] },
    rough: { no: '5-2', title: '사료비 (조사료)', unit: 'kg, 원', need: ['code', 'get', 'crop', 'q'], sum: ['q', 'amt'],
      cols: [DAY, ['nm', '조사료명', 'text'], ['code', '조사료 구분', 'sel', ROUGH], ['get', '구입 구분', 'sel', GET], ['crop', '작물 구분', 'sel', CROP], ['q', '급여량 (kg)', 'dec'], ['p', '단가 (원)', 'dec'], ['amt', '평가액 (원)', 'amt', qp('q', 'p')]] },
    cost: { no: '6', title: '생산비 투입내역', unit: '원', need: ['code', 'amt'], sum: ['amt'],
      cols: [DAY, ['nm', '지출내용', 'text'], ['code', '부호', 'sel', COST], ['div', '구분', 'sel', op([[1, '구입'], [2, '자가'], [3, '생산']])], RA, RB, ['q', '수량', 'dec'], ['u', '단위', 'text'], ['p', '단가 (원)', 'dec'], ['amt', '평가액 (원)', 'amt', qp('q', 'p')]],
      note: '달마다 볼 것 — 1월 자동차세(선납) · 3·9월 자동차 환경개선부담금 · 6·12월 자동차세 · 7·9월 재산세 · 8월 주민세 · 상·하반기 차입금이자·분뇨처리·축산보험 · 하반기 임차료' },
    labor: { no: '7', title: '농업노동 투입내역', unit: '시간', need: ['code'], sum: ['hrs', 'pw'],
      cols: [DAY, ['nm', '영농작업명', 'text'], ['code', '부호', 'sel', LABOR], RA, RB, ['fm', '가족 남', 'dec'], ['ff', '가족 여', 'dec'], ['xm', '품앗이 남', 'dec'], ['xf', '품앗이 여', 'dec'], ['hm', '고용 남', 'dec'], ['hf', '고용 여', 'dec'], ['vm', '일손돕기 남', 'dec'], ['vf', '일손돕기 여', 'dec'],
        ['hrs', '사람 시간 계', 'auto', sumK(['fm', 'ff', 'xm', 'xf', 'hm', 'hf', 'vm', 'vf'])], ['pw', '동력', 'dec']] },
    stock: { no: '8', title: '사료작물 구입(생산)·이용량', unit: 'kg, 원', need: ['code', 'get', 'crop'], sum: ['s', 'in', 'use', 'end'],
      cols: [['code', '조사료 구분', 'sel', ROUGH], ['get', '구입 구분', 'sel', GET], ['crop', '작물 구분', 'sel', CROP], ['area', '재배면적', 'dec'], ['s', '전월재고 (A)', 'dec'], ['sp', '전월재고 단가 (원)', 'dec'], ['in', '구입·생산 (B)', 'dec'], ['ip', '구입·생산 단가 (원)', 'dec'], ['use', '급여량 (C)', 'dec'], ['etc', '판매 등 기타 (D)', 'dec'],
        ['end', '월말 재고량 (A+B-C-D)', 'auto', function (r) { return any(r, ['s', 'in', 'use', 'etc']) ? n0(r.s) + n0(r.in) - n0(r.use) - n0(r.etc) : null; }]],
      note: '판매 등 기타 = 판매, 폐기, 조사료 감모분, 생산비 대상 축종 이외 조사료 급여 등' },
    wage: { no: '9', title: '사양관리 고용노임 지불현황', unit: '인, %, 일, 원', need: ['h', 'sx', 'na', 'lv', 'pay'], sum: ['n', 'hrs', 'pay'],
      cols: [['h', '고용', 'sel', op([['01', '상용고용'], ['02', '일시고용'], ['03', '일손돕기']])], ['sx', '성별', 'sel', op([['01', '남자'], ['02', '여자']])], ['na', '국적', 'sel', op([['01', '내국인'], ['02', '외국인']])], ['lv', '노동력', 'sel', op([['01', '관리인'], ['02', '기술목부'], ['03', '초보목부']])], RA, RB,
        ['n', '인원수', 'int'], ['dy', '월중 고용일수', 'dec'], ['hrs', '월중 노동시간', 'dec'], ['w', '시간당 평균노임 (원)', 'dec'], ['pay', '총지급액 (원)', 'int']] }
  };
  var ORDER = ['layer', 'broiler', 'buy', 'sell', 'milk', 'egg', 'byp', 'feed', 'rough', 'cost', 'labor', 'stock', 'wage'];
  function colOf(t, k) { return T[t].cols.filter(function (c) { return c[0] === k; })[0]; }
  /* 칸의 값: 자동 칸은 계산, 평가액은 직접 넣은 값이 있으면 그것 */
  function val(c, r) { if (c[2] === 'auto') return c[3](r); if (c[2] === 'amt') { var v = num(r[c[0]]); return v == null ? c[3](r) : v; } return num(r[c[0]]); }
  function opts(c, r) { return typeof c[3] === 'function' ? c[3](r) : c[3]; }
  function lab(c, r) { var o = opts(c, r).filter(function (x) { return x[0] === String(r[c[0]]); })[0]; return o ? o[1] : ''; }
  function shown(t, b) { return !T[t].kind || (b.kinds || []).indexOf(T[t].kind) >= 0 || ((b.rows || {})[t] || []).length > 0; }

  /* ───── 지난달 → 이번 달 ───── */
  function prevPeriod(p) { var y = +p.slice(0, 4), m = +p.slice(5) - 1; if (!m) { m = 12; y--; } return y + '-' + (m < 10 ? '0' : '') + m; }
  function carry(b, pb) {   /* 비어 있는 월초·전월재고만 채움 → 이미 넣은 값은 그대로 */
    var n = 0;
    Object.keys(pb.herd || {}).forEach(function (k) { Object.keys(pb.herd[k]).forEach(function (c) {
      var x = pb.herd[k][c]; if (!any(x, HK)) return; var h = b.herd[k] || (b.herd[k] = {}), y = h[c] || (h[c] = {}); if (num(y.s) == null) { y.s = herdEnd(x); n++; } }); });
    ['layer', 'broiler'].forEach(function (t) { ((pb.rows || {})[t] || []).forEach(function (x) { var e = herdEnd(x); if (e <= 0) return; var L = b.rows[t] || (b.rows[t] = []);
      var y = L.filter(function (r) { return (r.date || '') === (x.date || '') && (r.code || '') === (x.code || ''); })[0]; if (!y) { L.push({ date: x.date, code: x.code, s: e }); n++; } else if (num(y.s) == null) { y.s = e; n++; } }); });
    ((pb.rows || {}).stock || []).forEach(function (x) { var e = colOf('stock', 'end')[3](x); if (!(e > 0)) return; var L = b.rows.stock || (b.rows.stock = []);
      var y = L.filter(function (r) { return r.code === x.code && r.get === x.get && r.crop === x.crop; })[0]; if (!y) { L.push({ code: x.code, get: x.get, crop: x.crop, area: x.area, s: e }); n++; } else if (num(y.s) == null) { y.s = e; n++; } });
    return n;
  }
  function loadPrev(s, task, period) {
    var pp = prevPeriod(period);
    return S().surveyGet(S().surveyId(s.id, task, pp)).then(function (r) { return r && r.meta.formId === FORM.id ? { period: pp, body: r.body } : null; }, function () { return null; });
  }
  function guess(s) { var t = (s.species || '') + ' ' + (s.kind || ''); return /번식우/.test(t) ? ['bun'] : /비육우|한우/.test(t) ? ['bi'] : /육우/.test(t) ? ['yuk'] : /젖소|낙농/.test(t) ? ['milk'] : /돼지|돈/.test(t) ? ['pig'] : /산란/.test(t) ? ['egg'] : /육계/.test(t) ? ['broil'] : []; }

  var FORM = {
    id: 'chukbi_ilgye', ver: '2024', title: '축산물생산비 조사표 (일계부)', source: '2024년 축산물생산비 조사표(일계부).pdf',
    blank: function (s, task, period) {
      var b = { kinds: guess(s), herd: {}, mon: {}, rows: {}, base: { farmName: s.farmName || (s.name && s.name !== '없음' ? s.name : '') }, note: '', surveyDate: '', period: period };
      return loadPrev(s, task, period).then(function (p) { if (p) { b.kinds = (p.body.kinds || []).slice(); if (p.body.base && p.body.base.farmName) b.base.farmName = p.body.base.farmName; if (carry(b, p.body)) b.carried = p.period; } return b; });
    },
    render: render
  };

  function render(c) {
    var s = c.site, task = c.task, period = c.period, b = c.body, rev = c.rev, status = c.status, id = S().surveyId(s.id, task, period), dirty = false, dT = null, open = {};
    ['herd', 'mon', 'rows', 'base'].forEach(function (k) { if (!b[k]) b[k] = {}; }); if (!b.kinds) b.kinds = [];
    var dim = new Date(+period.slice(0, 4), +period.slice(5), 0).getDate();
    var root = A().openSheet('📋 ' + SV.periodLabel(period) + ' 일계부', '<div class="sv-ed lc"><div class="sv-top"><b>' + esc(FORM.title) + '</b> · ' + esc(SV.periodLabel(period)) + ' ' + SV.chip(status) +
      '<div class="muted sm">' + esc(A().dispName(s)) + ' · ' + esc(s.addr || '') + '</div><div class="muted sm">양식 ' + FORM.ver + '년 일계부 · 월말·합계는 자동 계산</div></div>' +
      '<label class="fld">축종 <small class="muted">(여러 개 고를 수 있음)</small></label><div class="sv-seg">' + Object.keys(HERD).map(function (k) { return '<label><input type="checkbox" data-kind="' + k + '"' + (b.kinds.indexOf(k) >= 0 ? ' checked' : '') + '> ' + HERD[k].label + '</label>'; }).join('') + '</div>' +
      '<div class="sv-2"><div><label class="fld">실제 조사일</label><input class="inp" type="date" id="lcDate" value="' + esc(b.surveyDate || '') + '"></div><div><label class="fld">농장명</label><input class="inp" id="lcFarm" value="' + esc(b.base.farmName || '') + '"></div></div>' +
      '<div class="lc-prev"><small id="lcCar">' + (b.carried ? '✓ ' + SV.periodLabel(b.carried) + ' 월말 값을 월초에 넣었습니다.' : '') + '</small><button type="button" class="btn sm" id="lcPrev">↩ 지난달 월말 가져오기</button></div>' +
      '<div id="lcBody"></div><label class="fld">비고</label><textarea class="inp" id="lcNote" rows="2">' + esc(b.note || '') + '</textarea>' +
      '<p class="muted sm">빈칸 = 응답 없음, 0 = 없음. 원문: ' + esc(FORM.source) + '</p>' +
      '<div class="sv-bar"><button class="btn" id="svTmp">임시저장</button><button class="btn primary" id="svDone">완료 저장</button><button class="btn cancel" id="svClose">닫기</button></div><div id="svMsg" class="sv-msg"></div></div>', { view: 'sv:' + id });
    var box = root.querySelector('#lcBody');
    function touch() { dirty = true; clearTimeout(dT); dT = setTimeout(function () { S().draftPut(id, b).catch(function () {}); }, 600); }

    /* 그리기 */
    function inp(attr, c2, r) {
      var v = r[c2[0]], t = c2[2];
      if (t === 'auto') return '<b class="lc-auto" data-auto="' + c2[0] + '">' + fmt(c2[3](r)) + '</b>';
      if (t === 'sel') return '<select class="inp sm" ' + attr + '><option value="">선택</option>' + opts(c2, r).map(function (o) { return '<option value="' + o[0] + '"' + (String(v) === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
      var ty = t === 'date' ? 'type="date"' : t === 'text' ? '' : 'inputmode="' + (t === 'int' || t === 'day' ? 'numeric' : 'decimal') + '"';
      var ph = t === 'amt' ? (c2[3](r) == null ? '수량×단가' : '자동 ' + fmt(c2[3](r))) : t === 'day' ? '1~' + dim : '';
      return '<input class="inp sm' + (t === 'text' || t === 'date' ? '' : ' n') + '" ' + ty + ' ' + attr + ' value="' + esc(v == null ? '' : v) + '" placeholder="' + ph + '">';
    }
    function herdSum(k, code) { var x = (b.herd[k] || {})[code]; return any(x, HK) ? '월초 ' + fmt(n0(x.s)) + ' → 월말 <b' + (herdEnd(x) < 0 ? ' class="bad"' : '') + '>' + fmt(herdEnd(x)) + '</b>' : '<span class="muted">입력 없음</span>'; }
    function herdTot(k) { var a = 0, e = 0, on = false; HERD[k].rows.forEach(function (r) { var x = (b.herd[k] || {})[r[0]]; if (any(x, HK)) { on = true; a += n0(x.s); e += herdEnd(x); } }); return on ? '월초 ' + fmt(a) + ' → 월말 ' + fmt(e) : '입력 없음'; }
    function sec(key, no, title, unit, sum, inner) { return '<details class="lc-sec" data-sec="' + key + '"' + (open[key] ? ' open' : '') + '><summary><b>' + no + '. ' + esc(title) + '</b><small data-sum="' + key + '">' + sum + '</small></summary><div class="muted sm">단위: ' + esc(unit) + '</div>' + inner + '</details>'; }
    function rowSum(t, r) {
      var d = T[t], a = []; if (r.day) a.push(r.day + '일'); if (r.date) a.push(r.date);
      d.cols.forEach(function (c2) { if (c2[2] === 'sel' && r[c2[0]] && ['get', 'sx', 'na'].indexOf(c2[0]) < 0) a.push(lab(c2, r).replace(/\(\d+\)$/, '')); });
      if (r.nm) a.push(r.nm);
      var q = d.sum.map(function (k) { var c2 = colOf(t, k), v = val(c2, r); return v == null || isNaN(v) ? '' : c2[1].replace(/ ?\(.*$/, '') + ' ' + fmt(v); }).filter(Boolean).join(' · ');
      return esc(a.join(' · ') || '새 줄') + (q ? '<small>' + esc(q) + '</small>' : '');
    }
    function tabSum(t) {
      var L = b.rows[t] || []; if (!L.length) return '0건';
      return L.length + '건 · ' + T[t].sum.map(function (k) { var c2 = colOf(t, k), v = 0; L.forEach(function (r) { v += val(c2, r) || 0; }); return c2[1].replace(/ ?\(.*$/, '') + ' ' + fmt(v); }).join(' · ');
    }
    function rowHtml(t, r, i) {
      return '<details class="lc-r" data-r="' + t + ':' + i + '"' + (open[t + ':' + i] ? ' open' : '') + '><summary data-rs>' + rowSum(t, r) + '</summary><div class="lc-g">' +
        T[t].cols.map(function (c2) { return '<label' + (c2[2] === 'text' || c2[2] === 'sel' ? ' class="w"' : '') + '><span>' + esc(c2[1]) + (T[t].need.indexOf(c2[0]) >= 0 ? ' *' : '') + '</span>' + inp('data-t="' + t + '" data-i="' + i + '" data-k="' + c2[0] + '"', c2, r) + '</label>'; }).join('') +
        '</div><button type="button" class="btn sm lc-del" data-del="' + t + ':' + i + '">🗑 이 줄 지우기</button></details>';
    }
    function draw() {
      var h = '';
      Object.keys(HERD).forEach(function (k) {
        var H = HERD[k]; if (!H.rows || (b.kinds.indexOf(k) < 0 && !b.herd[k])) return;
        h += sec('h_' + k, '1', H.label + ' 사육현황', '마리', herdTot(k), H.rows.map(function (r) {
          var x = (b.herd[k] || {})[r[0]] || {}, kk = k + ':' + r[0];
          return '<details class="lc-r" data-r="' + kk + '"' + (open[kk] ? ' open' : '') + '><summary><span>' + r[0] + ' ' + esc(r[1]) + '</span><small data-hs="' + kk + '">' + herdSum(k, r[0]) + '</small></summary><div class="lc-g">' +
            HC.concat(r[2] ? [['gz', '방목두수'], ['gd', '방목일수']] : []).map(function (c2) { return '<label><span>' + c2[1] + '</span>' + inp('data-h="' + kk + '" data-k="' + c2[0] + '"', [c2[0], c2[1], 'int'], x) + '</label>'; }).join('') + '</div></details>';
        }).join('') + (H.mon ? '<div class="lc-mt">월중 사육현황</div><div class="lc-g">' + H.mon.map(function (m) { return '<label><span>' + m[1] + '</span>' + inp('data-m="' + k + '" data-k="' + m[0] + '"', [m[0], m[1], 'int'], b.mon[k] || {}) + '</label>'; }).join('') + '</div>' : ''));
      });
      ORDER.forEach(function (t) {
        if (!shown(t, b)) return; var d = T[t];
        h += sec(t, d.no, d.title, d.unit, tabSum(t), (b.rows[t] || []).map(function (r, i) { return rowHtml(t, r, i); }).join('') + '<button type="button" class="btn full lc-add" data-add="' + t + '">＋ 한 줄 추가</button>' + (d.note ? '<p class="muted sm">' + esc(d.note) + '</p>' : ''));
      });
      box.innerHTML = (b.kinds.length ? '' : '<p class="muted">축종을 고르면 사육현황 표가 나옵니다.</p>') + h;
    }
    draw();

    /* 입력 */
    box.addEventListener('toggle', function (e) { var d = e.target, k = d.getAttribute && (d.getAttribute('data-r') || d.getAttribute('data-sec')); if (k) { if (d.open) open[k] = 1; else delete open[k]; } }, true);
    function onIn(e) {
      var i = e.target, k = i.getAttribute('data-k'); if (!k) return;
      var v = i.value.trim(); v = v === '' ? null : v;
      var hk = i.getAttribute('data-h'), mk = i.getAttribute('data-m'), t = i.getAttribute('data-t');
      if (hk) { var p = hk.split(':'), H = b.herd[p[0]] || (b.herd[p[0]] = {}); (H[p[1]] || (H[p[1]] = {}))[k] = v; box.querySelector('[data-hs="' + hk + '"]').innerHTML = herdSum(p[0], p[1]); box.querySelector('[data-sum="h_' + p[0] + '"]').textContent = herdTot(p[0]); }
      else if (mk) (b.mon[mk] || (b.mon[mk] = {}))[k] = v;
      else if (t) {
        var n = +i.getAttribute('data-i'), r = b.rows[t][n], el = i.closest('.lc-r'); r[k] = v;
        if (k === 'code' && (t === 'buy' || t === 'sell')) { var dc = colOf(t, 'div'), o = opts(dc, r); if (!o.some(function (x) { return x[0] === r.div; })) r.div = o.length === 1 ? o[0][0] : null; el.querySelector('[data-k="div"]').outerHTML = inp('data-t="' + t + '" data-i="' + n + '" data-k="div"', dc, r); }
        T[t].cols.forEach(function (c2) { if (c2[2] === 'auto') el.querySelector('[data-auto="' + c2[0] + '"]').textContent = fmt(c2[3](r)); if (c2[2] === 'amt') { var z = c2[3](r); el.querySelector('[data-k="' + c2[0] + '"]').placeholder = z == null ? '수량×단가' : '자동 ' + fmt(z); } });
        el.querySelector('[data-rs]').innerHTML = rowSum(t, r); box.querySelector('[data-sum="' + t + '"]').textContent = tabSum(t);
      }
      touch();
    }
    box.addEventListener('input', onIn);
    box.addEventListener('click', function (e) {
      var a = e.target.closest('[data-add]'), d = e.target.closest('[data-del]');
      if (a) { var t = a.getAttribute('data-add'), L = b.rows[t] || (b.rows[t] = []); Object.keys(open).forEach(function (k) { if (k.indexOf(t + ':') === 0) delete open[k]; }); L.push({}); open[t] = 1; open[t + ':' + (L.length - 1)] = 1; touch(); draw(); var n = box.querySelector('[data-r="' + t + ':' + (L.length - 1) + '"]'); if (n) n.scrollIntoView({ block: 'center' }); }
      if (d) { var q = d.getAttribute('data-del').split(':'), R = b.rows[q[0]][+q[1]]; if (Object.keys(R).some(function (k) { return R[k] != null; }) && !confirm('이 줄을 지울까요?')) return; b.rows[q[0]].splice(+q[1], 1); Object.keys(open).forEach(function (k) { if (k.indexOf(q[0] + ':') === 0) delete open[k]; }); touch(); draw(); }
    });
    root.querySelectorAll('[data-kind]').forEach(function (x) { x.addEventListener('change', function () { var k = x.getAttribute('data-kind'); b.kinds = b.kinds.filter(function (y) { return y !== k; }); if (x.checked) { b.kinds.push(k); open['h_' + k] = 1; } touch(); draw(); }); });
    root.querySelector('#lcDate').addEventListener('change', function (e) { b.surveyDate = e.target.value; touch(); });
    root.querySelector('#lcFarm').addEventListener('input', function (e) { b.base.farmName = e.target.value; touch(); });
    root.querySelector('#lcNote').addEventListener('input', function (e) { b.note = e.target.value; touch(); });
    root.querySelector('#lcPrev').addEventListener('click', function () {
      loadPrev(s, task, period).then(function (p) {
        if (!p) { A().toast(SV.periodLabel(prevPeriod(period)) + ' 일계부가 없습니다'); return; }
        (p.body.kinds || []).forEach(function (k) { if (b.kinds.indexOf(k) < 0) { b.kinds.push(k); root.querySelector('[data-kind="' + k + '"]').checked = true; } });
        var n = carry(b, p.body); if (n) { b.carried = p.period; touch(); }
        root.querySelector('#lcCar').textContent = n ? '✓ ' + SV.periodLabel(p.period) + ' 월말 값 ' + n + '개를 넣었습니다.' : '새로 넣을 빈칸이 없습니다. 이미 넣은 값은 바꾸지 않습니다.'; draw();
      });
    });

    /* 확인: err = 완료 저장을 막음, warn = 알리고 물어봄 */
    function check() {
      var err = [], warn = [], anyH = false, buy = {}, sell = {};
      function numOk(nm, v, t) { var x = num(v); if (x == null) return; if (isNaN(x)) err.push(nm + ': 숫자가 아닙니다'); else if (x < 0) err.push(nm + ': 0 이상이어야 합니다'); else if ((t === 'int' || t === 'day') && Math.floor(x) !== x) err.push(nm + ': 정수로 넣으세요'); else if (t === 'pct' && x > 100) err.push(nm + ': 0~100 사이여야 합니다'); else if (t === 'day' && (x < 1 || x > dim)) err.push(nm + ': 1~' + dim + ' 사이여야 합니다'); }
      if (!b.kinds.length) err.push('축종을 고르세요');
      Object.keys(b.herd).forEach(function (k) { HERD[k].rows.forEach(function (r) { var x = b.herd[k][r[0]]; if (!x) return; var nm = HERD[k].label + ' ' + r[1]; HC.concat([['gz', '방목두수'], ['gd', '방목일수']]).forEach(function (c2) { numOk(nm + ' ' + c2[1], x[c2[0]], 'int'); }); if (any(x, HK)) { anyH = true; if (herdEnd(x) < 0) err.push(nm + ': 월말이 0보다 작습니다'); } }); });
      Object.keys(b.mon).forEach(function (k) { (HERD[k].mon || []).forEach(function (m) { numOk(HERD[k].label + ' ' + m[1], b.mon[k][m[0]], 'int'); }); });
      ORDER.forEach(function (t) { (b.rows[t] || []).forEach(function (r, i) {
        var d = T[t], nm = d.no + '. ' + d.title + ' ' + (i + 1) + '번째 줄';
        d.need.forEach(function (k) { var c2 = colOf(t, k), v = c2[2] === 'sel' ? r[k] : val(c2, r); if (v == null || v === '') err.push(nm + ': ' + c2[1] + ' 없음'); });
        d.cols.forEach(function (c2) { if (['int', 'dec', 'pct', 'day', 'amt'].indexOf(c2[2]) >= 0) numOk(nm + ' ' + c2[1], r[c2[0]], c2[2]); });
        var e = d.cols.filter(function (c2) { return c2[0] === 'end'; })[0]; if (e && e[3](r) < 0) err.push(nm + ': ' + e[1] + '이 0보다 작습니다');
        if ((t === 'layer' || t === 'broiler') && any(r, HK)) anyH = true;
        if (num(r.ra) != null && num(r.rb) != null && Math.abs(n0(r.ra) + n0(r.rb) - 100) > 0.05) warn.push(nm + ': 부담비율 합이 ' + fmt(n0(r.ra) + n0(r.rb)) + '%입니다');
        if (t === 'buy' && r.div === '11' || t === 'sell' && r.div && r.div !== '31') { var hh = r.code && herdOf(r.code); if (hh) { var M = t === 'buy' ? buy : sell, kk = hh.join(':'); M[kk] = (M[kk] || 0) + n0(r.q); } }
      }); });
      if (!anyH && b.kinds.length) err.push('사육현황을 하나 이상 넣으세요 (0마리면 월초에 0)');
      /* 사육현황 ↔ 구입·판매 표 마릿수 */
      Object.keys(HERD).forEach(function (k) { (HERD[k].rows || []).forEach(function (r) { var x = (b.herd[k] || {})[r[0]] || {}, kk = k + ':' + r[0], nm = HERD[k].label + ' ' + r[1];
        if (n0(x.p) !== (buy[kk] || 0)) warn.push(nm + ': 사육현황 구입 ' + fmt(n0(x.p)) + '마리, 구입표 ' + fmt(buy[kk] || 0) + '마리');
        if (n0(x.l) + n0(x.c) !== (sell[kk] || 0)) warn.push(nm + ': 사육현황 판매+도태 ' + fmt(n0(x.l) + n0(x.c)) + '마리, 판매표 ' + fmt(sell[kk] || 0) + '마리'); }); });
      return { err: err, warn: warn };
    }
    function save(st) {
      var msg = root.querySelector('#svMsg'); msg.innerHTML = '';
      if (st === 'done') {
        var ck = check();
        if (ck.err.length) { msg.innerHTML = '<b>완료 전에 확인하세요</b><ul>' + ck.err.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; msg.scrollIntoView({ block: 'nearest' }); return; }
        if (ck.warn.length && !confirm('다음 값을 확인하세요.\n\n· ' + ck.warn.slice(0, 8).join('\n· ') + (ck.warn.length > 8 ? '\n· 그 밖에 ' + (ck.warn.length - 8) + '개' : '') + '\n\n맞으면 [확인]을 눌러 완료로 저장하세요.')) return;
      }
      b.savedAt = new Date().toISOString();
      S().surveyPut({ siteId: s.id, task: task, period: period, formId: FORM.id, formVer: FORM.ver, status: st }, b, rev).then(function (m) {
        rev = m.rev; dirty = false; clearTimeout(dT); A().toast(st === 'done' ? '완료로 저장했습니다' : '임시저장했습니다');
        if (st === 'done') A().openSite(s.id); else { var x = root.querySelector('.sv-top .sv-st'); if (x) x.outerHTML = SV.chip('draft'); }
      }, function (e) {
        S().draftPut(id, b).catch(function () {});
        msg.innerHTML = e && e.code === 'conflict' ? '<b>다른 창에서 이 조사표가 먼저 바뀌었습니다.</b> 지금 입력은 보관했습니다. 닫고 다시 열어 확인하세요.' : '<b>저장하지 못했습니다.</b> 입력은 보관했습니다. 저장공간을 확인하고 다시 누르세요.';
      });
    }
    root.querySelector('#svTmp').addEventListener('click', function () { save('draft'); });
    root.querySelector('#svDone').addEventListener('click', function () { save('done'); });
    root.querySelector('#svClose').addEventListener('click', function () { if (dirty) { clearTimeout(dT); S().draftPut(id, b).then(function () { A().toast('저장하지 않은 입력은 보관했습니다 (다시 열면 이어서)'); }, function () {}); } A().openSite(s.id); });
  }

  SV.register('agri/livecost', FORM);
})();
