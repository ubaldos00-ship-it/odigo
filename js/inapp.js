/* 어디고 v6.1 앱 안 브라우저(카카오톡 등)에서 열렸을 때 「크롬으로 열기」 띠 (index.html·go.html 공용)
   · 카톡 등 앱 안 브라우저는 저장공간이 따로라 내 조사구 자료가 보이지 않음 → 평소 쓰는 브라우저로 다시 열게 함
   · 안드로이드: intent 주소로 크롬(com.android.chrome)을 지정해 엶
   · 아이폰: 크롬(googlechromes://) · 카카오톡이면 「사파리로 열기」(kakaotalk://web/openExternal)도 보임
   · 닫기(×)를 누르면 이 창에서는 다시 안 보임 */
(function () {
  'use strict';
  var ua = navigator.userAgent || '';
  var kakao = /KAKAOTALK/i.test(ua);
  var inapp = kakao || /NAVER\(inapp|Instagram|FBAN|FBAV|Line\/|DaumApps|everytimeApp|BAND\//i.test(ua);
  if (!inapp) return;
  try { if (sessionStorage.getItem('odigo_inappHide') === '1') return; } catch (e) {}
  var ios = /iPhone|iPad|iPod/.test(ua), android = /Android/i.test(ua);
  var url = location.href, noProto = url.replace(/^https?:\/\//, '');

  var btns = [];
  if (android) btns.push(['크롬으로 열기', 'intent://' + noProto + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(url) + ';end']);
  if (ios) {
    btns.push(['크롬으로 열기', url.replace(/^https:\/\//, 'googlechromes://').replace(/^http:\/\//, 'googlechrome://')]);
    if (kakao) btns.push(['사파리로 열기', 'kakaotalk://web/openExternal?url=' + encodeURIComponent(url)]);
  }
  if (!ios && !android && kakao) btns.push(['다른 브라우저로 열기', 'kakaotalk://web/openExternal?url=' + encodeURIComponent(url)]);
  if (!btns.length) return;

  function show() {
    var bar = document.createElement('div');
    bar.id = 'inappBar';
    bar.setAttribute('style', 'position:fixed;left:8px;right:8px;top:calc(8px + env(safe-area-inset-top));z-index:99999;background:#19352e;color:#fff;border-radius:12px;padding:10px 12px;box-shadow:0 4px 14px rgba(0,0,0,.3);font:13px/1.4 system-ui,-apple-system,"Apple SD Gothic Neo",sans-serif');
    bar.innerHTML = '<button type="button" data-x aria-label="닫기" style="float:right;border:0;background:none;color:#fff;font-size:20px;line-height:1;padding:0 2px">×</button>' +
      '<b>' + (kakao ? '카카오톡' : '앱') + ' 안에서 열렸습니다.</b><br>' + (/go\.html$/.test(location.pathname) ? '지도 앱이 안 열리면 브라우저로 열어 보세요.' : '내 자료는 평소 쓰는 브라우저에 있습니다.') +
      '<div style="display:flex;gap:6px;margin-top:8px">' + btns.map(function (b) {
        return '<a href="' + b[1] + '" style="flex:1;text-align:center;background:#f08c00;color:#fff;font-weight:800;border-radius:8px;padding:8px 4px;text-decoration:none">' + b[0] + '</a>';
      }).join('') + '</div>';
    bar.querySelector('[data-x]').addEventListener('click', function () {
      bar.remove(); try { sessionStorage.setItem('odigo_inappHide', '1'); } catch (e) {}
    });
    document.body.appendChild(bar);
  }
  if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
})();
