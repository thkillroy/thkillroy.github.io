/* =====================================================================
   kilroy-ads.js — KILROY の広告の部品（v1・2026-12-13）
   置き場所：E:\AppDEV\site\ads\kilroy-ads.js → https://thkilroy.com/ads/kilroy-ads.js

   ・MICHISHIRUBE も、ほかのアプリ・Web も、このファイルを読み込むだけで広告が出る
   ・広告は下の「広告の一覧表（ADS）」に1行足すだけで、順番に加わる
   ・表示のたびに、次の広告へ順番に切り替える
   ・どの広告が何回出て、何回押されたかを Supabase（ad_daily）に数える
   ・「広告」の表示は、この部品が必ず付ける（景品表示法のステマの決まり）

   使い方（アプリの側）：
     <script src="https://thkilroy.com/ads/kilroy-ads.js"></script>
     KilroyAds.show(document.getElementById('ad-box'), { app:'michishirube', place:'panel', lang:'ja', width:320 });
       → 呼ぶたびに次の広告に切り替わる
     KilroyAds.links('hotel', { app:'michishirube', place:'search', lang:'ja' })
       → 場面に合う広告（宿・ツアーなど）のリンクを並べた部品を返す（無ければ null）
     KilroyAds.clear(el)   → 広告を消す（ナビ中などに）

   出さない場面（有料会員・ナビ中・記録中）は、アプリの側で決めて、show を呼ばないか clear する。
   ===================================================================== */
