# Kıl Payı — Mobil Paketleme ve Yayınlama Rehberi (Capacitor 7)

Bu rehber, **Kıl Payı** web derlemesini Android (Google Play) ve iOS (App Store) için yatay ekran (landscape) kilidi, ödüllü reklamlar (AdMob) ve uygulama içi satın alma (Reklamsız Paket) ile paketlemek için gerekli adımları özetler.

---

## 1. Web Derlemesi

Önce TypeScript kontrolü ve üretim derlemesini çalıştırın (Windows PowerShell):

```powershell
npm.cmd install
npm.cmd run build
```

Derleme çıktısı `dist/` klasörüne oluşturulur.

---

## 2. Capacitor Platformlarını Ekleme

`capacitor.config.ts` zaten `appId: 'com.kilpayi.game'`, `appName: 'Kıl Payı'` ve `webDir: 'dist'` olarak yapılandırılmıştır.

```powershell
npm.cmd install @capacitor/android @capacitor/ios
npx.cmd cap add android
npx.cmd cap add ios
npx.cmd cap sync
```

Her web kod değişikliğinden sonra:

```powershell
npm.cmd run build; npx.cmd cap sync
```

---

## 3. Yatay Ekran (Landscape) ve Tam Ekran Kilidi

### Android (`android/app/src/main/AndroidManifest.xml`)
`<activity>` etiketine şu özelliği ekleyin:

```xml
android:screenOrientation="sensorLandscape"
```

### iOS (`ios/App/App/Info.plist`)
`UISupportedInterfaceOrientations` (ve iPad için `UISupportedInterfaceOrientations~ipad`) dizisinde yalnızca yatay yönleri bırakın:

```xml
<key>UISupportedInterfaceOrientations</key>
<array>
  <string>UIInterfaceOrientationLandscapeLeft</string>
  <string>UIInterfaceOrientationLandscapeRight</string>
</array>
```

---

## 4. Ödüllü Reklam Entegrasyonu (`@capacitor-community/admob`)

```powershell
npm.cmd install @capacitor-community/admob
npx.cmd cap sync
```

- Android `AndroidManifest.xml` içine Google AdMob `APPLICATION_ID` meta etiketini ekleyin.
- iOS `Info.plist` içine `GADApplicationIdentifier` ve `NSUserTrackingUsageDescription` (ATT) anahtarlarını ekleyin.
- `src/systems/services.ts` içindeki `AdService.showRewardedAd()` metodunu native platformda `AdMob.prepareRewardVideoAd(...)` + `AdMob.showRewardVideoAd()` çağıracak şekilde güncelleyin (web tarayıcısında 3 saniyelik simülasyon otomatik çalışmaya devam eder).
- Geliştirme sürecinde **her zaman Google test reklam birim kimliklerini** kullanın.

---

## 5. Uygulama İçi Satın Alma (`Reklamsız` Tek Seferlik Paket)

Önerilen eklentiler:
- **RevenueCat (`@revenuecat/purchases-capacitor`)** — hem Google Play Billing hem StoreKit için tek API ve kolay geri yükleme.
- Veya doğrudan `cordova-plugin-purchase` (Google Play Billing Library v7 + StoreKit 2).

Yapılandırma adımları:
1. Google Play Console ve App Store Connect üzerinde `com.kilpayi.game.adfree` ürün kimliğini **non-consumable (tek seferlik)** olarak tanımlayın (`49,99 ₺`).
2. `src/systems/services.ts` içindeki `BillingService.purchaseAdFree()` ve `BillingService.restorePurchases()` metodlarını native mağaza SDK çağrılarına bağlayın.
3. Apple App Store incelemesi için **“Satın Alımı Geri Yükle”** düğmesi `ShopModal` → `Reklamsız` sekmesinde hazırdır.

---

## 6. Mağaza Derlemesi

### Android Studio
```powershell
npx.cmd cap open android
```
- **Build → Generate Signed Bundle / APK** ile imzalı `.aab` dosyası oluşturun.

### Xcode (macOS)
```powershell
npx.cmd cap open ios
```
- Signing & Capabilities ayarlarını yapılandırın ve **Product → Archive** ile TestFlight / App Store Connect'e gönderin.

---

## 7. Yayın Öncesi Kontrol Listesi
- [ ] Yatay ekran kilidi gerçek cihazda test edildi
- [ ] Notch / Safe Area çentikleri HUD ve alt düğmeleri kesmiyor
- [ ] Ödüllü reklam yalnızca `+1 Hak` kazanıldığında tetikleniyor
- [ ] Reklamsız satın alma sonrası reklam atlanıyor ve VIP rozeti görünüyor
- [ ] Kullanıcı adı küfür filtresi ve 50 paketleme sıralama şartı doğrulandı


---

## Günlük 18:00 Özel Sipariş Bildirimleri (`@capacitor/local-notifications`)

Her gün saat **18:00**'da *"Bu özel sipariş seni bekliyor!"* bildirimini native Android/iOS cihazlarda göndermek için:

```bash
npm.cmd install @capacitor/local-notifications
npx.cmd cap sync
```

- **Android (`android/app/src/main/AndroidManifest.xml`):**
  ```xml
  <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
  <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />
  ```
- **iOS:** Uygulama ilk açılışta `LocalNotifications.requestPermissions()` ile izin ister (`src/systems/notifications.ts` otomatik olarak Capacitor eklentisini algılar ve `ID: 1800`, `hour: 18, minute: 0, repeats: true` olarak planlar).
