// サイトのお知らせ（2026-12-23）：/michishirube/notice.json を読み、出す期間（日本時間）の間だけページの一番上に帯を出す
//  ・中身はアプリと同じ notice.json（GitHub michishirube）。言葉はページの <html lang> で選ぶ
//  ・×で閉じたお知らせは、このブラウザでは二度と出さない（id ごと）
(function(){
  var KEY = 'site_notice_closed';
  function closed(){ try{ return JSON.parse(localStorage.getItem(KEY) || '[]') || []; }catch(e){ return []; } }
  function run(){
    fetch('/michishirube/notice.json?t=' + Math.floor(Date.now() / 60000), { cache: 'no-store' })
      .then(function(r){ return r.ok ? r.json() : null; })
      .then(function(d){
        if(!d || !Array.isArray(d.items)) return;
        var now = Date.now(), c = closed();
        var it = d.items.filter(function(x){ return x && x.id && c.indexOf(x.id) < 0 &&
          (!x.show_from || now >= Date.parse(x.show_from)) && (!x.show_to || now < Date.parse(x.show_to)); })[0];
        if(!it || !it.msg) return;
        var lang = document.documentElement.lang || 'en';
        var text = it.msg[lang] || it.msg[lang.split('-')[0]] || it.msg.en || it.msg.ja;
        if(!text) return;
        var bar = document.createElement('div');
        bar.setAttribute('role', 'status');
        bar.style.cssText = 'position:relative;background:#1b1610;border-bottom:1px solid #ff9f1c;color:#f3ece0;padding:10px 44px 10px 14px;font-size:14px;line-height:1.6;';
        var tx = document.createElement('div'); tx.style.cssText = 'max-width:960px;margin:0 auto;'; tx.textContent = text; bar.appendChild(tx);
        var x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', 'Close');
        x.style.cssText = 'position:absolute;top:6px;right:8px;width:32px;height:32px;border:0;background:transparent;color:#ff9f1c;font-size:22px;cursor:pointer;';
        x.onclick = function(){ var a = closed(); a.push(it.id); try{ localStorage.setItem(KEY, JSON.stringify(a.slice(-30))); }catch(e){} bar.remove(); };
        bar.appendChild(x);
        document.body.insertBefore(bar, document.body.firstChild);
      })
      .catch(function(){});
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
