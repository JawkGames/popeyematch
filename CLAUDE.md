# Popeye Match

- Dikey (portrait) üçlü eşleştirme mobil oyunu, Phaser 4 (yalnız döngü + yükleyici) üstünde canvas 2D. Mantıksal ekran 720 genişlik, yükseklik cihaz oranına göre 1280-1600 (`main.js` H); tuval cihaz pikseline yakın çözünürlükte (`RS`).
- Oyun mantığı `js/board.js` (saf modül, node'da da çalışır): eşleşme, özel taşlar (dalga WH/WV, fıçı KEG, ıspanak SPIN), birleşimler, yosun / sandık / zincir, yerçekimi, karıştırma, Yumruk, Ispanak Finali. Her hamle evre listesi döndürür (clear / convert / fall / shuffle); `main.js` bunları sırayla canlandırır.
- Bölümler `js/levels.js` (veri tabanlı üretici, sonsuz: 1-240 ayarlı `POOL`, 241+ taze deterministik düzenler `endless.js` normal-takas çözümü ile doğrulanır; 6 bölge x 10 sırayla). Hamle / yıldız / kolaylık `js/levelcal.js` (araç üretir). Bölüm üreticisi değişince `node tools/calibrate.mjs` çalıştır (~15 dk, 240 bölüm).
- Çizim: taşlar, engeller ve özel taşlar saydam atlas sprite’larıyla `js/tiles.js`; bölge arka planları, efektler `js/view.js`; ekranlar ve akış `js/main.js`; diller `js/i18n.js` (16 dil, yeni yazı = anahtar + tüm dillere çeviri).
- Her değişiklikte `js/config.js` `C.surum` artır. Reklam kimlikleri yalnız `AD_CONFIG`'de (gerçek, test kimliği yok). Alt banner 3. bölüm bitince açılır, hep açık kalır (`C.bannerAfter`); altta yer gereken yeni çizimde `H - ... - BAN` kullan.
- Güçler (v0.04): tek tablo `main.js` `BOOST` (id = `board.power()` türü, ikon, sınır); yeni güç = tabloya satır + gerekiyorsa `power()` içinde tür. Ödüllü reklam düğmelerinde `adBadge`.
- Görseller: `npm run assets` (`tools/assets.py`: `assets/src/generated-objects.png` ve `generated-characters.png` kaynaklarından atlas, kapak ve simge; Python/Pillow). Logo yazısı yalnız Lilita One fontuyla dizilir.
- Android hazırlığı `scripts/hazirla.js` (paket com.jawk.popeyematch, dikey portrait, uses-feature hep required=false, R8, geri tuşu `window.matchBack`). `android.yml` yalnız elle çalışır.
- Test: `npm test` = `tools/smoke.mjs` (tarayıcısız taklitle menü, harita ve botla bölümler; `tools` klasöründe `npm i --no-save @napi-rs/canvas` kuruluysa /tmp/match-*.png kareleri yazar; `window.__match` test kancası yalnız tarayıcıda).

- Ekonomi: `js/economy.js` altın, kostüm, beceri, günlük reklamlı sandık ve kalıcı ilerleme; `economy-i18n.js` mevcut dil seçeneklerine yeni panel metinleri. Ödül yalnız hak edilmiş SDK Reward ve kapanıştan sonra verilir; web simülasyonu mağaza yayını değildir. Reklam izlemek bölüm geçmek için zorunlu değil.
