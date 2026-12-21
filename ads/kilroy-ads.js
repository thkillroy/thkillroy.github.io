/* =====================================================================
   kilroy-ads.js — KILROY の広告の部品（v6・2026-12-21）
   置き場所：E:\AppDEV\site\ads\kilroy-ads.js → https://thkilroy.com/ads/kilroy-ads.js

   ・MICHISHIRUBE も、ほかのアプリ・Web も、このファイルを読み込むだけで広告が出る
   ・広告は下の「広告の一覧表（ADS）」に1行足すだけで、順番に加わる
   ・表示のたびに、次の広告へ順番に切り替える
   ・どの広告が何回出て、何回押されたかを Supabase（ad_daily）に数える
   ・「広告」の表示は、この部品が必ず付ける（景品表示法のステマの決まり）

   使い方（アプリの側）：
     <script src="https://thkilroy.com/ads/kilroy-ads.js"></script>
     KilroyAds.show(document.getElementById('ad-box'), { app:'michishirube', place:'panel', lang:'ja', width:320 });
       → lang はアプリで選んでいる言葉を渡す。省くと、見ている人の端末の言葉になる
       → 呼ぶたびに次の広告に切り替わる
     ★v4：広告の枠は1つにまとめる（おすすめ）
     KilroyAds.show(枠, { app:'michishirube', place:'panel', lang:'ja', topics:['tour','car','esim'], country:'TH', max:2, rotateSec:30 })
       → topics に合う旅行の広告から、種類の違う物を max 個（2つ）だけ出す。「広告」の文字は一番上に1つ
       → 旅行の広告が1つも無い時と、開いてから最初の1回だけ、自分の広告（KILROY POV など）を出す
       → 呼ぶたびに、次の組み合わせに切り替わる。rotateSec を付けると、その秒ごとにも切り替わる（画面が見えている間だけ）
     KilroyAds.links('esim', { app:'michishirube', place:'route', lang:'ja', country:'TH' })
       → 場面に合う広告のリンクを並べた部品を返す（無ければ null）
       → 場面（topic）：'tour' ツアー・入場券／'esim' eSIM／'car' レンタカー・空港の送迎／'transfer' 空港の送迎／'storage' 荷物預け／'hotel' 宿（今は無し）
       → country は2文字の国コード（JP・TH など）。分かれば、その国のページへ飛ぶ（ページがある会社だけ）
     KilroyAds.setNative(true)   → Android などアプリの中で動いている時に1回呼ぶ（呼ばなくても Capacitor なら自分で見分ける）
       → アプリの中では、アプリに出してはいけない会社（noApp）を出さない。サブIDも AND になる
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
  // Travelpayouts（ID 824735）
  //   trs    … サイト・Web版のプロジェクト「Thkilroy」の番号
  //   trsApp … Android アプリのプロジェクトの番号。サポートの指示（2026-12-21）：アプリはサイトと別のプロジェクトとして
  //            登録・審査して、アプリ用のリンクを使う。空の間は、アプリの中では Travelpayouts の広告を出さない
  tp: { marker:'824735', trs:'619726', trsApp:'' },
  // アプリの中か（setNative で決める。null の時は自分で見分ける）
  native: null,
};

// 場面ごとの文字（15の言葉）
const TOPIC = {
  tour:{ ja:'ツアー・入場券', en:'Tours & tickets', 'zh-CN':'旅游团・门票', 'zh-TW':'旅遊團・門票', ko:'투어・입장권', es:'Tours y entradas',
    fr:'Visites et billets', th:'ทัวร์และตั๋ว', vi:'Tour & vé tham quan', de:'Touren & Tickets', ru:'Экскурсии и билеты',
    pt:'Passeios e ingressos', ar:'جولات وتذاكر', it:'Tour e biglietti', id:'Tur & tiket' },
  esim:{ ja:'旅先の eSIM', en:'Travel eSIM', 'zh-CN':'旅行 eSIM', 'zh-TW':'旅遊 eSIM', ko:'여행용 eSIM', es:'eSIM de viaje',
    fr:'eSIM de voyage', th:'eSIM สำหรับเดินทาง', vi:'eSIM du lịch', de:'Reise-eSIM', ru:'eSIM для поездок',
    pt:'eSIM de viagem', ar:'شريحة eSIM للسفر', it:'eSIM da viaggio', id:'eSIM perjalanan' },
  car:{ ja:'レンタカー', en:'Car rental', 'zh-CN':'租车', 'zh-TW':'租車', ko:'렌터카', es:'Alquiler de coches',
    fr:'Location de voiture', th:'รถเช่า', vi:'Thuê xe', de:'Mietwagen', ru:'Аренда авто',
    pt:'Aluguel de carro', ar:'تأجير سيارات', it:'Noleggio auto', id:'Sewa mobil' },
  transfer:{ ja:'空港の送迎', en:'Airport transfer', 'zh-CN':'机场接送', 'zh-TW':'機場接送', ko:'공항 픽업', es:'Traslado al aeropuerto',
    fr:'Transfert aéroport', th:'รถรับส่งสนามบิน', vi:'Đưa đón sân bay', de:'Flughafentransfer', ru:'Трансфер из аэропорта',
    pt:'Transfer do aeroporto', ar:'النقل من المطار', it:'Transfer aeroporto', id:'Antar-jemput bandara' },
  storage:{ ja:'荷物預け', en:'Luggage storage', 'zh-CN':'行李寄存', 'zh-TW':'行李寄放', ko:'짐 보관', es:'Consigna de equipaje',
    fr:'Consigne à bagages', th:'ฝากกระเป๋า', vi:'Gửi hành lý', de:'Gepäckaufbewahrung', ru:'Хранение багажа',
    pt:'Guarda-volumes', ar:'تخزين الأمتعة', it:'Deposito bagagli', id:'Penitipan bagasi' },
};

// v6：旅行の広告の1行目（場面ごとのひと言。{c} に国の名前が入る。国が分からない時は HOOK_NOCOUNTRY）
const HOOK = {
  tour:{ ja:'{c}で何する？', en:"{c}: what's the plan?", 'zh-CN':'在{c}玩什么？', 'zh-TW':'在{c}玩什麼？', ko:'{c}에서 뭐 하지?',
    es:'{c}: ¿qué hacemos?', fr:'{c} : on fait quoi ?', th:'ไป{c} ทำอะไรดี?', vi:'Đến {c} chơi gì?', de:'{c}: Was machen wir?',
    ru:'{c}: чем заняться?', pt:'{c}: o que fazer?', ar:'{c}: ماذا ستفعل؟', it:'{c}: cosa si fa?', id:'Ngapain di {c}?' },
  storage:{ ja:'荷物を預けて、{c}を身軽に', en:'Drop your bags, explore {c} light', 'zh-CN':'寄存行李，轻装游{c}', 'zh-TW':'寄放行李，輕裝遊{c}',
    ko:'짐은 맡기고 {c} 여행은 가볍게', es:'Deja la maleta y recorre {c} ligero', fr:'Bagages déposés, {c} en toute légèreté',
    th:'ฝากกระเป๋า แล้วเที่ยว{c}ตัวเบา', vi:'Gửi hành lý, khám phá {c} nhẹ tênh', de:'Gepäck weg, {c} entdecken',
    ru:'{c} налегке: сдайте багаж', pt:'{c} sem peso: deixe a mala', ar:'اترك أمتعتك واستكشف {c} بخفة',
    it:'{c} a mani libere: lascia i bagagli', id:'Titip koper, jelajahi {c} tanpa beban' },
  car:{ ja:'{c}を車で走る？', en:'Road trip in {c}?', 'zh-CN':'开车游{c}？', 'zh-TW':'開車遊{c}？', ko:'{c}에서 드라이브?',
    es:'¿{c} en coche?', fr:'{c} en voiture ?', th:'ขับรถเที่ยว{c}?', vi:'Lái xe khắp {c}?', de:'{c} mit dem Auto?',
    ru:'{c} на машине?', pt:'{c} de carro?', ar:'{c} بالسيارة؟', it:'{c} in auto?', id:'Keliling {c} naik mobil?' },
  transfer:{ ja:'空港から迷わず宿へ', en:'From the airport straight to your stay', 'zh-CN':'出了机场，直奔住处', 'zh-TW':'出了機場，直奔住處',
    ko:'공항에서 숙소까지 헤매지 않고', es:'Del aeropuerto al alojamiento, sin perderte', fr:"De l'aéroport à l'hôtel, sans stress",
    th:'จากสนามบินถึงที่พัก ไม่หลง', vi:'Từ sân bay về chỗ ở, không lạc', de:'Vom Flughafen direkt zur Unterkunft',
    ru:'Из аэропорта — прямо к жилью', pt:'Do aeroporto direto para a hospedagem', ar:'من المطار إلى مكان إقامتك مباشرة',
    it:"Dall'aeroporto all'alloggio, senza pensieri", id:'Dari bandara langsung ke penginapan' },
  esim:{ ja:'{c}に着いたらすぐネット', en:'Online the moment you land in {c}', 'zh-CN':'一到{c}就能上网', 'zh-TW':'一到{c}就能上網',
    ko:'{c} 도착하자마자 인터넷', es:'Internet nada más llegar a {c}', fr:"{c} : connecté dès l'arrivée", th:'ถึง{c}ปุ๊บ เน็ตใช้ได้ปั๊บ',
    vi:'Vừa tới {c} là có mạng', de:'{c}: sofort online nach der Landung', ru:'{c}: интернет сразу после посадки',
    pt:'{c}: internet assim que chegar', ar:'إنترنت فور وصولك إلى {c}', it:'{c}: online appena atterri', id:'Sampai {c}, langsung online' },
};
// 国が分からない時に {c} に入れる言葉
const HOOK_NOCOUNTRY = { ja:'旅先', en:'your destination', 'zh-CN':'目的地', 'zh-TW':'目的地', ko:'여행지', es:'tu destino',
  fr:'votre destination', th:'ปลายทาง', vi:'điểm đến', de:'dein Reiseziel', ru:'поездка', pt:'seu destino', ar:'وجهتك',
  it:'la tua meta', id:'tujuanmu' };

// 場面ごとの絵と色（リンクの広告の見た目）。新しい場面は、ここと TOPIC（文字）に1行ずつ足す
const LOOK = {
  tour:    { icon:'🎫', color:'#ff9f1c' },
  esim:    { icon:'📶', color:'#2ecc71' },
  car:     { icon:'🚗', color:'#3b82f6' },
  transfer:{ icon:'✈️', color:'#a78bfa' },
  storage: { icon:'🧳', color:'#f472b6' },
  hotel:   { icon:'🏨', color:'#14b8a6' },
};

// 国コード → 国のページの名前（eSIM の会社用。1語の国だけ。ほかの国はトップページ）
const COUNTRY_SLUG = {
  JP:'japan', TH:'thailand', VN:'vietnam', ID:'indonesia', MY:'malaysia', SG:'singapore', PH:'philippines', KH:'cambodia',
  LA:'laos', TW:'taiwan', CN:'china', IN:'india', NP:'nepal', MN:'mongolia', GE:'georgia', AM:'armenia',
  FR:'france', DE:'germany', IT:'italy', ES:'spain', PT:'portugal', GR:'greece', CH:'switzerland', AT:'austria',
  NL:'netherlands', BE:'belgium', PL:'poland', HR:'croatia', IS:'iceland', NO:'norway', SE:'sweden', FI:'finland',
  DK:'denmark', IE:'ireland', MX:'mexico', CA:'canada', AU:'australia', BR:'brazil', AR:'argentina', PE:'peru',
  CL:'chile', EG:'egypt', MA:'morocco',
};
function slugOf(cc){ return COUNTRY_SLUG[String(cc || '').toUpperCase()] || ''; }

// 「広告」の文字（MICHISHIRUBE と同じ15の言葉。無い言葉は英語）
const LABEL = { ja:'広告', en:'Ad', 'zh-CN':'广告', 'zh-TW':'廣告', ko:'광고', es:'Anuncio', fr:'Publicité', th:'โฆษณา',
  vi:'Quảng cáo', de:'Anzeige', ru:'Реклама', pt:'Anúncio', ar:'إعلان', it:'Annuncio', id:'Iklan' };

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
   title / text … 'card' と 'link' の文字。言葉ごとに書く（ja・en・zh-CN・zh-TW・ko・es・fr・th・vi・de・ru・pt・ar・it・id）。
                  無い言葉は en → ja の順で代わりを使う。全部の言葉で同じなら文字だけ書く（例 title:'KILROY POV'）
   topics  … 'link' の時、どの場面で出すか（'hotel' 宿・'tour' ツアー・'car' レンタカー・'esim' eSIM など）
   countries … 'link' の時、出す国（例 ['JP']。省くとどの国でも）
   notApps … 出さないアプリ（例 ['michishirube']。自分のアプリの宣伝を、そのアプリの中で出さないため）
   noApp   … true にすると、アプリ（Android など）の中では出さない。Web版だけで出す（会社の決まりでアプリが ✕ の時）
   tp      … Travelpayouts の会社の番号 { c:campaign_id, p:p }。href の代わりに、リンクを自分で組み立てる
   home    … tp の時の行き先（会社のトップページ）
   countryUrl … tp の時、国コードから国のページを作る関数。作れない時は '' を返す（トップページになる）
   brand   … 'link' の時に出す会社の名前
*/
const ADS = [
  // --- 自分の広告（登録が済むまでの穴埋め。本物の広告が増えたら on:false にしてもいい） ---
  { id:'self-michishirube', on:true, kind:'card', places:['*'], notApps:['michishirube'],   // MICHISHIRUBE の中では出さない
    href:'https://thkilroy.com/michishirube/',
    title:'MICHISHIRUBE',
    text:{
      ja:'道を作って、走って、残す。ルートのナビ',
      en:'Make a route, drive it, keep it. Route navigation.',
      'zh-CN':'规划道路、行驶、留存。路线导航',
      'zh-TW':'規劃道路、行駛、留存。路線導航',
      ko:'길을 만들고, 달리고, 남긴다. 루트 내비',
      es:'Crea la ruta, recórrela, guárdala. Navegación de rutas.',
      fr:"Créez la route, parcourez-la, gardez-la. Navigation d'itinéraires.",
      th:'สร้างเส้นทาง ขับ แล้วเก็บไว้ ระบบนำทางตามเส้นทาง',
      vi:'Tạo tuyến đường, đi và lưu lại. Dẫn đường theo tuyến.',
      de:'Route erstellen, fahren, festhalten. Routen-Navigation.',
      ru:'Создайте маршрут, проедьте его, сохраните. Навигация по маршрутам.',
      pt:'Crie a rota, percorra-a, guarde-a. Navegação por rotas.',
      ar:'اصنع الطريق، وسِر فيه، واحفظه. ملاحة المسارات.',
      it:'Crea il percorso, percorrilo, conservalo. Navigazione per percorsi.',
      id:'Buat rute, jalani, simpan. Navigasi rute.',
    } },
  { id:'self-youtube', on:true, kind:'card', places:['*'],
    href:'https://www.youtube.com/@KilroyPOV',
    title:'KILROY POV',
    text:{
      ja:'世界の街・自然・夜　歩く・走る・立ち止まる POV 映像。（YouTube）',
      en:"POV videos that walk, ride and pause through the world's streets, nature and nights. (YouTube)",
      'zh-CN':'在世界的街道、自然与夜晚中行走、奔驰、驻足的 POV 影像。（YouTube）',
      'zh-TW':'在世界的街道、自然與夜晚中行走、奔馳、駐足的 POV 影像。（YouTube）',
      ko:'세계의 거리・자연・밤을 걷고, 달리고, 멈춰 서는 POV 영상. (YouTube)',
      es:'Vídeos POV que caminan, recorren y se detienen por las calles, la naturaleza y las noches del mundo. (YouTube)',
      fr:"Des vidéos POV qui marchent, roulent et s'arrêtent dans les rues, la nature et les nuits du monde. (YouTube)",
      th:'วิดีโอ POV ที่เดิน ขับ และหยุดพัก ไปตามถนน ธรรมชาติ และยามค่ำคืนทั่วโลก (YouTube)',
      vi:'Video POV đi bộ, lái xe và dừng chân giữa phố phường, thiên nhiên và màn đêm khắp thế giới. (YouTube)',
      de:'POV-Videos: gehen, fahren und innehalten in Straßen, Natur und Nächten der Welt. (YouTube)',
      ru:'POV-видео: идём, едем и останавливаемся на улицах, среди природы и в ночи по всему миру. (YouTube)',
      pt:'Vídeos POV que caminham, percorrem e param pelas ruas, natureza e noites do mundo. (YouTube)',
      ar:'فيديوهات POV نمشي فيها ونتجوّل ونتوقّف بين شوارع العالم وطبيعته ولياليه. (YouTube)',
      it:'Video POV che camminano, viaggiano e si fermano tra strade, natura e notti del mondo. (YouTube)',
      id:'Video POV berjalan, berkendara, dan berhenti sejenak di jalanan, alam, dan malam di seluruh dunia. (YouTube)',
    } },

  // --- 忍者AdMax（クリック課金）：登録の後、会社の画面で作った広告のタグを貼る ---
  { id:'ninja-320x50', on:false, kind:'tag', places:['panel'], width:320, height:50,
    tag:`` },

  // --- A8.net など（アフィリエイト）：バナーのタグを貼る ---
  // { id:'a8-xxxx-320x50', on:false, kind:'tag', places:['panel'], width:320, height:50, tag:`` },

  // --- 場面に合わせて出す広告（Travelpayouts・2026-12-18） ---
  // 宿（hotel）は、使える会社が無い。サイトに旅の記事を作って、Booking 系・Agoda などを再申請してから足す
  // ツアー・入場券
  { id:'tp-tiqets', pitch:{ ja:'スマホでポチッ。行列スルーの入場券も', en:'Tickets on your phone — some skip the line', 'zh-CN':'手机一点就订，部分门票免排队', 'zh-TW':'手機一點就訂，部分門票免排隊', ko:'폰으로 톡, 줄 안 서는 입장권도', es:'Entradas en el móvil, algunas sin colas', fr:'Billets sur mobile, certains coupe-file', th:'จองในมือถือ มีตั๋วไม่ต้องต่อคิวด้วย', vi:'Đặt vé trên điện thoại, có vé không cần xếp hàng', de:'Tickets aufs Handy – manche ohne Anstehen', ru:'Билеты в телефоне — есть и без очереди', pt:'Ingressos no celular — alguns sem fila', ar:'تذاكر على هاتفك، وبعضها بدون طوابير', it:'Biglietti sul telefono, alcuni salta-fila', id:'Tiket di ponsel, ada yang bebas antre' },
      on:true, kind:'link', topics:['tour'], brand:'Tiqets',   tp:{ c:89,  p:2074 }, home:'https://tiqets.com' },
  { id:'tp-kkday', pitch:{ ja:'アジアの遊び、ぎっしり', en:"Asia's fun, packed in one place", 'zh-CN':'亚洲玩乐，满满都是', 'zh-TW':'亞洲玩樂，滿滿都是', ko:'아시아 놀거리가 가득', es:'Asia, llena de planes', fr:"L'Asie, plein d'activités", th:'เที่ยวเอเชีย มีให้เลือกเพียบ', vi:'Châu Á, trò vui đầy ắp', de:'Asien voller Erlebnisse', ru:'Азия: развлечений — масса', pt:'Ásia cheia de passeios', ar:'آسيا مليئة بالأنشطة', it:'Asia piena di esperienze', id:'Seru-seruan Asia, lengkap' },
       on:true, kind:'link', topics:['tour'], brand:'KKday',    tp:{ c:633, p:9074 }, home:'https://kkday.com' },
  { id:'tp-wegotrip', pitch:{ ja:'ガイドはイヤホンの中。好きなペースで', en:"Your guide's in your earbuds. Your pace.", 'zh-CN':'导游就在耳机里，按自己的节奏', 'zh-TW':'導遊就在耳機裡，照自己的步調', ko:'가이드는 이어폰 속에. 내 속도로', es:'El guía, en tus auriculares. A tu ritmo', fr:'Le guide dans vos écouteurs, à votre rythme', th:'ไกด์อยู่ในหูฟัง เที่ยวตามจังหวะตัวเอง', vi:'Hướng dẫn viên trong tai nghe, đi theo nhịp của bạn', de:'Der Guide im Ohr – in deinem Tempo', ru:'Гид в наушниках. В своём темпе', pt:'O guia no seu fone. No seu ritmo', ar:'المرشد في سماعتك، وعلى راحتك', it:'La guida nelle cuffie, al tuo ritmo', id:'Pemandu di earphone, jalan sesukamu' },
    on:true, kind:'link', topics:['tour'], brand:'WeGoTrip', tp:{ c:150, p:4487 }, home:'https://wegotrip.com' },
  { id:'tp-klook', pitch:{ ja:'思い立ったら即予約。今日の分も', en:'Book on a whim — even for today', 'zh-CN':'说走就订，当天的也有', 'zh-TW':'說走就訂，當天的也有', ko:'생각나면 바로 예약, 오늘 것도', es:'Reserva al momento, también para hoy', fr:"Réservez sur un coup de tête, même pour aujourd'hui", th:'นึกได้ก็จองเลย ของวันนี้ก็มี', vi:'Nghĩ là đặt ngay, có cả cho hôm nay', de:'Spontan buchen – auch für heute', ru:'Бронируйте сразу — есть и на сегодня', pt:'Reserve na hora, até para hoje', ar:'احجز فورًا، حتى لليوم', it:"Prenota d'impulso, anche per oggi", id:'Pesan dadakan, yang hari ini juga ada' },
       on:true, kind:'link', topics:['tour'], brand:'Klook',    tp:{ c:137, p:4110 }, home:'https://klook.com',
    noApp:true },   // Klook はアプリ ✕（Web版だけ）
  // eSIM
  { id:'tp-yesim', pitch:{ ja:'着いて数分でオンライン。200以上の国と地域で', en:'Online minutes after landing. 200+ countries & regions', 'zh-CN':'落地几分钟就上网，200多个国家和地区', 'zh-TW':'落地幾分鐘就上網，200多個國家和地區', ko:'도착 몇 분 만에 온라인, 200개 이상 국가・지역', es:'Conectado en minutos. Más de 200 países y regiones', fr:'En ligne en quelques minutes. 200+ pays et régions', th:'ถึงไม่กี่นาทีก็ออนไลน์ กว่า 200 ประเทศและภูมิภาค', vi:'Có mạng sau vài phút, hơn 200 quốc gia & vùng', de:'In Minuten online – 200+ Länder & Regionen', ru:'Онлайн за минуты. 200+ стран и регионов', pt:'Online em minutos. Mais de 200 países e regiões', ar:'اتصال خلال دقائق، في أكثر من 200 دولة ومنطقة', it:'Online in pochi minuti. Oltre 200 paesi e regioni', id:'Online dalam hitungan menit, 200+ negara & wilayah' },
    on:true, kind:'link', topics:['esim'], brand:'Yesim', tp:{ c:224, p:5998 }, home:'https://yesim.app/',
    countryUrl: cc => slugOf(cc) ? 'https://yesim.app/country/' + slugOf(cc) + '/' : '' },
  { id:'tp-saily', pitch:{ ja:'広告ブロックで、ギガ長持ち', en:'Block ads, make your data last', 'zh-CN':'拦截广告，流量更耐用', 'zh-TW':'擋廣告，流量更耐用', ko:'광고 차단으로 데이터 오래오래', es:'Bloquea anuncios y estira tus datos', fr:'Bloquez les pubs, vos données durent plus', th:'บล็อกโฆษณา เน็ตอยู่ได้นานขึ้น', vi:'Chặn quảng cáo, data dùng lâu hơn', de:'Werbung blocken, Daten sparen', ru:'Блокирует рекламу — трафика хватит надольше', pt:'Bloqueie anúncios, seus dados rendem mais', ar:'احجب الإعلانات ووفّر بياناتك', it:'Blocca la pubblicità, i dati durano di più', id:'Blokir iklan, kuota lebih awet' },
    on:true, kind:'link', topics:['esim'], brand:'Saily', tp:{ c:629, p:8979 }, home:'https://saily.com/',
    countryUrl: cc => slugOf(cc) ? 'https://saily.com/esim-' + slugOf(cc) + '/' : '' },
  // レンタカー・空港の送迎（ルートの広告は 'car' で呼ばれるので、送迎も 'car' に入れる）
  { id:'tp-localrent', pitch:{ ja:'地元の車屋さんから。保証金ゼロの車も', en:'Cars from local rental firms — some with no deposit', 'zh-CN':'本地租车行的车，也有免押金的', 'zh-TW':'在地租車行的車，也有免押金的', ko:'현지 렌터카 업체, 보증금 없는 차도', es:'Coches de empresas locales, algunos sin fianza', fr:'Loueurs locaux, certaines voitures sans caution', th:'รถจากร้านเช่าท้องถิ่น มีแบบไม่ต้องมัดจำ', vi:'Xe từ hãng địa phương, có xe không cần cọc', de:'Autos von lokalen Vermietern – manche ohne Kaution', ru:'Машины местных прокатов — есть без залога', pt:'Carros de locadoras locais, alguns sem caução', ar:'سيارات من شركات محلية، وبعضها بدون تأمين', it:'Auto da noleggiatori locali, alcune senza cauzione', id:'Mobil dari rental lokal, ada yang tanpa deposit' },
      on:true, kind:'link', topics:['car'],             brand:'Localrent',   tp:{ c:87,  p:2043 }, home:'https://localrent.com/en' },
  { id:'tp-gettransfer', pitch:{ ja:'値段は運転手が出す。あなたは選ぶだけ', en:'Drivers name the price. You just pick', 'zh-CN':'司机报价，你只管挑', 'zh-TW':'司機報價，你只管挑', ko:'가격은 기사가 제시, 당신은 고르기만', es:'Los conductores ponen el precio. Tú eliges', fr:'Les chauffeurs proposent, vous choisissez', th:'คนขับเสนอราคา คุณแค่เลือก', vi:'Tài xế báo giá, bạn chỉ việc chọn', de:'Fahrer machen Angebote, du wählst', ru:'Цену предлагают водители. Вам — выбрать', pt:'Motoristas dão o preço. Você só escolhe', ar:'السائقون يعرضون السعر، وأنت تختار', it:'I prezzi li fanno gli autisti. Tu scegli', id:'Sopir yang kasih harga, kamu tinggal pilih' },
    on:true, kind:'link', topics:['car','transfer'], brand:'GetTransfer', tp:{ c:147, p:4439 }, home:'https://gettransfer.com', label:'transfer' },
  { id:'tp-kiwitaxi', pitch:{ ja:'名前の札でお出迎え。値段は乗る前に決まる', en:'Met with your name on a sign. Price fixed before you ride', 'zh-CN':'举牌接机，上车前价格就定好', 'zh-TW':'舉牌接機，上車前價格就定好', ko:'이름 팻말로 마중, 요금은 타기 전에 확정', es:'Te esperan con tu nombre. Precio cerrado antes de subir', fr:'Accueil avec pancarte. Prix fixé avant de monter', th:'มีป้ายชื่อรอรับ ราคาตกลงก่อนขึ้นรถ', vi:'Đón bằng bảng tên, giá chốt trước khi lên xe', de:'Abholung mit Namensschild, Preis steht vorher fest', ru:'Встреча с табличкой. Цена известна заранее', pt:'Recepção com plaquinha. Preço fechado antes de embarcar', ar:'استقبال بلافتة باسمك، والسعر محدد قبل الركوب', it:'Accoglienza con cartello. Prezzo fissato prima di salire', id:'Dijemput pakai papan nama. Harga pasti sebelum naik' },
       on:true, kind:'link', topics:['car','transfer'], brand:'Kiwitaxi',    tp:{ c:1,   p:647  }, home:'https://kiwitaxi.com',    label:'transfer' },
  // 荷物預け（観光地の近くで使うので 'tour' にも入れる）
  { id:'tp-radical', pitch:{ ja:'スーツケースは街のお店へ。補償付きで手ぶら', en:'Leave your bags at a local shop. Covered & hands-free', 'zh-CN':'行李交给街边小店，有保障，空手逛', 'zh-TW':'行李交給街上店家，有保障，空手逛', ko:'짐은 동네 가게에, 보상 포함 빈손 여행', es:'Tu maleta, en una tienda local. Con garantía y manos libres', fr:'Vos bagages chez un commerçant. Couverts, mains libres', th:'ฝากกระเป๋าไว้ร้านในเมือง มีประกัน มือว่าง', vi:'Gửi vali ở cửa hàng gần đó, có bảo hiểm, tay không dạo phố', de:'Koffer beim Laden um die Ecke – versichert & frei', ru:'Багаж — в магазин рядом. С гарантией, руки свободны', pt:'Mala numa loja local. Com garantia e mãos livres', ar:'اترك حقيبتك في متجر قريب، مع ضمان وبيدين حرتين', it:'Bagagli in un negozio vicino. Garantiti, mani libere', id:'Titip koper di toko lokal. Ada jaminan, tangan bebas' },
    on:true, kind:'link', topics:['tour','storage'], brand:'Radical Storage', tp:{ c:209, p:5867 }, home:'https://radicalstorage.com', label:'storage' },
];

