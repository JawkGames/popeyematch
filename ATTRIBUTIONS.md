# Popeye Match

## Görsel ve kod

- v0.02: Popeye'nin 1929 tarihli ilk çizgi roman tasarımından esinlenen 6 yeni karakter pozu ve 16 özgün deniz temalı nesne/efekt, OpenAI ImageGen ile saydam PNG olarak üretildi. Kaynaklar: `assets/src/generated-characters.png`, `assets/src/generated-objects.png`. Oyun atlası bu sayfalardan oluşturulur. Kıyı kasabası (coast.png) ve eski kaynak arşivi JawkGames oyunlarından; tahta, harita ve bölge arka planları kodla çizilir.
- Reklam, platform, dil listesi ve Android hazırlık araçları JawkGames/popeyevolley'den uyarlandı.
- Phaser 4, Phaser Studio, MIT. Bkz. lib/LICENSE.md.
- Lilita One, Juan Montoreano, SIL Open Font License 1.1. Bkz. lib/Lilita-OFL.txt.

## Sesler

Hepsi Ogg Vorbis (mono). Kaynak: [Wyzowl SFX Kit](https://github.com/wyzowl/sfx-kit), CC0 1.0 (ticari kullanım serbest). Müzik: JawkGames'in mevcut döngüsü (`tide.ogg`).

| Dosya | Olay | Kaynak |
| --- | --- | --- |
| pop.ogg | Eşleşme (zincirde perde yükselir) | pops/pop-medium-bubble |
| leaf.ogg | Yosun temizlendi | pops/pop-small-out |
| swap.ogg | Takas | swipes/swipe-fast-soft |
| nope.ogg | Geçersiz takas | shape-changes/transform-shrink |
| wave.ogg | Dalga taşı | whooshes/whoosh-fast-hard |
| boom.ogg | Fıçı, Yumruk | booms-and-bass/boom-hit-medium |
| shimmer.ogg | Ispanak, karıştırma | shimmers/shimmer-medium-sparkle |
| make.ogg | Özel taş oluştu | appear-and-vanish/appear-burst |
| crack.ogg | Sandık | foley/foley-wood-touch |
| chain.ogg | Zincir kırıldı | mechanical/mechanical-latch-light |
| click.ogg | Düğme | interface/click-button-medium |
| star.ogg | Yıldız | notifications/notification-success-sparkle |
| win.ogg | Bölüm tamam | notifications/notification-success-fanfare |
| lose.ogg | Hamle bitti | notifications/notification-failure-thud |
| popper.ogg | Kutlama | celebration/celebration-popper |
| applause.ogg | Kutlama | celebration/celebration-applause-small |
| riser.ogg | Ispanak Finali | risers-and-fallers/riser-1s-soft |
| warn.ogg | Yedek | notifications/notification-attention-soft |
| tide.ogg | Müzik | JawkGames döngüsü |
