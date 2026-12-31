"use client";
import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import AccountCenter from "./account-center";
import AuthForm from "./auth-form";
import SellerAvatar from "./seller-avatar";
import ListingDetail from "./listing-detail";
import ListingCheckout from "./listing-checkout";
import MarketHero from "./market-hero";
import { useRouter } from "next/navigation";
import {
  ArrowDownUp,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Gamepad2,
  Headphones,
  Heart,
  LayoutGrid,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Ticket,
  UserRound,
  Wallet,
  X,
  Zap,
  Sun,
  Moon,
  Store,
} from "lucide-react";
import { demoListings, games, kinds, money, type Listing } from "@/lib/catalog";
type User = {
  id: number;
  name: string;
  email: string;
  role: string;
  balance_cents?: number;
};
const shortNames = [
  "VALORANT",
  "LEAGUE OF\nLEGENDS",
  "PUBG\nMOBILE",
  "STEAM",
  "KNIGHT\nONLINE",
  "METİN2",
  "ROBLOX",
  "WORLD OF\nWARCRAFT",
  "DISCORD",
];
export default function Marketplace({
  initialListings,
  demo,
}: {
  initialListings: Listing[];
  demo: boolean;
}) {
  const router = useRouter();
  const [cart, setCart] = useState<number[]>([]);
  const [resumeCheckout, setResumeCheckout] = useState(false);
  const [purchaseKey, setPurchaseKey] = useState("");
  const [query, setQuery] = useState("");
  const [game, setGame] = useState("");
  const [kind, setKind] = useState("");
  const [sort, setSort] = useState("newest");
  const [favorites, setFavorites] = useState<number[]>([]);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [visibleCount, setVisibleCount] = useState(24);
  const [user, setUser] = useState<User | null>(null);
  const [modal, setModal] = useState<string | null>(null);
  const [selected, setSelected] = useState<Listing | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState("dark");
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  useEffect(() => {
    fetch("/api/market")
      .then((r) => r.json())
      .then((d) => setUser(d.user || null))
      .catch(() => {});
    try {
      setFavorites(JSON.parse(localStorage.getItem("op-favorites") || "[]"));
      const storedCart = JSON.parse(localStorage.getItem("op-cart") || "[]");
      if (Array.isArray(storedCart))
        setCart(storedCart.filter((id: unknown) => Number.isSafeInteger(id)));
      setTheme(localStorage.getItem("op-theme") === "light" ? "light" : "dark");
    } catch {}
  }, []);
  useEffect(() => {
    if (!categoryMenuOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCategoryMenuOpen(false);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [categoryMenuOpen]);
  const filtered = useMemo(() => {
    const result = initialListings.filter(
      (l) =>
        (!game || l.game === game) &&
        (!kind || l.kind === kind) &&
        (!onlyFavorites || favorites.includes(l.id)) &&
        `${l.title} ${l.game} ${l.seller}`
          .toLocaleLowerCase("tr")
          .includes(query.toLocaleLowerCase("tr")),
    );
    return sort === "low"
      ? result.sort((a, b) => a.price - b.price)
      : sort === "high"
        ? result.sort((a, b) => b.price - a.price)
        : result.sort((a, b) => {
            const aTime = a.created_at
              ? new Date(a.created_at).getTime() || 0
              : 0;
            const bTime = b.created_at
              ? new Date(b.created_at).getTime() || 0
              : 0;
            return bTime - aTime || b.id - a.id;
          });
  }, [initialListings, game, kind, query, sort, onlyFavorites, favorites]);
  useEffect(() => {
    setVisibleCount(24);
  }, [query, game, kind, sort, onlyFavorites]);
  function addToCart(id: number) {
    setCart((previous) => {
      const next = previous.includes(id) ? previous : [...previous, id];
      localStorage.setItem("op-cart", JSON.stringify(next));
      return next;
    });
  }
  function removeFromCart(id: number) {
    setCart((previous) => {
      const next = previous.filter((value) => value !== id);
      localStorage.setItem("op-cart", JSON.stringify(next));
      return next;
    });
  }
  function favorite(id: number) {
    setFavorites((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id];
      localStorage.setItem("op-favorites", JSON.stringify(next));
      return next;
    });
  }
  function open(name: string) {
    if (name === "detail" || name === "checkout") {
      setPurchaseKey(crypto.randomUUID());
    }
    setMessage("");
    setModal(name);
  }
  async function request(data: Record<string, unknown>) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/market", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      return result;
    } catch (error) {
      setMessage((error as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  }
  async function auth(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await request({
      action: modal,
      ...Object.fromEntries(new FormData(event.currentTarget)),
    });
    if (result) {
      setUser(result.user);
      setModal(resumeCheckout ? "checkout" : null);
      setResumeCheckout(false);
    }
  }
  function showAccount() {
    open("account");
  }
  useEffect(() => {
    if (!modal) return;
    const previous = document.activeElement as HTMLElement | null;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
    dialog?.querySelector<HTMLElement>("button,input")?.focus();
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") setModal(null);
      if (event.key === "Tab" && dialog) {
        const elements = Array.from(
          dialog.querySelectorAll<HTMLElement>(
            "button:not(:disabled),input,select,textarea,a[href]",
          ),
        );
        const first = elements[0];
        const last = elements[elements.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", handler);
    return () => {
      document.body.style.overflow = oldOverflow;
      document.removeEventListener("keydown", handler);
      previous?.focus();
    };
  }, [modal]);
  const goListings = () =>
    document.getElementById("ilanlar")?.scrollIntoView({ behavior: "smooth" });
  return (
    <div
      className={`marketplace-shell identity-skin ${theme === "light" ? "marketplace-light" : ""}`}
    >
      <div className="utility">
        <div className="container">
          <span>
            <ShieldCheck size={13} /> Oyuncuların yeni buluşma noktası
          </span>
          <div>
            <button onClick={() => open("help")}>Nasıl çalışır?</button>
            <span className="utility-divider" />
            <button onClick={() => open("help")}>
              <Headphones size={13} /> Destek merkezi
            </button>
            <span className="currency">
              TRY ₺ <ChevronDown size={11} />
            </span>
            <button
              className="theme-switch"
              aria-label={
                theme === "dark" ? "Açık temaya geç" : "Koyu temaya geç"
              }
              onClick={() => {
                const next = theme === "dark" ? "light" : "dark";
                setTheme(next);
                localStorage.setItem("op-theme", next);
              }}
            >
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </div>
        </div>
      </div>
      <header className="market-header">
        <div className="container header-main">
          <a href="/" className="brand">
            <span className="brand-icon">
              <Gamepad2 size={27} />
            </span>
            <span>
              oyun<span className="brand-accent">pazarı</span>
              <small>OYUNUN BURADA BAŞLAR</small>
            </span>
          </a>
          <div className="market-category-control">
            <button
              className={`market-category-button ${categoryMenuOpen ? "active" : ""}`}
              aria-expanded={categoryMenuOpen}
              aria-controls="market-categories"
              onClick={() => setCategoryMenuOpen((value) => !value)}
            >
              <LayoutGrid size={16} />
              Kategoriler <ChevronDown size={14} />
            </button>
            {categoryMenuOpen && (
              <div className="market-category-menu" id="market-categories">
                <div>
                  <b>Oyununu seç</b>
                  <button
                    aria-label="Kategorileri kapat"
                    onClick={() => setCategoryMenuOpen(false)}
                  >
                    <X size={15} />
                  </button>
                </div>
                {games.map((g) => (
                  <button
                    key={g}
                    onClick={() => {
                      setGame(g);
                      setQuery("");
                      setKind("");
                      setOnlyFavorites(false);
                      setCategoryMenuOpen(false);
                      goListings();
                    }}
                  >
                    <Gamepad2 size={16} />
                    <span>{g}</span>
                    <small>
                      {initialListings.filter((l) => l.game === g).length}
                    </small>
                    <ChevronRight size={12} />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="header-search">
            <Search size={19} />
            <input
              aria-label="İlanlarda ara"
              placeholder="Oyun, ürün veya ilan ara..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
              }}
              onKeyDown={(e) => e.key === "Enter" && goListings()}
            />
            <kbd>↵</kbd>
          </div>
          <div className="header-actions">
            <button
              className="icon-button"
              aria-label="Sepetim"
              onClick={() => open("cart")}
            >
              <ShoppingBag size={21} />
              {cart.length > 0 && <i>{cart.length}</i>}
            </button>
            <button
              className="icon-button"
              aria-label="Favorilerim"
              onClick={() => {
                setOnlyFavorites((v) => !v);
                goListings();
              }}
            >
              <Heart size={21} />
              {favorites.length > 0 && <i>{favorites.length}</i>}
            </button>
            <span className="header-divider" />
            {user ? (
              <button className="login-button" onClick={() => showAccount()}>
                <UserRound size={19} />
                <span>
                  {user.name}
                  <small>Hesabım</small>
                </span>
              </button>
            ) : (
              <button className="login-button" onClick={() => open("login")}>
                <UserRound size={20} />
                <span>
                  Giriş yap<small>veya üye ol</small>
                </span>
              </button>
            )}
            <button
              className="button primary sell-button"
              onClick={() => open(user ? "listing" : "login")}
            >
              <Plus size={17} /> İlan ver
            </button>
          </div>
        </div>
        <nav className="container nav">
          <button
            className="all-categories"
            aria-expanded={categoryMenuOpen}
            aria-controls="market-categories"
            onClick={() => setCategoryMenuOpen((value) => !value)}
          >
            <LayoutGrid size={17} /> Tüm kategoriler <ChevronDown size={13} />
          </button>
          <div className="nav-links">
            <button
              className={!kind ? "nav-active" : ""}
              onClick={() => {
                setKind("");
                goListings();
              }}
            >
              İlan pazarı
            </button>
            <button
              className={kind === "E-Pin" ? "nav-active" : ""}
              onClick={() => {
                setKind("E-Pin");
                goListings();
              }}
            >
              E-Pin & Kodlar
            </button>
            <button
              className={kind === "Oyun Hesabı" ? "nav-active" : ""}
              onClick={() => {
                setKind("Oyun Hesabı");
                goListings();
              }}
            >
              Oyun hesapları
            </button>
            <button
              className={kind === "Oyun Parası" ? "nav-active" : ""}
              onClick={() => {
                setKind("Oyun Parası");
                goListings();
              }}
            >
              Oyun paraları
            </button>
            <button
              onClick={() => {
                setSort("low");
                goListings();
              }}
            >
              <Zap size={15} className="orange" /> Fırsatlar
            </button>
            <button onClick={() => open(user ? "listing" : "login")}>
              <Store size={15} />
              Mağazam
            </button>
            <button
              onClick={() => {
                setOnlyFavorites(true);
                goListings();
              }}
            >
              <Heart size={15} />
              Favorilerim
            </button>
          </div>
          <button className="nav-help" onClick={() => open("help")}>
            <CircleHelp size={15} /> Nasıl çalışır?
          </button>
        </nav>
      </header>
      <main className="container">
        <MarketHero
          query={query}
          onQuery={setQuery}
          onSearch={goListings}
          onGame={(selectedGame) => {
            setGame(selectedGame);
            setQuery("");
            setKind("");
            setOnlyFavorites(false);
            goListings();
          }}
          onJoin={() => (user ? showAccount() : open("register"))}
          hasUser={!!user}
        />
        <section id="ilanlar" className="listings-section">
          <div className="section-heading">
            <div>
              <span className="section-kicker">
                YENİ BİR MACERA SENİ BEKLİYOR
              </span>
              <h2>
                {onlyFavorites ? "Favori ilanların" : "Vitrin ilanları"}{" "}
                <Sparkles size={21} className="purple" />
              </h2>
            </div>
            <button
              onClick={() => {
                setQuery("");
                setGame("");
                setKind("");
                setOnlyFavorites(false);
              }}
            >
              Tüm ilanları gör <ArrowRight size={16} />
            </button>
          </div>
          <div className="filter-bar">
            <div className="tabs">
              {["", ...kinds].map((k, i) => (
                <button
                  key={k}
                  className={kind === k ? "active" : ""}
                  onClick={() => setKind(k)}
                >
                  {i === 0 ? (
                    <LayoutGrid size={14} />
                  ) : i === 1 ? (
                    <Ticket size={14} />
                  ) : i === 2 ? (
                    <UserRound size={14} />
                  ) : (
                    <Wallet size={14} />
                  )}{" "}
                  {k || "Tüm ilanlar"}
                </button>
              ))}
            </div>
            <label className="sort">
              <ArrowDownUp size={14} />
              <select
                aria-label="İlanları sırala"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option value="newest">En yeni ilanlar</option>
                <option value="low">En düşük fiyat</option>
                <option value="high">En yüksek fiyat</option>
              </select>
            </label>
          </div>
          {(query || game || onlyFavorites) && (
            <div className="active-filter">
              {query && `“${query}” · `}
              {game && `${game} · `}
              {filtered.length} ilan bulundu{" "}
              <button
                onClick={() => {
                  setQuery("");
                  setGame("");
                  setOnlyFavorites(false);
                }}
              >
                Filtreleri temizle <X size={12} />
              </button>
            </div>
          )}
          <div className="listing-grid">
            {filtered.slice(0, visibleCount).map((l) => (
              <article className="listing-card" key={l.id}>
                <button
                  className={`product-art ${l.theme} ${l.image ? "has-photo" : ""}`}
                  onClick={() => {
                    setSelected(l);
                    open("detail");
                  }}
                >
                  <span className="product-kind">{l.kind}</span>
                  {l.image && (
                    <Image
                      src={l.image}
                      alt={`${l.game} ilan görseli`}
                      fill
                      sizes="(max-width: 800px) 50vw, 320px"
                      className="listing-photo"
                    />
                  )}
                  {!l.image && (
                    <div className="product-graphic">
                      <span>
                        {l.game === "Valorant"
                          ? "Ⅴ"
                          : l.game === "League of Legends"
                            ? "L"
                            : l.game === "PUBG Mobile"
                              ? "PUBG"
                              : l.game === "Steam"
                                ? "◉"
                                : l.game === "Metin2"
                                  ? "龍"
                                  : l.game === "Roblox"
                                    ? "◈"
                                    : l.game === "Knight Online"
                                      ? "K"
                                      : "W"}
                      </span>
                      <strong>{l.game.toUpperCase()}</strong>
                      <small>
                        {l.kind === "E-Pin"
                          ? "DİJİTAL KOD"
                          : l.kind === "Oyun Parası"
                            ? "OYUN PARASI"
                            : "OYUN HESABI"}
                      </small>
                    </div>
                  )}
                  <span className="delivery">
                    <Zap size={10} /> {`${l.stock} stok`}
                  </span>
                </button>
                <button
                  aria-label={
                    favorites.includes(l.id)
                      ? "Favorilerden çıkar"
                      : "Favorilere ekle"
                  }
                  className={`favorite-button ${favorites.includes(l.id) ? "is-favorite" : ""}`}
                  onClick={() => favorite(l.id)}
                >
                  <Heart
                    size={16}
                    fill={favorites.includes(l.id) ? "currentColor" : "none"}
                  />
                </button>
                <div className="listing-info">
                  <small>{l.game}</small>
                  <button
                    className="listing-title"
                    onClick={() => {
                      setSelected(l);
                      open("detail");
                    }}
                  >
                    {l.title}
                  </button>
                  <div className="seller">
                    <SellerAvatar
                      key={l.seller}
                      name={l.seller}
                      src={l.sellerAvatar}
                    />
                    <span>{l.seller}</span>
                  </div>
                  <div className="listing-bottom">
                    <div>
                      <small>Satış fiyatı</small>
                      <strong>{money(Number(l.price))}</strong>
                    </div>
                    <button
                      className="listing-buy"
                      aria-label={`${l.title} satın al`}
                      onClick={() => {
                        setSelected(l);
                        open("checkout");
                      }}
                    >
                      Satın al <ArrowRight size={12} />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
          {filtered.length > visibleCount && (
            <div className="load-more">
              <button
                className="button secondary"
                onClick={() => setVisibleCount((count) => count + 24)}
              >
                Daha fazla ilan göster <ArrowRight size={15} />
              </button>
              <span>
                {Math.min(visibleCount, filtered.length)} / {filtered.length}{" "}
                ilan
              </span>
            </div>
          )}
          {!filtered.length && (
            <div className="empty">
              <Search size={32} />
              <h3>Aradığın ilanı bulamadık</h3>
              <p>Farklı bir oyun veya arama kelimesi deneyebilirsin.</p>
            </div>
          )}
        </section>
        <section id="kategoriler" className="categories-section">
          <div className="section-heading">
            <div>
              <span className="section-kicker">FAVORİ OYUNUNU BUL</span>
              <h2>
                Popüler kategoriler <span className="heading-dot" />
              </h2>
            </div>
            <button
              onClick={() => {
                setGame("");
                goListings();
              }}
            >
              Tüm kategoriler <ArrowRight size={16} />
            </button>
          </div>
          <div className="game-grid">
            {games.map((g, i) => (
              <button
                key={g}
                className={`game-category ${demoListings.find((listing) => listing.game === g)?.theme || "discord"} ${game === g ? "selected" : ""}`}
                onClick={() => {
                  setGame(game === g ? "" : g);
                  goListings();
                }}
              >
                <div className="game-cover">
                  <span className="game-watermark">
                    {i === 0
                      ? "Ⅴ"
                      : i === 1
                        ? "L"
                        : i === 2
                          ? "Ⅲ"
                          : i === 3
                            ? "◉"
                            : i === 4
                              ? "K"
                              : i === 5
                                ? "龍"
                                : i === 6
                                  ? "◈"
                                  : "W"}
                  </span>
                  <strong>
                    {shortNames[i].split("\n").map((s, j) => (
                      <span key={j}>{s}</span>
                    ))}
                  </strong>
                </div>
                <div className="game-label">
                  <b>{g}</b>
                  <small>
                    {initialListings.filter((l) => l.game === g).length} ilan{" "}
                    <ChevronRight size={11} />
                  </small>
                </div>
              </button>
            ))}
          </div>
        </section>
        <section className="seller-banner">
          <div className="seller-banner-icon">
            <Gamepad2 size={40} />
          </div>
          <div>
            <span>OYUNCUDAN OYUNCUYA</span>
            <h2>Envanterinde fırsat var.</h2>
            <p>
              Hesabını, oyun paranı veya e-pinini binlerce oyuncuyla
              buluşturmaya hazırlan.
            </p>
          </div>
          <button
            className="button primary"
            onClick={() => open(user ? "listing" : "register")}
          >
            İlk ilanını oluştur <ArrowRight size={16} />
          </button>
        </section>
      </main>
      <footer>
        <div className="container footer-main">
          <a href="/" className="brand">
            <span className="brand-icon">
              <Gamepad2 size={23} />
            </span>
            <span>
              oyun<span className="brand-accent">pazarı</span>
            </span>
          </a>
          <p>Oyunun, hesabın, pazarın.</p>
          <div>
            <button onClick={() => open("help")}>Yardım merkezi</button>
            <button onClick={() => open("terms")}>Kullanım koşulları</button>
            <button onClick={() => open("privacy")}>Gizlilik</button>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>
            © {new Date().getFullYear()} OyunPazarı. Tüm hakları saklıdır.
          </span>
          <span>
            Oyuncular için tasarlandı. <Gamepad2 size={14} />
          </span>
        </div>
      </footer>
      {modal && (
        <div className="modal-backdrop" onClick={() => setModal(null)}>
          <section
            className={`modal ${modal === "login" || modal === "register" ? "auth-modal" : modal === "detail" ? "product-modal" : modal === "admin" || modal === "account" ? "wide-modal" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-label="OyunPazarı işlem penceresi"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="close-modal"
              aria-label="Kapat"
              onClick={() => setModal(null)}
            >
              <X size={22} />
            </button>
            {(modal === "login" || modal === "register") && (
              <AuthForm
                key={modal}
                mode={modal}
                busy={busy}
                onSubmit={auth}
                onModeChange={open}
              />
            )}
            {modal === "listing" && (
              <>
                <h2>Yeni bir ilan oluştur</h2>
                <p className="muted">
                  İlanın kontrol edildikten sonra pazarda yayınlanır.
                </p>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    const result = await request({
                      action: "listing",
                      ...Object.fromEntries(new FormData(form)),
                    });
                    if (result) {
                      setMessage(result.message);
                      form.reset();
                    }
                  }}
                >
                  <label>
                    İlan başlığı
                    <input
                      name="title"
                      required
                      minLength={8}
                      maxLength={120}
                      placeholder="Örn. Valorant 1.000 VP Türkiye"
                    />
                  </label>
                  <div className="form-row">
                    <label>
                      Oyun
                      <select name="game">
                        {games.map((g) => (
                          <option key={g}>{g}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Ürün türü
                      <select name="kind">
                        {kinds.map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="form-row">
                    <label>
                      Fiyat (₺)
                      <input
                        name="price"
                        type="number"
                        required
                        min="1"
                        max="1000000"
                        step="0.01"
                      />
                    </label>
                    <label>
                      Stok
                      <input
                        name="stock"
                        type="number"
                        required
                        min="1"
                        max="10000"
                        defaultValue="1"
                      />
                    </label>
                  </div>
                  <label>
                    Açıklama
                    <textarea
                      name="description"
                      required
                      minLength={20}
                      maxLength={5000}
                      rows={4}
                      placeholder="Sunucu, bölge, ürün içeriği ve teslimat koşullarını açıkla. Hesap parolası veya e-pin kodunu buraya yazma."
                    />
                  </label>
                  <label>
                    Özel teslimat metni (isteğe bağlı)
                    <textarea
                      name="deliveryText"
                      minLength={5}
                      maxLength={5000}
                      rows={4}
                      placeholder="Yalnızca satın alan müşteriye açılacak teslimat metni. Her satışta aynı metin gönderilir."
                    />
                  </label>
                  <p className="muted">
                    Teslimat metni özel tutulur. IBAN eksikliği satış ve
                    teslimatı engellemez; satış bedelinin ödeme süreci için
                    Hesabım → IBAN bilgilerim bölümünü tamamla.
                  </p>
                  <button disabled={busy} className="button primary full">
                    {busy ? "Gönderiliyor…" : "Onaya gönder"}{" "}
                    <ArrowRight size={16} />
                  </button>
                </form>
              </>
            )}
            {modal === "detail" && selected && (
              <ListingDetail
                key={selected.id}
                listing={selected}
                saved={favorites.includes(selected.id)}
                onSave={() => favorite(selected.id)}
                onBuy={() => open("checkout")}
                onCart={() => addToCart(selected.id)}
                onHelp={() => open("help")}
                onStore={() => {
                  setQuery(selected.seller);
                  setGame("");
                  setKind("");
                  setOnlyFavorites(false);
                  setModal(null);
                  goListings();
                }}
              />
            )}
            {modal === "checkout" && selected && (
              <ListingCheckout
                key={selected.id}
                listing={selected}
                user={user}
                busy={busy}
                onLogin={() => {
                  setResumeCheckout(true);
                  open("login");
                }}
                onOrders={() => showAccount()}
                onSubmit={async (ack) => {
                  if (demo) {
                    setMessage(
                      "Sipariş hizmetine şu anda ulaşılamıyor. Lütfen kısa süre sonra tekrar dene.",
                    );
                    return false;
                  }
                  const result = await request({
                    action: selected.auto_delivery ? "buy" : "order",
                    id: selected.id,
                    requestKey: purchaseKey,
                    videoAcknowledged: ack,
                  });
                  if (!result) return false;
                  setMessage(result.message);
                  removeFromCart(selected.id);
                  setUser((previous) =>
                    previous && result.balance_cents !== undefined
                      ? { ...previous, balance_cents: result.balance_cents }
                      : previous,
                  );
                  router.refresh();
                  return true;
                }}
              />
            )}
            {modal === "cart" && (
              <>
                <span className="product-eyebrow">ALIŞVERİŞ SEPETİN</span>
                <h2>Sepetim</h2>
                {initialListings.filter((l) => cart.includes(l.id)).length ? (
                  <>
                    {initialListings
                      .filter((l) => cart.includes(l.id))
                      .map((l) => (
                        <div className="cart-row" key={l.id}>
                          <div>
                            <small>{l.seller}</small>
                            <h3>{l.title}</h3>
                            <b>{money(Number(l.price))}</b>
                          </div>
                          <div>
                            <button
                              className="button primary"
                              onClick={() => {
                                setSelected(l);
                                open("checkout");
                              }}
                            >
                              Satın al
                            </button>
                            <button
                              className="cart-remove"
                              onClick={() => removeFromCart(l.id)}
                            >
                              Kaldır
                            </button>
                          </div>
                        </div>
                      ))}
                    <p className="muted">
                      Her ürün için siparişini ayrı ayrı tamamlayabilirsin.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="muted">Sepetinde henüz ürün yok.</p>
                    <button
                      className="button primary full"
                      onClick={() => {
                        setModal(null);
                        goListings();
                      }}
                    >
                      İlanları keşfet
                    </button>
                  </>
                )}
              </>
            )}
            {modal === "account" && (
              <AccountCenter
                user={user}
                onUser={setUser}
                onNewListing={() => open("listing")}
                onLogout={async () => {
                  if (await request({ action: "logout" })) {
                    setUser(null);
                    setModal(null);
                  }
                }}
              />
            )}
            {modal === "help" && (
              <>
                <span className="modal-symbol">
                  <CircleHelp size={30} />
                </span>
                <h2>OyunPazarı nasıl çalışır?</h2>
                <div className="help-step">
                  <b>01</b>
                  <div>
                    <h3>Oyununu ve ürününü bul</h3>
                    <p>
                      Kategori ve ürün türünü seç, ilanları fiyatlarına göre
                      karşılaştır.
                    </p>
                  </div>
                </div>
                <div className="help-step">
                  <b>02</b>
                  <div>
                    <h3>Üye ol, ilanını oluştur</h3>
                    <p>
                      Satıcılar ilan gönderir. Yönetici kontrolünden geçen
                      ilanlar pazarda görünür.
                    </p>
                  </div>
                </div>
                <div className="help-step">
                  <b>03</b>
                  <div>
                    <h3>Bakiyeyle al, hesabından teslim al</h3>
                    <p>
                      Video kaydını başlatıp satın aldığında satıcının teslimat
                      metni açılır. Satıcı “Teslim ettim” der, sen ürünü kontrol
                      edip onaylarsın. Satıcının IBAN’ı olmasa da teslimat
                      yapılır. Ödeme takibi teslim onayı ve IBAN hazır olduğunda
                      başlar; müşteri onayı olmadan ödeme tamamlanmaz.
                    </p>
                  </div>
                </div>
              </>
            )}
            {modal === "terms" && (
              <>
                <h2>Kullanım koşulları · Taslak</h2>
                <p className="detail-description">
                  OyunPazarı geliştirme aşamasındaki bir dijital ürün
                  pazaryeridir. Yalnızca satmaya yetkili olduğunuz ürünler için
                  ilan oluşturun. İlanlarda şifre, kişisel bilgi ve dijital ürün
                  kodu paylaşmayın. Ürünlerin oyun yayıncılarının kurallarına
                  uygunluğunu kontrol edin. Yanıltıcı ve izinsiz ilanlar
                  reddedilir. Bakiye yüklemeleri yönetici tarafından kaydedilir;
                  kartla ödeme bağlantısı henüz kurulmamıştır. Yayından önce
                  işletme bilgileri, sözleşmeler, iade ve uyuşmazlık süreçleri
                  tamamlanmalıdır.
                </p>
              </>
            )}
            {modal === "privacy" && (
              <>
                <h2>Gizlilik · Taslak</h2>
                <p className="detail-description">
                  Üyelik için görünen adınız, e-posta adresiniz ve parola
                  özetiniz MySQL üzerinde tutulur. Oturumunuz HTTP-only çerez
                  ile yönetilir. Favoriler bu tarayıcının yerel depolamasında
                  saklanır. İlan, IBAN, bakiye hareketleri, teslimat onayları ve
                  siparişler hesabınıza bağlı kaydedilir. Analitik veya reklam
                  çerezi eklenmemiştir. Yayından önce veri sorumlusu iletişim
                  bilgileri, saklama süreleri ve KVKK başvuru süreci
                  eklenmelidir.
                </p>
              </>
            )}
            {busy && modal === "account" && (
              <p className="muted">Yükleniyor…</p>
            )}
            {message && (
              <div role="status" className="form-message">
                {message}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
