# Popeye Smoke

JawkGames/popeyesmoke içinde çalışma dalı `yeniden`. Eski sürüm `main` dalında kalır. Bu dalın ilk sürümü v0.01. Sonraki güncellemelerde js/config.js içindeki C.surum değerini artır, NOTLAR.md geçmişine yaz. Android versionName ve ekrandaki sürüm buradan okunur.

## Yapı

- index.html ve css/game.css dikey 540 × 960 arayüzü taşır. lib/phaser.min.js yerel Phaser 4.2.1 paketidir. js/main.js sahneyi, renklenen kapağı, menüleri, dükkânı ve arka plana geçişi yönetir.
- js/config.js bölüm dalgalarını, silahları, düşmanları, güçleri ve dükkân fiyatlarını tanımlar. Dalga dizelerinde soldan sağa beş konum vardır. Nokta boşluk, 0–7 düşman tablosu indeksidir.
- js/game.js sabit adımlı savaş mantığını, çarpışmaları, nesne havuzlarını ve bölüm geçişlerini yönetir. js/render.js araziyi ve isabet görsellerini önceden hazırlar. js/input.js her parmağa ayrı kimlik verir. Üç atış yönü aynı anda izlenebilir.
- js/lang/index.js 16 dili listeler. js/i18n.js eksik metinde İngilizceye döner. js/save.js bölüm başını, yükseltmeleri, rekoru ve tercihleri popeyesmoke.v1 anahtarında tutar.
- js/audio.js yerel OGG veya MP3 dosyalarını kullanır. Hoparlör sırasıyla müziği kapatır, tüm sesi kapatır, tüm sesi açar.
- js/platform.js uygulamayı tanır. js/ads.js AdMob bağlantısını yönetir. Üretim kimlikleri js/config.js içindeki AD_CONFIG alanındadır. Tarayıcıda gerçek reklam gösterilmez.
- scripts/hazirla.js, com.jawk.popeyesmoke paketli Capacitor projesini oluşturur. Dikey tam ekran, ekranı açık tutma, geri tuşu ve R8 kuralları burada ayarlanır. .github/workflows/derle.yml elle, mobil dalıyla veya mobil-* etiketiyle çalışır. yeniden dalına gönderim Android derlemesi başlatmaz.

## Görsel kaynakları

Ham şeffaf PNG dosyaları assets/src/ altında tutulur. `npm ci` ve `npm run sprites` ile tools/sprites.mjs, alfa yoğunluğu düşük boşlukları tarar, kareleri kırpar ve assets/sprites/ altına paketler. Android paketine ham kaynaklar girmez.

| Kaynak | Düzen | İçerik |
|---|---|---|
| sailor | 4 × 4 | Yürüme, koşma, ateş, hasar, içme, kas ve zafer |
| raiders | 4 × 4 | Sekiz düşman, ikişer poz |
| chiefs | 3 × 3 | Altı bölüm patronu, dükkân sahibi, martı, papağan |
| coast | 4 × 4 | Dört zemin, dekorlar, kırılabilir nesneler, tekne |
| loot | 4 × 4 | Toplanabilir öğeler, silahlar, dükkân simgeleri ve patlama |
| poster | Tek çizim | Yükleme ve ana menü |

Sözdizimi kontrolü için `find js scripts tools lib -type f \\( -name '*.js' -o -name '*.mjs' \\) -print0 | xargs -0 -n1 node --check` kullanılır.
