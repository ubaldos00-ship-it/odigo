/* 어디고 v2.7 — 지도·조사구·방문 (통합 2단계, 설계: 설계/v2.4) · v2.8: 나 조사하러 간다(safety.js) 연결·안전 연락 설정·공유 위치 링크 열기
   · v4.0: 백업·공유 파일 암호 직접 입력(2번 확인), 답례품 화면 기본값·업무 순서, 시트 제목 줄로도 크기 조절, 카드 아래 핀 모양·색 바로가기,
           생산량 작물별 색(새 작물은 안 쓰인 색 자동), 어디고 지도 안 길찾기(nav.js) 연결
   · v3.9: 시트 뒤로 가기(‹)·닫기 동그라미 버튼, 주소 복사 버튼, 핀 누르면 핀이 시트 위로·카드 닫으면 보던 업무 목록으로, 목록 행은 위치만 이동(카드 안 열림),
           드롭다운 고르면 그 핀으로 이동·시도›시군구›읍면동 트리식, 모든 업무 ＋추가(주소로 입력·이름/주소 필수, 작물재배 층·조사구·주소 필수, 이름 없으면 「없음」),
           전체/메모 보기·메모 표시, 연락처(이름·휴대폰·사무실·집·직급·관계), 방문 기록(메모) 날짜별 결과(조사완료·부분완료·부재중·재방문),
           작물재배 변동 사항(합필·분필·밭으로·논으로·건물건축·편입증감·유휴지·기타, 바로 저장)·지도에서 필지 찍어 지번 표시,
           생산량 층·조사구가 같은 작물재배 카드에 생산량 작물명, 내 설정 주요업무분야 여러 개(고른 분야만 지도에), 답례품·수첩·달력 월별 지급 기록과 월별 조회 화면,
           업무별 핀 기본 모양·색이 모두 다르게(생산량 = 물방울)
   · v3.8: 조사구 번호(#순번, 읍면동별·바꾸면 나머지 당김), 목록(리동 주소·메모·수정·삭제·번호 순), 조사구 입력(번호·시도~읍면동·초입주소 확인·작물재배 필수칸), 지도에서 위치 수정, 시트(지도 움직임·크기 조절·접기·핀이 시트 위로), 카카오·네이버 지도 앱 버튼, 핀·글자 확대 단계별 크기(텐아르와 같은 값)
   · v3.7: 핀 글자 텐아르 방식 — 핀 위 조사명(남색), 핀 아래 조사별 정보(갈색): 작물재배=읍면동 층-조사구, 가축=축종·이름·농장·읍면동 등. 가축·축비에 축종·농장명 칸
   · v3.6: 확대·축소 버튼 왼쪽 아래 + 확대 단계 표시, 핀 제목 항상 표시(레이어에서 켜고 끄기), 작물재배는 읍면동별 색(텐아르와 같은 색), 검색창 아래 KAKAO·NAVER 빠른 버튼
   · v3.5: 텐아르 방식 핀 — 기본 동그라미(좌표 가운데에 놓여 가까운 핀은 겹쳐 보임), 이름표는 상자 없이 테두리 글자
   · v3.4: 조사구 삭제(전체·업무별·선택), 텐아르 파일 가져오기 버튼을 ⓘ에 바로
   · v3.2: 텐아르 내보내기 파일로도 가져오기(홈 화면 앱은 저장소가 따로)
   · v3.1: 텐아르 핀 가져오기(files.js), 가져온 자료는 이름이 같으면 최신으로 갱신
   · v3.0: 핀 모양·색·이름표를 업무(조사 유형)별로, 업무별 자료 공유·엑셀 올리기(files.js) 연결
   · v2.9: 조사구 항목(조사구번호·층·카드·구분), 업무별 핀 모양·색·이름표 설정, 핀 안 번호(조사별·읍면동 순서), 목록 드롭다운 필터, 내 위치 3단(이동·방향·해제)
   · 배경지도: MapLibre + VWorld WMTS (레이어 패널은 layers.js)
   · 검색: 내 조사구(이 기기) → 카카오 주소·장소
   · 자료: 프로필·조사구·방문 기록을 store.js가 암호화해 이 기기에만 저장 (서버 전송 없음)
     - 조사구(site)와 방문 기록(visit)을 분리 → 같은 곳을 여러 날 방문 가능
     - 업무분야·조사 유형·작물을 각각 저장, 집계 열쇠 = 분야id/유형id (사회과 고용 ≠ 대행 고용)
     - 지역은 법정동(B) 기준: 시도 › 시군구 › 읍면동 › 리 (카카오 coord2RegionCode B)
   · 길찾기: 외부 지도 앱(네이버·카카오·T맵) 연결 */
