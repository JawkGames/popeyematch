# Popeye Match — notlar (v0.03)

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
- 60 bölüm, 6 bölge: Güneşli Liman, Mercan Resifi, Gün Batımı Koyu, Fırtınalı Deniz, Buzlu Koy, Hazine Adası (her bölgenin arka planı kodla).
- Özellik açılışı: yosun 6+, sandık 11+, zincir 18+, çift kat yosun 26+, çift sandık 30+.
- Ayar: açgözlü bot her bölümü 16 kez oynar; botun 3/4 oyunu bitirdiği hamle × 1,6 (ilk 5) … 1,2 (31+) + 2 = bölüm hamlesi (12-45). Bot hedefi aşırı zorlanırsa kolaylık 1-3 (6 → 5 renk, çift katlar kalkar, toplama ×0,75, yosun deseni sadeleşir).

## Kontroller
- Dokunmatik: kaydır ya da dokun-dokun. Tarayıcı: P duraklat, O tam ekran, Esc geri. Android geri tuşu: pencere kapat / duraklat / haritaya / menüye; menüde 2 basış çıkış.

## Reklam (AdMob, js/config.js AD_CONFIG)
| Tür | Kimlik | Kullanım |
| --- | --- | --- |
| Uygulama | ca-app-pub-7983529419004158~3554990094 | Android manifest (scripts/hazirla.js) |
| Geçiş (matchgecis) | ca-app-pub-7983529419004158/9816311960 | Kazan / kaybet penceresinden çıkarken (Sonraki, Tekrar, Harita), 4. bölümden itibaren, en az 90 sn arayla, ödülden sonra 45 sn yok. Oyun ortasında asla. |
| Ödüllü (matchodullu, 1 Punch) | ca-app-pub-7983529419004158/9633634089 | "Popeye Yumruğu": bölüm başına 1, dokunulan taşı / sandığı kırar, hamle harcamaz. |
| Ödüllü geçiş (matchodullugecis, 5 Moves) | ca-app-pub-7983529419004158/3363418400 | Hamle bitince "+5 hamle", bölüm denemesi başına 1. |
| Banner (matchbanner) | ca-app-pub-7983529419004158/7696193895 | Alt, uyarlamalı (ADAPTIVE_BANNER, BOTTOM_CENTER). 5. bölüm (`C.bannerLevel`) ilk açılınca açılır, kayıt `banner`=1, sonra her ekranda hep açık kalır. Yüksekliği (`ads.banner.dp`) `main.js` `BAN` ile ayrılır: oyun alanı, alt düğmeler, harita ve menü yazısı banner'ın üstünde kalır. Tarayıcıda yalnız "AdMob banner" yer tutucu şerit. |
- AdMob ana yayıncı hesabı (pub-7983529419004158), Android uygulaması "Popeye Match", mağazaya bağlı değil (Play kaydından sonra bağlanacak).
- maxAdContentRating Teen (13+), isTestMode false. Tarayıcıda reklam yok, ödül hemen verilir.

## Kayıt (localStorage `match.*`)
- stars (bölüm başına yıldız dizisi), unlocked (açık en yüksek bölüm), tips (görülen ipuçları), language, sound.
