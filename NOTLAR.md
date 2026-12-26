# Popeye Match — notlar (v0.06)

## v0.03 görseller
- 16 saydam nesne/efekt ve 6 tutarlı Popeye pozu; tüm taşlar, engeller, özel taşlar, hedef simgeleri, eşleşme parlaması, kapak ve ikon güncellendi.
- PNG kaynakları `assets/src/generated-*.png`, çevrimdışı atlası `npm run assets` (Python/Pillow) üretir. Oyun mekaniği, bölüm verisi ve reklamlar değişmedi.

## Oynanış
- 9x9'a kadar şekilli tahta. Taş kaydır (ya da dokun + yanındakine dokun), 3 eş yap. Hamle sınırlı, bölüm hedefleri bitince kalan her hamle dalga taşına dönüp patlar (Ispanak Finali, hamle başı +300).
- Taşlar (6 renk, üretilmiş saydam 3D görseller): çapa, dümen, deniz kabuğu, can simidi, deniz yıldızı, balık. 1-22. bölüm 5 renk, sonra çoğunlukla 6.
- Özel taşlar: 4'lü = Dalga (yatay 4 → satır, dikey 4 → sütun temizler), L / T = Fıçı (2 adım elmas patlama), 5'li = Süper Ispanak (takas edildiği renkteki tüm taşlar).
- Birleşimler: dalga+dalga satır+sütun, dalga+fıçı 3 satır+3 sütun, fıçı+fıçı 4 adım elmas, ıspanak+dalga/fıçı o renkteki taşlar o özele dönüp patlar, ıspanak+ıspanak bütün tahta.
- Engeller: yosun (1-2 kat, üstündeki taş temizlenince), sandık (1-2 can, yanında eşleşme ya da patlama), zincir (taş kayamaz, eşleşme/patlama zinciri kırar). Taşlar boşlukların, sandıkların ve zincirli taşların içinden geçerek düşer.
- Puan: taş 60, sandık / yosun 100, zincir 80, özel taş yapımı 120; zincirleme katsayısı (1 + zincir sırası).
- Yıldız: kazanınca 1, `stars[0]` puanında 2, `stars[1]` puanında 3 (botla ayarlı).
- Hamle kalmayınca otomatik karıştırma. 5 sn boşta kalınca ipucu (iki taş sallanır). 1. bölümde kaydırma eli.

## Bölümler (js/levels.js + tools/calibrate.mjs)
- Sonsuz (v0.06): 1-240 botla ayarlı (`POOL`), 241+ son 120 bölümün düzeniyle döner; her turda hamle ve yıldız puanı %5 azalır (en az %82). 60'tan sonra özellik olasılığı (+%0,15 / bölüm, en çok +25), zincir sayısı ve toplama hedefi yavaşça artar, hamle katsayısı 1,2'den 1,08'e iner; ilk 60 bölüm aynı.
- Bölgeler 10'ar bölümde sırayla döner (`areaOf`); 2. turdan sonra harita şeridinde ad + tur numarası. Harita açık bölümün 15 ilerisine kadar uzar (`mapSize`).
- 6 bölge (sırayla döner): Güneşli Liman, Mercan Resifi, Gün Batımı Koyu, Fırtınalı Deniz, Buzlu Koy, Hazine Adası (her bölgenin arka planı kodla).
- Özellik açılışı: yosun 6+, sandık 11+, zincir 18+, çift kat yosun 26+, çift sandık 30+.
- Ayar: açgözlü bot her bölümü 16 kez oynar; botun 3/4 oyunu bitirdiği hamle × 1,6 (ilk 5) … 1,2 (31+) + 2 = bölüm hamlesi (12-45). Bot hedefi aşırı zorlanırsa kolaylık 1-3 (6 → 5 renk, çift katlar kalkar, toplama ×0,75, yosun deseni sadeleşir).

## Kontroller
- Dokunmatik: kaydır ya da dokun-dokun. Tarayıcı: P duraklat, O tam ekran, Esc geri. Android geri tuşu: pencere kapat / duraklat / haritaya / menüye; menüde 2 basış çıkış.

## Reklam (AdMob, js/config.js AD_CONFIG)
| Tür | Kimlik | Kullanım |
| --- | --- | --- |
| Uygulama | ca-app-pub-7983529419004158~3554990094 | Android manifest (scripts/hazirla.js) |
| Geçiş (matchgecis) | ca-app-pub-7983529419004158/9816311960 | Kazan / kaybet penceresinden çıkarken (Sonraki, Tekrar, Harita), 4. bölümden itibaren, en az 90 sn arayla, ödülden sonra 45 sn yok. Oyun ortasında asla. |
| Ödüllü (matchodullu) | ca-app-pub-7983529419004158/9633634089 | Güç paneli güçleri (envanter boşsa), kazanınca "Bonus güç", günlük hediyede ×2. |
| Ödüllü geçiş (matchodullugecis) | ca-app-pub-7983529419004158/3363418400 | Hamle bitince "+5 hamle" (deneme başına `C.extraMax` = 2), güç panelindeki "+3 hamle". |
| Banner (matchbanner) | ca-app-pub-7983529419004158/7696193895 | Alt, uyarlamalı (ADAPTIVE_BANNER, BOTTOM_CENTER). 3. bölüm bitince (`C.bannerAfter`, `unlocked > 3`) açılır, kayıt `banner`=1, sonra her ekranda hep açık kalır. Yüksekliği (`ads.banner.dp`) `main.js` `BAN` ile ayrılır: oyun alanı, alt düğmeler, harita ve menü yazısı banner'ın üstünde kalır. Tarayıcıda yalnız "AdMob banner" yer tutucu şerit. |
- AdMob ana yayıncı hesabı (pub-7983529419004158), Android uygulaması "Popeye Match", mağazaya bağlı değil (Play kaydından sonra bağlanacak).
- maxAdContentRating Teen (13+), isTestMode false. Tarayıcıda reklam yok, ödül hemen verilir.

