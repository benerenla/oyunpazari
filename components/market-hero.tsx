"use client";
import Image from "next/image";
import {
  ArrowRight,
  CheckCheck,
  Headphones,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserRound,
  Wallet,
} from "lucide-react";
const covers = [
  {
    game: "Roblox",
    theme: "roblox",
    label: "ROBLOX",
    detail: "Yeni dünyaları keşfet",
  },
  {
    game: "Steam",
    theme: "steam",
    label: "STEAM",
    detail: "Kütüphaneni genişlet",
  },
  {
    game: "Valorant",
    theme: "valorant",
    label: "VALORANT",
    detail: "Bir sonraki raunda hazır ol",
  },
  {
    game: "League of Legends",
    theme: "lol",
    label: "LEAGUE OF LEGENDS",
    detail: "Vadi seni bekliyor",
  },
  {
    game: "PUBG Mobile",
    theme: "pubg",
    label: "PUBG MOBILE",
    detail: "Mücadeleye katıl",
  },
];
export default function MarketHero({
  query,
  onQuery,
  onSearch,
  onGame,
  onJoin,
  hasUser,
}: {
  query: string;
  onQuery: (value: string) => void;
  onSearch: () => void;
  onGame: (game: string) => void;
  onJoin: () => void;
  hasUser: boolean;
}) {
  return (
    <>
      <section className="market-hero">
        <div className="market-hero-copy">
          <span className="market-hero-eyebrow">
            <Sparkles size={13} />
            SENİN OYUNUN. SENİN PAZARIN.
          </span>
          <h1>
            Oyununu bul.
            <br />
            <em>Bir sonraki seviyeye geç.</em>
          </h1>
          <p>
            Oyun hesabı, e-pin veya oyun parası. <br />
            Aradığın ürünü bul, karşılaştır; kendi ilanını oyuncularla buluştur.
          </p>
          <form
            className="market-hero-search"
            onSubmit={(e) => {
              e.preventDefault();
              onSearch();
            }}
          >
            <Search size={20} />
            <input
              aria-label="Ana sayfada oyun ve ilan ara"
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder="Örn: Valorant hesap, Steam kod, Metin2"
            />
            <button type="submit" aria-label="Ürünleri keşfet">
              <ArrowRight size={21} />
            </button>
          </form>
          <div className="market-popular">
            <span>
              <TrendingUp size={13} />
              Popüler aramalar
            </span>
            <div>
              {["Valorant", "Roblox", "Steam", "Metin2", "PUBG Mobile"].map(
                (game) => (
                  <button onClick={() => onGame(game)} key={game}>
                    {game}
                  </button>
                ),
              )}
            </div>
          </div>
        </div>
        <div className="market-hero-cards" aria-label="Öne çıkan oyunlar">
          {covers.map((cover, index) => (
            <button
              className={`floating-game floating-game-${index + 1} ${cover.theme}`}
              key={cover.game}
              onClick={() => onGame(cover.game)}
              aria-label={`${cover.game} ilanlarını keşfet`}
            >
              <Image
                src={`/images/games/${cover.theme}.png`}
                alt=""
                fill
                sizes="(max-width: 600px) 100px, 180px"
                priority={index < 3}
              />
              <span className="floating-game-shade" />
              <span className="floating-game-caption">
                <small>{cover.detail}</small>
                <b>{cover.label}</b>
                <ArrowRight size={14} />
              </span>
            </button>
          ))}
        </div>
        <span className="market-hero-orb orb-a" />
        <span className="market-hero-orb orb-b" />
      </section>
      <section className="market-assurances">
        <div>
          <Headphones size={20} />
          <span>
            <b>Yardım merkezi</b>
            <small>Adım adım alışveriş rehberi</small>
          </span>
        </div>
        <div>
          <Wallet size={20} />
          <span>
            <b>Bakiyeyle alışveriş</b>
            <small>Hesabından kolay takip</small>
          </span>
        </div>
        <div>
          <CheckCheck size={20} />
          <span>
            <b>İki taraflı onay</b>
            <small>Satıcı ve müşteri onayı</small>
          </span>
        </div>
        <div>
          <ShieldCheck size={20} />
          <span>
            <b>Kontrollü ilanlar</b>
            <small>Yönetici onayından geçer</small>
          </span>
        </div>
        <button onClick={onJoin}>
          <UserRound size={21} />
          <span>
            <b>{hasUser ? "Hesabına göz at" : "OyunPazarı’na hemen katıl"}</b>
            <small>
              {hasUser ? "SİPARİŞLERİN VE SATIŞLARIN" : "HESAP AÇMAK ÜCRETSİZ"}
            </small>
          </span>
          <ArrowRight size={19} />
        </button>
      </section>
    </>
  );
}
