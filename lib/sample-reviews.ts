import type { Listing } from "./catalog";

// Fictional product-review examples. The UI keeps the sample-content disclosure.
const productComments: Record<string, string[]> = {
  Valorant: [
    "Hesaba sorunsuz girdim, skinler görseldeki gibi çıktı.",
    "Vandal ve Phantom koleksiyonu için almıştım, beğendim.",
    "Hesabı teslim aldıktan sonra birkaç maç girdim, sorun yaşamadım.",
    "Koleksiyon beklediğim gibiydi, aldığım hesaptan memnunum.",
    "Hesapta aradığım skinler vardı, benim için yeterli oldu.",
    "Silah kaplamaları için aldım, envanter gayet güzel.",
    "Giriş bilgileri çalıştı, hesabı kontrol edip teslimatı onayladım.",
    "Skinli hesap arıyordum, bu koleksiyon hoşuma gitti.",
  ],
  "League of Legends": [
    "Kostümler ve şampiyonlar beklediğim gibi çıktı.",
    "Hesaba girdim, birkaç oyun oynadım. Şimdilik bir sorun yok.",
    "Oynadığım şampiyonların kostümleri olduğu için aldım, memnunum.",
    "Hesap seviyesi ve envanteri bana uygun geldi.",
    "Kostüm koleksiyonu güzel, hesabı severek kullanıyorum.",
    "Şampiyon havuzu yeterli, yeniden hesap kasmakla uğraşmadım.",
    "Girişte sıkıntı yaşamadım, hesap oynanmaya hazırdı.",
    "Beklediğim kostümleri hesapta buldum, ürünle ilgili sorunum yok.",
  ],
  "PUBG Mobile": [
    "Silah ve kostümler görseldeki gibi, hesaptan memnun kaldım.",
    "Hesaba giriş yaptım, koleksiyonu kontrol ettim. Eksik görmedim.",
    "Kostümler için almıştım, oyun içinde de gayet güzel duruyor.",
    "Silah koleksiyonu hoşuma gitti, aradığım tarzda bir hesap.",
    "Birkaç maç oynadım, hesapta sorunla karşılaşmadım.",
    "Envanter beklediğimden dolu çıktı, güzel hesap.",
    "Hesabın koleksiyonu beklentimi karşıladı.",
    "Giriş bilgileri sorunsuz çalıştı, hesabı kullanmaya başladım.",
  ],
  Steam: [
    "Aldığım oyunu açıp oynayabildim, sorun çıkmadı.",
    "Oyun paketi beklentimi karşıladı, memnun kaldım.",
    "Kurulumu tamamladım, oyun sorunsuz açıldı.",
    "İstediğim oyunu oynayabiliyorum, benim için yeterli.",
    "Paket içeriğinden memnunum, aradığım oyun vardı.",
    "Oyunu indirip denedim, çalışmasında bir sıkıntı yok.",
    "Ürünü kullanmaya başladım, beklediğim gibi çıktı.",
    "Oyunları denedim, aldığım paketten memnunum.",
  ],
  "Knight Online": [
    "Ürünü oyun içinde teslim aldım, beklediğim gibiydi.",
    "Oynadığım sunucuda kullanabildim, sorun çıkmadı.",
    "Aldığım ürün karakterime uygun geldi, memnunum.",
    "Teslim aldığım ürünü kontrol ettim, eksik yoktu.",
    "İhtiyacım olan üründü, oyunda işimi gördü.",
    "Ürünün özellikleri beklediğim gibi çıktı.",
    "Oyun içinde kontrol edip teslimatı onayladım.",
    "Aldığım ürünü kullanıyorum, beklentimi karşıladı.",
  ],
  Metin2: [
    "Karaktere giriş yaptım, seviye ve sunucu bilgisi doğruydu.",
    "Karakteri teslim alıp oyuna başladım, sorun yaşamadım.",
    "Başlangıç için aldım, karakter işimi gördü.",
    "Hesaba giriş sorunsuzdu, karakteri kontrol edip aldım.",
    "Seviyesi benim için yeterli, karakterden memnunum.",
    "Oynadığım sunucuda kullanıyorum, beklediğim gibi çıktı.",
    "Yeni karakter kasmak istemiyordum, bu hesap işimi gördü.",
    "Karakteri denedim, ürünle ilgili bir sıkıntı görmedim.",
  ],
  Roblox: [
    "Aldığım miktar hesabıma geçti, eksik gelmedi.",
    "Aktarım tamamlandıktan sonra bakiyemi kontrol ettim, tutar doğruydu.",
    "Paketi teslim aldım, oyun içinde kullanabildim.",
    "İhtiyacım olan miktarı aldım, sorunsuz geldi.",
    "Hesabıma geçen miktar satın aldığım paketle aynıydı.",
    "Aktarımda sorun çıkmadı, üründen memnunum.",
    "Oyun içindeki bakiyeme eklendi, kullanmaya başladım.",
    "Aldığım paketin tamamı geldi, bir eksik yok.",
  ],
  "World of Warcraft": [
    "Gold doğru sunucudaki karakterime ulaştı, miktar tamdı.",
    "Aldığım gold paketini teslim aldım, eksik çıkmadı.",
    "Karakterime aktarım tamamlandı, sorunsuz bir alışverişti.",
    "Gold geldikten sonra oyun içinde kullandım, sorun olmadı.",
    "İhtiyacım olan miktardı, tamamı teslim edildi.",
    "Gold miktarını kontrol ettim, satın aldığım paketle aynı.",
    "Sunucumda teslim aldım, üründen memnunum.",
    "Aktarılan gold hesabımda görünüyor, bir eksik yok.",
  ],
  Discord: [
    "Hesaba giriş yaptım, e-posta ve şifreyi değiştirebildim.",
    "Hesabın oluşturulma yılı beklediğim gibiydi.",
    "Giriş bilgileri çalıştı, hesabı kendi üzerime aldım.",
    "E-postayı değiştirip iki adımlı doğrulamayı açtım, sorun çıkmadı.",
    "Hesabı teslim aldıktan sonra kontrol ettim, beklediğim gibi çıktı.",
    "Şifre değişikliğini yaptım, hesabı kullanmaya başladım.",
    "Eski tarihli hesap arıyordum, aldığım üründen memnunum.",
    "Hesaba sorunsuz eriştim, devir işlemini tamamladım.",
  ],
};
const codeComments = [
  "Kodu etkinleştirdim, oyun kütüphaneme eklendi.",
  "Anahtar sorunsuz çalıştı, oyunu indirip denedim.",
  "Kod kullanılmamıştı, ilk denemede etkinleşti.",
  "Oyunu hesabıma ekledim, şu an oynayabiliyorum.",
  "Aktivasyonda hata almadım, ürün çalışıyor.",
  "Anahtarı kullandım, oyun hesabımda görünüyor.",
  "Kod çalıştı, kurulumdan sonra oyunu açabildim.",
  "Teslim aldığım anahtarla oyunu etkinleştirebildim.",
];
const accountComments = [
  "Hesaba giriş yaptım, bilgileri kontrol ettim. Sorun yok.",
  "Hesabı kullanmaya başladım, beklediğim gibi çıktı.",
  "Giriş bilgilerinde sıkıntı çıkmadı, üründen memnunum.",
  "Hesabı teslim alıp denedim, kullanabiliyorum.",
  "Satın aldığım hesap ihtiyaçlarımı karşıladı.",
  "Hesap çalışıyor, teslim aldıktan sonra kontrol ettim.",
  "Ürünü birkaç kez kullandım, şimdiye kadar sorun olmadı.",
  "Hesabın içeriği beklentime uydu, memnun kaldım.",
];
const endings = [
  "Teslimat da sorunsuzdu.",
  "Satıcıya teşekkürler.",
  "Aldığıma memnunum.",
  "Biraz bekledim ama ürünle ilgili sıkıntı yok.",
  "Fiyatına göre beklentimi karşıladı.",
  "Benim işimi gördü.",
  "Ürünü kontrol edip teslimatı onayladım.",
  "Soruma satıcı yardımcı oldu.",
  "Tekrar ihtiyaç olursa bakarım.",
  "Bir arkadaşım için de almayı düşünüyorum.",
  "Eksiksiz teslim aldım.",
];
const initials = "ABCD EFGH KLMN PRST UVYZ".replaceAll(" ", "");

