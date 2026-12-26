# Kıl Payı — Usta Paketleme Atölyesi

> **Yatay 2D Mobil Paketleme Oyunu** • *Phaser 3 + TypeScript + React + Capacitor 7 (Android)*

El boyaması sıcak atölye estetiğinde, ürünün yanındaki hediye kutusunun çevresini gözünle kestir, ip butonuna basılı tutarak ipi uzat, tam zamanında bırakıp makasla kes ve kutuyu paketle!

## Öne Çıkan Özellikler

- **Hassas İp Kesme & Paketleme Döngüsü:** `İP ÇEK` butonuna basılı tuttuğunda ip ivmelenerek uzar; bıraktığında makas otomatik keser, `KUTULA!` ile ürün kutuya girer ve kesilen ip kutuyu sarar.
- **Kademeli Tebeşir İzi Ustalık Sistemi:**
  - *İlk 3 Sipariş (Çıraklık):* Net tebeşir çizgisi ve `±%3.5` yeşil tolerans aralığı (`İP ÇEK`e basınca silinir).
  - *Sv.1 (Bulanık Bölge):* `0.9 sn` görünüp silinen geniş ve bulanık tebeşir bölgesi.
  - *Sv.2 (Yarım İz ×2):* Gereken ipin tam yarısı `0.85 sn` boyunca gösterilir; oyuncu gözüyle iki katını hesaplar.
  - *Sv.3 (Hızlı ×2):* `0.45 sn` parlayıp silinen yarım çevre izi + hızlanan makara.
  - *Sv.4 (Usta Modu):* Tebeşir izi tamamen kalkar — saf göz kararı!
  - Her aşama geçişinde **`Atölye Duyurusu`** penceresi oyuncuyu bilgilendirir.
- **Hile Koruması & Ödül Sistemi:**
  - Fazla ip kesmek **Fazla İp Kesintisi** cezası doğurur ve kutudan fazla ip sarkar.
  - **`%95.0 – %99.9`:** `KIL PAYI!` (`+%25` bonus + kurdele parıltısı)
  - **`%100`:** `★ MÜKEMMEL! ★` (`+%40` bonus + altın şok dalgası & konfeti)
- **4 Atölye Seviyesi & 16 El Boyaması Ürün:** Eski ahşap masadan lüks Calacatta mermer tezgaha kadar 4 seviye; her seviyede daha yüksek minimum doğruluk (`%70 → %78 → %85 → %91`) ve ödül çarpanı (`1x → 3.4x`).
- **Günlük 18:00–19:00 Özel Sipariş (`2× Altın`):** Her gün saat 18:00–19:00 arası en zor seviyede (izsiz, `Min %91`) açılır ve **2× Altın** kazandırır. En yüksek ortalamalı **İlk 5 Usta** sıralamanın yanında sergilenir. Günlük 18:00 yerel bildirimi (`@capacitor/local-notifications`) entegredir.
- **Günlük Hak Sistemi:** En fazla `5` hak; geçersiz kesimde `-1` düşer ve her `20 dakikada +1` yenilenir (oyun parası veya ödüllü reklamla da alınabilir).
- **Sıralama & Türkçe/İngilizce Küfür Filtresi:** Genel sıralamaya girmek için `50` başarılı paketleme şartı; nokta/leetspeak kaçışlarını ve yönetici taklitlerini engelleyen filtre.
- **Dükkan & Kişiselleştirme:** Oyun parasıyla 5 makas, 5 ip/kurdele, 6 mühür/çıkartma ve tek seferlik **Reklamsız Mod** köprüsü.
- **Mobil Tam Ekran Desteği:** Android Immersive Sticky Fullscreen (gizli sistem barları), yatay ekran kilidi (`sensorLandscape`), özel adaptive uygulama ikonu ve `740×360` – `1280×720` uyumlu arayüz.

## Teknoloji Yığını

- **Oyun Motoru:** Phaser 3.90 (2D WebGL/Canvas) + WebAudio prosedürel Foley ses efektleri
- **Arayüz:** React 19 + TypeScript + Vite 7 + özel CSS tasarım sistemi (`Fraunces` & `Plus Jakarta Sans`)
- **Mobil Paketleme:** Capacitor 7 (`@capacitor/android`, `@capacitor/local-notifications`, `@capacitor/screen-orientation`, `@capacitor/status-bar`, `@capacitor/haptics`)
- **Testler:** Vitest

## Hızlı Başlangıç

```bash
npm install
npm run dev      # Yerel geliştirme sunucusu
npm test         # Birim testleri (29/29)
npm run build    # Üretim derlemesi (dist/)
```

## Android APK Derleme

1. Hazır kurulum dosyasını **GitHub Releases** sekmesinden (`KilPayi-v1.0.0-debug.apk`) indirebilirsiniz.
2. Kaynak koddan yeniden derlemek için (JDK 21 ve Android SDK 35 kurulu olmalıdır):
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\build-apk.ps1
   ```
3. Android Studio ile doğrudan `android/` klasörünü açabilirsiniz.

Detaylı AdMob, Google Play Billing, yerel bildirimler ve imzalı Release `.aab` yayınlama adımları için [MOBILE_BUILD_GUIDE.md](./MOBILE_BUILD_GUIDE.md) dosyasına göz atın.

## Proje Yapısı

```text
├── android/                 # Native Capacitor 7 Android projesi
├── public/assets/           # Atölye masaları, 16 ürün sprite'ı, açılış & ikon
├── scripts/                 # Görsel işleme ve Android ikon/splash betikleri
├── src/
│   ├── data/                # Atölye, ürün ve kozmetik katalogları
│   ├── game/                # Phaser 3 sahnesi, çizim yardımcıları ve Foley ses
│   ├── systems/             # Doğruluk, tebeşir kuralları, hak, filtre, özel sipariş
│   └── ui/                  # React HUD ve pencere bileşenleri
├── build-apk.ps1            # Tek komutla Android APK derleme betiği
├── capacitor.config.ts      # Capacitor yapılandırması
└── MOBILE_BUILD_GUIDE.md    # Mobil mağaza yayın rehberi
```
