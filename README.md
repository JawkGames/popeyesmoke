# POPEYE SMOKE — Korsan Kıyısı (Corsair Coast) v1.1.0

**Popeye.Smoke**, klasik arcade oyunu *Gun.Smoke*'un telifsiz üç yönlü nişan alma ve ilerleme mekaniklerini **Temel Reis (Popeye)** evreniyle birleştiren, tamamen denizli ve kumlu korsan kıyılarında geçen tamamlanmış bir HTML5 dikey arcade nişancı oyunudur.

![Single-Page Multi-Sprite Sheet](assets/spritesheet.png)

## Özellikler / Highlights

- **Tek Sayfa Çoklu Sprite Karakter Atlası (`assets/spritesheet.png`)**: 150 karelik piksel sanat sprite sayfası — Popeye, Süper Ispanaklı Popeye, Safinaz, Kabak (Wimpy), Bücür, S.S. Ispanak Şalupası, 8 korsan/kıyı düşmanı, 6 bölüm patronu, fıçılar, silah ikonları ve kıyı karoları tek bir şeffaf PNG sayfasında. Oyun içindeki **Karakter Atlası** menüsünden canlı animasyonları ve ızgara koordinatlarını inceleyebilirsiniz.
- **Klasik 3 Yönlü Ateş + Çifte Açı Kombosu**: `J/Z` (Sol Çapraz `-32°`), `K/X` (Düz Yukarı `0°`), `L/C` (Sağ Çapraz `+32°`) — iki tuşa birden basarak iki şeridi aynı anda tarayın! Kalkanlı korsanları yan açılardan avlayın.
- **İlk sefer: %100 Denizli & Kumlu 6 Bölüm** (ardından sınırsız yeni kupalar):
  1. *Altın Kum Koyu* → **Tek Göz Barnacle Bill**
  2. *Çürük İskele Limanı* → **Barutçu Pete**
  3. *Batık Gemi Kumsalı* → **Zıpkıncı İkizler**
  4. *Mercan Feneri Kayalıkları* → **Kaptan Kara Mürekkep**
  5. *Şafak Kızılı Korsan Köyü* → **Çelik Kol Vance**
  6. *Kuru Kafa Kalesi & Amiral Kalyonu* → **Amiral Brutus (2 Aşamalı Final)**
- **5 Silah & İlerledikçe Açılan Yetenekler**:
  - Silahlar (`1–5` / `Q-E`): Çifte Tabanca, Gülle Pompalısı, Fırıldak Zıpkın, Çapa Magnum (kalkan deler), Fırtına Pusulası (hedef takip).
  - Binek: **S.S. Ispanak Şalupası** (3 zırh darbesi + baş zıpkını).
  - Yetenekler: **Ispanak Öfkesi** (`Space`), **Çapa Atışı** (`Shift` - Bölüm 1), **Pipo Dumanı** (`F` - Bölüm 2), **Pirinç Sekme** (Pasif - Bölüm 3), **Donanma Topu** (`G` - Bölüm 4), **Süper Ispanak** (Pasif - Bölüm 5).
- **Kabak'ın İskele Dükkanı & Dil seçimi (`TR` / `EN`) & Web Audio Chiptune Müzik**

## Kontroller / Controls

| Eylem / Action | Tuşlar / Keys |
| :--- | :--- |
| Hareket / Move | `W A S D` veya `Yön Tuşları` |
| 3 Yönlü Atış / 3-Lane Fire | `J / Z` (↖), `K / X` (↑), `L / C` (↗) |
| Fare / Mouse | Sol Tık (Ateş), Sağ Tık (Çapa Atışı) |
| Ispanak Öfkesi / Spinach Fury | `Space` |
| Açılan Aktif Yetenekler | `Shift` (Dash), `F` (Pipo Dumanı), `G` (Donanma Topu) |
| Silah Seçimi / Weapons | `1–5` veya `Q / E` |
| Duraklat / Ses | `P / Esc`, `M` |

## Çalıştırma / Running Locally

```bash
npm run dev
# veya / or: python3 -m http.server 4173
```

Ardından tarayıcıda `http://localhost:4173` adresini açın.

Doğrulama testlerini çalıştırmak için:

```bash
npm test
```


