# OyunPazarı

Next.js App Router, TypeScript ve MySQL/MariaDB tabanlı dijital ürün pazaryeri başlangıç sürümü.

Ubuntu VDS kurulumu ve güncelleme yönergesi: [deploy/ubuntu/README.md](deploy/ubuntu/README.md). Güvenlik inceleme kaydı: [docs/security-review.md](docs/security-review.md).

## Çalıştırma

Pazaryeri görünümü koyu lacivert arka plan, mor vurgular, üç katmanlı üst menü, geniş arama alanı, oyun kartları ve masaüstünde altılı ilan dizilimi kullanır. Üst sağdaki güneş/ay düğmesi açık/koyu temayı değiştirir; tercih tarayıcıda saklanır. Poppins yazı tipi ve oyun görselleri yerel dosyalardan yüklenir. Kategoriler menüsü ve ana sayfadaki popüler oyunlar, ilan filtresine bağlıdır. Yönetim paneli ayrı görünümünü korur.

Node.js 20.9 veya üzeri gerekir. PowerShell'de npm.ps1 engelliyse `npm.cmd` kullanın.

```powershell
npm.cmd install
npm.cmd run dev
```

http://127.0.0.1:3000 adresini açın. Yönetim paneli http://127.0.0.1:3000/admin adresindedir. MySQL yapılandırılmadığında ana sayfa satıcı kaydı bekleyen hazırlık ilanlarıyla açılır.

Bu bilgisayarda `.env.local` ve `.local/mysql` altında ayrı yerel MySQL hazırlandı; port 3307 kullanılır. Yerel yönetici giriş bilgileri `.local/yonetici-giris.txt` içindedir. Bilgisayar yeniden açıldığında veritabanını `powershell -ExecutionPolicy Bypass -File scripts/start-local-db.ps1` ile, ardından uygulamayı `npm.cmd run dev` ile başlatın. Mevcut XAMPP verileri değiştirilmez.

## XAMPP / MySQL

1. XAMPP kontrol panelinde MySQL'i başlatın. Next.js için Apache gerekmez.
2. `.env.example` dosyasını `.env.local` olarak kopyalayın. DB bilgilerinizi, yönetici e-postanızı ve en az 12 karakterli güçlü yönetici parolanızı girin. `INVENTORY_KEY` için `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` ile anahtar üretin. Bu anahtarı veritabanı yedeğiyle birlikte güvenli saklayın; kaybolursa teslimat içerikleri açılamaz. Anahtar değişimi mevcut stokları yeniden şifrelemez.
3. `npm.cmd run db:setup` çalıştırın. Veritabanı, tablolar ve ilk yönetici oluşturulur. Mevcut kullanıcıların parolaları ve rolleri değiştirilmez.
4. `npm.cmd run db:activate` çalıştırın. Katalogdaki mağazalar giriş yapılamayan dahili kimliklerle oluşturulur; satıcıların üye olması gerekmez. İlanlar siparişe açılır. Tekrar çalıştırmak stok, yayın durumu ve teslimat ayarlarını sıfırlamaz; gerçek kullanıcılara atanmış ilanlara dokunmaz.
5. Next.js'i yeniden başlatın. `/admin` üzerinden giriş yapın. İlan onayları, kullanıcı bakiyeleri ve teslimat stoğu bu panelden yönetilir.

Veritabanı şeması `database/schema.sql` içindedir; phpMyAdmin ile de içe aktarılabilir. Bu yöntem tabloları oluşturur, yönetici oluşturmaz; bunun için kurulum betiğini çalıştırın. Plesk kullanıcınızın CREATE DATABASE izni yoksa veritabanını panelden oluşturup şemayı içe aktarın ve yöneticiyi kurulum betiğiyle oluşturun. Kurulum betiği mevcut veritabanını kullanabilir.

XAMPP, MySQL ve phpMyAdmin sağlar. Next.js PHP uygulaması değildir; kaynakları htdocs'a kopyalamak uygulamayı çalıştırmaz. Node.js süreci ayrıca çalışmalıdır.

