/* 어디고 v7.7 — 농산물생산비 조사표 양식 (업무: 농비)
   · 원문: 2024년 농산물생산비 조사표.pdf (스캔본) — 표 1~18, 부호·단위를 그대로 옮김
   · 원문은 한 해 책자이고 줄마다 「투입월」을 적음 → 여기서는 한 달 = 한 건이라 투입월 = 조사월 (칸 없음)
   · 1~5번(가구원·경지·건물·기계·지번)은 가장 최근 달 조사표에서 이어받음. 6~18번은 그 달 것만
   · 저장: survey.js 와 같은 자리(OdigoStore.surveyPut, 기록별 암호화)
   · body = { crop, rows:{표:[{…}]}, none, base:{farmName}, visit:{st,who,ans,why}, note, surveyDate }
     건물·기계·지번 줄에는 번호 no 를 붙임 → 앞줄을 지워도 13·17번의 「공용 해당번호」가 어긋나지 않음 */
(function () {
  'use strict';
  var SV = window.OdigoSurvey; if (!SV || !SV.register) return;
  function A() { return window.OdigoApp; }
  function S() { return window.OdigoStore; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v) { if (v === '' || v == null) return null; var n = Number(String(v).replace(/,/g, '')); return isFinite(n) ? n : NaN; }
  function n0(v) { v = num(v); return v == null || isNaN(v) ? 0 : v; }
  function fmt(v) { return v == null || isNaN(v) ? '–' : (Math.round(v * 100) / 100).toLocaleString('ko-KR'); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  /* '이름 부호/이름 부호' → [[부호, '이름(부호)']] */
  function op(t) { return t.split('/').map(function (x) { var m = /^(.*) (\d+)$/.exec(x.trim()); return [m[2], m[1] + '(' + m[2] + ')']; }); }
  function un(t) { return t.split(' ').map(function (x) { return [x, x]; }); }

  /* ───── 조사대상 작물 ───── d1·d2 = 경지 현황 기준일, codes = 작물 부호 */
  var CROP = {
    rice: { label: '논벼', d1: '1월 1일', d2: '7월 1일', codes: ['111', '112', '113', '114', '115', '116'] },
    bean: { label: '콩', d1: '1월 1일', d2: '7월 1일', codes: ['131', '132'] },
    pepper: { label: '고추', d1: '1월 1일', d2: '7월 1일', codes: ['241', '247'] },
    garlic: { label: '마늘', d1: '전년 8월 1일', d2: '2월 1일', codes: ['242', '243'] },
    onion: { label: '양파', d1: '전년 8월 1일', d2: '2월 1일', codes: ['244'] }
  };
  /* ───── 부호표 ───── */
  var CROPS = op('메벼(조곡) 111/직파메벼(조곡) 112/밭벼메벼(조곡) 113/찰벼(조곡) 114/직파찰벼(조곡) 115/밭벼찰벼(조곡) 116/겉보리(조곡) 121/쌀보리(조곡) 122/기타맥류(조곡) 124/콩 131/검정콩 132/팥 133/녹두 134/기타두류 139/조 141/수수 142/옥수수 143/메밀 144/기타잡곡 149/고구마 151/감자 152/기타서류 159/' +
    '배추 211/양배추 212/시금치 213/상추 214/수박 221/참외 222/오이 223/호박 224/토마토(일반) 225/토마토(방울) 226/딸기 227/무 231/당근 232/고추 241/마늘(한지형) 242/마늘(난지형) 243/양파 244/파 245/생강 246/풋고추 247/양채류 251/기타채소류 261/' +
    '유채 311/참깨 312/들깨 313/땅콩 314/약용작물 321/기타특용 331/사과 401/배 402/복숭아 403/포도 404/감귤 405/감 406/기타과수 409/기타수원지 501/화훼 601/사료작물 711/인삼 721/담배 722/기타 731/임업작물 801');
  var PAID = op('재해보험금 논벼 901/재해보험금 고추 902/재해보험금 콩 903/재해보험금 마늘 904/재해보험금 양파 905/기타보상금 논벼 911/기타보상금 고추 912/기타보상금 콩 913/기타보상금 마늘 914/기타보상금 양파 915');
  var MACH = op('전동기 401/농용트랙터 402/동력경운기 403/관리기 404/원동기 기타 409/경운기 쟁기 411/트랙터 쟁기 412/경운기 로타리 413/트랙터 로타베이터 414/배토기 415/비닐피복기 416/무논정지기 417/논두렁조성기 418/로우더 421/경기 기타 429/보행형 이앙기 431/승용 이앙기 432/파종기 433/볍씨발아기 434/육묘용파종기 435/파종묘상이앙 기타 439/' +
    '제초기 441/휴대용제초기 442/비료살포기 443/동력분무기 444/인력분무기 445/대형물통(농약) 446/농약줄 447/제초시비방제 기타 449/양수기 451/관리 기타 459/콤바인, 자탈형 461/콤바인, 보통형 462/바인더 463/땅속작물수확기 464/탈곡기 465/풍구 466/수확 기타 469/건조기 471/선별기 472/세척기 473/도정기 474/저온저장고 475/저장판매가공 기타 479/' +
    '농업용동력운반차 481/경운기 트레일러 482/트랙터 트레일러 483/곡물이송기 484/곡물수집차 485/손수레 486/운반 기타 489/저울 501/공기압축기 502/기타대농구 509/육묘상자 511/수확상자 512/스프링쿨러 헤드 513/기타집합농구 519/모터싸이클 521/일반승용차 522/다목적승용차 523/화물트럭 524/소형승합차 525/자전거 526/기타자동차 529/개인용컴퓨터(PC) 531/기타생산관리기기 539');
  var LAND = op('논(일모작) 11/논(이모작) 12/일반밭 21/과수원 22/묘포등 23');
  var BUY = op('구입 1/자급 2'), USE = op('전용 1/공용 2');

  /* ───── 표 ─────
     칸 = [키, 이름, 종류, 목록/자동식]. 종류: text·int·dec·pct·date·ym(연월)·mm(1~12월)·yr(연도)·sel·auto
     keep = 다음 달로 이어받음, need = 완료할 때 꼭 있어야 할 칸, sum = 줄·표 요약에 보일 합계 */
  function add(ks) { return function (r) { return ks.some(function (k) { return num(r[k]) != null; }) ? ks.reduce(function (t, k) { return t + n0(r[k]); }, 0) : null; }; }
  var RATE = [['u1', '사용비율 농업 (%)', 'pct'], ['u2', '사용비율 가계 (%)', 'pct'], ['u3', '사용비율 겸업 (%)', 'pct'], ['u4', '사용비율 기타 (%)', 'pct'], ['y1', '내용연수 경과 (년)', 'dec'], ['y2', '내용연수 장래 (년)', 'dec']];
  var LANDC = [['code', '지목', 'sel', LAND], ['own', '자작지 (㎡)', 'dec'], ['rent', '차용지 (㎡)', 'dec'], ['tot', '합계 (㎡)', 'auto', add(['own', 'rent'])]];
  var HRS = ['fm', 'ff', 'hm', 'hf', 'xm', 'xf', 'vm', 'vf'];
  function inp4(code, div, unit, extra) {   /* 8~18번 공통 칸 */
    return [['nm', '품목명', 'text'], ['code', '부호', 'sel', op(code)]].concat(div ? [['div', '구분', 'sel', div]] : [], extra || [], [['q', '수량', 'dec']], unit ? [['u', '단위', 'sel', un(unit)]] : [['u', '단위', 'text']], [['a', '평가액 (원)', 'int']]);
  }
  var REF = [['ref', '공용일 때 해당번호 (3·4번 표)', 'int']];
  var T = {
    fam: { no: '1', part: 'Ⅰ. 농가 일반현황', title: '가구원 현황', unit: '명', keep: 1, need: ['rel', 'sx'], sum: [],
      cols: [['nm', '성명', 'text'], ['rel', '경영주와 관계', 'sel', op('경영주 01/배우자 02/미혼자녀 03/기혼자녀 04/손자녀 05/부모 06/조부모 07/미혼형제자매 08/기타 09/고용인 10')], ['sx', '성별', 'sel', op('남(내국인) 1/여(내국인) 2/남(외국인) 3/여(외국인) 4')], ['bd', '생년월일', 'date'],
        ['edu', '학력 (경영주만)', 'sel', op('무학 0/초등학교 1/중학교 2/고등학교 3/전문대학 4/대학교 5/대학원 6')], ['eds', '취학상태 (경영주만)', 'sel', op('미취학 0/졸업 1/재학 2/중퇴 3/휴학 4')], ['fw', '농업종사 여부', 'sel', op('상시종사자 1/임시종사자 2/종사하지 않음 3')], ['job', '취업상태', 'sel', op('근로자 1/자영업자 2/무급종사자 3/학생 4/무직 5')],
        ['ab', '노동능력 (%)', 'pct'], ['mi', '전입월', 'mm'], ['mo', '전출월', 'mm']], note: '매월 1일 현재 3개월 이상 숙식·생계를 같이하는 가구원' },
    land1: { no: '2-1', title: '조사기준일 경지 현황', unit: '㎡', keep: 1, need: ['code'], sum: ['own', 'rent', 'tot'], cols: LANDC, base: 'd1', note: '농가가 보유한 모든 경지. 대부지는 제외' },
    land2: { no: '2-2', title: '작물재배기준일 경지 현황', unit: '㎡', keep: 1, need: ['code'], sum: ['own', 'rent', 'tot'], cols: LANDC, base: 'd2' },
    bld: { no: '3', title: '건물 현황', unit: '년, ㎡, 천원', keep: 1, seq: 1, need: ['code'], sum: ['p'],
      cols: [['nm', '명칭 및 규격', 'text'], ['code', '부호', 'sel', op('주택 800/창고 810/헛간 820/원예시설물 830/기타건축물 890/소류지 900/기타구축물 990')], ['yr', '취득연도', 'yr']].concat(RATE, [['ar', '연면적 (㎡)', 'dec'], ['p', '재조달가격 (천원)', 'int'], ['mn', '연중 보유개월수', 'int'], ['r', '부담비율 (%)', 'pct']]),
      note: '조사대상 작물 생산에 쓴 건물만. 부담비율 = 건물 전체(면적·공간·기간) 중 조사작물에 쓴 비율' },
    mch: { no: '4', title: '기계·기구 현황', unit: '년, 개, 천원', keep: 1, seq: 1, need: ['code'], sum: ['p'],
      cols: [['nm', '명칭 및 규격(형식)', 'text'], ['code', '부호', 'sel', MACH], ['yr', '취득연도', 'yr']].concat(RATE, [['q', '수량 (개)', 'int'], ['p', '재조달가격 (천원)', 'int'], ['mn', '연중 보유개월수', 'int'], ['r', '부담비율 (%)', 'pct']]),
      note: '조사대상 작물 생산에 쓴 기계·기구만. 부담비율 = 총사용시간 중 조사작물에 쓴 시간 비율' },
    plot: { no: '5', part: 'Ⅱ. 토지용역비', title: '지번별 작물재배현황', unit: '㎡, 천원, kg', keep: 1, seq: 1, need: ['nm', 'code', 'ow', 'ar'], sum: ['ca', 'hq'],
      cols: [['nm', '지번', 'text'], ['code', '지목', 'sel', LAND], ['al', '속칭', 'text'], ['ow', '소유자 유형', 'sel', op('자작지 10/차용지(농가) 21/차용지(비농가) 22/차용지(국·공유지) 23/차용지(한국농촌공사) 24/차용지(기타) 25')], ['ar', '경지면적 (㎡)', 'dec'], ['av', '경작가능면적 (㎡)', 'dec'],
        ['pay', '지불형태', 'sel', op('자작지 1/현물(정률제) 2/현물(정액제) 3/현금(정률제) 4/현금(정액제) 5/무상임차 6')], ['rent', '연간임차료 (천원)', 'int'], ['crop', '작물', 'sel', CROPS], ['ty', '재배형태', 'sel', op('묘상 0/노지 1/시설 2/생산비제외 3')], ['ca', '재배면적 (㎡)', 'dec'],
        ['pl', '식부시기', 'ym'], ['hv', '수확시기', 'ym'], ['hq', '수확량 주산물 (kg·본·속·주)', 'dec'], ['bq', '수확량 부산물 (kg)', 'dec']], note: '한 지번에 작물이 둘이면 두 줄로 넣음. 자작지·친척 소유 토지는 인근 비슷한 토지의 임차료로 평가' },
    sale: { no: '6', title: '작물판매현황', unit: 'kg, 원', need: ['code'], sum: ['pa', 'ba'],
      cols: [['code', '작물·보상금 부호', 'sel', CROPS.concat(PAID)], ['pq', '주산물 판매량 (kg·본·속·주)', 'dec'], ['pa', '주산물 판매액 (원)', 'int'], ['pp', '주산물 현물단가 (원)', 'dec'], ['bq', '부산물 판매량 (kg)', 'dec'], ['ba', '부산물 판매액 (원)', 'int'], ['bp', '부산물 현물단가 (원)', 'dec']],
      note: '현물단가 = 자가소비·증여·현물거래·재고량이 있을 때. 작물피해보상금은 보상금 부호를 고르고 받은 금액을 「부산물 판매액」에 넣음' },
    labor: { no: '7', part: 'Ⅲ. 농업노동 투입내역', title: '농업노동 투입내역', unit: '시간, 원', need: ['code'], sum: ['hrs', 'pt'],
      cols: [['nm', '영농작업명', 'text'], ['code', '부호', 'sel', op('묘상작업 11/본논준비 12/파종작업 13/이식작업 14/본논관리 15/비료주기 16/제초 17/방제 18/수확 19/운반 21/건조 22/직접 기타 29/기획관리 31/구입 32/간접 기타 39')], ['fm', '가족 남', 'dec'], ['ff', '가족 여', 'dec'], ['hm', '고용 남', 'dec'], ['hma', '고용 남 평가액 (원)', 'int'], ['hf', '고용 여', 'dec'], ['hfa', '고용 여 평가액 (원)', 'int'],
        ['xm', '품앗이 남', 'dec'], ['xf', '품앗이 여', 'dec'], ['vm', '일손돕기 남', 'dec'], ['vf', '일손돕기 여', 'dec'], ['hrs', '사람 시간 계', 'auto', add(HRS)], ['pw', '동력', 'sel', MACH.concat([['999', '임차기계(999)']])], ['pt', '동력 사용시간', 'dec']], note: '조사대상 작물에 들인 모든 농업작업. 11~29 직접노동, 31~39 간접노동(생산관리)' },
    seed: { no: '8', part: 'Ⅳ. 농산물생산비 투입내역', title: '종묘비', cols: inp4('종자(국내) 11/종자(국외) 12/종묘(국내) 13/종묘(국외) 14', BUY, 'kg g') },
    fert: { no: '9', title: '비료비', cols: inp4('질소비료 15/인산비료 16/가리비료 17/복합비료 18/토지개량 19/기타무기비료 20/유기비료 21', BUY, 'kg') },
    pest: { no: '10', title: '농약비', cols: inp4('입·분제 22/유액·수화제 23', BUY, 'kg ㎖') },
    mat: { no: '11', title: '기타재료비', cols: inp4('비닐(㎡) 24/부직포(㎡) 25/상토(kg) 26/지주(개) 27/기타 28', BUY, '㎡ kg 개'), unitOf: { 24: '㎡', 25: '㎡', 26: 'kg', 27: '개' } },
    fuel: { no: '12', title: '수도광열비', cols: inp4('물(수도) 31/경유(ℓ) 32/휘발유(ℓ) 33/등유(ℓ) 34/전기(㎾) 35/기타 36', BUY, '㎥ ℓ ㎾'), unitOf: { 31: '㎥', 32: 'ℓ', 33: 'ℓ', 34: 'ℓ', 35: '㎾' }, note: '원문은 물(수도) 단위를 ㎡로 적음 → ㎥로 봄' },
    fix: { no: '13', title: '수리유지비', cols: inp4('생산관리기기 37/영농시설 38/수리구축 39/대농구 40/자동차 41', USE, '', REF), ref: { 37: 'mch', 38: 'bld', 39: 'bld', 40: 'mch', 41: 'mch' }, note: '공용이면 3번 건물 또는 4번 기계·기구 표의 번호를 넣음' },
    tool: { no: '14', title: '소농구비', cols: inp4('소농구 42', USE, '') },
    lease: { no: '15', title: '임차료', cols: inp4('자동차 43/대농구 44/건물 45/구축물 46/생산관리기기 47', null, ''), note: '여러 작물에 쓴 경우 조사대상 작물에 쓴 비율만 평가' },
    cons: { no: '16', title: '위탁영농비', cols: inp4('묘상 54/본논준비 55/파종 56/이식 57/본논관리 58/비료 59/제초 60/병충방제 61/수확 62/운반 63/건조 64/기타 65', null, '㎡ kg') },
    tax: { no: '17', title: '조세 및 기타비용', cols: inp4('토지세 66/건물세 67/차량세 68/환경개선금 69/차량보험 70/작물보험 71/기타 72', USE, '', REF), ref: { 68: 'mch', 69: 'mch', 70: 'mch' }, note: '부담비율을 알면 조사작물 부담분만, 모르면 공용으로. 68~70번이 공용이면 4번 기계·기구 표의 번호를 넣음' },
    mng: { no: '18', title: '생산관리비', cols: inp4('협회비 73/집회참가 74/영농교육 75/정보통신 76/사무용품 77/기타 78', USE, '') }
  };
  var ORDER = Object.keys(T);
  ORDER.forEach(function (t) { var d = T[t]; if (d.need) return; d.unit = '원'; d.need = ['code', 'a']; if (d.cols.some(function (c) { return c[0] === 'div'; })) d.need.push('div'); d.sum = ['a']; });   /* 8~18번 */
  var COSTS = ORDER.slice(ORDER.indexOf('seed')), MONTHLY = ORDER.filter(function (t) { return !T[t].keep; });
  function colOf(t, k) { return T[t].cols.filter(function (c) { return c[0] === k; })[0]; }
  function val(c, r) { return c[2] === 'auto' ? c[3](r) : num(r[c[0]]); }
  function lab(c, r) { var o = c[3].filter(function (x) { return x[0] === String(r[c[0]]); })[0]; return o ? o[1].replace(/\(\d+\)$/, '') : ''; }
  function short(c) { return c[1].replace(/ ?\(.*$/, ''); }
  function filled(r) { return Object.keys(r).some(function (k) { return k !== 'no' && r[k] != null; }); }
  var TIP = { 1: '자동차세(선납)', 3: '자동차 환경개선부담금(1기분)', 4: '고추 정식(4~5월)', 5: '논벼 정식(5~6월) · 콩 파종(5~6월) · 마늘 수확(5~7월)', 6: '자동차세(1기분) · 고추 수확(6~9월) · 양파 수확(6~7월)', 7: '재산세', 9: '재산세 · 자동차 환경개선부담금(2기분) · 마늘 파종(9~10월)', 10: '논벼 수확 · 콩 수확 · 양파 정식(10~11월)', 12: '자동차세(2기분)' };

  /* 이 달보다 앞선 가장 최근 농비 조사표 */
  function loadPrev(s, task, period) {
    return S().surveyList(s.id).then(function (L) {
      var m = L.filter(function (x) { return x.task === task && x.formId === FORM.id && x.period < period; }).sort(function (a, b) { return a.period < b.period ? 1 : -1; })[0];
      return m ? S().surveyGet(m.id).then(function (r) { return r ? { period: m.period, body: r.body } : null; }) : null;
    }).catch(function () { return null; });
  }
  function carry(b, pb) {   /* 비어 있는 표만 통째로 이어받음 → 이미 넣은 표는 그대로 */
    var n = 0;
    ORDER.forEach(function (t) { var L = ((pb.rows || {})[t] || []).filter(filled); if (!T[t].keep || !L.length || (b.rows[t] || []).some(filled)) return; b.rows[t] = JSON.parse(JSON.stringify(L)); n++; });
    return n;
  }
  function guess(s) { var t = [s.crop, s.kind, s.memo].join(' '), k = Object.keys(CROP).filter(function (x) { return t.indexOf(CROP[x].label) >= 0; }); return k.length === 1 ? k[0] : /논벼|벼/.test(s.crop || '') ? 'rice' : ''; }

  var FORM = {
    id: 'nongbi', ver: '2024', title: '농산물생산비 조사표', source: '2024년 농산물생산비 조사표.pdf',
    blank: function (s, task, period) {
      var b = { crop: guess(s), rows: {}, none: false, visit: {}, base: { farmName: s.farmName || (s.name && s.name !== '없음' ? s.name : '') }, note: '', surveyDate: '' };
      return loadPrev(s, task, period).then(function (p) { if (p) { b.crop = p.body.crop || b.crop; if (p.body.base && p.body.base.farmName) b.base.farmName = p.body.base.farmName; if (carry(b, p.body)) b.carried = p.period; } return b; });
    },
    render: render
  };

  function render(c) {
    var s = c.site, task = c.task, period = c.period, b = c.body, rev = c.rev, status = c.status, id = S().surveyId(s.id, task, period), dirty = false, dT = null, open = {};
    ['rows', 'base', 'visit'].forEach(function (k) { if (!b[k]) b[k] = {}; });
    var tip = TIP[+period.slice(5)], carTxt = function (p) { return '✓ ' + SV.periodLabel(p) + '의 1~5번 표를 가져왔습니다. 바뀐 것만 고치세요.'; };
    var root = A().openSheet('📋 ' + SV.periodLabel(period) + ' 농비', '<div class="sv-ed lc"><div class="sv-top"><b>' + esc(FORM.title) + '</b> · ' + esc(SV.periodLabel(period)) + ' ' + SV.chip(status) +
      '<div class="muted sm">' + esc(A().dispName(s)) + ' · ' + esc(s.addr || '') + '</div><div class="muted sm">양식 ' + FORM.ver + '년 · 투입월 = ' + (+period.slice(5)) + '월</div></div>' +
      '<label class="fld">조사대상 작물</label><div class="sv-seg">' + Object.keys(CROP).map(function (k) { return '<label><input type="radio" name="fcCrop" value="' + k + '"' + (b.crop === k ? ' checked' : '') + '> ' + CROP[k].label + '</label>'; }).join('') + '</div>' +
      '<div class="sv-2"><div><label class="fld">실제 조사일</label><input class="inp" type="date" id="fcDate" value="' + esc(b.surveyDate || '') + '"></div><div><label class="fld">농가명</label><input class="inp" id="fcFarm" value="' + esc(b.base.farmName || '') + '"></div></div>' +
      (tip ? '<p class="muted sm">📅 이 달 주요일정: ' + esc(tip) + '</p>' : '') +
      '<div class="lc-prev"><small id="fcCar">' + (b.carried ? carTxt(b.carried) : '') + '</small><button type="button" class="btn sm" id="fcPrev">↩ 지난 조사 가져오기</button></div>' +
      '<div id="fcBody"></div>' +
      '<div class="lc-mt">Ⅴ. 보조조사표 (변동내역이 없는 달)</div><label class="chk-all"><input type="checkbox" id="fcNone"' + (b.none ? ' checked' : '') + '> 이 달은 변동내역이 없습니다</label>' +
      '<div class="lc-g" id="fcVisit"' + (b.none ? '' : ' hidden') + '><label><span>조사여부</span><select class="inp sm" data-v="st"><option value="">선택</option><option value="1">조사</option><option value="2">미조사</option></select></label><label><span>조사담당자</span><input class="inp sm" data-v="who"></label><label><span>응답자</span><input class="inp sm" data-v="ans"></label><label><span>미조사 사유</span><input class="inp sm" data-v="why" placeholder="불응, 불능 등"></label></div>' +
      '<label class="fld">비고</label><textarea class="inp" id="fcNote" rows="2">' + esc(b.note || '') + '</textarea>' +
      '<p class="muted sm">빈칸 = 응답 없음, 0 = 없음. 무상으로 얻은 것과 자가생산물도 투입 당시 시가로 평가. 원문: ' + esc(FORM.source) + '</p>' +
      '<div class="sv-bar"><button class="btn" id="svTmp">임시저장</button><button class="btn primary" id="svDone">완료 저장</button><button class="btn cancel" id="svClose">닫기</button></div><div id="svMsg" class="sv-msg"></div></div>', { view: 'sv:' + id });
    var box = root.querySelector('#fcBody'); function $(q) { return root.querySelector(q); }
    function touch() { dirty = true; clearTimeout(dT); dT = setTimeout(function () { S().draftPut(id, b).catch(function () {}); }, 600); }

    function inp(attr, c2, r) {
      var v = r[c2[0]], t = c2[2];
      if (t === 'auto') return '<b class="lc-auto" data-auto="' + c2[0] + '">' + fmt(c2[3](r)) + '</b>';
      if (t === 'sel') return '<select class="inp sm" ' + attr + '><option value="">선택</option>' + c2[3].map(function (o) { return '<option value="' + o[0] + '"' + (v != null && String(v) === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
      var ty = t === 'date' ? 'type="date"' : t === 'ym' ? 'type="month"' : t === 'text' ? '' : 'inputmode="' + (t === 'dec' || t === 'pct' ? 'decimal' : 'numeric') + '"';
      return '<input class="inp sm' + (t === 'text' || t === 'date' || t === 'ym' ? '' : ' n') + '" ' + ty + ' ' + attr + ' value="' + esc(v == null ? '' : v) + '" placeholder="' + ({ mm: '1~12', yr: '예: 2015', ym: '예: 2026-05' }[t] || '') + '">';
    }
    function sums(t, L) { return T[t].sum.map(function (k) { var c2 = colOf(t, k), on = false, v = 0; L.forEach(function (r) { var x = val(c2, r); if (x != null && !isNaN(x)) { on = true; v += x; } }); return on ? short(c2) + ' ' + fmt(v) : ''; }).filter(Boolean).join(' · '); }
    function rowSum(t, r, i) {
      var d = T[t], a = [];
      if (r.nm) a.push(r.nm);
      ['rel', 'code', 'crop'].forEach(function (k) { var c2 = colOf(t, k); if (c2 && r[k]) a.push(lab(c2, r)); });
      var q = sums(t, [r]);
      return p2(d.seq ? r.no : i + 1) + ' ' + esc(a.join(' · ') || '새 줄') + (q ? '<small>' + esc(q) + '</small>' : '');
    }
    function tabSum(t) { var L = b.rows[t] || [], q = sums(t, L); return L.length + (t === 'fam' ? '명' : '건') + (q ? ' · ' + q : ''); }
    function cost() { var v = 0; COSTS.forEach(function (t) { (b.rows[t] || []).forEach(function (r) { v += n0(r.a); }); }); return 'Ⅳ. 농산물생산비 투입내역 — 계 ' + fmt(v) + '원'; }
    function rowHtml(t, r, i) {
      return '<details class="lc-r" data-r="' + t + ':' + i + '"' + (open[t + ':' + i] ? ' open' : '') + '><summary data-rs>' + rowSum(t, r, i) + '</summary><div class="lc-g">' +
        T[t].cols.map(function (c2) { return '<label' + (c2[2] === 'text' && c2[0] !== 'u' || c2[2] === 'sel' && c2[3].length > 4 ? ' class="w"' : '') + '><span>' + esc(c2[1]) + (T[t].need.indexOf(c2[0]) >= 0 ? ' *' : '') + '</span>' + inp('data-t="' + t + '" data-i="' + i + '" data-k="' + c2[0] + '"', c2, r) + '</label>'; }).join('') +
        '</div><button type="button" class="btn sm lc-del" data-del="' + t + ':' + i + '">🗑 이 줄 지우기</button></details>';
    }
    function draw() {
      ORDER.forEach(function (t) { if (!T[t].seq) return; var m = 0; (b.rows[t] || []).forEach(function (r) { m = Math.max(m, r.no || 0); }); (b.rows[t] || []).forEach(function (r) { if (!r.no) r.no = ++m; }); });
      box.innerHTML = ORDER.map(function (t) {
        var d = T[t], base = d.base && b.crop ? ' (' + CROP[b.crop][d.base] + ')' : '';
        return (d.part ? '<div class="lc-mt"' + (t === 'seed' ? ' id="fcCost"' : '') + '>' + (t === 'seed' ? cost() : d.part) + '</div>' : '') +
          '<details class="lc-sec" data-sec="' + t + '"' + (open[t] ? ' open' : '') + '><summary><b>' + d.no + '. ' + d.title + base + '</b><small data-sum="' + t + '">' + tabSum(t) + '</small></summary><div class="muted sm">단위: ' + d.unit + '</div>' +
          (b.rows[t] || []).map(function (r, i) { return rowHtml(t, r, i); }).join('') + '<button type="button" class="btn full lc-add" data-add="' + t + '">＋ 한 줄 추가</button>' + (d.note ? '<p class="muted sm">' + esc(d.note) + '</p>' : '') + '</details>';
      }).join('');
    }
    draw();

    box.addEventListener('toggle', function (e) { var d = e.target, k = d.getAttribute && (d.getAttribute('data-r') || d.getAttribute('data-sec')); if (k) { if (d.open) open[k] = 1; else delete open[k]; } }, true);
    box.addEventListener('input', function (e) {
      var i = e.target, k = i.getAttribute('data-k'), t = i.getAttribute('data-t'); if (!k) return;
      var n = +i.getAttribute('data-i'), r = b.rows[t][n], el = i.closest('.lc-r'), v = i.value.trim(); r[k] = v === '' ? null : v;
      var U = T[t].unitOf; if (k === 'code' && U && U[v]) { r.u = U[v]; el.querySelector('[data-k="u"]').value = r.u; }   /* 부호에 적힌 단위 */
      T[t].cols.forEach(function (c2) { if (c2[2] === 'auto') el.querySelector('[data-auto="' + c2[0] + '"]').textContent = fmt(c2[3](r)); });
      el.querySelector('[data-rs]').innerHTML = rowSum(t, r, n); box.querySelector('[data-sum="' + t + '"]').textContent = tabSum(t); $('#fcCost').textContent = cost();
      touch();
    });
    function shut(t) { Object.keys(open).forEach(function (k) { if (k.indexOf(t + ':') === 0) delete open[k]; }); }
    box.addEventListener('click', function (e) {
      var a = e.target.closest('[data-add]'), d = e.target.closest('[data-del]');
      if (a) {
        var t = a.getAttribute('data-add'), L = b.rows[t] || (b.rows[t] = []), r = {}; shut(t); if (t === 'tool') r.code = '42'; if (t === 'fert') r.u = 'kg'; if (t === 'fam' && !L.length) r.rel = '01';
        L.push(r); open[t] = 1; open[t + ':' + (L.length - 1)] = 1; touch(); draw(); box.querySelector('[data-r="' + t + ':' + (L.length - 1) + '"]').scrollIntoView({ block: 'center' });
      }
      if (d) { var q = d.getAttribute('data-del').split(':'); if (filled(b.rows[q[0]][+q[1]]) && !confirm('이 줄을 지울까요?')) return; b.rows[q[0]].splice(+q[1], 1); shut(q[0]); touch(); draw(); }
    });
    root.querySelectorAll('[name="fcCrop"]').forEach(function (x) { x.addEventListener('change', function () { b.crop = x.value; touch(); draw(); }); });
    $('#fcDate').addEventListener('change', function (e) { b.surveyDate = e.target.value; touch(); });
    $('#fcFarm').addEventListener('input', function (e) { b.base.farmName = e.target.value; touch(); });
    $('#fcNote').addEventListener('input', function (e) { b.note = e.target.value; touch(); });
    $('#fcNone').addEventListener('change', function (e) { b.none = e.target.checked; $('#fcVisit').hidden = !b.none; touch(); });
    root.querySelectorAll('[data-v]').forEach(function (x) { var k = x.getAttribute('data-v'); x.value = b.visit[k] || ''; x.addEventListener('input', function () { b.visit[k] = x.value; touch(); }); });
    $('#fcPrev').addEventListener('click', function () {
      loadPrev(s, task, period).then(function (p) {
        if (!p) { A().toast('이 달보다 앞선 농비 조사표가 없습니다'); return; }
        var n = carry(b, p.body); if (n) { b.carried = p.period; touch(); draw(); }
        $('#fcCar').textContent = n ? carTxt(p.period) : '새로 가져올 표가 없습니다. 이미 넣은 표는 바꾸지 않습니다.';
      });
    });

    /* 확인: err = 완료 저장을 막음, warn = 알리고 물어봄 */
    function check() {
      var err = [], warn = [], R = function (t) { return b.rows[t] || []; };
      if (!b.crop) err.push('조사대상 작물을 고르세요');
      ORDER.forEach(function (t) { var d = T[t], seen = {}; R(t).forEach(function (r, i) {
        var nm = d.no + '. ' + d.title + ' ' + p2(d.seq ? r.no : i + 1) + '번';
        d.need.forEach(function (k) { if (r[k] == null || r[k] === '') err.push(nm + ': ' + colOf(t, k)[1] + ' 없음'); });
        d.cols.forEach(function (c2) {
          var k = c2[2], raw = r[c2[0]], x = num(raw), q = nm + ' ' + c2[1]; if (raw == null || ['int', 'dec', 'pct', 'mm', 'yr', 'ym'].indexOf(k) < 0) return;
          if (k === 'ym') { if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(raw)) err.push(q + ': 2026-05처럼 넣으세요'); return; }
          if (isNaN(x)) err.push(q + ': 숫자가 아닙니다'); else if (x < 0) err.push(q + ': 0 이상이어야 합니다'); else if (k !== 'dec' && k !== 'pct' && Math.floor(x) !== x) err.push(q + ': 정수로 넣으세요');
          else if (k === 'pct' && x > 100) err.push(q + ': 0~100 사이여야 합니다'); else if (k === 'mm' && (x < 1 || x > 12)) err.push(q + ': 1~12 사이여야 합니다'); else if (k === 'yr' && (x < 1900 || x > +period.slice(0, 4))) err.push(q + ': 연도를 확인하세요'); else if (c2[0] === 'mn' && x > 12) err.push(q + ': 12 이하여야 합니다');
        });
        if (t === 'land1' || t === 'land2') { if (r.code && seen[r.code]) err.push(nm + ': 같은 지목이 두 번 있습니다'); seen[r.code] = 1; }
        if (t === 'bld' || t === 'mch') { var u = add(['u1', 'u2', 'u3', 'u4'])(r); if (u != null && Math.abs(u - 100) > 0.05) warn.push(nm + ': 사용비율 합이 ' + fmt(u) + '%입니다'); }
        if (t === 'plot') {
          if (num(r.av) != null && n0(r.av) > n0(r.ar)) warn.push(nm + ': 경작가능면적이 경지면적보다 큽니다');
          if (num(r.ca) != null && n0(r.ca) > n0(r.ar)) warn.push(nm + ': 재배면적이 경지면적보다 큽니다');
          if (r.pl && r.hv && r.hv < r.pl) err.push(nm + ': 수확시기가 식부시기보다 앞입니다');
          if (r.ow && r.pay && (r.ow === '10') !== (r.pay === '1')) warn.push(nm + ': 소유자 유형과 지불형태가 맞지 않습니다');
        }
        if (t === 'labor') { if (n0(r.hm) > 0 && num(r.hma) == null) warn.push(nm + ': 고용 남 평가액이 없습니다'); if (n0(r.hf) > 0 && num(r.hfa) == null) warn.push(nm + ': 고용 여 평가액이 없습니다'); if (n0(r.pt) > 0 && !r.pw) warn.push(nm + ': 동력 이름이 없습니다'); }
        if (t === 'sale' && +r.code > 900 && num(r.ba) == null) err.push(nm + ': 보상금은 부산물 판매액에 넣으세요');
        if (d.ref && d.ref[r.code] && r.div === '2') { var g = d.ref[r.code]; if (num(r.ref) == null) err.push(nm + ': 공용 해당번호 없음 (' + T[g].no + '번 표)'); else if (!R(g).some(function (x) { return x.no === num(r.ref); })) warn.push(nm + ': ' + T[g].no + '번 표에 ' + r.ref + '번이 없습니다'); }
      }); });
      if (R('fam').length && R('fam').filter(function (r) { return r.rel === '01'; }).length !== 1) warn.push('1. 가구원 현황: 경영주가 1명이 아닙니다');
      if (b.crop && R('plot').length && !R('plot').some(function (r) { return CROP[b.crop].codes.indexOf(r.crop) >= 0; })) warn.push('5. 지번별 작물재배현황에 조사대상 작물(' + CROP[b.crop].label + ')이 없습니다');
      var has = MONTHLY.some(function (t) { return R(t).length; });
      if (b.none) { if (has) err.push('6~18번에 입력이 있습니다. 「변동내역이 없습니다」를 끄거나 입력을 지우세요'); if (!b.visit.st) err.push('보조조사표: 조사여부를 고르세요'); if (b.visit.st === '2' && !b.visit.why) err.push('보조조사표: 미조사 사유를 넣으세요'); }
      else if (!has) err.push('6~18번에 입력이 없습니다. 변동이 없는 달이면 아래 「변동내역이 없습니다」를 켜세요');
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

  SV.register('agri/farmcost', FORM);
})();