// ===== ここから下は仕組み（ふだんは触らない） =====

// 言葉を決める：アプリが渡した言葉。'auto' や省いた時は、見ている人の端末の言葉
function resolveLang(lang){
  if (!lang || lang === 'auto'){
    try{ lang = (navigator.languages && navigator.languages[0]) || navigator.language || 'en'; }catch(e){ lang = 'en'; }
  }
  return String(lang);
}
// 言葉ごとの文字から選ぶ：ぴったり（zh-TW）→ 同じ仲間（zh → zh-CN など）→ 英語 → 日本語
function pickFrom(obj, lang){
  if (!obj) return '';
  if (typeof obj === 'string') return obj;
  return obj[pickKey(obj, lang)] || '';
}
// どの言葉の文字を使うか（キー）を決める
function pickKey(obj, lang){
  const keys = Object.keys(obj);
  const low = lang.toLowerCase(), base = low.split('-')[0];
  let k = keys.find(x => x.toLowerCase() === low);
  if (!k && base === 'zh'){   // 中国語：台湾・香港・マカオ・繁体字は zh-TW、ほかは zh-CN
    k = /-(tw|hk|mo|hant)/.test(low) ? keys.find(x => x === 'zh-TW') : keys.find(x => x === 'zh-CN');
  }
  if (!k) k = keys.find(x => x.toLowerCase() === base) || keys.find(x => x.toLowerCase().split('-')[0] === base);
  if (k && obj[k]) return k;
  return obj.en ? 'en' : obj.ja ? 'ja' : keys[0];
}
function pickText(obj, lang){ return pickFrom(obj, lang); }
function esc(s){
  return String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
}
// 国の名前（その言葉で。端末が国の名前を知らない時は ''）
function countryName(cc, key){
  if (!cc) return '';
  try{ const n = new Intl.DisplayNames([key], { type:'region' }).of(cc); return (n && n !== cc) ? n : ''; }catch(e){ return ''; }
}
// 1行目のひと言を作る
function hookOf(topic, o){
  const h = HOOK[topic];
  if (!h) return '';
  const key = pickKey(h, o.lang);
  const name = countryName(o.country, key) || HOOK_NOCOUNTRY[key] || HOOK_NOCOUNTRY.en;
  let t = h[key];
  if (t.indexOf('{c}') === 0) t = t.replace('{c}', name.charAt(0).toUpperCase() + name.slice(1));
  return t.replace('{c}', name);
}
function labelOf(lang){ return pickFrom(LABEL, lang) || LABEL.en; }
// v6：旅行の広告の上の文字（会社の公式の広告ではなく、KILROY の提携リンクだと分かるように）
const LINK_LABEL = { ja:'広告 · KILROY の提携リンク', en:'Ad · KILROY partner links', 'zh-CN':'广告 · KILROY 合作链接', 'zh-TW':'廣告 · KILROY 合作連結',
  ko:'광고 · KILROY 제휴 링크', es:'Anuncio · Enlaces de socios de KILROY', fr:'Publicité · Liens partenaires KILROY',
  th:'โฆษณา · ลิงก์พันธมิตรของ KILROY', vi:'Quảng cáo · Liên kết đối tác của KILROY', de:'Anzeige · KILROY-Partnerlinks',
  ru:'Реклама · партнёрские ссылки KILROY', pt:'Anúncio · Links de parceiros KILROY', ar:'إعلان · روابط شركاء KILROY',
  it:'Annuncio · Link partner di KILROY', id:'Iklan · Tautan mitra KILROY' };
