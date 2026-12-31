# Ubuntu VDS kurulumu

Ubuntu 22.04/24.04 LTS, Node.js 24 LTS, MariaDB, Nginx ve systemd kullanılır. Uygulama yalnızca `127.0.0.1:3000` üzerinde dinler. Veritabanı dışarı açılmaz; uygulama hesabında sadece SELECT/INSERT/UPDATE/DELETE yetkileri bulunur. Derleme kullanıcısı ve uygulama kullanıcısı ayrıdır. Çalışan uygulama, salt okunur release dizinine yazamaz; yalnızca görüntü önbelleği yazılabilirdir.

## Kaynak paketi

Proje bilgisayarında `npm run package:ubuntu` çalıştırın. `dist/oyunpazari-source.tar.gz` Linux üzerinde yeniden derlenecek kaynakları içerir. `.env*`, `.local`, `node_modules`, Windows derlemesi ve test çıktıları pakete girmez. Gizli dosyaları ayrıca SSH/SFTP üzerinden aktarın; web köküne koymayın.

Windows'taki `.env.local` veritabanını taşımak için `node --env-file=.env.local scripts/export-vds-data.mjs` kullanılabilir. Bu işlem **özel** `.local/vds-import.sql` ve `.local/vds-install-input.json` oluşturur. Veritabanı yedeğinde kişisel veriler bulunabilir; dosyaları paylaşmayın. Girdi dosyasındaki `host` hedef IP/alan adıyla değiştirilmelidir. `inventoryKey` mevcut şifreleme anahtarıdır; veriler taşınırken değiştirilmez. Yalnızca boş veritabanıyla kurulumda yeni anahtar üretin.

## İlk kurulum

Root oturumunda önce mevcut servisleri ve SSH erişimini kontrol edin. Betikler mevcut `oyunpazari` veritabanının üzerine yazmayı reddeder.

1. `bootstrap.sh` betiğini çalıştırın. Paketleri ve güvenlik güncellemelerini kurar, Node.js resmi dağıtımını sağlama toplamıyla kontrol eder, servis kullanıcılarını oluşturur, SSH/80/443 erişimini açar. SSH kurallarını sıfırlamaz, root parolasını değiştirmez.
2. Kaynak paketini `/root/oyunpazari-source.tar.gz` olarak aktarın.
3. Gizli girdi dosyasını `/root/oyunpazari-install-input.json`, varsa SQL yedeğini `/root/oyunpazari-import.sql` olarak aktarın. Dosyalar root'a ait ve `600` izinli olmalıdır.
4. Kaynak paketindeki `deploy/ubuntu/install.sh` betiğini çalıştırın. Linux bağımlılıklarını kurar, derler, veritabanını hazırlar/aktarır, yeni yönetici parolası üretir, eski oturumları siler ve servisleri başlatır.
5. IP/alan adı için geçerli HTTPS sertifikası alınır. HTTP yalnızca sertifika challenge dosyalarını sunar ve sonrasında HTTPS'e yönlendirir. IP sertifikaları için Certbot 5.4+ ve `shortlived` profili kullanılır; yenileme günde iki kez kontrol edilir.
6. `systemctl status oyunpazari`, `nginx -t`, `curl -f https://IP-VEYA-ALAN-ADI/api/health` ile kontrol edin.

Girdi örneği (gerçek gizli değerleri kaynak kontrolüne koymayın):

```json
{
  "host": "SUNUCU-IP-VEYA-ALAN-ADI",
  "inventoryKey": "64_HEX_KARAKTERLIK_MEVCUT_ANAHTAR",
  "adminEmail": "admin@ornek.com",
  "restoreFile": "/root/oyunpazari-import.sql"
}
```

Boş kurulumda `restoreFile` alanını kaldırın. `/root/oyunpazari-admin.txt` yeni yönetici bilgilerini içerir. Eski geliştirme parolası VDS'ye taşınmaz. Mevcut diğer kullanıcılar ve şifreli alanlar korunur. Root SSH parolası betikler tarafından değiştirilmez; SSH anahtarı kurulup erişim doğrulandıktan sonra yönetici tarafından güçlü bir parola/anahtar politikası uygulanmalıdır.