(function(){
'use strict';
if (window.KilroyAds) return;   // 2回読み込まれても1回だけ

// ===== 設定 =====
const CONFIG = {
  // 数を数える先（MICHISHIRUBE と同じ Supabase。公開して大丈夫な鍵）
  supabaseUrl: 'https://zryfljpzllnkukbitfpl.supabase.co',
  supabaseKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpyeWZsanB6bGxua3VrYml0ZnBsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk4MTI4NDcsImV4cCI6MjEwNTM4ODg0N30.RySxqFIiVBvwuwujMjODTkrxD3AJWD26yhqJsEojhMI',
  // 会社のタグ（kind:'tag'）を入れる箱のページ
  frameUrl: 'https://thkilroy.com/ads/frame.html',
  // 数をまとめて送る間隔（ミリ秒）
  flushMs: 30 * 1000,
  // 数えるかどうか（試しのページでは false にする）
  count: true,
};

// 「広告」の文字（言葉が無い時は英語）
const LABEL = { ja:'広告', en:'Ad', zh:'广告', ko:'광고', es:'Anuncio', fr:'Publicité', de:'Anzeige', pt:'Anúncio', it:'Annuncio', th:'โฆษณา', vi:'Quảng cáo', id:'Iklan' };

/* ===== 広告の一覧表 =====
   1行 = 1つの広告。on:true にした物だけが順番に出る。
   id      … 広告の名前（数える時の名前。後から変えない。英数字と - だけ）
   on      … 出すかどうか
   kind    … 'card'（自分で作る四角い広告。リンク先を入れるだけ）
              'tag' （会社の画面でもらったタグ〈<script>や<a><img>〉をそのまま貼る）
              'link'（場面に合わせて出すリンク。宿・ツアー・レンタカーなど。topics で場面を決める）
   places  … どこに出すか（'panel' など。'*' はどこでも）
   width / height … 'tag' の大きさ（会社でもらった大きさ。例 320×50）
   tag     … 'tag' の時、会社でもらったタグをそのまま貼る（` ` の間に）
   href    … 'card' と 'link' の時のリンク先（アフィリエイトのリンク）
   title / text … 'card' と 'link' の文字（言葉ごと。無い言葉は en → ja の順で代わりを使う）
   topics  … 'link' の時、どの場面で出すか（'hotel' 宿・'tour' ツアー・'car' レンタカー・'esim' eSIM など）
   countries … 'link' の時、出す国（例 ['JP']。省くとどの国でも）
   notApps … 出さないアプリ（例 ['michishirube']。自分のアプリの宣伝を、そのアプリの中で出さないため）
*/
const ADS = [
  // --- 自分の広告（登録が済むまでの穴埋め。本物の広告が増えたら on:false にしてもいい） ---
  { id:'self-michishirube', on:true, kind:'card', places:['*'], notApps:['michishirube'],   // MICHISHIRUBE の中では出さない
    href:'https://thkilroy.com/michishirube/',
    title:{ ja:'MICHISHIRUBE', en:'MICHISHIRUBE' },
    text:{ ja:'道を作って、走って、残す。ルートのナビ', en:'Make a route, drive it, keep it.' } },
  { id:'self-youtube', on:true, kind:'card', places:['*'],
    href:'https://www.youtube.com/@KilroyPOV',
    title:{ ja:'KILROY POV', en:'KILROY POV' },
    text:{ ja:'世界の街・自然・夜を歩いて走る POV 映像。話さない、その場の音だけ（YouTube）',
           en:'Immersive POV walks, rides, drives & travel from around the world (YouTube)' } },

  // --- 忍者AdMax（クリック課金）：登録の後、会社の画面で作った広告のタグを貼る ---
  { id:'ninja-320x50', on:false, kind:'tag', places:['panel'], width:320, height:50,
    tag:`` },

  // --- A8.net など（アフィリエイト）：バナーのタグを貼る ---
  // { id:'a8-xxxx-320x50', on:false, kind:'tag', places:['panel'], width:320, height:50, tag:`` },

  // --- 場面に合わせて出す広告（登録の後にリンクを入れる） ---
  { id:'tp-booking', on:false, kind:'link', topics:['hotel'], href:'',
    title:{ ja:'宿を探す（Booking.com）', en:'Find a stay (Booking.com)' } },
  { id:'tp-klook', on:false, kind:'link', topics:['tour'], href:'',
    title:{ ja:'ツアー・入場券（Klook）', en:'Tours & tickets (Klook)' } },
  { id:'tp-discovercars', on:false, kind:'link', topics:['car'], href:'',
    title:{ ja:'レンタカー（DiscoverCars）', en:'Rent a car (DiscoverCars)' } },
  { id:'airalo', on:false, kind:'link', topics:['esim'], href:'',
    title:{ ja:'旅先の eSIM（Airalo）', en:'Travel eSIM (Airalo)' } },
];

// ===== ここから下は仕組み（ふだんは触らない） =====

function pickText(obj, lang){
  if (!obj) return '';
  if (typeof obj === 'string') return obj;
  return obj[lang] || obj.en || obj.ja || '';
}
function esc(s){
  return String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
}
function labelOf(lang){ return LABEL[lang] || LABEL[(lang||'').split('-')[0]] || LABEL.en; }

// 出せる状態の広告か（リンクやタグが空の物は出さない）
function ready(ad){
  if (!ad || !ad.on) return false;
  if (ad.kind === 'tag') return !!(ad.tag && ad.tag.trim());
  return !!ad.href;
}
function fitsPlace(ad, place){
  const p = ad.places || ['*'];
  return p.includes('*') || p.includes(place);
}

// ----- 見た目（1回だけ入れる。アプリの側で .kads-… を上書きして変えられる） -----
let cssDone = false;
function addCss(){
  if (cssDone) return; cssDone = true;
  const st = document.createElement('style');
  st.textContent = `
.kads{ position:relative; text-align:center; }
.kads-label{ font-size:9px; color:#8a8a99; letter-spacing:0.1em; margin-bottom:2px; }
.kads-card{ display:inline-flex; flex-direction:column; justify-content:center; box-sizing:border-box;
  width:320px; max-width:100%; min-height:50px; padding:6px 10px; border:1px solid #262b36; border-radius:8px;
  background:#12141a; color:#e8e8ee; text-decoration:none; text-align:left; line-height:1.35; }
.kads-card b{ color:#ff9f1c; font-size:13px; }
.kads-card span{ font-size:11px; color:#b8b8c6; }
.kads-frame{ border:0; display:block; margin:0 auto; overflow:hidden; }
.kads-links{ margin:6px 0; }
.kads-links a{ display:block; padding:7px 10px; margin-top:4px; border:1px solid #262b36; border-radius:8px;
  background:#12141a; color:#ff9f1c; text-decoration:none; font-size:12px; text-align:left; }
.kads-links a span{ display:block; color:#b8b8c6; font-size:11px; }`;
  document.head.appendChild(st);
}

// ----- 数える（まとめて送る） -----
const buf = new Map();   // 'app|place|id' → { s:出た回数, c:押された回数 }
let flushTimer = null;
function bump(app, place, id, kind){
  if (!CONFIG.count) return;
  const key = app + '|' + place + '|' + id;
  const v = buf.get(key) || { s:0, c:0 };
  if (kind === 'click') v.c++; else v.s++;
  buf.set(key, v);
  if (!flushTimer) flushTimer = setTimeout(flush, CONFIG.flushMs);
}
function flush(){
  clearTimeout(flushTimer); flushTimer = null;
  if (!buf.size) return;
  const rows = [];
  for (const [key, v] of buf){
    const [app, place, ad] = key.split('|');
    rows.push({ app, place, ad, s:v.s, c:v.c });
  }
  buf.clear();
  for (let i = 0; i < rows.length; i += 50){
    try{
      fetch(CONFIG.supabaseUrl + '/rest/v1/rpc/ad_count', {
        method:'POST', keepalive:true,
        headers:{ 'apikey':CONFIG.supabaseKey, 'Authorization':'Bearer ' + CONFIG.supabaseKey, 'Content-Type':'application/json' },
        body: JSON.stringify({ rows: rows.slice(i, i + 50) }),
      }).catch(()=>{});
    }catch(e){}
  }
}
// 画面を閉じる・裏に回る時に、たまった数を送る
document.addEventListener('visibilitychange', ()=>{ if (document.visibilityState === 'hidden') flush(); });
window.addEventListener('pagehide', flush);

// 会社の枠（iframe）の中のクリックは直接は分からない。押された瞬間に画面の注目が枠に移るのを見て数える（目安）
const frames = new Set();
window.addEventListener('blur', ()=>{
  setTimeout(()=>{
    const a = document.activeElement;
    if (a && a.tagName === 'IFRAME' && frames.has(a)){
      bump(a.dataset.kadsApp, a.dataset.kadsPlace, a.dataset.kadsId, 'click');
    }
  }, 0);
});

// ----- 順番 -----
function nextIndex(key, n){
  let i = 0;
  try{ i = parseInt(localStorage.getItem(key) || '0', 10) || 0; }catch(e){}
  const now = i % n;
  try{ localStorage.setItem(key, String((now + 1) % n)); }catch(e){}
  return now;
}

// ----- 1つの広告を作る -----
function buildAd(ad, o){
  if (ad.kind === 'tag'){
    const f = document.createElement('iframe');
    f.className = 'kads-frame';
    f.src = CONFIG.frameUrl + '?ad=' + encodeURIComponent(ad.id);
    f.width = ad.width || 320; f.height = ad.height || 50;
    f.setAttribute('scrolling', 'no');
    f.setAttribute('loading', 'lazy');
    f.title = labelOf(o.lang);
    f.dataset.kadsApp = o.app; f.dataset.kadsPlace = o.place; f.dataset.kadsId = ad.id;
    frames.add(f);
    return f;
  }
  // card
  const a = document.createElement('a');
  a.className = 'kads-card';
  a.href = ad.href; a.target = '_blank'; a.rel = 'sponsored noopener';
  const ti = pickText(ad.title, o.lang), tx = pickText(ad.text, o.lang);
  a.innerHTML = (ti ? '<b>' + esc(ti) + '</b>' : '') + (tx ? '<span>' + esc(tx) + '</span>' : '');
  a.addEventListener('click', ()=> bump(o.app, o.place, ad.id, 'click'));
  return a;
}

function forgetFrames(el){
  if (el) el.querySelectorAll('iframe.kads-frame').forEach(f => frames.delete(f));
}
function forget(el){
  if (!el) return;
  forgetFrames(el);
  if (el._kadsTimer){ clearInterval(el._kadsTimer); el._kadsTimer = null; }
}

// 枠に次の広告を1つ入れる（切り替えのタイマーには触らない）
function render(el, o){
  const list = ADS.filter(ad => ad.kind !== 'link' && ready(ad) && fitsPlace(ad, o.place) &&
    !(ad.notApps || []).includes(o.app) &&
    !(ad.kind === 'tag' && o.width && (ad.width || 320) > o.width));
  forgetFrames(el);
  if (!list.length){ el.innerHTML = ''; return null; }
  const ad = list[nextIndex('kads:' + o.app + ':' + o.place, list.length)];
  const wrap = document.createElement('div');
  wrap.className = 'kads';
  wrap.innerHTML = '<div class="kads-label">' + esc(labelOf(o.lang)) + '</div>';
  wrap.appendChild(buildAd(ad, o));
  el.innerHTML = '';
  el.appendChild(wrap);
  bump(o.app, o.place, ad.id, 'show');
  return ad.id;
}

// ===== 外から使う物 =====
const KilroyAds = {
  version: 1,

  // 広告の枠に、次の広告を出す。呼ぶたびに次の広告へ切り替わる
  // o = { app:'michishirube', place:'panel', lang:'ja', width:320（枠の幅。これより大きいタグの広告は出さない）, rotateSec:0 }
  // 戻り値：出した広告の id（出せる広告が無い時は null）
  show(el, o){
    if (!el) return null;
    o = Object.assign({ app:'web', place:'panel', lang:'ja', width:0, rotateSec:0 }, o || {});
    addCss();
    forget(el);
    const id = render(el, o);
    // 決まった秒ごとに切り替える（会社によっては禁止。AdSense は禁止。使う前に会社の決まりを確かめる）
    if (o.rotateSec > 0){
      el._kadsTimer = setInterval(()=>{
        if (!el.isConnected){ forget(el); return; }
        if (document.visibilityState === 'visible') render(el, o);
      }, o.rotateSec * 1000);
    }
    return id;
  },

  // 広告を消す（ナビ中・記録中・有料会員など）
  clear(el){ forget(el); if (el) el.innerHTML = ''; },

  // 場面に合う広告のリンクを並べた部品を返す（無ければ null）
  // topic：'hotel' 'tour' 'car' 'esim' など / o = { app, place, lang, country:'JP', max:2 }
  links(topic, o){
    o = Object.assign({ app:'web', place:'links', lang:'ja', country:'', max:2 }, o || {});
    addCss();
    const list = ADS.filter(ad => ad.kind === 'link' && ready(ad) && (ad.topics || []).includes(topic) &&
      !(ad.notApps || []).includes(o.app) &&
      (!ad.countries || !o.country || ad.countries.includes(o.country)));
    if (!list.length) return null;
    // 何度も出る時は順番を回す
    const start = nextIndex('kads:' + o.app + ':' + o.place + ':' + topic, list.length);
    const pick = [];
    for (let k = 0; k < Math.min(o.max, list.length); k++) pick.push(list[(start + k) % list.length]);
    const box = document.createElement('div');
    box.className = 'kads kads-links';
    box.innerHTML = '<div class="kads-label">' + esc(labelOf(o.lang)) + '</div>';
    pick.forEach(ad=>{
      const a = document.createElement('a');
      a.href = ad.href; a.target = '_blank'; a.rel = 'sponsored noopener';
      const ti = pickText(ad.title, o.lang), tx = pickText(ad.text, o.lang);
      a.innerHTML = esc(ti) + (tx ? '<span>' + esc(tx) + '</span>' : '');
      a.addEventListener('click', ()=> bump(o.app, o.place, ad.id, 'click'));
      box.appendChild(a);
      bump(o.app, o.place, ad.id, 'show');
    });
    return box;
  },

  // 数えるのを止める・始める（試しのページ用）
  setCount(on){ CONFIG.count = !!on; },
  // たまった数を今すぐ送る
  flush,
  // frame.html が使う：id から広告を探す
  _find(id){ return ADS.find(ad => ad.id === id && ad.kind === 'tag') || null; },
  // 一覧を見る（試しのページ用）
  _list(){ return ADS.map(ad => ({ id:ad.id, kind:ad.kind, on:!!ad.on, ready:ready(ad) })); },
};

window.KilroyAds = KilroyAds;
})();