## Plesk

Node.js desteği bulunan bir hosting gerekir. Plesk'te MySQL veritabanı ve ayrı veritabanı kullanıcısı oluşturun, şemayı içe aktarın. Ortam değişkenlerini Node.js paneline ekleyin (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`).

```text
npm ci
npm run build
```

Next.js `output: standalone` çıktısı üretir. `.next/standalone` içeriğini uygulama köküne, `.next/static` klasörünü uygulama kökündeki `.next/static` dizinine kopyalayın; varsa `public` klasörünü de kopyalayın. Panelde uygulama kökünü bu dizin ve başlangıç dosyasını `server.js` olarak ayarlayın. `NODE_ENV=production`, `HOSTNAME=0.0.0.0`, `APP_URL=https://alanadiniz.com` (sonunda / olmadan) ve hostingin sağladığı `PORT` değerini kullanın. Alternatif olarak `npm run start` çalıştıran Node.js servisine alan adından reverse proxy yapılandırın. Plesk planının Node.js/Passenger desteğine göre ayarlar değişebilir. HTTPS zorunludur; üretim oturum çerezi Secure kullanır. APP_URL, reverse proxy arkasında yazma isteklerinin dış adresle doğrulanmasını sağlar.

## Mevcut özellikler

### SMS olmadan kimlik başvurusu

**Hesabım → Kimlik doğrulama** bölümünde TCKN, ad, soyad ve doğum tarihi istenir. Telefon numarası, SMS kodu, kimlik fotoğrafı veya adres toplanmaz. Bilgilendirme kutusu işaretlenmeden başvuru kaydedilmez. Yeni tabloları mevcut kurulumda `npm.cmd run db:identity` ile oluşturun; yeni kurulumda `db:setup` tabloları da hazırlar.

Alanlar `INVENTORY_KEY` ile şifreli saklanır. Normal hesap yanıtında yalnızca durum, maskeli TCKN ve inceleme notu bulunur. Tam kimlik verileri yalnızca yöneticinin **Kimlik başvuruları → Başvuruyu incele** işlemiyle açılır ve erişim kaydedilir. Bilgiler tarayıcı yerel depolamasına yazılmaz. Anahtar kaybı bu kayıtların da okunamamasına yol açar.

Bu özellik resmî nüfus kaydı/KPS/MERNİS entegrasyonu değildir. TCKN için yalnızca 11 hane biçim kontrolü, doğum tarihi için gerçek takvim tarihi ve gelecek tarih kontrolü uygulanır. Kaydetmek otomatik onay vermez. Yönetici onayı resmî kimlik doğrulaması olarak gösterilmez. Kullanıcı bilgilerini güncellerse önceki karar sıfırlanır; eski sürüm üzerindeki yönetici kararı yeni bilgileri onaylayamaz. Kendi başvurusunu onaylama engellenir. Bu sürüm kimlik başvurusunu alışveriş için zorunlu tutmaz.

`identity_checks` şifreli başvuruyu, `identity_audit` gönderme/erişim/inceleme olaylarını tutar. Tam TCKN, ad, soyad veya doğum tarihi erişim kaydına eklenmez. `scripts/identity-checks.mjs` sentetik bilgilerle ayrı test veritabanında doğrulama, yetki, şifreli saklama, maskeleme ve sürüm kontrollerini sınar.

