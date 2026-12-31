"use client";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Gamepad2,
  Package,
  ShieldCheck,
  Users,
  Wallet,
  FileClock,
  History,
  LogOut,
  KeyRound,
  Landmark,
  ClipboardCheck,
} from "lucide-react";
import PayoutAdmin, { type Payout, type Sale } from "./payout-admin";
import IdentityAdmin from "./identity-admin";
import { money, type Listing } from "@/lib/catalog";
type Member = {
  id: number;
  name: string;
  email: string;
  role: string;
  balance_cents: number;
};
type Entry = {
  id: number;
  name: string;
  email: string;
  actor: string;
  delta_cents: number;
  balance_after_cents: number;
  reason: string;
  created_at: string;
};
type Draft = Listing & { seller_alias: string };
type Data = {
  user: Member | null;
  users: Member[];
  listings: Listing[];
  ledger: Entry[];
  drafts: Draft[];
  payouts: Payout[];
  sales: Sale[];
};
const empty: Data = {
  user: null,
  users: [],
  listings: [],
  ledger: [],
  drafts: [],
  payouts: [],
  sales: [],
};
const tabs = [
  { id: "users", name: "Kullanıcılar & bakiye", icon: Users },
  { id: "listings", name: "İlan yönetimi", icon: Package },
  { id: "inventory", name: "Otomatik teslimat", icon: KeyRound },
  { id: "orders", name: "Sipariş & onaylar", icon: ClipboardCheck },
  { id: "payouts", name: "IBAN ödemeleri", icon: Landmark },
  { id: "identity", name: "Kimlik başvuruları", icon: ShieldCheck },
  { id: "drafts", name: "Hazırlanan ilanlar", icon: FileClock },
  { id: "ledger", name: "Bakiye hareketleri", icon: History },
];
export default function AdminPanel() {
  const [data, setData] = useState<Data>(empty);
  const [tab, setTab] = useState("users");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState("");
  const [creditKey, setCreditKey] = useState("");
  useEffect(() => {
    setCreditKey(crypto.randomUUID());
    void load();
  }, []);
  async function load() {
    try {
      const response = await fetch("/api/market?view=admin", {
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setData({ ...empty, ...result });
    } catch (e) {
      setError(true);
      setMessage((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  async function run(payload: Record<string, unknown>) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/market", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setError(false);
      setMessage(result.message || "İşlem tamamlandı.");
      await load();
      return true;
    } catch (e) {
      setError(true);
      setMessage((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  const members = data.users.filter((u) =>
    `${u.name} ${u.email} ${u.id}`
      .toLocaleLowerCase("tr")
      .includes(search.toLocaleLowerCase("tr")),
  );
  if (loading)
    return (
      <main className="admin-login">
        <span className="modal-symbol">
          <ShieldCheck />
        </span>
        <h2>Yönetim paneli yükleniyor…</h2>
      </main>
    );
  if (data.user?.role !== "admin")
    return (
      <main className="admin-login">
        <a href="/" className="admin-back">
          <ArrowLeft size={15} /> Pazara dön
        </a>
        <span className="modal-symbol">
          <ShieldCheck size={28} />
        </span>
        <h1>Yönetici girişi</h1>
        <p className="muted">
          Bakiye, ilan ve teslimat yönetimi için yönetici hesabınla giriş yap.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await run({
              action: "login",
              ...Object.fromEntries(new FormData(e.currentTarget)),
            });
          }}
        >
          <label>
            E-posta
            <input name="email" type="email" required autoComplete="email" />
          </label>
          <label>
            Parola
            <input
              name="password"
              type="password"
              required
              minLength={10}
              autoComplete="current-password"
            />
          </label>
          <button className="button primary full" disabled={busy}>
            Panele giriş yap <ArrowRight size={16} />
          </button>
        </form>
        {message && (
          <p role="status" className="form-message">
            {message}
          </p>
        )}
        {data.user && (
          <p className="notice">Bu hesap yönetici yetkisine sahip değil.</p>
        )}
        <p className="muted">
          İlk yönetici, veritabanı kurulumunda belirlediğin ADMIN_EMAIL ve
          ADMIN_PASSWORD ile oluşturulur.
        </p>
      </main>
    );
  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <a href="/" className="brand">
          <span className="brand-icon">
            <Gamepad2 size={24} />
          </span>
          <span>
            oyun<span className="brand-accent">pazarı</span>
          </span>
        </a>
        <span className="admin-label">YÖNETİM MERKEZİ</span>
        <nav>
          {tabs.map((t) => (
            <button
              key={t.id}
              className={tab === t.id ? "active" : ""}
              onClick={() => {
                setTab(t.id);
                setMessage("");
              }}
            >
              <t.icon size={18} />
              {t.name}
              {t.id === "drafts" && <small>{data.drafts.length}</small>}
            </button>
          ))}
        </nav>
        <a href="/" className="admin-back">
          <ArrowLeft size={16} /> Mağazayı görüntüle
        </a>
        <div className="admin-profile">
          <span className="avatar">{data.user.name[0]}</span>
          <div>
            <b>{data.user.name}</b>
            <small>Yönetici hesabı</small>
          </div>
          <button
            aria-label="Çıkış yap"
            onClick={async () => {
              if (await run({ action: "logout" })) setData(empty);
            }}
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      <main className="admin-content">
        <header className="admin-header">
          <div>
            <span className="section-kicker">OYUNPAZARI / YÖNETİM</span>
            <h1>{tabs.find((t) => t.id === tab)?.name}</h1>
          </div>
          <span className="admin-secure">
            <ShieldCheck size={16} /> Yetkili oturum
          </span>
        </header>
        <div className="admin-stats">
          <article>
            <span>
              <Users size={20} />
            </span>
            <div>
              <small>Kayıtlı kullanıcı</small>
              <strong>{data.users.length}</strong>
            </div>
          </article>
          <article>
            <span>
              <Wallet size={20} />
            </span>
            <div>
              <small>Listelenen kullanıcı bakiyesi</small>
              <strong>
                {money(
                  data.users.reduce(
                    (sum, u) => sum + Number(u.balance_cents),
                    0,
                  ) / 100,
                )}
              </strong>
            </div>
          </article>
          <article>
            <span>
              <Package size={20} />
            </span>
            <div>
              <small>Onay bekleyen ilan</small>
              <strong>
                {data.listings.filter((l) => l.status === "pending").length}
              </strong>
            </div>
          </article>
          <article>
            <span>
              <KeyRound size={20} />
            </span>
            <div>
              <small>Hazır teslimat stoğu</small>
              <strong>
                {data.listings.reduce(
                  (sum, l) => sum + Number(l.available_codes || 0),
                  0,
                )}
              </strong>
            </div>
          </article>
        </div>
        {message && (
          <div
            role="status"
            className={`admin-message ${error ? "error" : ""}`}
          >
            {!error && <Check size={17} />} {message}
          </div>
        )}
        {(tab === "orders" || tab === "payouts") && (
          <PayoutAdmin
            sales={data.sales}
            payouts={data.payouts}
            view={tab}
            busy={busy}
            run={run}
            onRefresh={() => void load()}
          />
        )}
        {tab === "users" && (
          <div className="admin-columns">
            <section className="admin-card">
              <div className="admin-card-heading">
                <h2>Kullanıcılar</h2>
                <input
                  className="admin-search"
                  placeholder="Ad, e-posta veya ID ara"
                  aria-label="Kullanıcı ara"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Kullanıcı</th>
                      <th>Bakiye</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {members.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <b>{u.name}</b>
                          <small>
                            #{u.id} · {u.email}
                          </small>
                        </td>
                        <td className="nowrap">
                          {money(Number(u.balance_cents) / 100)}
                        </td>
                        <td>
                          <button
                            className="admin-link"
                            onClick={() => {
                              setSelectedUser(String(u.id));
                              setCreditKey(crypto.randomUUID());
                            }}
                          >
                            Bakiye ekle
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!members.length && (
                  <p className="admin-empty">Kullanıcı bulunamadı.</p>
                )}
              </div>
            </section>
            <section className="admin-card credit-card">
              <span className="modal-symbol">
                <Wallet size={26} />
              </span>
              <h2>Bakiye ekle</h2>
              <p className="muted">
                Eklenen tutar hemen kullanılabilir. Her işlem açıklamasıyla
                birlikte kaydedilir.
              </p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const fields = Object.fromEntries(new FormData(form));
                  if (
                    await run({
                      action: "credit",
                      ...fields,
                      userId: Number(selectedUser),
                      requestKey: creditKey,
                    })
                  ) {
                    form.reset();
                    setSelectedUser("");
                    setCreditKey(crypto.randomUUID());
                  }
                }}
              >
                <label>
                  Kullanıcı
                  <select
                    required
                    value={selectedUser}
                    onChange={(e) => {
                      setSelectedUser(e.target.value);
                      setCreditKey(crypto.randomUUID());
                    }}
                  >
                    <option value="">Kullanıcı seç</option>
                    {data.users.map((u) => (
                      <option value={u.id} key={u.id}>
                        #{u.id} · {u.name} · {u.email}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Tutar (TL)
                  <input
                    name="amount"
                    type="number"
                    min="0.01"
                    max="1000000"
                    step="0.01"
                    required
                    placeholder="0,00"
                  />
                </label>
                <label>
                  İşlem açıklaması
                  <textarea
                    name="reason"
                    minLength={5}
                    maxLength={240}
                    required
                    rows={3}
                    placeholder="Örn. Havale kontrolü sonrası bakiye yükleme"
                  />
                </label>
                <button disabled={busy} className="button primary full">
                  <Wallet size={16} />
                  {busy ? "İşleniyor…" : "Bakiyeyi ekle"}
                </button>
              </form>
            </section>
          </div>
        )}
        {tab === "listings" && (
          <section className="admin-card">
            <div className="admin-card-heading">
              <div>
                <h2>İlan onayları</h2>
                <p className="muted">
                  Yayınlanacak ilanların satıcısını, fiyatını ve açıklamasını
                  kontrol et.
                </p>
              </div>
            </div>
            {data.listings.map((l) => (
              <div className="admin-listing-row" key={l.id}>
                <div>
                  <span
                    className={`status ${l.status === "active" ? "status-green" : ""}`}
                  >
                    {l.status === "active"
                      ? "Yayında"
                      : l.status === "pending"
                        ? "Onay bekliyor"
                        : "Reddedildi"}
                  </span>
                  <h3>
                    #{l.id} · {l.title}
                  </h3>
                  <p>{l.description}</p>
                  <small>
                    {l.seller} · {l.game} · {money(Number(l.price))} · {l.stock}{" "}
                    stok
                  </small>
                </div>
                <div className="moderate">
                  <button
                    disabled={busy}
                    onClick={() =>
                      run({ action: "moderate", id: l.id, status: "active" })
                    }
                  >
                    Onayla
                  </button>
                  <button
                    disabled={busy}
                    onClick={() =>
                      run({ action: "moderate", id: l.id, status: "rejected" })
                    }
                  >
                    Reddet
                  </button>
                </div>
              </div>
            ))}
            {!data.listings.length && (
              <p className="admin-empty">
                Henüz ilan yok. Hazırlanan ilanları kayıtlı satıcılara
                bağlayabilir veya pazardan yeni ilan oluşturabilirsin.
              </p>
            )}
          </section>
        )}
        {tab === "inventory" && (
          <div className="admin-columns">
            <section className="admin-card">
              <h2>Otomatik teslimat stoğu</h2>
              <p className="muted">
                E-pin kodu veya hesap teslimat bilgisi yükle. Her satır bir
                alıcıya tek sefer teslim edilir. İçerikler veritabanında
                şifrelenir.
              </p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const fields = Object.fromEntries(new FormData(form));
                  if (
                    await run({
                      action: "inventory",
                      id: Number(fields.id),
                      codes: fields.codes,
                    })
                  )
                    form.reset();
                }}
              >
                <label>
                  İlan
                  <select name="id" required defaultValue="">
                    <option value="" disabled>
                      İlan seç
                    </option>
                    {data.listings.map((l) => (
                      <option key={l.id} value={l.id}>
                        #{l.id} · {l.title} · {l.available_codes || 0} hazır
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Teslim edilecek içerikler
                  <textarea
                    name="codes"
                    required
                    maxLength={15000}
                    rows={9}
                    placeholder={
                      "Her satıra bir kod veya teslimat bilgisi\nAAAA-BBBB-CCCC\nDDDD-EEEE-FFFF"
                    }
                  />
                </label>
                <p className="notice">
                  En fazla 100 benzersiz satır. Yükleme sonrası ilanın stoğu,
                  teslim edilebilir içerik sayısına eşitlenir. Aynı içerik
                  ikinci kez eklenemez.
                </p>
                <button disabled={busy} className="button primary full">
                  <KeyRound size={16} />
                  Şifrele ve stoğa ekle
                </button>
              </form>
            </section>
            <section className="admin-card">
              <h2>Teslimat durumu</h2>
              {data.listings.map((l) => (
                <div className="account-row" key={l.id}>
                  <span>
                    {l.title}
                    <small>
                      #{l.id} ·{" "}
                      {l.auto_delivery
                        ? "Otomatik teslimat açık"
                        : "Manuel talep"}
                    </small>
                  </span>
                  <span className="status">{l.available_codes || 0} hazır</span>
                </div>
              ))}
              {!data.listings.length && (
                <p className="muted">
                  Önce bir ilan oluştur veya taslağı satıcıya bağla.
                </p>
              )}
            </section>
          </div>
        )}
        {tab === "drafts" && (
          <section className="admin-card">
            <h2>Satıcı kaydı bekleyen ilanlar</h2>
            <p className="muted">
              Önceden hazırlanan fotoğraf ve ilanları, satıcı kayıt olduktan
              sonra doğru hesaba bağla. Bağlanan ilan yayınlanmadan önce onay
              bekler.
            </p>
            {data.drafts.map((d) => (
              <div className="admin-listing-row" key={d.id}>
                <div>
                  <h3>{d.title}</h3>
                  <small>
                    Hazırlık adı: {d.seller_alias} · {d.game} ·{" "}
                    {money(Number(d.price))}
                  </small>
                </div>
                <form
                  className="assign-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const fields = Object.fromEntries(
                      new FormData(e.currentTarget),
                    );
                    await run({
                      action: "assign_draft",
                      id: d.id,
                      userId: Number(fields.userId),
                    });
                  }}
                >
                  <select name="userId" required defaultValue="">
                    <option value="" disabled>
                      Kayıtlı satıcı seç
                    </option>
                    {data.users.map((u) => (
                      <option value={u.id} key={u.id}>
                        #{u.id} · {u.name}
                      </option>
                    ))}
                  </select>
                  <button disabled={busy} className="button secondary">
                    Satıcıya bağla <ArrowRight size={14} />
                  </button>
                </form>
              </div>
            ))}
            {!data.drafts.length && (
              <p className="admin-empty">Bağlanmayı bekleyen taslak yok.</p>
            )}
          </section>
        )}
        {tab === "ledger" && (
          <section className="admin-card">
            <h2>Bakiye işlem geçmişi</h2>
            <p className="muted">
              Yönetici yüklemeleri, satın almalar ve satış gelirleri. Son 200
              hareket gösterilir.
            </p>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Kullanıcı</th>
                    <th>İşlem</th>
                    <th>Son bakiye</th>
                    <th>Açıklama / İşlemi yapan</th>
                    <th>Tarih</th>
                  </tr>
                </thead>
                <tbody>
                  {data.ledger.map((l) => (
                    <tr key={l.id}>
                      <td>
                        <b>{l.name}</b>
                        <small>{l.email}</small>
                      </td>
                      <td
                        className={
                          Number(l.delta_cents) > 0 ? "positive" : "negative"
                        }
                      >
                        {Number(l.delta_cents) > 0 ? "+" : ""}
                        {money(Number(l.delta_cents) / 100)}
                      </td>
                      <td>{money(Number(l.balance_after_cents) / 100)}</td>
                      <td>
                        {l.reason}
                        <small>{l.actor}</small>
                      </td>
                      <td>
                        <small>
                          {new Date(l.created_at).toLocaleString("tr-TR")}
                        </small>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!data.ledger.length && (
                <p className="admin-empty">Henüz bakiye hareketi yok.</p>
              )}
            </div>
          </section>
        )}
        {tab === "identity" && <IdentityAdmin />}
        <p className="admin-footnote">
          <ShieldCheck size={13} /> Bakiye ve teslimat işlemleri sunucuda yetki
          kontrolüyle yürütülür. Tutarlar kuruş cinsinden kaydedilir.
        </p>
      </main>
    </div>
  );
}