(function () {
  'use strict';

  var APP_VERSION = 'v9.6';
  var ODIGO_HOME = 'https://ubaldos00-ship-it.github.io/odigo/';
  /* 키는 HTML에 노출되는 공개키 — 두 서비스 모두 허용 도메인(https://ubaldos00-ship-it.github.io)으로 제한됨 */
  var VWORLD_API_KEY = '00EB5BC0-22B4-3B7E-89D1-341699F7CE05';
  var KAKAO_JS_KEY = 'd714e9625ae9e816526288f6cde536a9';
  var GAS_URL = 'https://script.google.com/macros/s/AKfycby132T2PIJQ8VPKhQLzQZaxEUBwC6c-7N-h60PGsx3MpU0O58qD7Lg5OJqhvQjD4SJoww/exec';   // 어디고 카운터(GA4 Apps Script)

  var OPENED_BY_PIN = /[?&]pin=/.test(location.search);   /* 카톡으로 받은 위치 링크로 열면 처음 설정 창을 바로 띄우지 않음 */
  var VIEW_KEY = 'odigo_view_v1';
  var BASE_KEY = 'odigo_base_v1';

  /* ───────── 업무분야·조사 유형 (id는 바꾸지 않음) ───────── */
  var CROPS = ['마늘', '양파', '감자', '논벼', '고추', '참깨', '사과', '배', '겉보리', '쌀보리', '밀', '고구마', '무', '배추', '콩'];
  var DIVISIONS = [
    { id: 'agri', name: '농어업과', short: '농어업', color: '#2f9e44', types: [
      { id: 'area', name: '재배면적' }, { id: 'prod', name: '생산량', crops: CROPS }, { id: 'rice', name: '쌀값' }, { id: 'farmsale', name: '농판' },
      { id: 'livecost', name: '축비' }, { id: 'livestock', name: '가축' }, { id: 'farmecon', name: '농가경제' }, { id: 'farmcost', name: '농비' },
      { id: 'census', name: '농림어업' }, { id: 'grain', name: '양곡' }, { id: 'etc', name: '기타농업' }] },
    { id: 'econ', name: '경제과', short: '경제', color: '#1971c2', types: [
      { id: 'mining', name: '광제조업' }, { id: 'service', name: '서비스업' }, { id: 'constr', name: '건설경기' }, { id: 'online', name: '온라인' },
      { id: 'price', name: '물가' }, { id: 'etc', name: '기타경제' }] },
    { id: 'social', name: '사회과', short: '사회', color: '#9c36b5', types: [
      { id: 'household', name: '가계' }, { id: 'econact', name: '경제활동' }, { id: 'employ', name: '고용' }, { id: 'etc', name: '기타사회' }] },
    { id: 'region', name: '지역과', short: '지역', color: '#e67700', types: [
      { id: 'univ', name: '대학교' }, { id: 'inst', name: '연구원' }, { id: 'sido', name: '시도' }, { id: 'sigungu', name: '시군구' }] },
    { id: 'support', name: '지원과', short: '지원', color: '#0c8599', types: [
      { id: 'agency', name: '유관기관' }, { id: 'company', name: '업체' }, { id: 'etc', name: '기타지원' }] },
    { id: 'proxy', name: '대행업무(기타)', short: '대행', color: '#5c5f66', types: [
      { id: 'employ', name: '고용' }, { id: 'census', name: '농림어업' }, { id: 'finance', name: '가계금융' }] }
  ];
  var UNASSIGNED_COLOR = '#f07a22';
  var KINDS = ['논', '밭', '대지', '축사', '응답자집', '기타'];   /* 조사구 「구분」 */
  /* v3.8: 핀 모양 12가지 */
  var SHAPES = [['circle', '동그라미'], ['square', '네모'], ['diamond', '마름모'], ['triangle', '세모'], ['star', '별'], ['hexagon', '육각형'],
    ['pentagon', '오각형'], ['octagon', '팔각형'], ['tridown', '역삼각형'], ['cross', '십자'], ['ring', '도넛'], ['drop', '물방울']];
  var LABEL_FIELDS = [['type', '조사명'], ['name', '이름'], ['addr', '주소'], ['floorCard', '층-카드'], ['josaguNo', '조사구번호'], ['crop', '작물']];
  var DEFAULT_LABEL = ['name'];
  /* 핀 모양·색·이름표는 업무(조사 유형)별: 열쇠 = 분야id/유형id. 정하지 않으면 업무마다 다른 기본색 */
  var TYPE_PALETTE = ['#2f9e44', '#1971c2', '#e8590c', '#9c36b5', '#c2255c', '#0c8599', '#f08c00', '#5f3dc4', '#66a80f', '#d6336c', '#495057', '#1098ad'];
  function styleKey(divId, typeId) { return divId ? divId + '/' + (typeId || '_') : '_none'; }
  /* v3.9: 모든 업무의 기본 모양·색이 서로 다르게 — 전체 업무를 한 줄로 세운 순번으로 색(12가지)·모양(10가지)을 돌려 씀
     (같은 과 안에서는 색도 모양도 겹치지 않음). 작물재배 = 동그라미, 생산량 = 물방울은 고정 */
  var FIXED_SHAPE = { 'agri/area': 'circle', 'agri/prod': 'drop' };
  function globalIdx(divId, typeId) {
    var n = 0;
    for (var i = 0; i < DIVISIONS.length; i++) {
      var d = DIVISIONS[i];
      for (var k = 0; k < d.types.length; k++) {
        var key = d.id + '/' + d.types[k].id;
        if (FIXED_SHAPE[key]) { if (d.id === divId && d.types[k].id === typeId) return -1; continue; }
        if (d.id === divId && d.types[k].id === typeId) return n;
        n++;
      }
    }
    return -2;
  }
  function defaultColor(divId, typeId) {
    var d = divOf(divId); if (!d) return UNASSIGNED_COLOR;
    if (divId === 'agri' && typeId === 'prod') return '#0ca678';
    var i = globalIdx(divId, typeId);
    if (i === -2) return d.color;
    if (i === -1) return '#2f9e44';
    return TYPE_PALETTE[i % TYPE_PALETTE.length];
  }
  /* v3.8: 기본 모양은 업무마다 다르게(업무 이름으로 정해져 늘 같음). 작물재배는 텐아르처럼 동그라미 */
  function defaultShape(divId, typeId) {
    if (!divId) return 'circle';
    var fx = FIXED_SHAPE[divId + '/' + typeId]; if (fx) return fx;
    var rest = SHAPES.map(function (x) { return x[0]; }).filter(function (x) { return x !== 'circle' && x !== 'drop'; });
    var i = globalIdx(divId, typeId);
    return i < 0 ? 'circle' : rest[i % rest.length];
  }
  function pinStyleOf(divId, typeId) {
    var P = (db.profile && db.profile.pinStyle) || {};
    var ps = P[styleKey(divId, typeId)] || {};
    return { color: ps.color || defaultColor(divId, typeId), shape: ps.shape || defaultShape(divId, typeId) };
  }
  function labelFieldsOf(divId, typeId) { var L = (db.profile && db.profile.pinLabel) || {}; var pl = L[styleKey(divId, typeId)]; return Array.isArray(pl) ? pl : DEFAULT_LABEL; }
  function floorCard(s) { return [s.floor, s.card].filter(function (x) { return x != null && String(x).trim() !== ''; }).join('-'); }
  /* v3.7 핀 글자 (텐아르 방식): 위 = 조사명, 아래 = 조사별 정보 (사용자 지정 2026-11-07) */
  var TOP_ALIAS = { 'agri/area': '작물재배' };
  function pad0(v, n) { v = String(v == null ? '' : v).trim(); return /^\d+$/.test(v) ? ('0000' + v).slice(-Math.max(n, v.length)) : v; }
  function emdOf(s) {
    if (s.region && s.region.emd) return s.region.emd;
    var m = String(s.addr || '').match(/(\S+(?:읍|면|동|가))(?=\s|$)/); return m ? m[1] : '';
  }
  function memoPick(s, key) { var m = String(s.memo || '').match(new RegExp(key + '\\s+([^/]+)')); return m ? m[1].trim() : ''; }
  function speciesOf(s) { return s.species || memoPick(s, '축종'); }
  function farmOf(s) { return s.farmName || memoPick(s, '농장'); }
  /* 생산량: 읍면동 리 번지 (주소에서 시도·시군구를 뺀 나머지) */
  function addrTail(s) {
    var a = String(s.addr || '').trim(), e = emdOf(s);
    if (!inKorea(s.lat, s.lng)) return a;   /* v9.6 */
    if (e && a.indexOf(e) >= 0) return a.slice(a.indexOf(e));
    return a.replace(/^(\S+\s+){1,2}/, '');
  }
  function topText(s) {
    if (!s.division) return '';
    if (s.type === 'prod' && s.division === 'agri') return s.crop || '생산량';
    var t = typeOf(s.division, s.type);
    return TOP_ALIAS[s.division + '/' + s.type] || (t ? t.name : '');
  }
  function bottomText(s) {
    var e = emdOf(s), nm = nameOf(s);
    var key = s.division + '/' + s.type;
    if (key === 'agri/area') {
      var fc = [s.floor ? pad0(s.floor, 2) : '', s.josaguNo ? pad0(s.josaguNo, 4) : ''].filter(Boolean).join('-');
      return [e, fc].filter(Boolean).join(' ');
    }
    if (key === 'agri/prod') return addrTail(s) || e;
    if (key === 'agri/livestock') return [speciesOf(s), nm, farmOf(s), e].filter(Boolean).join(' ');
    if (isFarm(s)) return [s.kind, nm, e].filter(Boolean).join(' ');
    return [nm, e].filter(Boolean).join(' ');   /* 축비·쌀값(정미소)·농가경제·양곡·농림어업 등 / 다른 과도 우선 이름 + 읍면동 */
  }
  /* v3.9: 이름이 없으면 「없음」 */
  function nameOf(s) { var n = String(s.name || '').trim(); return !n || n === '이름 없는 조사구' ? '없음' : n; }
  function divOf(id) { for (var i = 0; i < DIVISIONS.length; i++) if (DIVISIONS[i].id === id) return DIVISIONS[i]; return null; }
  function typeOf(divId, typeId) { var d = divOf(divId); if (!d) return null; for (var i = 0; i < d.types.length; i++) if (d.types[i].id === typeId) return d.types[i]; return null; }
  /* 작물재배(농어업과 재배면적)는 읍면동별 색 — 텐아르 eupColor 와 같은 색표·계산이라 두 앱에서 같은 색 */
  var EUP_COLORS = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16', '#06b6d4', '#d946ef', '#eab308', '#22c55e'];
  function eupColor(name) { name = String(name || ''); var h = 0; for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0; return EUP_COLORS[h % EUP_COLORS.length]; }
  function emdKey(s) { var r = s.region || {}; return [r.sido || '', r.sigungu || '', r.emd || ''].join('|'); }
  function areaByEmd() { return !(db.profile && db.profile.areaByEmd === false); }
  /* v4.0 생산량 작물별 색: 처음 보는 작물은 아직 안 쓴 색을 골라 저장(무작위 순서) */
  var CROP_PALETTE = ['#e03131', '#f08c00', '#2f9e44', '#1971c2', '#9c36b5', '#c2255c', '#0c8599', '#5f3dc4', '#66a80f', '#e8590c', '#1098ad', '#d6336c', '#862e9c', '#364fc7', '#a61e4d', '#087f5b'];
  var cropSaveT = null;
  function prodByCrop() { return !(db.profile && db.profile.prodByCrop === false); }
  function cropColor(crop) {
    if (!db.profile) return eupColor(crop);
    var cc = db.profile.cropColors = db.profile.cropColors || {};
    if (!cc[crop]) {
      var used = Object.keys(cc).map(function (k) { return cc[k].toLowerCase(); });
      var free = CROP_PALETTE.filter(function (c) { return used.indexOf(c) < 0; });
      var pool = free.length ? free : CROP_PALETTE;
      cc[crop] = pool[Math.floor(Math.random() * pool.length)];
      clearTimeout(cropSaveT); cropSaveT = setTimeout(function () { if (ready && window.OdigoStore && !OdigoStore.isBlocked()) OdigoStore.save(db); }, 500);
    }
    return cc[crop];
  }
  function siteColor(s) {
    if (s.division === 'agri' && s.type === 'prod' && s.crop && prodByCrop()) return cropColor(s.crop);
    if (s.division === 'agri' && s.type === 'area' && areaByEmd() && s.region && s.region.emd) {
      var ec = db.profile && db.profile.emdColors && db.profile.emdColors[emdKey(s)];
      return ec || eupColor(s.region.emd);
    }
    return pinStyleOf(s.division, s.type).color;
  }
  function siteLabel(s) {
    var d = divOf(s.division); if (!d) return '미분류';
    var t = typeOf(s.division, s.type);
    return d.name + (t ? ' · ' + t.name : '') + (s.crop ? ' · ' + s.crop : '');
  }

  /* ───────── 공통 ───────── */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function fmtTime(ts) { var d = new Date(ts); return d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function dateStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function todayStr() { return dateStr(new Date()); }
  function nowIso() { return new Date().toISOString(); }

  var toastTimer = null;
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  }
  window.OdigoToast = toast;

  function loadJSON(key, dflt) { try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? dflt : v; } catch (e) { return dflt; } }
  function saveJSON(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch (e) { return false; } }

  /* ───────── 자료 (store.js가 암호화 저장) ───────── */
  var db = { v: 2, profile: null, sites: [], visits: [] };
  var ready = false, storeStatus = '';
  var activeDiv = null;   /* 오른쪽 분야 버튼으로 고른 분야 (null = 전체) */
  function persist() {
    if (!ready) return;
    if (window.OdigoStore && !OdigoStore.isBlocked()) OdigoStore.save(db);
    else warnNotSaved();
    renderMarkers(); updateCounts(); renderDivBtns();
  }
  var notSavedShown = 0;
  function warnNotSaved() { if (Date.now() - notSavedShown > 8000) { notSavedShown = Date.now(); toast('지금은 이 기기에 저장되지 않습니다 (ⓘ에서 확인)'); } }
  if (window.OdigoStore) OdigoStore.onError = function () { toast('이 기기에 저장하지 못했습니다 (저장공간·사생활 보호 모드 확인)'); };
  /* v5.0 다른 탭(창)에서 바뀐 기록을 이 화면에 반영 · conflict = 이 탭 변경이 다른 탭 변경과 겹쳐 저장하지 않음 */
  var remoteToastAt = 0;
  if (window.OdigoStore) OdigoStore.onRemote = function (list, conflict) {
    list.forEach(function (x) {
      if (x.store === 'kv') { if (x.id === 'profile') db.profile = x.value; return; }
      var arr = x.store === 'sites' ? db.sites : x.store === 'visits' ? db.visits : null; if (!arr) return;
      for (var i = 0; i < arr.length; i++) if (String(arr[i].id) === String(x.id)) break;
      if (x.value == null) { if (i < arr.length) arr.splice(i, 1); }
      else if (i < arr.length) arr[i] = x.value; else arr.push(x.value);
    });
    renderMarkers(); updateCounts(); renderDivBtns();
    if (conflict) toast('다른 창에서 먼저 바꾼 내용이 있어 그 내용으로 맞췄습니다. 방금 고친 것을 확인해 주세요');
    else if (Date.now() - remoteToastAt > 10000) { remoteToastAt = Date.now(); toast('다른 창에서 바꾼 내용을 반영했습니다'); }
  };

  function findSite(id) { for (var i = 0; i < db.sites.length; i++) if (db.sites[i].id === id) return db.sites[i]; return null; }
  function visitsOf(siteId) { return db.visits.filter(function (v) { return v.siteId === siteId; }); }
  function todayVisit(siteId) { var t = todayStr(); for (var i = 0; i < db.visits.length; i++) { var v = db.visits[i]; if (v.siteId === siteId && v.date === t) return v; } return null; }
  function todayPlanned() {
    var t = todayStr();
    return db.visits.filter(function (v) { return v.date === t && v.planned && findSite(v.siteId); }).sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  }
  function todayOrderOf(siteId) { var tl = todayPlanned(); for (var i = 0; i < tl.length; i++) if (tl[i].siteId === siteId) return i + 1; return 0; }
  function visitedToday(siteId) { var v = todayVisit(siteId); return !!(v && v.events && v.events.length); }

  function addSite(o) {
    var s = { id: uid(), name: o.name || '', addr: o.addr || '', lat: +o.lat, lng: +o.lng, memo: o.memo || '',
      josaguNo: o.josaguNo || '', floor: o.floor || '', card: o.card || '', kind: o.kind || '', species: o.species || '', farmName: o.farmName || '',
      contacts: o.contacts || [], changes: o.changes || [], jibuns: o.jibuns || [], gifts: o.gifts || {},
      division: o.division || null, type: o.type || null, crop: o.crop || null, region: o.region || null, createdAt: nowIso(), updatedAt: nowIso() };
    db.sites.push(s); persist();
    if (!s.region || s.region.status !== 'ok' && s.region.status !== 'manual') fillRegion(s);
    return s;
  }
  function touch(s) { s.updatedAt = nowIso(); }
  function setToday(siteId, on) {
    var v = todayVisit(siteId), tl = todayPlanned();
    if (on) {
      var next = tl.length ? (tl[tl.length - 1].order || 0) + 1 : 1;
      if (!v) { v = { id: uid(), siteId: siteId, date: todayStr(), planned: true, order: next, status: 'todo', events: [], createdAt: nowIso(), updatedAt: nowIso() }; db.visits.push(v); }
      else if (!v.planned) { v.planned = true; v.order = next; v.updatedAt = nowIso(); }
    } else if (v) {
      if (v.events && v.events.length) { v.planned = false; v.updatedAt = nowIso(); }   /* 기록은 남기고 목록에서만 뺌 */
      else db.visits = db.visits.filter(function (x) { return x !== v; });
    }
    persist();
  }
  /* v3.9 방문 기록(메모): 날짜별 결과(조사완료·부분완료·부재중·재방문·기타) + 메모 */
  var VISIT_RESULTS = [['done', '조사완료', '#2b8a3e'], ['partial', '부분완료', '#1971c2'], ['absent', '부재중', '#e8590c'], ['revisit', '재방문', '#9c36b5'], ['etc', '기타', '#5c5f66']];
  function resultOf(id) { for (var i = 0; i < VISIT_RESULTS.length; i++) if (VISIT_RESULTS[i][0] === id) return VISIT_RESULTS[i]; return null; }
  function visitOn(siteId, date) { for (var i = 0; i < db.visits.length; i++) { var v = db.visits[i]; if (v.siteId === siteId && v.date === date) return v; } return null; }
  function addVisitEvent(siteId, note, date, result) {
    date = date || todayStr();
    var v = visitOn(siteId, date);
    if (!v) { v = { id: uid(), siteId: siteId, date: date, planned: false, order: 0, status: 'done', events: [], createdAt: nowIso(), updatedAt: nowIso() }; db.visits.push(v); }
    v.events = v.events || [];
    var at = date === todayStr() ? nowIso() : new Date(date + 'T12:00:00').toISOString();
    v.events.push({ at: at, status: result || 'done', note: note || '', noTime: date !== todayStr() || undefined });
    if (result) v.result = result;
    v.status = 'done'; v.updatedAt = nowIso();
    persist();
  }
  /* 가장 최근 방문 결과 (목록 표시용) */
  function lastResult(siteId) {
    var best = null;
    db.visits.forEach(function (v) { if (v.siteId === siteId && v.result && (!best || v.date > best.date)) best = v; });
    return best;
  }
  function deleteSite(siteId) {
    db.sites = db.sites.filter(function (s) { return s.id !== siteId; });
    db.visits = db.visits.filter(function (v) { return v.siteId !== siteId; });
    persist();
    if (window.OdigoStore && OdigoStore.surveyDeleteBySite) OdigoStore.surveyDeleteBySite(siteId).catch(function () {});   /* v5.1 그 핀의 조사표도 */
  }

  /* ───────── 지도 ───────── */
  function tileUrl(layer, ext) { return 'https://api.vworld.kr/req/wmts/1.0.0/' + VWORLD_API_KEY + '/' + layer + '/{z}/{y}/{x}.' + ext; }
  var view = loadJSON(VIEW_KEY, null);
  /* 배경·하이브리드 선택은 레이어 패널(layers.js, odigo_layers_v2)이 관리. 첫 화면 깜빡임을 막으려고 여기서 미리 읽음 */
  var lyrSet = loadJSON('odigo_layers_v2', null);
  var base = lyrSet ? lyrSet.base : loadJSON(BASE_KEY, 'Sat');
  var hybridOn = lyrSet ? !!(lyrSet.ov && lyrSet.ov.hybrid) : base === 'Sat';

  var OSM_ATT = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> 기여자';
  /* ───────── v9.6 해외 ─────────
     우리나라 밖이면 브이월드·카카오 자료가 없으므로 지도·주소·검색을 OpenStreetMap 계열로 바꿈.
     우리나라 = 아래 다각형 안(대마도는 밖, 백령도·제주·독도는 안) */
  var KR_POLY = [[124, 32], [127.6, 32], [128.9, 34.5], [129.6, 35.1], [132.3, 37], [132.3, 38.7], [128, 38.75], [126, 37.95], [124, 38.1]];
  function inKorea(lat, lng) {
    if (!isFinite(lat) || !isFinite(lng)) return true;
    var r = false;
    for (var i = 0, j = KR_POLY.length - 1; i < KR_POLY.length; j = i++) {
      var a = KR_POLY[i], b = KR_POLY[j];
      if ((a[1] > lat) !== (b[1] > lat) && lng < (b[0] - a[0]) * (lat - a[1]) / (b[1] - a[1]) + a[0]) r = !r;
    }
    return r;
  }
  function wrapLng(x) { return ((x + 180) % 360 + 360) % 360 - 180; }
  var OS_KEY = 'odigo_osBase', osOn = false, osAt = 0;
  function centerAbroad() { var c = map.getCenter(); return !inKorea(c.lat, wrapLng(c.lng)); }
  /* 화면 가운데가 해외이거나 아주 멀리 본 화면(브이월드 그림이 없는 단계)이면 해외 지도 */
  function syncAbroad() {
    var ab = centerAbroad(), on = ab || map.getZoom() < 5.5, sat = loadJSON(OS_KEY, 'map') === 'sat';
    if (osOn !== on) { osAt = Date.now(); vwFail = []; }
    osOn = on;
    ['base', 'sat', 'hybrid'].forEach(function (id) { if (map.getLayer(id)) { if (on) map.setLayerZoomRange(id, 23, 24); else map.setLayerZoomRange(id, 0, 24); } });
    [['os-map', on && !sat], ['os-sat', on && sat], ['os-lab', on && sat]].forEach(function (x) {
      var v = x[1] ? 'visible' : 'none';
      if (map.getLayer(x[0]) && map.getLayoutProperty(x[0], 'visibility') !== v) map.setLayoutProperty(x[0], 'visibility', v);
    });
    document.body.classList.toggle('abroad', ab);
    var bar = $('osBar');
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'osBar'; bar.className = 'os-bar';
      bar.innerHTML = '<span>🌏 해외</span><button type="button" data-os="map">지도</button><button type="button" data-os="sat">위성</button><button type="button" data-os="g">구글 지도 ↗</button>';
      document.body.appendChild(bar);
      bar.addEventListener('click', function (e) {
        var b = e.target.closest('[data-os]'); if (!b) return;
        var k = b.getAttribute('data-os');
        if (k === 'g') { var c = map.getCenter(); openGoogle('at', c.lat, wrapLng(c.lng), map.getZoom()); return; }
        saveJSON(OS_KEY, k); syncAbroad();
        if (k === 'sat' && map.getZoom() > 15) toast('해외 위성은 10m급이라 가까이 보면 흐립니다 · 자세히는 「구글 지도」');
      });
    }
    bar.hidden = !ab;
    bar.querySelectorAll('[data-os]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-os') === (sat ? 'sat' : 'map')); });
  }
  /* 구글 지도는 키 없이 링크로만 엶 (좌표만 보냄) */
  function openGoogle(kind, lat, lng, z) {
    var p = (+lat).toFixed(6) + ',' + (+lng).toFixed(6), B = 'https://www.google.com/maps/';
    var u = kind === 'pano' ? B + '@?api=1&map_action=pano&viewpoint=' + p : kind === 'dir' ? B + 'dir/?api=1&destination=' + p
      : kind === 'at' ? B + '@?api=1&map_action=map&center=' + p + '&zoom=' + Math.round((z || 15) + 1) + '&basemap=satellite' : B + 'search/?api=1&query=' + p;
    window.open(u, '_blank', 'noopener');
  }
  /* 주소·장소: Photon(OpenStreetMap 자료, 키 없음). 검색 글자와 좌표만 보냄 */
  var PHOTON = 'https://photon.komoot.io/';
  function photon(path) {
    var ac = window.AbortController ? new AbortController() : null, t = ac && setTimeout(function () { ac.abort(); }, 8000);
    return fetch(PHOTON + path + '&lang=en', ac ? { signal: ac.signal } : {}).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (d) { clearTimeout(t); return d && d.features || []; }, function () { clearTimeout(t); return null; });
  }
  function phAddr(p) {
    var st = [p.housenumber, p.street].filter(Boolean).join(' '), out = [];
    [st || (p.name || ''), p.locality, p.district, p.city, p.county, p.state, p.country].forEach(function (x) { if (x && out.indexOf(x) < 0) out.push(x); });
    return out.join(', ');
  }
  function phRegion(p) {
    var city = p.city || p.county || p.state || p.country || '';
    return { basis: 'osm', sido: p.country || '', sigungu: city, emd: p.district || p.locality || (p.county !== city && p.county) || city, ri: '', status: 'ok', at: nowIso() };
  }
  function photonSearch(q) {
    var c = map.getCenter(), near = centerAbroad() ? '&lat=' + c.lat.toFixed(3) + '&lon=' + wrapLng(c.lng).toFixed(3) : '';
    return photon('api/?limit=15&q=' + encodeURIComponent(q) + near).then(function (fs) {
      return fs && fs.filter(function (f) { return f.properties.countrycode !== 'KR'; }).map(function (f) {
        var p = f.properties, g = f.geometry.coordinates;
        return { kind: '해외', name: p.name || phAddr(p), addr: phAddr(p), lat: g[1], lng: g[0], region: phRegion(p) };
      });
    });
  }
  var phCache = {};
  function photonAt(lat, lng) {
    var k = (+lat).toFixed(5) + ',' + (+lng).toFixed(5);
    if (phCache[k]) return phCache[k];
    var r = photon('reverse?lat=' + (+lat).toFixed(6) + '&lon=' + (+lng).toFixed(6)).then(function (fs) {
      if (!fs) delete phCache[k];
      return fs && fs[0] ? fs[0].properties : null;
    });
    return (phCache[k] = r);
  }

  var map = new maplibregl.Map({
    container: 'map',
    style: {
      version: 8,
      sources: {
        base: { type: 'raster', tiles: [tileUrl('Base', 'png')], tileSize: 256, maxzoom: 19, attribution: '© <a href="https://www.vworld.kr" target="_blank" rel="noopener">VWorld</a>' },
        sat: { type: 'raster', tiles: [tileUrl('Satellite', 'jpeg')], tileSize: 256, maxzoom: 19, attribution: '© <a href="https://www.vworld.kr" target="_blank" rel="noopener">VWorld</a>' },
        hybrid: { type: 'raster', tiles: [tileUrl('Hybrid', 'png')], tileSize: 256, maxzoom: 19 },
        /* v9.6 해외 지도: 지도 = OpenStreetMap, 위성 = EOX Sentinel-2(2016, CC BY 4.0, 10m급) + 글자. 모두 키 없음 */
        'os-map': { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 19, attribution: OSM_ATT },
        'os-sat': { type: 'raster', tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'], tileSize: 256, maxzoom: 14, attribution: '<a href="https://cloudless.eox.at" target="_blank" rel="noopener">EOxCloudless</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016) <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>' },
        'os-lab': { type: 'raster', tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/overlay_bright_3857/default/g/{z}/{y}/{x}.png'], tileSize: 256, maxzoom: 17, attribution: OSM_ATT }
      },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': '#eef1ef' } },
        { id: 'base', type: 'raster', source: 'base', layout: { visibility: base === 'Base' ? 'visible' : 'none' } },
        { id: 'sat', type: 'raster', source: 'sat', layout: { visibility: base === 'Sat' ? 'visible' : 'none' } },
        { id: 'hybrid', type: 'raster', source: 'hybrid', layout: { visibility: hybridOn ? 'visible' : 'none' } },
        { id: 'os-map', type: 'raster', source: 'os-map', layout: { visibility: 'none' } },
        { id: 'os-sat', type: 'raster', source: 'os-sat', layout: { visibility: 'none' } },
        { id: 'os-lab', type: 'raster', source: 'os-lab', layout: { visibility: 'none' } }
      ]
    },
    center: view ? [view.lng, view.lat] : [127.9, 36.2],
    zoom: view ? view.z : 6.6,
    maxZoom: 19,
    attributionControl: { compact: true }
  });
  /* v3.6: 확대·축소 버튼은 왼쪽 아래, 그 위에 축척 막대와 확대 단계(레벨) */
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-left');
  map.addControl(new maplibregl.ScaleControl({ maxWidth: 90, unit: 'metric' }), 'bottom-left');
  (function () {
    function Lv() {}
    /* 레벨 표시 옆에 KAKAO·NAVER (같은 크기) */
    Lv.prototype.onAdd = function (m) {
      this._el = document.createElement('div'); this._el.className = 'maplibregl-ctrl lv-row';
      this._el.innerHTML = '<span class="zoom-level"></span><button type="button" data-quick="kakao" class="qm-kakao">KAKAO</button><button type="button" data-quick="naver" class="qm-naver">NAVER</button><button type="button" data-pv3d class="qm-3d">3D</button>';
      var el = this._el.querySelector('.zoom-level'); function up() { el.textContent = '레벨 ' + m.getZoom().toFixed(1); } m.on('zoom', up); up(); return this._el;
    };
    Lv.prototype.onRemove = function () { this._el.remove(); };
    map.addControl(new Lv(), 'bottom-left');
  })();
  map.on('moveend', syncAbroad); map.on('move', function () { if ((centerAbroad() || map.getZoom() < 5.5) !== osOn && map.isStyleLoaded()) syncAbroad(); }); map.on('load', syncAbroad);   /* v9.6 */
  map.on('moveend', function () { var c = map.getCenter(); saveJSON(VIEW_KEY, { lng: +c.lng.toFixed(6), lat: +c.lat.toFixed(6), z: +map.getZoom().toFixed(2) }); });
  var tileErrShown = false;
  /* v5.4 브이월드가 안 될 때(점검·장애): 바로 바꾸지 않고 팝업으로 물어본 뒤 카카오·네이버 지도로 전환
     · 브이월드 지도 그림(배경·항공·하이브리드·지적도 등)이 30초 안에 4장 넘게 실패하고, 성공보다 실패가 많으면 물어봄
     · 「그대로 두기」를 누르면 30분 동안 다시 묻지 않음 · 길 안내 중에는 팝업 대신 알림만 */
  var vwFail = [], vwOk = [], vwAskedAt = 0;
  function isVw(e) { var u = e && e.error && (e.error.url || (e.error.message || '')) || ''; return /vworld/i.test(u) || (e && /^(base|sat|hybrid)$/.test(e.sourceId || '')); }
  map.on('data', function (e) { if (e && e.dataType === 'source' && e.tile && /^(base|sat|hybrid)$/.test(e.sourceId || '')) { vwOk.push(Date.now()); if (vwOk.length > 40) vwOk.shift(); } });
  map.on('error', function (e) {
    if (isVw(e)) {
      if (osOn || centerAbroad() || map.getZoom() < 5.5 || Date.now() - osAt < 4000) return;   /* v9.6 해외·아주 먼 화면은 브이월드 자료가 없는 것이 정상 */
      var now = Date.now(); vwFail.push(now);
      vwFail = vwFail.filter(function (t) { return now - t < 30000; }); vwOk = vwOk.filter(function (t) { return now - t < 30000; });
      if (vwFail.length >= 4 && vwFail.length > vwOk.length && now - vwAskedAt > 1800000) { vwAskedAt = now; askVworldDown(); }
      return;
    }
    if (!tileErrShown && e && e.sourceId) { tileErrShown = true; toast('배경지도 일부를 불러오지 못했습니다'); }
  });
  function askVworldDown() {
    if (document.body.classList.contains('nav-mode')) { toast('브이월드 지도가 응답하지 않습니다 · 안내가 끝나면 KAKAO 버튼으로 바꿀 수 있습니다'); return; }
    if (!window.OdigoLayers || !OdigoLayers.openAlt) { toast('브이월드 지도가 응답하지 않습니다 (점검 중일 수 있음)'); return; }
    var body = openSheet('🗺 브이월드 지도가 안 됩니다',
      '<p>브이월드 지도가 응답하지 않습니다. 브이월드 <b>점검 중</b>이거나 연결 문제일 수 있습니다.</p>' +
      '<p class="muted">카카오·네이버 지도: 핀·오늘 방문 번호·내 위치는 보이지만 지적도·주변정보는 안 보이고 회전(방향 추적)이 안 됩니다(북쪽이 위). 임시 지도(OpenStreetMap): 어디고 지도 그대로라 회전·3D·길 안내·주변정보가 되고, 지적도만 없습니다. 조사표·목록·길찾기 계산은 어느 쪽이든 그대로 됩니다.</p>' +
      '<div class="row"><button class="btn primary" id="vwKakao" style="flex:1">🟡 카카오 지도로 보기</button><button class="btn" id="vwNaver" style="flex:1">🟢 네이버 지도로</button></div>' +
      '<div class="row"><button class="btn full" id="vwOsm">🧭 임시 지도 (OpenStreetMap · 회전·3D·핀·주변정보 그대로, 지적도 없음)</button></div>' +
      '<div class="row"><button class="btn cancel full" id="vwStay">그대로 두기 (30분 동안 묻지 않음)</button></div>' +
      '<p class="muted">브이월드가 다시 되면 카카오·네이버 화면 위쪽 「× 어디고 지도로」를 누르세요. 언제든 왼쪽 아래 KAKAO·NAVER 버튼으로도 바꿀 수 있습니다.</p>');
    body.querySelector('#vwKakao').addEventListener('click', function () { closeSheet(); OdigoLayers.openAlt('kakao'); });
    body.querySelector('#vwNaver').addEventListener('click', function () { closeSheet(); OdigoLayers.openAlt('naver'); });
    body.querySelector('#vwStay').addEventListener('click', function () { closeSheet(); });
    body.querySelector('#vwOsm').addEventListener('click', function () { closeSheet(); useOsm(true); });
  }
  /* 임시 지도: 어디고 지도(MapLibre) 안에서 배경 그림만 OpenStreetMap 으로 → 회전·3D·길 안내·핀·주변정보 그대로
     (OpenStreetMap 타일 사용 규칙: 출처 표시, 잠깐 쓰는 용도 — 브이월드가 되면 돌아가기) */
  function useOsm(on) {
    if (on) {
      if (!map.getSource('osm')) map.addSource('osm', { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> 기여자' });
      if (!map.getLayer('osm')) map.addLayer({ id: 'osm', type: 'raster', source: 'osm' }, 'base');
      ['base', 'sat', 'hybrid'].forEach(function (id) { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none'); });
      var bar = $('osmBar');
      if (!bar) { bar = document.createElement('div'); bar.id = 'osmBar'; bar.className = 'osm-bar'; document.body.appendChild(bar); }
      bar.innerHTML = '임시 지도(OpenStreetMap) 사용 중 <button type="button">브이월드로 돌아가기</button>';
      bar.hidden = false;
      bar.querySelector('button').onclick = function () { useOsm(false); };
      toast('임시 지도로 바꿨습니다 · 브이월드가 되면 위쪽 「브이월드로 돌아가기」');
    } else {
      if (map.getLayer('osm')) map.removeLayer('osm');
      var b = (window.OdigoLayers && OdigoLayers.base && OdigoLayers.base()) || 'Sat';
      if (map.getLayer(b === 'Base' ? 'base' : 'sat')) map.setLayoutProperty(b === 'Base' ? 'base' : 'sat', 'visibility', 'visible');
      if (b !== 'Base' && map.getLayer('hybrid')) map.setLayoutProperty('hybrid', 'visibility', 'visible');
      var bar2 = $('osmBar'); if (bar2) bar2.hidden = true;
      vwFail = []; vwAskedAt = 0;
      toast('브이월드 지도로 돌아갔습니다');
    }
  }

  /* ───────── 조사구 핀 (HTML 마커 = 레이어보다 항상 위) ───────── */
  var markers = {};
  var mapFilter = null;   /* 목록에서 「지도에서 보기」로 고른 조건 (분야·유형·작물·드롭다운) */
  /* v3.9: 내 설정에서 고른 주요업무분야(여러 개)만 지도에 (미분류는 늘 표시) */
  function myDivs() {
    var p = db.profile || {};
    var a = Array.isArray(p.divisions) && p.divisions.length ? p.divisions : (p.division ? [p.division] : []);
    return a.filter(function (x) { return divOf(x); });
  }
  function visibleSites() {
    if (mapFilter) return filterSites(mapFilter);
    /* 내 설정에서 분야를 직접 고른 뒤부터 적용 (예전 설정은 모두 표시) */
    var md = db.profile && Array.isArray(db.profile.divisions) ? myDivs() : [];
    return db.sites.filter(function (s) {
      if (activeDiv) return activeDiv === '_none' ? !s.division : s.division === activeDiv;
      return !s.division || !md.length || md.indexOf(s.division) >= 0;
    });
  }
  /* v3.8 조사구 번호(#): 텐아르처럼 같은 업무·작물·읍면동 안의 순번 = 가는 순서. 저장값(no) → 이름의 #숫자 → 조사구번호 순 */
  function groupKey(s) { var r = s.region || {}; return [s.division || '_', s.type || '_', s.crop || '_', r.status === 'ok' ? (r.sido + r.sigungu + r.emd) : '?'].join('|'); }
  function noOf(s) {
    if (s.no) return +s.no;
    var m = String(s.name || '').match(/#(\d+)/); if (m) return +m[1];
    return seqCache[s.id] || 0;
  }
  function groupOf(s) { var k = groupKey(s); return db.sites.filter(function (x) { return groupKey(x) === k; }); }
  function sortByNo(list) { return list.slice().sort(function (a, b) { return (noOf(a) || 1e9) - (noOf(b) || 1e9) || natCmp(a.josaguNo, b.josaguNo) || natCmp(a.createdAt, b.createdAt); }); }
  /* 번호를 바꾸면 같은 묶음의 다른 번호가 밀리거나 당겨짐 (5 → 3 이면 3·4 가 4·5 로) */
  function renumber(s, newNo) {
    var g = sortByNo(groupOf(s)).filter(function (x) { return x !== s; });
    newNo = Math.max(1, Math.min(g.length + 1, parseInt(newNo, 10) || g.length + 1));
    g.splice(newNo - 1, 0, s);
    g.forEach(function (x, i) { if (x.no !== i + 1) { x.no = i + 1; touch(x); } });
  }
  /* ───────── v8.9 농가(사람) 묶기: 농비·농가경제·축비 = 읍면동마다 한 사람, 그 아래 논·밭·대지 여러 건 (텐아르 방식) ─────────
     같은 사람 = ① 농가 표시(fid)가 같음(「이 농가에 추가」로 등록, 다른 읍면동의 논·밭도 됨)
                 ② 같은 업무·이름·읍면동 (전화번호가 둘 다 있고 다르면, 또는 fid 가 서로 다르면 다른 사람)
     대표(rep) = 첫 번째로 등록한 대지, 없으면 첫 등록 핀. 자료는 핀마다 그대로 두고 화면에서만 묶음 */
  var FARM_TYPES = { farmcost: 1, farmecon: 1, livecost: 1 };
  function isFarmType(div, type) { return div === 'agri' && !!FARM_TYPES[type]; }
  function isFarm(s) { return isFarmType(s.division, s.type); }
  function farmNm(s) { var n = nameOf(s).replace(/#\d+/g, '').trim(); return n === '없음' ? '' : n; }
  function farmTel(s) { var c = (s.contacts || [])[0] || {}; return String(c.mobile || c.home || c.office || '').replace(/\D/g, ''); }
  function farmGroups(list) {
    var gs = [], byF = {}, byK = {}, of = {};
    list.filter(isFarm).map(function (s, i) { return { s: s, i: i, at: String(s.createdAt || '') }; })
      .sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : a.i - b.i; })
      .forEach(function (x) {
        var s = x.s, nm = farmNm(s), tel = farmTel(s), r = regionKey(s), k = [s.type, nm, r ? [r.sido, r.sigungu, r.emd].join(' ') : '?'].join('|'), fk = s.fid ? s.type + '|' + s.fid : '';
        var g = fk && byF[fk] || nm && (byK[k] || []).filter(function (y) { return (!y.tel || !tel || y.tel === tel) && (!y.fid || !s.fid || y.fid === s.fid); })[0];
        if (!g) { g = { name: nm, fid: '', tel: '', list: [] }; gs.push(g); }
        if (nm && (byK[k] = byK[k] || []).indexOf(g) < 0) byK[k].push(g);
        if (fk) { byF[fk] = g; g.fid = g.fid || s.fid; }
        g.tel = g.tel || tel; g.name = g.name || nm; g.list.push(s); of[s.id] = g;
      });
    gs.forEach(function (g) { g.rep = g.list.filter(function (s) { return String(s.kind || '').indexOf('대지') >= 0 || /지목 [^\/]*대지/.test(String(s.memo || '')); })[0] || g.list[0]; });
    return { list: gs, of: of };
  }
  function farmOfSite(s) { return isFarm(s) ? farmGroups(db.sites.filter(function (x) { return x.division === s.division && x.type === s.type; })).of[s.id] : null; }
  function farmKinds(l) { var m = {}, o = []; l.forEach(function (s) { var k = s.kind || '구분 없음'; if (!m[k]) { m[k] = 0; o.push(k); } m[k]++; }); return o.map(function (k) { return k + (m[k] > 1 ? ' ' + m[k] : ''); }).join(' · '); }
  function farmCount(div, type) { return farmGroups(db.sites.filter(function (s) { return s.division === div && s.type === type; })).list.length; }
  /* 같은 농가에 이어서 추가: 이름·연락처·농장명·축종은 그대로, 구분과 주소만 새로 */
  function openFarmAdd(s) { openSiteForm({ division: s.division, type: s.type, farm: s, byAddr: true }, null); }
  function delFarm(s) {
    var g = farmOfSite(s); if (!g) return false;
    if (!confirm('「' + (g.name || '없음') + '」 농가의 조사구 ' + g.list.length + '건을 모두 삭제할까요? 방문 기록과 조사표도 함께 지워집니다.')) return false;
    g.list.slice().forEach(function (x) { deleteSite(x.id); }); toast((g.name || '없음') + ' 농가 ' + g.list.length + '건을 삭제했습니다'); return true;
  }
  function nextNo(s) { var mx = 0; groupOf(s).forEach(function (x) { if (x !== s) mx = Math.max(mx, noOf(x)); }); return mx + 1; }
  function p2(v) { return pad0(v, 2); } function p4(v) { return pad0(v, 4); }
  /* 화면에 보일 이름: 작물재배 = 「작물재배 07층 0008조사구 #6」 */
  function dispName(s) {
    if (s.division === 'agri' && s.type === 'area') {
      return ['작물재배', s.floor ? p2(s.floor) + '층' : '', s.josaguNo ? p4(s.josaguNo) + '조사구' : '', noOf(s) ? '#' + noOf(s) : ''].filter(Boolean).join(' ');
    }
    return nameOf(s);
  }
  /* v9.5 층·조사구는 작물재배와 생산량만 씀. 다른 조사는 같은 칸(josaguNo)에 조사별 번호를 넣고 이름만 다르게 보임 */
  var ID_NAMES = {
    'agri/rice': '사업체번호', 'agri/farmsale': '농가번호', 'agri/livecost': '농가번호', 'agri/livestock': '농가번호', 'agri/farmecon': '농가번호', 'agri/farmcost': '농가번호', 'agri/census': '농가번호', 'agri/grain': '가구번호',
    'econ/mining': '사업체번호', 'econ/service': '사업체번호', 'econ/constr': '사업체번호', 'econ/online': '사업체번호', 'econ/price': '사업체번호',
    'social/household': '가계조사구번호', 'social/econact': '경활가구번호', 'social/employ': '가구번호',
    'proxy/employ': '가구번호', 'proxy/census': '농가번호', 'proxy/finance': '가구번호'
  };
  function usesFloor(divId, typeId) { return !divId || divId === 'agri' && (typeId === 'area' || typeId === 'prod'); }
  function idName(divId, typeId) { return usesFloor(divId, typeId) ? '조사구' : ID_NAMES[divId + '/' + typeId] || '관리번호'; }
  function idText(s) { return s.josaguNo ? idName(s.division, s.type) + ' ' + s.josaguNo : ''; }
  function floorJosagu(s) { return !usesFloor(s.division, s.type) ? idText(s) : [s.floor ? p2(s.floor) + '층' : '', s.josaguNo ? p4(s.josaguNo) + '조사구' : ''].filter(Boolean).join(' '); }
  /* 카카오맵·네이버지도 앱 바로가기 (모든 팝업 공용) */
  function mapAppBtns(name, lat, lng) {
    var a = ' data-n="' + esc(name || '위치') + '" data-lat="' + (+lat).toFixed(6) + '" data-lng="' + (+lng).toFixed(6) + '"';
    if (!inKorea(+lat, +lng)) return '<span class="mapapps"><button type="button" class="ma-g" data-mapapp="g"' + a + '>G 구글 지도</button><button type="button" class="ma-g" data-mapapp="gp"' + a + '>👀 구글 거리뷰</button></span>';
    return '<span class="mapapps"><button type="button" class="ma-k" data-mapapp="k"' + a + '>K 카카오맵</button><button type="button" class="ma-n" data-mapapp="n"' + a + '>N 네이버지도</button></span>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-mapapp]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var n = b.getAttribute('data-n'), la = b.getAttribute('data-lat'), lo = b.getAttribute('data-lng'), en = encodeURIComponent(String(n).replace(/[,\n]/g, ' '));
    if (b.getAttribute('data-mapapp').charAt(0) === 'g') { openGoogle(b.getAttribute('data-mapapp') === 'gp' ? 'pano' : 'pin', la, lo); return; }
    if (b.getAttribute('data-mapapp') === 'k') openAppOrWeb('kakaomap://look?p=' + la + ',' + lo, 'https://map.kakao.com/link/map/' + en + ',' + la + ',' + lo);
    else openAppOrWeb('nmap://place?lat=' + la + '&lng=' + lo + '&name=' + en + '&appname=odigo', 'https://map.naver.com/?lng=' + lo + '&lat=' + la + '&title=' + en);
  }, true);
  /* 핀 안 번호: 같은 분야·조사 유형·작물·읍면동 안에서 조사구번호(숫자 순) → 등록 순 */
  function natCmp(a, b) { return String(a || '').localeCompare(String(b || ''), 'ko', { numeric: true }); }
  function seqMap() {
    var g = {}, out = {};
    db.sites.forEach(function (s) {
      var r = s.region || {};
      var k = [s.division || '_', s.type || '_', s.crop || '_', r.status === 'ok' ? (r.sido + r.sigungu + r.emd) : '?'].join('|');
      (g[k] = g[k] || []).push(s);
    });
    Object.keys(g).forEach(function (k) {
      g[k].sort(function (a, b) { return natCmp(a.josaguNo, b.josaguNo) || natCmp(a.createdAt, b.createdAt); }).forEach(function (s, i) { out[s.id] = i + 1; });
    });
    return out;
  }
  var seqCache = {};
  function renderMarkers() {
    Object.keys(markers).forEach(function (id) { markers[id].remove(); });
    markers = {};
    seqCache = seqMap();
    visibleSites().forEach(function (s) {
      if (!isFinite(s.lat) || !isFinite(s.lng)) return;
      var ord = todayOrderOf(s.id), el = document.createElement('div'), ps = pinStyleOf(s.division, s.type), tp = topText(s), lb = bottomText(s);
      el.className = 'pin-wrap w-' + ps.shape;
      el.innerHTML = '<div class="pin s-' + ps.shape + (ord ? ' today' : '') + (ord && visitedToday(s.id) ? ' visited' : '') + '" style="--pc:' + siteColor(s) + '"><i>' + (noOf(s) || '') + '</i></div>' +
        (ord ? '<span class="pin-today">' + ord + '</span>' : '') +
        (tp ? '<span class="pin-top">' + esc(tp) + '</span>' : '') +
        (lb ? '<span class="pin-label">' + esc(lb) + '</span>' : '');
      el.title = dispName(s) + ' · ' + siteLabel(s);
      el.addEventListener('click', function (ev) { ev.stopPropagation(); openSite(s.id, { fromPin: true }); flyToVisible(s, map.getZoom()); });
      /* 물방울은 끝이 좌표, 나머지 모양은 가운데가 좌표 (텐아르 동그라미 핀과 같이 겹쳐 보임) */
      var m = new maplibregl.Marker({ element: el, anchor: ps.shape === 'drop' ? 'bottom' : 'center' }).setLngLat([s.lng, s.lat]).addTo(map);
      m.getElement().style.zIndex = ord ? 3 : 2;
      markers[s.id] = m;
      /* v3.9 작물재배: 지도에서 찍은 필지(지번) 표시 */
      (s.jibuns || []).forEach(function (j, k) {
        if (!isFinite(j.lat)) return;
        var je = document.createElement('div'); je.className = 'jb-mark' + (j.changes && j.changes.length ? ' chg' : '');
        je.textContent = j.jibun + (j.changes && j.changes.length ? ' · ' + j.changes.join(',') : '');
        je.addEventListener('click', function (ev) { ev.stopPropagation(); openSite(s.id, { fromPin: true }); });
        markers[s.id + '#j' + k] = new maplibregl.Marker({ element: je, anchor: 'center' }).setLngLat([j.lng, j.lat]).addTo(map);
      });
    });
  }
  /* v3.8 확대 단계별 핀·글자 크기 — 텐아르 area-plots 와 같은 값 (축소하면 작게, 확대하면 크게) */
  function interp(z, pts) {
    if (z <= pts[0][0]) return pts[0][1];
    for (var i = 1; i < pts.length; i++) if (z <= pts[i][0]) { var a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (z - a[0]) / (b[0] - a[0]); }
    return pts[pts.length - 1][1];
  }
  function pinVars(z) {
    var r = interp(z, [[8, 5.5], [11, 8.5], [14, 9.5], [16, 11], [18, 13]]), h = interp(z, [[8, 7], [11, 10], [14, 13], [16, 16], [18, 19]]);
    return { '--pd': (r * 2 + 3.2).toFixed(1) + 'px', '--ph': Math.max(0, h - r).toFixed(1) + 'px',
      '--pn': interp(z, [[8, 7], [10, 9], [13, 10], [16, 12], [18, 13]]).toFixed(1) + 'px',
      '--pt': interp(z, [[10, 10], [14, 12], [18, 13]]).toFixed(1) + 'px', '--pb': interp(z, [[10, 10], [14, 11]]).toFixed(1) + 'px' };
  }
  function applyPinVars(el, z) { var v = pinVars(z); Object.keys(v).forEach(function (k) { el.style.setProperty(k, v[k]); }); }
  map.on('zoom', function () { applyPinVars(document.documentElement, map.getZoom()); });
  applyPinVars(document.documentElement, map.getZoom());
  function updateCounts() { $('cntPlaces').textContent = db.sites.length; $('cntToday').textContent = todayPlanned().length; }

  /* ───────── 시트 ───────── */
  var sheetLocked = false, curView = null;   /* curView = 지금 열린 조사구 카드 id (지역 확인 후 새로 그리기용) */
  /* v3.9 뒤로 가기: 시트 내용은 화면마다 따로 담는 칸(pane)에 그리고, 새 화면을 열면 이전 칸을 통째로(버튼 동작 포함) 보관했다가 ‹ 로 되살림.
     이미 보관한 화면과 같은 제목을 다시 열면 그 화면으로 「돌아간」 것으로 보고 그 뒤 기록은 정리 */
  var navStack = [], curTitle = '';
  function curPane() { return $('sheetBody').firstElementChild; }
  function updBack() { $('sheetBack').hidden = sheetLocked || !navStack.length; }
  function openSheet(title, html, opt) {
    var b = $('sheetBody'), open = !$('sheet').hidden;
    if (!open || sheetLocked || (opt && opt.lock) || (opt && opt.fresh)) navStack = [];
    else {
      var idx = -1; navStack.forEach(function (e, i) { if (idx < 0 && (e.title === title || (opt && opt.view && e.view === opt.view))) idx = i; });
      if (idx >= 0) navStack.length = idx;
      else if (curPane() && curTitle !== title) { navStack.push({ title: curTitle, pane: curPane(), view: curView, top: b.scrollTop }); if (navStack.length > 12) navStack.shift(); }
    }
    curView = null;
    sheetLocked = !!(opt && opt.lock);
    $('sheetClose').hidden = sheetLocked;
    $('sheet').classList.toggle('lock', sheetLocked);   /* v9.1 처음 설정 창은 높게: 안내문 아래 닉네임 칸까지 한 번에 보이게 */
    $('sheetTitle').textContent = title; curTitle = title;
    var pane = document.createElement('div'); pane.className = 'pane'; pane.innerHTML = html || '';
    while (b.firstChild) b.removeChild(b.firstChild);
    b.appendChild(pane);
    $('sheet').hidden = false;
    $('sheetBackdrop').hidden = !sheetLocked;   /* v3.8: 처음 설정 창만 지도를 막고, 나머지는 시트가 열려 있어도 지도를 움직일 수 있음 */
    setSheetMin(false);
    b.scrollTop = 0;
    updBack();
    return pane;
  }
  function sheetBack() {
    var e = navStack.pop(); if (!e) { closeSheet(); return; }
    var b = $('sheetBody');
    while (b.firstChild) b.removeChild(b.firstChild);
    b.appendChild(e.pane);
    $('sheetTitle').textContent = e.title; curTitle = e.title; curView = e.view;
    setSheetMin(false); b.scrollTop = e.top || 0; updBack();
    if (noDirty && lastList && /plist-item/.test(e.pane.innerHTML) && e.pane.querySelector('#lsMap')) { openList(lastList); return; }   /* v8.5 번호를 바꾼 뒤에는 목록을 새로 그림 */
    if (e.pane.querySelector('.cal')) { openCal(calCur); return; }   /* v8.7 새 방문 기록을 달력에 바로 */
    if (e.view && findSite(e.view)) openSite(e.view, { refresh: true });   /* 조사구 카드는 최신 내용으로 다시 그림 */
  }
  function closeSheet(force) { if (sheetLocked && force !== true) return; sheetLocked = false; navStack = []; $('sheetClose').hidden = false; $('sheet').classList.remove('lock'); $('sheet').hidden = true; $('sheetBackdrop').hidden = true; updBack(); }
  /* 접기(머리만 남김) · 위 막대를 끌어 높이 조절 (텐아르 시트처럼) */
  var sheetH = null;
  function setSheetMin(m) { $('sheet').classList.toggle('min', !!m); $('sheetMin').textContent = m ? '▴' : '▾'; $('sheetMin').title = m ? '펼치기' : '접기'; }
  $('sheetMin').addEventListener('click', function () { setSheetMin(!$('sheet').classList.contains('min')); });
  (function () {
    var g = $('sheetGrab'), startY = 0, startH = 0, drag = false;
    function down(e) { drag = true; startY = (e.touches ? e.touches[0] : e).clientY; startH = $('sheet').getBoundingClientRect().height; setSheetMin(false); e.preventDefault(); }
    function move(e) {
      if (!drag) return;
      var y = (e.touches ? e.touches[0] : e).clientY, vh = window.innerHeight;
      var h = Math.max(110, Math.min(vh * 0.92, startH + (startY - y)));
      $('sheet').style.height = h + 'px'; $('sheet').style.maxHeight = 'none'; sheetH = h;
      e.preventDefault();
    }
    function up() { if (!drag) return; drag = false; if (sheetH && sheetH < 140) { setSheetMin(true); $('sheet').style.height = ''; $('sheet').style.maxHeight = ''; sheetH = null; } }
    g.addEventListener('mousedown', down); g.addEventListener('touchstart', down, { passive: false });
    /* v4.0: 위 막대뿐 아니라 제목 줄(버튼 제외)을 끌어도 크기 조절 — 손가락으로 잡기 쉽게 */
    var hd = document.querySelector('#sheet .sheet-head');
    function hdown(e) { if (e.target.closest('button')) return; down(e); }
    hd.addEventListener('mousedown', hdown); hd.addEventListener('touchstart', hdown, { passive: false });
    window.addEventListener('mousemove', move); window.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('mouseup', up); window.addEventListener('touchend', up);
  })();
  /* 시트에 가리지 않게: 핀이 시트 위쪽 보이는 곳 가운데에 오도록 이동 */
  function flyToVisible(s, zoom) {
    var sh = $('sheet').hidden ? 0 : $('sheet').getBoundingClientRect().height;
    if ($('sheet').classList.contains('min')) sh = 60;
    /* v4.0: 팝업이 열릴 때는 위치만 옮기고 확대 단계는 그대로 (사용자 요청) */
    map.easeTo({ center: [s.lng, s.lat], zoom: zoom || map.getZoom(), offset: [0, -Math.round(sh / 2)], duration: 600 });
  }
  /* v3.9: 조사구 카드를 닫으면 보던 업무 목록이 다시 나옴 (목록에서 닫으면 그때 닫힘) */
  var lastList = null, noDirty = false;
  $('sheetClose').addEventListener('click', function () {
    var s = curView && findSite(curView);
    if (s && lastList && lastList.div === s.division) { var o = lastList; closeSheet(); openList(o); return; }
    closeSheet();
  });
  $('sheetBack').addEventListener('click', sheetBack);
  $('sheetBackdrop').addEventListener('click', function () { closeSheet(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeSheet(); hideResults(); } });

  /* ───────── 처음 접속 · 내 설정 ───────── */
  /* v3.9: 주요업무분야 여러 개 체크 — 고른 분야만 지도에 표시 */
  function divRadios(sel) {
    var on = Array.isArray(sel) ? sel : (sel ? [sel] : []);
    return '<div class="div-pick">' + DIVISIONS.map(function (d) {
      return '<label class="div-opt" style="--c:' + d.color + '"><input type="checkbox" name="pdiv" value="' + d.id + '"' + (on.indexOf(d.id) >= 0 ? ' checked' : '') + '><span>' + esc(d.name) + '</span></label>';
    }).join('') + '</div>';
  }
  /* v7.3 처음 설정 창에 붙이는 안내: 설정이 사라져 보일 때 원인을 화면만 보고 알 수 있게 함.
     SETUP_KEY(localStorage) = 설정을 저장했다는 표시(날짜·버전만, 닉네임 없음) */
  var SETUP_KEY = 'odigo_setup';
  function whereOpen() {
    var ua = navigator.userAgent || '', app = navigator.standalone === true;
    try { app = app || matchMedia('(display-mode: standalone)').matches; } catch (e) {}
    if (app) return '홈 화면 앱';
    return /KAKAOTALK/i.test(ua) ? '카카오톡 안' : /NAVER\(inapp/i.test(ua) ? '네이버 앱 안' : /SamsungBrowser/.test(ua) ? '삼성 인터넷' : /Whale/.test(ua) ? '웨일' : /EdgA?|EdgiOS/.test(ua) ? '엣지' : /CriOS|Chrome/.test(ua) ? '크롬' : /Safari/.test(ua) ? '사파리' : '브라우저';
  }
  function firstNotice(el) {
    if (!el) return;
    var w = whereOpen(), mark = loadJSON(SETUP_KEY, null), ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var h = '';
    if (mark && mark.at) h += '<p class="warn">이 앱에서 ' + esc(String(mark.at).slice(0, 10)) + '에 저장한 설정을 찾지 못했습니다. 이 화면을 캡처해서 알려 주세요.</p>';
    if (w !== '홈 화면 앱') h += '<p class="warn">📱 ' + (ios ? '홈 화면 앱으로 쓰려면 <b>먼저 「홈 화면에 추가」</b>를 하고, 그 앱에서 설정하세요. 아이폰은 ' + w + '와 홈 화면 앱의 저장공간이 따로입니다.' : '<b>늘 같은 앱으로</b> 여세요. 크롬·삼성 인터넷·카카오톡은 저장공간이 서로 따로입니다.') + '</p>';
    el.innerHTML = h + '<p class="muted" id="pfWhere">연 곳: ' + w + ' · ' + APP_VERSION + '</p>';
    if (window.OdigoStore && OdigoStore.createdAt) OdigoStore.createdAt().then(function (t) { var x = el.querySelector('#pfWhere'); if (x && t) x.textContent += ' · 저장소 만든 때 ' + String(t).slice(5, 16).replace('T', ' '); });
  }
  /* v9.1 「누가 볼까」 걱정하는 처음 사용자에게 저장 위치를 먼저 알림. 밖으로 나가는 경우도 함께 적음 */
  var PRIV_HTML = '<div class="priv"><b>🔒 내 기록은 이 휴대폰에만 저장됩니다</b><ul><li>닉네임·소속·조사구·메모·방문 기록은 서버로 보내지 않습니다.</li><li>다른 사람도, 어디고를 만든 사람도 볼 수 없습니다.</li></ul>' +
    '<small>내가 카톡·문자·파일로 직접 보낼 때만 상대방이 봅니다. 주소 검색·길찾기·날씨는 검색어나 위치만 지도·날씨 서비스에 보냅니다. 접속 횟수는 통계로 셉니다.</small></div>';
  function openProfile(first) {
    var p = db.profile || {};
    var body = openSheet(first ? '어디고에 오신 것을 환영합니다' : '⚙ 내 설정',
      (first ? '<p class="muted">처음 한 번만 설정합니다. 나중에 ⓘ › 내 설정에서 바꿀 수 있습니다.</p>' + PRIV_HTML + '<div id="pfNote"></div>' : '') +
      '<label class="fld">닉네임</label><input class="inp" id="pfNick" maxlength="12" value="' + esc(p.nickname || '') + '" placeholder="예: 현장하늘" autocomplete="nickname">' +
      '<p class="muted">텐아르 게임에서 쓰는 이름을 넣어 주세요. 어디고 화면과 카톡·문자 메시지에 이 이름이 들어갑니다.</p>' +
      '<label class="fld">주요업무분야 (여러 개 고를 수 있음)</label>' + divRadios(p.divisions && p.divisions.length ? p.divisions : p.division) +
      '<p class="muted">고른 분야의 조사구만 지도에 보입니다(미분류는 늘 보임). 맨 처음 고른 분야(이미 있던 기본 분야)가 시작 화면이 됩니다.</p>' +
      (first ? '' : '<p class="muted">이미 저장한 조사구의 분야는 조사구 수정에서 바꿉니다.</p>' +
        '<label class="fld">🚨 현장 안전 연락 — 기본 문자 수신 번호</label><input class="inp" id="pfSms" inputmode="tel" maxlength="20" placeholder="예: 010-1234-5678" value="' + esc((p.safety || {}).smsTo || '') + '">' +
        '<label class="fld">카카오톡 안전 연락방 이름</label><input class="inp" id="pfRoom" maxlength="30" placeholder="예: 고령 현장 안전방" value="' + esc((p.safety || {}).kakaoRoom || '') + '">' +
        '<p class="muted">「출장다녀오겠습니다」에서 문자 받는 번호의 기본값과, 카톡 공유 때 고를 방 이름 안내에 씁니다. 보내기 전에 바꿀 수 있습니다.</p>' +
        '<p class="muted">※ 카카오톡은 사생활 보호를 위해 웹·앱이 <b>정해진 단체방으로 자동 전송하는 기능을 제공하지 않습니다</b>(공식 공유는 매번 방을 직접 고름). 그래서 방 이름을 화면에 크게 보여 주고, 문구는 미리 복사해 둡니다.</p>' +
        '<div class="row"><button class="btn full" id="pfPins" type="button">📍 업무별 핀 모양·색·이름표 설정</button></div>') +
      '<p class="warn" id="pfErr" hidden></p>' +
      '<div class="row pf-save"><button class="btn primary full" id="pfSave" disabled>' + (first ? '저장하고 시작' : '저장') + '</button></div>',
      { lock: !!first });
    if (first) firstNotice(body.querySelector('#pfNote'));
    var nick = body.querySelector('#pfNick'), btn = body.querySelector('#pfSave'), tried = false;
    function check() { btn.disabled = !(nick.value.trim() && body.querySelector('input[name="pdiv"]:checked')); }
    var order = (p.divisions || []).slice();
    body.querySelectorAll('input[name="pdiv"]').forEach(function (r) { r.addEventListener('change', function () { order = order.filter(function (x) { return x !== r.value; }); if (r.checked) order.push(r.value); }); });
    nick.addEventListener('input', check);
    var pinsBtn = body.querySelector('#pfPins'); if (pinsBtn) pinsBtn.addEventListener('click', function () { openPinSettings(); });
    body.querySelectorAll('input[name="pdiv"]').forEach(function (r) { r.addEventListener('change', check); });
    check();
    btn.addEventListener('click', function () {
      var checked = Array.prototype.map.call(body.querySelectorAll('input[name="pdiv"]:checked'), function (x) { return x.value; });
      var ds = order.filter(function (x) { return checked.indexOf(x) >= 0; }).concat(checked.filter(function (x) { return order.indexOf(x) < 0; }));
      var d = p.division && ds.indexOf(p.division) >= 0 ? p.division : ds[0];
      ds = [d].concat(ds.filter(function (x) { return x !== d; }));
      var sf = (db.profile && db.profile.safety) || {};
      var smsEl = body.querySelector('#pfSms'), roomEl = body.querySelector('#pfRoom');
      if (smsEl) sf = { smsTo: smsEl.value.replace(/[^\d+\-\s]/g, '').trim(), kakaoRoom: roomEl.value.trim() };
      db.profile = Object.assign({}, db.profile || {}, { v: 1, nickname: nick.value.trim().slice(0, 12), division: d, divisions: ds, safety: sf,
        createdAt: (db.profile && db.profile.createdAt) || nowIso(), updatedAt: nowIso() });
      activeDiv = null; mapFilter = null;
      persist();
      function done() { closeSheet(true); if (!first) return; if (window.OdigoTutor) OdigoTutor.offer(function () { openHome(d); }); else openHome(d); }
      if (tried) { done(); toast('저장하지 못한 채로 시작합니다. 닫으면 설정이 사라집니다'); return; }
      /* v7.3 저장소에서 다시 읽어 확인한 뒤에만 「저장했습니다」 */
      btn.disabled = true; btn.textContent = '저장 확인 중…';
      (window.OdigoStore && OdigoStore.checkProfile ? OdigoStore.checkProfile(db) : Promise.resolve(false)).then(function (ok) {
        if (ok) { saveJSON(SETUP_KEY, { at: nowIso(), v: APP_VERSION }); done(); toast('저장했습니다'); return; }
        tried = true; btn.disabled = false; btn.textContent = '저장 없이 시작';
        var er = body.querySelector('#pfErr'); er.hidden = false;
        er.textContent = '이 기기에 저장하지 못했습니다. 사생활 보호(시크릿) 모드인지, 저장공간이 남았는지 확인하세요. (연 곳: ' + whereOpen() + (storeStatus ? ' · ' + storeStatus : '') + ')';
      });
    });
  }

  /* ───────── 업무별 핀 모양·색·이름표 ───────── */
  /* 작물재배 읍면동별 색 목록 (지금 저장된 재배면적 조사구의 읍면동만) */
  function emdColorHtml() {
    var seen = {}, keys = [];
    db.sites.forEach(function (s) { if (s.division === 'agri' && s.type === 'area' && s.region && s.region.emd) { var k = emdKey(s); if (!seen[k]) { seen[k] = 0; keys.push(k); } seen[k]++; } });
    keys.sort();
    var ec = (db.profile && db.profile.emdColors) || {};
    return '<div class="ps-emd"><label class="chk-all"><input type="checkbox" id="psAreaEmd"' + (areaByEmd() ? ' checked' : '') + '> <b>작물재배(재배면적)는 읍면동별 색</b> <small class="muted">— 텐아르와 같은 색</small></label>' +
      '<div id="psEmdList"' + (areaByEmd() ? '' : ' hidden') + '>' + (keys.length ? keys.map(function (k) {
        var p = k.split('|');
        return '<label class="ps-emd-row"><input type="color" data-emd="' + esc(k) + '" value="' + (ec[k] || eupColor(p[2])) + '"> ' + esc(p[1] + ' ' + p[2]) + ' <small class="muted">' + seen[k] + '곳</small></label>';
      }).join('') : '<p class="muted">읍면동이 확인된 재배면적 조사구가 아직 없습니다.</p>') + '</div></div>';
  }
  function cropColorHtml() {
    var seen = {}; db.sites.forEach(function (s) { if (s.division === 'agri' && s.type === 'prod' && s.crop) seen[s.crop] = (seen[s.crop] || 0) + 1; });
    var crops = CROPS.filter(function (c) { return seen[c]; });
    return '<div class="ps-emd"><label class="chk-all"><input type="checkbox" id="psProdCrop"' + (prodByCrop() ? ' checked' : '') + '> <b>생산량은 작물별 색</b> <small class="muted">— 새 작물은 안 쓴 색이 자동으로 정해짐</small></label>' +
      '<div id="psCropList"' + (prodByCrop() ? '' : ' hidden') + '>' + (crops.length ? crops.map(function (c) {
        return '<label class="ps-emd-row"><input type="color" data-crop="' + esc(c) + '" value="' + cropColor(c) + '"> ' + esc(c) + ' <small class="muted">' + seen[c] + '곳</small></label>';
      }).join('') : '<p class="muted">생산량 조사구가 아직 없습니다.</p>') + '</div></div>';
  }
  /* 업무(조사 유형)별 핀 설정 — 기본은 내 과의 업무만, 다른 과는 골라서 */
  function openPinSettings(divSel, opt) {
    if (!db.profile) return;
    var dv = divOf(divSel || db.profile.division) || DIVISIONS[0];
    var rows = dv.types.map(function (t) { return [dv.id, t.id, t.name]; });
    if (!divSel || divSel === db.profile.division) rows.push([null, null, '미분류']);
    var html = '<p class="muted">업무마다 핀의 모양·색을 고릅니다. 핀 위·아래 글자는 조사별로 정해져 있습니다(예: 작물재배 → 위 「작물재배」, 아래 「논공읍 06-0022」). 레이어 › 「핀 제목」으로 켜고 끕니다.</p>' +
      '<label class="fld">과</label><select class="inp" id="psDiv">' + DIVISIONS.map(function (d) { return '<option value="' + d.id + '"' + (d.id === dv.id ? ' selected' : '') + '>' + esc(d.name) + (d.id === db.profile.division ? ' (내 과)' : '') + '</option>'; }).join('') + '</select>' +
      '<div class="row ps-top"><button class="btn" id="psReset">↺ 이 과 기본값으로</button><button class="btn primary" id="psSave" style="flex:1">저장</button></div>' +
      rows.map(function (r) {
        var ps = pinStyleOf(r[0], r[1]), lf = labelFieldsOf(r[0], r[1]), n = r[0] ? countBy(r[0], r[1]) : unassigned().length;
        return '<div class="ps-row" data-key="' + styleKey(r[0], r[1]) + '">' +
          '<div class="ps-head"><span class="ps-prev"><span class="pin-wrap demo"><span class="pin s-' + ps.shape + '" style="--pc:' + ps.color + '"><i>1</i></span></span></span><b>' + esc(r[2]) + ' <small class="muted">' + n + '곳</small></b>' +
          '<input type="color" data-k="color" value="' + ps.color + '"><select data-k="shape">' + SHAPES.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === ps.shape ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></div>' +
          '</div>';
      }).join('') +
      (dv.id === 'agri' ? emdColorHtml() + cropColorHtml() : '');
    var body = openSheet('📍 업무별 핀 모양·색·이름표', html);
    var abe = body.querySelector('#psAreaEmd');
    if (abe) abe.addEventListener('change', function () { body.querySelector('#psEmdList').hidden = !abe.checked; });
    var pbc = body.querySelector('#psProdCrop');
    if (pbc) pbc.addEventListener('change', function () { body.querySelector('#psCropList').hidden = !pbc.checked; });
    if (opt && opt.focus) { var fr = body.querySelector('.ps-row[data-key="' + opt.focus + '"]'); if (fr) { fr.classList.add('focus'); setTimeout(function () { fr.scrollIntoView({ block: 'center' }); }, 50); } }
    body.querySelector('#psDiv').addEventListener('change', function (e) { openPinSettings(e.target.value); });
    body.querySelectorAll('.ps-row').forEach(function (row) {
      function prev() { var p = row.querySelector('.ps-prev .pin'); p.className = 'pin s-' + row.querySelector('[data-k=shape]').value; p.style.setProperty('--pc', row.querySelector('[data-k=color]').value); }
      row.querySelectorAll('[data-k]').forEach(function (x) { x.addEventListener('input', prev); x.addEventListener('change', prev); });
    });
    function keys() { return Array.prototype.map.call(body.querySelectorAll('.ps-row'), function (r) { return r.getAttribute('data-key'); }); }
    body.querySelector('#psReset').addEventListener('click', function () {
      if (!confirm(dv.name + ' 업무들의 핀 모양·색·이름표를 기본값으로 되돌릴까요?')) return;
      keys().forEach(function (k) { if (db.profile.pinStyle) delete db.profile.pinStyle[k]; if (db.profile.pinLabel) delete db.profile.pinLabel[k]; });
      persist(); openPinSettings(dv.id); toast('기본값으로 되돌렸습니다');
    });
    body.querySelector('#psSave').addEventListener('click', function () {
      var st = db.profile.pinStyle || {}, lb = db.profile.pinLabel || {};
      DIVISIONS.forEach(function (d) { delete st[d.id]; delete lb[d.id]; });   /* v2.9의 과 단위 설정은 정리 */
      body.querySelectorAll('.ps-row').forEach(function (row) {
        var k = row.getAttribute('data-key'), pr = k === '_none' ? [null, null] : k.split('/');
        var c = row.querySelector('[data-k=color]').value, sh = row.querySelector('[data-k=shape]').value;
        /* v3.9: 기본값과 같으면 저장하지 않음 → 나중에 기본값이 바뀌어도 따라감 */
        if (c.toLowerCase() === defaultColor(pr[0], pr[1]).toLowerCase() && sh === defaultShape(pr[0], pr[1])) delete st[k];
        else st[k] = { color: c, shape: sh };
        delete lb[k];
      });
      db.profile.pinStyle = st; db.profile.pinLabel = lb; db.profile.updatedAt = nowIso();
      if (abe) {
        db.profile.areaByEmd = abe.checked;
        var ec = db.profile.emdColors || {};
        body.querySelectorAll('[data-emd]').forEach(function (inp) { var k = inp.getAttribute('data-emd'); if (inp.value.toLowerCase() !== eupColor(k.split('|')[2]).toLowerCase()) ec[k] = inp.value; else delete ec[k]; });
        db.profile.emdColors = ec;
      }
      if (pbc) {
        db.profile.prodByCrop = pbc.checked;
        var cc = db.profile.cropColors || {};
        body.querySelectorAll('[data-crop]').forEach(function (inp) { cc[inp.getAttribute('data-crop')] = inp.value; });
        db.profile.cropColors = cc;
      }
      persist(); closeSheet(); toast('핀 설정을 저장했습니다');
    });
  }
  /* 지도를 확대했을 때만 핀 이름표 표시 */
  /* v3.6: 핀 제목은 모든 확대 단계에서 보임 · 레이어 패널 「핀 제목」으로 켜고 끔 (odigo_layers_v2.pinTitles, 기본 켬) */
  function setPinLabels(on) { document.body.classList.toggle('pin-labels', !!on); }
  setPinLabels(!(lyrSet && lyrSet.pinTitles === false));

  /* ───────── 업무 시작 화면 (나의 조사구 현황) ───────── */
  function countBy(divId, typeId, crop) {
    return db.sites.filter(function (s) { return s.division === divId && (!typeId || s.type === typeId) && (!crop || s.crop === crop); }).length;
  }
  function unassigned() { return db.sites.filter(function (s) { return !s.division; }); }
  function openHome(divId) {
    var d = divOf(divId || (db.profile && db.profile.division)) || DIVISIONS[0];
    var html = '<div class="home-head" style="--c:' + d.color + '"><b>' + esc(d.name) + '</b> · 나의 조사구 <span class="chip">' + countBy(d.id) + '건</span>' +
      (db.profile ? '<span class="home-nick">' + esc(db.profile.nickname) + '</span>' : '') + '</div>' +
      '<div class="home-grid">' + d.types.map(function (t) {
        var n = countBy(d.id, t.id);
        var crops = t.crops ? '<div class="home-crops">' + t.crops.map(function (c) {
          var k = countBy(d.id, t.id, c);
          return '<button class="crop-n' + (k ? '' : ' zero') + '" data-type="' + t.id + '" data-crop="' + esc(c) + '">' + esc(c) + ' ' + k + '</button>';
        }).join('') + '</div>' : '';
        return '<div class="home-cell' + (t.crops ? ' wide' : '') + '"><button class="home-t' + (n ? '' : ' zero') + '" data-type="' + t.id + '"><span>' + esc(t.name) + '</span><b>' + (n && isFarmType(d.id, t.id) ? farmCount(d.id, t.id) + '명 · ' : '') + n + '건</b></button>' + crops + '</div>';
      }).join('') + '</div>';
    var un = unassigned().length;
    if (un) html += '<button class="home-un" data-un="1"><span>미분류 (v2.3에서 옮겨 온 장소 등)</span><b>' + un + '건 ›</b></button>';
    html += '<div class="row"><button class="btn" id="hmMap" style="flex:1">지도에서 보기</button><button class="btn" id="hmCal">📅 달력</button><button class="btn" id="hmGift">🎁 답례품 <i class="beta-t">beta</i></button><button class="btn" id="hmSet">⚙ 내 설정</button></div>' +
      '<div class="row home-divs">' + DIVISIONS.filter(function (x) { return x.id !== d.id; }).map(function (x) {
        return '<button class="btn sm" data-div="' + x.id + '">' + esc(x.name) + ' ' + countBy(x.id) + '</button>';
      }).join('') + '</div>';
    var body = openSheet('나의 조사구 현황', html);
    body.querySelectorAll('[data-type]').forEach(function (b) {
      b.addEventListener('click', function () { openList({ div: d.id, type: b.getAttribute('data-type'), crop: b.getAttribute('data-crop') || null }); });
    });
    var ub = body.querySelector('[data-un]'); if (ub) ub.addEventListener('click', function () { openUnassigned(); });
    body.querySelector('#hmMap').addEventListener('click', function () { setActiveDiv(d.id); closeSheet(); fitSites(visibleSites()); });
    body.querySelector('#hmSet').addEventListener('click', function () { openProfile(false); });
    body.querySelector('#hmCal').addEventListener('click', function () { openCal(); });
    body.querySelector('#hmGift').addEventListener('click', function () { openGifts({ div: d.id }); });
    body.querySelectorAll('[data-div]').forEach(function (b) { b.addEventListener('click', function () { openHome(b.getAttribute('data-div')); }); });
  }
  function fitSites(list) {
    var pts = list.filter(function (s) { return isFinite(s.lat); });
    if (!pts.length) return;
    /* v3.9: 시트가 열려 있으면 시트 위 보이는 곳에 맞춤 */
    var sh = $('sheet').hidden ? 0 : ($('sheet').classList.contains('min') ? 60 : $('sheet').getBoundingClientRect().height);
    if (pts.length === 1) { flyToVisible(pts[0], map.getZoom()); return; }
    var b = new maplibregl.LngLatBounds(); pts.forEach(function (s) { b.extend([s.lng, s.lat]); });
    var maxB = Math.max(70, window.innerHeight - 200);
    map.fitBounds(b, { padding: { top: 90, left: 50, right: 70, bottom: Math.min(maxB, sh + 40) }, maxZoom: 16, duration: 600 });
  }

  /* ───────── 오른쪽 분야 버튼 ───────── */
  var MAIN_DIVS = ['agri', 'econ', 'social', 'proxy'];
  var divMoreOpen = false;
  function renderDivBtns() {
    var box = $('divCol'); if (!box) return;
    if (!db.profile) { box.hidden = true; return; }
    box.hidden = false;
    var mine = db.profile.division;
    /* v3.9: 내 설정에서 고른 주요업무분야만 버튼으로, 나머지는 ⋯ 안 */
    var order = Array.isArray(db.profile.divisions) && myDivs().length ? myDivs() : [mine].concat(MAIN_DIVS.filter(function (x) { return x !== mine; }));
    var rest = DIVISIONS.map(function (d) { return d.id; }).filter(function (x) { return order.indexOf(x) < 0; });
    var compact = window.innerHeight < 700 && order.length > 3 || window.innerHeight < 600 && order.length > 1;
    var shown = compact ? order.slice(0, 3) : order;
    var hiddenIds = compact ? order.slice(3).concat(rest) : rest;
    var html = shown.map(btn).join('');
    if (hiddenIds.length) html += '<button class="div-btn more" data-more="1">' + (divMoreOpen ? '접기' : '⋯ 분야') + '</button>';
    if (divMoreOpen) html += hiddenIds.map(btn).join('');
    if (unassigned().length) html += btn('_none');
    box.innerHTML = html; fitDivCol();
    function btn(id) {
      var d = divOf(id), n = id === '_none' ? unassigned().length : countBy(id);
      return '<button class="div-btn' + (activeDiv === id ? ' on' : '') + (id === mine ? ' mine' : '') + '" data-d="' + id + '" style="--c:' + (d ? d.color : UNASSIGNED_COLOR) + '">' +
        '<b>' + esc(d ? d.short : '미분류') + '</b><small>' + n + '</small></button>';
    }
    box.querySelectorAll('[data-d]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-d');
        if (activeDiv === id) { setActiveDiv(null); lastList = null; toast('고른 주요업무분야의 조사구를 모두 표시합니다'); return; }
        setActiveDiv(id);
        if (id === '_none') openUnassigned(); else openList({ div: id });
      });
    });
    var mb = box.querySelector('[data-more]'); if (mb) mb.addEventListener('click', function () { divMoreOpen = !divMoreOpen; renderDivBtns(); });
  }
  /* v8.7 분야 버튼이 아래 버튼(주변정보…)에 닿지 않게: 남은 높이를 재서 넘치면 왼쪽 줄로 넘김 */
  function fitDivCol() {
    var box = $('divCol'), fc = document.querySelector('.fab-col'); if (!box || !fc || box.hidden) return;
    var t = box.getBoundingClientRect().top, f = fc.getBoundingClientRect().top;
    if (f > 0 && t > 0) box.style.maxHeight = Math.max(48, Math.floor(f - t - 10)) + 'px';
  }
  window.addEventListener('resize', function () { renderDivBtns(); });
  function setActiveDiv(id) { activeDiv = id; mapFilter = null; renderMarkers(); renderDivBtns(); }
  /* 목록 조건 그대로 지도에 핀만 남기고, 그 핀이 다 보이게 축소 */
  function showOnMap(o) {
    var list = filterSites(o);
    activeDiv = o.div; mapFilter = { div: o.div, type: o.type || null, crop: o.crop || null, f: o.f || {} };
    renderMarkers(); renderDivBtns(); closeSheet();
    if (!list.length) { toast('지도에 표시할 조사구가 없습니다'); return; }
    fitSites(list);
    var d = divOf(o.div), t = typeOf(o.div, o.type);
    toast((t ? t.name : d ? d.name : '') + (o.crop ? ' ' + o.crop : '') + ' ' + list.length + '곳만 표시 · 분야 버튼을 다시 누르면 전체');
  }
  window.addEventListener('resize', function () { renderDivBtns(); });

  /* ───────── 조사구 목록 (분야 › 유형 › 작물, 시도 › 시군구 › 읍면동 › 리) ───────── */
  function regionKey(s) {
    var r = s.region;
    if (!r || r.status === 'pending') return null;
    if (r.status === 'unknown' || !r.sido) return null;
    return r;
  }
  function buildTree(list, regOf) {
    var root = { n: 0, kids: {}, order: [] }, none = [];
    list.forEach(function (s) {
      var r = regOf ? regOf(s) : regionKey(s);
      if (!r) { none.push(s); return; }
      root.n++;
      var path = [r.sido, r.sigungu || '(시군구 없음)', r.emd || '(읍면동 없음)'];
      var node = root;
      path.forEach(function (k) {
        if (!node.kids[k]) { node.kids[k] = { n: 0, kids: {}, sites: [], ri: {} }; node.order = node.order || []; }
        node = node.kids[k]; node.n++;
      });
      if (r.ri) (node.ri[r.ri] = node.ri[r.ri] || []).push(s); else node.sites.push(s);
    });
    return { root: root, none: none };
  }
  /* v3.8 목록 행: 동그라미 = #번호, 제목, 리동 주소, 메모, 수정·삭제 (텐아르 목록처럼) */
  function siteRow(s, opt) {
    opt = opt || {};
    var ord = todayOrderOf(s.id), n = noOf(s);
    var sub = addrTail(s) || s.addr || '';
    var extra = s.division === 'agri' && s.type === 'area' ? '' : [s.species, s.farmName, opt.farm ? '' : s.kind].filter(Boolean).join(' ');
    var lr = lastResult(s.id), rr = lr && resultOf(lr.result), mm = hasMemo(s);
    var nm = opt.farm ? (s.kind || '구분 없음') : isAreaSite(s) ? '' : (s.division === 'agri' && s.type === 'prod' ? [s.crop, nameOf(s)].filter(Boolean).join(' ') : '');
    return '<div class="plist-item" data-id="' + s.id + '"><span class="num" style="background:' + siteColor(s) + '">' + (n || '·') + '</span>' +
      '<span class="t"><b>' + esc(nm || dispName(s)) + (mm ? ' <span class="chip memo" title="메모 있음">📝</span>' : '') + (ord ? ' <span class="chip today">오늘 ' + ord + '</span>' : '') + (visitedToday(s.id) ? ' <span class="chip done">방문</span>' : '') +
        (rr ? ' <span class="chip vr" style="--c:' + rr[2] + '">' + rr[1] + '</span>' : '') + '</b>' +
      '<span>' + esc(sub) + (extra ? ' · ' + esc(extra) : '') + ((s.changes || []).length ? ' · <em class="chg-t">' + esc(s.changes.join(',')) + '</em>' : '') + '</span>' +
      (s.memo ? '<span class="row-memo">📝 ' + esc(s.memo.slice(0, 60)) + '</span>' : '') + '<span class="tap-hint">한 번 더 누르면 상세 정보</span></span>' +
      (opt.noActs ? '' : '<span class="row-acts"><button type="button" class="ra" data-edit="' + s.id + '">수정</button><button type="button" class="ra del" data-del="' + s.id + '">삭제</button></span>') + '</div>';
  }
  /* v8.9 농가 묶음 줄: 👤 이름 3건 (대지 · 논 · 밭) ＋ 🗑 → 그 아래 핀마다 한 줄 */
  function rowsHtml(list, G) {
    var done = [];
    return list.map(function (s) {
      var g = G.of[s.id]; if (!g || !g.name) return siteRow(s);
      if (done.indexOf(g) >= 0) return ''; done.push(g);
      var l = list.filter(function (x) { return G.of[x.id] === g; });
      return '<details class="tr l4 farm" open><summary><span class="fm-n">👤 ' + esc(g.name) + ' <em>' + l.length + '건</em> <small>' + esc(farmKinds(l)) + '</small></span>' +
        '<button type="button" class="ra" data-fadd="' + g.rep.id + '">＋ 추가</button><button type="button" class="ra del" data-fdel="' + g.rep.id + '" aria-label="' + esc(g.name) + ' 농가 모두 삭제">삭제</button></summary>' +
        l.map(function (x) { return siteRow(x, { farm: true }); }).join('') + '</details>';
    }).join('');
  }
  function treeHtml(list, openAll) {
    var G = farmGroups(list);
    /* 같은 농가면 다른 읍면동의 논·밭도 대표(대지) 읍면동 아래에 */
    var t = buildTree(list, function (s) { var g = G.of[s.id]; return g && regionKey(g.rep) || regionKey(s); }), h = '';
    var sk = Object.keys(t.root.kids).sort();
    var single = openAll || list.length <= 12;   /* 적거나 업무를 고르면 다 펼침 */
    sk.forEach(function (sido) {
      var a = t.root.kids[sido];
      h += '<details class="tr l1"' + (single || sk.length === 1 ? ' open' : '') + '><summary>' + esc(sido) + ' <em>' + a.n + '</em></summary>';
      var gk = Object.keys(a.kids).sort();
      gk.forEach(function (sgg) {
        var b = a.kids[sgg];
        h += '<details class="tr l2"' + (single || gk.length === 1 ? ' open' : '') + '><summary>' + esc(sgg) + ' <em>' + b.n + '</em></summary>';
        Object.keys(b.kids).sort().forEach(function (emd) {
          var c = b.kids[emd];
          h += '<details class="tr l3"' + (single ? ' open' : '') + '><summary>' + esc(emd) + ' <em>' + c.n + '</em></summary>';
          /* 번호 순서대로 (리 구분 없이 읍면동 안 #순번이 가는 순서) */
          var all = c.sites.slice(); Object.keys(c.ri).forEach(function (ri) { all = all.concat(c.ri[ri]); });
          h += rowsHtml(sortByNo(all), G) + '</details>';
        });
        h += '</details>';
      });
      h += '</details>';
    });
    if (t.none.length) {
      var pend = t.none.filter(function (s) { return s.region && s.region.status === 'pending'; }).length;
      h += '<details class="tr l1"' + (single ? ' open' : '') + '><summary>지역 미확인 <em>' + t.none.length + '</em>' + (pend ? ' <small>(' + pend + '곳 확인 중)</small>' : '') + '</summary>' + rowsHtml(t.none, G) +
        '<div class="row"><button class="btn sm" id="reRegion">지역 다시 확인</button></div></details>';
    }
    return h;
  }
  function filterSites(o) {
    var f = o.f || {};
    return db.sites.filter(function (s) {
      if (o.div && s.division !== o.div) return false;
      if (o.type && s.type !== o.type) return false;
      if (o.crop && s.crop !== o.crop) return false;
      var r = s.region && s.region.status === 'ok' ? s.region : {};
      if (f.sido && r.sido !== f.sido) return false;
      if (f.sigungu && r.sigungu !== f.sigungu) return false;
      if (f.emd && r.emd !== f.emd) return false;
      if ((f.floor || f.josaguNo && !o.type) && !usesFloor(s.division, s.type)) return false;   /* v9.5 */
      if (f.floor && String(s.floor || '') !== f.floor) return false;
      if (f.josaguNo && String(s.josaguNo || '') !== f.josaguNo) return false;
      if (f.kind && s.kind !== f.kind) return false;
      if (o.memo && !hasMemo(s)) return false;
      return true;
    });
  }
  /* 드롭다운: 시도 › 시군구 › 읍면동 + 작물·층·조사구·구분 (값이 있는 것만) */
  /* 드롭다운: 시도 › 시군구 › 읍면동 (트리식 — 위에서 고른 곳 아래만) + 작물·층·조사구·구분 (값이 있는 것만, 위 조건 안에서) */
  function filterBar(o) {
    var f = o.f || {};
    var base = filterSites({ div: o.div, type: o.type, memo: o.memo });
    function uniq(fn, within) { var m = {}; within.forEach(function (s) { var v = fn(s); if (v) m[v] = (m[v] || 0) + 1; }); return Object.keys(m).sort(natCmp).map(function (k) { return [k, m[k]]; }); }
    function reg(s) { return s.region && s.region.status === 'ok' ? s.region : {}; }
    var sidos = uniq(function (s) { return reg(s).sido; }, base);
    var sido = f.sido || (sidos.length === 1 ? sidos[0][0] : '');
    var inSido = base.filter(function (s) { return !sido || reg(s).sido === sido; });
    var sggs = uniq(function (s) { return reg(s).sigungu; }, inSido);
    var sgg = f.sigungu || (sido && sggs.length === 1 ? sggs[0][0] : '');
    var inSgg = inSido.filter(function (s) { return !sgg || reg(s).sigungu === sgg; });
    var inEmd = inSgg.filter(function (s) { return !f.emd || reg(s).emd === f.emd; });
    var inCrop = inEmd.filter(function (s) { return !o.crop || s.crop === o.crop; });
    function sel(key, label, opts, always, dis, cur) {
      if (!always && !opts.length) return '';
      cur = cur != null ? cur : String(f[key] || (key === 'crop' ? o.crop || '' : ''));
      return '<label class="flt' + (dis ? ' dis' : '') + '"><select data-f="' + key + '" aria-label="' + label + '"' + (dis ? ' disabled' : '') + '><option value="">' + (dis ? label + ' (위에서 먼저 선택)' : label + ' 전체') + '</option>' +
        (dis ? '' : opts.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (cur === x[0] ? ' selected' : '') + '>' + esc(x[0]) + ' (' + x[1] + ')</option>'; }).join('')) + '</select></label>';
    }
    var t = typeOf(o.div, o.type);
    return '<div class="flt-bar">' +
      sel('sido', '시도', sidos, true, false, sido) +
      sel('sigungu', '시군구', sggs, true, !sido, sgg) +
      sel('emd', '읍면동', uniq(function (s) { return reg(s).emd; }, inSgg), true, !sgg) +
      (t && t.crops ? sel('crop', '작물', uniq(function (s) { return s.crop; }, inEmd)) : '') +
      sel('floor', '층', uniq(function (s) { return s.floor && usesFloor(s.division, s.type) ? String(s.floor) : ''; }, inCrop)) +
      sel('josaguNo', o.type ? idName(o.div, o.type) : '조사구', uniq(function (s) { return s.josaguNo && (o.type || usesFloor(s.division, s.type)) ? String(s.josaguNo) : ''; }, inCrop.filter(function (s) { return !f.floor || String(s.floor || '') === f.floor; }))) +
      sel('kind', '구분', uniq(function (s) { return s.kind; }, inCrop)) +
      '</div>';
  }
  function openList(o) {
    noDirty = false;
    o = o || {};
    var d = divOf(o.div);
    if (!d) { openAllList(); return; }
    lastList = { div: o.div, type: o.type || null, crop: o.crop || null, f: o.f || {}, memo: !!o.memo };
    var list = filterSites(o);
    var memoN = filterSites({ div: o.div, type: o.type, crop: o.crop, memo: true }).length;
    var html = '<div class="seg"><button class="seg-b' + (!o.memo ? ' on' : '') + '" data-memo="0">전체</button><button class="seg-b' + (o.memo ? ' on' : '') + '" data-memo="1">📝 메모 ' + memoN + '</button>' +
      '<button class="btn primary sm add-b" id="lsAdd">＋ 추가</button></div>' +
      '<div class="tabs scroll"><button class="tab' + (!o.type ? ' on' : '') + '" data-t="">전체 ' + countBy(d.id) + '</button>' +
      d.types.map(function (t) { var n = countBy(d.id, t.id); return '<button class="tab' + (o.type === t.id ? ' on' : '') + (n ? '' : ' zero') + '" data-t="' + t.id + '">' + esc(t.name) + ' ' + n + '</button>'; }).join('') + '</div>';
    var t = typeOf(d.id, o.type);
    html += '<p class="muted tab-hint">고른 업무 탭을 한 번 더 누르면 그 업무 핀만 지도에 모아 보여 줍니다.</p>';
    html += filterBar(o);
    if (list.some(isFarm)) { var fl = farmGroups(list).list; html += '<p class="fm-sum">👤 농가 <b>' + fl.length + '</b>명 · 조사구 <b>' + list.filter(isFarm).length + '</b>건</p>'; }   /* v8.9 */
    if (list.length && window.OdigoRoute) html += '<div class="rt-bar"><button class="btn" id="lsGuide">🧭 순서 안내</button><button class="btn" id="lsNum">🔢 번호 정하기</button><button class="btn primary" id="lsOpt">🛣 최적경로 <small>현재 위치에서 도로 기준 순서</small></button></div>';   /* v8.5 */
    html += list.length ? treeHtml(list, !!o.type) : '<p class="muted">' + (o.memo ? '메모가 있는 조사구가 없습니다.' : '이 조건의 조사구가 없습니다. 「＋ 추가」로 주소를 넣거나, 지도를 길게 누르거나 검색해서 등록하세요.') + '</p>';
    html += '<div class="row"><button class="btn" id="lsMap" style="flex:1">이 목록 지도에서 보기 (' + list.length + ')</button><button class="btn" id="lsHome">현황</button></div>' +
      '<div class="row"><button class="btn" id="lsShare" style="flex:1">📤 이 업무 자료 공유</button><button class="btn" id="lsXls" style="flex:1">📥 엑셀로 올리기</button></div>' +
      '<div class="row"><button class="btn danger" id="lsDel" style="flex:1">🗑 이 업무 삭제</button><button class="btn danger" id="lsDelPick" style="flex:1">🗑 골라서 삭제</button></div>';
    var title = d.name + (t ? ' › ' + t.name : '') + (o.crop ? ' › ' + o.crop : '');
    var body = openSheet(title, html);
    body.querySelectorAll('[data-t]').forEach(function (b) {
      b.addEventListener('click', function () {
        var nt = b.getAttribute('data-t') || null;
        if (nt === (o.type || null)) { showOnMap(o); return; }   /* 이미 고른 업무를 한 번 더 누르면 지도에서 보기 */
        openList({ div: d.id, type: nt, memo: o.memo });
      });
    });
    body.querySelectorAll('select[data-f]').forEach(function (sl) {
      sl.addEventListener('change', function () {
        var k = sl.getAttribute('data-f'), nf = Object.assign({}, o.f || {}), crop = o.crop;
        if (k === 'crop') crop = sl.value || null; else nf[k] = sl.value || '';
        if (k === 'sido') { nf.sigungu = ''; nf.emd = ''; }
        if (k === 'sigungu') nf.emd = '';
        if (k === 'floor') nf.josaguNo = '';
        var no = { div: d.id, type: o.type, crop: crop, f: nf, memo: o.memo };
        openList(no);
        /* v3.9: 고른 곳의 핀으로 지도 이동 (텐아르처럼) */
        var hit = filterSites(no).filter(function (x) { return isFinite(x.lat); });
        if (hit.length) { if (hit.some(function (x) { return !markers[x.id]; })) { activeDiv = d.id; mapFilter = null; renderMarkers(); renderDivBtns(); } fitSites(hit); }
      });
    });
    body.querySelectorAll('[data-memo]').forEach(function (b) { b.addEventListener('click', function () { openList({ div: d.id, type: o.type, crop: o.crop, f: o.f, memo: b.getAttribute('data-memo') === '1' }); }); });
    body.querySelector('#lsAdd').addEventListener('click', function () { openSiteForm({ division: d.id, type: o.type, crop: o.crop, byAddr: true }, null); });
    bindRows(body);
    [['#lsGuide', 'guide'], ['#lsNum', 'numbers'], ['#lsOpt', 'opt']].forEach(function (x) { var b = body.querySelector(x[0]); if (b) b.addEventListener('click', function () { OdigoRoute[x[1]](lastList); }); });
    body.querySelector('#lsMap').addEventListener('click', function () { showOnMap(o); });
    body.querySelector('#lsHome').addEventListener('click', function () { openHome(d.id); });
    body.querySelector('#lsShare').addEventListener('click', function () { if (window.OdigoFiles) OdigoFiles.openExport({ div: d.id, type: o.type, crop: o.crop }); });
    body.querySelector('#lsDel').addEventListener('click', function () { if (window.OdigoFiles) OdigoFiles.openDelete({ div: d.id, type: o.type, crop: o.crop }); });
    body.querySelector('#lsDelPick').addEventListener('click', function () { if (window.OdigoFiles) OdigoFiles.openDelete({ div: d.id, type: o.type, crop: o.crop, pick: true }); });
    body.querySelector('#lsXls').addEventListener('click', function () { if (window.OdigoFiles) OdigoFiles.openExcel({ div: d.id, type: o.type, crop: o.crop }); });
    var rr = body.querySelector('#reRegion'); if (rr) rr.addEventListener('click', function () { refillRegions(true); toast('지역을 다시 확인합니다'); });
  }
  /* 「내 조사 장소」: 분야별 건수 + 전체 트리 */
  function openAllList() {
    var html = '<div class="tabs"><button class="tab" data-tab="today">오늘 방문 (' + todayPlanned().length + ')</button><button class="tab on">내 조사 장소 (' + db.sites.length + ')</button><button class="tab" data-tab="cal">📅 달력</button></div>' +
      '<div class="row home-divs">' + DIVISIONS.map(function (x) { return '<button class="btn sm" data-div="' + x.id + '" style="border-color:' + x.color + '">' + esc(x.name) + ' ' + countBy(x.id) + '</button>'; }).join('') +
      (unassigned().length ? '<button class="btn sm" data-un="1">미분류 ' + unassigned().length + '</button>' : '') + '</div>';
    html += db.sites.length ? treeHtml(db.sites) : '<p class="muted">저장한 조사구가 없습니다. 위 검색창에서 찾거나 지도를 길게 눌러 조사구를 등록하세요.</p>';
    var body = openSheet('내 조사 장소', html);
    body.querySelector('[data-tab="today"]').addEventListener('click', openToday);
    body.querySelector('[data-tab="cal"]').addEventListener('click', function () { openCal(); });
    body.querySelectorAll('[data-div]').forEach(function (b) { b.addEventListener('click', function () { openList({ div: b.getAttribute('data-div') }); }); });
    var ub = body.querySelector('[data-un]'); if (ub) ub.addEventListener('click', openUnassigned);
    bindRows(body);
    var rr = body.querySelector('#reRegion'); if (rr) rr.addEventListener('click', function () { refillRegions(true); toast('지역을 다시 확인합니다'); });
  }
  function blinkPin(id) {
    var m = markers[id]; if (!m) return;
    var el = m.getElement(); el.classList.remove('blink'); void el.offsetWidth; el.classList.add('blink');
    el.style.zIndex = 5; setTimeout(function () { el.classList.remove('blink'); el.style.zIndex = ''; }, 2600);
  }
  function bindRows(body) {
    body.querySelectorAll('[data-fadd]').forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); var s = findSite(b.getAttribute('data-fadd')); if (s) openFarmAdd(s); }); });
    body.querySelectorAll('[data-fdel]').forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); var s = findSite(b.getAttribute('data-fdel')), box = b.closest('details'); if (s && delFarm(s)) { if (lastList && body.querySelector('#lsMap')) openList(lastList); else box.remove(); } }); });
    body.querySelectorAll('.plist-item[data-id]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        if (e.target.closest('.row-acts')) return;
        var s = findSite(b.getAttribute('data-id')); if (!s) return;
        /* v4.1: 한 번 누르면 위치만 이동(목록 유지) · 같은 줄을 한 번 더 누르면 상세 정보(카드) · 핀을 눌러도 카드 */
        if (b.classList.contains('sel')) { openSite(s.id); return; }
        body.querySelectorAll('.plist-item.sel').forEach(function (x) { x.classList.remove('sel'); });
        b.classList.add('sel');
        if (!markers[s.id] && (activeDiv || mapFilter)) { activeDiv = null; mapFilter = null; renderMarkers(); renderDivBtns(); }
        flyToVisible(s, map.getZoom()); blinkPin(s.id);
      });
    });
    body.querySelectorAll('[data-edit]').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); var s = findSite(b.getAttribute('data-edit')); if (s) openEditChooser(s); }); });
    body.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation(); var s = findSite(b.getAttribute('data-del')); if (!s) return;
        if (!confirm('「' + dispName(s) + '」을(를) 삭제할까요? 방문 기록도 함께 지워집니다.')) return;
        var row = b.closest('.plist-item'); deleteSite(s.id); if (row) row.remove(); toast('삭제했습니다');
      });
    });
  }
  /* 수정: 지도에서 위치 수정 / 입력창에서 수정 / 취소 */
  function openEditChooser(s) {
    var body = openSheet('수정 · ' + dispName(s), '<div class="sf-btns"><button class="btn" id="edMap">📍 지도에서 위치 수정</button><button class="btn primary" id="edForm">✎ 입력창에서 수정</button><button class="btn cancel" id="edNo">취소</button></div>');
    body.querySelector('#edMap').addEventListener('click', function () { startMoveSite(s); });
    body.querySelector('#edForm').addEventListener('click', function () { openSiteForm({}, s); });
    body.querySelector('#edNo').addEventListener('click', function () { closeSheet(); });
  }
  /* 지도에서 위치 수정: 핀을 끌거나 지도를 눌러 옮기고 저장/취소 */
  var moving = null;
  function startMoveSite(s) {
    closeSheet();
    if (moving) moving.cancel();
    var el = document.createElement('div'); el.className = 'pin-wrap w-circle'; el.innerHTML = '<div class="pin s-circle moving" style="--pc:#1c7ed6"><i>✥</i></div>';
    var mk = new maplibregl.Marker({ element: el, draggable: true, anchor: 'center' }).setLngLat([s.lng, s.lat]).addTo(map);
    if (markers[s.id]) markers[s.id].getElement().style.opacity = '.35';
    map.flyTo({ center: [s.lng, s.lat], zoom: Math.max(map.getZoom(), 17) });
    var bar = $('moveBar'); bar.hidden = false;
    $('moveTitle').textContent = dispName(s) + ' — 핀을 끌거나 지도를 눌러 위치를 옮기세요';
    function onClick(e) { mk.setLngLat(e.lngLat); }
    map.on('click', onClick);
    function end() { map.off('click', onClick); mk.remove(); bar.hidden = true; moving = null; if (markers[s.id]) markers[s.id].getElement().style.opacity = ''; }
    moving = { cancel: end };
    $('moveSave').onclick = function () {
      var ll = mk.getLngLat(); end();
      s.lat = +ll.lat.toFixed(7); s.lng = +ll.lng.toFixed(7); s.region = { status: 'pending' }; touch(s); persist();
      fillRegion(s); toast('위치를 옮겼습니다'); openSite(s.id);
    };
    $('moveCancel').onclick = function () { end(); toast('위치 수정을 취소했습니다'); };
  }
  function openToday() {
    var tl = todayPlanned();
    var html = '<div class="tabs"><button class="tab on">오늘 방문 (' + tl.length + ')</button><button class="tab" data-tab="all">내 조사 장소 (' + db.sites.length + ')</button><button class="tab" data-tab="cal">📅 달력</button></div>';
    if (!tl.length) html += '<p class="muted">오늘 방문할 조사구가 없습니다. 조사구 카드에서 「＋ 오늘 방문에 추가」를 누르세요.</p>';
    else html += tl.map(function (v) { return siteRow(findSite(v.siteId), { noActs: true }); }).join('');
    if (tl.length > 1) html += '<div class="row"><button class="btn full" id="fitToday">오늘 방문 조사구 한눈에 보기</button></div>';
    var body = openSheet('오늘 방문', html);
    body.querySelector('[data-tab="cal"]').addEventListener('click', function () { openCal(); });
    body.querySelector('[data-tab="all"]').addEventListener('click', openAllList);
    bindRows(body);
    var fit = body.querySelector('#fitToday');
    if (fit) fit.addEventListener('click', function () { closeSheet(); fitSites(tl.map(function (v) { return findSite(v.siteId); })); });
  }
  /* ───────── v8.7 방문 달력: 방문 기록(visits)을 날짜별로 보여 줌. 따로 저장하지 않으므로 기록과 늘 같음 ───────── */
  var calCur = { mon: '', day: '' };
  function visitsByDay(mon) {
    var m = {};
    db.visits.forEach(function (v) {
      if (!v.date || v.date.slice(0, 7) !== mon || !(recorded(v) || v.planned) || !findSite(v.siteId)) return;
      (m[v.date] = m[v.date] || []).push(v);
    });
    return m;
  }
  /* v9.3 「오늘 방문」에 넣기만 하고 결과를 안 쓴 것도 달력에 남김: 오늘은 방문 예정, 지난 날은 결과 미입력 */
  function recorded(v) { return !!(v.result || (v.events && v.events.length)); }
  function visitRes(v) { return recorded(v) ? resultOf(v.result || 'done') || resultOf('etc') : ['plan', v.date < todayStr() ? '결과 미입력' : '방문 예정', '#868e96']; }
  function openCal(o) {
    o = o || {};
    var today = todayStr(), mon = o.mon || today.slice(0, 7), day = o.day || (mon === today.slice(0, 7) ? today : '');
    calCur = { mon: mon, day: day };
    var y = +mon.slice(0, 4), m = +mon.slice(5, 7), by = visitsByDay(mon), days = Object.keys(by).sort();
    var first = new Date(y, m - 1, 1).getDay(), last = new Date(y, m, 0).getDate(), cnt = {}, total = 0, noRes = 0, plan = 0, recDays = {};
    days.forEach(function (d) { by[d].forEach(function (v) { if (!recorded(v)) { if (d < today) noRes++; else plan++; return; } var k = visitRes(v)[0]; cnt[k] = (cnt[k] || 0) + 1; total++; recDays[d] = 1; }); });
    var html = '<div class="cal"><div class="cal-head"><button type="button" class="btn sm" data-mv="-1" aria-label="이전 달">‹</button><b>' + y + '년 ' + m + '월</b>' +
      '<button type="button" class="btn sm" data-mv="1" aria-label="다음 달">›</button><button type="button" class="btn sm" data-mv="0">오늘</button></div>' +
      '<div class="cal-sum">방문 <b>' + total + '</b>건' + (total ? ' · ' + Object.keys(recDays).length + '일' : '') + VISIT_RESULTS.filter(function (r) { return cnt[r[0]]; }).map(function (r) { return ' <span class="vr" style="--c:' + r[2] + '">' + r[1] + ' ' + cnt[r[0]] + '</span>'; }).join('') +
      [[plan, '방문 예정'], [noRes, '결과 미입력']].map(function (x) { return x[0] ? ' <span class="vr" style="--c:#868e96">' + x[1] + ' ' + x[0] + '</span>' : ''; }).join('') + '</div>' +
      '<div class="cal-g">' + ['일', '월', '화', '수', '목', '금', '토'].map(function (w, i) { return '<i class="w' + i + '">' + w + '</i>'; }).join('');
    for (var e = 0; e < first; e++) html += '<span></span>';
    for (var n = 1; n <= last; n++) {
      var d = mon + '-' + pad(n), vs = by[d] || [], seen = {};
      html += '<button type="button" class="cal-d w' + ((first + n - 1) % 7) + (d === today ? ' now' : '') + (d === day ? ' sel' : '') + (vs.length ? ' has' : '') + (vs.length && !vs.some(recorded) ? ' plan' : '') + '" data-day="' + d + '" aria-label="' + m + '월 ' + n + '일 방문 ' + vs.length + '건"><b>' + n + '</b>' +
        (vs.length ? '<em>' + vs.length + '건</em><small>' + vs.map(function (v) { var r = visitRes(v); if (seen[r[0]]) return ''; seen[r[0]] = 1; return '<u style="background:' + r[2] + '"></u>'; }).join('') + '</small>' : '') + '</button>';
    }
    html += '</div>';
    if (day) {
      var L = (by[day] || []).slice().sort(function (a, b) { var x = (a.events || [])[0], z = (b.events || [])[0]; if (!x && !z) return (a.order || 0) - (b.order || 0); if (!x || !z) return x ? -1 : 1; return String(x && x.at || '') < String(z && z.at || '') ? -1 : 1; });
      html += '<div class="cal-t"><b>' + (+day.slice(5, 7)) + '월 ' + (+day.slice(8)) + '일</b> ' + L.length + '건</div>' +
        (L.length ? L.map(function (v) {
          var s = findSite(v.siteId), r = visitRes(v), dv = divOf(s.division), ty = typeOf(s.division, s.type), ev = v.events || [], e0 = ev[ev.length - 1];
          return '<button type="button" class="cal-v" data-vs="' + s.id + '" style="--c:' + siteColor(s) + '"><b>' + esc(dispName(s)) + ' <span class="vr" style="--c:' + r[2] + '">' + r[1] + '</span></b>' +
            '<small>' + esc([dv && dv.short, ty && ty.name, e0 && !e0.noTime && e0.at ? fmtTime(e0.at).split(' ')[1] : ''].filter(Boolean).join(' · ')) + '</small>' +
            ev.filter(function (x) { return String(x.note || '').trim(); }).map(function (x) { return '<span>📝 ' + esc(x.note) + '</span>'; }).join('') + '</button>' +
            (recorded(v) ? '' : '<button type="button" class="btn sm cal-r" data-vr="' + s.id + '">✔ 방문 결과 넣기</button>');
        }).join('') : '<p class="muted">방문 기록이 없습니다.</p>');
    }
    html += '<p class="muted">「오늘 방문」에 넣은 조사구와 「✔ 방문 기록(메모)」이 그 날짜에 남습니다. 전체 백업에도 함께 들어갑니다.</p></div>';
    var body = openSheet('📅 방문 달력', html);
    body.querySelectorAll('[data-mv]').forEach(function (b) {
      b.addEventListener('click', function () { var k = +b.getAttribute('data-mv'); openCal(k ? { mon: monthStr(new Date(y, m - 1 + k, 1)) } : {}); });
    });
    body.querySelectorAll('[data-day]').forEach(function (b) {
      b.addEventListener('click', function () { var top = $('sheetBody').scrollTop; openCal({ mon: mon, day: b.getAttribute('data-day') }); $('sheetBody').scrollTop = top; });
    });
    body.querySelectorAll('[data-vs]').forEach(function (b) { b.addEventListener('click', function () { openSite(b.getAttribute('data-vs')); }); });
    body.querySelectorAll('[data-vr]').forEach(function (b) { b.addEventListener('click', function () { openVisitForm(findSite(b.getAttribute('data-vr')), sheetBack, day); }); });
  }
  $('btnPlaces').addEventListener('click', function () { openAllList(); });
  $('btnToday').addEventListener('click', function () { openToday(); });

  /* ───────── 미분류 → 분야·유형 지정 (여러 건) ───────── */
  function openUnassigned() {
    var list = unassigned();
    var html = '<p class="muted">업무 분야가 없는 조사구입니다. 골라서 분야·조사 유형을 지정하세요.</p>' +
      (list.length ? '<label class="chk-all"><input type="checkbox" id="unAll"> 모두 선택</label>' + list.map(function (s) {
        return '<label class="un-row"><input type="checkbox" value="' + s.id + '"><span><b>' + esc(s.name) + '</b><small>' + esc(s.addr || '') + '</small></span></label>';
      }).join('') + '<div class="row"><button class="btn primary full" id="unGo" disabled>선택한 0곳 분야·유형 지정</button></div>' : '<p>미분류 조사구가 없습니다.</p>');
    var body = openSheet('미분류 조사구 (' + list.length + ')', html);
    if (!list.length) return;
    var boxes = body.querySelectorAll('.un-row input'), go = body.querySelector('#unGo');
    function upd() { var n = body.querySelectorAll('.un-row input:checked').length; go.disabled = !n; go.textContent = '선택한 ' + n + '곳 분야·유형 지정'; }
    boxes.forEach(function (b) { b.addEventListener('change', upd); });
    body.querySelector('#unAll').addEventListener('change', function (e) { boxes.forEach(function (b) { b.checked = e.target.checked; }); upd(); });
    go.addEventListener('click', function () {
      var ids = Array.prototype.map.call(body.querySelectorAll('.un-row input:checked'), function (b) { return b.value; });
      openClassify(ids);
    });
  }
  function classifyFields(div, type, crop) {
    var d = divOf(div) || divOf(db.profile && db.profile.division) || DIVISIONS[0];
    return '<label class="fld">업무분야</label><select class="inp" id="fDiv">' + DIVISIONS.map(function (x) { return '<option value="' + x.id + '"' + (x.id === d.id ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select>' +
      '<label class="fld">조사 유형</label><select class="inp" id="fType">' + d.types.map(function (t) { return '<option value="' + t.id + '"' + (t.id === type ? ' selected' : '') + '>' + esc(t.name) + '</option>'; }).join('') + '</select>' +
      '<div id="fCropWrap"><label class="fld">작물</label><select class="inp" id="fCrop">' + CROPS.map(function (c) { return '<option' + (c === crop ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></div>';
  }
  function bindClassify(body) {
    var fd = body.querySelector('#fDiv'), ft = body.querySelector('#fType'), cw = body.querySelector('#fCropWrap');
    function cropVis() {
      var t = typeOf(fd.value, ft.value); cw.hidden = !(t && t.crops);
      var lw = body.querySelector('#fLiveW'); if (lw) lw.hidden = !(fd.value === 'agri' && (ft.value === 'livestock' || ft.value === 'livecost'));
    }
    fd.addEventListener('change', function () {
      var d = divOf(fd.value);
      ft.innerHTML = d.types.map(function (t) { return '<option value="' + t.id + '">' + esc(t.name) + '</option>'; }).join('');
      cropVis();
    });
    ft.addEventListener('change', cropVis);
    cropVis();
    return function () {
      var t = typeOf(fd.value, ft.value);
      return { division: fd.value, type: ft.value, crop: t && t.crops ? body.querySelector('#fCrop').value : null };
    };
  }
  function openClassify(ids) {
    var body = openSheet('분야·유형 지정 (' + ids.length + '곳)', classifyFields(null, null, null) + '<div class="row"><button class="btn primary full" id="clSave">지정</button></div>');
    var get = bindClassify(body);
    body.querySelector('#clSave').addEventListener('click', function () {
      var v = get();
      ids.forEach(function (id) { var s = findSite(id); if (s) { s.division = v.division; s.type = v.type; s.crop = v.crop; touch(s); } });
      persist(); toast(ids.length + '곳을 지정했습니다');
      if (unassigned().length) openUnassigned(); else openList({ div: v.division, type: v.type, crop: v.crop });
    });
  }

  /* 농가 표시(fid)를 묶음 전체에 붙임 */
  function farmFid(l) { var f = ''; l.forEach(function (x) { f = f || x.fid || ''; }); f = f || uid(); l.forEach(function (x) { if (x.fid !== f) { x.fid = f; touch(x); } }); return f; }
  /* ───────── 조사구 등록·수정 ───────── */
  var lastPick = {};   /* 분야별 마지막 유형·작물 (이번 접속 동안만) */
  function contactRowHtml(c, i) {
    c = c || {};
    return '<div class="ct-row" data-ci="' + i + '">' + CONTACT_FIELDS.map(function (f) {
      return '<label><span>' + f[1] + '</span><input class="inp" data-c="' + f[0] + '"' + (f[2] === 'tel' ? ' inputmode="tel"' : '') + ' value="' + esc(c[f[0]] || '') + '"></label>';
    }).join('') + (c.addr ? '<input type="hidden" data-c="addr" value="' + esc(c.addr) + '">' : '') + '<button type="button" class="ra del ct-del">이 연락처 지움</button></div>';
  }
  function openSiteForm(o, existing) {
    var s = existing || {};
    var dv = s.division || o.division || activeDiv && activeDiv !== '_none' && activeDiv || (db.profile && db.profile.division);
    var lp = lastPick[dv] || {};
    var r0 = s.region && s.region.status === 'ok' ? s.region : {};
    var noLL = !existing && !isFinite(o.lat);   /* v3.9 ＋추가: 주소로 입력 (위치는 주소 확인으로 찾음) */
    var fm = !existing && o.farm || null;   /* v8.9 이 농가에 이어서 추가 */
    var cts = (s.contacts && s.contacts.length ? s.contacts : [{}]);
    var html =
      (existing ? '<label class="fld">번호 (#순번 = 가는 순서 · 바꾸면 같은 읍면동의 다른 번호가 밀리거나 당겨짐)</label><input class="inp" id="fSeq" inputmode="numeric" value="' + (noOf(s) || '') + '">' : '') +
      classifyFields(dv, s.type || o.type || lp.type, s.crop || o.crop || lp.crop) +
      (existing ? '' : '<div id="fFarmW" class="fm-box" hidden><label class="fld" style="margin-top:0">👤 농가 (한 사람에 논·밭·대지 여러 건)</label><select class="inp" id="fFarmSel"></select><p class="muted" id="fFarmMsg" style="margin:4px 0 0"></p></div>') +
      '<div class="f-grid">' +
        '<label id="fFloorW"><span>층 <b class="req" data-req>*</b></span><input class="inp" id="fFloor" inputmode="numeric" value="' + esc(s.floor || '') + '" placeholder="예: 7"></label>' +
        '<label><span><span id="fNoT" style="display:inline;margin:0">조사구</span> <b class="req" data-req>*</b></span><input class="inp" id="fNo" value="' + esc(s.josaguNo || '') + '"></label>' +
        '<label><span>구분</span><select class="inp" id="fKind"><option value="">선택 안 함</option>' + KINDS.map(function (k) { return '<option' + (s.kind === k ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select></label>' +
      '</div>' +
      '<div class="f-grid" id="fLiveW">' +
        '<label><span>축종</span><input class="inp" id="fSpecies" value="' + esc(s.species || '') + '" placeholder="예: 한우, 돼지"></label>' +
        '<label><span>농장명</span><input class="inp" id="fFarm" value="' + esc(s.farmName || '') + '" placeholder="예: 행복농장"></label>' +
      '</div>' +
      '<div id="fNameW"><label class="fld">이름 (응답자·업체·정미소 등) <b class="req">*</b></label><input class="inp" id="fName" value="' + esc(s.name && s.name !== '이름 없는 조사구' ? s.name : (o.kind === '장소' ? o.name : '') || '') + '" placeholder="예: 홍길동, 달성정미소 (없으면 「없음」으로 표시)"></div>' +
      '<label class="fld">' + (noLL ? '주소 (지번까지) ' : '초입주소 ') + '<b class="req">*</b></label>' +
      '<div class="addr-row"><input class="inp" id="fAddr" value="' + esc(s.addr || o.addr || '') + '" placeholder="예: 대구 달성군 논공읍 북리 359"><button type="button" class="btn sm" id="fChk">주소 확인</button></div>' +
      '<div class="muted" id="fChkMsg">' + (noLL ? '주소를 넣고 「주소 확인」을 누르면 그 위치에 핀이 만들어집니다.' : '') + '</div>' +
      '<div class="f-grid three">' +
        '<label><span id="fSidoT">시도</span><input class="inp" id="fSido" value="' + esc(r0.sido || '') + '"></label>' +
        '<label><span id="fSggT">시군구</span><input class="inp" id="fSgg" value="' + esc(r0.sigungu || '') + '"></label>' +
        '<label><span id="fEmdT">읍면동</span><input class="inp" id="fEmd" value="' + esc(r0.emd || '') + '"></label>' +
      '</div>' +
      '<label class="fld">연락처 (이름·휴대폰·사무실·집·직급·관계)</label><div id="fCts">' + cts.map(contactRowHtml).join('') + '</div>' +
      '<div class="row"><button type="button" class="btn sm" id="fCtAdd">＋ 연락처 추가</button></div>' +
      '<label class="fld">메모</label><textarea id="fMemo" placeholder="현장 메모 (이 기기에 암호화 저장)">' + esc(s.memo || '') + '</textarea>' +
      '<div class="row"><button class="btn cancel" id="fCancel">취소</button><button class="btn primary" id="fSave" style="flex:1">' + (existing ? '저장' : '조사구로 저장') + '</button></div>';
    var body = openSheet(existing ? '조사구 수정 · ' + dispName(s) : '조사구 등록', html);
    var get = bindClassify(body);
    function isArea() { var v = get(); return v.division === 'agri' && v.type === 'area'; }
    function reqVis() {
      var a = isArea();
      body.querySelectorAll('[data-req]').forEach(function (x) { x.hidden = !a; });
      body.querySelector('#fNameW').hidden = a;   /* 작물재배는 이름 대신 층·조사구로 표시 */
      var v = get(), uf = usesFloor(v.division, v.type);   /* v9.5 조사마다 번호 이름이 다름 */
      body.querySelector('#fFloorW').hidden = !uf; body.querySelector('#fNoT').textContent = idName(v.division, v.type);
      body.querySelector('#fNo').placeholder = uf ? '예: 8' : '예: 101';
    }
    body.querySelector('#fDiv').addEventListener('change', reqVis); body.querySelector('#fType').addEventListener('change', reqVis); reqVis();
    /* v8.9 등록된 농가를 고르면 이름·연락처·농장명·축종을 그대로 씀. 구분과 주소만 새로 정함 */
    var fSel = body.querySelector('#fFarmSel'), farmL = [];
    function farmVis() {
      if (!fSel) return;
      var v = get(), on = isFarmType(v.division, v.type), keep = fm && fm.type === v.type ? fm : null;
      body.querySelector('#fFarmW').hidden = !on; fm = keep;
      farmL = on ? farmGroups(db.sites.filter(function (x) { return x.division === v.division && x.type === v.type; })).list.filter(function (g) { return g.name; }).sort(function (a, b) { return natCmp(a.name, b.name); }) : [];
      fSel.innerHTML = '<option value="">새 농가 (새 사람)</option>' + farmL.map(function (g, i) { return '<option value="' + i + '"' + (fm && g.list.indexOf(fm) >= 0 ? ' selected' : '') + '>' + esc([g.name, emdOf(g.rep)].filter(Boolean).join(' · ') + ' (' + g.list.length + '건)') + '</option>'; }).join('');
      farmMsg();
    }
    function farmMsg() { var g = fm && farmL[+fSel.value]; body.querySelector('#fFarmMsg').textContent = g ? '등록된 것: ' + farmKinds(g.list) + '. 구분과 주소만 새로 정하세요.' : '이미 등록한 사람이면 위에서 고르세요.'; }
    function farmFill() {
      if (!fm) return;
      body.querySelector('#fName').value = farmNm(fm); body.querySelector('#fFarm').value = fm.farmName || ''; body.querySelector('#fSpecies').value = fm.species || '';
      body.querySelector('#fCts').innerHTML = (fm.contacts && fm.contacts.length ? fm.contacts : [{}]).map(contactRowHtml).join(''); bindCt();
    }
    if (fSel) {
      fSel.addEventListener('change', function () { fm = fSel.value === '' ? null : farmL[+fSel.value].rep; if (fm) farmFill(); else { body.querySelector('#fName').value = ''; body.querySelector('#fFarm').value = ''; body.querySelector('#fSpecies').value = ''; body.querySelector('#fCts').innerHTML = contactRowHtml({}, 0); bindCt(); } farmMsg(); });
      body.querySelector('#fDiv').addEventListener('change', farmVis); body.querySelector('#fType').addEventListener('change', farmVis);
      farmVis(); farmFill();
      if (fm && noLL) { var fr = regionKey(fm); if (fr) body.querySelector('#fAddr').value = [fr.sido, fr.sigungu, fr.emd].filter(Boolean).join(' ') + ' '; }
    }
    function bindCt() { body.querySelectorAll('.ct-del').forEach(function (b) { b.onclick = function () { var r = b.closest('.ct-row'); if (body.querySelectorAll('.ct-row').length > 1) r.remove(); else r.querySelectorAll('input').forEach(function (x) { x.value = ''; }); }; }); }
    bindCt();
    body.querySelector('#fCtAdd').addEventListener('click', function () { var w = document.createElement('div'); w.innerHTML = contactRowHtml({}, body.querySelectorAll('.ct-row').length); body.querySelector('#fCts').appendChild(w.firstChild); bindCt(); });
    /* 시도·시군구·읍면동이 비어 있으면 핀 위치로 채움 */
    var lat0 = s.lat || o.lat, lng0 = s.lng || o.lng;
    /* v9.6 해외면 지역 칸이 나라·도시·구역, 주소도 해외 주소로 확인 */
    var ab = isFinite(lat0) ? !inKorea(lat0, lng0) : centerAbroad();
    function abVis(x) {
      ab = x;
      body.querySelector('#fSidoT').textContent = x ? '나라' : '시도'; body.querySelector('#fSggT').textContent = x ? '도시' : '시군구'; body.querySelector('#fEmdT').textContent = x ? '구역' : '읍면동';
      body.querySelector('#fAddr').placeholder = x ? '예: 1-1 Marunouchi, Tokyo (영어·현지어)' : '예: 대구 달성군 논공읍 북리 359';
    }
    abVis(ab);
    if (!r0.sido && isFinite(lat0)) regionB(lat0, lng0).then(function (r) { if (!r) return; if (!body.querySelector('#fSido').value) body.querySelector('#fSido').value = r.sido; if (!body.querySelector('#fSgg').value) body.querySelector('#fSgg').value = r.sigungu; if (!body.querySelector('#fEmd').value) body.querySelector('#fEmd').value = r.emd; });
    var found = null;
    function checkAddr() {
      var q = body.querySelector('#fAddr').value.trim(), msg = body.querySelector('#fChkMsg');
      if (!q) { msg.textContent = '주소를 넣어 주세요'; return Promise.resolve(null); }
      msg.textContent = '확인 중…';
      function abroadAddr() {
        return photonSearch(q).then(function (l) {
          var r = l && l[0];
          if (!r) { found = null; msg.innerHTML = '<span class="warn-t">' + (l ? '주소를 찾지 못했습니다. 해외 주소는 영어나 현지어로 넣어 주세요.' : '해외 주소 확인 서비스에 연결하지 못했습니다.') + '</span>'; return null; }
          found = { lat: +r.lat.toFixed(7), lng: +r.lng.toFixed(7), addr: r.addr }; abVis(true);
          body.querySelector('#fSido').value = r.region.sido; body.querySelector('#fSgg').value = r.region.sigungu; body.querySelector('#fEmd').value = r.region.emd;
          msg.innerHTML = '✓ 해외 주소: ' + esc((r.name && r.addr.indexOf(r.name) < 0 ? r.name + ' · ' : '') + r.addr) + (existing ? ' <small>(저장할 때 핀을 이 주소로 옮길지 묻습니다)</small>' : ' <small>(위치가 맞는지 지도에서 보세요)</small>');
          if (noLL) map.easeTo({ center: [found.lng, found.lat], zoom: Math.max(map.getZoom(), 16), offset: [0, -Math.round($('sheet').getBoundingClientRect().height / 2)] });
          return found;
        });
      }
      if (ab) return abroadAddr();
      return ensureKakao().then(function (ok) {
        if (!ok) { msg.textContent = '주소 확인 서비스에 연결하지 못했습니다'; return null; }
        return new Promise(function (res) {
          new kakao.maps.services.Geocoder().addressSearch(q, function (r, st) {
            if (st !== kakao.maps.services.Status.OK || !r[0]) { found = null; if (noLL && !/[가-힣]/.test(q)) { abroadAddr().then(res); return; } msg.innerHTML = '<span class="warn-t">주소를 찾지 못했습니다. 지번까지 정확히 넣어 주세요.</span>'; res(null); return; }
            var a = r[0].address || r[0].road_address || {};
            found = { lat: +r[0].y, lng: +r[0].x, addr: r[0].address_name };
            body.querySelector('#fSido').value = a.region_1depth_name || ''; body.querySelector('#fSgg').value = a.region_2depth_name || ''; body.querySelector('#fEmd').value = a.region_3depth_name || '';
            msg.innerHTML = '✓ 확인됨: ' + esc(r[0].address_name) + (existing ? ' <small>(저장할 때 핀을 이 주소로 옮길지 묻습니다)</small>' : '');
            if (noLL) map.easeTo({ center: [found.lng, found.lat], zoom: Math.max(map.getZoom(), 16), offset: [0, -Math.round($('sheet').getBoundingClientRect().height / 2)] });
            res(found);
          });
        });
      });
    }
    body.querySelector('#fChk').addEventListener('click', checkAddr);
    body.querySelector('#fAddr').addEventListener('input', function () { found = null; });
    body.querySelector('#fCancel').addEventListener('click', function () { if (existing) openSite(s.id); else if (navStack.length) sheetBack(); else closeSheet(); });
    body.querySelector('#fSave').addEventListener('click', function () {
      var v = get(), name = body.querySelector('#fName').value.trim(), memo = body.querySelector('#fMemo').value, addr = body.querySelector('#fAddr').value.trim();
      var more = { species: body.querySelector('#fSpecies').value.trim(), farmName: body.querySelector('#fFarm').value.trim(), josaguNo: body.querySelector('#fNo').value.trim(), floor: usesFloor(v.division, v.type) ? body.querySelector('#fFloor').value.trim() : s.floor || '', card: s.card || '', kind: body.querySelector('#fKind').value, addr: addr };
      more.contacts = Array.prototype.map.call(body.querySelectorAll('.ct-row'), function (r) { var c = {}; r.querySelectorAll('[data-c]').forEach(function (x) { var val = x.value.trim(); if (val) c[x.getAttribute('data-c')] = val; }); return c; })
        .filter(function (c) { return Object.keys(c).some(function (k) { return k !== 'addr'; }); });
      var area = isArea();
      if (area && (!more.floor || !more.josaguNo || !addr)) { toast('작물재배는 층·조사구·초입주소가 꼭 필요합니다'); return; }
      if (!area && !addr) { toast('주소를 넣어 주세요'); return; }
      if (!area && noLL && isFarmType(v.division, v.type) && !/\d/.test(addr)) { toast('주소를 지번까지 넣어 주세요'); return; }
      if (!existing && isFarmType(v.division, v.type) && !more.kind && !confirm('구분(논·밭·대지)을 고르지 않았습니다. 그대로 저장할까요?')) return;
      if (!area && !name && !confirm('이름이 비어 있습니다. 핀에 「없음」으로 표시하고 저장할까요?')) return;
      function go() {
        var sido = body.querySelector('#fSido').value.trim(), sgg = body.querySelector('#fSgg').value.trim(), emd = body.querySelector('#fEmd').value.trim();
        var reg = sido && sgg && emd ? { basis: 'manual', sido: sido, sigungu: sgg, emd: emd, ri: (s.region && s.region.ri) || '', status: 'ok', at: nowIso() } : null;
        lastPick[v.division] = { type: v.type, crop: v.crop };
        if (existing) {
          var oldKey = groupKey(s), og = farmOfSite(s), oldN = farmNm(s), oldC = JSON.stringify(s.contacts || []);
          s.division = v.division; s.type = v.type; s.crop = v.crop; s.name = area ? (s.name || '작물재배') : name; s.memo = memo; Object.assign(s, more);
          if (reg) s.region = reg;
          /* v8.9 이름·연락처를 고치면 같은 농가의 다른 핀도 함께 */
          if (og && og.list.length > 1) {
            if (!isFarm(s)) delete s.fid;
            else if (farmNm(s) !== oldN || JSON.stringify(s.contacts || []) !== oldC) {
              if (confirm('「' + (og.name || '없음') + '」 농가의 다른 ' + (og.list.length - 1) + '건도 이름과 연락처를 똑같이 바꿀까요?')) og.list.forEach(function (x) { if (x !== s) { x.name = s.name; x.contacts = JSON.parse(JSON.stringify(s.contacts || [])); touch(x); } });
              else if (farmNm(s) !== oldN) delete s.fid;
            }
          }
          if (found && (Math.abs(found.lat - s.lat) > 1e-5 || Math.abs(found.lng - s.lng) > 1e-5) && confirm('핀 위치도 확인한 주소(' + found.addr + ')로 옮길까요?')) { s.lat = found.lat; s.lng = found.lng; }
          if (groupKey(s) !== oldKey) s.no = nextNo(s);
          var sq = body.querySelector('#fSeq'); if (sq && sq.value && +sq.value !== noOf(s)) renumber(s, +sq.value);
          touch(s); persist(); toast('저장했습니다'); openSite(s.id);
        } else {
          var ll = noLL ? found : { lat: o.lat, lng: o.lng };
          var base = Object.assign({ name: area ? '작물재배' : name, lat: ll.lat, lng: ll.lng, memo: memo, division: v.division, type: v.type, crop: v.crop, region: reg || { status: 'pending' } }, more);
          /* v8.9 고른 농가에 붙임. 새 농가인데 같은 읍면동에 같은 이름이 있으면 같은 사람인지 물음 */
          var mate = null, fid = '';
          if (isFarmType(v.division, v.type) && name) {
            mate = fm && farmNm(fm) === farmNm({ name: name }) ? fm : null;
            if (!mate && reg) {
              var sm = farmL.filter(function (g) { var q = regionKey(g.rep); return g.name === farmNm({ name: name }) && q && q.sigungu === reg.sigungu && q.emd === reg.emd; })[0];
              if (sm) { if (confirm(reg.emd + '에 「' + sm.name + '」 농가가 이미 있습니다.\n\n같은 사람입니까?\n[확인] 같은 농가에 추가   [취소] 다른 사람으로 등록')) mate = sm.rep; else { fid = uid(); farmFid(sm.list); } }
            }
            if (mate) fid = farmFid((farmOfSite(mate) || { list: [mate] }).list);
          }
          var ns = addSite(base);
          if (fid) { ns.fid = fid; persist(); }
          if (ns.region && ns.region.status === 'ok') { ns.no = nextNo(ns); persist(); }
          clearTemp();
          var ng = farmOfSite(ns);
          toast(ng && ng.list.length > 1 ? '「' + ng.name + '」 농가에 추가했습니다 · 모두 ' + ng.list.length + '건' : '저장했습니다'); openSite(ns.id); flyToVisible(ns, map.getZoom());
          if (ng && ng.name && !document.body.classList.contains('tutoring') && confirm('「' + ng.name + '」 농가에 ' + (ns.kind ? '「' + ns.kind + '」 ' : '') + '조사구를 추가했습니다. (모두 ' + ng.list.length + '건)\n\n같은 농가에 다른 논·밭·대지를 더 추가할까요?\n[확인] 계속 추가   [취소] 끝')) openFarmAdd(ns);
        }
      }
      if (noLL && !found) { checkAddr().then(function (f) { if (f) go(); else toast('주소로 위치를 찾지 못해 저장하지 않았습니다'); }); return; }
      go();
    });
  }

  /* ───────── 지역 (법정동 B) ───────── */
  function regionText(s) {
    var r = s.region;
    if (!r || r.status === 'unknown') return '<span class="muted">지역 미확인</span>';
    if (r.status === 'pending') return '<span class="muted">확인 중…</span>';
    return esc([r.sido, r.sigungu, r.emd, r.ri].filter(Boolean).join(' '));
  }
  function regionB(lat, lng) {
    if (!inKorea(lat, lng)) return photonAt(lat, lng).then(function (p) { return p && p.country ? phRegion(p) : null; });   /* v9.6 나라·도시·구역 */
    return ensureKakao().then(function (ok) {
      if (!ok) return null;
      return new Promise(function (res) {
        try {
          new kakao.maps.services.Geocoder().coord2RegionCode(lng, lat, function (r, st) {
            if (st !== kakao.maps.services.Status.OK) { res(null); return; }
            var b = r.filter(function (x) { return x.region_type === 'B'; })[0];
            res(b ? { basis: 'B', sido: b.region_1depth_name, sigungu: b.region_2depth_name, emd: b.region_3depth_name, ri: b.region_4depth_name || '', code: b.code, status: 'ok', at: nowIso() } : null);
          });
        } catch (e) { res(null); }
      });
    });
  }
  function fillRegion(s, manual) {
    return regionB(s.lat, s.lng).then(function (r) {
      s.region = r || { status: 'unknown', at: nowIso() };
      if (r && !s.no) s.no = nextNo(s);
      touch(s); persist();
      if (curView === s.id && !$('sheet').hidden) openSite(s.id);
      if (manual) toast(r ? '지역을 확인했습니다' : '지역을 확인하지 못했습니다 (인터넷·배포 주소에서 다시 시도)');
    });
  }
  var refilling = false;
  /* 지역이 없거나 미확인인 조사구를 차례로 확인 (v2.3에서 옮겨 온 장소 포함) */
  function refillRegions(includeUnknown) {
    if (refilling) return;
    var todo = db.sites.filter(function (s) { return !s.region || s.region.status === 'pending' || (includeUnknown && s.region.status === 'unknown'); });
    if (!todo.length) return;
    refilling = true;
    ensureKakao().then(function (ok) {
      if (!ok) { refilling = false; return; }
      var i = 0;
      (function next() {
        if (i >= todo.length) { refilling = false; return; }
        var s = todo[i++];
        regionB(s.lat, s.lng).then(function (r) { s.region = r || { status: 'unknown', at: nowIso() }; touch(s); persist(); setTimeout(next, inKorea(s.lat, s.lng) ? 120 : 1100); });
      })();
    });
  }

  /* ───────── 조사구 카드 ───────── */
  var selectedId = null;   /* 마지막으로 연 조사구 — 카카오·네이버 대체 지도에서 강조 */
  /* v3.9 작물재배 변동 사항 · 연락처 · 답례품 */
  var CHANGES = ['합필', '분필', '밭으로', '논으로', '건물건축', '편입증감', '유휴지', '기타'];
  var GIFT_ITEMS = ['답례품', '수첩', '달력'];
  var GIFT_METHODS = ['직접', '우편', '우편함', '기타'];
  var CONTACT_FIELDS = [['name', '이름', 'text'], ['mobile', '휴대폰', 'tel'], ['office', '사무실', 'tel'], ['home', '집', 'tel'], ['rank', '직급', 'text'], ['relation', '관계', 'text']];
  function monthStr(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
  function isAreaSite(s) { return s.division === 'agri' && s.type === 'area'; }
  function telA(v) { var d = String(v || '').replace(/[^\d+]/g, ''); return d ? '<a href="tel:' + esc(d) + '">' + esc(v) + '</a>' : esc(v || ''); }
  function copyBtn(text) { return text ? '<button type="button" class="cp-btn" data-copy="' + esc(text) + '" title="주소 복사">복사</button>' : ''; }
  function copyText(t) {
    function fallback() { var ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} ta.remove(); return ok; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast('주소를 복사했습니다'); }, function () { toast(fallback() ? '주소를 복사했습니다' : '복사하지 못했습니다'); });
    else toast(fallback() ? '주소를 복사했습니다' : '복사하지 못했습니다');
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-copy]'); if (!b) return;
    e.preventDefault(); e.stopPropagation(); copyText(b.getAttribute('data-copy'));
  }, true);
  /* 생산량 ↔ 작물재배: 층·조사구가 같으면(시군구가 둘 다 있으면 같은 시군구) 작물재배 카드에 생산량 작물명 */
  function normNo(v) { v = String(v == null ? '' : v).trim(); return /^\d+$/.test(v) ? String(parseInt(v, 10)) : v; }
  function sameJosagu(a, b) {
    if (!a.floor || !a.josaguNo || !b.floor || !b.josaguNo) return false;
    if (normNo(a.floor) !== normNo(b.floor) || normNo(a.josaguNo) !== normNo(b.josaguNo)) return false;
    var ra = a.region && a.region.status === 'ok' ? a.region : null, rb = b.region && b.region.status === 'ok' ? b.region : null;
    return !(ra && rb && ra.sigungu && rb.sigungu && ra.sigungu !== rb.sigungu);
  }
  function prodOfArea(s) { return db.sites.filter(function (x) { return x.division === 'agri' && x.type === 'prod' && sameJosagu(x, s); }); }
  function hasMemo(s) { return !!(String(s.memo || '').trim() || db.visits.some(function (v) { return v.siteId === s.id && (v.events || []).some(function (e) { return String(e.note || '').trim(); }); })); }

  function visitHtml(s) {
    var vs = visitsOf(s.id).filter(function (v) { return recorded(v) || v.planned; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    if (!vs.length) return '<div class="muted">아직 방문 기록이 없습니다.</div>';
    return vs.map(function (v) {
      var r = visitRes(v);
      var notes = (v.events || []).slice().sort(function (a, b) { return a.at < b.at ? -1 : 1; });
      return '<div class="visit"><time>' + esc(v.date.replace(/-/g, '.')) + (r ? ' <span class="vr" style="--c:' + r[2] + '">' + r[1] + '</span>' : '') + '</time>' +
        notes.map(function (e) { var er = resultOf(e.status); return '<div class="vn">' + (!e.noTime && e.at ? '<small>' + esc(fmtTime(e.at).split(' ')[1]) + '</small> ' : '') + (er && notes.length > 1 ? '<em>' + er[1] + '</em> ' : '') + esc(e.note || '(메모 없음)') + '</div>'; }).join('') + '</div>';
    }).join('');
  }
  function contactsHtml(s) {
    var cs = (s.contacts || []).filter(function (c) { return CONTACT_FIELDS.some(function (f) { return String(c[f[0]] || '').trim(); }); });
    if (!cs.length) return '';
    return '<label class="fld">연락처</label>' + cs.map(function (c) {
      return '<div class="ct-card"><b>' + esc(c.name || '(이름 없음)') + '</b>' + (c.rank ? ' <small>' + esc(c.rank) + '</small>' : '') + (c.relation ? ' <span class="chip">' + esc(c.relation) + '</span>' : '') +
        '<div class="ct-tels">' + [c.mobile ? '📱 ' + telA(c.mobile) : '', c.office ? '🏢 ' + telA(c.office) : '', c.home ? '🏠 ' + telA(c.home) : ''].filter(Boolean).join(' · ') + '</div>' +
        (c.addr ? '<div class="muted">' + esc(c.addr) + ' ' + copyBtn(c.addr) + '</div>' : '') + '</div>';
    }).join('');
  }
  function changesHtml(s) {
    if (!isAreaSite(s)) return '';
    var ch = s.changes || [];
    return '<label class="fld">변동 사항 <small>(누르면 바로 저장 · 여러 개)</small></label><div class="chg-box">' + CHANGES.map(function (c) {
      return '<label class="chg"><input type="checkbox" data-chg="' + c + '"' + (ch.indexOf(c) >= 0 ? ' checked' : '') + '><span>' + c + '</span></label>';
    }).join('') + '</div>' + (s.changesAt ? '<div class="muted">마지막 변경 ' + esc(fmtTime(s.changesAt)) + '</div>' : '') +
      '<label class="fld">필지(지번) <small>— 지도에서 찍으면 지번이 지도에 표시됩니다</small></label>' +
      ((s.jibuns || []).length ? s.jibuns.map(function (j, k) {
        return '<div class="jb-row"><b>' + esc(j.jibun) + '</b> <small class="muted">' + esc(j.addr || '') + '</small><div class="chg-box sm">' + CHANGES.map(function (c) {
          return '<label class="chg"><input type="checkbox" data-jchg="' + k + '" value="' + c + '"' + ((j.changes || []).indexOf(c) >= 0 ? ' checked' : '') + '><span>' + c + '</span></label>';
        }).join('') + '<button type="button" class="ra del" data-jdel="' + k + '">지움</button></div></div>';
      }).join('') : '<div class="muted">찍은 필지가 없습니다.</div>') +
      '<div class="row"><button class="btn" data-act="jibun" style="flex:1">📍 지도에서 필지 찍기 (지번 표시)</button></div>';
  }
  /* v4.4 텐아르 답례품 함께 보기: 텐아르 지도의 저장 핀(생산량) 답례품 기록(tenar_gifts_v1)을 읽어
     어디고로 가져온 같은 핀(id = tenar:prod:<핀id>)과 합침 — 품목마다 더 나중에 저장한 기록을 씀(어디고에는 쓰지 않고 보여 주기만) */
  var TG = {}, TFAV = [];
  function loadTenarGifts() {
    if (!window.OdigoFiles || !OdigoFiles.readTenarKey) return Promise.resolve();
    return Promise.all([OdigoFiles.readTenarKey('tenar_gifts_v1'), OdigoFiles.readTenarKey('tenar_map_favs_v1')]).then(function (r) {
      TG = r[0] && typeof r[0] === 'object' && !Array.isArray(r[0]) ? r[0] : {};
      TFAV = Array.isArray(r[1]) ? r[1] : [];
    }, function () {});
  }
  function tenarFavId(s) { var m = /^tenar:prod:(.+)$/.exec(s && s.id || ''); return m ? m[1] : null; }
  function giftRec(s, mon, it) {
    var own = ((s.gifts || {})[mon] || {})[it] || null, fid = tenarFavId(s);
    var t = fid ? (((TG[fid] || {})[mon] || {})[it] || null) : null;
    if (!t) return own;
    if (own && (Date.parse(own.at) || 0) >= (+t.at || 0)) return own;
    return { given: !!t.given, date: t.date || '', method: t.method || '', receiver: t.receiver || '', at: t.at, tenar: true };
  }
  function giftsHtml(s, mon) {
    var g = {}; GIFT_ITEMS.forEach(function (it) { var r = giftRec(s, mon, it); if (r) g[it] = r; });
    return '<label class="fld">🎁 답례품·수첩·달력 <i class="beta-t">beta</i> <input type="month" class="gm" id="giftMon" value="' + mon + '"> <small>(바꾸면 바로 저장)</small></label>' +
      GIFT_ITEMS.map(function (it) {
        var x = g[it] || {};
        return '<div class="gift-row" data-gift="' + it + '"><label class="gchk"><input type="checkbox" data-g="given"' + (x.given ? ' checked' : '') + '> <b>' + it + '</b></label>' +
          '<input type="date" class="inp sm" data-g="date" value="' + esc(x.date || '') + '">' +
          '<select class="inp sm" data-g="method"><option value="">방법</option>' + GIFT_METHODS.map(function (m) { return '<option' + (x.method === m ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select>' +
          '<input class="inp sm" data-g="receiver" placeholder="수령자" value="' + esc(x.receiver || '') + '">' + (x.tenar ? '<small class="tg-src">텐아르 기록</small>' : '') + '</div>';
      }).join('') + giftMates(s, mon);
  }
  /* v8.9 답례품은 한 사람에 한 번: 같은 농가의 다른 핀에 지급 기록이 있으면 알려 줌 */
  function giftMates(s, mon) {
    var g = farmOfSite(s); if (!g || g.list.length < 2) return '';
    var t = [];
    g.list.forEach(function (x) { if (x !== s) GIFT_ITEMS.forEach(function (it) { var r = giftRec(x, mon, it); if (r && r.given) t.push(it + ' ' + (r.date || '').slice(5).replace('-', '.') + ' (' + (x.kind || '구분 없음') + ' 핀)'); }); });
    return t.length ? '<p class="fm-sum">👤 같은 농가에 이미 지급: ' + esc(t.join(', ')) + '</p>' : '';
  }
  var giftMonth = null;
  function openSite(id, opt) {
    var s = findSite(id); if (!s) return;
    selectedId = id;
    var ord = todayOrderOf(s.id);
    var mon = giftMonth || monthStr();
    var prods = isAreaSite(s) ? prodOfArea(s) : [];
    var fg = farmOfSite(s);
    var addrTxt = s.addr || (s.lat.toFixed(5) + ', ' + s.lng.toFixed(5));
    var html =
      '<div class="site-cls" style="--c:' + siteColor(s) + '">' + esc(siteLabel(s)) + (s.division ? '' : ' <button class="btn sm" data-act="cls">분야 지정</button>') + '</div>' +
      (!isAreaSite(s) ? '<div class="site-name">' + esc(nameOf(s)) + '</div>' : '') +
      '<div class="addr">' + esc(addrTxt) + ' ' + copyBtn(s.addr) + '</div>' + mapAppBtns(dispName(s), s.lat, s.lng) +
      '<div class="reg-line">' + regionText(s) + (s.region && s.region.status === 'ok' ? ' <small class="muted">' + (inKorea(s.lat, s.lng) ? '(법정동)' : '(해외)') + '</small>' : '') + '</div>' +
      (floorJosagu(s) || s.kind || s.species || s.farmName ? '<div class="site-extra">' + [floorJosagu(s) ? '<b>' + esc(floorJosagu(s)) + '</b>' : '', s.species ? '축종 <b>' + esc(s.species) + '</b>' : '', s.farmName ? '농장 <b>' + esc(s.farmName) + '</b>' : '', s.kind ? '구분 <b>' + esc(s.kind) + '</b>' : ''].filter(Boolean).join(' · ') + '</div>' : '') +
      (fg ? '<div class="fm-box"><b>👤 ' + esc(fg.name || '이름 없음') + ' 농가 · ' + fg.list.length + '건</b><div>' + fg.list.map(function (x) { return '<button type="button" class="fm-c' + (x === s ? ' on' : '') + '" data-fm="' + x.id + '"><b>' + esc(x.kind || '구분 없음') + '</b><small>' + esc(addrTail(x) || '') + '</small></button>'; }).join('') + '</div><button type="button" class="btn sm" data-act="fadd">＋ 이 농가에 논·밭·대지 추가</button></div>' : '') +
      (prods.length ? '<div class="prod-link">🌾 생산량: ' + prods.map(function (p) { return '<button type="button" class="chip prod" data-prod="' + p.id + '">' + esc(p.crop || '생산량') + (nameOf(p) !== '없음' ? ' · ' + esc(nameOf(p)) : '') + '</button>'; }).join(' ') + '</div>' : '') +
      '<div>' + (ord ? '<span class="chip today">오늘 방문 ' + ord + '번</span>' : '') + (visitedToday(s.id) ? '<span class="chip done">오늘 방문함</span>' : '') + '</div>' +
      contactsHtml(s) +
      '<div class="row">' +
        '<button class="btn primary" data-act="nav">🚗 길찾기</button>' +
        '<button class="btn" data-act="today">' + (ord ? '오늘 방문 빼기' : '＋ 오늘 방문에 추가') + '</button>' +
        '<button class="btn" data-act="visit">✔ 방문 기록(메모)</button>' +
      '</div>' +
      (!inKorea(s.lat, s.lng) ? '' : '<div class="pv-row"><b>🔭 현장 미리보기</b><div><button type="button" data-pv="3d">🏔 3D 지도</button><button type="button" data-pv="k">카카오 로드뷰</button><button type="button" data-pv="n">네이버 거리뷰</button></div></div>') +   /* v9.2 · v9.6 해외는 위의 구글 지도·거리뷰 단추 */
      '<div id="svCard"></div>' +
      '<div id="phCard"></div>' +   /* v7.2 이 조사구 사진 */
      (s.division === 'agri' && (s.type === 'livecost' || s.type === 'livestock') ? '<div class="row"><a class="btn full ext-link" href="https://ubaldos00-ship-it.github.io/dudang/" target="_blank" rel="noopener">🐄 두당 열기 (새 창)</a></div>' : '') +
      (s.division === 'agri' && s.type === 'prod' ? '<div class="row"><a class="btn full ext-link" href="https://ubaldos00-ship-it.github.io/home/" target="_blank" rel="noopener">🌾 텐아르 열기 (새 창)</a></div>' : '') +
      '<div id="wxCard"></div>' +   /* v6.8 조사구 날씨 */
      '<div class="row"' + (inKorea(s.lat, s.lng) ? '' : ' hidden') + '><button class="btn" style="flex:1" data-act="park">🅿 주변 주차장</button><button class="btn" style="flex:1" data-act="crime">🛡 이 지역 범죄 통계</button></div>' +
      '<div class="row"><button class="btn sf-go full" data-act="safe">🚨 이 핀 위치 보내기 (출장다녀오겠습니다)</button></div>' +
      (s.memo ? '<label class="fld">메모</label><div class="memo">' + esc(s.memo) + '</div>' : '') +
      changesHtml(s) +
      '<label class="fld">방문 기록(메모)</label>' + visitHtml(s) +
      (isAreaSite(s) ? '' : '<div class="gift-box">' + giftsHtml(s, mon) + '</div>') +
      '<div class="row" style="margin-top:16px"><button class="btn" data-act="edit">✎ 수정</button><button class="btn" data-act="move">📍 위치 수정</button><button class="btn" data-act="center">지도에서 보기</button><button class="btn danger" data-act="del">삭제</button></div>' +
      (s.division ? '<div class="row"><button class="btn full pin-set-b" data-act="pinset">📍 이 업무(' + esc((typeOf(s.division, s.type) || {}).name || '') + ') 핀 모양·색 바꾸기</button></div>' : '');
    var keepTop = opt && opt.refresh && curView === s.id ? $('sheetBody').scrollTop : 0;
    var body = openSheet(dispName(s) + (fg && s.kind ? ' · ' + s.kind : ''), html, { view: s.id });
    curView = s.id;
    if (keepTop) $('sheetBody').scrollTop = keepTop;
    function on(act, fn) { var b = body.querySelector('[data-act="' + act + '"]'); if (b) b.addEventListener('click', fn); }
    body.querySelectorAll('[data-pv]').forEach(function (b) { b.addEventListener('click', function () { if (window.OdigoPreview) OdigoPreview.open({ name: dispName(s), lat: s.lat, lng: s.lng }, b.getAttribute('data-pv')); else toast('현장 미리보기를 불러오지 못했습니다'); }); });
    on('nav', function () { openNav(nameOf(s) === '없음' ? dispName(s) : s.name, s.lat, s.lng); });
    on('today', function () { setToday(s.id, !ord); openSite(s.id, { refresh: true }); });
    on('visit', function () { openVisitForm(s); });
    on('fadd', function () { openFarmAdd(s); });
    body.querySelectorAll('[data-fm]').forEach(function (b) { b.addEventListener('click', function () { var x = findSite(b.getAttribute('data-fm')); if (x && x !== s) { openSite(x.id); flyToVisible(x, map.getZoom()); } }); });
    on('cls', function () { openClassify([s.id]); });
    on('safe', function () { openSafety({ name: dispName(s), addr: s.addr, lat: s.lat, lng: s.lng }); });
    if (window.OdigoWeather && isFinite(s.lat)) OdigoWeather.fill(body.querySelector('#wxCard'), s.lat, s.lng, dispName(s), 0, '🌤 이곳 날씨');
    on('edit', function () { openSiteForm({}, s); });
    on('move', function () { startMoveSite(s); });
    on('crime', function () { try { window.OdigoNearby.crimeSheet(s.lat, s.lng, dispName(s), s.addr); } catch (e) { toast('범죄 통계를 불러오지 못했습니다'); } });
    on('park', function () { try { window.OdigoNearby.parkingNear(s.lat, s.lng, dispName(s), 'place'); } catch (e) { toast('주차장 정보를 불러오지 못했습니다'); } });
    on('center', function () { flyToVisible(s, Math.max(map.getZoom(), 16)); });
    on('jibun', function () { startPickJibun(s); });
    on('pinset', function () { openPinSettings(s.division, { focus: styleKey(s.division, s.type) }); });
    on('del', function () {
      if (!confirm('「' + dispName(s) + '」을(를) 삭제할까요? 방문 기록과 조사표도 함께 지워집니다.' + (window.PM && PM.hasSite && PM.hasSite(s.id) ? ' 사진 ' + PM.hasSite(s.id) + '장은 지우지 않고 연결만 끊습니다.' : ''))) return;
      deleteSite(s.id); closeSheet(); toast('삭제했습니다');
    });
    body.querySelectorAll('[data-prod]').forEach(function (b) { b.addEventListener('click', function () { var p = findSite(b.getAttribute('data-prod')); if (p) { openSite(p.id); flyToVisible(p, map.getZoom()); } }); });
    /* 변동 사항: 누르면 바로 저장 */
    body.querySelectorAll('[data-chg]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        s.changes = Array.prototype.filter.call(body.querySelectorAll('[data-chg]'), function (x) { return x.checked; }).map(function (x) { return x.getAttribute('data-chg'); });
        s.changesAt = nowIso(); touch(s); persist(); toast('변동 사항을 저장했습니다');
      });
    });
    body.querySelectorAll('[data-jchg]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        var k = +cb.getAttribute('data-jchg'), j = s.jibuns[k]; if (!j) return;
        j.changes = Array.prototype.filter.call(body.querySelectorAll('[data-jchg="' + k + '"]'), function (x) { return x.checked; }).map(function (x) { return x.value; });
        j.at = nowIso(); touch(s); persist(); toast(j.jibun + ' 변동 사항을 저장했습니다');
      });
    });
    body.querySelectorAll('[data-jdel]').forEach(function (b) {
      b.addEventListener('click', function () { var k = +b.getAttribute('data-jdel'); if (!confirm((s.jibuns[k] || {}).jibun + ' 필지를 지울까요?')) return; s.jibuns.splice(k, 1); touch(s); persist(); openSite(s.id, { refresh: true }); });
    });
    bindGifts(body, s);
    if (window.PM && PM.mountSite) PM.mountSite(body.querySelector('#phCard'), s.id);
    if (window.OdigoSurvey) OdigoSurvey.mountCard(body.querySelector('#svCard'), s);   /* v5.1 조사표 상자 */
  }
  function bindGifts(body, s) {
    var gm = body.querySelector('#giftMon');
    if (gm) gm.addEventListener('change', function () { if (!gm.value) return; giftMonth = gm.value; body.querySelector('.gift-box').innerHTML = giftsHtml(s, gm.value); bindGifts(body, s); });
    body.querySelectorAll('.gift-row').forEach(function (row) {
      var it = row.getAttribute('data-gift');
      function save() {
        var mon = (body.querySelector('#giftMon') || {}).value || monthStr();
        s.gifts = s.gifts || {}; var g = s.gifts[mon] = s.gifts[mon] || {};
        var x = { given: row.querySelector('[data-g=given]').checked, date: row.querySelector('[data-g=date]').value, method: row.querySelector('[data-g=method]').value, receiver: row.querySelector('[data-g=receiver]').value.trim(), at: nowIso() };
        if (x.given && !x.date) { x.date = todayStr(); row.querySelector('[data-g=date]').value = x.date; }
        if (!x.given && !x.date && !x.method && !x.receiver) delete g[it]; else g[it] = x;
        if (!Object.keys(g).length) delete s.gifts[mon];
        touch(s); persist(); toast(it + ' 기록을 저장했습니다');
      }
      row.querySelectorAll('[data-g]').forEach(function (x) { x.addEventListener('change', save); });
    });
  }
  /* 작물재배: 지도에서 필지를 눌러 지번을 찍음 */
  function startPickJibun(s) {
    setSheetMin(true);
    var bar = $('moveBar'); bar.hidden = false;
    $('moveTitle').textContent = dispName(s) + ' — 지도에서 필지를 누르세요 (여러 번 가능)';
    $('moveSave').textContent = '끝내기'; $('moveCancel').hidden = true;
    var busy = false;
    function onClick(e) {
      if (busy) return; busy = true;
      var la = +e.lngLat.lat.toFixed(7), lo = +e.lngLat.lng.toFixed(7);
      jibunAt(la, lo).then(function (r) {
        busy = false;
        if (!r) { toast('이 위치의 지번을 찾지 못했습니다'); return; }
        s.jibuns = s.jibuns || [];
        if (s.jibuns.some(function (j) { return j.jibun === r.jibun && j.addr === r.addr; })) { toast(r.jibun + '은(는) 이미 찍었습니다'); return; }
        s.jibuns.push({ jibun: r.jibun, addr: r.addr, lat: la, lng: lo, changes: [], at: nowIso() });
        touch(s); persist(); toast(r.jibun + ' 필지를 표시했습니다');
      });
    }
    map.on('click', onClick);
    function end() { map.off('click', onClick); bar.hidden = true; $('moveSave').textContent = '이 위치로 저장'; $('moveCancel').hidden = false; moving = null; }
    if (moving) moving.cancel();
    moving = { cancel: end };
    $('moveSave').onclick = function () { end(); openSite(s.id, { refresh: true }); };
  }
  function jibunAt(lat, lng) {
    if (!inKorea(lat, lng)) return Promise.resolve(null);
    return ensureKakao().then(function (ok) {
      if (!ok) return null;
      return new Promise(function (res) {
        try {
          new kakao.maps.services.Geocoder().coord2Address(lng, lat, function (r, st) {
            if (st !== kakao.maps.services.Status.OK || !r.length || !r[0].address) { res(null); return; }
            var a = r[0].address, j = (a.mountain_yn === 'Y' ? '산' : '') + a.main_address_no + (a.sub_address_no && a.sub_address_no !== '0' ? '-' + a.sub_address_no : '');
            res({ jibun: j, addr: a.address_name });
          });
        } catch (e) { res(null); }
      });
    });
  }
  function openVisitForm(s, done, day) {
    var body = openSheet('방문 기록(메모) · ' + dispName(s),
      '<label class="fld">방문 날짜</label><input type="date" class="inp" id="visitDate" value="' + (day || todayStr()) + '" max="' + todayStr() + '">' +
      '<label class="fld">결과</label><div class="vr-pick">' + VISIT_RESULTS.map(function (r, i) {
        return '<label class="vr-opt" style="--c:' + r[2] + '"><input type="radio" name="vres" value="' + r[0] + '"' + (i === 0 ? ' checked' : '') + '><span>' + r[1] + '</span></label>';
      }).join('') + '</div>' +
      '<label class="fld">메모 (선택)</label><textarea id="visitNote" placeholder="예: 현장 확인 완료, 다음 주 재방문"></textarea>' +
      '<div class="row"><button class="btn primary full" id="visitSave">방문 기록 저장</button></div>');
    body.querySelector('#visitSave').addEventListener('click', function () {
      var d = body.querySelector('#visitDate').value || todayStr(), r = (body.querySelector('input[name=vres]:checked') || {}).value || 'done';
      addVisitEvent(s.id, body.querySelector('#visitNote').value.trim(), d, r);
      toast('방문 기록을 저장했습니다 · 달력에 표시됩니다'); if (done) done(); else openSite(s.id);
    });
  }

  /* ───────── v3.9 답례품·수첩·달력 월별 조회 ───────── */
  function openGifts(o) {
    o = o || {};
    if (!o._tg) { loadTenarGifts().then(function () { o._tg = true; openGifts(o); }); return; }
    /* v4.0 기본 = 답례품 · 지급한 곳만 (수첩·달력은 주로 12월) · 작물재배는 답례품 없음 */
    var mon = o.mon || giftMonth || monthStr(), item = o.item != null ? o.item : '답례품', dsel = o.div != null ? o.div : '_mine', only = o.only != null ? o.only : 'given';
    var gtype = o.gtype != null ? o.gtype : '';   /* [v4.6] 업무 직접 선택 — "분야id/업무id" 조합키('' = 모든 업무) */
    var md = myDivs();
    function inDiv(id) { return dsel === '_mine' ? (!md.length || md.indexOf(id) >= 0) : (!dsel || id === dsel); }
    /* [v4.6] 업무 순서(농어업) — 업무 콤보·그룹 정렬 공용 */
    var AGRI_ORDER = ['livecost', 'farmcost', 'farmecon', 'prod', 'rice', 'livestock', 'grain', 'etc'];
    /* [v4.6] 현재 분야 범위의 업무만 유효 — 범위 밖 업무키는 무효화(모든 업무로) */
    var _scopeDivs = DIVISIONS.filter(function (d) { return inDiv(d.id); });
    var _validType = {};
    _scopeDivs.forEach(function (d) { d.types.forEach(function (t) { if (!(d.id === 'agri' && t.id === 'area')) _validType[d.id + '/' + t.id] = 1; }); });
    if (gtype && !_validType[gtype]) gtype = '';
    function inGType(s) { return !gtype || (s.division + '/' + s.type) === gtype; }
    var list = db.sites.filter(function (s) { return s.division && !isAreaSite(s) && inDiv(s.division) && inGType(s); });
    /* v8.9 농비·농가경제·축비는 한 사람이 한 곳: 대표 핀으로 보이고, 묶인 핀 가운데 하나라도 지급했으면 지급 */
    var fgs = farmGroups(list);
    list = list.filter(function (s) { var g = fgs.of[s.id]; return !g || g.rep === s; });
    var all = list.slice();
    var items = item ? [item] : GIFT_ITEMS;
    function rec(s, it) { var g = fgs.of[s.id], rs = (g ? [s].concat(g.list) : [s]).map(function (x) { return giftRec(x, mon, it); }).filter(Boolean); return rs.filter(function (x) { return x.given; })[0] || rs[0] || null; }
    if (only === 'given') list = list.filter(function (s) { return items.some(function (it) { var r = rec(s, it); return r && r.given; }); });
    if (only === 'not') list = list.filter(function (s) { return items.some(function (it) { var r = rec(s, it); return !(r && r.given); }); });
    var cnt = {};
    /* 업무 순서: 농어업과 = 축비·농비·농가경제·생산량·쌀값·가축·양곡·기타농업 → 나머지 업무, 다른 과는 정해진 순서. 고른 분야의 업무는 0곳이어도 모두 표시. [v4.6] 업무 콤보로 고른 업무가 있으면 그 업무만 */
    var groups = {}, gk = [];
    DIVISIONS.forEach(function (d) {
      if (!inDiv(d.id)) return;
      var ts = d.types.filter(function (t) { return !(d.id === 'agri' && t.id === 'area'); });
      if (d.id === 'agri') ts.sort(function (a, b) { var ia = AGRI_ORDER.indexOf(a.id), ib = AGRI_ORDER.indexOf(b.id); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
      ts.forEach(function (t) { var k = d.id + '/' + t.id; if (gtype && k !== gtype) return; groups[k] = { d: d, t: t, list: [], total: all.filter(function (s) { return s.division === d.id && s.type === t.id; }).length }; gk.push(k); });
    });
    sortByNo(list).forEach(function (s) { var k = s.division + '/' + s.type; if (groups[k]) groups[k].list.push(s); });
    /* v4.4 텐아르에만 있는 저장 핀(어디고로 아직 안 가져온 핀)의 답례품도 생산량에 함께 (텐아르 표시) */
    var have = {}; db.sites.forEach(function (s) { var f = tenarFavId(s); if (f) have[f] = 1; });
    if (groups['agri/prod']) TFAV.forEach(function (f) {
      if (!f || !f.id || have[f.id] || !TG[f.id]) return;
      var la = +(f.latitude != null ? f.latitude : f.lat), lo = +(f.longitude != null ? f.longitude : f.lng);
      var v = { id: 'tg:' + f.id, tenarOnly: true, lat: la, lng: lo, name: (f.crop ? f.crop + ' · ' : '') + (f.name || f.jibunAddress || '텐아르 핀'), emd: f.jibunAddress || '' };
      var any = items.some(function (it) { var r = ((TG[f.id] || {})[mon] || {})[it]; return r && r.given; });
      if (only === 'given' && !any) return;
      if (only === 'not' && items.every(function (it) { var r = ((TG[f.id] || {})[mon] || {})[it]; return r && r.given; })) return;
      groups['agri/prod'].list.push(v); groups['agri/prod'].total++;
      list.push(v);
    });
    function recAny(s, it) { return s.tenarOnly ? (((TG[s.id.slice(3)] || {})[mon] || {})[it] || null) : rec(s, it); }
    GIFT_ITEMS.forEach(function (it) { cnt[it] = list.filter(function (s) { var r = recAny(s, it); return r && r.given; }).length; });
    /* [v4.6] 업무 선택 콤보 옵션 — 현재 분야 범위의 업무들(여러 분야면 분야명 접두) */
    var _multiD = _scopeDivs.length > 1, _gtOpts = '';
    _scopeDivs.forEach(function (d) {
      var ts = d.types.filter(function (t) { return !(d.id === 'agri' && t.id === 'area'); });
      if (d.id === 'agri') ts.sort(function (a, b) { var ia = AGRI_ORDER.indexOf(a.id), ib = AGRI_ORDER.indexOf(b.id); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
      ts.forEach(function (t) { var k = d.id + '/' + t.id; _gtOpts += '<option value="' + k + '"' + (gtype === k ? ' selected' : '') + '>' + esc((_multiD ? d.short + ' · ' : '') + t.name) + '</option>'; });
    });
    var html = '<div class="gift-flt"><input type="month" class="inp" id="gfMon" value="' + mon + '">' +
      '<select class="inp" id="gfItem"><option value=""' + (item === '' ? ' selected' : '') + '>답례품·수첩·달력 모두</option>' + GIFT_ITEMS.map(function (it) { return '<option' + (it === item ? ' selected' : '') + '>' + it + '</option>'; }).join('') + '</select>' +
      '<select class="inp" id="gfDiv"><option value="_mine"' + (dsel === '_mine' ? ' selected' : '') + '>내 주요업무분야</option><option value=""' + (dsel === '' ? ' selected' : '') + '>모든 분야</option>' + DIVISIONS.map(function (d) { return '<option value="' + d.id + '"' + (dsel === d.id ? ' selected' : '') + '>' + esc(d.name) + '</option>'; }).join('') + '</select>' +
      '<select class="inp" id="gfType"><option value=""' + (gtype === '' ? ' selected' : '') + '>모든 업무</option>' + _gtOpts + '</select>' +
      '<select class="inp" id="gfOnly"><option value=""' + (only === '' ? ' selected' : '') + '>전체 조사구</option><option value="given"' + (only === 'given' ? ' selected' : '') + '>지급한 곳만</option><option value="not"' + (only === 'not' ? ' selected' : '') + '>아직 안 준 곳만</option></select></div>' +
      '<div class="gift-sum">' + mon.replace('-', '년 ') + '월 · 조사구 ' + list.length + '곳 · ' + GIFT_ITEMS.map(function (it) { return it + ' <b>' + cnt[it] + '</b>'; }).join(' · ') + '</div>';
    gk.forEach(function (k) {
      var G = groups[k], multi = dsel !== 'agri' && gk.some(function (x) { return groups[x].d !== G.d; });
      html += '<details class="tr l1"' + (G.list.length ? ' open' : '') + '><summary>' + esc((multi ? G.d.short + ' · ' : '') + G.t.name) + ' <em>' + G.list.length + (only ? '/' + G.total : '') + '</em></summary>' +
        (!G.list.length ? '<p class="muted" style="margin:4px 0 8px 14px">' + (G.total ? (only === 'given' ? '지급한 곳이 없습니다' : only === 'not' ? '모두 지급했습니다' : '') + ' (조사구 ' + G.total + '곳)' : '조사구가 없습니다') + '</p></details>' : '') +
        (!G.list.length ? '' : '<table class="gift-tb"><tr><th>조사구</th>' + items.map(function (it) { return '<th>' + it + '</th>'; }).join('') + '</tr>' +
        G.list.map(function (s) {
          if (s.tenarOnly) return '<tr data-tg="' + s.id + '"><td><b>' + esc(s.name) + ' <span class="chip tg">텐아르</span></b><small>' + esc(s.emd) + '</small></td>' + items.map(function (it) {
            var r = recAny(s, it);
            return r && r.given ? '<td class="ok">✓ ' + esc((r.date || '').slice(5).replace('-', '.')) + '<small>' + esc([r.method, r.receiver].filter(Boolean).join(' · ')) + '</small></td>' : '<td class="no">–</td>';
          }).join('') + '</tr>';
          return '<tr data-gs="' + s.id + '"><td><b>' + esc(isAreaSite(s) ? floorJosagu(s) + (noOf(s) ? ' #' + noOf(s) : '') : nameOf(s)) + (fgs.of[s.id] && fgs.of[s.id].list.length > 1 ? ' <span class="chip">' + fgs.of[s.id].list.length + '건</span>' : '') + '</b><small>' + esc(emdOf(s)) + '</small></td>' + items.map(function (it) {
            var r = rec(s, it);
            return r && r.given ? '<td class="ok">✓ ' + esc((r.date || '').slice(5).replace('-', '.')) + (r.tenar ? ' <span class="chip tg">텐아르</span>' : '') + '<small>' + esc([r.method, r.receiver].filter(Boolean).join(' · ')) + '</small></td>' : '<td class="no">–</td>';
          }).join('') + '</tr>';
        }).join('') + '</table></details>');
    });
    html += '<p class="muted">한 번 누르면 그 위치로 이동, 한 번 더 누르면 조사구 카드가 열립니다. 지급 기록은 조사구 카드 아래 「🎁 답례품·수첩·달력」에서 넣습니다.<br>「텐아르」 표시 = 텐아르 지도에서 기록한 답례품(같은 휴대폰·같은 브라우저일 때 함께 보임). 텐아르에만 있는 핀은 텐아르 지도에서 고칩니다.</p>';
    var body = openSheet('🎁 답례품·수첩·달력 · beta', html);
    function re() { openGifts({ mon: body.querySelector('#gfMon').value || mon, item: body.querySelector('#gfItem').value, div: body.querySelector('#gfDiv').value, gtype: body.querySelector('#gfType').value, only: body.querySelector('#gfOnly').value }); }
    ['#gfMon', '#gfItem', '#gfDiv', '#gfType', '#gfOnly'].forEach(function (q) { body.querySelector(q).addEventListener('change', re); });
    body.querySelectorAll('[data-gs]').forEach(function (tr) {
      tr.addEventListener('click', function () {
        var s = findSite(tr.getAttribute('data-gs')); if (!s) return;
        giftMonth = body.querySelector('#gfMon').value || mon;
        if (tr.classList.contains('sel')) { openSite(s.id); return; }   /* v4.4 한 번 더 누르면 카드 */
        if (!markers[s.id]) { activeDiv = null; mapFilter = null; renderMarkers(); renderDivBtns(); }
        flyToVisible(s, map.getZoom()); blinkPin(s.id);
        body.querySelectorAll('tr.sel').forEach(function (x) { x.classList.remove('sel'); }); tr.classList.add('sel');
      });
    });
    body.querySelectorAll('[data-tg]').forEach(function (tr) {
      tr.addEventListener('click', function () {
        var v = list.filter(function (x) { return x.id === tr.getAttribute('data-tg'); })[0]; if (!v || !isFinite(v.lat)) return;
        body.querySelectorAll('tr.sel').forEach(function (x) { x.classList.remove('sel'); }); tr.classList.add('sel');
        flyToVisible(v, map.getZoom()); toast('텐아르 지도에만 있는 핀입니다');
      });
    });
  }
  setTimeout(function () { loadTenarGifts(); }, 1500);   /* v4.4 카드 답례품 칸에도 텐아르 기록을 보이게 미리 읽음 */
  $('btnGift').addEventListener('click', function () { if (!db.profile) { openProfile(true); return; } openGifts(); });

  /* ───────── 길찾기 (외부 앱) ───────── */
  function openAppOrWeb(appUrl, webUrl) {
    var t = Date.now(), done = false;
    function stop() { done = true; }
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); }, { once: true });
    window.addEventListener('pagehide', stop, { once: true });
    var isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (!isMobile) { window.open(webUrl, '_blank', 'noopener'); return; }
    location.href = appUrl;
    setTimeout(function () { if (done || document.hidden || Date.now() - t > 3000) return; window.open(webUrl, '_blank', 'noopener'); }, 1400);
  }
  function openNav(name, lat, lng) {
    var n = encodeURIComponent(name || '목적지');
    var apps = [
      ['네이버 지도', 'nmap://route/car?dlat=' + lat + '&dlng=' + lng + '&dname=' + n + '&appname=odigo', 'https://map.naver.com/p/search/' + n],
      ['카카오맵', 'kakaomap://route?ep=' + lat + ',' + lng + '&by=CAR', 'https://map.kakao.com/link/to/' + n + ',' + lat + ',' + lng],
      ['T맵', 'tmap://route?goalname=' + n + '&goalx=' + lng + '&goaly=' + lat, 'https://tmap.life/route?goalx=' + lng + '&goaly=' + lat]
    ], ab = !inKorea(+lat, +lng);
    if (ab) apps = [['구글 지도']];   /* v9.6 */
    var body = openSheet('🚗 길찾기 · ' + (name || '목적지'),
      '<div class="row"><button class="btn primary full" id="navOdigo">🧭 어디고 지도로 길찾기 (조사구 핀 함께 보기)</button></div>' +
      '<p class="muted">또는 외부 지도 앱으로 길찾기를 엽니다.</p>' +
      apps.map(function (a, i) { return '<div class="row"><button class="btn full" data-i="' + i + '">' + a[0] + '</button></div>'; }).join(''));
    body.querySelectorAll('[data-i]').forEach(function (b) {
      b.addEventListener('click', function () { var a = apps[+b.getAttribute('data-i')]; addDest({ name: name, lat: +lat, lng: +lng }); closeSheet(); if (ab) openGoogle('dir', lat, lng); else openAppOrWeb(a[1], a[2]); });
    });
    body.querySelector('#navOdigo').addEventListener('click', function () { if (window.OdigoNav) OdigoNav.open({ end: { name: name || '목적지', lat: +lat, lng: +lng } }); else toast('길찾기 기능을 불러오지 못했습니다'); });
  }

  /* ───────── 카카오 SDK (장소·주소 검색, 좌표→주소·지역) ───────── */
  var kakaoP = null;
  function ensureKakao() {
    if (kakaoP) return kakaoP;
    kakaoP = new Promise(function (resolve) {
      if (window.kakao && kakao.maps && kakao.maps.services) { resolve(true); return; }
      var done = false, s = document.createElement('script');
      var to = setTimeout(function () { if (!done) { done = true; resolve(false); } }, 8000);
      s.src = 'https://dapi.kakao.com/v2/maps/sdk.js?autoload=false&libraries=services&appkey=' + encodeURIComponent(KAKAO_JS_KEY);
      s.onload = function () {
        try { kakao.maps.load(function () { if (!done) { done = true; clearTimeout(to); resolve(!!(kakao.maps && kakao.maps.services)); } }); }
        catch (e) { if (!done) { done = true; clearTimeout(to); resolve(false); } }
      };
      s.onerror = function () { if (!done) { done = true; clearTimeout(to); resolve(false); } };
      document.head.appendChild(s);
    }).then(function (ok) { if (!ok) kakaoP = null; return ok; });
    return kakaoP;
  }
  /* v9.6 해외를 보고 있으면 해외 결과 먼저, 우리나라를 보고 있으면 카카오에 없을 때만 해외 검색 */
  function kakaoSearch(q, live) {
    if (centerAbroad()) return Promise.all([photonSearch(q), kakaoSearchKr(q).catch(function () { return null; })]).then(function (x) { return x[0] || x[1] ? (x[0] || []).slice(0, 10).concat(x[1] || []) : null; });
    return kakaoSearchKr(q).then(function (l) { return live || l && l.length ? l : photonSearch(q).then(function (f) { return f && f.length ? f : l; }); });
  }
  function kakaoSearchKr(q) {
    return ensureKakao().then(function (ok) {
      if (!ok) return null;
      var c = map.getCenter();
      var pl = new Promise(function (res) {
        try {
          new kakao.maps.services.Places().keywordSearch(q, function (r, st) {
            res(st === kakao.maps.services.Status.OK ? r.map(function (x) {
              return { kind: '장소', name: x.place_name, addr: x.road_address_name || x.address_name, jibun: x.road_address_name ? x.address_name : '', tel: x.phone || '', lat: +x.y, lng: +x.x };
            }) : []);
          }, { location: new kakao.maps.LatLng(c.lat, c.lng), sort: kakao.maps.services.SortBy.ACCURACY });
        } catch (e) { res([]); }
      });
      var addrs = new Promise(function (res) {
        try {
          new kakao.maps.services.Geocoder().addressSearch(q, function (r, st) {
            res(st === kakao.maps.services.Status.OK ? r.map(function (x) {
              var road = x.road_address && x.road_address.address_name, jibun = x.address && x.address.address_name;
              return { kind: '주소', name: x.address_name, addr: road && jibun && road !== jibun ? (road + ' · ' + jibun) : (road || jibun || ''), lat: +x.y, lng: +x.x };
            }) : []);
          }, { size: 30 });
        } catch (e) { res([]); }
      });
      return Promise.all([addrs, pl]).then(function (a) {
        /* [v4.6] 가까운 순 정렬 — 같은 지번/도로명이 여러 시군에 있을 때(예: 평천리 992 = 태안읍·공성면)
           지도 중심에서 가까운 곳부터 보이게. 주소·장소 각각 거리순(주소 먼저). 검색·길찾기(nav) 공통. */
        function d2(x) { var dx = (x.lng - c.lng) * Math.cos(c.lat * Math.PI / 180), dy = x.lat - c.lat; return dx * dx + dy * dy; }
        var byDist = function (p, q) { return d2(p) - d2(q); };
        return a[0].slice().sort(byDist).concat(a[1].slice().sort(byDist));
      });
    });
  }
  /* 좌표 → 행정동(H) 1·2단계 (범죄 통계 시군구 연결용 — 조사구 분류는 법정동 B를 씀) */
  function regionOf(lat, lng) {
    if (!inKorea(lat, lng)) return Promise.resolve(null);
    return ensureKakao().then(function (ok) {
      if (!ok) return null;
      return new Promise(function (res) {
        try {
          new kakao.maps.services.Geocoder().coord2RegionCode(lng, lat, function (r, st) {
            if (st !== kakao.maps.services.Status.OK || !r.length) { res(null); return; }
            var h = r.filter(function (x) { return x.region_type === 'H'; })[0] || r[0];
            res({ r1: h.region_1depth_name, r2: h.region_2depth_name });
          });
        } catch (e) { res(null); }
      });
    });
  }
  /* v5.7 좌표 → 도로명·지번·우편번호·건물명 (롱프레스 팝업·위치정보 창) */
  function addrDetail(lat, lng) {
    if (!inKorea(lat, lng)) return photonAt(lat, lng).then(function (p) { return p ? { road: phAddr(p), jibun: '', zip: p.postcode || '', bldg: p.name || '' } : null; });
    return ensureKakao().then(function (ok) {
      if (!ok) return null;
      return new Promise(function (res) {
        try {
          new kakao.maps.services.Geocoder().coord2Address(lng, lat, function (r, st) {
            if (st !== kakao.maps.services.Status.OK || !r.length) { res(null); return; }
            var ra = r[0].road_address, ja = r[0].address;
            res({ road: ra ? ra.address_name : '', jibun: ja ? ja.address_name : '', zip: ra && ra.zone_no || '', bldg: ra && ra.building_name || '' });
          });
        } catch (e) { res(null); }
      });
    }).catch(function () { return null; });
  }
  function reverseGeocode(lat, lng) {
    if (!inKorea(lat, lng)) return photonAt(lat, lng).then(function (p) { return p ? phAddr(p) : ''; });
    return ensureKakao().then(function (ok) {
      if (!ok) return '';
      return new Promise(function (res) {
        try {
          new kakao.maps.services.Geocoder().coord2Address(lng, lat, function (r, st) {
            if (st !== kakao.maps.services.Status.OK || !r.length) { res(''); return; }
            res((r[0].road_address && r[0].road_address.address_name) || (r[0].address && r[0].address.address_name) || '');
          });
        } catch (e) { res(''); }
      });
    });
  }

  /* ───────── 검색 (내 조사구 먼저) ───────── */
  var tempMarker = null, tempPopup = null, tempTarget = null;
  function clearTemp() {
    tempTarget = null;
    if (tempPopup) { var p = tempPopup; tempPopup = null; p.remove(); }
    if (tempMarker) { tempMarker.remove(); tempMarker = null; }
  }
  function hideResults() { $('searchResults').hidden = true; document.body.classList.remove('sr-open'); }
  /* v5.1 내 조사구 찾기: 이름·주소·메모·업무·조사구번호·층·농장명·축종·작물·지역 + 연락처 이름 + 전화번호(뒷자리 등 숫자 일부)
     검색 글자는 기기 안에서만 비교(풀린 메모리 자료) — 평문 색인을 따로 만들지 않음 */
  function digitsOf(x) { return String(x || '').replace(/\D/g, ''); }
  function siteText(s) {
    return [s.name, s.addr, s.memo, siteLabel(s), s.josaguNo, s.kind, s.farmName, s.species, s.crop, floorJosagu(s), s.no ? '#' + s.no : '',
      s.region ? [s.region.sigungu, s.region.emd, s.region.ri].join(' ') : '',
      (s.contacts || []).map(function (c) { return [c.name, c.rank, c.relation].join(' '); }).join(' ')].join(' ').toLowerCase();
  }
  function localSearch(q, max) {
    var k = q.toLowerCase().trim(), dq = digitsOf(q), phoneQ = dq.length >= 3 && /^[\d\s\-]+$/.test(q.trim());
    return db.sites.filter(function (s) {
      if (siteText(s).indexOf(k) >= 0) return true;
      if (phoneQ) return (s.contacts || []).some(function (c) { return [c.mobile, c.office, c.home].some(function (t) { return t && digitsOf(t).indexOf(dq) >= 0; }); }) || digitsOf(s.phone).indexOf(dq) >= 0 && !!s.phone;
      return false;
    }).slice(0, max || 8);
  }
  /* 연락처로 찾은 검색어(전화번호 숫자, 내 연락처 이름)는 카카오 장소 검색으로 보내지 않음 */
  function privateQuery(q) {
    var t = q.trim(), d = digitsOf(t);
    if (d.length >= 3 && /^[\d\s\-]+$/.test(t)) return true;
    var k = t.toLowerCase();
    return db.sites.some(function (s) { return (s.contacts || []).some(function (c) { return c.name && c.name.toLowerCase() === k; }); });
  }
  /* v6.7 입력하는 동안 아래로 추천 목록(0.35초 쉬면 검색) · 끝의 ✕로 지우기 */
  var srSeq = 0, srTimer = null;
  function hl(t, q) { t = esc(t); var k = esc(q.trim()); if (!k) return t; var i = t.toLowerCase().indexOf(k.toLowerCase()); return i < 0 ? t : t.slice(0, i) + '<mark>' + t.slice(i, i + k.length) + '</mark>' + t.slice(i + k.length); }
  /* ───────── v8.8 최근 검색 · 최근 목적지 (이 기기에만) ─────────
     저장 형태: 내 조사구 = { sid } 만(이름·주소·좌표는 암호화된 자료에서 그때 읽음), 카카오 장소 = { n, a, k, la, lo }, 검색어 = { q }
     연락처·농장명·메모·조사구 이름에 걸리는 검색어는 저장하지 않음(평문으로 남기지 않기) */
  var RC = { s: 'odigo_recentSearch', d: 'odigo_recentDest' }, RC_MAX = { s: 15, d: 10 };
  function rcKey(x) { return x.sid ? 's:' + x.sid : x.q ? 'q:' + x.q.toLowerCase() : 'p:' + (+x.la).toFixed(4) + ',' + (+x.lo).toFixed(4); }
  function rcAll(t) { var l = loadJSON(RC[t], []); return Array.isArray(l) ? l.filter(function (x) { return x && (x.sid || x.q || isFinite(x.la) && isFinite(x.lo)); }) : []; }
  function rcAdd(t, x, drop) {
    var k = rcKey(x);
    saveJSON(RC[t], [x].concat(rcAll(t).filter(function (y) { return rcKey(y) !== k && !(drop && y.q && y.q.toLowerCase() === drop.toLowerCase()); })).slice(0, RC_MAX[t]));
  }
  function rcDel(t, k) { saveJSON(RC[t], k == null ? [] : rcAll(t).filter(function (y) { return rcKey(y) !== k; })); }
  /* 화면에 보일 모양으로: 지운 조사구는 뺌 */
  function rcView(t) {
    return rcAll(t).map(function (x) {
      if (x.q) return { key: rcKey(x), q: x.q, name: x.q, addr: '' };
      if (!x.sid) return { key: rcKey(x), kind: x.k || '', name: x.n || '고른 위치', addr: x.a || '', lat: +x.la, lng: +x.lo };
      var s = findSite(x.sid); return s && isFinite(s.lat) ? { key: rcKey(x), site: s, kind: '내 조사구', name: dispName(s), addr: s.addr || '', lat: s.lat, lng: s.lng } : null;
    }).filter(Boolean);
  }
  function rcSensitive(q) {
    if (privateQuery(q)) return true;
    var k = q.toLowerCase();
    return db.sites.some(function (s) {
      if ((s.contacts || []).some(function (c) { var n = String(c.name || '').trim().toLowerCase(); return n && (n.indexOf(k) >= 0 || k.indexOf(n) >= 0); })) return true;
      return String(s.addr || '').toLowerCase().indexOf(k) < 0 && [s.name, s.farmName, s.memo].join(' ').toLowerCase().indexOf(k) >= 0;
    });
  }
  function addDest(p) {
    if (!p || p.cur || !isFinite(p.lat) || !isFinite(p.lng)) return;
    var near = db.sites.filter(function (s) { return isFinite(s.lat) && Math.abs(s.lat - p.lat) < 1e-5 && Math.abs(s.lng - p.lng) < 1e-5; });
    var s = near.filter(function (x) { return dispName(x) === p.name; })[0] || near[0];
    rcAdd('d', s ? { sid: s.id } : { n: p.name || '고른 위치', la: +(+p.lat).toFixed(6), lo: +(+p.lng).toFixed(6) });
  }
  function showRecent() {
    var box = $('searchResults'), l = rcView('s');
    srSeq++; clearTimeout(srTimer);
    if (!l.length) { hideResults(); return; }
    box.innerHTML = '<div class="sr-live rc-head"><span>🕘 최근 검색</span><button type="button" data-rcall>모두 지우기</button></div>' + l.map(function (x, i) {
      return '<div class="rc-row"><button type="button" class="sr-item" data-rc="' + i + '"><b>' + (x.q ? '🔍 ' : '<span class="sr-kind"' + (x.site ? ' style="background:' + siteColor(x.site) + '"' : '') + '>' + esc(x.kind || '장소') + '</span>') + esc(x.name) + '</b>' + (x.addr ? '<span>' + esc(x.addr) + '</span>' : '') + '</button>' +
        '<button type="button" class="rc-x" data-rx="' + i + '" aria-label="' + esc(x.name) + ' 지우기">✕</button></div>';
    }).join('');
    box.scrollTop = 0; box.hidden = false; document.body.classList.add('sr-open');
    box.querySelector('[data-rcall]').addEventListener('click', function () { rcDel('s'); hideResults(); toast('최근 검색을 모두 지웠습니다'); });
    box.querySelectorAll('[data-rx]').forEach(function (b) { b.addEventListener('click', function () { rcDel('s', l[+b.getAttribute('data-rx')].key); showRecent(); }); });
    box.querySelectorAll('[data-rc]').forEach(function (b) {
      b.addEventListener('click', function () {
        var x = l[+b.getAttribute('data-rc')]; $('searchInput').blur();
        if (x.q) { $('searchInput').value = x.q; $('searchClear').hidden = false; rcAdd('s', { q: x.q }); runSearch(x.q, false); return; }
        hideResults();
        if (x.site) { goFound(x.site); return; }
        rcAdd('s', { n: x.name, a: x.addr, k: x.kind, la: x.lat, lo: x.lng });
        showCandidate({ kind: x.kind, name: x.name, addr: x.addr, lat: x.lat, lng: x.lng });
      });
    });
  }
  function goFound(s, q) {
    rcAdd('s', { sid: s.id }, q);
    map.flyTo({ center: [s.lng, s.lat], zoom: Math.max(map.getZoom(), 16) }); openSite(s.id);
  }
  /* 검색창을 누르면 최근 검색. 글자를 치면 바로 검색(아래 input) */
  $('searchInput').addEventListener('focus', function () { if ($('searchResults').hidden) showRecent(); });
  $('searchInput').addEventListener('click', function () { if ($('searchResults').hidden) showRecent(); });
  document.addEventListener('pointerdown', function (e) { if (!$('searchResults').hidden && !e.target.closest('#searchResults, #searchForm')) hideResults(); }, true);
  $('searchInput').addEventListener('input', function () {
    var q = $('searchInput').value.trim();
    $('searchClear').hidden = !$('searchInput').value;
    clearTimeout(srTimer);
    if (!q) { showRecent(); return; }
    if (q.length < 2) { srSeq++; hideResults(); return; }
    srTimer = setTimeout(function () { runSearch(q, true); }, 350);
  });
  $('searchClear').addEventListener('click', function () {
    srSeq++; clearTimeout(srTimer);
    $('searchInput').value = ''; $('searchClear').hidden = true;
    $('searchInput').focus(); showRecent();
  });
  $('searchForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var q = $('searchInput').value.trim();
    if (!q) return;
    clearTimeout(srTimer);
    $('searchInput').blur();
    if (!rcSensitive(q)) rcAdd('s', { q: q });
    runSearch(q, false);
  });
  function runSearch(q, live) {
    var seq = ++srSeq;
    var box = $('searchResults');
    box.hidden = false; document.body.classList.add('sr-open');
    var mine = localSearch(q, live ? 4 : 8);
    var mineHtml = mine.map(function (s) {
      return '<button class="sr-item" data-sid="' + s.id + '"><b><span class="sr-kind" style="background:' + siteColor(s) + '">내 조사구</span>' + hl(s.name, q) + '</b><span>' + esc(siteLabel(s)) + ' · ' + esc(s.addr) + '</span></button>';
    }).join('');
    if (live) mineHtml = '<div class="sr-live">추천 · 누르면 이동 · 엔터 = 전체 결과</div>' + mineHtml;
    box.innerHTML = mineHtml + '<div class="sr-empty">검색 중…</div>';
    function bindMine() {
      box.querySelectorAll('[data-sid]').forEach(function (b) {
        b.addEventListener('click', function () { hideResults(); $('searchInput').blur(); var s = findSite(b.getAttribute('data-sid')); if (!s) return; goFound(s, q); });
      });
    }
    bindMine();
    (privateQuery(q) ? Promise.resolve([]) : kakaoSearch(q, live)).then(function (list) {
      if (seq !== srSeq) return;   /* 그 사이 글자를 더 쳤으면 버림 */
      var h = mineHtml;
      if (list === null) h += '<div class="sr-empty">검색 서비스에 연결하지 못했습니다. 인터넷 연결을 확인하거나 지도를 길게 눌러 위치를 직접 저장하세요.</div>';
      else if (!list.length) h += mine.length ? '' : '<div class="sr-empty">「' + esc(q) + '」 검색 결과가 없습니다. 해외 장소는 영어나 현지 이름으로 찾으세요.</div>';
      else h += list.slice(0, live ? 8 : 15).map(function (r, i) {
        return '<button class="sr-item" data-i="' + i + '"><b><span class="sr-kind">' + r.kind + '</span>' + hl(r.name, q) + '</b><span>' + esc(r.addr) + '</span></button>';
      }).join('');
      box.innerHTML = h;
      bindMine();
      box.querySelectorAll('[data-i]').forEach(function (b) {
        b.addEventListener('click', function () { hideResults(); $('searchInput').blur(); var r = list[+b.getAttribute('data-i')]; rcAdd('s', { n: r.name, a: r.addr, k: r.kind, la: r.lat, lo: r.lng }, q); showCandidate(r); });
      });
    });
  }
  map.on('click', function () { hideResults(); });
  map.on('touchstart', function () { hideResults(); });
  /* v4.5 검색창 옆 🧭: 고른 위치(검색 결과·지도에서 고른 곳)가 있으면 그곳으로, 검색어만 있으면 그 검색어로 도착지 찾기, 둘 다 없으면 길찾기 창 */
  function searchPlaces(q) {
    var mine = localSearch(q).map(function (x) { return { kind: '내 조사구', name: dispName(x), addr: x.addr || '', lat: x.lat, lng: x.lng }; });
    return (privateQuery(q) ? Promise.resolve([]) : kakaoSearch(q)).then(function (list) { return mine.concat((list || []).map(function (r) { return { kind: r.kind, name: r.name, addr: r.addr, lat: r.lat, lng: r.lng }; })); }, function () { return mine; });
  }
  $('btnRoute').addEventListener('click', function () {
    if (!window.OdigoNav) { toast('길찾기 기능을 불러오지 못했습니다'); return; }
    hideResults();
    var q = $('searchInput').value.trim();
    if (tempTarget) { var t = tempTarget; OdigoNav.open({ end: { name: t.name || t.addr || '고른 위치', lat: t.lat, lng: t.lng } }); return; }
    if (q) { OdigoNav.open({ searchQ: q }); return; }
    OdigoNav.open();
  });

  /* 검색 결과·지도에서 고른 위치를 임시 핀으로 보여 주고 등록 버튼 제공 */
  function showCandidate(r, noFly) {
    clearTemp();
    var el = document.createElement('div'); el.className = 'pin-wrap'; el.innerHTML = '<div class="pin temp"><i>+</i></div>';
    tempMarker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([r.lng, r.lat]).addTo(map);
    if (!noFly) map.flyTo({ center: [r.lng, r.lat], zoom: Math.max(map.getZoom(), 16) });
    var wrap = document.createElement('div');
    wrap.innerHTML = '<div class="pop-h"><b>' + esc(r.name) + '</b> <span class="cpw">' + copyBtn(r.addr) + '</span></div>' +
      '<div class="pop-addr">' + esc(r.jibun && r.jibun !== r.addr ? '지번 ' + r.jibun : (r.addr ? '' : r.lat.toFixed(5) + ', ' + r.lng.toFixed(5) + ' · 주소 확인 중…')) + '</div>' +
      '<div class="pop-apps">' + mapAppBtns(r.name, r.lat, r.lng) + '<button type="button" class="ma-i" data-info' + (inKorea(r.lat, r.lng) ? '' : ' hidden') + '>ⓘ 위치정보</button><button type="button" class="ma-i" data-wx>🌤 날씨</button><button type="button" class="ma-i" data-rv' + (inKorea(r.lat, r.lng) ? '' : ' hidden') + '>👀 거리뷰</button></div>' +
      '<div class="pop-2"><button class="btn primary" data-s>조사구 등록</button><button class="btn" data-nav>🚗 길찾기</button></div>' +
      '<button class="btn sf-go full" data-sf style="margin-top:6px">🚨 이 위치 보내기</button>';
    var pop = new maplibregl.Popup({ offset: 40, closeButton: true, closeOnClick: false, maxWidth: '280px' })
      .setLngLat([r.lng, r.lat]).setDOMContent(wrap).addTo(map);
    tempPopup = pop;
    pop.on('close', function () { if (tempPopup === pop) { tempPopup = null; clearTemp(); } });
    wrap.querySelector('[data-s]').addEventListener('click', function () {
      if (!db.profile) { openProfile(true); return; }
      openSiteForm(r, null);
    });
    wrap.querySelector('[data-nav]').addEventListener('click', function () { openNav(r.addr || r.name, r.lat, r.lng); });
    wrap.querySelector('[data-info]').addEventListener('click', function () {
      if (window.OdigoPlaceInfo) OdigoPlaceInfo.open({ name: r.kind === '장소' ? r.name : '', lat: r.lat, lng: r.lng }); else toast('위치정보 기능을 불러오지 못했습니다');
    });   /* v4.5 어디고 지도·네이버·카카오·T맵 */
    /* v9.2 브이월드 지도에서 길게 누른 곳의 거리뷰 바로 열기 */
    wrap.querySelector('[data-rv]').addEventListener('click', function () { if (window.OdigoPreview) OdigoPreview.openStreet({ name: r.name, lat: r.lat, lng: r.lng }); });
    wrap.querySelector('[data-wx]').addEventListener('click', function () { if (window.OdigoWeather) OdigoWeather.openAt(r.lat, r.lng, r.kind === '장소' ? r.name : (r.addr || '고른 위치')); });
    wrap.querySelector('[data-sf]').addEventListener('click', function () {
      if (!db.profile) { openProfile(true); return; }
      openSafety({ name: r.kind === '장소' ? r.name : '지도에서 선택한 위치', addr: r.addr, lat: r.lat, lng: r.lng });
    });
    tempTarget = r;
    return wrap;
  }

  /* 지도 길게 누르기(모바일) / 오른쪽 클릭(PC) → 이 위치 등록 */
  var pressTimer = null, pressPt = null;
  function startPress(e) {
    if (e.originalEvent && e.originalEvent.touches && e.originalEvent.touches.length > 1) return;
    pressPt = e.point; clearTimeout(pressTimer);
    pressTimer = setTimeout(function () { pickPoint(e.lngLat); }, 600);
  }
  function cancelPress(e) {
    if (!pressPt) return;
    if (e && e.point && Math.hypot(e.point.x - pressPt.x, e.point.y - pressPt.y) < 8) return;
    clearTimeout(pressTimer); pressPt = null;
  }
  map.on('touchstart', startPress);
  map.on('touchmove', cancelPress);
  map.on('touchend', function () { clearTimeout(pressTimer); pressPt = null; });
  map.on('dragstart', function () { clearTimeout(pressTimer); pressPt = null; });
  map.on('contextmenu', function (e) { pickPoint(e.lngLat); });
  var lastPickAt = 0;
  function pickPoint(ll) {
    if (Date.now() - lastPickAt < 1000) return;
    lastPickAt = Date.now();
    hideResults();
    var r = { kind: '위치', name: '선택한 위치', addr: '', lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6) };
    var wrap = showCandidate(r, true);
    addrDetail(r.lat, r.lng).then(function (d) {
      if (tempMarker == null) return;
      var b = wrap.querySelector('b'), ad = wrap.querySelector('.pop-addr');
      var a = d && (d.road || d.jibun);
      if (!a) { if (ad) ad.textContent = r.lat.toFixed(5) + ', ' + r.lng.toFixed(5); return; }
      r.addr = a; r.name = a; r.jibun = d.road ? d.jibun : '';
      if (b) b.textContent = a;
      var cw = wrap.querySelector('.cpw'); if (cw) cw.innerHTML = copyBtn(a);
      if (ad) ad.textContent = r.jibun ? '지번 ' + r.jibun : '';   /* v5.7 도로명 아래 지번 */
    });
  }

  /* ───────── 내 위치 ───────── */
  /* ───────── 내 위치 — 텐아르 TLoc(map_libre v195)과 같은 방식 ─────────
     ① 현재 위치: 위치 추적 시작, 첫 위치에서 확대·북쪽 정렬, 4m 이상 움직이면 따라감. 방향 부채꼴은 폰 방향대로 돎(지도는 북쪽 고정)
     ② 방향 추적: 지도가 진행 방향(폰 방향)으로 회전 (8° 넘게 바뀔 때만, 부드럽게)
     ③ 해제: 추적 끄고 핀 지우고 북쪽 정렬
     손으로 지도를 끌면 따라가기만 멈춤(핀·방향 표시는 유지, 버튼 다시 누르면 ①부터) */
  var locMode = 'off', locWatch = null, orientOn = false, meMarker = null, meEl = null, accEl = null;
  var lastPos = null, heading = null, pendingCenter = false, lastFixTs = 0, progMove = false;
  var targetBearing = null, bearingRAF = null, oPending = null, oTimer = null, oLast = 0, mapBearTarget = null;
  var HEAD_TH = 2, MAP_ROT_DB = 8, FOCUS_ZOOM = 17;
  function distM(a1, o1, a2, o2) { var R = 6371000, dA = (a2 - a1) * Math.PI / 180, dO = (o2 - o1) * Math.PI / 180, x = Math.sin(dA / 2) * Math.sin(dA / 2) + Math.cos(a1 * Math.PI / 180) * Math.cos(a2 * Math.PI / 180) * Math.sin(dO / 2) * Math.sin(dO / 2); return 2 * R * Math.asin(Math.min(1, Math.sqrt(x))); }
  function ensureMe() {
    if (meMarker) return;
    meEl = document.createElement('div'); meEl.className = 'tloc-marker';
    meEl.innerHTML = '<div class="tloc-acc"></div><div class="tloc-fan"></div><div class="tloc-arrow"></div><div class="tloc-dot"></div>';
    accEl = meEl.querySelector('.tloc-acc');
    meMarker = new maplibregl.Marker({ element: meEl, rotationAlignment: 'map', pitchAlignment: 'map', anchor: 'center' });
  }
  function updateAcc() {
    if (!accEl || !lastPos) return;
    var acc = isFinite(lastPos.acc) ? lastPos.acc : 0;
    if (acc <= 0) { accEl.style.width = accEl.style.height = '0px'; return; }
    var mpp = 156543.03392 * Math.cos(lastPos.lat * Math.PI / 180) / Math.pow(2, map.getZoom() + 1);   /* MapLibre 512px 타일 기준 */
    var r = Math.max(14, Math.min(300, acc / mpp));
    accEl.style.width = accEl.style.height = (r * 2) + 'px';
  }
  map.on('zoom', updateAcc);
  function applyHeading() {
    if (!meMarker) return;
    if (heading == null) { meEl.classList.remove('has-heading'); meMarker.setRotation(0); return; }
    meEl.classList.add('has-heading'); meMarker.setRotation(heading);   /* 지도가 돌아도 실제 방향 유지 */
  }
  function animateBearing() {
    if (targetBearing == null) { bearingRAF = null; return; }
    var cur = map.getBearing(), d = ((targetBearing - cur + 540) % 360) - 180;
    if (Math.abs(d) < 0.5) { setBear(targetBearing); bearingRAF = null; return; }
    setBear(cur + d * 0.25);
    bearingRAF = requestAnimationFrame(animateBearing);
  }
  function setBear(b) { progMove = true; try { map.setBearing(b); } catch (e) {} progMove = false; }
  function rotateTo(h) { targetBearing = h; if (!bearingRAF) bearingRAF = requestAnimationFrame(animateBearing); }
  function ensureNorth() { if (Math.abs(map.getBearing()) > 0.1) rotateTo(0); }
  function recenter() {
    if (!lastPos) return;
    progMove = true;
    try { map.easeTo({ center: [lastPos.lng, lastPos.lat], duration: 350, essential: true }); } catch (e) {}
    setTimeout(function () { progMove = false; }, 460);
  }
  function gpsBadge() {
    var el = $('gpsStatus'); if (!el) return;
    if (locMode === 'off' && !meMarker) { el.hidden = true; return; }
    var stale = !lastFixTs || Date.now() - lastFixTs > 12000, acc = lastPos && isFinite(lastPos.acc) ? Math.round(lastPos.acc) : null;
    var t = !lastPos || stale || acc == null ? ['GPS 검색 중…', '#6b7280'] : acc <= 15 ? ['GPS 양호 · ±' + acc + 'm', '#16a34a'] : acc <= 40 ? ['GPS 보통 · ±' + acc + 'm', '#ca8a04'] : ['GPS 약함 · ±' + acc + 'm', '#ea580c'];
    el.textContent = '📡 ' + t[0]; el.style.background = t[1]; el.hidden = false;
  }
  setInterval(function () { if (locMode !== 'off') gpsBadge(); }, 5000);
  function onPos(pos) {
    var c = pos.coords, prev = lastPos, la = c.latitude, lo = c.longitude, ac = c.accuracy;
    lastFixTs = Date.now();
    /* 명백히 나쁜 위치(정확도 50m↑이고 직전의 3배↑, 6초 안에 좋은 값 있음)는 한 번 건너뜀 */
    if (prev && isFinite(ac) && isFinite(prev.acc) && ac > 50 && ac > prev.acc * 3 && Date.now() - prev.ts < 6000) { la = prev.lat; lo = prev.lng; ac = prev.acc; }
    lastPos = { lat: la, lng: lo, acc: ac, ts: pos.timestamp || Date.now() };
    ensureMe(); meMarker.setLngLat([lo, la]); if (!meMarker._map) meMarker.addTo(map);
    applyHeading(); updateAcc();
    if (pendingCenter) {
      pendingCenter = false; progMove = true;
      try { map.easeTo({ center: [lo, la], zoom: Math.max(map.getZoom(), FOCUS_ZOOM), bearing: 0, duration: 500, essential: true }); } catch (e) {}
      setTimeout(function () { progMove = false; }, 560);
    } else if (locMode !== 'off') {
      if (!prev || distM(prev.lat, prev.lng, la, lo) > 4) recenter();   /* GPS 흔들림으로 계속 움직이지 않게 */
    }
    gpsBadge();
  }
  function onPosErr(err) {
    if (err && err.code === 1) {
      toast('위치 권한이 꺼져 있습니다. 휴대폰 설정에서 이 브라우저의 위치 권한을 허용해 주세요.');
      stopAll(); return;
    }
    gpsBadge();   /* 신호 약함·시간 초과는 끄지 않고 계속 시도 */
  }
  function startWatch() { if (locWatch == null) locWatch = navigator.geolocation.watchPosition(onPos, onPosErr, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }); }
  function stopWatch() { if (locWatch != null) { try { navigator.geolocation.clearWatch(locWatch); } catch (e) {} locWatch = null; } }
  function applyOrient() {
    oTimer = null; oLast = Date.now();
    var h = oPending; if (h == null) return;
    if (heading == null || Math.abs(((h - heading + 540) % 360) - 180) >= HEAD_TH) {
      heading = h; applyHeading();
      if (locMode === 'track' && (mapBearTarget == null || Math.abs(((heading - mapBearTarget + 540) % 360) - 180) >= MAP_ROT_DB)) { mapBearTarget = heading; rotateTo(heading); }
    }
  }
  function onOrient(e) {
    var h = null;
    if (typeof e.webkitCompassHeading === 'number' && !isNaN(e.webkitCompassHeading)) h = e.webkitCompassHeading;   /* 아이폰 */
    else if (typeof e.alpha === 'number' && e.alpha != null && e.absolute) h = (360 - e.alpha) % 360;                /* 안드로이드 */
    if (h == null || isNaN(h)) return;
    oPending = (h + 360) % 360;
    if (oTimer) return;
    oTimer = setTimeout(applyOrient, Math.max(0, 100 - (Date.now() - oLast)));   /* 최대 약 10회/초 */
  }
  function startOrient() { if (orientOn) return; orientOn = true; window.addEventListener('deviceorientationabsolute', onOrient, true); window.addEventListener('deviceorientation', onOrient, true); }
  function stopOrient() {
    if (!orientOn) return; orientOn = false;
    if (oTimer) { clearTimeout(oTimer); oTimer = null; }
    oPending = null; mapBearTarget = null;
    window.removeEventListener('deviceorientationabsolute', onOrient, true); window.removeEventListener('deviceorientation', onOrient, true);
  }
  function orientPerm() {
    try { if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') return DeviceOrientationEvent.requestPermission().then(function (p) { return p === 'granted'; }, function () { return false; }); } catch (e) {}
    return Promise.resolve(('DeviceOrientationEvent' in window) || ('ondeviceorientationabsolute' in window));
  }
  function setLocMode(m) {
    locMode = m;
    var b = $('btnLocate');
    b.classList.toggle('on', m !== 'off'); b.classList.toggle('heading', m === 'track');
    b.querySelector('span').textContent = m === 'track' ? '🧭' : '📍';
    b.querySelector('small').textContent = m === 'off' ? '내 위치' : m === 'current' ? '현재 위치' : '방향 추적';
    if (meEl) meEl.classList.toggle('acc-on', m !== 'off');
    if (m === 'current') ensureNorth();
    else if (m === 'track') { if (heading != null) rotateTo(heading); }
    else targetBearing = null;
    updateAcc(); gpsBadge();
  }
  function stopAll() {
    stopWatch(); stopOrient(); setLocMode('off');
    if (meMarker) { meMarker.remove(); meMarker = null; meEl = null; accEl = null; }
    lastPos = null; heading = null;
    ensureNorth(); gpsBadge();
  }
  $('btnLocate').addEventListener('click', function () {
    if (!navigator.geolocation) { toast('이 기기에서는 위치를 확인할 수 없습니다'); return; }
    if (locMode === 'off') {
      toast('현재 위치를 확인하고 있습니다 · 한 번 더 누르면 방향 추적');
      setLocMode('current'); pendingCenter = !lastPos || !meMarker || !meMarker._map;
      if (!pendingCenter) recenter();
      startWatch();
      orientPerm().then(function (ok) { if (ok) startOrient(); });   /* 방향 부채꼴 표시용 */
    } else if (locMode === 'current') {
      orientPerm().then(function (ok) {
        if (ok) { startOrient(); setLocMode('track'); recenter(); if (heading != null) rotateTo(heading); toast('방향 추적 · 한 번 더 누르면 해제'); }
        else toast('방향 센서를 쓸 수 없어 현재 위치만 표시합니다');
      });
    } else { stopAll(); toast('위치 추적을 껐습니다'); }
  });
  /* 손으로 지도를 끌면 따라가기만 멈춤 */
  map.on('dragstart', function () { if (!progMove && locMode !== 'off') { targetBearing = null; setLocMode('off'); } });

  /* ───────── 주변정보 패널 (nearby.js) ───────── */
  $('btnNearby').addEventListener('click', function () {
    var body = openSheet('🧭 주변정보', '');
    try { window.OdigoNearby.render(body); }
    catch (e) { body.innerHTML = '<p class="muted">주변정보를 불러오지 못했습니다. 조사구·방문 기록은 그대로 사용할 수 있습니다.</p>'; }
  });

  /* ───────── 정보 · 백업 ───────── */
  function storeNotice() {
    if (storeStatus === 'nocrypto') return '<p class="warn">이 브라우저는 암호화 저장을 쓸 수 없어 <b>저장하지 않습니다</b> (사생활 보호 모드·오래된 브라우저). 일반 모드의 Safari·Chrome에서 열어 주세요.</p>';
    if (storeStatus === 'keylost') return '<p class="warn">이 기기의 암호 열쇠가 없어져 저장된 자료를 열 수 없습니다(브라우저 데이터 정리 등). 열 수 없는 자료는 지우지 않고 보관 중입니다. <b>백업 파일 불러오기</b>로 되살리거나 새로 시작하세요.</p><div class="row"><button class="btn" id="stOver">새로 시작 (열 수 없는 자료는 보관)</button></div>';
    if (storeStatus === 'legacyfail') return '<p class="warn">v2.3 자료를 새 형식으로 옮기지 못했습니다. 기존 자료는 그대로 있습니다. 지금은 보기만 되고 저장되지 않습니다. 새로 고침해 다시 시도해 주세요.</p>';
    var mf = storeStatus === 'migratefail' ? '<p class="warn">새 저장소(IndexedDB)로 옮기지 못해 <b>예전 방식(localStorage)으로 저장 중</b>입니다. 자료는 그대로이며 다음에 열 때 다시 옮깁니다. 계속되면 백업 파일을 저장해 두세요.</p>' : '';
    return mf + '<p class="muted">조사구·메모·방문 기록·내 설정은 <b>이 기기 브라우저에만 암호화해서</b> 저장되며 서버로 보내지 않습니다. 브라우저 데이터를 지우면 함께 지워지니 백업 파일을 저장해 두세요.</p><p class="muted" id="stInfo"></p>';
  }
  $('btnInfo').addEventListener('click', function () {
    var body = openSheet('ⓘ 어디고 정보',
      '<p><b>어디고 ' + APP_VERSION + '</b> · 위치 현장조사지원' + (db.profile ? ' · ' + esc(db.profile.nickname) + ' (' + esc(divOf(db.profile.division).name) + ')' : '') + '</p>' +
      /* v6.4 어디고 QR·주소·복사·공유 */
      '<div class="app-qr"><img src="img/odigo_qr.png" alt="어디고 QR코드" width="112" height="112"><div><b>어디고 주소</b><div class="app-url">' + ODIGO_HOME + '</div>' +
      '<div class="row" style="margin:6px 0 0"><button class="btn sm" id="appCopy">📋 주소 복사</button><button class="btn sm primary" id="appShare">📤 공유</button></div></div></div>' +
      '<div class="row"><button class="btn primary full" id="goTutor">📖 따라 하기 (처음 사용법)</button></div>' +
      storeNotice() +
      '<div class="row"><button class="btn" id="goSet">⚙ 내 설정</button><button class="btn" id="goHome">나의 조사구 현황</button><button class="btn" id="goGift">🎁 답례품·수첩·달력</button></div>' +
      '<label class="fld">자료 파일 (암호화)</label>' +
      '<div class="row"><button class="btn" id="goShare" style="flex:1">📤 업무별 자료 공유</button><label class="btn" style="flex:1;text-align:center">📂 자료 파일 가져오기<input id="bkLoad" type="file" accept="application/json,.json,.odigo" hidden></label></div>' +
      '<div class="row"><button class="btn" id="bkSave" style="flex:1">💾 전체 백업 저장</button></div>' +
      '<label class="fld">텐아르</label>' +
      '<div class="row"><button class="btn" id="goTenarFile" style="flex:1">📂 텐아르 파일 가져오기 (앱→앱)</button><button class="btn" id="goTenar" style="flex:1">📍 이 브라우저의 텐아르 핀</button></div>' +
      '<p class="muted">텐아르 앱 › 조사구목록 「🗄 전체 백업」·「📤 전체 공유」 또는 즐겨찾기 「공유」로 만든 파일을 고르고, 텐아르에서 정한 암호를 넣으세요.</p>' +
      '<label class="fld">삭제</label>' +
      '<div class="row"><button class="btn danger" id="goDel" style="flex:1">🗑 조사구 삭제 (전체·업무별·선택)</button></div>' +
      '<label class="fld">엑셀</label>' +
      '<div class="row"><button class="btn" id="goXls" style="flex:1">📥 엑셀로 조사구 올리기</button><button class="btn" id="goTpl" style="flex:1">📄 엑셀 양식 받기</button></div>' +
      '<p class="muted">백업·공유 파일 암호는 만들 때 직접 정합니다(2번 입력). 받는 사람에게 암호는 파일과 따로 알려 주세요. 예전 파일(공통 암호 2026·v2.3 백업)도 불러올 수 있습니다.</p>' +
      '<p class="muted">배경지도 © VWorld(국토교통부) · 검색 © Kakao · 주변정보는 각 화면에 출처 표시</p>' +
      '<p class="muted">최초 빌드 2026.11.5 · by <b>Mr. Hyun</b> · <a href="https://ubaldos00-ship-it.github.io/" target="_blank" rel="noopener">텐두어 바로가기</a></p>');
    function copyHome() {
      var ok = function () { toast('어디고 주소를 복사했습니다'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ODIGO_HOME).then(ok, function () { prompt('주소를 길게 눌러 복사하세요', ODIGO_HOME); });
      else prompt('주소를 길게 눌러 복사하세요', ODIGO_HOME);
    }
    body.querySelector('#appCopy').addEventListener('click', copyHome);
    body.querySelector('#appShare').addEventListener('click', function () {
      if (navigator.share) navigator.share({ title: '위치 현장조사지원 · 어디고', text: '조사 장소 찾기·저장·길 안내 — 어디고', url: ODIGO_HOME }).catch(function () {});
      else copyHome();
    });
    /* v5.0 저장소 상태: 방식·사용량·보호·마지막 백업 */
    var si = body.querySelector('#stInfo');
    if (si && OdigoStore.storageInfo) Promise.all([OdigoStore.storageInfo(), OdigoStore.backupInfo()]).then(function (r) {
      var o = r[0] || {}, b = r[1], mb = function (n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB'; };
      si.innerHTML = '저장 방식: <b>' + (o.mode === 'idb' ? 'IndexedDB (기록별 암호화)' : '예전 방식') + '</b>' +
        (o.usage != null ? ' · 사용 ' + mb(o.usage) + (o.quota ? ' / 가능 ' + mb(o.quota) : '') : '') +
        ' · 지우기 보호 ' + (o.persisted ? '켜짐' : '꺼짐(브라우저가 정함)') +
        ' · 마지막 백업 ' + (b && b.at ? new Date(b.at).toLocaleDateString('ko-KR') : '없음');
    });
    var so = body.querySelector('#stOver');
    if (so) so.addEventListener('click', function () {
      if (!confirm('새로 시작할까요? 열 수 없는 자료는 지우지 않고 따로 보관합니다.')) return;
      OdigoStore.startOver().then(function (d) { db = d; storeStatus = 'new'; closeSheet(); persist(); openProfile(true); }, function () { toast('새로 시작하지 못했습니다'); });
    });
    body.querySelector('#goTutor').addEventListener('click', function () { if (!db.profile) openProfile(true); else if (window.OdigoTutor) OdigoTutor.offer(); });
    body.querySelector('#goSet').addEventListener('click', function () { openProfile(!db.profile); });
    body.querySelector('#goHome').addEventListener('click', function () { if (db.profile) openHome(); else openProfile(true); });
    body.querySelector('#bkSave').addEventListener('click', exportBackup);
    body.querySelector('#goGift').addEventListener('click', function () { if (db.profile) openGifts(); else openProfile(true); });
    body.querySelector('#goShare').addEventListener('click', function () { if (window.OdigoFiles) OdigoFiles.openExport({ div: db.profile && db.profile.division }); });
    body.querySelector('#goXls').addEventListener('click', function () { if (window.OdigoFiles) OdigoFiles.openExcel({ div: db.profile && db.profile.division }); });
    body.querySelector('#goTenar').addEventListener('click', function () { if (window.OdigoFiles) OdigoFiles.openTenarImport(); });
    body.querySelector('#goTenarFile').addEventListener('click', function () { if (window.OdigoFiles) OdigoFiles.openTenarFile(); });
    body.querySelector('#goDel').addEventListener('click', function () { if (window.OdigoFiles) OdigoFiles.openDelete({ div: '' }); });
    body.querySelector('#goTpl').addEventListener('click', function () { if (window.OdigoFiles) OdigoFiles.template(); });
    body.querySelector('#bkLoad').addEventListener('change', function (e) { var f = e.target.files && e.target.files[0]; if (f) importBackup(f); });
  });
  function download(obj, name) {
    var blob = new Blob([JSON.stringify(obj)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  /* v4.0 파일 암호: 사용자가 직접 정하고 2번 입력해 확인 (공통 암호 2026 폐지 — 예전 파일은 열 때 2026도 시도) */
  /* v8.6 파일 암호는 9자 이상, 공백 없음 (텐아르와 같음). 여는 쪽은 검사하지 않아 예전 짧은 암호 파일도 열림 */
  function pwBox(id) {
    return '<div class="pw-box"><label class="fld" style="margin-top:0">🔒 파일 암호 (9자 이상, 공백 없이. 받을 사람에게는 따로 알려 주세요)</label>' +
      '<input class="inp" type="password" id="' + id + '1" autocomplete="new-password" placeholder="암호">' +
      '<input class="inp" type="password" id="' + id + '2" autocomplete="new-password" placeholder="암호 한 번 더">' +
      '<div class="muted" id="' + id + 'M"></div></div>';
  }
  function pwGet(body, id) {
    var a = body.querySelector('#' + id + '1').value, b = body.querySelector('#' + id + '2').value, m = body.querySelector('#' + id + 'M');
    if (/\s/.test(a)) { m.innerHTML = '<span class="warn-t">암호에 공백(띄어쓰기)을 넣을 수 없습니다</span>'; toast('암호에 공백을 넣을 수 없습니다'); return null; }
    if (a.length < 9) { m.innerHTML = '<span class="warn-t">암호를 9자 이상 넣어 주세요 (지금 ' + a.length + '자)</span>'; toast('파일 암호를 9자 이상 넣어 주세요'); return null; }
    if (a !== b) { m.innerHTML = '<span class="warn-t">두 암호가 서로 다릅니다</span>'; toast('두 번 넣은 암호가 서로 다릅니다'); return null; }
    m.textContent = '✓ 두 암호가 같습니다'; return a;
  }
  function exportBackup() {
    if (!window.OdigoStore || !OdigoStore.CRYPTO_OK) { toast('이 브라우저에서는 암호화 파일을 만들 수 없습니다'); return; }
    var body = openSheet('💾 전체 백업 저장', '<p>조사구 <b>' + db.sites.length + '</b>곳 · 방문 <b>' + db.visits.length + '</b>건 · 내 설정</p><p class="muted">방문 ' + db.visits.length + '건 = 방문 기록 ' + db.visits.filter(recorded).length + '건 + 「오늘 방문」에 넣고 결과를 안 쓴 것 ' + db.visits.filter(function (v) { return !recorded(v); }).length + '건</p>' + pwBox('bkPw') +
      '<p class="muted">이 암호를 잊으면 백업 파일을 열 수 없습니다. 어디고는 암호를 저장하지 않습니다.</p>' +
      '<div class="row"><button class="btn cancel" id="bkNo">취소</button><button class="btn primary" id="bkGo" style="flex:1">암호화해서 저장</button></div>');
    body.querySelector('#bkNo').addEventListener('click', function () { if (navStack.length) sheetBack(); else closeSheet(); });
    body.querySelector('#bkGo').addEventListener('click', function () {
      var pw = pwGet(body, 'bkPw'); if (!pw) return;
      (OdigoStore.surveyExport ? OdigoStore.surveyExport() : Promise.resolve([])).then(function (sv) {
        return OdigoStore.exportFile({ sites: db.sites, visits: db.visits, profile: db.profile, surveys: sv }, { division: 'all', sites: db.sites.length, visits: db.visits.length, surveys: sv.length }, APP_VERSION, pw);
      }).then(function (o) {
        /* v9.0 파일 이름에 날짜_시-분-초: 하루에 여러 번 백업해도 구분됨 */
        var t = new Date(), fn = 'odigo_backup_' + dateStr(t) + '_' + [t.getHours(), t.getMinutes(), t.getSeconds()].map(pad).join('-') + '.json';
        download(o, fn); toast('백업 파일을 저장했습니다 · ' + fn); closeSheet();
        if (OdigoStore.markBackup) OdigoStore.markBackup();
      }, function () { toast('백업 파일을 만들지 못했습니다'); });
    });
  }
  function importBackup(file) {
    var rd = new FileReader();
    rd.onload = function () {
      var text = rd.result;
      var body = openSheet('자료 파일 가져오기', '<label class="fld">파일 암호 (파일을 만든 사람이 정한 암호)</label><input class="inp" id="ipw" type="password" autocomplete="off">' +
        '<div class="row"><button class="btn primary full" id="ipGo">열기</button></div><p class="muted">예전(v2.3) 평문 백업은 암호 없이 열립니다.</p>');
      body.querySelector('#ipGo').addEventListener('click', function () {
        var pw = body.querySelector('#ipw').value;
        /* 예전(v3.9 이전) 파일은 공통 암호 2026 — 넣은 암호가 틀리면 2026으로도 한 번 시도 */
        OdigoStore.importFile(text, pw).catch(function (e) { if (e && e.code === 'badpw' && pw !== OdigoStore.FILE_PASSWORD) return OdigoStore.importFile(text, OdigoStore.FILE_PASSWORD); throw e; }).then(function (r) {
          var inc = r.kind === 'legacy' ? OdigoStore.fromLegacy(r.places, todayStr()) : { sites: r.data.sites || [], visits: r.data.visits || [], profile: r.data.profile || null, surveys: r.data.surveys || [] };
          previewMerge(inc, r.scope);
        }, function (e) {
          toast(e && e.code === 'badpw' ? '암호가 맞지 않거나 파일이 손상되었습니다. 기존 자료는 그대로입니다.' : '어디고 백업 파일이 아닙니다. 기존 자료는 그대로입니다.');
        });
      });
    };
    rd.readAsText(file);
  }
  function previewMerge(inc, scope) {
    var have = {}; db.sites.forEach(function (s) { have[s.id] = s; });
    var add = 0, newer = 0, same = 0, fill = 0;
    /* v3.9: 이미 있는 조사구라도 비어 있는 연락처·층·조사구·작물은 채움 (텐아르에서 새로 가져온 경작자 정보 등) */
    function blanks(h, s) {
      var f = {};
      if ((!h.contacts || !h.contacts.length) && s.contacts && s.contacts.length) f.contacts = s.contacts;
      ['floor', 'josaguNo', 'crop', 'farmName', 'species'].forEach(function (k) { if (!h[k] && s[k]) f[k] = s[k]; });
      if ((!h.name || h.name === '이름 없는 조사구' || /^생산량 핀$/.test(h.name)) && s.name) f.name = s.name;
      return Object.keys(f).length ? f : null;
    }
    inc.sites.forEach(function (s) { if (!s || !s.id || !isFinite(s.lat)) return; var h = have[s.id]; if (!h) add++; else if ((s.updatedAt || '') > (h.updatedAt || '')) newer++; else { same++; if (blanks(h, s)) fill++; } });
    var vh = {}; db.visits.forEach(function (v) { vh[v.id] = v; });
    /* v9.3 같은 방문은 더 최신이면 바꿈. 같은 날 같은 조사구에 이미 방문이 있으면 결과 없는 것은 더하지 않음 */
    function vKind(v) {
      if (!v || !v.id) return '';
      var h = vh[v.id]; if (h) return (v.updatedAt || '') > (h.updatedAt || '') ? 'new' : '';
      return !recorded(v) && visitOn(v.siteId, v.date) ? '' : 'add';
    }
    var vadd = inc.visits.filter(function (v) { return vKind(v) === 'add'; }).length, vnew = inc.visits.filter(function (v) { return vKind(v) === 'new'; }).length;
    var sc = scope && scope.title ? '<p class="x-sum"><b>' + esc(scope.title) + '</b>' + (scope.from ? ' · 보낸 사람 ' + esc(scope.from) : '') + ' · 조사구 ' + (scope.sites || 0) + '곳</p>' : (scope && scope.division === 'all' ? '<p class="x-sum">전체 백업 파일</p>' : '');
    var svN = (inc.surveys || []).length;
    var body = openSheet('불러올 내용 확인', sc + (svN ? '<p class="muted" id="mgSv">조사표 ' + svN + '건 확인 중…</p>' : '') +
      '<table class="kv"><tr><th>새 조사구</th><td>' + add + '곳</td></tr><tr><th>더 최신으로 바뀜</th><td>' + newer + '곳</td></tr><tr><th>이미 있음(그대로)</th><td>' + same + '곳' + (fill ? ' <small>(그중 ' + fill + '곳은 빈 연락처·층·조사구를 채움)</small>' : '') + '</td></tr><tr><th>새 방문</th><td>' + vadd + '건' + (vnew ? ' <small>(더 최신으로 바뀜 ' + vnew + '건)</small>' : '') + '</td></tr></table>' +
      '<div class="row"><button class="btn primary" id="mgGo" style="flex:1">합치기</button><button class="btn cancel" id="mgNo">취소</button></div>');
    body.querySelector('#mgNo').addEventListener('click', function () { closeSheet(); toast('취소했습니다. 기존 자료는 그대로입니다.'); });
    if (svN && OdigoStore.surveyImport) OdigoStore.surveyImport(inc.surveys, true).then(function (r) {
      var el = body.querySelector('#mgSv'); if (el) el.innerHTML = '조사표: 새로 ' + r.add + '건 · 같음 ' + r.same + '건' + (r.conflict ? ' · <b class="warn-t">내용이 다른 기록 ' + r.conflict + '건 (기존 기록을 그대로 둠)</b>' : '');
    }, function () { var el = body.querySelector('#mgSv'); if (el) el.textContent = '조사표는 지금 저장소에서 가져올 수 없습니다'; });
    body.querySelector('#mgGo').addEventListener('click', function () {
      /* 열쇠를 잃은 상태에서 백업으로 되살릴 때: 열 수 없는 자료는 보관하고 새 금고에 합침 */
      if (storeStatus === 'keylost' && OdigoStore.isBlocked()) {
        OdigoStore.startOver().then(function (d) { db = d; storeStatus = 'ok'; have = {}; vh = {}; merge(); }, function () { toast('저장 공간을 준비하지 못했습니다'); });
        return;
      }
      merge();
    });
    function merge() {
      inc.sites.forEach(function (s) {
        if (!s || !s.id || !isFinite(s.lat)) return;
        var h = have[s.id];
        if (!h) db.sites.push(s);
        else if ((s.updatedAt || '') > (h.updatedAt || '')) {
          /* 내가 어디고에서 넣은 변동 사항·필지·답례품·연락처는 남김 */
          ['changes', 'jibuns', 'gifts', 'changesAt'].forEach(function (k) { if (h[k] && s[k] == null) s[k] = h[k]; });
          if ((!s.contacts || !s.contacts.length) && h.contacts && h.contacts.length) s.contacts = h.contacts;
          db.sites[db.sites.indexOf(h)] = s;
        } else { var f = blanks(h, s); if (f) { Object.assign(h, f); h.updatedAt = nowIso(); } }
      });
      inc.visits.forEach(function (v) { var k = vKind(v); if (k === 'add') db.visits.push(v); else if (k === 'new') db.visits[db.visits.indexOf(vh[v.id])] = v; });
      if (!db.profile && inc.profile) db.profile = inc.profile;
      persist(); closeSheet(); toast('불러왔습니다 · 새 조사구 ' + add + '곳');
      if (svN && OdigoStore.surveyImport) OdigoStore.surveyImport(inc.surveys, false).then(function (r) { toast('조사표 새로 ' + r.add + '건' + (r.conflict ? ' · 내용이 다른 ' + r.conflict + '건은 기존 그대로' : '')); }, function () {});
      refillRegions(false);
      if (!db.profile) openProfile(true);
    }
  }

  /* ───────── 접속 카운터 (텐아르 방식: 오늘 = max(서버 오늘, 실시간, 1)) ───────── */
  (function () {
    var rtEl = $('realtimeCount'), tdEl = $('todayCount'), totEl = $('totalCount'), pvEl = $('pageviewCount');
    var srvToday = 0, srvRealtime = 0;
    function renderToday() { tdEl.textContent = Math.max(srvToday || 0, srvRealtime || 0, 1).toLocaleString(); }
    renderToday();
    if (!GAS_URL) return;
    fetch(GAS_URL).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) return;
      if (typeof d.realtime === 'number') { srvRealtime = d.realtime; rtEl.textContent = d.realtime.toLocaleString(); }
      if (typeof d.today === 'number') srvToday = d.today;
      if (typeof d.total === 'number') totEl.textContent = d.total.toLocaleString();
      if (typeof d.pageviews === 'number') pvEl.textContent = d.pageviews.toLocaleString();
      renderToday();
    }).catch(function () {});
  })();

  /* ───────── 나 조사하러 간다 (safety.js) ───────── */
  function openSafety(target) {
    if (!db.profile) { openProfile(true); return; }
    if (!window.OdigoSafety) { toast('안전 연락 기능을 불러오지 못했습니다'); return; }
    OdigoSafety.open(target);
  }
  /* 아래 버튼: 열려 있는 조사구 카드 → 지도에 찍은 임시 핀 → 없으면 현재 위치만 */
  $('btnSafety').addEventListener('click', function () {
    var s = curView && !$('sheet').hidden ? findSite(curView) : null;
    if (s) { openSafety({ name: s.name, addr: s.addr, lat: s.lat, lng: s.lng }); return; }
    if (tempTarget && tempMarker) { var r = tempTarget; openSafety({ name: r.kind === '장소' ? r.name : '지도에서 선택한 위치', addr: r.addr, lat: r.lat, lng: r.lng }); return; }
    openSafety(null);
  });
  /* 카톡으로 받은 어디고 ?pin= 링크를 열었을 때 그 위치를 보여 줌 */
  var sharedMarker = null;
  function showSharedPin(o) {
    if (sharedMarker) sharedMarker.remove();
    var el = document.createElement('div'); el.className = 'pin-wrap'; el.innerHTML = '<div class="pin shared"><i>!</i></div>';
    sharedMarker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([o.lng, o.lat]).addTo(map);
    function show() {
      map.jumpTo({ center: [o.lng, o.lat], zoom: 16 });
      var wrap = document.createElement('div');
      wrap.innerHTML = '<span class="pub-tag">공유받은 위치</span><br><b>' + esc(o.name) + '</b><div class="pop-addr">' + o.lat.toFixed(5) + ', ' + o.lng.toFixed(5) + '</div>' +
        '<a class="btn full" href="' + esc(o.kakao) + '" target="_blank" rel="noopener" style="display:block;text-align:center;text-decoration:none;margin-bottom:6px">카카오맵에서 열기</a>' +
        (o.naver ? '<a class="btn full" href="' + esc(o.naver) + '" target="_blank" rel="noopener" style="display:block;text-align:center;text-decoration:none;margin-bottom:6px">네이버지도에서 열기</a>' : '') +
        '<button class="btn primary full" data-n>🚗 길찾기</button>';
      new maplibregl.Popup({ offset: 40, closeOnClick: false, maxWidth: '260px' }).setLngLat([o.lng, o.lat]).setDOMContent(wrap).addTo(map);
      wrap.querySelector('[data-n]').addEventListener('click', function () { openNav(o.name, o.lat, o.lng); });
    }
    if (map.loaded()) show(); else map.once('load', show);
  }

  /* 주변정보·레이어·안전 연락 모듈이 쓰는 공용 기능 */
  window.OdigoApp = { sdkKey: function (k) { return k === 'kakao' ? KAKAO_JS_KEY : VWORLD_API_KEY; },   /* v9.2 현장 미리보기 화면이 씀 (공개 키, 도메인 제한) */
    recentDest: { list: function () { return rcView('d'); }, add: addDest, del: function (k) { rcDel('d', k); } },   /* v8.8 길찾기 최근 목적지 */
    search: function (q) { return searchPlaces(q); }, showPlace: function (r) { closeSheet(); showCandidate(r); },   /* v6.8 위치정보 공공기관 → 지도 핀·길찾기 */ map: map, stopLocate: function () { if (locMode !== 'off' || meMarker) stopAll(); }, openNav: openNav, openSheet: openSheet, closeSheet: closeSheet, toast: toast, regionOf: regionOf,
    inKorea: inKorea, openGoogle: openGoogle,   /* v9.6 */
    ensureKakao: ensureKakao, reverseGeocode: reverseGeocode, addrDetail: addrDetail, showSharedPin: showSharedPin,
    setPinLabels: setPinLabels, mapAppBtns: mapAppBtns, copyBtn: copyBtn, pwBox: pwBox, pwGet: pwGet, dispName: dispName, openAppOrWeb: openAppOrWeb, pinVars: pinVars, openPinSettings: function () { if (db.profile) openPinSettings(); else openProfile(true); },
    getProfile: function () { return db.profile; }, openSite: function (id, o) { openSite(id, o); },
    fitSites: fitSites, previewMerge: previewMerge, exportBackup: function () { exportBackup(); },
    /* files.js(공유·엑셀)용 자료 창구 */
    /* v8.5 순서 안내·최적경로(route.js)용 */
    route: {
      findSite: findSite, noOf: noOf, sortByNo: sortByNo, groupKey: groupKey, visitedToday: visitedToday, openVisitForm: openVisitForm, openList: openList,
      selected: function () { return selectedId; },
      renumber: function (s, n) { renumber(s, n); noDirty = true; persist(); },
      setEmdOrder: function (a) { if (!db.profile) return false; db.profile.emdOrder = a; db.profile.updatedAt = nowIso(); persist(); return true; },
      showPin: function (s) { selectedId = s.id; if (!markers[s.id]) { activeDiv = null; mapFilter = null; renderMarkers(); renderDivBtns(); } flyToVisible(s, Math.max(map.getZoom(), 15)); blinkPin(s.id); }
    },
    data: {
      APP_VERSION: APP_VERSION, DIVISIONS: DIVISIONS, CROPS: CROPS, KINDS: KINDS, divOf: divOf, typeOf: typeOf, usesFloor: usesFloor, idName: idName, idText: idText,
      profile: function () { return db.profile; }, sites: function () { return db.sites; }, visits: function () { return db.visits; },
      filterSites: filterSites,
      deleteMany: function (ids) {
        var m = {}; ids.forEach(function (id) { m[id] = 1; });
        db.sites = db.sites.filter(function (s) { return !m[s.id]; });
        db.visits = db.visits.filter(function (v) { return !m[v.siteId]; });
        if (selectedId && m[selectedId]) selectedId = null;
        persist();
        if (window.OdigoStore && OdigoStore.surveyDeleteBySite) ids.forEach(function (id) { OdigoStore.surveyDeleteBySite(id).catch(function () {}); });
      },
      addMany: function (items) {
        var now = nowIso();
        items.forEach(function (x) {
          db.sites.push({ id: uid(), name: x.name || '', addr: x.addr || '', lat: +x.lat, lng: +x.lng, memo: x.memo || '',
            josaguNo: x.josaguNo || '', floor: x.floor || '', card: x.card || '', kind: x.kind || '', species: x.species || '', farmName: x.farmName || '',
            contacts: x.contacts || [], changes: [], jibuns: [], gifts: {},
            division: x.division || null, type: x.type || null, crop: x.crop || null, region: x.region || null, createdAt: now, updatedAt: now });
        });
        persist(); refillRegions(false);
      }
    },
    setSafety: function (o) { if (!db.profile) return; db.profile.safety = Object.assign({}, db.profile.safety || {}, o); db.profile.updatedAt = nowIso(); persist(); },
    pinsForAlt: function () {
      return visibleSites().filter(function (s) { return isFinite(s.lat) && isFinite(s.lng); }).map(function (s) {
        return { id: s.id, name: s.name, lat: s.lat, lng: s.lng, order: todayOrderOf(s.id), sel: s.id === selectedId,
          top: topText(s), bottom: bottomText(s), color: siteColor(s), seq: noOf(s) || '', titles: document.body.classList.contains('pin-labels') };
      });
    } };

  /* v5.0 백업 알림: 조사구가 있고 마지막 백업이 없거나 14일 넘으면 하루 한 번 */
  function backupRemind() {
    if (!window.OdigoStore || !OdigoStore.backupInfo || !db.sites.length) return;
    var day = todayStr(); try { if (localStorage.getItem('odigo_bk_remind') === day) return; } catch (e) {}
    OdigoStore.backupInfo().then(function (b) {
      var days = b && b.at ? Math.floor((Date.now() - b.at) / 86400000) : null;
      if (days != null && days < 14) return;
      try { localStorage.setItem('odigo_bk_remind', day); } catch (e) {}
      setTimeout(function () { toast(days == null ? '백업 파일이 아직 없습니다 · ⓘ › 💾 전체 백업 저장' : '마지막 백업 ' + days + '일 전 · ⓘ › 💾 전체 백업 저장'); }, 2500);
    });
  }

  /* v6.1 아이폰 사파리(홈 화면 앱 아님)에만 1회: 7일 자동 삭제 안내 */
  function isIosSafari() {
    var ua = navigator.userAgent || '';
    var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!ios || navigator.standalone) return false;
    try { if (matchMedia('(display-mode: standalone)').matches) return false; } catch (e) {}
    if (/CriOS|FxiOS|EdgiOS|KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\/|DaumApps|Whale|everytimeApp|BAND\//i.test(ua)) return false;
    return /Safari\//.test(ua);
  }
  function iosSafariTip() {
    try { if (localStorage.getItem('odigo_iosTip') === '1') return; } catch (e) { return; }
    if (!isIosSafari() || !$('sheet').hidden) return;
    try { localStorage.setItem('odigo_iosTip', '1'); } catch (e) {}
    var b = openSheet('📱 아이폰 사파리 사용 안내',
      '<p>아이폰 <b>사파리</b>는 어디고를 <b>7일 동안 열지 않으면</b> 저장된 자료를 지울 수 있습니다.</p>' +
      '<p class="muted">지워질 수 있는 자료: 조사구·방문 기록·조사표</p>' +
      '<p><b>이렇게 하세요</b></p>' +
      '<ol style="padding-left:20px;margin:4px 0 10px">' +
      '<li><b>홈 화면에 추가</b>해서 쓰세요. 사파리 아래 공유 버튼(□↑) › 「홈 화면에 추가」. 홈 화면 앱은 7일 삭제를 받지 않습니다.</li>' +
      '<li>홈 화면 앱은 사파리와 저장공간이 따로입니다. 사파리에서 <b>전체 백업</b>을 저장한 뒤, 홈 화면 어디고에서 가져오세요.</li>' +
      '<li>사파리로 계속 쓴다면 <b>1주일에 한 번</b> 백업하세요. (ⓘ › 💾 전체 백업 저장)</li>' +
      '</ol>' +
      '<div class="row"><button class="btn primary full" id="iosTipOk">확인</button></div>');
    b.querySelector('#iosTipOk').addEventListener('click', closeSheet);
  }

  /* ───────── 시작: 암호화 저장소 열기 ───────── */
  function start() {
    if (!window.OdigoStore) { storeStatus = 'nocrypto'; ready = true; toast('저장 모듈을 불러오지 못했습니다'); return; }
    OdigoStore.open(todayStr()).then(function (r) {
      db = r.data; storeStatus = r.status; ready = true;
      renderMarkers(); updateCounts(); renderDivBtns();
      if (r.status === 'migrated') toast('저장소를 새 방식으로 옮겼습니다 · 조사구 ' + r.count + '곳 · 방문 ' + r.visits + '건 (모두 대조 확인)');
      if (r.status === 'migrated23') toast('v2.3 자료 ' + r.count + '곳을 암호화 저장으로 옮겼습니다');
      if (r.status === 'migratefail') toast('새 저장소로 옮기지 못해 예전 방식으로 저장합니다 (자료는 그대로)');
      if (r.unreadable) toast('열 수 없는 기록 ' + r.unreadable + '건은 지우지 않고 보관 중입니다');
      if (r.status === 'nocrypto' || r.status === 'keylost' || r.status === 'legacyfail') { $('btnInfo').click(); return; }
      if (db.profile && !loadJSON(SETUP_KEY, null)) saveJSON(SETUP_KEY, { at: db.profile.updatedAt || nowIso(), v: APP_VERSION });
      if (window.OdigoTutor) OdigoTutor.boot();   /* v9.1 연습하다 닫은 조사구 정리 */
      backupRemind();
      if (!db.profile && !OPENED_BY_PIN) openProfile(true);
      else if (db.profile) setTimeout(iosSafariTip, 1200);   /* v6.1 처음 설정 창과 겹치지 않게: 설정이 끝난 뒤 다음 열 때 */
      refillRegions(false);
    });
  }
  start();
})();