- Mobil uyumlu Türkçe vitrin, oyun ve ürün türü filtreleri, arama ve fiyat sıralaması.
- Tarayıcıda saklanan favoriler, ürün detayları.
- Parola özetleme, veritabanında süreli oturumlar, HTTP-only çerez, çıkış.
- Kullanıcıların ilan göndermesi, yönetici onayı/reddi, hesapta ilan takibi.
- Sipariş talebi oluşturma ve listeleme. Kendi ilanını sipariş etme ve tekrarlı bekleyen talepler engellenir.
- Parametreli SQL, sunucu tarafında doğrulama ve yazma isteklerinde Origin kontrolü.
- Yönetici panelinden açıklamalı bakiye ekleme, kullanıcı bakiyesi ve hareket geçmişi.
- Şifreli teslimat metni/kod kasası, bakiyeyle satın alma, satıcı ve müşteri onayları, bekleyen satış tutarı ve 16 saatlik IBAN ödeme kuyruğu.
- Üyelik gerektirmeyen yönetilen mağazalar, ürün özellikleri ve açıklama/değerlendirme/güvenli alışveriş/soru-cevap sekmeleri.
- Tarayıcıda saklanan sepet ve gerçek sipariş talebi oluşturan ödeme özeti. Önizleme akışı kaldırıldı.

## Bakiye ve otomatik teslimat

`/admin` → **Kullanıcılar & bakiye** bölümünden kullanıcı, TL tutarı ve işlem açıklaması girerek bakiye ekleyin. İşlem geçmişi silinmeden kaydedilir. Yönetici yüklemesi banka tahsilatı yapmaz; kontrol edilmiş ödemeyi veya başka yetkili yüklemeyi kaydeder.

Satıcı, ilan oluştururken **Özel teslimat metni** girebilir; mevcut ilanı için **Hesabım → İlanlarım** bölümünden metni ekleyebilir veya değiştirebilir. Metin herkese açık açıklamada görünmez. Her yeni alıcıya aynı metin gönderilir. Tek kullanımlık kodlar için yönetici **Otomatik teslimat** bölümünde her satıra ayrı bir kod yükleyebilir; kod stoğu varsa önce bu stok kullanılır. İçerikler AES-256-GCM ile şifrelenir. Siparişe metnin o andaki şifreli kopyası alınır; sonraki değişiklikler önceki alıcıları etkilemez.

Satıcının IBAN’ı olmadan da satın alma, otomatik teslimat, satıcı teslim onayı ve müşteri onayı yapılabilir. Yalnızca satıcıya ödeme banka bilgileri eklenene kadar bekletilir. Satıcı **Hesabım → IBAN bilgilerim** üzerinden TR IBAN ve hesap sahibi adını kaydeder. IBAN'ın biçim ve kontrol basamakları denetlenir; hesap sahipliği veya bankada hesabın varlığı doğrulanmaz. IBAN şifreli saklanır. Mevcut veritabanını `npm.cmd run db:payouts` ile güncelleyin; yeni kurulumda `db:setup` aynı şemayı hazırlar.

1. Müşteri video kaydını kendi cihazında başlatır ve **Kaydı başlattım** kutusunu işaretler. Satın alma API'si de bu beyanı zorunlu tutar. Site video kaydı başlatmaz, doğrulamaz veya yüklemez; beyanın zamanı kaydedilir.
2. Satın almada bakiye düşümü, stok azalması, teslimat metninin alıcıya açılması ve tutarın beklemeye alınması tek MySQL işlemi içinde tamamlanır. Satış bedeli satıcının harcanabilir bakiyesine eklenmez. Yetersiz bakiyede tüm işlem geri alınır.
3. Satıcı **Hesabım → Satışlarım → Teslim ettim** seçeneğini kullanır. IBAN varsa **16 saatlik süre bu anda başlar**. IBAN yoksa ödeme kaydı `awaiting_bank` durumunda oluşur; banka bilgileri ve son ödeme zamanı boş bırakılır, süre işlemez. Teslimat engellenmez.
4. Müşteri ürünü kontrol edip **Siparişlerim → Teslimatı onayla** seçeneğini kullanır. Satıcı onayından önce müşteri onayı verilemez; IBAN eksikliği müşteri onayını engellemez. Satıcı IBAN eklediğinde banka bilgisi bekleyen satışların ödeme kayıtlarına IBAN ve hesap sahibi bilgisi kopyalanır, 16 saatlik süre başlar. Müşteri onayı da varsa kayıt `queued`, yoksa `awaiting_buyer` durumuna geçer. Önceden banka bilgisi alınmış kayıtların IBAN’ı ve süresi değişmez. Sorunlu veya iade edilmiş satışlar IBAN eklenince yeniden açılmaz.
5. Yönetici **IBAN ödemeleri** bölümünden son ödeme zamanını, kalan süreyi ve geciken kayıtları izler. Müşteri geç onay verirse süre aşımı gösterilir; süre dolması kendiliğinden para göndermez veya müşteri onayı yerine geçmez.

