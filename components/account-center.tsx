"use client";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  FileText,
  LogOut,
  Plus,
  ShieldCheck,
  Video,
  Wallet,
} from "lucide-react";
import { money, type Listing } from "@/lib/catalog";
import { stageLabels, payoutLabels, formatDate } from "@/lib/order-labels";
import IdentityVerification from "./identity-verification";
import type { IdentitySummary } from "@/lib/identity-types";
type User = {
  id: number;
  name: string;
  email: string;
  role: string;
  balance_cents?: number;
};
type Order = {
  id: number;
  title: string;
  total: number;
  status: string;
  stage?: string | null;
  delivery?: string | null;
  buyer?: string;
  video_ack_at?: string;
  seller_confirmed_at?: string | null;
  buyer_confirmed_at?: string | null;
  deadline_at?: string;
  payout_status?: string;
  dispute_reason?: string;
  bank_reference?: string;
};
type Movement = {
  id: number;
  reason: string;
  delta_cents: number;
  balance_after_cents: number;
};
type Data = {
  user: User | null;
  listings: (Listing & { has_delivery_text?: number })[];
  orders: Order[];
  sales: Order[];
  ledger: Movement[];
  bank: { iban: string; holder: string } | null;
  identity: IdentitySummary | null;
};
const empty: Data = {
  user: null,
  listings: [],
  orders: [],
  sales: [],
  ledger: [],
  bank: null,
  identity: null,
};
export default function AccountCenter({
  user,
  onUser,
  onNewListing,
  onLogout,
}: {
  user: User | null;
  onUser: (user: User) => void;
  onNewListing: () => void;
  onLogout: () => void;
}) {
  const [data, setData] = useState<Data>({ ...empty, user });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [tab, setTab] = useState("orders");
  async function load() {
    try {
      const response = await fetch("/api/market", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setData({ ...empty, ...result });
      if (result.user) onUser(result.user);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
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
      setMessage(result.message || "İşlem tamamlandı.");
      await load();
      return true;
    } catch (e) {
      setMessage((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  const held = data.sales
    .filter((o) => !["paid", "refunded"].includes(o.stage || ""))
    .reduce((sum, o) => sum + Number(o.total), 0);
  return (
    <>
      <h2>Merhaba, {data.user?.name || user?.name}</h2>
      <p className="muted">
        Sipariş, teslimat onayı ve satıcı ödemelerini buradan takip et.
      </p>
      <div className="wallet-summary">
        <span>
          <Wallet size={19} />
          Kullanılabilir bakiye
        </span>
        <strong>{money(Number(data.user?.balance_cents || 0) / 100)}</strong>
      </div>
      <div className="seller-hold-summary">
        <Clock3 size={16} />
        <span>
          Bekleyen satış tutarı <b>{money(held)}</b>
          <small>
            Bu tutar harcanabilir bakiyeye eklenmez. Ödeme takibi satıcı teslim
            onayı ve IBAN bilgileri hazır olduğunda başlar.
          </small>
        </span>
      </div>
      <div className="account-actions">
        <button className="button primary" onClick={onNewListing}>
          <Plus size={16} />
          İlan oluştur
        </button>
        {data.user?.role === "admin" && (
          <a className="button secondary" href="/admin">
            Yönetim paneli
          </a>
        )}
        <button className="button secondary" onClick={onLogout}>
          <LogOut size={15} />
          Çıkış yap
        </button>
      </div>
      <div className="account-tabs" role="tablist" aria-label="Hesap bölümleri">
        {[
          { id: "orders", label: "Siparişlerim" },
          { id: "sales", label: "Satışlarım" },
          { id: "listings", label: "İlanlarım" },
          { id: "bank", label: "IBAN bilgilerim" },
          { id: "identity", label: "Kimlik doğrulama" },
          { id: "ledger", label: "Bakiye hareketleri" },
        ].map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            className={tab === t.id ? "active" : ""}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {message && (
        <p role="status" className="form-message">
          {message}
        </p>
      )}
      {tab !== "bank" && (
        <details className="account-privacy-summary">
          <summary>
            <ShieldCheck size={15} /> Hesap bilgilerinin gizliliği
          </summary>
          <p>
            Sipariş ve bakiye hareketleri hesabınla ilişkilendirilir; herkese
            açık profilinde gösterilmez. Özel teslimat metinleri ilan
            açıklamasından ayrı tutulur. Banka bilgilerini yalnızca IBAN
            bilgilerim bölümünde kaydet; ilan açıklamasında veya yorumlarda
            paylaşma. Ödeme kayıtlarına yetkili yöneticiler işlem takibi için
            erişebilir.
          </p>
        </details>
      )}
      {loading && <p className="muted">Yükleniyor…</p>}
      {tab === "identity" && !loading && (
        <IdentityVerification
          identity={data.identity}
          busy={busy}
          onSubmit={run}
        />
      )}
      {tab === "orders" && (
        <section role="tabpanel">
          <h3>Siparişlerim ve teslimat onayları</h3>
          {!data.orders.length && !loading && (
            <p className="muted">Henüz siparişin yok.</p>
          )}
          {data.orders.map((o) => (
            <article className="fulfillment-card" key={o.id}>
              <div className="fulfillment-heading">
                <div>
                  <small>SİPARİŞ #{o.id}</small>
                  <h3>{o.title}</h3>
                </div>
                <strong>{money(Number(o.total))}</strong>
              </div>
              <span
                className={`status ${["confirmed", "paid"].includes(o.stage || "") ? "status-green" : ""}`}
              >
                {o.stage
                  ? stageLabels[o.stage]
                  : o.status === "delivered"
                    ? "Önceki sistemde teslim edildi"
                    : "Sipariş talebi alındı"}
              </span>
              {o.delivery && (
                <>
                  <p className="delivery-caption">
                    <FileText size={14} /> Satıcının teslimat metni
                  </p>
                  <code className="delivery-content">{o.delivery}</code>
                </>
              )}
              {o.stage && (
                <div className="order-steps">
                  <span className="done">1. Metin açıldı</span>
                  <span className={o.seller_confirmed_at ? "done" : ""}>
                    2. Satıcı onayı
                  </span>
                  <span className={o.buyer_confirmed_at ? "done" : ""}>
                    3. Müşteri onayı
                  </span>
                </div>
              )}
              {o.stage === "waiting_seller" && (
                <p className="muted">
                  Satıcı teslimatı onayladıktan sonra “Teslimatı onayla” düğmesi
                  açılır. Ürünü kontrol et.
                </p>
              )}
              {o.stage === "waiting_buyer" && (
                <div className="buyer-confirm-block">
                  <p>
                    <ShieldCheck size={16} />
                    Ürüne eriştiğini ve ilanla uyumlu olduğunu kontrol ettikten
                    sonra onayla. Onay, satıcının IBAN ödeme kaydını açar.
                  </p>
                  <button
                    disabled={busy}
                    className="button primary"
                    onClick={() => run({ action: "buyer_confirm", id: o.id })}
                  >
                    <CheckCircle2 size={16} />
                    Teslimatı onayla
                  </button>
                </div>
              )}
              {["waiting_seller", "waiting_buyer"].includes(o.stage || "") && (
                <details className="issue-details">
                  <summary>Bir sorun var, bildirmek istiyorum</summary>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const form = e.currentTarget;
                      const fields = Object.fromEntries(new FormData(form));
                      if (
                        await run({
                          action: "report_issue",
                          id: o.id,
                          reason: fields.reason,
                        })
                      )
                        form.reset();
                    }}
                  >
                    <label>
                      Sorunu açıkla
                      <textarea
                        name="reason"
                        required
                        minLength={10}
                        maxLength={1000}
                        rows={3}
                        placeholder="Teslimatta yaşadığın sorunu açıkla. Video kaydını sakla; bu form video yüklemez."
                      />
                    </label>
                    <button disabled={busy} className="button secondary">
                      Sorun bildir ve ödemeyi durdur
                    </button>
                  </form>
                </details>
              )}
              {o.dispute_reason && (
                <p className="notice">Sorun bildirimin: {o.dispute_reason}</p>
              )}
              {o.deadline_at && (
                <p className="order-deadline">
                  <Clock3 size={13} />
                  16 saatlik son ödeme zamanı: {formatDate(o.deadline_at)}
                </p>
              )}
            </article>
          ))}
        </section>
      )}
      {tab === "sales" && (
        <section role="tabpanel">
          <h3>Satışlarım ve IBAN ödeme takibi</h3>
          <p className="muted">
            IBAN’ın olmasa da ürün satabilir ve teslim edebilirsin. Ödeme
            takibi, teslim onayın ve IBAN bilgilerin hazır olduğunda başlar.
            Müşteri onayı gelene kadar ödeme bekler.
          </p>
          {!data.sales.length && !loading && (
            <p className="muted">Henüz satışın yok.</p>
          )}
          {data.sales.map((o) => (
            <article key={o.id} className="fulfillment-card">
              <div className="fulfillment-heading">
                <div>
                  <small>
                    SİPARİŞ #{o.id} · {o.buyer}
                  </small>
                  <h3>{o.title}</h3>
                </div>
                <strong>{money(Number(o.total))}</strong>
              </div>
              <span className="status">{stageLabels[o.stage || ""]}</span>
              {o.payout_status === "awaiting_bank" && (
                <div className="notice">
                  <b>Ödeme için IBAN bilgilerin bekleniyor.</b>
                  <p>
                    Teslimatı tamamlayabilirsin. IBAN eklediğinde 16 saatlik
                    ödeme takibi başlar; müşteri onayı alınmışsa ödeme kuyruğuna
                    geçilir.
                  </p>
                  <button
                    className="button secondary"
                    onClick={() => setTab("bank")}
                  >
                    IBAN bilgilerimi ekle
                  </button>
                </div>
              )}
              <p className="recording-proof">
                <Video size={14} />
                Alıcı video kaydı beyanı: {formatDate(o.video_ack_at)}
                <small>
                  Onay kutusu beyanıdır; video kaydı doğrulanmaz veya yüklenmez.
                </small>
              </p>
              {o.stage === "waiting_seller" && (
                <button
                  disabled={busy}
                  className="button primary"
                  onClick={() => run({ action: "seller_confirm", id: o.id })}
                >
                  <CheckCircle2 size={16} />
                  Teslim ettim
                </button>
              )}
              {o.deadline_at && (
                <div className="sale-payout">
                  <span>{payoutLabels[o.payout_status || ""]}</span>
                  <b>Son ödeme zamanı: {formatDate(o.deadline_at)}</b>
                  {!["paid", "cancelled", "blocked"].includes(
                    o.payout_status || "",
                  ) &&
                    new Date(o.deadline_at).getTime() < Date.now() && (
                      <strong className="negative">
                        16 saatlik süre aşıldı
                      </strong>
                    )}
                </div>
              )}
              {o.bank_reference && (
                <p className="muted">
                  Banka işlem referansı: {o.bank_reference}
                </p>
              )}
              {o.dispute_reason && (
                <p className="notice">
                  Müşterinin sorun bildirimi: {o.dispute_reason}
                </p>
              )}
            </article>
          ))}
        </section>
      )}
      {tab === "listings" && (
        <section role="tabpanel">
          <h3>İlanlarım ve özel teslimat metinleri</h3>
          <p className="muted">
            Teslimat metni ilanın herkese açık açıklamasından ayrıdır. Satın
            alan müşteriye otomatik açılır.
          </p>
          {!data.listings.length && !loading && (
            <p className="muted">Henüz ilanın yok.</p>
          )}
          {data.listings.map((l) => (
            <article className="fulfillment-card" key={l.id}>
              <div className="fulfillment-heading">
                <h3>
                  #{l.id} · {l.title}
                </h3>
                <span className="status">
                  {l.status === "active"
                    ? "Yayında"
                    : l.status === "pending"
                      ? "Onay bekliyor"
                      : "Reddedildi"}
                </span>
              </div>
              <small>
                {money(Number(l.price))} · {l.stock} stok ·{" "}
                {l.has_delivery_text
                  ? "Teslimat metni hazır"
                  : "Teslimat metni eklenmedi"}
              </small>
              <details className="delivery-editor">
                <summary>
                  <FileText size={14} />
                  {l.has_delivery_text
                    ? "Teslimat metnini değiştir"
                    : "Teslimat metni ekle"}
                </summary>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    const fields = Object.fromEntries(new FormData(form));
                    if (
                      await run({
                        action: "seller_delivery_text",
                        id: l.id,
                        text: fields.text,
                      })
                    )
                      form.reset();
                  }}
                >
                  <label>
                    Satın alan müşteriye gönderilecek metin
                    <textarea
                      name="text"
                      required
                      minLength={5}
                      maxLength={5000}
                      rows={5}
                      placeholder="Teslimat bilgisi, erişim bilgisi veya alıcının izleyeceği adımlar. Metni herkese açık açıklamaya yazma."
                    />
                  </label>
                  <p className="muted">
                    Her yeni satışta aynı metin açılır. Tek kullanımlık kodlar
                    için yönetici stok kasasını kullanın. Değişiklik önceki
                    siparişlerin metnini değiştirmez.
                  </p>
                  <button disabled={busy} className="button primary">
                    Şifrele ve kaydet <ArrowRight size={15} />
                  </button>
                </form>
              </details>
            </article>
          ))}
        </section>
      )}
      {tab === "bank" && (
        <section role="tabpanel">
          <h3>Satıcı IBAN bilgilerim</h3>
          <p className="muted">
            Satış ve teslimat IBAN olmadan da yapılabilir. Satış bedelinin ödeme
            sürecini başlatmak için hesabına ait TR IBAN ve hesap sahibinin
            adını kaydet. Biçim kontrolü, banka hesabı sahipliğinin doğrulandığı
            anlamına gelmez.
          </p>
          <div className="account-privacy-card">
            <span className="account-privacy-icon">
              <ShieldCheck size={22} />
            </span>
            <div>
              <h4>Banka bilgilerinin gizliliği</h4>
              <p>
                IBAN’ın veritabanında şifrelenerek saklanır. Hesap sahibi adın
                ödeme işlemleri için tutulur. Bu bilgiler ilanlarında, mağaza
                profilinde veya diğer kullanıcılara gösterilmez.
              </p>
              <details>
                <summary>Kimler erişebilir, nasıl kullanılır?</summary>
                <p>
                  Kendi hesabından banka bilgilerini görebilir ve
                  güncelleyebilirsin. Ödeme işlemini yürüten yetkili
                  yöneticiler, ilgili ödeme kaydındaki IBAN ve hesap sahibi
                  bilgilerine erişebilir. Teslimat onayı sırasında banka
                  bilgilerinin bir kopyası ödeme kaydına eklenir; sonradan
                  yaptığın değişiklik önceki ödeme kaydını değiştirmez.
                </p>
                <p>
                  Banka şifreni, kart şifreni veya SMS doğrulama kodunu burada
                  paylaşma. Bu form yalnızca IBAN ve hesap sahibi adını ister.
                </p>
              </details>
            </div>
          </div>
          <form
            key={data.bank?.iban || "new"}
            onSubmit={async (e) => {
              e.preventDefault();
              await run({
                action: "save_bank",
                ...Object.fromEntries(new FormData(e.currentTarget)),
              });
            }}
          >
            <label>
              Hesap sahibi adı soyadı
              <input
                name="holder"
                required
                minLength={5}
                maxLength={120}
                autoComplete="name"
                defaultValue={data.bank?.holder || ""}
              />
            </label>
            <label>
              TR IBAN
              <input
                name="iban"
                required
                maxLength={60}
                autoCapitalize="characters"
                spellCheck={false}
                placeholder="TR00 0000 0000 0000 0000 0000 00"
                defaultValue={data.bank?.iban || ""}
              />
            </label>
            <p className="notice">
              Yeni IBAN bilgileri, banka bilgisi bekleyen satışların ödeme
              sürecini de başlatır. Daha önce banka bilgisi alınmış ödemelerin
              IBAN bilgisi değişmez. Banka/ödeme sağlayıcısı bağlantısı henüz
              etkin değildir; transferler yönetici tarafından haricen yapılır ve
              referansıyla kaydedilir.
            </p>
            <button disabled={busy} className="button primary">
              IBAN bilgilerimi kaydet
            </button>
          </form>
        </section>
      )}
      {tab === "ledger" && (
        <section role="tabpanel">
          <h3>Bakiye hareketlerim</h3>
          {!data.ledger.length && !loading && (
            <p className="muted">Henüz bakiye hareketin yok.</p>
          )}
          {data.ledger.map((l) => (
            <div key={l.id} className="account-row account-ledger">
              <span>
                {l.reason}
                <small>
                  İşlem sonrası: {money(Number(l.balance_after_cents) / 100)}
                </small>
              </span>
              <strong
                className={Number(l.delta_cents) > 0 ? "positive" : "negative"}
              >
                {Number(l.delta_cents) > 0 ? "+" : ""}
                {money(Number(l.delta_cents) / 100)}
              </strong>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