## İşletim

- Runtime ayarları: `/etc/oyunpazari/runtime.env` (root, `600`). Systemd bunu yükler; uygulama kullanıcısı ayar dosyasını okuyamaz. Anahtar uygulama sürecinin ortamında bulunur.
- Release: `/opt/oyunpazari/current` → `/opt/oyunpazari/releases/TARIH`.
- Günlük: `journalctl -u oyunpazari -n 100 --no-pager`.
- Yeniden başlatma: `systemctl restart oyunpazari`.
- Sertifika: `systemctl list-timers oyunpazari-certbot.timer`; elle kontrol: `/opt/oyunpazari-certbot/bin/certbot renew --dry-run`.
- Yedek: `systemctl list-timers oyunpazari-backup.timer`; elle: `/usr/local/sbin/oyunpazari-backup`.
- Yedekler: `/var/backups/oyunpazari/TARIH/oyunpazari-private.tar.gz`. Veritabanı ve şifreleme anahtarını içerir; yalnızca root okuyabilir. Kopyaları şifreli, sunucu dışı depoya taşıyın. Sunucudaki dosya izinleri disk/yedek şifrelemesinin yerine geçmez. Betik otomatik yedek silmez; disk kullanımını ve saklama politikasını yönetin.
- Sistem güncellemesi sonrasında `/var/run/reboot-required` varsa planlı yeniden başlatın.
- Oturum/giriş sayaçları için periyodik bakım SQL'i: `DELETE FROM sessions WHERE expires_at<NOW(); DELETE FROM auth_attempts WHERE window_start<DATE_SUB(NOW(),INTERVAL 1 DAY);`. Kimlik erişim kayıtlarını rastgele silmeyin; işletmenin saklama politikasını uygulayın.

## Güncelleme ve geri dönüş

Yeni kaynak paketini aktarın, `bash deploy/ubuntu/update.sh /root/new-source.tar.gz` çalıştırın. Yeni release oluşturulur, önceden özel yedek alınır, şema geçişleri uygulanır. Sağlık kontrolü başarısızsa önceki uygulama release'ine dönülür. **Veritabanı geçişleri otomatik geri alınmaz.** Eski release ve özel yedekler korunur. Başarılı bir güncellemeden sonra gereksiz eski derlemeler root tarafından kontrollü biçimde arşivlenebilir.

## Alan adı eklendiğinde

DNS A kaydını VDS IP'sine yönlendirin. Yeni alan adı için `certbot certonly --webroot --webroot-path /var/www/oyunpazari-acme -d alanadiniz.com --cert-name oyunpazari-domain` ile sertifika alın. HTTP challenge için Nginx `server_name` önce yeni alan adını da kapsamalıdır. Yeni sertifika yollarını ve `server_name`/sabit proxy Host değerlerini yapılandırın, `APP_URL` değerini aynı HTTPS origin'e değiştirin; `nginx -t` sonrasında Nginx ve uygulamayı yeniden başlatın. Eski IP sertifikasını yeni alan adı sertifikasıyla karıştırmayın; otomatik yenileme ikisini de kontrol edebilir.

## Sınırlar

Kart/banka sağlayıcısı entegrasyonu ve resmî kimlik eşleştirmesi bu kurulumla eklenmez. IBAN girilene kadar satıcı ödemesi bekler; ürün teslimatı engellenmez. Üçüncü taraf güvenlik taraması veya kod incelemesi mutlak güvenlik garantisi vermez. `npm audit` düzenli tekrar edilmeli, Ubuntu ve Node.js güncel tutulmalıdır. CSP, mevcut Next.js satır içi başlatma kodları için `unsafe-inline` izni içerir; nonce tabanlı CSP bu sürümde uygulanmamıştır. Yönetici hesabında henüz ikinci faktör bulunmaz.

Kaynaklar: [Next.js self-hosting](https://nextjs.org/docs/app/guides/self-hosting), [Node.js LTS](https://nodejs.org/en/about/previous-releases), [Ubuntu UFW](https://ubuntu.com/server/docs/how-to/security/firewalls/), [Let's Encrypt IP sertifikaları](https://letsencrypt.org/2026/03/11/shorter-certs-certbot).
