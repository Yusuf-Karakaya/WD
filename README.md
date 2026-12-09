# Düğün Defteri

Kız istemeden balayına, ev kurmaktan düğün sonrasına kadar evlenirken gereken her şeyi tek yerde toplayan, **şifreli** bir planlama uygulaması.

## İçinde neler var

- **267 hazır görev ve alınacak**, 20 bölümde. Bölümler şunlar:
  - Planlama
  - İsteme ve söz
  - Nişan
  - Resmi nikah
  - Ev bulma, kira ve abonelikler
  - Beyaz eşya
  - Mobilya
  - Taşınma ve yerleşme
  - Çeyiz: tekstil, mutfak, banyo
  - Gelin ve damat hazırlığı
  - Takı ve altın
  - Kına
  - Düğün organizasyonu
  - Davetiye
  - Bekarlığa veda
  - Balayı
  - Düğün sonrası
- **Her kalem için şunlar tutulur:**
  - 2026 fiyat aralığı
  - Geleneksel olarak hangi tarafın karşıladığı (kız, erkek ya da ortak; değiştirilebilir)
  - Son tarih: düğün, nişan, kına gibi etkinlik tarihlerinize göre otomatik hesaplanır
  - Anlaşılan tutar, ödenen tutar ve notlar
- **Bütçe:**
  - Ekonomik, orta ve lüks seviyeler
  - Davetli sayısına göre değişen kalemler (yemek, davetiye, nikah şekeri vb.)
  - Gram altın fiyatına göre hesaplanan takılar
  - Taraf ve bölüm dağılımı
  - Kalan ödemeler listesi
- **Davetliler:** Söz, nişan, kına ve düğün için ayrı ayrı davet ve katılım takibi tutulur. Kişi sayıları bütçeye aktarılabilir.
- **Takı defteri:** Kimin ne taktığı ve bunun tahmini değeri kaydedilir.
- **Rehber:**
  - Resmi nikah adımları
  - Evlilik kredisi
  - "Kim ne alır" tablosu
  - Kaynaklar

Fiyatlar 9 Aralık 2026 itibarıyla haber, ilan ve pazaryeri verilerinden derlenmiş tahmini aralıklardır.

## Güvenlik

### Şifreleme nasıl çalışır

- İlk açılışta bir şifre belirlersiniz.
- Tüm veriler tarayıcıda, gönderilmeden önce **AES-GCM 256 bit** ile şifrelenir.
- Anahtar, şifrenizden **PBKDF2-SHA256** (300.000 tur) ile türetilir.
- Sunucuda ya da tarayıcı deposunda yalnızca okunamayan şifreli metin durur.
- Şifre hiçbir yere gönderilmez.

### Şifreyi unutursanız

Veriler **kurtarılamaz**. Tek seçenek "Şifremi unuttum → Her şeyi sil" ile baştan başlamaktır.

### Yedekler

- Yedek dosyası (JSON) da şifrelidir.
- CSV dışa aktarımı **şifresizdir**.

### Kilitleme

- "Kilitle" düğmesi defteri hemen kilitler.
- Ekrandan 15 dakika uzak kalınca defter kendiliğinden kilitlenir. "Bu cihazda açık kalsın" seçiliyse bu olmaz.

## Nerede saklanır

### Claude artifact olarak açıldığında

- Veriler sayfanın paylaşımlı veritabanında, şifreli olarak durur.
- Eşinizi sayfaya **Katkıda bulunan (Contributor)** olarak ekleyin ve şifreyi kendisine söyleyin. İkiniz aynı defteri canlı olarak düzenlersiniz.
- Görüntüleyiciler şifreli verilere de erişemez.

### Bağımsız açıldığında

GitHub Pages ya da yerel sunucuda açıldığında veriler o tarayıcının deposunda, şifreli olarak durur. Başka cihaza geçmek için:

1. Ayarlar'dan yedeği indirin.
2. Diğer cihazda "Yedekten yükle" ile açın.

## Çalıştırma

Derleme adımı yoktur; düz HTML, CSS ve JavaScript'tir.

```sh
python3 -m http.server 8000
# http://localhost:8000
```

### GitHub Pages'te yayınlamak

1. Settings → Pages → "Deploy from a branch" seçin.
2. Bu dalı ve kök klasörü (`/`) seçin.

Sayfa yayınlandıktan sonra telefonda "Ana ekrana ekle" ile uygulama gibi kullanılabilir ve çevrimdışı da açılır.

## Dosyalar

| Dosya | İçerik |
|---|---|
| `index.html` | Sayfa yapısı ve Rehber metni |
| `styles.css` | Görünüm (açık/koyu tema, telefon uyumu) |
| `data.js` | Hazır kalemler, fiyat aralıkları, ipuçları |
| `app.js` | Uygulama mantığı, şifreleme, kayıt |
| `sw.js`, `manifest.webmanifest`, `icon.svg` | Çevrimdışı çalışma ve ana ekrana ekleme |
