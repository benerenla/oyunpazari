# Güvenlik incelemesi — 30 Aralık 2026

İnceleme kapsamı uygulama kodu, bağımlılıklar, yerel entegrasyon testleri ve Ubuntu dağıtım yapılandırmasıdır. Bu kayıt bir bağımsız penetrasyon testi veya açık bulunmadığı garantisi değildir.

## Bulunan ve düzeltilen noktalar

- İstek boyutu yalnızca Content-Length başlığıyla kontrol ediliyordu. Akış okunurken de 20.000 bayt sınırı uygulanıyor; chunked aktarım sınırı aşamıyor. Geçersiz JSON 400, desteklenmeyen içerik türü 415 alıyor.
- bcrypt sınırı karakter sayısıyla kontrol ediliyordu. Artık UTF-8 72 bayt sınırı kontrol ediliyor; uzun çok baytlı parolalar sessizce kısaltılmıyor.
- E-posta başına giriş sayacına ek olarak, güvenilen Nginx arkasında IP başına giriş/kayıt sayacı uygulandı. Nginx dışarıdan gelen X-Real-IP/X-Forwarded-For değerlerini üzerine yazar; uygulama portu loopback ile sınırlıdır.
- API yanıtları önbelleğe alınmaz. Frame, MIME, referrer ve tarayıcı izin başlıkları eklendi. Üretimde CSP uygulanır.
- Yeni oturum açıldığında tarayıcının önceki oturumu iptal edilir; oturum çerezleri HttpOnly/Secure/SameSite kullanır. VDS aktarımında geliştirme oturumları temizlenir.

## Kontroller

- `npm audit --json`: 110 bağımlılık için raporlanan bilinen açık sayısı 0. Bu sonuç kullanılan kayıt deposunun o andaki veri tabanına bağlıdır.
- `npm run build` ve `npm run test:smoke` geçti.
- Yetki, Origin kontrolü, sipariş tekrarları, bakiyeler, son stokta eşzamanlı satın alma, özel teslimat erişimi, kimlik/banka şifreli saklama ve maskeleme, yönetici erişim kaydı, IBAN'sız teslimat ve sonradan ödeme kuyruğuna geçiş testleri geçti.
- Ubuntu betikleri Bash sözdizimi kontrolünden geçirildi. Kaynak paketi gizli yerel ayarları veya Windows bağımlılıklarını içermez.

## Üretim sınırları

- CSP, Next.js başlatma kodları için satır içi script izni kullanıyor. Nonce tabanlı CSP ve yönetici MFA gelecekte güçlendirilebilir.
- Kimlik formu resmî nüfus kaydı doğrulaması yapmaz. Yönetici onayı, resmî doğrulama değildir.
- Banka transferi uygulama tarafından gönderilmez; yönetici haricen yapılan transferi kaydeder.
- Şifreleme anahtarı, yedekler ve root erişimi sunucu sahibi tarafından korunmalıdır. Root parolasının sohbet içinde paylaşılmış olması nedeniyle değiştirilmesi önerilir.
