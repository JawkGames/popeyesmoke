# POPEYE.SMOKE — Korsan Kıyısı (Corsair Coast)

**Popeye.Smoke**, klasik arcade oyunu *Gun.Smoke*'un telifsiz üç yönlü nişan alma ve ilerleme mekaniklerini **Temel Reis (Popeye)** evreniyle birleştiren, tamamen denizli ve kumlu korsan kıyılarında geçen tamamlanmış bir HTML5 dikey arcade nişancı oyunudur.

![Single-Page Multi-Sprite Sheet](assets/spritesheet.png)

## Özellikler / Highlights

- **Tek Sayfa Çoklu Sprite Karakter Atlası (`assets/spritesheet.png`)**: 150 karelik piksel sanat sprite sayfası — Popeye, Süper Ispanaklı Popeye, Safinaz, Kabak (Wimpy), Bücür, S.S. Ispanak Şalupası, 8 korsan/kıyı düşmanı, 6 bölüm patronu, fıçılar, silah ikonları ve kıyı karoları tek bir şeffaf PNG sayfasında. Oyun içindeki **Karakter Atlası** menüsünden canlı animasyonları ve ızgara koordinatlarını inceleyebilirsiniz.
- **Klasik 3 Yönlü Ateş + Çifte Açı Kombosu**: `J/Z` (Sol Çapraz `-32°`), `K/X` (Düz Yukarı `0°`), `L/C` (Sağ Çapraz `+32°`) — iki tuşa birden basarak iki şeridi aynı anda tarayın! Kalkanlı korsanları yan açılardan avlayın.
- **%100 Denizli & Kumlu 6 Bölüm**:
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
- **Kabak'ın İskele Dükkanı & Çift Dil (`TR` / `EN`) & Web Audio Chiptune Müzik**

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
