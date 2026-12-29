/* 어디고 v9.1 — 「📖 따라 하기」 처음 사용자 연습
   · 진짜 화면을 그대로 쓰고, 누를 곳을 주황 테두리로 표시함. 사용자가 직접 누르면 다음 단계로 넘어감
   · 순서: 길게 누르기 → 조사구 등록 → 저장 → 길찾기 → 이 위치 보내기 → 출장다녀오겠습니다 → 내 조사 장소
   · 연습 중에는 카톡·문자·외부 지도 앱을 열지 않음 (실수로 보내지 않게)
   · 연습 조사구는 메모가 DEMO_MEMO 그대로일 때만 저절로 지움. 고쳤으면 지울지 물음 */
(function () {
  'use strict';
  var IDS_KEY = 'odigo_tutor_ids', DEMO_NAME = '연습 조사구', DEMO_MEMO = '따라 하기 연습용입니다', DEMO_ADDR = '연습 주소 1';
  var touch = false; try { touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0; } catch (e) {}
  var PRESS = touch ? '손가락으로 <b>1초쯤 꾹</b> 누르세요' : '마우스 <b>오른쪽 버튼</b>을 누르세요';

  function A() { return window.OdigoApp; }
  function q(s) { return document.querySelector(s); }
  function vis(e) { return e && e.getClientRects().length ? e : null; }
  function inSheet(s) { return q('#sheet').hidden ? null : vis(q('#sheetBody ' + s)); }
  function inPop(s) { return vis(q('.maplibregl-popup ' + s)); }
  function title() { return q('#sheet').hidden ? '' : q('#sheetTitle').textContent; }
  function sites() { return A().data.sites(); }
  function find(id) { return sites().filter(function (s) { return s.id === id; })[0] || null; }
  function ids() { try { return JSON.parse(localStorage.getItem(IDS_KEY) || '[]'); } catch (e) { return []; } }
  function setIds(a) { try { if (a.length) localStorage.setItem(IDS_KEY, JSON.stringify(a)); else localStorage.removeItem(IDS_KEY); } catch (e) {} }

  var on = false, i = 0, before = {}, made = [], timer = null, lostAt = 0, seen = null, card, ring, hand;

  function closePops() { document.querySelectorAll('.maplibregl-popup-close-button').forEach(function (b) { b.click(); }); }
  function clean() { A().closeSheet(); closePops(); var e = q('#nbEnd'); if (e && !q('#navBar').hidden) e.click(); if (!q('#layerPanel').hidden) q('#lpClose').click(); }
  function myCard() { var s = made.length && find(made[made.length - 1]); if (s) A().openSite(s.id); return !!s; }

  /* 저장에 꼭 필요한 빈칸에 예시를 넣음. 사용자가 적은 값은 그대로 둠 */
  function fillDemo() {
    if (!vis(q('#fSave'))) return;
    function put(id, v) { var e = q(id); if (e && !e.value.trim()) e.value = v; }
    if (vis(q('#fName'))) put('#fName', DEMO_NAME);
    if (vis(q('#fFloor'))) put('#fFloor', '1');
    if (vis(q('#fNo'))) put('#fNo', '1');
    put('#fMemo', DEMO_MEMO);
    var k = q('#fKind'); if (k && vis(k) && !k.value && k.options.length > 1) k.selectedIndex = 1;
  }

  /* sec = 묶음(건너뛰기 단위) · at = 표시할 곳 · ok = 끝난 조건 · lost = 창을 닫았을 때 돌아갈 단계 · next = 읽고 누르는 단계 */
  var S = [
    { id: 'press', sec: '조사구 등록', t: '지도를 길게 누르기', d: '지도의 아무 곳이나 ' + PRESS + '. 그 자리에 핀이 생깁니다.', hand: true, enter: clean, ok: function () { return inPop('[data-s]'); } },
    { id: 'reg', sec: '조사구 등록', t: '「조사구 등록」 누르기', d: '누른 곳의 주소가 나왔습니다. 이제 표시된 버튼을 누르세요.', at: function () { return inPop('[data-s]'); }, lost: 'press', ok: function () { return title() === '조사구 등록' && inSheet('#fSave'); } },
    { id: 'save', sec: '조사구 등록', t: '저장하기', d: '연습이라 빈칸에 예시를 넣었습니다. 실제로는 이름과 연락처를 직접 적습니다. <b>「조사구로 저장」</b>을 누르세요.',
      enter: function () { before = {}; sites().forEach(function (s) { before[s.id] = 1; }); }, tick: fillDemo, at: function () { return inSheet('#fSave'); }, lost: 'press',
      ok: function () { var n = sites().filter(function (s) { return !before[s.id]; }); if (!n.length) return false; n.forEach(function (s) { made.push(s.id); }); setIds(ids().concat(n.map(function (s) { return s.id; }))); return true; } },
    { id: 'nav', sec: '길찾기', t: '「🚗 길찾기」 누르기', d: function () { return made.length ? '저장한 조사구의 카드입니다. 지도에서 핀을 눌러도 이 카드가 열립니다. 표시된 버튼을 누르세요.' : '지도를 길게 누른 뒤 「🚗 길찾기」를 누르세요.'; },
      enter: function () { if (!inSheet('[data-act="nav"]') && !myCard()) clean(); }, again: myCard, at: function () { return inSheet('[data-act="nav"]') || inPop('[data-nav]'); }, ok: function () { return inSheet('#navOdigo'); } },
    { id: 'nav2', sec: '길찾기', t: '길찾기 고르기', d: '맨 위 버튼은 어디고 지도로 안내합니다. 아래 버튼은 네이버 지도·카카오맵·T맵을 엽니다. 연습이니 누르지 않아도 됩니다.', at: function () { return inSheet('#navOdigo'); }, next: true },
    { id: 'press2', sec: '이 위치 보내기', t: '다시 지도를 길게 누르기', d: '이번에는 위치를 다른 사람에게 보내는 연습입니다. 지도에서 ' + PRESS + '.', hand: true, enter: clean, ok: function () { return inPop('[data-sf]'); } },
    { id: 'send', sec: '이 위치 보내기', t: '「🚨 이 위치 보내기」 누르기', d: '표시된 버튼을 누르세요. 휴대폰이 위치 권한을 물으면 「허용」을 누르세요.', at: function () { return inPop('[data-sf]'); }, lost: 'press2', ok: function () { return inSheet('.sf-btns'); } },
    { id: 'send2', sec: '이 위치 보내기', t: '카톡이나 문자로 보내기', d: '누른 곳과 내 현재 위치가 문구에 들어갑니다. 카톡은 방을 고르고, 문자는 받는 번호를 적습니다. 지금은 연습이라 보내지 않습니다.', at: function () { return inSheet('.sf-btns'); }, next: true },
    { id: 'trip', sec: '출장다녀오겠습니다', t: '「🚨 출장다녀오겠습니다」 누르기', d: '출장 갈 때 동료에게 내 위치를 알리는 버튼입니다. 화면 아래 버튼을 누르세요.', enter: clean, at: function () { return vis(q('#btnSafety')); }, ok: function () { return inSheet('.sf-btns'); } },
    { id: 'trip2', sec: '출장다녀오겠습니다', t: '목적지도 함께 알리기', d: '「조사구 고르기」로 목적지를 정하면 「○○로 조사하러 갑니다」라고 문구가 바뀝니다. 보내기는 카톡·문자 앱에서 직접 누릅니다.', at: function () { return inSheet('[data-a="pickdest"]') || inSheet('[data-a="chgdest"]') || inSheet('.sf-btns'); }, next: true },
    { id: 'list', sec: '내 조사 장소', t: '「내 조사 장소」 누르기', d: '저장한 조사구는 모두 여기에 모입니다. 버튼을 누르세요.', enter: clean, at: function () { return vis(q('#btnPlaces')); }, ok: function () { return !!title(); } },
    { id: 'list2', sec: '내 조사 장소', t: '목록에서 찾기', d: '목록에서 조사구를 누르면 지도에서 위치를 보여 줍니다. 한 번 더 누르면 카드가 열립니다.', next: true, last: true }
  ];
  function idx(id) { for (var k = 0; k < S.length; k++) if (S[k].id === id) return k; return 0; }

  function build() {
    card = document.createElement('div'); card.className = 'tu-card'; card.setAttribute('role', 'status');
    ring = document.createElement('div'); ring.className = 'tu-ring'; ring.hidden = true;
    hand = document.createElement('div'); hand.className = 'tu-hand'; hand.textContent = '👆'; hand.hidden = true;
    document.body.appendChild(hand); document.body.appendChild(ring); document.body.appendChild(card);
  }
  function draw() {
    var s = S[i];
    card.innerHTML = '<div class="tu-top"><span>📖 ' + s.sec + ' · ' + (i + 1) + '/' + S.length + '</span><button type="button" data-tq>그만하기 ✕</button></div>' +
      '<div class="tu-bar"><i style="width:' + Math.round((i + 1) / S.length * 100) + '%"></i></div>' +
      '<b class="tu-t">' + s.t + '</b><p>' + (typeof s.d === 'function' ? s.d() : s.d) + '</p>' +
      '<div class="tu-b"><button type="button" class="btn sm" data-tk>' + (s.last ? '' : '「' + s.sec + '」 건너뛰기') + '</button>' + (s.next ? '<button type="button" class="btn sm primary" data-tn>' + (s.last ? '끝내기' : '다음 ›') + '</button>' : '') + '</div>';
    card.querySelector('[data-tq]').addEventListener('click', function () { finish(false); });
    var k = card.querySelector('[data-tk]'); k.hidden = !!s.last;
    k.addEventListener('click', function () { var n = i; while (n < S.length && S[n].sec === s.sec) n++; go(n); });
    var n = card.querySelector('[data-tn]'); if (n) n.addEventListener('click', function () { go(i + 1); });
  }
  function go(n) {
    if (n >= S.length) { finish(true); return; }
    i = n; lostAt = 0; seen = null;
    if (S[i].enter) S[i].enter();
    draw(); tick();
  }
  function tick() {
    if (!on) return;
    var s = S[i];
    if (s.tick) s.tick();
    if (s.ok && s.ok()) { go(i + 1); return; }
    var e = s.at ? s.at() : null;
    /* 창을 닫아 누를 곳이 없어지면 그 묶음의 처음으로 */
    if (s.at && !e && (s.lost || s.again)) {
      if (!lostAt) lostAt = Date.now();
      else if (Date.now() - lostAt > 1500) { lostAt = 0; if (s.lost) { go(idx(s.lost)); return; } s.again(); }
    } else lostAt = 0;
    if (e && e !== seen) { seen = e; if (e.closest('#sheetBody')) e.scrollIntoView({ block: 'center' }); }
    hand.hidden = !s.hand || !q('#sheet').hidden;
    ring.hidden = !e;
    var low = false;
    if (e) {
      var r = e.getBoundingClientRect(), p = 5;
      ring.style.left = (r.left - p) + 'px'; ring.style.top = (r.top - p) + 'px'; ring.style.width = (r.width + 2 * p) + 'px'; ring.style.height = (r.height + 2 * p) + 'px';
      var pop = e.closest('.maplibregl-popup'), b = pop ? pop.getBoundingClientRect() : r;
      low = (b.top + b.bottom) / 2 < innerHeight / 2 && q('#sheet').hidden;   /* 누를 곳이 위쪽이면 안내는 아래로 */
    }
    card.classList.toggle('low', low);
  }

  /* 연습 중에는 밖으로 나가는 버튼을 막음 */
  document.addEventListener('click', function (ev) {
    if (!on || !ev.target.closest) return;
    var b = ev.target.closest('[data-a="kakao"],[data-a="sms"],.sf-links a,.maplibregl-popup .pop-apps button:not([data-info]):not([data-wx]):not([data-rv])') || (inSheet('#navOdigo') && ev.target.closest('#sheetBody [data-i]'));
    if (b) { ev.preventDefault(); ev.stopImmediatePropagation(); A().toast('연습 중이라 열지 않습니다'); return; }
    if (ev.target.closest('#fSave')) { fillDemo(); var a = q('#fAddr'); if (a && !a.value.trim()) a.value = DEMO_ADDR; }
  }, true);

  function isDemo(s) { return s.memo === DEMO_MEMO && (s.name === DEMO_NAME || s.name === '작물재배'); }
  /* 손대지 않은 연습 조사구를 지움. 돌려주는 값 = 사용자가 고쳐서 남은 것 */
  function sweep() {
    var l = ids().map(find).filter(Boolean), d = l.filter(isDemo), keep = l.filter(function (s) { return !isDemo(s); });
    if (d.length) A().data.deleteMany(d.map(function (s) { return s.id; }));
    setIds([]);
    return { n: d.length, keep: keep };
  }
  function finish(all) {
    on = false; clearInterval(timer); document.body.classList.remove('tutoring');
    card.remove(); ring.remove(); hand.remove(); clean();
    var r = sweep();
    if (r.keep.length && confirm('연습하면서 만든 조사구 ' + r.keep.length + '건의 내용을 고쳤습니다. 지울까요?\n\n[확인] 지우기   [취소] 남기기')) { A().data.deleteMany(r.keep.map(function (s) { return s.id; })); r.n += r.keep.length; }
    if (!all) { A().toast('따라 하기를 끝냈습니다 · ⓘ › 📖 따라 하기에서 다시 볼 수 있습니다'); return; }
    var b = A().openSheet('📖 따라 하기를 마쳤습니다', '<p>' + (r.n ? '연습 조사구는 지웠습니다. ' : '') + '이제 실제 조사구를 등록하세요.</p>' +
      '<div class="priv"><b>🔒 백업을 해 두세요</b><p>기록은 이 휴대폰에만 있습니다. 휴대폰을 바꾸거나 브라우저 자료를 지우면 기록도 없어집니다. ⓘ › 💾 전체 백업 저장으로 파일을 남기세요.</p></div>' +
      '<p class="muted">따라 하기는 ⓘ › 📖 따라 하기에서 다시 볼 수 있습니다.</p><div class="row"><button class="btn" id="tuAgain">처음부터 다시</button><button class="btn primary" id="tuEnd" style="flex:1">시작하기</button></div>');
    b.querySelector('#tuAgain').addEventListener('click', start);
    b.querySelector('#tuEnd').addEventListener('click', function () { A().closeSheet(); });
  }
  function start() {
    if (on || !A().getProfile()) return;
    on = true; made = []; build(); document.body.classList.add('tutoring');
    go(0); timer = setInterval(tick, 200);
  }
  /* 처음 설정을 저장한 바로 뒤에 물음 */
  function offer(later) {
    var b = A().openSheet('📖 따라 하기', '<p>화면에 표시되는 곳을 차례로 누르며 연습합니다.</p>' +
      '<ul class="tu-list"><li>📍 지도를 길게 눌러 조사구 등록</li><li>🚗 길찾기</li><li>🚨 이 위치 보내기</li><li>🚨 출장다녀오겠습니다</li><li>📋 내 조사 장소</li></ul>' +
      '<p class="muted">연습 중에는 카톡과 문자를 보내지 않습니다. 연습으로 만든 조사구는 끝나면 지웁니다.</p>' +
      '<div class="row"><button class="btn" id="tuLater">나중에</button><button class="btn primary" id="tuGo" style="flex:1">따라 하기 시작</button></div>');
    b.querySelector('#tuGo').addEventListener('click', start);
    b.querySelector('#tuLater').addEventListener('click', function () { if (later) later(); else A().closeSheet(); });
  }
  /* 연습하다 창을 닫은 경우: 다음에 열 때 손대지 않은 연습 조사구만 지움 */
  function boot() { if (!on && ids().length) sweep(); }

  window.OdigoTutor = { offer: offer, start: start, boot: boot, active: function () { return on; } };
})();