**Gerçek banka/ödeme sağlayıcısı bağlantısı henüz yoktur.** Yönetici haricen yaptığı transferi gerçek banka işlem/dekont referansı ve transferi tamamladım kutusuyla kaydeder. Bu düğme bankaya para göndermez. Müşteri onayı olmadan transfer kaydı tamamlanamaz; aynı banka referansı iki ödeme için kullanılamaz. Komisyon bu sürümde sıfırdır. İşlem anahtarları tekrarlı isteklerde çift bakiye yükleme ve çift satın almayı engeller.

Müşteri onay vermeden sorun bildirirse satıcı ödeme kaydı durdurulur. Yönetici **Sipariş & onaylar** bölümünde gerekçeli platform bakiyesi iadesi yapabilir. İade tek kez uygulanır; açığa çıkan içerik tekrar stoğa dönmez. Banka transferi kaydedilmiş sipariş bu yolla iade edilemez. Bankadan gönderim, bankadan iade ve uyuşmazlığı satıcı lehine sonuçlandırma için sağlayıcı entegrasyonu/ek süreç gerekir.

Alıcı metni **Hesabım → Siparişlerim** bölümünde görür. Teslimat API yanıtı yalnızca satın alan kullanıcıya verilir; yönetici stok listesi ve satıcı satış listesi içerikleri açığa çıkarmaz. Otomatik teslimatı açık olmayan ilanlar ödeme almayan sipariş talebi akışını kullanır. Önceki sürümde tamamlanmış siparişlerin geçmiş bakiyeleri değiştirilmez; yeni iki onaylı akış yeni satın almalara uygulanır.

Katalogdaki mağazalar `npm.cmd run db:activate` ile üyelik gerektirmeden siparişe açılır. Dahili mağaza kimlikleri oturum açamaz. Fotoğraflar `public/images/listings`, kaynak kayıtları `sources.json`, katalog verileri `database/prepared-listings.json` içindedir. Görseller yerel dosyalardan sunulur. Dış platformun kullanıcı hesapları veya satış geçmişi taşınmaz. Yönetilen mağazalara gerçek teslimat içeriği eklenmedikçe siparişler ödeme alınmayan `payment_pending` talepleridir; otomatik teslimat iddiası gösterilmez.

## Henüz etkin olmayanlar

Kartla ödeme, otomatik havale eşleştirme ve IBAN'a otomatik banka transferi, banka iadesi, komisyon, satıcı doğrulama, resim yükleme, mesajlaşma, e-posta doğrulama ve parola sıfırlama henüz uygulanmadı. Hukuki metinler işletme bilgileriyle tamamlanacak taslaklardır. Plesk'e geçerken `INVENTORY_KEY` ortam değişkenini de ekleyin; yerel `.env.local`, `.local` ve yönetici giriş dosyasını sunucuya taşımayın.

## Doğrulama

```powershell
npm.cmd run typecheck
npm.cmd run build
```

Veritabanı bağlantısı olmadan katalog görüntülenebilir; sipariş kaydı MySQL gerektirir. Kurulum mevcut kullanıcı parolalarını değiştirmez. Eski şemaya `image` ve `auto_delivery` alanları eklenir.

## Mağazalar ve ilan detayları

Profil fotoğrafları mevcut katalog mağazası kayıtlarına bağlanır. Yeni bir hesap aynı görünen adı seçse bile başka mağazanın fotoğrafını otomatik devralmaz.

