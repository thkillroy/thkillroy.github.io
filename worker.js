// thkilroy.com の入口。/michishirube/ 以下だけをアプリの Worker（michishirube）につなぎ、ほかはサイトのファイルを配る
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // /michishirube（最後の / が無い）は /michishirube/ へ
    if (url.pathname === '/michishirube') {
      url.pathname = '/michishirube/';
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname.startsWith('/michishirube/')) {
      let p = url.pathname.slice('/michishirube'.length);   // 例：/michishirube/michishirube.html → /michishirube.html
      if (p.endsWith('/')) p += 'index.html';                // フォルダの時は index.html
      const target = new URL(p + url.search, 'https://michishirube.internal');
      return env.APP.fetch(new Request(target.toString(), request));
    }
    return env.ASSETS.fetch(request);
  }
};