## v1.1.0 — Jawk mobil / sınırsız kıyılar
- İlk altı sahnenin özgün yerleşimleri, altı patronu, üç yönlü atış, silahlar, NPC, hikâye, atlas ve beş açılan yetenek korunur. Altıncı patron zaferi bir *kupa dönüm noktasıdır*; kutlamadan dükkâna ve 7. bölüme geçersiniz. Sonraki kıyılar tohumlu engeller/düşman dizilimi, farklı deniz paletleri ve kademeli, sınırlı hız/hasar artışı ile sonsuz devam eder. Yapay zorluk hiçbir zaman sınırsız üstel artmaz; düşman dalga sayısı 8 ile sınırlandırılmıştır.
- Kaydetme: her bölüm başı, yetenek açılışı, dükkân ve kupa kutlamasında güvenli kontrol noktası. Ana menüden devam edilebilir. Eski yüksek skor ve NG+ kaydı korunur. Kalıcı hazine altını ve sefer içi dublon ayrı tutulur; ilkine bölüm bitirince ulaşılır.
- Altı seçilebilir kıyafet, oyun içinde orijinal piksel animasyonlarının kumaş renklerine bağlanır; yeni saydam görsel aile menü/gardıropta gerçek portreleri, sandık, ıspanak ve kurtarma simgelerini sağlar. Hız, ekstra can ve mıknatıs kalıcı becerileri hem normal hazine altınıyla hem kazanılan reklam izleme hakkıyla alınabilir. Bir günlük serbest sandık + en çok 3 isteğe bağlı ödüllü sandık.
- İsteğe bağlı ödüller: bölüm sonu hazine altınını ikiye katlama, dükkânda +180 dublon (en çok iki), her mevcut sefer becerisi için 3 tamamlanmış reklam alternatifi, duraklatmada +50 ıspanak (bölümde bir), oyun bittiğinde aynı noktadan bir kez kurtarılma. Üçüncü bölümden sonra en az 95 saniye aralıklı ve ödül sonrasında 60 saniye beklemeli normal geçiş yalnız bölüm arasıdır. Oynarken/reklamda uygulama arka plana giderse oyun duraklar ve ses kesilir. Ses düğmesi müzik+efekt → efekt → sessiz → ilk durum.
- Dikey sabit oranlı mobil tuval, kompakt HUD, dokunmatik kontrol her platformda görünür. Büyük tuşlar pointer capture ile bağımsız basılı tutma/çapraz atış kombinasyonunu destekler. Sağ üst tarayıcı tam ekranı / O klavyesi; dil listesi iki gerçek mevcut dili (TR/EN) seçer. Tam ekran uygulamada tarayıcı tuşu gizlenir.
- **AAB öncesi kural:** 16 dil (en-US,tr-TR,es-ES,fr-FR,de-DE,pt-BR,ru-RU,id,vi,ja-JP,zh-CN,ko-KR,hi-IN,ar,bn-BD,ur) bütün oyun ve mağaza metinleriyle tamamlanıp denetlenmeli. Bu değişiklikte gerçek TR/EN dışında diğer 14 çeviri yapılmadı; gösteriliyormuş gibi davranılmaz.

### AdMob / Android
Kullanıcının mevcut doğrulanmış **Android Popeye Smoke** uygulaması:
- Uygulama `ca-app-pub-7983529419004158~6235646250`
- Geçiş `/3090287367`
- Ödüllü `/2296401242`
- Ödüllü geçiş `/8693967830`

SDK rızası olmadan reklam istenmez. Ödül yalnız SDK ödül olayından veya gerçek pozitif SDK ödül sonucundan sonra yazılır; erken kapatma/başarısız gösterim hiçbir hak vermez. Normal webde reklam yoktur ve reklam ödülü verilmez. **Yalnız test için** URL sonuna `?testads=1` eklenebilir; açıkça işaretli ve iptal edilebilir yerel test simülasyonudur, gerçek reklam değildir. iOS için doğrulanmış birimler yoktur; iOS reklamları devre dışıdır.

```bash
npm ci
npm run prepare:www
npx cap add android              # Android klasörü mevcut değilse bir kez
npm run prepare:android         # çevrimdışı web dosyalarını eşler, native manifest/sürüm/immersion ayarlar
```
Kaynak hazırlığı APK/AAB **üretmez**. Bu güncellemede APK/AAB veya mağaza işlemi yapılmadı; gerçek fiziksel cihaz ve reklam gösterimi denenmedi. Yerel web/uygulama testini kullanıcı yapar.

### Görsel kaynak ve doğrulama
`assets/spritesheet.png` özgün 150 karelik piksel animasyon atlası değiştirilmedi. OpenAI ImageGen ile hazırlanan yeni 3×3 gerçek alfa kaynak sayfası `assets/src/wardrobe-sheet.png`; `tools/ui_art.py` altı kostüm portresini ve üç ödül ikonunu ayrı alfa WebP'lere keser. Yeni UI'da yerel Lilita One kullanılır (SIL OFL, `assets/Lilita-OFL.txt`). Başka bir oyundan özel reklam kimliği veya lisanslı kayıt kullanılmadı; özgün mevcut sesler korunur.

`npm test`: mevcut atlas/oynanış/fizik regresyonları, 1.200 üretilmiş sefer deterministikliği, geçilebilir kıyılar, kazanma dönüm noktası sonrası ilerleme, kaydetme, gardırop/beceri/ödül hakları, SDK taklit rıza/ödül-denetimleri.