Satıcı adlarının yanındaki profil fotoğrafları `database/seller-profiles.json` eşleştirmesinden alınır; görseller `public/images/avatars` altında yerel sunulur. `node scripts/import-seller-avatars.mjs` yalnızca kullanıcı adı birebir eşleşen herkese açık profil avatarlarını indirir. Yeni/eski profil bağlantıları desteklenir. Eşleşmeyen hesaplarda veya yüklenemeyen resimlerde baş harfli avatar kalır; başka bir satıcının fotoğrafı atanmaz. Ayrıntılı ithalat sonucu `docs/avatar-import.json` içindedir. Bu fotoğraf eşleştirmesi kimlik doğrulaması veya hesap sahipliği ispatı değildir.

Katalogda Discord dahil 9 kategoride 63 ilan bulunur. Görselde mağaza markası açıkça görülen ilanlarda satıcı adı bu marka ile eşleştirilmiştir. `zeushoop` mağazası için 2016 Discord hesabı 399,90 TL olarak eklenmiştir. Kaynaklar `public/images/listings/sources.json`, katalog kayıtları `database/prepared-listings.json` içindedir. Ürün açıklamaları OyunPazarı akışına göre yazılmıştır. Dış platformun müşteri yorumları ve satıcı başarı sayıları kopyalanmaz.

İlk 24 ilan gösterilir; **Daha fazla ilan göster** ile devamı yüklenir. Arama, oyun/tür filtresi, sıralama ve favoriler tüm katalogda çalışır. Detay ekranında açıklama, ürün özellikleri, değerlendirmeler, güvenli alışveriş adımları ve açılır soru-cevap bölümleri bulunur. Katalog ilanlarında 3 veya 5 yorum gösterilir ve bunların gerçek müşteri yorumu olmadığı açıkça belirtilir. Gerçek kullanıcı ilanlarına örnek yorum eklenmez.

**Sepete Ekle** ürünü tarayıcıda saklar; tekrar eklemek çoğaltmaz. **Hemen Satın Al** ve kartlardaki **Satın al** sipariş özetini açar. Alıcının hesabına giriş yapması gerekir; girişten sonra aynı siparişe dönülür. Otomatik teslimatı olmayan ürünlerde **Siparişi oluştur** gerçek sipariş talebi kaydeder, para çekmez ve stok ayırmaz. Gerçek kod/teslimat metni tanımlı ürünler mevcut bakiyeyle satın alma, video beyanı ve iki taraflı onay akışını kullanır. Harici kart ödemesi veya banka bağlantısı eklenmemiştir.

`scripts/prepare-storefront.mjs` katalog isimlerini, açıklamaları, özellikleri ve başlangıç fiyatlarını düzenler. Özel fiyat düzenlemelerini geri almamak için bu betiği her açılışta çalıştırmayın. `npm run db:activate` katalogdaki fiyatları yalnızca yönetilen mağaza ilanlarına uygular; stokları veya durumları sıfırlamaz.

Otomatik API ve Chrome kontrolleri için `scripts/smoke.mjs` ve `scripts/fulfillment-checks.mjs` bulunur. Ayrı bir test veritabanı kullanın: `.env.example` içeriğinden `.local/test.env` oluşturun, test veritabanı, yönetici ve `INVENTORY_KEY` bilgilerini girin, `node --env-file=.local/test.env scripts/setup.mjs` çalıştırın. Ardından `npm run build` ve `npm run test:smoke` çalıştırın. Yerel Google Chrome ve boş 3100 portu gerekir. Testler bu veritabanında kullanıcı, ilan ve test bakiyesi oluşturur; üretim veritabanı kullanmayın. Banka kaydı testleri gerçek transfer yapmaz; sentetik IBAN ve TEST referansları kullanılır. Kontroller video beyanı, yetki sınırları, bakiye işlem tekrarları, şifreli metin kopyası, iki taraflı onay, 16 saatlik başlangıç, IBAN kopyası, ödeme tekrarı, sorun bildirimi ve iade, yetersiz bakiye, eşzamanlı satın alma ve teslimat gizliliğini kapsar. Masaüstü/mobil ekran görüntüleri `test-results` dizinine kaydedilir.
