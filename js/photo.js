/* 어디고 v7.2 (2026-12-23) 사진 ↔ 조사구 연결(새 칸 siteId = 조사구 id만 저장, 이름은 저장하지 않음), 화면 색을 어디고 주황으로
   어디고 v7.1 (2026-12-23) 작물별 → 분류별(조사구 전경·답례품 우편함·응답자 …). 분류는 새 칸 cat에 저장하고 텐아르의 작물(crop) 값은 건드리지 않음
   어디고 v6.7 (2026-12-21) 사진 관리 — 텐아르 지도(map_libre v283) PhotoMod를 그대로 옮김
   · 사진 저장소 = 이 기기 브라우저 IndexedDB 「tenarPhotoDB」 → 같은 주소(ubaldos00-ship-it.github.io)의 텐아르와 같은 사진을 함께 봄
   · 사진의 GPS(EXIF)로 찍은 곳을 지도에 표시, 지역·분류·전체 목록, 뷰어·수정·삭제·백업
   · 어디고 연결: 지도 = OdigoApp.map, 알림 = OdigoApp.toast, 주소 = OdigoApp.addrDetail(카카오) */
(function(){
  function _odm(){ return (window.OdigoApp && OdigoApp.map) || null; }
  if (!window._tenarRevGeo) window._tenarRevGeo = function (lng, lat) {
    var A = window.OdigoApp;
    if (!A || !A.addrDetail) return Promise.resolve({ jibunAddress: '', roadAddress: '' });
    return A.addrDetail(lat, lng).then(function (d) { return { jibunAddress: (d && d.jibun) || '', roadAddress: (d && d.road) || '' }; }, function () { return { jibunAddress: '', roadAddress: '' }; });
  };
(function(){
try{
  /* ---------- 상수 ---------- */
  var VK='00EB5BC0-22B4-3B7E-89D1-341699F7CE05', VD='ubaldos00-ship-it.github.io';
  /* v7.1 어디고 사진 분류. id가 저장되는 값 → 이름(name)은 바꿔도 되고 id는 바꾸지 말 것 */
  var CATS=[
    {id:'site',name:'조사구 전경',e:'🏞️'},{id:'gate',name:'입구·진입로',e:'🚪'},{id:'mailbox',name:'답례품 우편함',e:'📬'},
    {id:'person',name:'응답자',e:'🙋'},{id:'absent',name:'부재중 안내문',e:'📝'},{id:'change',name:'변동(폐업·철거·공사)',e:'🏚️'},{id:'etc',name:'기타',e:'📦'}];
  var CAT_CROP={id:'crop',name:'작물(텐아르)',e:'🌾'}, CAT_NONE={id:'none',name:'미분류',e:'❔'};
  /* 분류가 없는 사진: 텐아르에서 작물을 고른 사진은 「작물(텐아르)」, 나머지는 「미분류」 */
  function catOf(p){ for(var i=0;i<CATS.length;i++) if(CATS[i].id===p.cat) return CATS[i]; return p.crop&&p.crop!=='미분류'?CAT_CROP:CAT_NONE; }
  function catTxt(p){ var c=catOf(p); return c.e+' '+(c===CAT_CROP?p.crop:c.name); }
  function catOpts(p){ var c=catOf(p); return (c===CAT_CROP||c===CAT_NONE?'<option value="" selected>'+esc(catTxt(p))+'</option>':'<option value="">(분류 비움)</option>')+CATS.map(function(x){return '<option value="'+x.id+'"'+(x===c?' selected':'')+'>'+x.e+' '+x.name+'</option>';}).join(''); }
  var LAYER_KEY='pm_layer_on';

  /* ---------- IndexedDB (공유 tenarPhotoDB) ---------- */
  var DB_NAME='tenarPhotoDB', DB_VER=1, _db=null;
  function idbOpen(){return new Promise(function(res,rej){ if(_db){res(_db);return;} var r=indexedDB.open(DB_NAME,DB_VER);
    r.onupgradeneeded=function(e){ var db=e.target.result;
      if(!db.objectStoreNames.contains('photos')){ var s=db.createObjectStore('photos',{keyPath:'id'});
        s.createIndex('crop','crop',{unique:false}); s.createIndex('sido','sido',{unique:false}); s.createIndex('dateTaken','dateTaken',{unique:false});
        s.createIndex('favorite','favorite',{unique:false}); s.createIndex('hasGps','hasGps',{unique:false}); s.createIndex('linkedSurveyId','linkedSurveyId',{unique:false}); }
      if(!db.objectStoreNames.contains('thumbs')) db.createObjectStore('thumbs',{keyPath:'id'});
      if(!db.objectStoreNames.contains('previews')) db.createObjectStore('previews',{keyPath:'id'});
      if(!db.objectStoreNames.contains('originals')) db.createObjectStore('originals',{keyPath:'id'});
      if(!db.objectStoreNames.contains('settings')) db.createObjectStore('settings',{keyPath:'k'}); };
    r.onsuccess=function(e){_db=e.target.result;res(_db);}; r.onerror=function(){rej(r.error);}; });}
  function tx(st,m){return idbOpen().then(function(db){return db.transaction(st,m);});}
  function put(st,v){return tx(st,'readwrite').then(function(t){return new Promise(function(res,rej){var q=t.objectStore(st).put(v);q.onsuccess=function(){res(v);};q.onerror=function(){rej(q.error);};});});}
  function get(st,k){return tx(st,'readonly').then(function(t){return new Promise(function(res,rej){var q=t.objectStore(st).get(k);q.onsuccess=function(){res(q.result);};q.onerror=function(){rej(q.error);};});});}
  function del(st,k){return tx(st,'readwrite').then(function(t){return new Promise(function(res,rej){var q=t.objectStore(st).delete(k);q.onsuccess=function(){res();};q.onerror=function(){rej(q.error);};});});}
  function all(st){return tx(st,'readonly').then(function(t){return new Promise(function(res,rej){var q=t.objectStore(st).getAll();q.onsuccess=function(){res(q.result||[]);};q.onerror=function(){rej(q.error);};});});}
  function getSettings(){return get('settings','app').then(function(s){return Object.assign({saveMode:'normal',keepOriginal:true},(s&&s.v)||{});});}   /* [v270] keepOriginal=원본 보관(고화질) */
  function setSettings(obj){ return getSettings().then(function(cur){ var v=Object.assign({},cur,obj); return put('settings',{id:'app',v:v}).then(function(){return v;}); }); }   /* [v270] 설정 저장 */

  /* ---------- EXIF(JPEG) ---------- */
  function parseExif(buf){ try{ var dv=new DataView(buf); if(dv.getUint16(0)!==0xFFD8) return {}; var off=2,len=dv.byteLength;
    while(off<len){ if(dv.getUint16(off)!==0xFFE1){ if((dv.getUint16(off)&0xFF00)!==0xFF00) break; off+=2+dv.getUint16(off+2); continue; }
      var app1=off+4; if(dv.getUint32(app1)!==0x45786966) return {}; var tiff=app1+6; var little=dv.getUint16(tiff)===0x4949;
      function u16(o){return dv.getUint16(o,little);} function u32(o){return dv.getUint32(o,little);}
      var ifd0=tiff+u32(tiff+4), out={}, gpsPtr=0, exifPtr=0;
      function rd(d,cb){ var n=u16(d); for(var i=0;i<n;i++){ var e=d+2+i*12; cb(u16(e),u16(e+2),u32(e+4),e+8); } }
      rd(ifd0,function(tag,ty,cn,vo){ if(tag===0x8825)gpsPtr=tiff+u32(vo); else if(tag===0x8769)exifPtr=tiff+u32(vo); else if(tag===0x0112)out.orientation=u16(vo); });
      if(exifPtr) rd(exifPtr,function(tag,ty,cn,vo){ if(tag===0x9003||tag===0x0132){ var p=(cn>4)?(tiff+u32(vo)):vo,s=''; for(var k=0;k<19&&k<cn;k++){var c=dv.getUint8(p+k);if(c)s+=String.fromCharCode(c);} if(s&&!out.dtRaw)out.dtRaw=s; } });
      if(gpsPtr){ var g={}; rd(gpsPtr,function(tag,ty,cn,vo){ if(tag===1||tag===3)g[tag]=String.fromCharCode(dv.getUint8(vo)); else if(tag===2||tag===4){ var p=tiff+u32(vo),a=[]; for(var k=0;k<3;k++){var nu=u32(p+k*8),de=u32(p+k*8+4)||1;a.push(nu/de);} g[tag]=a; } });
        if(g[2]&&g[4]){ var la=g[2][0]+g[2][1]/60+g[2][2]/3600; if(g[1]==='S')la=-la; var lo=g[4][0]+g[4][1]/60+g[4][2]/3600; if(g[3]==='W')lo=-lo; if(isFinite(la)&&isFinite(lo)){out.lat=la;out.lon=lo;} } }
      return out; } }catch(e){} return {}; }
  function dtFromRaw(raw){ if(!raw)return null; var m=raw.match(/(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2})/); if(!m)return null; return {date:m[1]+'-'+m[2]+'-'+m[3],time:m[4]+':'+m[5],ts:+new Date(m[1],m[2]-1,m[3],m[4],m[5])}; }

  /* ---------- 압축 ---------- */
  function loadImg(file){ return new Promise(function(res,rej){ var url=URL.createObjectURL(file),img=new Image(); img.onload=function(){res({img:img,url:url});}; img.onerror=function(){URL.revokeObjectURL(url);rej(new Error('decode'));}; img.src=url; }); }
  function drawScaled(img,maxEdge,o){ o=1;   /* [v265] 세로사진 잘림 수정 — <img>는 브라우저가 EXIF 방향 자동적용하므로 여기서 또 회전하면 2중회전=세로 잘림. 방향 무시(o=1). */
    var w=img.naturalWidth||img.width,h=img.naturalHeight||img.height,sc=Math.min(1,maxEdge/Math.max(w,h));
    var dw=Math.round(w*sc),dh=Math.round(h*sc),sw=(o>=5&&o<=8),cw=sw?dh:dw,ch=sw?dw:dh,cv=document.createElement('canvas'); cv.width=cw;cv.height=ch; var c=cv.getContext('2d');
    switch(o){case 2:c.translate(cw,0);c.scale(-1,1);break;case 3:c.translate(cw,ch);c.rotate(Math.PI);break;case 4:c.translate(0,ch);c.scale(1,-1);break;case 5:c.rotate(.5*Math.PI);c.scale(1,-1);break;case 6:c.rotate(.5*Math.PI);c.translate(0,-ch);break;case 7:c.rotate(.5*Math.PI);c.translate(cw,-ch);c.scale(-1,1);break;case 8:c.rotate(-.5*Math.PI);c.translate(-cw,0);break;}
    c.drawImage(img,0,0,dw,dh); return cv; }
  function cvBlob(cv,q){ return new Promise(function(res){ cv.toBlob(function(b){res(b);},'image/jpeg',q); }); }

  /* ---------- 역지오코딩 ---------- */
  function parseJibun(addr){ var o={sido:'',sigungu:'',emd:'',ri:'',full:addr||''}; var t=(addr||'').trim().split(/\s+/); if(!t[0])return o;
    o.sido=t[0]||''; o.sigungu=t[1]||'';
    var found=false;
    for(var i=2;i<t.length;i++){ if(/(읍|면|동|가|로|리)$/.test(t[i])){ if(/(읍|면|동)$/.test(t[i])){ o.emd=t[i]; if(/리$/.test(t[i+1]||'')) o.ri=t[i+1]; found=true; break; } } }
    if(!found){ o.emd=t[2]||''; if(/리$/.test(t[3]||'')) o.ri=t[3]; }
    return o; }
  function revGeo(lon,lat){
    if(typeof window._tenarRevGeo==='function'){
      try{ return window._tenarRevGeo(lon,lat).then(function(r){ var addr=(r&&(r.jibunAddress||r.roadAddress))||''; return parseJibun(addr); }).catch(function(){ return revGeoFetch(lon,lat); }); }catch(e){}
    }
    return revGeoFetch(lon,lat);
  }
  function revGeoFetch(lon,lat){ var u='https://api.vworld.kr/req/address?service=address&request=getAddress&version=2.0&crs=epsg:4326&point='+lon+','+lat+'&format=json&type=both&zipcode=false&simple=false&key='+encodeURIComponent(VK)+'&domain='+VD;
    return fetch(u).then(function(r){return r.json();}).then(function(j){ var o={sido:'',sigungu:'',emd:'',ri:'',full:''}; try{ var rs=j&&j.response&&j.response.result; if(rs&&rs.length){var s=rs[0].structure||{}; o.sido=s.level1||'';o.sigungu=s.level2||'';o.emd=s.level4L||s.level3||'';o.ri=s.level5||'';o.full=rs[0].text||'';} }catch(e){} return o; }).catch(function(){return {sido:'',sigungu:'',emd:'',ri:'',full:''};}); }
  /* [v259] 기존 사진 중 좌표는 있는데 지역이 비어있는 것 역지오코딩 보충(순차·최대 30장/회) */
  var _bfDone=false;
  function backfillRegions(){ if(_bfDone)return Promise.resolve(); _bfDone=true;
    var need=pmPhotos.filter(function(p){return p.hasGps&&isFinite(p.lat)&&isFinite(p.lon)&&!(p.sido||p.sigungu||p.emd);}).slice(0,30);
    if(!need.length)return Promise.resolve();
    var seq=Promise.resolve(); need.forEach(function(p){ seq=seq.then(function(){ return revGeo(p.lon,p.lat).then(function(g){ if(g&&(g.sido||g.sigungu||g.emd)){ p.sido=g.sido;p.sigungu=g.sigungu;p.emd=g.emd;p.ri=g.ri;p.addr=g.full||p.addr; p.updatedAt=kst(); return put('photos',strip(p)); } }); }); });
    return seq.then(function(){ renderMarkers(); if(sheet.classList.contains('show')) renderManagerIfOpen(); }); }

  /* ---------- 유틸 ---------- */
  function uuid(){return crypto.randomUUID?crypto.randomUUID():'p'+Date.now()+'-'+Math.random().toString(16).slice(2);}
  function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function kst(){return new Date(Date.now()+9*3600*1000).toISOString().replace('T',' ').slice(0,19)+' KST';}
  function strip(p){var o={};for(var k in p){if(k[0]==='_')continue;o[k]=p[k];}return o;}
  var SUPPORTED=/^image\/(jpeg|jpg|png|webp)$/i;
  function isHeic(f){return /heic|heif/i.test(f.type)||/\.(heic|heif)$/i.test(f.name||'');}
  function toast(m){ try{ if(window.OdigoApp&&OdigoApp.toast){OdigoApp.toast(m);return;} }catch(e){} var t=document.getElementById('pmToast'); if(!t){t=document.createElement('div');t.id='pmToast';document.body.appendChild(t);} t.className='pm-toast show'; t.textContent=m; clearTimeout(t._t); t._t=setTimeout(function(){t.className='pm-toast';},2200); }

  /* ---------- 상태 ---------- */
  var _map=null, pmPhotos=[], pmMarkers=[], layerOn=(localStorage.getItem(LAYER_KEY)!=='0'), pendPick=null;   /* [v260] 기본 ON — 전 지도에 사진 항상 표시(명시적 OFF만 숨김) */
  var vwList=[], vwIdx=0, pmFilter={cat:'',year:'',hasGps:'',ptype:''}, pmRF={sido:'',sigungu:'',emd:''}, _editId=null;
  var _selMode=false, _selIds={}, _gridReopen=null;   /* [v262] 사진관리 다중선택 */
  function uniqSort(arr){ var s=[],m={}; arr.forEach(function(x){ x=x||''; if(x&&!m[x]){m[x]=1;s.push(x);} }); return s.sort(); }

  /* ---------- CSS ---------- */
  (function(){ var s=document.createElement('style'); s.textContent=
    '.pm-mk{width:46px;height:46px;border-radius:10px;border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);background-size:cover;background-position:center;cursor:pointer}'+   /* [v261] position:relative 제거 — maplibre .maplibregl-marker{position:absolute}를 덮어써 마커가 문서흐름으로 세로로 쌓이던 버그 수정 */
    '.pm-mk .cnt{position:absolute;top:-8px;right:-8px;min-width:20px;height:20px;padding:0 5px;border-radius:11px;background:#dc2626;color:#fff;font-size:11.5px;font-weight:800;line-height:20px;text-align:center;border:1.5px solid #fff}'+
    '.pm-mk.nogps{border-color:#f59e0b}'+
    '.pm-bg{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:3000;display:none}.pm-bg.show{display:block}'+
    '.pm-sheet{position:fixed;left:0;right:0;bottom:0;max-height:90%;background:#fff;border-radius:16px 16px 0 0;z-index:3001;transform:translateY(100%);transition:transform .25s;display:flex;flex-direction:column}.pm-sheet.show{transform:translateY(0)}'+
    '.pm-sheet .hd{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid #e3e8e5}.pm-sheet .hd .t{font-size:16px;font-weight:800;flex:1;color:#c95f10}'+
    '.pm-sheet .hd button{background:#f0f0f0;border:0;border-radius:8px;padding:7px 11px;font-size:14px;font-weight:700}'+
    '.pm-body{padding:12px 14px;overflow:auto;-webkit-overflow-scrolling:touch}'+
    '.pm-tabs{display:flex;gap:6px;margin-bottom:10px}.pm-tabs button{flex:1;border:1.5px solid #f3d3b8;background:#fff;border-radius:9px;padding:8px;font-size:13px;font-weight:800;color:#c95f10}.pm-tabs button.on{background:#f07a22;color:#fff;border-color:#f07a22}'+
    '.pm-row{display:flex;gap:9px;align-items:center;margin:7px 0}.pm-row label{font-size:13px;font-weight:700;width:72px;flex:0 0 auto;color:#19352e}.pm-row input,.pm-row select,.pm-row textarea{flex:1;border:1.5px solid #f3d3b8;border-radius:9px;padding:9px;font-size:14px;font-family:inherit}'+
    '.pm-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:0;border-radius:10px;padding:11px 14px;font-size:14.5px;font-weight:800}.pm-btn.p{background:#f07a22;color:#fff}.pm-btn.g{background:#fff1e6;color:#c95f10}.pm-btn.d{background:#fde8e8;color:#b91c1c}'+
    '.pm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px}.pm-grid .c{position:relative;border:1px solid #e3e8e5;border-radius:10px;overflow:hidden;background:#fafafa}.pm-grid .c img{width:100%;height:92px;object-fit:cover;display:block}.pm-grid .c .cap{font-size:10.5px;padding:3px 5px;color:#4c5a55;line-height:1.3}'+
    '.pm-grid .c.sel{outline:3px solid #f07a22;outline-offset:-3px}.pm-ck{position:absolute;top:5px;left:5px;width:22px;height:22px;border-radius:50%;background:rgba(255,255,255,.85);border:2px solid #f07a22;z-index:2}.pm-ck.on{background:#f07a22}.pm-ck.on::after{content:"✓";color:#fff;font-size:13px;font-weight:900;position:absolute;left:3px;top:-1px}'+   /* [v262] 다중선택 */
    '.pm-tree .node{border-bottom:1px solid #eef1f0}.pm-tree .nh{display:flex;align-items:center;gap:8px;padding:10px 4px;font-weight:700;cursor:pointer}.pm-tree .nh .cnt{color:#6b7a75;font-weight:700;font-size:12.5px}.pm-tree .ch{margin-left:16px}'+
    '.pm-prev{display:flex;gap:10px;border:1px solid #e3e8e5;border-radius:10px;padding:8px;margin-bottom:8px}.pm-prev img{width:66px;height:66px;object-fit:cover;border-radius:7px;flex:0 0 auto}.pm-prev .m{flex:1;min-width:0;font-size:12px;color:#4c5a55}'+
    '.pm-bd{display:inline-block;font-size:10.5px;font-weight:800;padding:1px 6px;border-radius:9px;margin-left:4px}.pm-bd.y{background:#fff1e6;color:#c95f10}.pm-bd.n{background:#eef1f0;color:#6b7a75}'+
    '#pmViewer{position:fixed;inset:0;background:#000;z-index:3100;display:none;flex-direction:column}#pmViewer.show{display:flex}#pmViewer .vt{display:flex;gap:8px;align-items:center;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 10px;color:#fff}#pmViewer .vt .t{flex:1;font-size:14px;font-weight:700}#pmViewer .vt button{background:rgba(255,255,255,.15);color:#fff;border:0;border-radius:8px;padding:7px 10px;font-weight:700}'+
    '#pmViewer .vi{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden;touch-action:none}#pmViewer .vi img{width:100%;height:100%;object-fit:contain;transform-origin:center center;will-change:transform}'+   /* [v261] 꽉 차게 · [v263] 핀치 확대 */'#pmViewer .nav{position:absolute;top:50%;transform:translateY(-50%);z-index:5;background:rgba(17,17,17,.62);color:#fff;border:1.5px solid rgba(255,255,255,.55);width:46px;height:46px;border-radius:50%;font-size:24px;font-weight:800;box-shadow:0 2px 8px rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center}#pmViewer .nav.p{left:10px}#pmViewer .nav.n{right:10px}#pmViewer .vm{color:#eee;font-size:13px;padding:12px 14px calc(env(safe-area-inset-bottom,0px) + 12px);background:#111;max-height:46%;overflow:auto}#pmViewer .vm .k{color:#9aa}'+
    '.pm-sitebox{border:1px solid #f3d3b8;border-radius:12px;padding:9px 10px;margin:10px 0}.pm-sitebox .h{font-weight:800;margin-bottom:6px}.pm-sitebox .st{display:flex;gap:7px;overflow-x:auto;padding-bottom:4px}.pm-sitebox .st button{flex:0 0 78px;border:1px solid #e3e8e5;border-radius:9px;padding:0;overflow:hidden;background:#fafafa;font-size:10.5px;color:#4c5a55}.pm-sitebox .st img{width:78px;height:70px;object-fit:cover;display:block}.pm-sitebox .bt{display:flex;gap:6px;margin-top:7px;flex-wrap:wrap}.pm-sitebox .bt .pm-mini{flex:1;padding:8px 6px;white-space:nowrap}'+
    '.pm-sel{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid #eef1f0;background:#fff;padding:10px 4px;font-size:14px}.pm-sel small{display:block;color:#6b7a75;font-size:12px}.pm-link{border:0;background:none;color:#ffb27a;font-weight:800;font-size:inherit;padding:0;text-decoration:underline}'+
    '.pm-hint{font-size:12px;color:#6b7a75;margin:6px 0}'+
    '.pm-toast{position:fixed;left:50%;bottom:92px;transform:translateX(-50%);background:rgba(20,20,20,.92);color:#fff;padding:10px 16px;border-radius:22px;font-size:13.5px;z-index:3200;opacity:0;transition:opacity .2s;pointer-events:none;max-width:86%;text-align:center}.pm-toast.show{opacity:1}'+
    '.pm-mini{font-size:12px;font-weight:700;border:1.5px solid #f3d3b8;background:#fff;border-radius:7px;padding:5px 8px;color:#c95f10}'+
    '.pm-chip{font-size:12.5px;font-weight:700;border:1.5px solid #f3d3b8;background:#fff;border-radius:16px;padding:6px 11px;color:#c95f10;margin:3px 4px 0 0}.pm-chip.on{background:#f07a22;color:#fff;border-color:#f07a22}.pm-chips{display:flex;flex-wrap:wrap;margin:6px 0}'+
    '.pm-crop-wrap{position:relative;max-height:50vh;display:flex;justify-content:center;background:#000;border-radius:8px;overflow:hidden}.pm-crop-wrap img{max-width:100%;max-height:50vh;object-fit:contain}.pm-crop-box{position:absolute;border:2px solid #f07a22;box-shadow:0 0 0 2000px rgba(0,0,0,.45)}'+
    '.pm-ch{position:absolute;width:24px;height:24px;background:#f07a22;border:2.5px solid #fff;border-radius:50%;touch-action:none;z-index:2}.pm-ch[data-c="tl"]{left:-12px;top:-12px}.pm-ch[data-c="tr"]{right:-12px;top:-12px}.pm-ch[data-c="bl"]{left:-12px;bottom:-12px}.pm-ch[data-c="br"]{right:-12px;bottom:-12px}'+   /* [v261] 자르기 모서리 드래그 핸들 */
    '.pm-grip{height:20px;flex:0 0 auto;display:flex;align-items:center;justify-content:center;cursor:ns-resize;touch-action:none}.pm-grip::before{content:"";width:42px;height:5px;border-radius:3px;background:#d8dedb}'+
    '.pm-hd-ctl{display:flex;gap:6px;flex:0 0 auto}.pm-hd-ctl button{background:#f0f0f0;border:0;border-radius:8px;padding:7px 10px;font-size:15px;line-height:1;font-weight:700}.pm-hd-ctl button#pmBack[data-off="1"]{display:none}'+   /* [v260] 통일 헤더: 제목 좌, 뒤로/최소화/닫기 우 */
    '.pm-sheet.min{height:auto!important}.pm-sheet.min .pm-body{display:none}.pm-sheet.min .pm-grip{opacity:.4}'+
    '#pmViewer .vt .vbtn{background:rgba(255,255,255,.15);color:#fff;border:0;border-radius:8px;padding:7px 10px;font-weight:700;font-size:13px}#pmViewer .vm .vbtn2{flex:1 1 auto}'+
    '#pmDraw{position:fixed;inset:0;background:#111;z-index:3300;display:none;flex-direction:column}#pmDraw.show{display:flex}'+   /* [v263] 사진 그리기(펜) */
    '#pmDraw .dh{display:flex;align-items:center;gap:8px;padding:calc(env(safe-area-inset-top,0px) + 12px) 12px 10px;color:#fff}'+   /* [v264] PWA 노치/상태바에 취소·저장 가림 방지 */'#pmDraw .dh .t{flex:1;font-weight:800}#pmDraw .dh button{border:0;border-radius:9px;padding:9px 13px;font-weight:800;font-size:14px}#pmDraw .dh .cancel{background:#333;color:#fff}#pmDraw .dh .save{background:#f07a22;color:#fff}'+
    '#pmDraw .dc{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:auto;padding:6px}#pmDraw canvas{max-width:100%;max-height:100%;background:#000;touch-action:none;border-radius:4px}'+
    '#pmDraw .dt{display:flex;flex-wrap:wrap;gap:7px;align-items:center;padding:10px 12px calc(env(safe-area-inset-bottom,0px) + 10px);background:#1b1b1b}#pmDraw .dt button{border:0;border-radius:8px;padding:8px 10px;font-weight:800;font-size:13px;background:#333;color:#fff}#pmDraw .dt button.on{outline:2px solid #fff}'+
    '#pmDraw .dcol{width:26px;height:26px;border-radius:50%;border:2px solid #fff;padding:0}#pmDraw .dcol.on{outline:3px solid #8ad}';
    document.head.appendChild(s); })();

  /* ---------- DOM: 시트/뷰어/입력 ---------- */
  var bg=document.createElement('div'); bg.className='pm-bg'; bg.id='pmBg';
  var sheet=document.createElement('div'); sheet.className='pm-sheet'; sheet.id='pmSheet';
  sheet.innerHTML='<div class="pm-grip" id="pmGrip"></div><div class="hd"><div class="t" id="pmTitle">사진 관리</div><div class="pm-hd-ctl"><button id="pmBack" data-off="1" title="뒤로">⬅️</button><button id="pmMin" title="최소화">➖</button><button id="pmX" title="닫기">✖️</button></div></div><div class="pm-body" id="pmBody"></div>';
  var viewer=document.createElement('div'); viewer.id='pmViewer';
  viewer.innerHTML='<div class="vt"><div class="t" id="pmvT"></div><button class="vbtn" id="pmvBack">⬅️ 사진관리</button></div><div class="vi"><button class="nav p" id="pmvP">‹</button><img id="pmvImg" alt=""><video id="pmvVid" controls playsinline webkit-playsinline style="display:none;width:100%;height:100%;object-fit:contain;background:#000"></video><button class="nav n" id="pmvN">›</button></div><div class="vm" id="pmvM"></div>';   /* [v274] 동영상 재생용 video */
  var drawEl=document.createElement('div'); drawEl.id='pmDraw';   /* [v263] 사진 그리기 오버레이 */
  drawEl.innerHTML='<div class="dh"><button class="cancel" id="pmDCancel">취소</button><div class="t">사진에 그리기</div><button class="save" id="pmDSave">저장</button></div><div class="dc"><canvas id="pmDcv"></canvas></div><div class="dt" id="pmDtools"></div>';
  var _vz={scale:1,tx:0,ty:0};   /* [v263] 뷰어 핀치 확대 상태 */
  function vzApply(){ var img=document.getElementById('pmvImg'); if(img)img.style.transform='translate('+_vz.tx+'px,'+_vz.ty+'px) scale('+_vz.scale+')'; }
  function vzReset(){ _vz={scale:1,tx:0,ty:0}; vzApply(); }
  var fin=document.createElement('input'); fin.type='file'; fin.accept='image/*,video/*'; fin.multiple=true; fin.style.display='none';   /* [v274] 동영상도 */
  var cin=document.createElement('input'); cin.type='file'; cin.accept='image/*,video/*'; cin.setAttribute('capture','environment'); cin.style.display='none';   /* [v274] 동영상도 */
  var jin=document.createElement('input'); jin.type='file'; jin.accept='application/json,.json'; jin.style.display='none';   /* [v270] 백업 복원용 */
  document.addEventListener('DOMContentLoaded',attachDom); if(document.readyState!=='loading') attachDom();
  function attachDom(){ if(bg._a)return; bg._a=1; [bg,sheet,viewer,drawEl,fin,cin,jin].forEach(function(n){document.body.appendChild(n);});
    bg.onclick=closeSheet;
    document.getElementById('pmBack').onclick=function(){ if(typeof _backFn==='function') _backFn(); };
    document.getElementById('pmMin').onclick=function(){ sheet.classList.toggle('min'); };
    document.getElementById('pmX').onclick=closeSheet;
    document.getElementById('pmTitle').onclick=function(){ if(sheet.classList.contains('min')) sheet.classList.remove('min'); };
    /* [v259] 시트 상단 손잡이 드래그로 팝업 높이 조절 */
    var grip=document.getElementById('pmGrip'), dragY=null, dragH=0;
    if(grip){ grip.addEventListener('pointerdown',function(e){ dragY=e.clientY; dragH=sheet.getBoundingClientRect().height; try{grip.setPointerCapture(e.pointerId);}catch(_){} e.preventDefault(); });
      grip.addEventListener('pointermove',function(e){ if(dragY==null)return; var dy=e.clientY-dragY; var nh=Math.max(window.innerHeight*0.3,Math.min(window.innerHeight*0.92,dragH-dy)); sheet.style.height=nh+'px'; _pkSheetH=nh+'px'; });
      grip.addEventListener('pointerup',function(e){ dragY=null; try{grip.releasePointerCapture(e.pointerId);}catch(_){} }); }
    document.getElementById('pmvBack').onclick=viewerBack;   /* [v261] 진입 경로대로 */
    document.getElementById('pmvP').onclick=function(){viewerPrev();};   /* [v267] 순환 */
    document.getElementById('pmvN').onclick=function(){viewerNext();};
    /* [v263] 뷰어 핀치 확대·이동·더블탭 · [v267] 스와이프(좌=다음·우=이전) */
    var vi=viewer.querySelector('.vi'), _vs=null, _ltap=0;
    function _dist(t){return Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);}
    vi.addEventListener('touchstart',function(e){ var _cp=vwList[vwIdx]; if(_cp&&_cp.isVideo){_vs=null;return;}   /* [v274] 동영상은 네이티브 컨트롤(재생·스크러빙) 사용, 커스텀 스와이프/핀치 끔 */
      if(e.touches.length===2){ _vs={d:_dist(e.touches),s:_vz.scale}; e.preventDefault(); } else if(e.touches.length===1){ if(_vz.scale>1){ _vs={pan:true,x:e.touches[0].clientX,y:e.touches[0].clientY,tx:_vz.tx,ty:_vz.ty}; } else { _vs={sw:true,x:e.touches[0].clientX,y:e.touches[0].clientY,t:Date.now()}; } } },{passive:false});
    vi.addEventListener('touchmove',function(e){ if(!_vs)return; if(e.touches.length===2&&!_vs.pan&&!_vs.sw){ _vz.scale=Math.max(1,Math.min(8,_vs.s*_dist(e.touches)/_vs.d)); vzApply(); e.preventDefault(); } else if(_vs.pan&&e.touches.length===1){ _vz.tx=_vs.tx+(e.touches[0].clientX-_vs.x); _vz.ty=_vs.ty+(e.touches[0].clientY-_vs.y); vzApply(); e.preventDefault(); } },{passive:false});
    vi.addEventListener('touchend',function(e){ if(e.touches.length>0){_vs=null;return;} var now=Date.now(),tgt=e.target,isNav=tgt&&tgt.classList&&tgt.classList.contains('nav');
      if(_vs&&_vs.sw&&_vz.scale<=1){ var ct=e.changedTouches&&e.changedTouches[0]; if(ct){ var dx=ct.clientX-_vs.x,dy=ct.clientY-_vs.y,dt=now-_vs.t; if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.3&&dt<700){ if(dx<0)viewerNext(); else viewerPrev(); _vs=null; return; } } }   /* [v267] 좌스와이프=다음·우=이전 */
      if(!isNav&&now-_ltap<300){ if(_vz.scale>1)vzReset(); else {_vz.scale=2.5;vzApply();} } _ltap=now; if(_vz.scale<=1){_vz.tx=0;_vz.ty=0;vzApply();} _vs=null; });
    /* [v263] 그리기 오버레이 */
    document.getElementById('pmDCancel').onclick=drawCancel;
    document.getElementById('pmDSave').onclick=drawSave;
    var dcv=document.getElementById('pmDcv');
    function dpt(e){ var r=dcv.getBoundingClientRect(); var c=(e.touches&&e.touches[0])||e; return {x:(c.clientX-r.left)*(dcv.width/r.width),y:(c.clientY-r.top)*(dcv.height/r.height)}; }
    dcv.addEventListener('pointerdown',function(e){ if(!_draw)return; e.preventDefault(); var pt=dpt(e);
      if(_draw.mode==='text'){ var t=window.prompt('사진에 적을 글씨'); if(t){ _draw.items.push({type:'text',x:pt.x,y:pt.y,text:t,color:_draw.color,size:Math.max(18,_draw.width*5)}); drawRedraw(); } return; }
      _draw.cur={type:'stroke',color:_draw.color,width:_draw.width,pts:[pt]}; _draw.items.push(_draw.cur); });
    dcv.addEventListener('pointermove',function(e){ if(!_draw||!_draw.cur)return; e.preventDefault(); _draw.cur.pts.push(dpt(e)); drawRedraw(); });
    window.addEventListener('pointerup',function(){ if(_draw)_draw.cur=null; });
    fin.onchange=function(){_camLocP=null;closeSheet();onFiles(this.files,false);this.value='';};
    cin.onchange=function(){if(!_camLocP)_camLocP=getDeviceLoc();closeSheet();onFiles(this.files,true);this.value='';};   /* [v273] 카메라 촬영은 기기 현재위치를 좌표로 사용 */
    jin.onchange=function(){ var f=this.files&&this.files[0]; this.value=''; if(f)doRestore(f); };   /* [v270] 백업 복원 */
    var pb=document.getElementById('pmBtn'); if(pb) pb.onclick=openManager;
  }
  var _pkSheetH=null, _backFn=null;
  function openSheet(title,html,backFn){ sheet.style.height=''; sheet.classList.remove('min'); _backFn=(typeof backFn==='function')?backFn:null;
    var bb=document.getElementById('pmBack'); if(bb) bb.setAttribute('data-off',_backFn?'0':'1');
    document.getElementById('pmTitle').textContent=title; document.getElementById('pmBody').innerHTML=html; bg.classList.add('show'); sheet.classList.add('show'); }
  function closeSheet(){ bg.classList.remove('show'); sheet.classList.remove('show'); }

  /* ---------- 지도 준비/마커 ---------- */
  function _pmHookMap(){ if(_map && !_map._pmHook){ _map._pmHook=1; _map.on('moveend',renderMarkers); _map.on('zoom',pmResize); _map.on('click',onMapClick); _map.on('load',renderMarkers); } }   /* v6.7 어디고는 지도가 먼저 있어 바로 연결 */
  function ensureMap(cb){ if(_odm()){_map=_odm(); _pmHookMap(); cb&&cb();return;} var n=0; var iv=setInterval(function(){ if(_odm()){_map=_odm();clearInterval(iv); if(!_map._pmHook){_map._pmHook=1; _map.on('moveend',renderMarkers); _map.on('zoom',pmResize); _map.on('click',onMapClick);} cb&&cb(); } else if(++n>40){clearInterval(iv);} },300); }
  function onMapClick(e){ if(pendPick){ var id=pendPick; pendPick=null; setPhotoLoc(id,e.lngLat.lng,e.lngLat.lat); } }
  function pmSizeFor(){ var z=_map?_map.getZoom():13; return Math.round(Math.max(14,Math.min(52,(z-8)*5+16))); }   /* [v260] 줌 축소=더 작게, 확대=크게 */
  function pmResize(){ if(!_map)return; var sz=pmSizeFor(); pmMarkers.forEach(function(m){ try{ var e=m.getElement(); if(e){e.style.width=sz+'px';e.style.height=sz+'px';} }catch(_){} }); }   /* [v260] 줌 중 위치고정·크기만 부드럽게 조절 */
  function renderMarkers(){ if(!_map||!_map.loaded||!_map.loaded()) return; pmMarkers.forEach(function(m){m.remove();}); pmMarkers=[]; if(!layerOn) return;
    var gps=pmFiltered().filter(function(p){return p.hasGps&&isFinite(p.lat)&&isFinite(p.lon);});   /* [v260] 뷰포트 제한 제거 — 핀처럼 전 지도에 모두 표시(상한만) */
    if(gps.length>800) gps=gps.slice(0,800);
    var sz=pmSizeFor(); var CELL=Math.max(54, sz+12);   /* [v279] 화면격자 클러스터 — 축소하면 가까운 사진이 한 셀로 묶여 대표+갯수, 확대하면 셀이 나뉘어 분리 */
    var cells={}; gps.forEach(function(p){ var pt=_map.project([+p.lon,+p.lat]); var cx=Math.floor(pt.x/CELL),cy=Math.floor(pt.y/CELL),k=cx+'_'+cy; (cells[k]=cells[k]||[]).push(p); });
    Object.keys(cells).forEach(function(k){ var g=cells[k],rep=g[0]; var el=document.createElement('div'); el.className='pm-mk'+(rep.hasGps?'':' nogps'); el.style.backgroundImage='url('+rep._thumbURL+')'; el.style.width=sz+'px'; el.style.height=sz+'px';
      if(g.length>1){var c=document.createElement('div');c.className='cnt';c.textContent=g.length;el.appendChild(c);}
      el.onclick=function(ev){ev.stopPropagation();openViewerAll(rep,'map');};   /* [v262] 전체 사진 등록순으로 좌우 탐색 */
      pmMarkers.push(new maplibregl.Marker({element:el,anchor:'center'}).setLngLat([+rep.lon,+rep.lat]).addTo(_map)); });
  }
  function pmFiltered(){ return pmPhotos.filter(function(p){
    if(pmFilter.cat&&catOf(p).id!==pmFilter.cat) return false;
    if(pmFilter.ptype&&p.ptype!==pmFilter.ptype) return false;
    if(pmFilter.hasGps==='1'&&!p.hasGps) return false;
    if(pmFilter.hasGps==='0'&&p.hasGps) return false;
    if(pmFilter.year&&(p.dateTaken||'').slice(0,4)!==pmFilter.year) return false;
    return true; }); }

  function reload(){ return Promise.all([all('photos'),all('thumbs')]).then(function(a){ var thumbs={}; a[1].forEach(function(t){thumbs[t.id]=t.blob;});
    pmPhotos.forEach(function(p){if(p._thumbURL)URL.revokeObjectURL(p._thumbURL);if(p._previewURL)URL.revokeObjectURL(p._previewURL);});
    pmPhotos=a[0].map(function(m){var p=Object.assign({},m);var tb=thumbs[m.id];if(tb)p._thumbURL=URL.createObjectURL(tb);return p;});
    renderMarkers(); drawBox2(); return pmPhotos; }); }
  function ensurePreview(p){ if(p._previewURL)return Promise.resolve(p._previewURL);
    var _og=p.edited?Promise.resolve(null):get('originals',p.id);   /* [v269] 편집본은 원본 대신 편집 preview 사용(원본 파일은 저장소에 그대로 유지) */
    return _og.then(function(o){ if(o&&o.blob){ p._previewURL=URL.createObjectURL(o.blob); return p._previewURL; }   /* [v268] 원본 있으면 원본 화질로(최대) */
      return get('previews',p.id).then(function(r){ if(r&&r.blob){p._previewURL=URL.createObjectURL(r.blob);return p._previewURL;} return p._thumbURL; }); }); }

  /* ---------- 레이어 토글 (레이어 시트 연동) ---------- */
  function setLayer(on){ layerOn=!!on; try{localStorage.setItem(LAYER_KEY,on?'1':'0');}catch(e){} renderMarkers(); }

  /* ---------- v7.2 조사구 연결 ----------
     사진에는 조사구 id(siteId)만 저장. 조사구가 지워지면 사진은 남고 연결만 없는 것으로 봄(백업으로 조사구를 되살리면 다시 이어짐) */
  function sites(){ try{ return OdigoApp.data.sites()||[]; }catch(e){ return []; } }
  function siteOf(id){ if(!id)return null; var l=sites(); for(var i=0;i<l.length;i++) if(l[i].id===id) return l[i]; return null; }
  function siteNm(st){ return st?OdigoApp.dispName(st):''; }
  function okLoc(o){ return !!o&&o.lat!=null&&isFinite(o.lat)&&(o.lng!=null||o.lon!=null); }
  function distTo(p,st){ var a=+p.lat,b=+p.lon,c=+st.lat,d=+st.lng,k=Math.PI/180; return Math.hypot((c-a)*110540,(d-b)*111320*Math.cos((a+c)/2*k)); }
  function fmtDist(m){ return m<1000?Math.round(m)+'m':(m/1000).toFixed(1)+'km'; }
  /* 연결(id='' 이면 해제). 위치가 없는 사진은 조사구 위치를 씀(locFromSite) → 해제하면 그 위치도 지움. 사진 자체의 위치는 건드리지 않음 */
  function setSite(p,id){ var st=siteOf(id); p.siteId=st?st.id:'';
    if(p.locFromSite){ p.lat=null;p.lon=null;p.hasGps=0;p.locFromSite=0;p.sido=p.sigungu=p.emd=p.ri=p.addr=''; }
    if(st&&!p.hasGps&&okLoc(st)){ p.lat=+st.lat;p.lon=+st.lng;p.hasGps=1;p.locFromSite=1; }
    return st; }
  function linkSaved(p,id){ setSite(p,id); p.updatedAt=kst();
    var g=p.locFromSite?revGeo(p.lon,p.lat).then(function(a){ p.sido=a.sido;p.sigungu=a.sigungu;p.emd=a.emd;p.ri=a.ri;p.addr=a.full; },function(){}):Promise.resolve();
    return g.then(function(){ return put('photos',strip(p)); }); }
  /* 조사구 고르기: 사진 위치에서 가까운 순. near = {lat,lon}|null */
  var _sp=null;
  function sitePicker(near,cur,onPick,back){ _sp={near:near&&near.hasGps?near:null,cur:cur||'',on:onPick,q:''};
    openSheet('조사구 고르기','<div class="pm-row"><input id="pmSpQ" placeholder="이름·주소·조사구 검색" oninput="PM._spQ(this.value)"></div>'+(_sp.near?'<div class="pm-hint">사진을 찍은 곳에서 가까운 순서입니다.</div>':'')+(siteOf(_sp.cur)?'<button class="pm-btn d" style="width:100%;margin-bottom:6px" onclick="PM._spSel(\'\')">연결 끊기</button>':'')+'<div id="pmSpL"></div>',back); spDraw(); }
  function spDraw(){ var q=_sp.q.trim().toLowerCase(), l=sites().map(function(s){return {s:s,n:siteNm(s),d:_sp.near&&okLoc(s)?distTo(_sp.near,s):null};})
      .filter(function(x){return !q||(x.n+' '+(x.s.addr||'')+' '+(x.s.josaguNo||'')).toLowerCase().indexOf(q)>=0;})
      .sort(function(a,b){return a.d!=null&&b.d!=null?a.d-b.d:a.d!=null?-1:b.d!=null?1:(a.n<b.n?-1:a.n>b.n?1:0);});
    var e=document.getElementById('pmSpL'); if(!e)return;
    e.innerHTML=l.slice(0,80).map(function(x){return '<button class="pm-sel" onclick="PM._spSel(\''+enc(x.s.id)+'\')"><b>'+(x.s.id===_sp.cur?'✓ ':'')+esc(x.n)+'</b>'+(x.d!=null?' <span style="color:#c95f10;font-weight:800">'+fmtDist(x.d)+'</span>':'')+'<small>'+esc(x.s.addr||'')+'</small></button>';}).join('')+(l.length>80?'<div class="pm-hint">80곳까지 보입니다. 검색으로 줄여 주세요.</div>':'')||'<div class="pm-hint">'+(sites().length?'검색 결과가 없습니다.':'저장한 조사구가 없습니다.')+'</div>'; }
  function byNew(a,b){ return (b.ts||0)-(a.ts||0)||((a.createdAt||'')<(b.createdAt||'')?1:-1); }
  function photosOf(id){ return pmPhotos.filter(function(p){return p.siteId===id;}).sort(byNew); }
  /* 조사구 카드 안의 사진 상자 (odigo.js openSite가 부름) */
  var _box=null, _regSite='';
  function mountSite(el,id){ if(!el)return; _box={el:el,id:id}; drawBox2(); }
  function drawBox2(){ if(!_box||!document.body.contains(_box.el))return; var id=_box.id,l=photosOf(id),k=enc(id);
    _box.el.innerHTML='<div class="pm-sitebox"><div class="h">🖼️ 사진 '+l.length+'장 <i class="beta-t">beta</i></div>'+(l.length?'<div class="st">'+l.map(function(p,i){return '<button type="button" onclick="PM._siteOpen(\''+k+'\','+i+')"><img alt="" src="'+(p._thumbURL||'')+'">'+esc(catTxt(p))+'</button>';}).join('')+'</div>':'')+
      '<div class="bt"><button type="button" class="pm-mini" onclick="PM._siteAdd(\''+k+'\',1)">📷 찍기</button><button type="button" class="pm-mini" onclick="PM._siteAdd(\''+k+'\',0)">🖼️ 가져오기</button><button type="button" class="pm-mini" onclick="PM._siteOld(\''+k+'\')">🔗 등록된 사진 연결</button></div></div>'; }
  /* 이미 등록한 사진 중 연결이 없는 것을 골라 한꺼번에 연결 */
  var _ol=null;
  function oldPicker(id){ var st=siteOf(id); if(!st)return; reload().then(function(){
      var l=pmPhotos.filter(function(p){return !siteOf(p.siteId);}).map(function(p){return {p:p,d:p.hasGps&&okLoc(p)&&okLoc(st)?distTo(p,st):null};}).sort(function(a,b){return a.d!=null&&b.d!=null?a.d-b.d:a.d!=null?-1:b.d!=null?1:byNew(a.p,b.p);});
      _ol={id:id,l:l,sel:{}}; oldDraw(); }); }
  function oldDraw(){ var n=Object.keys(_ol.sel).length, y=document.getElementById('pmBody').scrollTop;
    openSheet('사진 고르기',(_ol.l.length?'<div class="pm-hint">「'+esc(siteNm(siteOf(_ol.id)))+'」에 연결할 사진을 누르세요. 가까운 순서입니다.</div><div class="pm-grid">'+_ol.l.map(function(x,i){var on=_ol.sel[x.p.id];return '<div class="c'+(on?' sel':'')+'" onclick="PM._olT('+i+')"><div class="pm-ck'+(on?' on':'')+'"></div><img alt="" src="'+(x.p._thumbURL||'')+'"><div class="cap">'+esc(catTxt(x.p))+'<br>'+(x.p.dateTaken||'날짜?')+'<br>'+(x.d!=null?fmtDist(x.d):'위치없음')+'</div></div>';}).join('')+'</div>':'<div class="pm-hint">연결할 사진이 없습니다. 「📷 찍기」나 「🖼️ 가져오기」로 넣어 주세요.</div>')+
      '<div style="display:flex;gap:10px;margin-top:12px;position:sticky;bottom:0"><button class="pm-btn g" style="flex:1" onclick="PM._close()">취소</button>'+(_ol.l.length?'<button class="pm-btn p" style="flex:2" onclick="PM._olGo()">'+n+'장 연결</button>':'')+'</div>'); document.getElementById('pmBody').scrollTop=y; }

  /* ---------- 등록 ---------- */
  /* [v273] 카메라 촬영(capture) 사진은 iOS가 GPS EXIF를 제거하므로, 촬영 순간 기기 현재위치를 받아 좌표로 보충한다. */
  var _camLocP=null;   /* 카메라 배치의 기기 현재위치 Promise<{lat,lon,acc}|null> */
  function getDeviceLoc(){ return new Promise(function(res){ if(!navigator.geolocation){res(null);return;}
    navigator.geolocation.getCurrentPosition(function(p){ res({lat:p.coords.latitude,lon:p.coords.longitude,acc:p.coords.accuracy}); },
      function(){ res(null); }, {enableHighAccuracy:true,maximumAge:10000,timeout:8000}); }); }
  function onFiles(files,fromCam){ if(!files||!files.length)return; var arr=Array.prototype.slice.call(files);
    if(arr.length>30){ toast('한 번에 최대 30장까지 등록합니다.'); arr=arr.slice(0,30); }   /* [v261] 등록 최대 30장 */
    toast('사진 분석 중…'); ensureMap();
    var out=[]; var seq=Promise.resolve();   /* [v261] 순차 처리 — 여러 장 동시 디코드로 일부가 작게/실패하던 문제 완화 */
    arr.forEach(function(f){ seq=seq.then(function(){ return analyze(f,fromCam).then(function(r){ out.push(r); }); }); });
    seq.then(function(){ _pending=out; if(_regSite&&siteOf(_regSite)) _pending.forEach(function(r){r.siteId=_regSite;}); _regSite=''; renderRegister(); }); }
  var _pending=[];
  /* [v274] 동영상 첫 프레임으로 썸네일(200px) 생성. 코덱 미지원 등 실패 시 ▶ 플레이스홀더. */
  function videoPlaceholder(){ var cv=document.createElement('canvas'); cv.width=200;cv.height=200; var c=cv.getContext('2d'); c.fillStyle='#222';c.fillRect(0,0,200,200); c.fillStyle='#fff'; c.beginPath(); c.moveTo(80,66);c.lineTo(80,134);c.lineTo(140,100);c.closePath(); c.fill(); c.font='bold 18px sans-serif';c.textAlign='center';c.fillText('동영상',100,170); return new Promise(function(res){ cv.toBlob(function(b){res(b);},'image/jpeg',.8); }); }
  function videoThumb(file){ return new Promise(function(res){ var url=URL.createObjectURL(file); var v=document.createElement('video'); v.muted=true;v.playsInline=true;v.preload='metadata';
    var done=false; function fin2(blob){ if(done)return; done=true; try{URL.revokeObjectURL(url);}catch(_){} res(blob); }
    function grab(){ try{ var w=v.videoWidth,h=v.videoHeight; if(!w||!h){ videoPlaceholder().then(fin2); return; } var mx=200,sc=Math.min(1,mx/Math.max(w,h)); var cv=document.createElement('canvas'); cv.width=Math.round(w*sc);cv.height=Math.round(h*sc); cv.getContext('2d').drawImage(v,0,0,cv.width,cv.height); cv.toBlob(function(b){ fin2(b||null); if(!b)videoPlaceholder().then(fin2); },'image/jpeg',.72); }catch(e){ videoPlaceholder().then(fin2); } }
    v.onloadeddata=function(){ try{ v.currentTime=Math.min(0.1,(v.duration||1)/3); }catch(e){ grab(); } };
    v.onseeked=grab; v.onerror=function(){ videoPlaceholder().then(fin2); };
    setTimeout(function(){ if(!done){ if(v.readyState>=2)grab(); else videoPlaceholder().then(fin2); } },3500);
    v.src=url; }); }
  function analyze(file,fromCam){ var rec={_file:file,name:file.name,size:file.size,mime:file.type,warn:''};
    var isVid=/^video\//i.test(file.type); rec.isVideo=isVid?1:0;
    var ep=(!isVid&&/jpe?g/i.test(file.type))?file.arrayBuffer().then(parseExif):Promise.resolve({});
    return ep.then(function(ex){ rec.exif=ex||{}; if(!isVid&&ex&&isFinite(ex.lat)&&isFinite(ex.lon)){rec.lat=ex.lat;rec.lon=ex.lon;rec.hasGps=1;}else rec.hasGps=0;
      var dt=dtFromRaw(ex&&ex.dtRaw); if(dt){rec.dateTaken=dt.date;rec.timeTaken=dt.time;rec.ts=dt.ts;}
      if(!isVid){ if(isHeic(file))rec.warn='HEIC/HEIF는 기기에 따라 미리보기가 안 될 수 있습니다.'; else if(!SUPPORTED.test(file.type))rec.warn='지원하지 않는 형식일 수 있습니다.'; }
      /* [v273] EXIF에 GPS가 없고 카메라 촬영이면 기기 현재위치를 좌표로 보충(+날짜는 현재로). 동영상도 동일. */
      var locP=(!rec.hasGps&&fromCam&&_camLocP)?_camLocP.then(function(loc){ if(loc&&isFinite(loc.lat)&&isFinite(loc.lon)){ rec.lat=loc.lat;rec.lon=loc.lon;rec.hasGps=1;rec.gpsFromDevice=1;
          if(!rec.dateTaken){ var d=new Date(); var p2=function(n){return(n<10?'0':'')+n;}; rec.dateTaken=d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()); rec.timeTaken=p2(d.getHours())+':'+p2(d.getMinutes()); rec.ts=d.getTime(); } } }):Promise.resolve();
      return locP.then(function(){
        if(isVid){ /* [v274] 동영상: 첫프레임 썸네일, 원본 동영상 blob을 저장(previewBlob 없음) */
          return videoThumb(file).then(function(tb){ rec.thumbBlob=tb; rec.previewBlob=null; if(tb)rec.thumbURL=URL.createObjectURL(tb); return rec; }); }
        return loadImg(file).then(function(o){ var or=(rec.exif&&rec.exif.orientation)||1; return Promise.all([cvBlob(drawScaled(o.img,200,or),.72),cvBlob(drawScaled(o.img,4096,or),.85)]).then(function(bl){ URL.revokeObjectURL(o.url); rec.thumbBlob=bl[0];rec.previewBlob=bl[1];rec.thumbURL=URL.createObjectURL(bl[0]); return rec; }); })
          .catch(function(){ rec.warn=rec.warn||'이미지를 불러오지 못했습니다(형식 미지원).'; return rec; }); }); }); }
  function renderRegister(){
    openSheet('사진 등록',
      '<div class="pm-hint">사진별로 분류·메모 지정. 일괄 버튼으로 전체 적용도 됩니다. 사진을 탭하면 회전·자르기. 위치·날짜는 각 원본값 유지.<br>🙋 응답자 사진은 동의를 받고 찍어 주세요. 사진은 암호화 없이 이 기기에 저장됩니다.</div>'+
      '<div style="display:flex;gap:6px;margin-bottom:8px"><button class="pm-mini" onclick="PM._bulk(\'cat\')">🗂️ 분류 일괄</button><button class="pm-mini" onclick="PM._bulk(\'site\')">📌 조사구 일괄</button><button class="pm-mini" onclick="PM._bulk(\'memo\')">메모 일괄</button></div>'+
      _pending.map(prevItem).join('')+
      '<div style="display:flex;gap:10px;margin-top:12px"><button class="pm-btn g" style="flex:1" onclick="PM._close()">취소</button><button class="pm-btn p" style="flex:2" onclick="PM._commit()">'+_pending.length+'장 등록</button></div>'); }
  function prevItem(r,i){ var gps=r.hasGps?('<span class="pm-bd y">'+(r.gpsFromDevice?'현위치':'GPS')+'</span>'):'<span class="pm-bd n">위치없음</span>'; var dt=r.dateTaken?(r.dateTaken+' '+(r.timeTaken||'')):'<span style="color:#c08">날짜 미확인</span>';
    var vtag=r.isVideo?'<span class="pm-bd y" style="background:#334">▶ 동영상</span>':'';
    var thumbHtml=r.thumbURL?('<img src="'+r.thumbURL+'"'+(r.isVideo?'':' onclick="PM._cropOpen('+i+')"')+'>'):'<div style="width:66px;height:66px;background:#eee;border-radius:7px"></div>';
    var editBtns=r.isVideo?'':'<button class="pm-mini" onclick="PM._rot('+i+')">↻ 회전</button><button class="pm-mini" onclick="PM._cropOpen('+i+')">✂ 자르기</button>';
    return '<div class="pm-prev">'+thumbHtml+
      '<div class="m"><div><b>'+esc(r.name)+'</b> '+gps+' '+vtag+'</div><div>'+dt+'</div>'+
      '<div style="margin-top:4px;display:flex;gap:5px;flex-wrap:wrap"><select class="pm-mini" onchange="PM._set('+i+',\'cat\',this.value)">'+catOpts(r)+'</select><button class="pm-mini" onclick="PM._regSite('+i+')">📌 '+esc(siteNm(siteOf(r.siteId))||'조사구 연결')+' ▾</button>'+editBtns+'</div>'+
      '<div style="margin-top:4px;display:flex;gap:5px"><input class="pm-mini" style="flex:1" placeholder="메모" value="'+esc(r.memo||'')+'" oninput="PM._set('+i+',\'memo\',this.value)"></div>'+
      (r.warn?'<div style="color:#b8860b;font-size:11px">⚠ '+esc(r.warn)+'</div>':'')+'</div></div>'; }
  function commit(){ var ok=_pending.filter(function(r){return r.thumbBlob;}); if(!ok.length){toast('등록 가능한 사진이 없습니다.');return;} toast('등록 중…');
    var seq=Promise.resolve(); ok.forEach(function(r){ seq=seq.then(function(){ setSite(r,r.siteId); var geo=r.hasGps?revGeo(r.lon,r.lat):Promise.resolve({sido:'',sigungu:'',emd:'',ri:'',full:''});
      return geo.then(function(g){ var id=uuid(),now=kst(); var rec={id:id,title:'',siteId:r.siteId||'',locFromSite:r.locFromSite?1:0,cat:r.cat||'',crop:'미분류',cropCode:'',ptype:'조사 현장',target:'',memo:r.memo||'',lat:r.hasGps?r.lat:null,lon:r.hasGps?r.lon:null,hasGps:r.hasGps?1:0,gpsFromDevice:r.gpsFromDevice?1:0,isVideo:r.isVideo?1:0,sido:g.sido,sigungu:g.sigungu,emd:g.emd,ri:g.ri,addr:g.full,dateTaken:r.dateTaken||'',timeTaken:r.timeTaken||'',ts:r.ts||0,favorite:0,linkedSurveyId:'',mime:r.mime,origSize:r.size,createdAt:now,updatedAt:now};
        return getSettings().then(function(st){ var ps=[put('photos',rec),put('thumbs',{id:id,blob:r.thumbBlob})];
          var renderable=r._file&&/^image\/(jpeg|jpg|png|webp)$/i.test(r._file.type||'');
          if(r.isVideo){ ps.push(put('originals',{id:id,blob:r._file})); }   /* [v274] 동영상은 원본 blob을 originals에 저장(뷰어=video 재생), preview 없음 */
          else if(st.saveMode==='light'){ /* 썸네일만 */ }
          else if(st.keepOriginal&&renderable){ ps.push(put('originals',{id:id,blob:r._file})); }   /* [v270] 원본 보관: 원본만(뷰어=원본), 4096 preview 생략해 용량 절약 */
          else { ps.push(put('previews',{id:id,blob:r.previewBlob})); }   /* [v270] 절약모드 또는 HEIC: 4096 preview를 뷰어용으로 */
          return Promise.all(ps); }); }); }); });
    seq.then(function(){ closeSheet(); toast(ok.length+'장 등록 완료'); setLayer(true); return reload().then(function(){ renderMarkers(); }); })
      .catch(function(e){ var q=e&&(e.name==='QuotaExceededError'||/quota/i.test(e.name||e.message||'')); toast(q?'⚠ 저장공간이 부족해 일부 사진이 저장되지 않았습니다.\n설정에서 「원본 보관」을 끄거나, 사진을 백업 후 정리하세요.':'일부 사진 저장에 실패했습니다.'); try{setLayer(true);reload().then(function(){renderMarkers();});}catch(_){} }); }   /* [v270] 쿼터 초과 안내 */

  /* ---------- 관리 팝업(탭) ---------- */
  var curTab='all';   /* [v271] 사진 버튼 누르면 「전체」가 먼저 보이게(기존 region) */
  function openManager(){ ensureMap(); reload().then(function(){ renderManager(); backfillRegions(); }); }
  function renderManager(){ _gridReopen=renderManager;   /* [v262] 선택 재렌더 대상 */
    var n=pmPhotos.length, withGps=pmPhotos.filter(function(p){return p.hasGps;}).length;
    var head='<div style="display:flex;gap:8px;margin-bottom:10px"><button class="pm-btn p" style="flex:1" onclick="PM._pick()">📷 사진 등록 및 가져오기</button><button class="pm-btn g" style="min-width:52px" onclick="PM._settings()" title="설정·백업">⚙</button></div>'+   /* [v270] 설정·백업 */
      '<div class="pm-hint">전체 '+n+'장 · 위치있음 '+withGps+' · 위치없음 '+(n-withGps)+'</div>'+
      '<div class="pm-tabs"><button class="'+(curTab==='region'?'on':'')+'" onclick="PM._tab(\'region\')">지역별</button><button class="'+(curTab==='site'?'on':'')+'" onclick="PM._tab(\'site\')">조사구별</button><button class="'+(curTab==='cat'?'on':'')+'" onclick="PM._tab(\'cat\')">분류별</button><button class="'+(curTab==='all'?'on':'')+'" onclick="PM._tab(\'all\')">전체</button></div>';
    var body=''; if(curTab==='region')body=regionTree(); else if(curTab==='site')body=siteList(); else if(curTab==='cat')body=catList(); else body=allView();
    openSheet('사진 관리',head+'<div id="pmTabBody">'+body+'</div>'); }
  function grp(arr,key){ var m={}; arr.forEach(function(p){var k=(p[key]||'').trim()||'(미지정)';(m[k]=m[k]||[]).push(p);}); return m; }
  function regionTree(){ if(!pmPhotos.length)return emptyHint();
    var pool=pmPhotos.filter(function(p){return (!pmRF.sido||p.sido===pmRF.sido)&&(!pmRF.sigungu||p.sigungu===pmRF.sigungu)&&(!pmRF.emd||p.emd===pmRF.emd);});
    var sidos=uniqSort(pmPhotos.map(function(p){return p.sido;}));
    var sgs=uniqSort(pmPhotos.filter(function(p){return !pmRF.sido||p.sido===pmRF.sido;}).map(function(p){return p.sigungu;}));
    var emds=uniqSort(pmPhotos.filter(function(p){return (!pmRF.sido||p.sido===pmRF.sido)&&(!pmRF.sigungu||p.sigungu===pmRF.sigungu);}).map(function(p){return p.emd;}));
    function selbox(id,cur,arr,lbl){ return '<select onchange="PM._rf(\''+id+'\',this.value)" style="flex:1;min-width:0;border:1.5px solid #f3d3b8;border-radius:8px;padding:7px"><option value="">'+lbl+'</option>'+arr.map(function(x){return '<option'+(cur===x?' selected':'')+'>'+esc(x)+'</option>';}).join('')+'</select>'; }
    var bar='<div style="display:flex;gap:6px;margin-bottom:8px">'+selbox('sido',pmRF.sido,sidos,'시도')+selbox('sigungu',pmRF.sigungu,sgs,'시군구')+selbox('emd',pmRF.emd,emds,'읍면동')+'</div>';
    if(pmRF.sido||pmRF.sigungu||pmRF.emd) bar+='<div style="margin-bottom:8px"><button class="pm-btn g" onclick="PM._rfReset()">지역필터 초기화</button></div>';
    /* [v264] 읍면동까지 고르면 그 읍면동 사진 목록을 바로 아래에 표시 */
    if(pmRF.emd) return bar+'<div class="pm-hint">'+esc([pmRF.sido,pmRF.sigungu,pmRF.emd].filter(Boolean).join(' '))+' · '+pool.length+'장</div>'+gridHtml(pool);
    /* [v264] 시도/시군구를 고르면 트리를 펼친 채로 보여줌(안 고르면 접힘) */
    var openS=pmRF.sido?'block':'none', arrS=pmRF.sido?'▾':'▸';
    var openG=pmRF.sigungu?'block':'none', arrG=pmRF.sigungu?'▾':'▸';
    var bySido=grp(pool,'sido'), h='<div class="pm-tree">';
    Object.keys(bySido).sort().forEach(function(sido){ var arr=bySido[sido], sg=grp(arr,'sigungu');
      h+='<div class="node"><div class="nh" onclick="PM._exp(this)">'+arrS+' 📁 '+esc(sido||'(지역 미상)')+'<span class="cnt" style="margin-left:auto">'+arr.length+'장</span></div><div class="ch" style="display:'+openS+'">';
      Object.keys(sg).sort().forEach(function(sgn){ var a2=sg[sgn], em=grp(a2,'emd');
        h+='<div class="node"><div class="nh" style="font-weight:600" onclick="PM._exp(this)">'+arrG+' '+esc(sgn||'(시군구 미상)')+'<span class="cnt" style="margin-left:auto">'+a2.length+'장</span></div><div class="ch" style="display:'+openG+'">';
        Object.keys(em).sort().forEach(function(emn){ var a3=em[emn];
          h+='<div class="nh" style="font-weight:500" onclick="PM._showList(\''+enc((sido||'')+'|'+(sgn||'')+'|'+(emn||''))+'\')">· '+esc(emn||'(읍면동 미상)')+'<span class="cnt" style="margin-left:auto">'+a3.length+'장</span></div>';
        });
        h+='</div></div>'; });
      h+='</div></div>'; });
    return bar+h+'</div>'; }
  function catList(){ if(!pmPhotos.length)return emptyHint(); var n={}; pmPhotos.forEach(function(p){var c=catOf(p).id;n[c]=(n[c]||0)+1;});
    return '<div class="pm-tree">'+[CAT_NONE].concat(CATS,[CAT_CROP]).filter(function(c){return n[c.id]||(c!==CAT_NONE&&c!==CAT_CROP);}).map(function(c){   /* 분류는 0장도 보여 어떤 분류가 있는지 알게 함 */
      return '<div class="nh"'+(n[c.id]?' onclick="PM._showCat(\''+c.id+'\')"':' style="opacity:.5"')+'>'+c.e+' '+esc(c.name)+'<span class="cnt" style="margin-left:auto">'+(n[c.id]||0)+'장</span></div>'; }).join('')+'</div>'; }
  function siteList(){ if(!pmPhotos.length)return emptyHint(); var n={},none=0; pmPhotos.forEach(function(p){ if(siteOf(p.siteId))n[p.siteId]=(n[p.siteId]||0)+1; else none++; });
    var row=function(id,nm,c){return '<div class="nh" onclick="PM._showSite(\''+enc(id)+'\')">'+nm+'<span class="cnt" style="margin-left:auto">'+c+'장</span></div>';};
    return '<div class="pm-tree">'+(none?row('','❔ 연결 안 됨',none):'')+Object.keys(n).map(function(id){return {id:id,n:siteNm(siteOf(id))};}).sort(function(a,b){return a.n<b.n?-1:a.n>b.n?1:0;}).map(function(x){return row(x.id,'📌 '+esc(x.n),n[x.id]);}).join('')+'</div>'; }
  function allView(){ if(!pmPhotos.length)return emptyHint(); var yrs={}; pmPhotos.forEach(function(p){var y=(p.dateTaken||'').slice(0,4);if(y)yrs[y]=1;});
    var yO='<option value="">연도</option>'+Object.keys(yrs).sort().reverse().map(function(y){return '<option'+(pmFilter.year===y?' selected':'')+'>'+y+'</option>';}).join('');
    var has={}; pmPhotos.forEach(function(p){has[catOf(p).id]=1;});
    var cO='<option value="">분류</option>'+[CAT_NONE].concat(CATS,[CAT_CROP]).filter(function(c){return has[c.id]||pmFilter.cat===c.id;}).map(function(c){return '<option value="'+c.id+'"'+(pmFilter.cat===c.id?' selected':'')+'>'+c.e+' '+esc(c.name)+'</option>';}).join('');
    var gO='<option value="">위치</option><option value="1"'+(pmFilter.hasGps==='1'?' selected':'')+'>위치있음</option><option value="0"'+(pmFilter.hasGps==='0'?' selected':'')+'>위치없음</option>';
    var bar='<div style="display:flex;gap:6px;margin-bottom:8px"><select onchange="PM._flt(\'year\',this.value)" style="flex:1;border:1.5px solid #f3d3b8;border-radius:8px;padding:7px">'+yO+'</select><select onchange="PM._flt(\'cat\',this.value)" style="flex:1;border:1.5px solid #f3d3b8;border-radius:8px;padding:7px">'+cO+'</select><select onchange="PM._flt(\'hasGps\',this.value)" style="flex:1;border:1.5px solid #f3d3b8;border-radius:8px;padding:7px">'+gO+'</select></div>'+
      '<div style="margin-bottom:8px"><button class="pm-btn g" onclick="PM._fltReset()">필터 초기화</button></div>';
    var list=pmFiltered().slice().sort(function(a,b){return (b.ts||0)-(a.ts||0);}); return bar+gridHtml(list); }
  function selCount(){ return Object.keys(_selIds).length; }   /* [v262] 다중선택 */
  function gridHtml(list){ if(!list.length)return '<div class="pm-hint">해당 사진이 없습니다.</div>'; window._pmGrid=list;
    var bar='<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:8px">'+
      '<button class="pm-mini" onclick="PM._selToggle()">'+(_selMode?'✖ 선택 끝':'☑ 선택')+'</button>'+
      (_selMode?('<button class="pm-mini" onclick="PM._selAll()">전체선택</button><button class="pm-mini" onclick="PM._selNone()">선택해제</button><span class="pm-hint" id="pmSelCnt" style="margin:0 2px">'+selCount()+'개</span><button class="pm-btn g" style="padding:6px 10px" onclick="PM._selShare()">📤 공유</button><button class="pm-btn d" style="padding:6px 10px" onclick="PM._selDel()">🗑 삭제</button>'):'')+'</div>';
    return bar+'<div class="pm-grid">'+list.map(function(p,i){ var sel=_selMode&&_selIds[p.id];
      return '<div class="c'+(sel?' sel':'')+'" onclick="PM._cell('+i+')">'+(_selMode?'<div class="pm-ck'+(sel?' on':'')+'"></div>':'')+'<img src="'+(p._thumbURL||'')+'">'+(p.isVideo?'<div style="position:absolute;top:4px;left:4px;background:rgba(0,0,0,.6);color:#fff;font-size:10px;font-weight:800;padding:1px 5px;border-radius:7px;pointer-events:none">▶ 동영상</div>':'')+'<div class="cap">'+esc(catTxt(p))+'<br>'+(p.dateTaken||'날짜?')+'<br>'+esc([p.sigungu,p.emd].filter(Boolean).join(' ')||p.sido||(p.hasGps?'':'위치없음'))+'</div></div>';}).join('')+'</div>'; }   /* [v260] 캡션 시군구+읍면동 · [v262] 선택 · [v274] 동영상 ▶ 배지 */
  function emptyHint(){ return '<div class="pm-hint">등록된 사진이 없습니다. 위 버튼으로 등록하세요.</div>'; }

  /* ---------- 뷰어 ---------- */
  var _viewerFrom='manager';   /* [v261] 뷰어 진입 경로: 'map'=지도 마커, 'manager'=사진관리 */
  function openViewer(list,idx,from){ if(from)_viewerFrom=from; vwList=list;vwIdx=idx||0; viewer.classList.add('show'); vzReset(); renderViewer();
    var p=list[vwIdx]; if(p)ensurePreview(p).then(function(u){p._previewURL=u;renderViewer();});
    if(p&&p.hasGps&&!/\d/.test(p.addr||'')&&!p._addrTried){ p._addrTried=1; revGeo(p.lon,p.lat).then(function(g){ if(g&&(g.full||g.sido)){ p.sido=g.sido;p.sigungu=g.sigungu;p.emd=g.emd;p.ri=g.ri;p.addr=g.full||p.addr; p.updatedAt=kst(); put('photos',strip(p)); if(viewer.classList.contains('show'))renderViewer(); } }); }   /* [v261] 지번 없는 기존 사진 주소 보충 */
  }
  function photosOrdered(){ return pmPhotos.slice().sort(function(a,b){ var x=a.createdAt||'',y=b.createdAt||''; return x<y?-1:(x>y?1:0); }); }   /* [v262] 전체 사진 등록(저장)순 */
  function openViewerAll(p,from){ var list=photosOrdered(); var idx=0; for(var i=0;i<list.length;i++){ if(list[i].id===p.id){idx=i;break;} } openViewer(list,idx,from); }
  function viewerPrev(){ if(!vwList.length)return; vwIdx=(vwIdx-1+vwList.length)%vwList.length; vzReset(); renderViewer(); }   /* [v267] 순환 이전 */
  function viewerNext(){ if(!vwList.length)return; vwIdx=(vwIdx+1)%vwList.length; vzReset(); renderViewer(); }   /* [v267] 순환 다음 */
  function renderViewer(){ var p=vwList[vwIdx]; if(!p)return;
    var _img=document.getElementById('pmvImg'),_vid=document.getElementById('pmvVid');   /* [v274] 동영상이면 video, 아니면 img */
    if(p.isVideo){ if(_img)_img.style.display='none'; if(_vid){ _vid.style.display='block'; _vid.poster=p._thumbURL||''; if(p._previewURL&&_vid.getAttribute('src')!==p._previewURL)_vid.src=p._previewURL; } }
    else { if(_vid){ try{_vid.pause();}catch(_){} _vid.removeAttribute('src'); _vid.style.display='none'; } if(_img){ _img.style.display=''; _img.src=p._previewURL||p._thumbURL||''; } }
    document.getElementById('pmvT').textContent=(vwIdx+1)+' / '+vwList.length;
    if(!p._previewURL)ensurePreview(p).then(function(u){ p._previewURL=u; if(vwList[vwIdx]===p&&viewer.classList.contains('show'))renderViewer(); });   /* [v271] 앞뒤 이동(prev/next·스와이프)도 원본화질로 올림 — 기존엔 openViewer에서만 ensurePreview해서 이동 시 썸네일(200px)로 남던 문제 */
    var _np=document.getElementById('pmvP'),_nn=document.getElementById('pmvN'),_shw=(vwList.length>1)?'flex':'none'; if(_np)_np.style.display=_shw; if(_nn)_nn.style.display=_shw;   /* [v267] 사진 1장이면 nav 숨김, 여러장이면 양쪽 항상 표시 */
    var _bk=document.getElementById('pmvBack'); if(_bk)_bk.textContent=(_viewerFrom==='manager')?'⬅️ 사진관리':(_viewerFrom==='site')?'⬅️ 조사구':'⬅️ 지도';
    var parts=[p.sido,p.sigungu,p.emd,p.ri].filter(Boolean).join(' ');
    var addr=(p.addr&&p.addr.length>=(parts||'').length)?p.addr:(parts||p.addr||'');   /* [v260] 리·지번까지 포함된 전체주소(p.addr) 우선 */
    var coord=p.hasGps&&isFinite(p.lat)?('위도 '+(+p.lat).toFixed(6)+', 경도 '+(+p.lon).toFixed(6)):'';
    var locHtml=(addr?esc(addr):(p.hasGps?'(주소 조회 중/없음)':'위치 없음'))+(coord?('<br><span style="color:#9aa;font-size:11.5px">'+coord+'</span>'):'');
    document.getElementById('pmvM').innerHTML='<div><b>'+esc(catTxt(p))+'</b>'+(p.cat&&p.crop&&p.crop!=='미분류'?' · 🌾 '+esc(p.crop):'')+(p.target?(' · '+esc(p.target)):'')+'</div><div><span class="k">촬영</span> '+(p.dateTaken||'미확인')+' '+(p.timeTaken||'')+'</div><div><span class="k">지역</span> '+locHtml+'</div>'+'<div><span class="k">조사구</span> '+(siteOf(p.siteId)?'<button class="pm-link" onclick="PM._goSite(\''+enc(p.siteId)+'\')">'+esc(siteNm(siteOf(p.siteId)))+'</button>':'연결 안 됨')+(p.locFromSite?' <span style="color:#9aa;font-size:11.5px">(위치는 조사구 위치)</span>':'')+'</div>'+(p.memo?('<div><span class="k">메모</span> '+esc(p.memo)+'</div>'):'')+
      '<div style="margin-top:8px;display:flex;gap:7px;flex-wrap:wrap"><button class="pm-btn g vbtn2" onclick="PM._vback()">⬅️ 뒤로</button><button class="pm-btn g vbtn2" onclick="PM._edit(\''+p.id+'\')">✏️ 수정</button><button class="pm-btn g vbtn2" onclick="PM._linkOne(\''+p.id+'\')">📌 조사구</button>'+(p.isVideo?'':('<button class="pm-btn g vbtn2" onclick="PM._adjust(\''+p.id+'\')">✂ 사진조정</button><button class="pm-btn g vbtn2" onclick="PM._draw(\''+p.id+'\')">🖊 그리기</button>'))+(p.hasGps?'<button class="pm-btn g vbtn2" onclick="PM._fly(\''+p.id+'\')">📍 지도</button>':'<button class="pm-btn g vbtn2" onclick="PM._pickLoc(\''+p.id+'\')">📍 위치지정</button>')+'<button class="pm-btn g vbtn2" onclick="PM._share(\''+p.id+'\')">📤 공유</button><button class="pm-btn d vbtn2" onclick="PM._del(\''+p.id+'\')">🗑 삭제</button></div>'; }   /* [v274] 동영상은 사진조정·그리기 제외 */

  function viewerBack(){ viewer.classList.remove('show'); vzReset(); if(_viewerFrom==='manager'){ openManager(); } }   /* [v263] 뷰어 뒤로 */

  /* ---------- [v263] 사진 그리기(펜·글씨) ---------- */
  var _draw=null;
  function drawOpen(id){ var p=find(id); if(!p)return; viewer.classList.remove('show');
    shareBlob(id).then(function(blob){ if(!blob){toast('이미지를 불러오지 못했습니다.');reopenViewer(id);return;}   /* [v270] 편집 소스: 편집본/절약preview→원본→썸네일(원본보관 사진도 고화질 base) */
      loadImg(blob).then(function(o){ var cv=document.getElementById('pmDcv'); var mx=4096,sc=Math.min(1,mx/Math.max(o.img.naturalWidth,o.img.naturalHeight)); cv.width=Math.round((o.img.naturalWidth||o.img.width)*sc); cv.height=Math.round((o.img.naturalHeight||o.img.height)*sc);
        _draw={id:id,items:[],cur:null,color:'#ee2b2b',width:8,mode:'pen',_img:o.img,_url:o.url};
        drawRedraw(); drawPanel(); drawEl.classList.add('show'); }).catch(function(){ toast('이미지 로드 실패'); reopenViewer(id); }); }); }
  function drawRedraw(){ if(!_draw)return; var cv=document.getElementById('pmDcv'),ctx=cv.getContext('2d'); ctx.clearRect(0,0,cv.width,cv.height); ctx.drawImage(_draw._img,0,0,cv.width,cv.height);
    _draw.items.forEach(function(it){ if(it.type==='stroke'){ ctx.strokeStyle=it.color;ctx.lineWidth=it.width;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath(); it.pts.forEach(function(pt,i){ if(i)ctx.lineTo(pt.x,pt.y); else ctx.moveTo(pt.x,pt.y); }); if(it.pts.length===1)ctx.lineTo(it.pts[0].x+0.1,it.pts[0].y); ctx.stroke(); }
      else if(it.type==='text'){ ctx.fillStyle=it.color; ctx.font='800 '+it.size+'px -apple-system,sans-serif'; ctx.textBaseline='top'; ctx.fillText(it.text,it.x,it.y); } }); }
  function drawPanel(){ if(!_draw)return; var COLORS=['#ee2b2b','#1c7ed6','#2f9e44','#f1c40f','#111','#fff'], wd=[['얇게',4],['보통',8],['굵게',16]];
    var h=COLORS.map(function(c){return '<button class="dcol'+(_draw.color===c?' on':'')+'" style="background:'+c+'" onclick="PM._dColor(\''+c+'\')"></button>';}).join('')
      +'<span style="width:6px;display:inline-block"></span>'+wd.map(function(w){return '<button class="'+(_draw.width===w[1]?'on':'')+'" onclick="PM._dWidth('+w[1]+')">'+w[0]+'</button>';}).join('')
      +'<button class="'+(_draw.mode==='pen'?'on':'')+'" onclick="PM._dMode(\'pen\')">✏️ 펜</button><button class="'+(_draw.mode==='text'?'on':'')+'" onclick="PM._dMode(\'text\')">🅰 글씨</button>'
      +'<button onclick="PM._dUndo()">↶ 되돌리기</button><button onclick="PM._dClear()">전체지우기</button>';
    document.getElementById('pmDtools').innerHTML=h; }
  function drawCancel(){ drawEl.classList.remove('show'); var id=_draw&&_draw.id; if(_draw&&_draw._url){try{URL.revokeObjectURL(_draw._url);}catch(_){}} _draw=null; if(id)reopenViewer(id); }
  function drawSave(){ if(!_draw)return; var id=_draw.id,cv=document.getElementById('pmDcv'); toast('저장 중…');
    cvBlob(cv,.85).then(function(prev){ var tc=scaleCanvas(cv,200); return cvBlob(tc,.72).then(function(th){ var p=find(id); if(!p)return Promise.reject(); p.updatedAt=kst(); p.edited=1;   /* [v269] 편집본 표시용(원본은 유지) */
      return getSettings().then(function(st){ var ps=[put('thumbs',{id:id,blob:th}),put('photos',strip(p))]; if(st.saveMode!=='light')ps.push(put('previews',{id:id,blob:prev})); return Promise.all(ps); }); }); })   /* [v269] 그리기 저장 — 원본은 유지, p.edited=1로 편집본 preview 표시 */
    .then(function(){ drawEl.classList.remove('show'); if(_draw&&_draw._url){try{URL.revokeObjectURL(_draw._url);}catch(_){}} _draw=null; toast('그림 저장됨'); return reload(); })
    .then(function(){ renderMarkers(); reopenViewer(id); }).catch(function(){ toast('저장 실패'); }); }

  /* ---------- 수정/삭제/위치 ---------- */
  function find(id){for(var i=0;i<pmPhotos.length;i++)if(pmPhotos[i].id===id)return pmPhotos[i];return null;}
  function edit(id){ var p=find(id);if(!p)return; viewer.classList.remove('show');   /* [v258] 뷰어 위에 수정시트가 가려지던 문제 */
    _editId=id;
    openSheet('사진 정보 수정','<div class="pm-row"><label>분류</label><select id="pmeCat">'+catOpts(p)+'</select></div><div class="pm-row"><label>촬영일</label><input id="pmeDate" type="date" value="'+(p.dateTaken||'')+'"></div><div class="pm-row"><label>메모</label><textarea id="pmeMemo" rows="2">'+esc(p.memo||'')+'</textarea></div><div class="pm-row"><label>지역</label><input id="pmeLoc" value="'+esc(p.addr||[p.sido,p.sigungu,p.emd,p.ri].filter(Boolean).join(' '))+'" placeholder="시도 시군구 읍면동 리 지번"></div><div style="display:flex;gap:10px;margin-top:12px"><button class="pm-btn g" style="flex:1" onclick="PM._close()">취소</button><button class="pm-btn p" style="flex:2" onclick="PM._saveEdit(\''+id+'\')">저장</button></div>', function(){ reopenViewer(id); }); }
  function reopenViewer(id){ var p=find(id); if(p){ p._previewURL=null; openViewer([p],0); } }   /* [v260] 뷰어 복귀 */
  function saveEdit(id){ var p=find(id);if(!p)return; p.cat=v('pmeCat');p.dateTaken=v('pmeDate');p.memo=v('pmeMemo'); var loc=(v('pmeLoc')||'').trim(); if(loc){ p.addr=loc; var lo=loc.split(/\s+/); p.sido=lo[0]||p.sido;p.sigungu=lo[1]||'';p.emd=lo[2]||''; p.ri=(/리$/.test(lo[3]||''))?lo[3]:''; } p.updatedAt=kst();   /* [v263] 지번 포함 전체주소 유지(p.addr) */
    put('photos',strip(p)).then(function(){ closeSheet(); toast('저장됨'); renderMarkers(); drawBox2(); if(viewer.classList.contains('show'))renderViewer(); }); }
  function delPhoto(id){ if(!confirm('선택한 사진을 TENaR에서 삭제하시겠습니까? 휴대전화 사진 앱에 저장된 원본 사진은 삭제되지 않습니다.'))return;
    Promise.all([del('photos',id),del('thumbs',id),del('previews',id),del('originals',id)]).then(function(){ viewer.classList.remove('show'); toast('삭제됨'); reload().then(renderManagerIfOpen); }); }
  function fly(id){ var p=find(id); if(p&&p.hasGps){ viewer.classList.remove('show'); closeSheet(); try{OdigoApp.closeSheet();}catch(e){} if(!layerOn)setLayer(true); ensureMap(function(){_map.flyTo({center:[p.lon,p.lat],zoom:16});}); } }
  function pickLoc(id){ pendPick=id; viewer.classList.remove('show'); closeSheet(); try{OdigoApp.closeSheet();}catch(e){} toast('지도를 탭해 위치를 지정하세요'); }
  function setPhotoLoc(id,lon,lat){ var p=find(id);if(!p)return; p.lon=lon;p.lat=lat;p.hasGps=1;p.locFromSite=0;p.updatedAt=kst(); revGeo(lon,lat).then(function(g){p.sido=g.sido;p.sigungu=g.sigungu;p.emd=g.emd;p.ri=g.ri;p.addr=g.full;return put('photos',strip(p));}).then(function(){toast('위치 지정됨');if(!layerOn)setLayer(true);renderMarkers();}); }
  function renderManagerIfOpen(){ if(sheet.classList.contains('show')) renderManager(); }

  /* ---------- 레이어 시트 행(기존 openLayerSheet에서 호출) ---------- */
  function addLayerRow(){ /* [v258] 레이어 시트에서 제거(핀표시로 이동). no-op */ }
  function addPinToggle(box,el){ try{
      var row=el('div','lyr-row');
      row.appendChild(el('div',null,'<div class="lyr-name">📷 사진</div><div class="lyr-desc">저장한 현장 사진을 지도에 썸네일로 표시</div>'));
      var sw=el('div','switch'+(layerOn?' on':''),'<div class="knob"></div>');
      sw.addEventListener('click',function(){ setLayer(!layerOn); sw.classList.toggle('on',layerOn); });
      row.appendChild(sw); box.appendChild(row);
    }catch(e){} }

  function v(id){var e=document.getElementById(id);return e?e.value:'';}
  function enc(s){return encodeURIComponent(s);}

  /* ---------- 회전·자르기(canvas) ---------- */
  function rotateCanvas(cv,deg){ deg=((deg%360)+360)%360; if(!deg)return cv; var sw=(deg===90||deg===270),w=cv.width,h=cv.height,o=document.createElement('canvas'); o.width=sw?h:w; o.height=sw?w:h; var c=o.getContext('2d'); c.translate(o.width/2,o.height/2); c.rotate(deg*Math.PI/180); c.drawImage(cv,-w/2,-h/2); return o; }
  function cropCanvas(cv,box){ if(!box)return cv; var l=(box.l||0)/100,t=(box.t||0)/100,r=(box.r||0)/100,b=(box.b||0)/100; if(!l&&!t&&!r&&!b)return cv; var sx=Math.round(cv.width*l),sy=Math.round(cv.height*t),sw=Math.round(cv.width*(1-l-r)),sh=Math.round(cv.height*(1-t-b)); if(sw<10||sh<10)return cv; var o=document.createElement('canvas'); o.width=sw;o.height=sh; o.getContext('2d').drawImage(cv,sx,sy,sw,sh,0,0,sw,sh); return o; }
  function scaleCanvas(cv,maxEdge){ var sc=Math.min(1,maxEdge/Math.max(cv.width,cv.height)); if(sc>=1)return cv; var o=document.createElement('canvas'); o.width=Math.round(cv.width*sc); o.height=Math.round(cv.height*sc); o.getContext('2d').drawImage(cv,0,0,o.width,o.height); return o; }
  function regenPending(idx){ var r=_pending[idx]; if(!r||!r._file) return Promise.resolve();
    return loadImg(r._file).then(function(o){ var or=(r.exif&&r.exif.orientation)||1; var base=drawScaled(o.img,4096,or); URL.revokeObjectURL(o.url);
      var rot=rotateCanvas(base,r.userRot||0), cropped=cropCanvas(rot,r.cropBox);
      return Promise.all([cvBlob(scaleCanvas(cropped,200),.72),cvBlob(scaleCanvas(cropped,4096),.85)]).then(function(bl){ if(r.thumbURL)URL.revokeObjectURL(r.thumbURL); r.thumbBlob=bl[0];r.previewBlob=bl[1];r.thumbURL=URL.createObjectURL(bl[0]); });
    }).catch(function(){}); }
  function cropSheet(idx){ var r=_pending[idx]; if(!r||!r.thumbURL)return; var cb=r.cropBox||{l:0,t:0,r:0,b:0}; r.cropBox=cb;
    openSheet('회전·자르기',
      '<div class="pm-crop-wrap" id="pmCropWrap"><img id="pmCropImg" src="'+r.thumbURL+'" onload="PM._cbDraw('+idx+')"><div class="pm-crop-box" id="pmCropBox"></div></div>'+
      '<div class="pm-hint">모서리(●)를 끌어 자유롭게 자르거나 아래 막대로 조절하세요.</div>'+
      '<div style="margin-top:4px"><button class="pm-mini" onclick="PM._rot('+idx+',true)">↻ 90° 회전</button></div>'+
      '<div class="pm-row"><label>위 자르기</label><input id="pmCr_t" type="range" min="0" max="80" value="'+cb.t+'" oninput="PM._cb('+idx+',\'t\',this.value)"></div>'+
      '<div class="pm-row"><label>아래</label><input id="pmCr_b" type="range" min="0" max="80" value="'+cb.b+'" oninput="PM._cb('+idx+',\'b\',this.value)"></div>'+
      '<div class="pm-row"><label>왼쪽</label><input id="pmCr_l" type="range" min="0" max="80" value="'+cb.l+'" oninput="PM._cb('+idx+',\'l\',this.value)"></div>'+
      '<div class="pm-row"><label>오른쪽</label><input id="pmCr_r" type="range" min="0" max="80" value="'+cb.r+'" oninput="PM._cb('+idx+',\'r\',this.value)"></div>'+
      '<div style="display:flex;gap:10px;margin-top:10px"><button class="pm-btn g" style="flex:1" onclick="PM._cropReset('+idx+')">자르기 해제</button><button class="pm-btn p" style="flex:2" onclick="PM._cropApply('+idx+')">적용</button></div>', renderRegister); }
  function drawBox(cb){ cb=cb||{l:0,t:0,r:0,b:0}; var box=document.getElementById('pmCropBox'),img=document.getElementById('pmCropImg'),wrap=document.getElementById('pmCropWrap'); if(!box||!img||!wrap)return;
    var iw=img.clientWidth,ih=img.clientHeight,ox=(wrap.clientWidth-iw)/2,oy=(wrap.clientHeight-ih)/2;
    box.style.left=(ox+iw*cb.l/100)+'px'; box.style.top=(oy+ih*cb.t/100)+'px'; box.style.width=(iw*(100-cb.l-cb.r)/100)+'px'; box.style.height=(ih*(100-cb.t-cb.b)/100)+'px'; }
  function drawCropBox(idx){ var r=_pending[idx]; if(!r)return; drawBox(r.cropBox); }
  function imgToCanvas(img){ var c=document.createElement('canvas'); c.width=img.naturalWidth||img.width; c.height=img.naturalHeight||img.height; c.getContext('2d').drawImage(img,0,0); return c; }
  /* [v261] 자르기 모서리 드래그 — 사각형 네 꼭짓점을 잡고 자유롭게. 슬라이더와 양방향 동기 */
  var _cropCleanup=null;
  function syncCropSliders(box){ ['t','b','l','r'].forEach(function(k){ var s=document.getElementById('pmCr_'+k); if(s)s.value=Math.round(box[k]||0); }); }
  function attachCrop(box,onChange){ box.l=box.l||0;box.t=box.t||0;box.r=box.r||0;box.b=box.b||0;
    var elBox=document.getElementById('pmCropBox'),img=document.getElementById('pmCropImg'); if(!elBox||!img)return;
    elBox.innerHTML='<div class="pm-ch" data-c="tl"></div><div class="pm-ch" data-c="tr"></div><div class="pm-ch" data-c="bl"></div><div class="pm-ch" data-c="br"></div>';
    drawBox(box); syncCropSliders(box);
    if(_cropCleanup){try{_cropCleanup();}catch(_){}_cropCleanup=null;}
    var dc=null;
    function cp(e){ return (e.touches&&e.touches[0])?e.touches[0]:e; }
    function onDown(e){ var c=e.target&&e.target.getAttribute&&e.target.getAttribute('data-c'); if(!c)return; dc=c; e.preventDefault(); e.stopPropagation(); }
    function onMove(e){ if(!dc)return; var p=cp(e); var r=img.getBoundingClientRect(); if(!r.width||!r.height)return;
      var x=Math.max(0,Math.min(100,(p.clientX-r.left)/r.width*100)), y=Math.max(0,Math.min(100,(p.clientY-r.top)/r.height*100));
      if(dc.indexOf('l')>=0) box.l=Math.max(0,Math.min(x,100-box.r-5));
      if(dc.indexOf('r')>=0) box.r=Math.max(0,Math.min(100-x,100-box.l-5));
      if(dc.indexOf('t')>=0) box.t=Math.max(0,Math.min(y,100-box.b-5));
      if(dc.indexOf('b')>=0) box.b=Math.max(0,Math.min(100-y,100-box.t-5));
      drawBox(box); syncCropSliders(box); e.preventDefault(); }
    function onUp(){ if(dc){ dc=null; if(onChange)onChange(); } }
    elBox.addEventListener('pointerdown',onDown); window.addEventListener('pointermove',onMove); window.addEventListener('pointerup',onUp);
    _cropCleanup=function(){ window.removeEventListener('pointermove',onMove); window.removeEventListener('pointerup',onUp); };
  }

  /* ---------- [v260] 등록된 사진 회전·자르기(사진조정) ---------- */
  var _adj=null;
  function adjustPhoto(id){ var p=find(id); if(!p)return; viewer.classList.remove('show');
    shareBlob(id).then(function(blob){   /* [v270] 편집 소스: 편집본/절약preview→원본→썸네일 */
      if(!blob){toast('원본 미리보기가 없습니다.');reopenViewer(id);return;}
      if(_adj&&_adj._url){try{URL.revokeObjectURL(_adj._url);}catch(_){}}
      _adj={id:id,rot:0,box:{l:0,t:0,r:0,b:0},_blob:blob,_url:URL.createObjectURL(blob)}; adjustSheet(); }); }
  function adjMakeUrl(){ if(!_adj)return Promise.resolve();   /* [v261] 회전을 화면에 즉시 반영 */
    return loadImg(_adj._blob).then(function(o){ var base=imgToCanvas(o.img); try{URL.revokeObjectURL(o.url);}catch(_){}
      var rot=rotateCanvas(base,_adj.rot||0); return cvBlob(scaleCanvas(rot,4096),.85); })
    .then(function(b){ if(_adj._url)try{URL.revokeObjectURL(_adj._url);}catch(_){} _adj._url=URL.createObjectURL(b); }); }
  function adjustSheet(){ if(!_adj||!_adj._url)return; var cb=_adj.box;
    openSheet('사진 조정(회전·자르기)',
      '<div class="pm-hint">저장본 기준으로 회전·자르기합니다(원본 사진은 변경되지 않음).</div>'+
      '<div class="pm-crop-wrap" id="pmCropWrap"><img id="pmCropImg" src="'+_adj._url+'" onload="PM._adjDraw()"><div class="pm-crop-box" id="pmCropBox"></div></div>'+
      '<div class="pm-hint">모서리(●)를 끌어 자유롭게 자르거나 아래 막대로 조절하세요.</div>'+
      '<div style="margin-top:4px"><button class="pm-mini" onclick="PM._adjRot()">↻ 90° 회전</button></div>'+
      '<div class="pm-row"><label>위 자르기</label><input id="pmCr_t" type="range" min="0" max="80" value="'+cb.t+'" oninput="PM._adjCb(\'t\',this.value)"></div>'+
      '<div class="pm-row"><label>아래</label><input id="pmCr_b" type="range" min="0" max="80" value="'+cb.b+'" oninput="PM._adjCb(\'b\',this.value)"></div>'+
      '<div class="pm-row"><label>왼쪽</label><input id="pmCr_l" type="range" min="0" max="80" value="'+cb.l+'" oninput="PM._adjCb(\'l\',this.value)"></div>'+
      '<div class="pm-row"><label>오른쪽</label><input id="pmCr_r" type="range" min="0" max="80" value="'+cb.r+'" oninput="PM._adjCb(\'r\',this.value)"></div>'+
      '<div style="display:flex;gap:10px;margin-top:10px"><button class="pm-btn g" style="flex:1" onclick="PM._adjReset()">초기화</button><button class="pm-btn p" style="flex:2" onclick="PM._adjApply()">저장</button></div>',
      function(){ reopenViewer(_adj.id); }); }
  function adjustApply(){ if(!_adj)return; var id=_adj.id; toast('사진 조정 중…');
    loadImg(_adj._blob).then(function(o){ var base=imgToCanvas(o.img); try{URL.revokeObjectURL(o.url);}catch(_){}
      var rot=rotateCanvas(base,_adj.rot||0), cr=cropCanvas(rot,_adj.box);
      return Promise.all([cvBlob(scaleCanvas(cr,200),.72),cvBlob(scaleCanvas(cr,4096),.85)]); })
    .then(function(bl){ var p=find(id); if(!p)return; p.updatedAt=kst(); p.edited=1;   /* [v269] 편집본 표시용(원본은 유지) */
      return getSettings().then(function(st){ var ps=[put('thumbs',{id:id,blob:bl[0]}),put('photos',strip(p))]; if(st.saveMode!=='light')ps.push(put('previews',{id:id,blob:bl[1]})); return Promise.all(ps); }); })   /* [v269] 사진조정 저장 — 원본은 유지, p.edited=1로 편집본 preview 표시 */
    .then(function(){ toast('사진 조정 저장됨'); return reload(); })
    .then(function(){ renderMarkers(); reopenViewer(id); })
    .catch(function(){ toast('사진 조정 실패'); reopenViewer(id); }); }

  /* ---------- [v260] 사진 공유 ---------- */
  function shareBlob(id){ return get('previews',id).then(function(r){ if(r&&r.blob)return r.blob; return get('originals',id).then(function(o){ if(o&&o.blob)return o.blob; return get('thumbs',id).then(function(t){return t&&t.blob;}); }); }); }   /* [v270] 공유용 blob: 편집본/절약preview→원본→썸네일 */
  function sharePhoto(id){ var p=find(id); if(!p)return;
    var txt=[catTxt(p),p.dateTaken||'',[p.sido,p.sigungu,p.emd,p.ri].filter(Boolean).join(' ')||p.addr||''].filter(Boolean).join(' · ');
    shareBlob(id).then(function(blob){
      try{ if(blob&&navigator.canShare){ var f=new File([blob],'tenar_photo.jpg',{type:blob.type||'image/jpeg'}); if(navigator.canShare({files:[f]})){ navigator.share({files:[f],text:txt}).catch(function(){}); return; } }
        if(navigator.share){ navigator.share({text:txt}).catch(function(){}); return; }
        if(blob){ var a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='tenar_photo.jpg'; a.target='_blank'; document.body.appendChild(a); a.click(); setTimeout(function(){document.body.removeChild(a);URL.revokeObjectURL(a.href);},1500); toast('사진을 내려받았습니다.'); }
        else toast('공유를 지원하지 않습니다.');
      }catch(e){ toast('공유를 지원하지 않습니다.'); } }); }

  /* ---------- [v270] 설정 · 저장공간 · 백업/복원 ---------- */
  function blob2dataURL(b){ return new Promise(function(res,rej){ var fr=new FileReader(); fr.onload=function(){res(fr.result);}; fr.onerror=function(){rej(fr.error);}; fr.readAsDataURL(b); }); }
  function dataURL2blob(d){ try{ var a=String(d).split(','),m=(a[0].match(/:(.*?);/)||[])[1]||'image/jpeg',bin=atob(a[1]),n=bin.length,u=new Uint8Array(n); while(n--)u[n]=bin.charCodeAt(n); return new Blob([u],{type:m}); }catch(e){ return null; } }
  function fmtMB(bytes){ if(!isFinite(bytes)||!bytes)return '0 MB'; var mb=bytes/1048576; return mb>=1024?((mb/1024).toFixed(2)+' GB'):(mb.toFixed(1)+' MB'); }
  function storageInfo(){ if(navigator.storage&&navigator.storage.estimate) return navigator.storage.estimate().then(function(e){ return {usage:e.usage||0,quota:e.quota||0}; }).catch(function(){return null;}); return Promise.resolve(null); }
  function openSettings(){
    getSettings().then(function(st){ return storageInfo().then(function(si){
      var pct=(si&&si.quota)?Math.round(si.usage/si.quota*100):null;
      var storeLine=si?('저장공간 사용 '+fmtMB(si.usage)+' / '+fmtMB(si.quota)+(pct!=null?(' · '+pct+'%'):'')):'저장공간 정보를 가져올 수 없습니다.';
      var html='<div class="pm-hint">📦 '+storeLine+'</div>'+
        '<div style="display:flex;align-items:center;gap:10px;margin:10px 0;padding:10px;border:1px solid #e3e8e5;border-radius:10px">'+
        '<div style="flex:1"><b>원본 보관(고화질)</b><div class="pm-hint" style="margin:3px 0 0">켜면 사진보기에서 원본 화질로 봅니다(용량 큼). 끄면 4096px로 저장해 용량을 아낍니다. 이미 저장된 사진엔 소급 안 됨.</div></div>'+
        '<button class="pm-btn '+(st.keepOriginal?'p':'g')+'" style="min-width:66px" onclick="PM._toggleKo()">'+(st.keepOriginal?'켜짐':'꺼짐')+'</button></div>'+
        '<div style="display:flex;gap:8px;margin-top:6px"><button class="pm-btn g" style="flex:1" onclick="PM._backup()">⬇ 백업</button><button class="pm-btn g" style="flex:1" onclick="PM._restore()">⬆ 복원</button></div>'+
        '<div class="pm-hint" style="margin-top:6px">기기 저장(IndexedDB)은 앱 삭제·브라우저 데이터 삭제 시 사라질 수 있습니다. 가끔 백업을 권합니다.</div>';
      openSheet('⚙ 설정 · 백업',html,openManager);
    }); });
  }
  function askBackup(){
    openSheet('⬇ 백업 범위','<div style="display:flex;flex-direction:column;gap:9px">'+
      '<button class="pm-btn p" onclick="PM._backupDo(1)">원본 포함 (전체 복원 가능)</button>'+
      '<div class="pm-hint">원본까지 담습니다. 사진이 많으면 파일이 수백 MB라 폰에서 저장·공유가 실패할 수 있습니다.</div>'+
      '<button class="pm-btn g" onclick="PM._backupDo(0)">썸네일 + 정보만 (가벼움)</button>'+
      '<div class="pm-hint">위치·분류·날짜·썸네일만 담아 파일이 작고 항상 됩니다. 단 복원해도 원본 화질은 안 돌아옵니다(썸네일 화질).</div>'+
      '</div>',openSettings);
  }
  function doBackup(includeOriginals){
    toast('백업 준비 중…');
    var meta={app:'tenar-photos',ver:1,createdAt:kst(),includeOriginals:!!includeOriginals,photos:[],blobs:{}};
    var seq=Promise.resolve();
    pmPhotos.forEach(function(p){ seq=seq.then(function(){ meta.photos.push(strip(p)); var e={};
      return get('thumbs',p.id).then(function(t){ if(t&&t.blob) return blob2dataURL(t.blob).then(function(d){e.thumb=d;}); })
        .then(function(){ if(!includeOriginals)return; return get('originals',p.id).then(function(o){ if(o&&o.blob) return blob2dataURL(o.blob).then(function(d){e.original=d;}); }); })
        .then(function(){ if(!includeOriginals)return; return get('previews',p.id).then(function(r){ if(r&&r.blob) return blob2dataURL(r.blob).then(function(d){e.preview=d;}); }); })
        .then(function(){ meta.blobs[p.id]=e; });
    }); });
    seq.then(function(){ var json=JSON.stringify(meta); var blob=new Blob([json],{type:'application/json'});
      var fn='tenar_photos_'+kst().slice(0,10)+(includeOriginals?'_full':'_meta')+'.json';
      var note=(includeOriginals?'':'\n(썸네일·정보만 — 복원 시 원본 화질은 안 됩니다)');
      offerSave(blob,fn,note);
    }).catch(function(e){ toast('백업 실패: 사진이 많으면 파일이 너무 커 실패할 수 있습니다.\n「썸네일+정보만」으로 다시 시도하세요.'); });
  }
  /* 백업 파일 저장: iOS 등 공유 지원 기기는 "📤 저장/공유" 버튼(새 제스처)에서
     navigator.share({files})로 시스템 공유창 → "파일에 저장" 1단계. 미지원은 바로 내려받기. */
  function pmDownloadFile(blob,fn){ var a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=fn; a.target='_blank'; document.body.appendChild(a); a.click(); setTimeout(function(){document.body.removeChild(a);URL.revokeObjectURL(a.href);},2000); }
  var _pmSaveFile=null,_pmSaveBlob=null,_pmSaveName='',_pmSaveNote='';
  function offerSave(blob,fn,note){
    var file=null; try{ file=new File([blob],fn,{type:'application/json'}); }catch(e){ file=null; }
    var canShare=!!(file&&navigator.canShare&&navigator.canShare({files:[file]}));
    if(!canShare){ pmDownloadFile(blob,fn); toast(pmPhotos.length+'장 백업 파일을 내려받았습니다.'+note); return; }
    _pmSaveFile=file; _pmSaveBlob=blob; _pmSaveName=fn; _pmSaveNote=note;
    openSheet('⬇ 백업 저장',
      '<div class="pm-hint">「📤 저장/공유」를 누르면 공유창이 열립니다. 「파일에 저장」을 고르면 파일 앱에 바로 저장됩니다.</div>'+
      '<div style="display:flex;flex-direction:column;gap:9px;margin-top:8px">'+
        '<button class="pm-btn p" onclick="PM._shareSave()">📤 저장 / 공유</button>'+
        '<button class="pm-btn g" onclick="PM._plainDl()">⬇ 그냥 내려받기</button>'+
      '</div>',openSettings);
  }
  function shareSave(){
    if(!_pmSaveFile){ closeSheet(); return; }
    navigator.share({files:[_pmSaveFile],title:_pmSaveFile.name}).then(function(){ closeSheet(); toast('저장/공유 완료.'+_pmSaveNote); })
      .catch(function(err){ if(err&&err.name==='AbortError') return; plainDl(); });
  }
  function plainDl(){ if(_pmSaveBlob) pmDownloadFile(_pmSaveBlob,_pmSaveName); closeSheet(); toast(pmPhotos.length+'장 백업 파일을 내려받았습니다.'+_pmSaveNote); }
  function doRestore(file){ toast('복원 중…');
    file.text().then(function(txt){ var data; try{ data=JSON.parse(txt); }catch(e){ toast('파일을 읽을 수 없습니다(형식 오류).'); return; }
      if(!data||data.app!=='tenar-photos'||!Array.isArray(data.photos)){ toast('텐아르 사진 백업 파일이 아닙니다.'); return; }
      var seq=Promise.resolve(), cnt=0;
      data.photos.forEach(function(rec){ seq=seq.then(function(){ var e=(data.blobs&&data.blobs[rec.id])||{}; var ps=[put('photos',rec)];
        if(e.thumb){ var tb=dataURL2blob(e.thumb); if(tb)ps.push(put('thumbs',{id:rec.id,blob:tb})); }
        if(e.original){ var ob=dataURL2blob(e.original); if(ob)ps.push(put('originals',{id:rec.id,blob:ob})); }
        if(e.preview){ var pb=dataURL2blob(e.preview); if(pb)ps.push(put('previews',{id:rec.id,blob:pb})); }
        return Promise.all(ps).then(function(){cnt++;}); }); });
      seq.then(function(){ toast(cnt+'장 복원했습니다.'+(data.includeOriginals?'':'\n(썸네일·정보만 — 원본 화질은 없습니다)')); return reload(); }).then(function(){ renderMarkers(); renderManager(); })
        .catch(function(){ toast('복원 중 일부 실패(저장공간 부족일 수 있음).'); });
    }).catch(function(){ toast('파일을 읽지 못했습니다.'); });
  }
  /* ---------- 공개 API ---------- */
  window.PM={
    openManager:openManager, setLayer:setLayer, addLayerRow:addLayerRow, addPinToggle:addPinToggle,
    _pick:function(){ _regSite=''; openSheet('사진 등록 방법','<div style="display:flex;flex-direction:column;gap:10px"><button class="pm-btn p" onclick="PM._fin()">🖼️ 사진 가져오기 (갤러리·PC, 여러 장)</button><button class="pm-btn g" onclick="PM._cin()">📷 카메라로 촬영</button><div class="pm-hint">사진(JPEG·PNG·WebP)·동영상 지원. 아이폰 HEIC·일부 동영상 코덱은 기기에 따라 제한. 갤러리 사진은 EXIF에서 GPS·날짜 자동 추출. 카메라로 찍은 사진·동영상은 기기 현재위치를 좌표로 사용(위치 권한 필요). 갤러리 동영상은 위치 자동추출 안 됨.</div></div>',openManager); },
    _fin:function(){_camLocP=null;fin.click();}, _cin:function(){_camLocP=getDeviceLoc();cin.click();},   /* [v273] 카메라 누르는 순간 현재위치 선요청 */
    _commit:commit, _close:closeSheet,
    _tab:function(t){curTab=t;renderManager();},
    _settings:openSettings,   /* [v270] 설정·백업 */
    _toggleKo:function(){ getSettings().then(function(st){ return setSettings({keepOriginal:!st.keepOriginal}); }).then(function(st){ toast(st.keepOriginal?'원본 보관을 켰습니다(새 사진부터 고화질).':'원본 보관을 껐습니다(새 사진부터 4096px 저장).'); openSettings(); }); },
    _backup:askBackup,
    _backupDo:function(f){ doBackup(!!f); },
    _shareSave:shareSave, _plainDl:plainDl,
    _restore:function(){ jin.click(); },
    _exp:function(nh){ var ch=nh.nextElementSibling; if(ch){var open=ch.style.display!=='none';ch.style.display=open?'none':'block';nh.innerHTML=nh.innerHTML.replace(open?'▾':'▸',open?'▸':'▾');} },
    _showList:function(enc2){ _gridReopen=function(){ PM._showList(enc2); }; var kv=decodeURIComponent(enc2).split('|'); var list=pmPhotos.filter(function(p){ return (p.sido||'')===(kv[0]||'')&&(p.sigungu||'')===(kv[1]||'')&&(kv.length<3||(p.emd||'')===(kv[2]||'')); }).sort(function(a,b){return (b.ts||0)-(a.ts||0);}); openSheet(kv.filter(Boolean).join(' ')||'(지역 미상)',gridHtml(list),openManager); },
    _showCat:function(id){ _gridReopen=function(){ PM._showCat(id); }; var c=[CAT_NONE,CAT_CROP].concat(CATS).filter(function(x){return x.id===id;})[0]; if(!c)return; var list=pmPhotos.filter(function(p){return catOf(p)===c;}).sort(function(a,b){return (b.ts||0)-(a.ts||0);}); openSheet(c.e+' '+c.name,gridHtml(list),openManager); },
    _open:function(i){ var list=window._pmGrid||pmPhotos; if(list[i])openViewerAll(list[i],'manager'); },
    _cell:function(i){ var list=window._pmGrid||pmPhotos; var p=list[i]; if(!p)return;
      if(_selMode){ if(_selIds[p.id])delete _selIds[p.id]; else _selIds[p.id]=1;
        var cells=document.querySelectorAll('#pmBody .pm-grid .c'); var cell=cells[i]; if(cell){ var on=!!_selIds[p.id]; cell.classList.toggle('sel',on); var ck=cell.querySelector('.pm-ck'); if(ck)ck.classList.toggle('on',on); }
        var cnt=document.getElementById('pmSelCnt'); if(cnt)cnt.textContent=selCount()+'개';
      } else { openViewerAll(p,'manager'); } },
    _selToggle:function(){ _selMode=!_selMode; if(!_selMode)_selIds={}; if(_gridReopen)_gridReopen(); },
    _selAll:function(){ (window._pmGrid||[]).forEach(function(p){_selIds[p.id]=1;}); if(_gridReopen)_gridReopen(); },
    _selNone:function(){ _selIds={}; if(_gridReopen)_gridReopen(); },
    _selDel:function(){ var ids=Object.keys(_selIds); if(!ids.length){toast('선택된 사진이 없습니다.');return;}
      if(!confirm(ids.length+'장을 TENaR에서 삭제하시겠습니까? 휴대전화 사진 앱의 원본은 삭제되지 않습니다.'))return;
      var seq=Promise.resolve(); ids.forEach(function(id){ seq=seq.then(function(){ return Promise.all([del('photos',id),del('thumbs',id),del('previews',id),del('originals',id)]); }); });
      seq.then(function(){ _selIds={}; toast(ids.length+'장 삭제됨'); return reload(); }).then(function(){ renderMarkers(); if(_gridReopen)_gridReopen(); }); },
    _selShare:function(){ var ids=Object.keys(_selIds); if(!ids.length){toast('선택된 사진이 없습니다.');return;}
      var seq=Promise.resolve(), files=[]; ids.forEach(function(id){ seq=seq.then(function(){ return shareBlob(id).then(function(b){ if(b)files.push(new File([b],'tenar_'+id.slice(0,6)+'.jpg',{type:b.type||'image/jpeg'})); }); }); });
      seq.then(function(){ try{ if(files.length&&navigator.canShare&&navigator.canShare({files:files})){ navigator.share({files:files,text:files.length+'장'}).catch(function(){}); return; } }catch(e){}
        toast('이 기기는 여러 장 공유를 지원하지 않습니다. 한 장씩 공유하세요.'); }); },
    _pview:function(i){ /* 등록 미리보기 썸네일 탭 = 자르기 */ cropSheet(i); },
    _flt:function(k,val){ pmFilter[k]=val; renderManager(); renderMarkers(); },
    _fltReset:function(){ pmFilter={cat:'',year:'',hasGps:'',ptype:''}; renderManager(); renderMarkers(); },
    _rf:function(k,val){ pmRF[k]=val; if(k==='sido'){pmRF.sigungu='';pmRF.emd='';} if(k==='sigungu'){pmRF.emd='';} renderManager(); },
    _rfReset:function(){ pmRF={sido:'',sigungu:'',emd:''}; renderManager(); },
    _edit:edit, _saveEdit:saveEdit, _del:delPhoto, _fly:fly, _pickLoc:pickLoc,
    /* 사진별 값 */
    _set:function(i,k,val){ if(_pending[i]) _pending[i][k]=val; },
    _rot:function(i,fromCrop){ if(!_pending[i])return; _pending[i].userRot=((_pending[i].userRot||0)+90)%360; regenPending(i).then(function(){ if(fromCrop)cropSheet(i); else renderRegister(); }); },
    _cropOpen:function(i){ cropSheet(i); },
    _cbDraw:function(i){ if(_pending[i]){ _pending[i].cropBox=_pending[i].cropBox||{l:0,t:0,r:0,b:0}; attachCrop(_pending[i].cropBox); } },
    _cb:function(i,k,val){ if(_pending[i]){ _pending[i].cropBox=_pending[i].cropBox||{l:0,t:0,r:0,b:0}; _pending[i].cropBox[k]=+val; drawCropBox(i); } },
    _cropReset:function(i){ if(_pending[i]){ _pending[i].cropBox={l:0,t:0,r:0,b:0}; cropSheet(i); } },
    _cropApply:function(i){ regenPending(i).then(function(){ renderRegister(); }); },
    /* [v260] 등록된 사진 조정·공유 */
    _adjust:adjustPhoto, _share:sharePhoto,
    _adjDraw:function(){ if(_adj)attachCrop(_adj.box); },
    _adjRot:function(){ if(_adj){ _adj.rot=((_adj.rot||0)+90)%360; adjMakeUrl().then(function(){ adjustSheet(); }); } },
    _adjCb:function(k,val){ if(_adj){ _adj.box=_adj.box||{l:0,t:0,r:0,b:0}; _adj.box[k]=+val; drawBox(_adj.box); } },
    _adjReset:function(){ if(_adj){ _adj.rot=0; _adj.box={l:0,t:0,r:0,b:0}; adjMakeUrl().then(function(){ adjustSheet(); }); } },
    _adjApply:adjustApply,
    /* [v263] 뷰어 뒤로 · 그리기 */
    _vback:viewerBack, _draw:drawOpen,
    _dColor:function(c){ if(_draw){_draw.color=c;drawPanel();} },
    _dWidth:function(w){ if(_draw){_draw.width=+w;drawPanel();} },
    _dMode:function(m){ if(_draw){_draw.mode=m;drawPanel(); toast(m==='text'?'사진을 탭하면 글씨를 넣습니다':'손가락으로 그리세요');} },
    _dUndo:function(){ if(_draw&&_draw.items.length){ _draw.items.pop(); drawRedraw(); } },
    _dClear:function(){ if(_draw){ _draw.items=[]; drawRedraw(); } },
    /* v7.2 조사구 연결 */
    mountSite:mountSite, hasSite:function(id){return photosOf(id).length;},
    _spQ:function(q){ if(_sp){_sp.q=q;spDraw();} }, _spSel:function(k){ var f=_sp&&_sp.on; if(f)f(decodeURIComponent(k)); },
    _regSite:function(i){ var r=_pending[i]; if(r)sitePicker(r,r.siteId,function(id){ r.siteId=id; renderRegister(); },renderRegister); },
    _linkOne:function(id){ var p=find(id); if(!p)return; viewer.classList.remove('show'); var back=function(){ closeSheet(); viewer.classList.add('show'); renderViewer(); };
      sitePicker(p.locFromSite?null:p,p.siteId,function(sid){ linkSaved(p,sid).then(function(){ toast(sid?'조사구에 연결했습니다':'연결을 끊었습니다'); renderMarkers(); drawBox2(); back(); },function(){ toast('저장하지 못했습니다'); back(); }); },back); },
    _siteAdd:function(k,cam){ _regSite=decodeURIComponent(k); if(cam)PM._cin(); else PM._fin(); },
    _siteOpen:function(k,i){ openViewer(photosOf(decodeURIComponent(k)),i,'site'); },
    _siteOld:function(k){ oldPicker(decodeURIComponent(k)); },
    _olT:function(i){ var id=_ol.l[i].p.id; if(_ol.sel[id])delete _ol.sel[id]; else _ol.sel[id]=1; oldDraw(); },
    _olGo:function(){ var ids=Object.keys(_ol.sel); if(!ids.length){toast('사진을 골라 주세요');return;} var sid=_ol.id,q=Promise.resolve(); closeSheet(); ids.forEach(function(id){ q=q.then(function(){ var p=find(id); return p&&linkSaved(p,sid); }); });
      q.then(function(){ toast(ids.length+'장 연결했습니다'); },function(){ toast('일부 사진을 연결하지 못했습니다'); }).then(function(){ renderMarkers(); drawBox2(); }); },
    _showSite:function(k){ _gridReopen=function(){ PM._showSite(k); }; var id=decodeURIComponent(k); openSheet(id?'📌 '+siteNm(siteOf(id)):'❔ 연결 안 됨',gridHtml(id?photosOf(id):pmPhotos.filter(function(p){return !siteOf(p.siteId);}).sort(byNew)),openManager); },
    _goSite:function(k){ viewer.classList.remove('show'); closeSheet(); OdigoApp.openSite(decodeURIComponent(k)); },
    _bulk:function(kind){ if(kind==='site'){ sitePicker(_pending[0],'',function(id){ _pending.forEach(function(r){r.siteId=id;}); renderRegister(); },renderRegister); return; }
      if(kind==='cat'){ openSheet('분류 일괄', CATS.map(function(c){return '<button class="pm-btn g" style="width:100%;margin:3px 0" onclick="PM._bulkSet(\'cat\',\''+c.id+'\')">'+c.e+' '+esc(c.name)+'</button>';}).join('')+'<button class="pm-btn g" style="width:100%;margin:3px 0" onclick="PM._bulkSet(\'cat\',\'\')">(비움)</button>', renderRegister); }
      else if(kind==='memo'){ var m=window.prompt('전체 사진에 적용할 메모'); if(m!=null){ _pending.forEach(function(r){r.memo=m;}); renderRegister(); } } },
    _bulkSet:function(k,encv){ var val=decodeURIComponent(encv); _pending.forEach(function(r){r[k]=val;}); renderRegister(); },
  };

  /* ---------- 시작 ---------- */
  ensureMap(function(){ reload().catch(function(){}); });
}catch(e){ try{console.warn('PhotoMod init fail',e);}catch(_){} }
})();
})();