function linkLabelOf(lang){ return pickFrom(LINK_LABEL, lang) || LINK_LABEL.en; }

// 出せる状態の広告か（リンクやタグが空の物は出さない）
function ready(ad){
  if (!ad || !ad.on) return false;
  if (ad.kind === 'tag') return !!(ad.tag && ad.tag.trim());
  if (ad.tp) return !!(ad.tp.c && ad.tp.p && ad.home) && (!isNative() || !!CONFIG.tp.trsApp);
  return !!ad.href;
}

// アプリの中で動いているか（setNative で決めた物 → Capacitor で見分ける）
function isNative(){
  if (CONFIG.native !== null) return !!CONFIG.native;
  try{ return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); }catch(e){ return false; }
}
// アプリの中で出してよいか
function okHere(ad){ return !(ad.noApp && isNative()); }

// サブID：アプリ名_WEB か AND_場所（例 MICHISHIRUBE_AND_ROUTE）。どこで売れたかを Travelpayouts の画面で分けて見る
function subIdOf(o){
  return (String(o.app) + '_' + (isNative() ? 'AND' : 'WEB') + '_' + String(o.place))
    .toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 60);
}
// リンクの行き先を作る（Travelpayouts の会社は組み立てる）
function hrefOf(ad, o){
  if (!ad.tp) return ad.href;
  let u = '';
  if (o && o.country && ad.countryUrl){ try{ u = ad.countryUrl(o.country) || ''; }catch(e){ u = ''; } }
  if (!u) u = ad.home;
  return 'https://tp.media/r?campaign_id=' + ad.tp.c + '&marker=' + CONFIG.tp.marker + '&p=' + ad.tp.p +
    '&sub_id=' + encodeURIComponent(subIdOf(o || {})) + '&trs=' + (isNative() ? CONFIG.tp.trsApp : CONFIG.tp.trs) + '&u=' + encodeURIComponent(u);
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
  background:#12141a; color:#e8e8ee; text-decoration:none; text-align:start; line-height:1.35; }
.kads-card b{ color:#ff9f1c; font-size:13px; }
.kads-card span{ font-size:11px; color:#b8b8c6; }
.kads-frame{ border:0; display:block; margin:0 auto; overflow:hidden; }
.kads-links{ margin:6px auto; max-width:520px; }
.kads-links a{ --kc:#ff9f1c; display:flex; align-items:center; gap:10px; padding:8px 10px; margin-top:5px;
  border:1px solid #262b36; border-inline-start:4px solid var(--kc); border-radius:10px;
  background:linear-gradient(90deg, color-mix(in srgb, var(--kc) 16%, #12141a), #12141a 70%);
  color:#e8e8ee; text-decoration:none; text-align:start; }
.kads-links .kads-ic{ flex:0 0 auto; width:34px; height:34px; border-radius:50%; display:flex; align-items:center; justify-content:center;
  font-size:18px; line-height:1; background:color-mix(in srgb, var(--kc) 24%, #0b0b0f); }
.kads-links .kads-tx{ display:flex; flex-direction:column; min-width:0; }
.kads-links .kads-tx b{ color:var(--kc); font-size:13px; font-weight:700; }
.kads-links .kads-tx span{ color:#b8b8c6; font-size:11px; }
.kads-links .kads-br{ font-style:normal; color:#e8e8ee; opacity:.75; white-space:nowrap; }
.kads-links .kads-br::before{ content:'· '; }`;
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
function nextIndex(key, n, step){
  let i = 0;
  try{ i = parseInt(localStorage.getItem(key) || '0', 10) || 0; }catch(e){}
  const now = i % n;
  try{ localStorage.setItem(key, String((now + (step || 1)) % n)); }catch(e){}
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
  a.dir = 'auto';   // アラビア語は右から
  a.href = hrefOf(ad, o); a.target = '_blank'; a.rel = 'sponsored noopener';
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

// 旅行のリンクの広告を1つ作る（key：場面。絵・色・2行目の文字を決める）
function linkCard(ad, key, o){
  const a = document.createElement('a');
  a.dir = 'auto';
  a.href = hrefOf(ad, o); a.target = '_blank'; a.rel = 'sponsored noopener';
  const look = LOOK[key] || LOOK.tour;
  a.style.setProperty('--kc', look.color);
  // v6：1行目＝場面のひと言（国の名前入り）、2行目＝その会社を選ぶ理由 ＋ 会社の名前
  const hook = ad.pitch ? hookOf(key, o) : '';
  let inner;
  if (hook){
    inner = '<b>' + esc(hook) + '</b><span>' + esc(pickText(ad.pitch, o.lang)) + ' <em class="kads-br">' + esc(ad.brand) + '</em></span>';
  } else {
    const ti = ad.brand || pickText(ad.title, o.lang);
    const tx = ad.text ? pickText(ad.text, o.lang) : pickText(TOPIC[key] || TOPIC.tour, o.lang);
    inner = '<b>' + esc(ti) + '</b>' + (tx ? '<span>' + esc(tx) + '</span>' : '');
  }
  a.innerHTML = '<span class="kads-ic" aria-hidden="true">' + look.icon + '</span><span class="kads-tx">' + inner + '</span>';
  a.addEventListener('click', ()=> bump(o.app, o.place, ad.id, 'click'));
  return a;
}
// 場面（topics）に合う旅行の広告を、種類ごとにまとめる → [ [種類, [広告…]], … ]
function groupsFor(topics, o){
  const map = new Map();
  (topics || []).forEach(t => {
    ADS.forEach(ad => {
      if (ad.kind !== 'link' || !ready(ad) || !(ad.topics || []).includes(t)) return;
      if ((ad.notApps || []).includes(o.app) || !okHere(ad)) return;
      if (ad.countries && o.country && !ad.countries.includes(o.country)) return;
      const key = ad.label || t;
      if (!map.has(key)) map.set(key, []);
      if (!map.get(key).includes(ad)) map.get(key).push(ad);
    });
  });
  return [...map.entries()];
}
// 種類の違う広告を max 個選ぶ（呼ぶたびに、種類も会社も順番に回す）
function pickMix(groups, o){
  const n = Math.min(o.max || 2, groups.length);
  const start = nextIndex('kads:' + o.app + ':' + o.place + ':mix', groups.length, n);   // 次は前と重ならない種類から
  const out = [];
  for (let k = 0; k < n; k++){
    const [key, list] = groups[(start + k) % groups.length];
    out.push([key, list[nextIndex('kads:' + o.app + ':' + o.place + ':' + key, list.length)]]);
  }
  return out;
}

// 開いてから最初の1回だけ、自分の広告（KILROY POV など）を出した場所（アプリ名:場所）
const firstShown = new Set();

// 枠に次の広告を入れる（切り替えのタイマーには触らない）
function render(el, o){
  // 一番最初の画面（開いてから最初の1回）は、旅行の広告があっても自分の広告を出す（キルロイの指示）。selfFirst:false で止められる
  const fk = o.app + ':' + o.place;
  const first = o.selfFirst !== false && !firstShown.has(fk);
  firstShown.add(fk);
  // v4：旅行の広告があれば、種類の違う物を max 個。「広告」の文字は一番上に1つ
  if (!first && o.topics && o.topics.length){
    const groups = groupsFor(o.topics, o);
    if (groups.length){
      forgetFrames(el);
      const wrap = document.createElement('div');
      wrap.className = 'kads kads-links';
      wrap.innerHTML = '<div class="kads-label">' + esc(linkLabelOf(o.lang)) + '</div>';
      const ids = [];
      pickMix(groups, o).forEach(([key, ad]) => {
        wrap.appendChild(linkCard(ad, key, o));
        bump(o.app, o.place, ad.id, 'show');
        ids.push(ad.id);
      });
      el.innerHTML = '';
      el.appendChild(wrap);
      return ids.join(',');
    }
  }
  // 旅行の広告が無い時：自分の広告など（card・tag）を1つ
  const list = ADS.filter(ad => ad.kind !== 'link' && ready(ad) && fitsPlace(ad, o.place) &&
    !(ad.notApps || []).includes(o.app) && okHere(ad) &&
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
  version: 6,

  // 広告の枠に、次の広告を出す。呼ぶたびに次の広告へ切り替わる
  // o = { app:'michishirube', place:'panel', lang:'ja', width:320（枠の幅。これより大きいタグの広告は出さない）, rotateSec:0 }
  // 戻り値：出した広告の id（出せる広告が無い時は null）
  show(el, o){
    if (!el) return null;
    o = Object.assign({ app:'web', place:'panel', lang:'auto', width:0, rotateSec:0, topics:null, country:'', max:2 }, o || {});
    o.lang = resolveLang(o.lang);
    o.country = String(o.country || '').toUpperCase();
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
    o = Object.assign({ app:'web', place:'links', lang:'auto', country:'', max:2 }, o || {});
    o.lang = resolveLang(o.lang);
    addCss();
    o.country = String(o.country || '').toUpperCase();
    const list = ADS.filter(ad => ad.kind === 'link' && ready(ad) && (ad.topics || []).includes(topic) &&
      !(ad.notApps || []).includes(o.app) && okHere(ad) &&
      (!ad.countries || !o.country || ad.countries.includes(o.country)));
    if (!list.length) return null;
    // 何度も出る時は順番を回す
    const start = nextIndex('kads:' + o.app + ':' + o.place + ':' + topic, list.length);
    const pick = [];
    for (let k = 0; k < Math.min(o.max, list.length); k++) pick.push(list[(start + k) % list.length]);
    const box = document.createElement('div');
    box.className = 'kads kads-links';
    box.innerHTML = '<div class="kads-label">' + esc(linkLabelOf(o.lang)) + '</div>';
    pick.forEach(ad=>{
      box.appendChild(linkCard(ad, ad.label || topic, o));
      bump(o.app, o.place, ad.id, 'show');
    });
    return box;
  },

  // アプリの中で動いているかを教える（Android アプリは起動の時に KilroyAds.setNative(true)）
  setNative(on){ CONFIG.native = (on === null || on === undefined) ? null : !!on; },
  // 数えるのを止める・始める（試しのページ用）
  setCount(on){ CONFIG.count = !!on; },
  // たまった数を今すぐ送る
  flush,
  // frame.html が使う：id から広告を探す
  _find(id){ return ADS.find(ad => ad.id === id && ad.kind === 'tag') || null; },
  // 一覧を見る（試しのページ用）
  _list(){ return ADS.map(ad => ({ id:ad.id, kind:ad.kind, on:!!ad.on, ready:ready(ad), app:!ad.noApp })); },
  // 試しのページ用：リンクの行き先を見る
  _href(id, o){ const ad = ADS.find(x => x.id === id); return ad ? hrefOf(ad, Object.assign({ app:'test', place:'test' }, o || {})) : ''; },
};

window.KilroyAds = KilroyAds;
})();