export function sampleReviewsFor(listing: Listing) {
  // Only the original, explicitly seeded catalog may have sample content.
  // Never infer eligibility from a new listing's numeric ID or review count.
  if (
    !listing.managed ||
    !Number.isInteger(listing.catalogId) ||
    listing.catalogId! < 1 ||
    listing.catalogId! > 63
  )
    return [];
  const seed = Math.abs(listing.catalogId ?? listing.id);
  const isCode = listing.kind === "E-Pin";
  const isCurrency = listing.kind === "Oyun Parası";
  const isWowCharacter =
    listing.game === "World of Warcraft" &&
    /paladin|karakter|level|hesap/i.test(listing.title);
  const isKnightItem =
    listing.game === "Knight Online" &&
    /ring|yüzük|item/i.test(listing.title) &&
    !/karakter|hesap|mage|warrior|rogue/i.test(listing.title);
  const comments = isCode
    ? codeComments
    : productComments[listing.game] || accountComments;
  // Currency listings always discuss the purchased currency. Account listings
  // never receive code-activation or currency-transfer comments.
  const primary =
    listing.game === "World of Warcraft" && (!isCurrency || isWowCharacter)
      ? accountComments
      : comments;
  const secondary = isWowCharacter
    ? accountComments
    : isCode || isCurrency || isKnightItem
      ? primary
      : accountComments;
  return Array.from(
    { length: Math.min(5, Math.max(0, listing.reviewCount || 0)) },
    (_, index) => {
      const offset = seed + index * 17;
      const pool = index % 2 === 0 ? primary : secondary;
      const ending = endings[Math.floor(offset / pool.length) % endings.length];
      return {
        id: `${seed}-${index}`,
        name: `${initials[(seed + index * 3) % initials.length]}*** ${initials[(seed * 3 + index * 7) % initials.length]}***`,
        text: `${pool[offset % pool.length]} ${ending}`,
        stars: ending.startsWith("Biraz bekledim") ? 4 : 5,
      };
    },
  );
}
