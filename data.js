/*
 * Düğün Defteri — hazır kalem listesi ve 2026 fiyat aralıkları.
 *
 * Her kalem: [başlık, gün (ilgili etkinlikten kaç gün önce; eksi = sonra), taraf, min ₺, maks ₺, ek]
 *   taraf: 'k' kız tarafı, 'e' erkek tarafı, 'o' ortak (gelenekte en yaygın dağılım; kullanıcı değiştirebilir)
 *   ek.o   : opsiyonel kalem
 *   ek.tip : araştırma notu / ipucu
 *   ek.per : kişi başı kalem ('dugun' | 'nisan' | 'kina' davetli sayısıyla çarpılır), ek.f: çarpan (ör. hane başı 0,4)
 *   ek.g   : altın kalemi — [min gram, maks gram]; ek.k ayar (vars. 22), ek.l işçilik çarpanı (vars. 1,12)
 *   ek.id  : sabit kimlik (verilmezse başlıktan üretilir — başlığı değiştirmek kayıtlı durumu koparır)
 *
 * Fiyatlar Aralık 2026 TL'sidir; kaynaklar Rehber sekmesinde listelenir.
 */
window.DATA = {
  priceDate: '9 Aralık 2026',
  goldDefault: 6200,

  /* İsteme, söz ve nişan aynı gün tek tören; nikah düğün günü, düğünde kıyılır. */
  events: [
    { id: 'nisan', t: 'İsteme, söz & nişan', s: 'Söz & Nişan' },
    { id: 'kina', t: 'Kına gecesi', s: 'Kına' },
    { id: 'dugun', t: 'Nikah & düğün', s: 'Nikah & Düğün' }
  ],

  cats: [
    { id: 'plan', t: 'Planlama & aile kararları', ref: 'dugun' },
    { id: 'nisan', t: 'İsteme, söz & nişan', ref: 'nisan' },
    { id: 'resmi', t: 'Resmi nikah işlemleri', ref: 'dugun' },
    { id: 'ev', t: 'Ev bulma, kira & abonelikler', ref: 'dugun' },
    { id: 'beyaz', t: 'Beyaz eşya & elektronik', ref: 'dugun' },
    { id: 'mobilya', t: 'Mobilya & dekorasyon', ref: 'dugun' },
    { id: 'yerlesim', t: 'Taşınma & ev yerleştirme', ref: 'dugun' },
    { id: 'ctekstil', t: 'Çeyiz: yatak odası & ev tekstili', ref: 'dugun' },
    { id: 'cmutfak', t: 'Çeyiz: mutfak', ref: 'dugun' },
    { id: 'cbanyo', t: 'Çeyiz: banyo & temizlik', ref: 'dugun' },
    { id: 'gelin', t: 'Gelin hazırlığı', ref: 'dugun' },
    { id: 'damat', t: 'Damat hazırlığı', ref: 'dugun' },
    { id: 'taki', t: 'Takı & altın', ref: 'dugun' },
    { id: 'kina', t: 'Kına gecesi', ref: 'kina' },
    { id: 'dugun', t: 'Düğün organizasyonu', ref: 'dugun' },
    { id: 'davetiye', t: 'Davetiye & hediyelik', ref: 'dugun' },
    { id: 'eglence', t: 'Bekarlığa veda & eğlence', ref: 'dugun' },
    { id: 'balayi', t: 'Balayı', ref: 'dugun' },
    { id: 'sonra', t: 'Düğün sonrası', ref: 'dugun' }
  ],

  items: {
    plan: [
      ['Ailelerle ilk görüşme: düğün tarzı ve beklentiler', 420, 'o', 0, 0, { tip: 'Yemekli mi yemeksiz mi, tek düğün mü memlekette ikinci düğün mü, kaç kişi, hangi masraf kimde — en baştan konuşun ve yazılı bir paylaşım listesi çıkarın. Gelenekler yöreye göre değişir; bu uygulamadaki taraf dağılımı yalnızca en yaygın uygulamadır.' }],
      ['Toplam bütçeyi ve masraf paylaşımını yazıya dökün', 400, 'o', 0, 0, { tip: 'KONDA & Düğün.com (2026): düğün, söz-nişan, kına ve ev kurma dahil ortalama evlilik maliyeti 1,8 milyon ₺. Alt gelir grubunda ~850 bin ₺, orta segmentte ~2 milyon ₺, üst grupta ~4,3 milyon ₺. Çiftlerin %65\'i masrafı takılarla, yaklaşık yarısı aile desteğiyle, %20\'si kredi ile karşılıyor.' }],
      ['Düğün tarihini ve sezonunu seçin', 400, 'o', 0, 0, { tip: 'Ağustos–Eylül en yoğun ve en pahalı dönem. Hafta içi, gündüz ve kış tarihlerinde salonlar belirgin şekilde daha uygun teklif verir.' }],
      ['Davetli sayısını iki taraf için kabaca belirleyin', 380, 'o', 0, 0, { tip: '2025\'te düğünlerde ortalama davetli sayısı 530 kişi (KONDA). Davetli sayısı salon ve yemek bütçesini doğrudan çarpar; Bütçe sekmesinden kişi sayısını girin.' }],
      ['Tek düğün mü, iki ayrı düğün mü (memleket düğünü) kararı', 360, 'o', 0, 0, { tip: 'Çiftlerin %15\'i iki ayrı düğün yapıyor; büyükşehirde yaşayanlar ikinci düğünü genellikle memlekette yapıyor. İkinci düğün varsa ayrı kalem olarak ekleyin.' }],
      ['Düğün birikim hesabı veya altın hesabı açın', 380, 'o', 0, 0, { o: 1, tip: 'Altın ve beyaz eşya fiyatları TL bazında hızlı değişiyor; büyük alımları erken sabitlemek veya altın biriktirmek bütçeyi korur.' }],
      ['Evlilik kredisi başvurusu (Aile ve Gençlik Fonu)', 240, 'o', 0, 0, { tip: '2026: 18–25 yaş çiftlere 250.000 ₺, eşlerden en az biri 26–29 yaşındaysa 200.000 ₺ faizsiz kredi; 48 ay vade, ilk 24 ay ödemesiz. Başvuru e-Devlet / ailegenclikfonu.aile.gov.tr üzerinden; evlilik öncesi eğitim programına katılım isteniyor. Gelir sınırını ve güncel şartları resmi siteden kontrol edin.' }],
      ['Düğün dosyası: sözleşme, fatura ve makbuzları tek yerde toplayın', 360, 'o', 0, 0, { tip: 'Her tedarikçiden yazılı sözleşme alın: tarih, saat, kişi sayısı, pakete dahil olanlar, kapora ve iptal şartları. Bu uygulamada her kalemin notuna firma adı ve telefonunu yazabilirsiniz.' }],
      ['Düğün organizatörü / wedding planner', 300, 'e', 30000, 150000, { o: 1, tip: 'Tüm süreci bir firmaya devretmek isterseniz. Teklifte hangi tedarikçilerin dahil olduğunu ayrıntılı yazdırın.' }],
      ['Evlilik ve yıllık izinleri planlayın (düğün + balayı)', 120, 'o', 0, 0, { tip: 'Kanunen evlenen işçiye 3 gün, memura 7 gün ücretli evlilik izni verilir. Balayı için yıllık izinle birleştirin ve işvereninize erkenden bildirin.' }],
      ['Evlilik sonrası aylık gider planı (kira, fatura, mutfak, kredi taksitleri)', 90, 'o', 0, 0, { tip: 'Düğün borçları ve taksitlerle birlikte ilk yılın aylık bütçesini şimdiden çıkarın; düğün harcamalarını buna göre sınırlayın.' }]
    ],

    nisan: [
      ['Söz-nişan tarihini ve yerini belirleyin (ev, salon, restoran, bahçe)', 75, 'o', 0, 0, { id: 'nisan-nisan-tarihini-ve-yerini-belirleyin-ev-sal', tip: 'Kız isteme, söz ve nişan aynı gün tek törende yapılacak: önce büyükler kızı ister, ardından yüzükler takılır. Erkek tarafının büyükleri gelir; yüzükleri genellikle bir aile büyüğü takar.' }],
      ['Nişan mekanı ve organizasyon paketi', 60, 'k', 5000, 110000, { tip: 'Gelenekte nişan organizasyonu kız tarafındadır; isteme de aynı mekanda yapılır. 2026 teklifleri: mekan 5.000–110.000 ₺; 100 kişilik nişan için 10–80 bin ₺; evde nişan organizasyonu 3.700–30.000 ₺ (Armut).' }],
      ['Nişan ikramı (kişi başı pasta-kokteyl veya yemek)', 30, 'k', 150, 900, { per: 'nisan', tip: 'Kokteyl / pasta-meşrubat ikramı alt sınıra, oturmalı yemek üst sınıra yakındır. İsteme ikramı da buna dahildir.' }],
      ['Nişan pastası', 7, 'k', 2500, 12000],
      ['İsteme çiçeği', 1, 'e', 1500, 5000, { id: 'soz-isteme-cicegi' }],
      ['İsteme çikolatası (gümüş/kristal tepside)', 2, 'e', 1500, 6000, { id: 'soz-isteme-cikolatasi-gumus-kristal-tepside' }],
      ['Baklava / tatlı tepsisi', 2, 'e', 3500, 8000, { id: 'soz-baklava-tatli-tepsisi', o: 1, tip: 'Son yıllarda çikolatanın yanına baklava tepsisi götürmek yaygınlaştı: 2 kg tepsi ~3.500 ₺, 3 kg ve üzeri 5.000 ₺\'den başlıyor (2026).' }],
      ['Damat kahvesi tepsisi ve fincanları (tuzlu kahve)', 2, 'k', 500, 2500, { id: 'soz-damat-kahvesi-tepsisi-ve-fincanlari-tuzlu-ka' }],
      ['Nişan elbisesi (gelin)', 45, 'e', 5000, 40000, { tip: 'Söz ve nişan birlikte yapıldığı için tek elbise yeterli. Gelenekte nişan elbisesi ve aksesuarları erkek tarafınca alınır; kiralama da bir seçenek.' }],
      ['Gelinin nişan ayakkabısı ve çantası', 30, 'e', 2000, 8000],
      ['Damadın nişan takımı', 30, 'e', 5000, 25000, { tip: 'Bazı yörelerde kız tarafı alır.' }],
      ['Nişan yüzükleri (alyans çifti)', 30, 'e', 12000, 60000, { tip: 'Söz ve nişan birlikte yapıldığı için ayrıca söz yüzüğü gerekmez. 14 ayar sade alyans çiftleri ~12–18 bin ₺\'den başlıyor; taşlı, 18–22 ayar veya markalı modellerde fiyat 60 bin ₺ ve üstüne çıkıyor. Ayar, gram ve işçiliği faturaya yazdırın.' }],
      ['Nişan takı seti (kolye, küpe, bilezik)', 30, 'e', 0, 0, { g: [8, 30], tip: 'Erkek tarafı nişanda geline takı seti takar; söz takısı ayrıca alınmaz. Tahmin 22 ayar gram fiyatı + işçilikle hesaplanır; 14 ayar setler daha uygundur.' }],
      ['Nişan kurdelesi, makas ve yüzük tepsisi', 7, 'o', 500, 2500, { tip: 'Hazır nişan tepsi setleri ~529–975 ₺.' }],
      ['Gelin bohçası (gecelik, sabahlık, iç çamaşırı, terlik, parfüm, makyaj seti, ayna-tarak)', 10, 'e', 8000, 30000, { id: 'soz-gelin-bohcasi-gecelik-sabahlik-ic-camasiri-t', tip: 'Erkek tarafı hazırlar. Bedenleri ve renk tercihini gelinin yakınlarından öğrenin.' }],
      ['Damat bohçası (gömlek, kravat, pijama, tıraş seti, parfüm, cüzdan, kol düğmesi, terlik)', 10, 'k', 6000, 25000, { id: 'soz-damat-bohcasi-gomlek-kravat-pijama-tiras-set', tip: 'Kız tarafı hazırlar.' }],
      ['Bohça süsleri, bohça kutusu veya sepeti', 10, 'o', 800, 3000, { id: 'soz-bohca-susleri-bohca-kutusu-veya-sepeti' }],
      ['Nişan masası süsleri ve dekor (balon, çiçek, isimlik, karşılama panosu)', 14, 'k', 1000, 15000],
      ['Gelin saç ve makyaj (nişan)', 7, 'e', 5000, 15000],
      ['Nişan fotoğraf ve video çekimi', 21, 'k', 5000, 25000],
      ['Müzik: DJ / ses sistemi', 21, 'k', 5000, 25000, { o: 1 }],
      ['Nişan davetiyesi veya dijital davet', 30, 'k', 500, 4000],
      ['Nişan hediyeliği / nişan şekeri (kişi başı)', 21, 'k', 20, 80, { per: 'nisan', f: 0.5, tip: 'Genelde hane başına bir adet hesaplanır (davetli sayısının yarısı).' }],
      ['Damada hediye (kol saati vb.)', 14, 'k', 5000, 50000, { tip: 'Gelenekte gelin, nişanda damada saat veya benzeri bir hediye alır.' }],
      ['Gelin çiçeği / buketi (nişan)', 2, 'e', 1000, 4000, { o: 1 }]
    ],

    resmi: [
      ['Nikahı düğün mekanında kıydırmak için belediyeden gün ve memur ayırtın', 180, 'o', 0, 0, { id: 'resmi-nikah-tarihi-ve-salonu-icin-belediyeden-re', tip: 'Nikah düğün günü, düğün mekanında kıyılacak. Belediyelerin evlendirme memurluğu nikah salonu dışında (düğün salonu, otel, bahçe) nikah kıyabiliyor; bunun için ayrıca başvuru ve genellikle daha yüksek bir ücret isteniyor. Birçok belediye başvuruyu 6 ay önceden alıyor; yaz cumartesileri hızla doluyor. Mekanın nikah için masa, ses düzeni ve şahit sandalyesi sağladığını teyit edin.' }],
      ['Nüfus cüzdanlarının (çipli kimlik) geçerliliğini kontrol edin', 60, 'o', 0, 0],
      ['Evlilik öncesi sağlık raporu (aile hekimi)', 45, 'o', 0, 0, { tip: 'Türk Medeni Kanunu gereği zorunlu. Kayıtlı olduğunuz aile hekimine mümkünse birlikte gidin. Sağlık Bakanlığı\'nın Evlilik Öncesi Hemoglobinopati Tarama Programı kapsamında erkek adaydan kan alınır (talasemi / orak hücre taşıyıcılığı); sonuç birkaç gün sürebilir.' }],
      ['Gerekirse genetik danışmanlık (iki aday da taşıyıcıysa)', 40, 'o', 0, 0, { o: 1, tip: 'Taramada taşıyıcılık çıkarsa aile hekimi kadın adayı da test eder ve sizi danışmanlığa yönlendirir. SMA gibi ek genetik taramalar özel hastanelerde paket olarak yapılıyor.' }],
      ['Vesikalık fotoğraflar (her biriniz için 4–6 adet)', 40, 'o', 300, 1000, { tip: 'Adet ve fotoğraf ölçüsünü belediyenizin evlendirme memurluğuna sorun.' }],
      ['Evlenme başvurusu: evlendirme memurluğuna birlikte gidin', 30, 'o', 0, 0, { tip: 'Genellikle istenenler: kimlik kartları, sağlık raporları, vesikalık fotoğraflar; evlenme beyannamesi memurlukta doldurulur. Belgeler ve geçerlilik süreleri belediyeye göre değişebilir; başvurudan önce telefonla teyit edin.' }],
      ['Başka ilçede kıyılacaksa evlenme izin belgesi', 30, 'o', 300, 1000, { o: 1, tip: 'Başvuruyu bir belediyede yapıp nikahı başka yerde kıyacaksanız izin belgesi gerekir (örnek: Erbaa 2025 tarifesi 500 ₺).' }],
      ['Nikah ücreti (belediye, düğün mekanında)', 30, 'o', 1500, 9000, { tip: 'Nikah salonunda Türkiye geneli ortalama 1.500–5.000 ₺; İstanbul Kadıköy hafta içi 5.710 ₺, hafta sonu 8.710 ₺. Düğün mekanında, mesai dışında veya hafta sonu kıyılan nikahlar daha pahalıdır; kendi belediyenizin tarifesini sorup tutarı güncelleyin.' }],
      ['Aile cüzdanı ücreti', 30, 'o', 1200, 1300, { tip: '2026 aile cüzdanı ücreti yaklaşık 1.202 ₺.' }],
      ['Nikah şahitleri (her taraftan bir kişi, kimlikleriyle)', 14, 'o', 0, 0, { tip: 'Şahitler reşit ve ayırt etme gücüne sahip olmalı; nikah günü kimliklerini yanlarında getirmeleri gerekir.' }],
      ['Düğünde nikah masası süslemesi ve nikah şekeri masası', 14, 'o', 2000, 15000, { o: 1, tip: 'Salon paketinde nikah masası dahil olabilir; sorun.' }],
      ['Mal rejimi kararı (isteğe bağlı mal rejimi sözleşmesi)', 45, 'o', 0, 6000, { o: 1, tip: 'Sözleşme yapılmazsa yasal mal rejimi "edinilmiş mallara katılma"dır. Farklı bir rejim (mal ayrılığı vb.) istiyorsanız evlenmeden önce noterde sözleşme yapılabilir veya evlenme başvurusunda yazılı olarak bildirilebilir.' }],
      ['Yabancı uyruklu eş için belgeler (bekarlık belgesi, apostil, yeminli tercüme)', 90, 'o', 5000, 25000, { o: 1, tip: 'Belgelerin hazırlanması ve onayı haftalar sürebilir; konsolosluk ve belediye listesini erken alın.' }],
      ['Dini nikah (isteğe bağlı)', 7, 'o', 0, 3000, { o: 1, tip: 'Dini nikah resmi nikahtan sonra kıyılmalıdır. 2017\'den beri il ve ilçe müftülükleri de resmi nikah kıyabiliyor.' }]
    ],

    ev: [
      ['Nerede oturacağınıza karar verin (semt, işe uzaklık, kira bütçesi)', 210, 'o', 0, 0, { tip: 'Yeni evlenen çiftlerin %66\'sı kiracı olarak başlıyor, %30\'u kendi evine taşınabiliyor (KONDA). Kira için toplam hane gelirinin üçte birini aşmamaya çalışın.' }],
      ['Ev arayışı ve ev gezmeleri', 180, 'o', 0, 0, { tip: 'Bakarken kontrol edin: rutubet, ısıtma tipi, asansör, otopark, aidat, bina yaşı ve deprem yönetmeliği, internet altyapısı, ulaşım.' }],
      ['Kira sözleşmesi', 150, 'o', 0, 0, { tip: 'Kira bedeli, artış şartı, depozito iadesi, demirbaş listesi (mutfak dolabı, kombi, ankastre vb.) ve ev sahibinin iletişim/IBAN bilgisi yazılı olsun. Evin mevcut halinin fotoğraflarını çekip saklayın.' }],
      ['Depozito ve peşin kira', 150, 'e', 30000, 150000, { tip: 'Genellikle 1–2 kira depozito + 1 kira peşin istenir.' }],
      ['Emlakçı komisyonu', 150, 'e', 10000, 60000, { o: 1, tip: 'Kiralamada yaygın uygulama 1 aylık kira + KDV.' }],
      ['İlk 3 ayın kira ve aidatını kenara ayırın', 120, 'o', 45000, 210000, { tip: 'Düğün sonrası takılar bozdurulmadan ve maaşlar oturmadan önceki aylar için bir tampon. Kendi kiranıza göre güncelleyin.' }],
      ['Ev satın alınıyorsa: peşinat, tapu harcı ve kredi masrafları', 240, 'o', 0, 0, { o: 1, tip: 'Tapu harcı satış bedelinin toplam %4\'ü (genelde alıcı ve satıcı %2\'şer öder); döner sermaye, ekspertiz, kredi tahsis ücreti ve konut sigortası ayrıca ödenir. Tutarı kendi rakamlarınızla girin.' }],
      ['Boya-badana ve küçük tadilat', 100, 'o', 10000, 80000, { o: 1 }],
      ['Kilit/barel değişimi ve anahtar kopyaları', 45, 'o', 1000, 4000],
      ['Elektrik, su ve doğalgaz aboneliklerini üzerinize alın', 60, 'e', 3000, 12000, { tip: 'Abonelik güvence bedellerini hesaba katın; doğalgaz açılışı için randevu ve gaz kontrolü gerekebilir.' }],
      ['İnternet (ve TV) aboneliği', 60, 'e', 1000, 5000, { tip: 'Kurulum birkaç hafta sürebilir; taşınmadan önce başvurun.' }],
      ['DASK (zorunlu deprem sigortası) ve konut/eşya sigortası', 60, 'o', 1000, 5000, { tip: 'DASK zorunludur; kiracıysanız ev sahibinin poliçesini görün, kendi eşyalarınız için konut sigortası yaptırın.' }],
      ['Bina yönetimi ve aidat bilgisi, komşularla tanışma', 30, 'o', 0, 0]
    ],

    beyaz: [
      ['Buzdolabı', 90, 'e', 30000, 90000, { tip: 'Gelenekte beyaz eşya erkek tarafınca alınır. 2026 haberlerinde tam beyaz eşya seti ~250 bin ₺ olarak geçiyor. Çeyiz kampanyalarını, paket indirimlerini ve taksit seçeneklerini karşılaştırın; evin ölçülerine göre seçin.' }],
      ['Çamaşır makinesi', 90, 'e', 20000, 50000],
      ['Bulaşık makinesi', 90, 'e', 20000, 45000],
      ['Fırın, ocak ve davlumbaz (ankastre set)', 90, 'e', 20000, 70000, { tip: 'Evde ankastre yoksa set almak genelde daha uygun; montaj ve doğalgaz bağlantısı için yetkili servis çağırın.' }],
      ['Kurutma makinesi', 90, 'e', 25000, 55000, { o: 1 }],
      ['Derin dondurucu', 90, 'e', 15000, 35000, { o: 1 }],
      ['Televizyon', 90, 'e', 15000, 80000],
      ['TV duvar askı aparatı', 60, 'e', 500, 3000, { o: 1 }],
      ['Klima', 90, 'e', 25000, 60000, { o: 1 }],
      ['Kombi / şofben (evde yoksa)', 90, 'e', 15000, 45000, { o: 1 }],
      ['Su arıtma cihazı veya sebil', 60, 'e', 5000, 20000, { o: 1 }],
      ['Doğalgaz alarm cihazı ve duman dedektörü', 30, 'e', 800, 3000, { tip: 'Doğalgazlı evlerde gaz alarm cihazı can güvenliği için önemlidir.' }],
      ['Modem, uzatma kabloları, priz ve ampuller', 30, 'e', 1500, 6000],
      ['Ev güvenlik kamerası / alarm', 30, 'o', 2000, 15000, { o: 1 }],
      ['Beyaz eşya teslimat ve kurulum tarihlerini düğünden önceye ayarlayın', 30, 'o', 0, 0, { tip: 'Kurulumu yetkili servise yaptırın; garanti belgelerini ve faturaları bir dosyada saklayın.' }]
    ],

    mobilya: [
      ['Yatak odası takımı (karyola, gardırop, şifonyer, komodin)', 100, 'k', 50000, 250000, { tip: 'Gelenekte yatak odası kız tarafınca alınır. Mobilya sipariş-teslim süresi 4–8 hafta olabilir; ölçüleri evin planına göre alın.' }],
      ['Yatak, baza ve başlık', 100, 'k', 15000, 70000],
      ['Koltuk takımı / oturma grubu', 100, 'e', 40000, 200000, { tip: 'Gelenekte oturma odası erkek tarafınca alınır. 2026 haberlerinde mobilya takımı toplamı ~350 bin ₺ olarak geçiyor.' }],
      ['Yemek odası takımı (masa, sandalye, konsol/vitrin)', 100, 'e', 30000, 150000, { o: 1 }],
      ['TV ünitesi', 90, 'e', 5000, 30000],
      ['Orta sehpa ve zigon sehpa', 90, 'e', 3000, 15000],
      ['Mutfak masası ve sandalyeler', 90, 'e', 5000, 25000],
      ['Çalışma veya misafir odası mobilyası', 90, 'o', 15000, 60000, { o: 1 }],
      ['Portmanto / ayakkabılık', 60, 'o', 3000, 15000],
      ['Halılar (salon, yatak odası, yolluk)', 60, 'k', 10000, 60000],
      ['Perdeler (tül, fon, stor), korniş ve montaj', 60, 'k', 10000, 50000],
      ['Avize ve aydınlatma (tüm ev)', 60, 'e', 5000, 30000],
      ['Ayna, tablo, saksı ve dekor objeleri', 45, 'o', 2000, 15000, { o: 1 }],
      ['Balkon takımı', 45, 'o', 3000, 15000, { o: 1 }],
      ['Mutfak dolabı / tezgah yenileme (evde yoksa)', 100, 'o', 30000, 150000, { o: 1 }],
      ['Banyo dolabı ve ayna', 60, 'o', 3000, 15000, { o: 1 }],
      ['Kitaplık, raf ve depolama dolapları', 60, 'o', 3000, 20000, { o: 1 }],
      ['Mobilya teslim ve kurulumunu düğünden en az 2 hafta önceye alın', 30, 'o', 0, 0]
    ],

    yerlesim: [
      ['Taşınma planı: hangi eşya hangi gün gelecek', 45, 'o', 0, 0, { tip: 'Önce boya-badana ve temizlik, sonra perde-avize montajı, ardından mobilya ve beyaz eşya, en son çeyiz yerleşimi. Teslim tarihlerini tek bir takvimde toplayın.' }],
      ['Nakliye / evden eve taşıma', 30, 'o', 5000, 25000, { tip: 'Sigortalı ve asansörlü nakliye için birkaç firmadan teklif alın.' }],
      ['Taşınma öncesi derin temizlik', 21, 'o', 2000, 6000],
      ['Montaj işleri: perde, korniş, avize, raf, ayna', 21, 'o', 2000, 10000, { tip: 'Usta veya montaj ekibi; perde mağazaları montajı genelde ücretli yapar.' }],
      ['Beyaz eşya ve mobilya kurulumu (yetkili servis)', 21, 'o', 0, 5000],
      ['Çeyiz serme / çeyiz yerleştirme günü', 10, 'k', 1000, 8000, { tip: 'Birçok yörede gelin tarafı çeyizi yeni eve yerleştirir ve yakınlar çeyize bakmaya gelir; ikram ve ulaşım masrafını ekleyin.' }],
      ['Çeyiz sandığı / çeyiz bohçaları', 60, 'k', 1000, 10000, { o: 1 }],
      ['Dolap ve çekmece düzenleyiciler, vakumlu hurç', 21, 'k', 1000, 5000],
      ['İlk kiler ve market alışverişi (bakliyat, yağ, baharat, kahvaltılık)', 7, 'o', 4000, 12000],
      ['Kapı önü paspası, isimlik ve kapı süsü', 14, 'o', 500, 2500],
      ['Ev hayır duası / mevlit ve komşulara ikram', -14, 'o', 2000, 15000, { o: 1 }],
      ['Yeni adresinizi aile, banka ve kargo adreslerinde güncelleyin', -7, 'o', 0, 0]
    ],

    ctekstil: [
      ['Nevresim takımları (en az 3–4 çift kişilik)', 120, 'k', 3000, 15000, { tip: 'Çeyizde ev tekstili gelenekte kız tarafındadır. Pamuk/saten içerikli, mevsimlik iki farklı kalınlık seçin.' }],
      ['Yatak örtüsü, pike ve dantelli çeyiz seti', 120, 'k', 3000, 20000],
      ['Yorganlar (yazlık + kışlık)', 120, 'k', 3000, 15000],
      ['Battaniye ve pike battaniye', 120, 'k', 1500, 6000],
      ['Uyku yastıkları (en az 4)', 120, 'k', 1500, 6000],
      ['Alez / yatak koruyucu', 90, 'k', 500, 2000],
      ['Kırlentler ve kılıfları', 90, 'k', 1000, 5000],
      ['Gecelik, sabahlık ve pijama takımları', 90, 'k', 3000, 15000],
      ['Masa örtüsü, runner ve sehpa örtüleri', 90, 'k', 2000, 15000, { o: 1 }],
      ['Misafir yatağı / yer yatağı ve takımı', 90, 'k', 2000, 8000, { o: 1 }],
      ['Askılar, saklama kutuları ve vakumlu torbalar', 60, 'k', 500, 3000]
    ],

    cmutfak: [
      ['Tencere seti (çelik veya granit)', 90, 'k', 5000, 25000],
      ['Tava seti', 90, 'k', 2000, 10000],
      ['Düdüklü tencere', 90, 'k', 2000, 6000],
      ['Yemek takımı (12 kişilik)', 90, 'k', 5000, 30000],
      ['Kahvaltı takımı', 90, 'k', 2000, 10000],
      ['Çatal-bıçak-kaşık takımı (12 kişilik)', 90, 'k', 2000, 12000],
      ['Bardak takımları (su, meşrubat, kahve)', 90, 'k', 2000, 10000],
      ['Çay takımı ve çaydanlık / çay makinesi', 90, 'k', 1500, 8000],
      ['Türk kahvesi fincan takımı ve cezve', 90, 'k', 800, 4000],
      ['Türk kahvesi makinesi', 90, 'k', 2000, 6000, { o: 1 }],
      ['Filtre kahve / espresso makinesi', 90, 'k', 3000, 30000, { o: 1 }],
      ['Kettle (su ısıtıcı)', 90, 'k', 1000, 4000],
      ['Blender / doğrayıcı seti', 90, 'k', 2000, 8000],
      ['Mikser', 90, 'k', 1000, 4000],
      ['Airfryer', 90, 'k', 3000, 10000],
      ['Tost makinesi', 90, 'k', 1500, 6000],
      ['Mikrodalga veya mini fırın', 90, 'k', 3000, 12000, { o: 1 }],
      ['Mutfak robotu', 90, 'k', 4000, 20000, { o: 1 }],
      ['Saklama kapları seti', 60, 'k', 1000, 5000],
      ['Kavanoz seti (bakliyat, turşu, reçel)', 60, 'k', 500, 3000],
      ['Baharatlık, şekerlik, tuzluk-biberlik', 60, 'k', 500, 3000],
      ['Fırın kapları (borcam, tepsi, kek kalıbı)', 60, 'k', 1000, 5000],
      ['Bıçak seti ve kesme tahtaları', 60, 'k', 1000, 5000],
      ['Servis tabakları, kek standı ve tatlı tabakları', 60, 'k', 1500, 8000],
      ['Sunum tepsileri (çay, kahve, ikram)', 60, 'k', 800, 4000],
      ['Mutfak gereçleri (kepçe, spatula, rende, süzgeç, merdane, oklava)', 60, 'k', 1000, 4000],
      ['Sürahi, demlik ve termos', 60, 'k', 500, 3000],
      ['Mutfak tekstili (önlük, kurulama bezi, fırın eldiveni)', 60, 'k', 800, 4000],
      ['Mutfak çöp kovası ve bulaşıklık', 60, 'k', 800, 4000]
    ],

    cbanyo: [
      ['Havlu setleri (banyo, el, yüz — en az 2 takım)', 90, 'k', 2000, 10000],
      ['Bornoz takımı', 90, 'k', 2000, 10000],
      ['Banyo paspas seti', 90, 'k', 500, 3000],
      ['Banyo aksesuar seti (sabunluk, diş fırçalık, çöp kovası)', 90, 'k', 800, 5000],
      ['Duş perdesi ve askılık', 90, 'k', 300, 2000],
      ['Kirli sepeti', 90, 'k', 500, 3000],
      ['Ütü veya ütü istasyonu ve ütü masası', 90, 'k', 2000, 15000],
      ['Elektrikli süpürge (dikey veya robot)', 90, 'k', 5000, 35000],
      ['Saç kurutma makinesi ve düzleştirici', 90, 'k', 1000, 8000],
      ['Banyo baskülü', 90, 'k', 500, 2000, { o: 1 }],
      ['Temizlik seti (mop, kova, fırça, faraş, bezler)', 60, 'k', 1000, 4000],
      ['Çamaşır kurutmalığı ve mandallar', 60, 'k', 800, 3000],
      ['İlk temizlik ve deterjan stoku', 30, 'k', 2000, 6000],
      ['Ev ve misafir terlikleri', 60, 'k', 500, 3000],
      ['İlk yardım çantası ve ecza dolabı', 30, 'o', 300, 1500, { o: 1 }],
      ['Alet çantası (tornavida seti, matkap, metre)', 30, 'o', 1000, 5000, { o: 1 }]
    ],

    gelin: [
      ['Gelinlik (satın alma veya kiralama)', 180, 'e', 10000, 110000, { tip: 'Gelenekte gelinliği erkek tarafı alır. Hazır gelinlikler 10–25 bin ₺, özel tasarım 100 bin ₺ üzeri; kiralamada medyan ~24.500 ₺ (Kasım 2026). KONDA\'ya göre ortalama gelinlik masrafı 45 bin ₺. Bazı mağazalar denemeden ücret alıyor; prova sayısını ve teslim tarihini sözleşmeye yazdırın.' }],
      ['Gelinlik provaları ve tadilat', 30, 'e', 0, 8000],
      ['Duvak, taç, eldiven ve kabarık iç etek', 60, 'e', 2000, 12000],
      ['Gelin ayakkabısı (+ gece için rahat yedek ayakkabı)', 60, 'e', 2000, 10000],
      ['Gelin iç çamaşırı ve korse', 30, 'k', 1000, 5000],
      ['Gelin saç ve makyajı (prova dahil)', 60, 'e', 8000, 20000, { tip: 'Freelance uzman 5–8,5 bin ₺, lüks kuaför/stüdyo 10–20 bin ₺, ünlü makyöz 30 bin ₺+. İzmir\'de 2026 ortalaması ~14 bin ₺. Prova ve eve gelme ücretlerini ayrıca sorun. Gelinlerin %95\'i profesyonel kuaför kullanıyor.' }],
      ['Gelin buketi (+ atılacak yedek buket)', 7, 'e', 2000, 8000, { tip: 'Gelin buketi ve araba süslemesi 2.000 ₺\'den başlıyor.' }],
      ['İkinci gelinlik / after party elbisesi', 60, 'e', 8000, 40000, { o: 1, tip: 'Gelinlerin %40\'ı düğünde birden fazla gelinlik giyiyor (KONDA).' }],
      ['Cilt bakımı, manikür-pedikür, epilasyon', 21, 'k', 2000, 15000],
      ['Kırmızı kuşak (gelin kemeri)', 7, 'k', 200, 1500, { tip: 'Gelin evden çıkarken babası veya erkek kardeşi tarafından bağlanır.' }],
      ['Gelin acil durum çantası (yedek makyaj, iğne-iplik, çengelli iğne, ağrı kesici, yara bandı)', 3, 'k', 300, 1500],
      ['Diş kontrolü / beyazlatma', 60, 'k', 2000, 10000, { o: 1 }]
    ],

    damat: [
      ['Damatlık / smokin', 90, 'k', 5000, 40000, { tip: 'Gelenekte damatlığı kız tarafı alır. Hazır damatlık ve smokinler çoğunlukla 5–25 bin ₺; üst segment markalar 40 bin ₺\'den başlıyor. Ayakkabı, gömlek ve papyon pakete dahil mi sorun.' }],
      ['Damat gömleği, papyon/kravat, kol düğmesi ve kemer', 60, 'k', 2000, 8000],
      ['Damat ayakkabısı', 60, 'k', 2000, 10000],
      ['Damat yaka çiçeği', 7, 'e', 300, 1500],
      ['Damat tıraşı ve berber', 2, 'e', 1500, 8000, { tip: 'Bazı yörelerde davul-zurnalı damat tıraşı yapılır.' }],
      ['Sağdıç seçimi ve görevlerinin konuşulması', 60, 'e', 0, 0],
      ['Damat cilt bakımı', 14, 'e', 1000, 4000, { o: 1 }]
    ],

    taki: [
      ['Altın fiyatını takip edin; ayar, gram ve işçiliği faturaya yazdırın', 90, 'o', 0, 0, { tip: 'Bütçe sekmesindeki gram altın fiyatını güncel tutun; altın kalemlerinin tahmini otomatik güncellenir. Kuyumcuda işçilik pazarlığı yapın, faturasız almayın.' }],
      ['Düğün takı seti (kolye, küpe, yüzük — 22 ayar)', 30, 'e', 0, 0, { g: [15, 40], tip: 'Gelenekte düğünde erkek tarafı geline takı seti takar.' }],
      ['Düğün bilezikleri (genelde 4 adet burma/hasır, 22 ayar)', 30, 'e', 0, 0, { g: [20, 60] }],
      ['Tektaş pırlanta yüzük', 60, 'e', 15000, 150000, { o: 1, tip: 'Tektaş fiyatı karat, renk ve berraklık derecesine göre çok değişir; sertifika isteyin.' }],
      ['Kız tarafının damada takacağı altın', 14, 'k', 0, 0, { g: [3.5, 14], l: 1.04, tip: 'Genellikle yarım veya tam altın; ziynet altınında işçilik payı düşüktür.' }],
      ['Takı töreni için kurdele, takı panosu ve iğneler', 3, 'o', 300, 1500],
      ['Takı töreninde takacak aile büyüklerinin listesi ve anons sırası', 7, 'o', 0, 0]
    ],

    kina: [
      ['Kına gecesinin tarihi ve yeri (ev, bahçe, salon)', 60, 'k', 0, 0, { tip: 'Kına gecesi genellikle düğünden 1–2 gün önce yapılır; organizasyon gelenekte kız tarafındadır.' }],
      ['Kına mekanı ve organizasyonu', 45, 'k', 4000, 60000, { tip: '2026 talepleri: organizasyon 4–10 bin ₺; 30 kişilik mekan 13–18 bin ₺, 200 kişilik mekan 20–120 bin ₺ (Armut).' }],
      ['Kına ikramı (çerez, şerbet, pasta veya yemek — kişi başı)', 21, 'e', 100, 800, { per: 'kina', tip: 'Gelenekte kına ve çerez erkek tarafınca getirilir.' }],
      ['Bindallı / kına kıyafeti', 45, 'e', 3000, 20000, { tip: 'Kiralama seçeneği yaygın. Gelenekte kına kıyafeti erkek tarafınca alınır.' }],
      ['Kına tacı, kırmızı duvak ve aksesuarlar', 21, 'e', 500, 3000],
      ['Kına malzemesi, kına tepsisi ve mumlar', 7, 'e', 500, 3000],
      ['Kına süsleme seti (karşılama panosu, masa, balon)', 14, 'k', 1500, 15000],
      ['Kınalık / kına hediyeliği (kişi başı)', 14, 'k', 15, 60, { per: 'kina' }],
      ['Gelin saç ve makyajı (kına)', 7, 'e', 4000, 10000],
      ['Müzik: DJ, def ekibi veya fasıl', 21, 'k', 5000, 30000],
      ['Kına fotoğraf ve video çekimi', 21, 'k', 4000, 20000, { o: 1 }],
      ['Kınayı yakacak kişi ve kına türküleri listesi', 3, 'k', 0, 0, { tip: 'Gelenekte kınayı mutlu evliliği olan bir kadın yakar. Damadın annesi gelinin avucuna altın koyar.' }],
      ['Damadın annesinin geline avuç altını', 1, 'e', 0, 0, { g: [1.75, 7], l: 1.04, tip: 'Çeyrek (1,75 g) ile tam altın (7 g) arası hesaplanır.' }],
      ['Damat kınası / erkekler eğlencesi', 7, 'e', 3000, 20000, { o: 1 }]
    ],

    dugun: [
      ['Düğün mekanları için en az 3 yazılı teklif alın', 330, 'e', 0, 0, { tip: 'Teklifleri aynı kişi sayısı ve saat için karşılaştırın: salon, masa-sandalye, ses-ışık, DJ, pasta, ikram, süre ve fazla mesai ücreti yazılı olsun.' }],
      ['Düğün mekanı: kapora ve salon paketi (salon, masa-sandalye, ses-ışık)', 300, 'e', 40000, 300000, { tip: 'Gelenekte düğün organizasyonu erkek tarafındadır. Yemeksiz salon paketleri ~40 bin ₺\'den başlıyor; İzmir paketleri 34–70 bin ₺. Hafta içi ve gündüz düğünleri daha uygun. Düğün mekanı ve ev kurma bütçenin en büyük iki kalemi.' }],
      ['Yemek / ikram (kişi başı)', 120, 'e', 150, 2500, { per: 'dugun', tip: 'Yemeksiz (pasta-meşrubat) ikram kişi başı birkaç yüz ₺; yemekli standart salonlarda 450–2.000 ₺, lüks otel ve kır mekanlarında 3.000–5.000 ₺ (2026). İzmir ilçelerinde kişi başı 100–1.350 ₺ arası.' }],
      ['İçecek paketi', 60, 'e', 100, 800, { per: 'dugun', o: 1, tip: 'Düğünlerin %19\'unda alkollü menü tercih ediliyor (KONDA).' }],
      ['Düğün pastası', 30, 'e', 3000, 25000],
      ['Müzik: orkestra veya DJ', 120, 'e', 7500, 60000, { tip: 'DJ 7.500–30.000 ₺, orkestra 15–60 bin ₺ (İstanbul talepleri, 2026). Salon paketinde DJ olup olmadığını kontrol edin.' }],
      ['Davul-zurna / yöresel müzik ekibi', 60, 'e', 5000, 25000, { o: 1 }],
      ['Dekorasyon ve çiçek (masa süsleri, gelin-damat masası, giriş)', 60, 'e', 5000, 60000],
      ['Düğün fotoğraf ve video çekimi', 180, 'e', 8000, 35000, { tip: 'Standart çekim 8 bin ₺\'den, video 10 bin ₺\'den başlıyor; albüm, klip ve drone ile 35 bin ₺\'ye çıkıyor (Kasım 2026). KONDA ortalaması 30 bin ₺. Ham dosyaların teslimini ve süresini sözleşmeye yazdırın.' }],
      ['Dış çekim', 60, 'e', 8000, 25000, { tip: 'Çiftlerin %63\'ü dış çekim yaptırıyor (KONDA).' }],
      ['Drone çekimi', 30, 'e', 3000, 15000, { o: 1 }],
      ['Düğün albümü ve klip', 30, 'e', 3000, 15000, { o: 1 }],
      ['Gelin arabası (kiralama veya süsleme)', 30, 'e', 2000, 25000],
      ['İlk dans koreografi dersi', 60, 'o', 3000, 15000, { o: 1 }],
      ['Gelin alma: davul-zurna, kapı tutma bahşişi, sandık taşıma', 1, 'e', 2000, 10000],
      ['Konfeti, maytap, sis ve ışık şov', 30, 'e', 2000, 20000, { o: 1 }],
      ['Uzaktan gelen misafirler için servis aracı', 30, 'o', 5000, 30000, { o: 1 }],
      ['Uzaktan gelen misafirlerin konaklaması', 45, 'o', 5000, 50000, { o: 1 }],
      ['Çocuk köşesi / animatör', 30, 'o', 3000, 12000, { o: 1 }],
      ['Sağdıç ve nedimelere hediye', 14, 'o', 2000, 10000, { o: 1 }],
      ['Oturma planı ve masa isimlikleri', 14, 'o', 500, 3000],
      ['Düğün günü akış planı (gelin alma, fotoğraf, giriş, nikah, ilk dans, pasta, takı)', 14, 'o', 0, 0, { id: 'dugun-dugun-gunu-akis-plani-gelin-alma-fotograf', tip: 'Saat saat bir akış yazın ve fotoğrafçı, DJ, salon yetkilisi ve nikah memuruyla paylaşın. Nikah genellikle girişten sonra, takı ve pastadan önce kıyılır; memurun saatine göre planlayın.' }],
      ['Mekan ve tedarikçilerle son teyit (saat, kişi sayısı, ödeme)', 7, 'o', 0, 0],
      ['Bahşişler (garson, şoför, davulcu)', 1, 'e', 2000, 10000]
    ],

    davetiye: [
      ['Davetli listesini kesinleştirin', 120, 'o', 0, 0, { tip: 'Davetliler sekmesinde kişileri, tarafları ve katılım durumunu tutun; sayıları tek tuşla bütçeye aktarın.' }],
      ['Save the date / dijital davetiye', 90, 'o', 0, 3000],
      ['Düğün davetiyesi baskısı (hane başı)', 60, 'e', 5, 60, { per: 'dugun', f: 0.4, tip: 'Hane başına bir davetiye için davetli sayısının ~%40\'ı hesaplanır. Basit modeller 50\'li paket 190–430 ₺ (~4–9 ₺/adet); zarflı, özel tasarım modeller 20–60 ₺/adet.' }],
      ['Davetiyelerin dağıtımı (elden, posta, kargo)', 45, 'o', 500, 5000],
      ['Nikah şekeri / düğün hediyeliği (hane başı)', 45, 'k', 15, 60, { per: 'dugun', f: 0.5, tip: '100\'lü nikah şekeri ~2.000 ₺ (~20 ₺/adet); kutulu veya magnetli modeller 50 ₺/adet ve üzeri.' }],
      ['Hediyelik ambalajı, kurdele ve isim kartları', 30, 'k', 500, 3000],
      ['Düğün web sitesi / online LCV formu', 60, 'o', 0, 2000, { o: 1 }]
    ],

    eglence: [
      ['Bekarlığa veda (gelin)', 21, 'k', 3000, 30000, { o: 1, tip: 'Genellikle arkadaşlar organize eder.' }],
      ['Bekarlığa veda (damat)', 21, 'e', 3000, 30000, { o: 1 }],
      ['Gelin hamamı', 7, 'k', 3000, 15000, { o: 1 }],
      ['After party', 0, 'o', 5000, 40000, { o: 1 }]
    ],

    balayi: [
      ['Balayı rotası ve bütçesi kararı', 180, 'o', 0, 0, { tip: 'Çiftlerin %79\'u balayına çıkıyor; bunların %66\'sı yurt içini, %30\'u yurt dışını seçiyor (KONDA).' }],
      ['Pasaport ve vize işlemleri (yurt dışıysa)', 120, 'o', 0, 25000, { o: 1, tip: 'Vize randevuları aylar önceden doluyor; pasaport harcı ve yurt dışı çıkış harcının güncel tutarını kontrol edin.' }],
      ['Uçak / ulaşım biletleri', 120, 'e', 5000, 60000],
      ['Otel veya balayı tur paketi', 120, 'e', 30000, 200000, { tip: 'Yurt dışı balayı turları kişi başı ~529–1.400 € (~28–75 bin ₺) aralığında (2026 tur listeleri). Gelenekte balayı damat tarafından karşılanır.' }],
      ['Seyahat sağlık sigortası', 30, 'e', 1000, 5000, { o: 1 }],
      ['Balayı harçlığı / döviz', 14, 'e', 10000, 80000],
      ['Balayı kıyafetleri ve valiz', 30, 'o', 3000, 20000]
    ],

    sonra: [
      ['Takıları sayıp Takı Defteri\'ne işleyin ve güvenli yere kaldırın', -1, 'o', 0, 0, { tip: 'Kim ne taktı listesi ileride karşılık vermek için de işe yarar.' }],
      ['Takılar için banka kiralık kasası veya altın hesabı', -7, 'o', 1000, 5000, { o: 1 }],
      ['Kiralık ürünlerin iadesi (gelinlik, damatlık, araç, kıyafet)', -3, 'o', 0, 0],
      ['Tedarikçilere kalan ödemeler', -3, 'o', 0, 0, { tip: 'Bütçe sekmesindeki "Kalan ödemeler" listesine bakın.' }],
      ['Teşekkür mesajları veya kartları', -14, 'o', 0, 3000],
      ['Fotoğraf ve video teslimini takip edin, yedekleyin', -45, 'o', 0, 0],
      ['Adres değişikliği (e-Devlet yerleşim yeri beyanı)', -20, 'o', 0, 0, { tip: 'Taşındıktan sonra 20 iş günü içinde adres beyanı yapılmalı.' }],
      ['Soyadı değişikliği: kimlik kartını yenileyin', -30, 'k', 0, 1000, { tip: 'Güncel ücreti nüfus müdürlüğünden kontrol edin; randevuyu e-Devlet\'ten alabilirsiniz.' }],
      ['Pasaport, ehliyet, banka, SGK ve işyeri kayıtlarını güncelleyin', -45, 'k', 0, 0],
      ['Evlilik kredisi geri ödeme planını takvime işleyin', -30, 'o', 0, 0, { o: 1 }],
      ['Ortak ev bütçesi oluşturun', -30, 'o', 0, 0],
      ['Aile ziyaretleri ve el öpme hediyeleri', -14, 'o', 2000, 10000, { o: 1 }]
    ]
  }
};