## Güçler (v0.04, main.js `BOOST` tablosu, board.js `power()`)
- Oyunda sağ alttaki "Güçler" düğmesi sağdan kayan paneli açar. Her güç: envanterde varsa bedava (×N), yoksa kırmızı "▶ Reklam" işaretli, ödüllü reklamla. Hamle harcamaz.
| Güç | Sınır / deneme | Etki |
| --- | --- | --- |
| Popeye Yumruğu (punch) | 2 | dokunulan taş / sandık / zincir |
| Satır Patlat (row) | 2 | dokunulan satır |
| Sütun Patlat (col) | 2 | dokunulan sütun |
| Fıçı Bombası (bomb) | 2 | 2 adım elmas patlama |
| Ispanak Rengi (color) | 1 | dokunulan taşın rengindeki tüm taşlar |
| Karıştır (shuffle) | 2 | normal taşları karıştırır (dokunmadan) |
| +3 Hamle (moves) | 1 | ödüllü geçiş reklamı |
- Taş seçmeli güçte alt çubukta "Bir taşa dokun!" + ×: vazgeçince güç envantere döner. Android geri tuşu önce paneli kapatır / seçimi bırakır.
- Kazanınca "🎁 Bonus güç ▶": reklamla rastgele 1 güç envantere. Haritada günde bir "Günlük Hediye": rastgele 1 güç, reklamla ×2 (+3 hamle hediye edilmez).
- Reklam isteyen her düğmede tarayıcıda da kırmızı "▶ Reklam" işareti (`adBadge`) var; tarayıcıda reklam yok, ödül hemen verilir.

## Kayıt (localStorage `match.*`)
- stars (bölüm başına yıldız dizisi), unlocked (açık en yüksek bölüm), tips (görülen ipuçları), inv (güç envanteri), gift (son hediye günü), banner (1 = açık), language, sound.

### v0.05 görsel paketi
- 5 yeni 3×3 saydam sprite sayfası, dört ayrı düğme derisi ve toplam 71 atlas karesi; 6 ayrı 1440×2560 bölge fonu. Güçler, ödüllü reklam işaretleri, panel, harita düğümleri, yıldızlar, kilitler ve animasyonlar yeni görselleri kullanır.
- v0.04 güç paneli, bonus, günlük hediye, reklam kimlikleri, 60 bölüm, kayıtlar ve mevcut eşleşme taşları/karakterler korunur. APK/AAB derlenmedi.

## v0.07 — sonsuz liman, gardırop ve ödül ekonomisi
- v0.06 ilk 240 ayarlı bölümün tasarım/hamle/yıldız verisi aynen korunur. 241 ve sonrası her bölüm numarasından taze tohumlu düzen üretilir; gerçek Board kurallarıyla normal takas çözümü bulunup aynı tohumla başlatılır, başarısız adaylar kolaylaştırılır. En az bir reklamsız çözüm doğrulanır (oyuncu yanlış hamle yapabilir); zorluk yumuşakça artar, sınırsız harita yalnız görünür düğümleri işler.
- 4 kıyafet, 3 yeni gerçek alfa kaptan/balıkçı/ıspanak denizcisi görünümü (her biri 3 duygu pozu), altın veya açıkça belirtilmiş 2–5 ödüllü reklam ilerlemesiyle açılır. Altın normal bölüm kazanımıyla da gelir, reklam şart değildir. 4 beceri: ek hamle, hızlı ipucu, başlangıç gücü, altın bonusu; altınla veya 3 ödüllü reklamla bir kademe. Eski kayıt ve yıldızlar korunur; bir kerelik eski ilerleme altın karşılığı.
- Günde bir ücretsiz güç+altın hediyesi (isteğe bağlı ikiye katlama), günlük en çok 4 açık ödüllü ek sandık, kazanılan altını isteğe bağlı ×2, mevcut güç/bonus/ek hamle reklamları korunur. Reklam ödülü SDK Reward olayı + kapanıştan sonra verilir; ayrılma ve gösterim hatası ödülsüz, consent ve frekans kuralları korunur. Tarayıcı yalnız test simülasyonu.
- Mevcut 6 bölge fonu ve saydam taş/efektler korunur. Canlı kostümlü ana ekran, dil/ses/tam ekran düğmeleri, net gardırop/beceri/sandık/sonuç panelleri. Arka plan ve reklamda ses tamamen kesilir. APK/AAB veya mağaza işlemi yapılmadı.
- AAB öncesi Jawk'ın belirlediği 16 dil listesi (en-US, tr-TR, es-ES, fr-FR, de-DE, pt-BR, ru-RU, id, vi, ja-JP, zh-CN, ko-KR, hi-IN, ar, bn-BD, ur) tam kontrol edilecek; mevcut dil seçenekleri korunmuştur.
