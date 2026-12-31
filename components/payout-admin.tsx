"use client";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Clock3,
  Landmark,
  RefreshCw,
  ShieldCheck,
  Video,
} from "lucide-react";
import { money } from "@/lib/catalog";
import { stageLabels, payoutLabels, formatDate } from "@/lib/order-labels";
export type Sale = {
  id: number;
  title: string;
  seller: string;
  buyer: string;
  total: number;
  stage: string;
  video_ack_at: string;
  seller_confirmed_at: string | null;
  buyer_confirmed_at: string | null;
  dispute_reason: string | null;
};
export type Payout = {
  id: number;
  order_id: number;
  seller: string;
  amount_cents: number;
  iban: string | null;
  holder_name: string | null;
  status: string;
  deadline_at: string | null;
  title: string;
  bank_reference: string | null;
  paid_at: string | null;
};
type Props = {
  sales: Sale[];
  payouts: Payout[];
  view: "orders" | "payouts";
  busy: boolean;
  run: (data: Record<string, unknown>) => Promise<boolean>;
  onRefresh: () => void;
};
export default function PayoutAdmin({
  sales,
  payouts,
  view,
  busy,
  run,
  onRefresh,
}: Props) {
  const [now, setNow] = useState(Date.now());
  const [filter, setFilter] = useState("");
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const delayed = payouts.filter(
    (p) =>
      ["queued", "awaiting_buyer"].includes(p.status) &&
      !!p.deadline_at &&
      new Date(p.deadline_at).getTime() < now,
  ).length;
  const waiting = payouts.filter((p) => p.status === "queued").length;
  return (
    <>
      <div className="payout-explainer">
        <Landmark size={23} />
        <div>
          <b>
            Ödeme takibi, satıcı teslim onayı ve IBAN bilgileri hazır olduğunda
            başlar.
          </b>
          <p>
            IBAN eksikliği satın alma veya teslimatı engellemez. IBAN bekleyen
            satışlarda 16 saatlik süre işlemez. Müşteri onayı gelmeden ödeme
            kaydı tamamlanamaz. Banka/ödeme sağlayıcısı bağlı değil; bu panel
            transfer göndermez. Haricen tamamlanan banka transferini
            referansıyla kaydeder.
          </p>
        </div>
      </div>
      {view === "payouts" ? (
        <section className="admin-card">
          <div className="admin-card-heading">
            <div>
              <h2>IBAN ödeme kuyruğu</h2>
              <p className="muted">
                {waiting} ödemeye açık · {delayed} süre aşımı · Son{" "}
                {payouts.length} kayıt
              </p>
            </div>
            <div className="payout-filters">
              <select
                aria-label="Ödeme durumuna göre filtrele"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="">Tüm durumlar</option>
                {Object.entries(payoutLabels).map(([value, label]) => (
                  <option value={value} key={value}>
                    {label}
                  </option>
                ))}
              </select>
              <button className="button secondary" onClick={onRefresh}>
                <RefreshCw size={14} />
                Yenile
              </button>
            </div>
          </div>
          {!payouts.length && (
            <p className="admin-empty">
              Satıcı teslimat onayı verdiğinde ödeme kaydı burada oluşur. IBAN
              eksikse banka bilgileri beklenir.
            </p>
          )}
          {payouts
            .filter((p) => !filter || p.status === filter)
            .map((p) => {
              const overdue =
                ["queued", "awaiting_buyer"].includes(p.status) &&
                !!p.deadline_at &&
                new Date(p.deadline_at).getTime() < now;
              const remaining = Math.max(
                0,
                (p.deadline_at ? new Date(p.deadline_at).getTime() : now) - now,
              );
              const hours = Math.floor(remaining / 3600000);
              const minutes = Math.floor((remaining % 3600000) / 60000);
              return (
                <article
                  className={`payout-card ${overdue ? "overdue" : ""}`}
                  key={p.id}
                >
                  <div className="payout-heading">
                    <div>
                      <small>
                        ÖDEME #{p.id} · SİPARİŞ #{p.order_id}
                      </small>
                      <h3>
                        {p.seller} <span>· {p.title}</span>
                      </h3>
                    </div>
                    <strong>{money(Number(p.amount_cents) / 100)}</strong>
                  </div>
                  <div className="payout-state">
                    <span
                      className={`status ${p.status === "paid" ? "status-green" : ""}`}
                    >
                      {payoutLabels[p.status]}
                    </span>
                    <span className={overdue ? "negative" : ""}>
                      <Clock3 size={13} />
                      {overdue
                        ? "16 saatlik süre aşıldı"
                        : ["queued", "awaiting_buyer"].includes(p.status)
                          ? `${hours} saat ${minutes} dk kaldı`
                          : p.status === "awaiting_bank"
                            ? "IBAN eklenince süre başlayacak"
                            : "Takip tamamlandı"}
                    </span>
                  </div>
                  <dl className="payout-bank">
                    <div>
                      <dt>Hesap sahibi</dt>
                      <dd>{p.holder_name || "Henüz eklenmedi"}</dd>
                    </div>
                    <div>
                      <dt>IBAN</dt>
                      <dd className="iban-display">
                        {p.iban
                          ? p.iban.replace(/(.{4})/g, "$1 ").trim()
                          : "Henüz eklenmedi"}
                      </dd>
                    </div>
                    <div>
                      <dt>Son ödeme zamanı</dt>
                      <dd>{formatDate(p.deadline_at)}</dd>
                    </div>
                  </dl>
                  {p.status === "awaiting_buyer" && (
                    <p className="notice">
                      Müşteri onayı bekleniyor. Süre ilerlese de müşteri
                      onaylamadan ödeme kaydı açılmaz.
                    </p>
                  )}
                  {p.status === "awaiting_bank" && (
                    <p className="notice">
                      Ürün teslimatı IBAN’dan bağımsızdır. Satıcının banka
                      bilgileri eklenene kadar satış tutarı bekletilir. IBAN
                      eklendiğinde 16 saatlik takip başlar; müşteri onayı da
                      varsa ödeme kuyruğu açılır.
                    </p>
                  )}
                  {p.status === "queued" && (
                    <form
                      className="payout-transfer-form"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const fields = Object.fromEntries(
                          new FormData(e.currentTarget),
                        );
                        await run({
                          action: "payout_paid",
                          id: p.order_id,
                          reference: fields.reference,
                          transferConfirmed: fields.confirmed === "on",
                        });
                      }}
                    >
                      <label>
                        Banka işlem / dekont referansı
                        <input
                          name="reference"
                          required
                          minLength={6}
                          maxLength={120}
                          placeholder="Bankadan alınan gerçek işlem numarası"
                        />
                      </label>
                      <label className="checkbox">
                        <input name="confirmed" type="checkbox" required />
                        Bu tutarı yukarıdaki IBAN'a bankadan gönderdim;
                        transferi kayıt altına alıyorum.
                      </label>
                      <button disabled={busy} className="button primary">
                        <ShieldCheck size={15} />
                        Tamamlanan transferi kaydet
                      </button>
                    </form>
                  )}
                  {p.status === "paid" && (
                    <p className="bank-record">
                      Transfer referansı: <b>{p.bank_reference}</b> ·{" "}
                      {formatDate(p.paid_at)}
                    </p>
                  )}
                  {p.status === "blocked" && (
                    <p className="notice">
                      Sorun bildirimi nedeniyle ödeme durduruldu. Sipariş &
                      onaylar bölümünden incele.
                    </p>
                  )}
                </article>
              );
            })}
        </section>
      ) : (
        <section className="admin-card">
          <div className="admin-card-heading">
            <div>
              <h2>Sipariş, teslimat ve müşteri onayları</h2>
              <p className="muted">
                Alıcı tutarı beklemede tutulur. Satıcı teslim onayı ve müşteri
                onayı ayrı ayrı kaydedilir.
              </p>
            </div>
            <button className="button secondary" onClick={onRefresh}>
              <RefreshCw size={14} />
              Yenile
            </button>
          </div>
          {!sales.length && (
            <p className="admin-empty">
              Yeni akışta oluşturulmuş sipariş bulunmuyor.
            </p>
          )}
          {sales.map((s) => (
            <article className="fulfillment-card" key={s.id}>
              <div className="fulfillment-heading">
                <div>
                  <small>
                    SİPARİŞ #{s.id} · {s.seller} → {s.buyer}
                  </small>
                  <h3>{s.title}</h3>
                </div>
                <strong>{money(Number(s.total))}</strong>
              </div>
              <span className="status">{stageLabels[s.stage]}</span>
              <div className="admin-order-timeline">
                <span>
                  <Video size={14} />
                  Video kaydı beyanı <b>{formatDate(s.video_ack_at)}</b>
                </span>
                <span>
                  Satıcı teslim onayı <b>{formatDate(s.seller_confirmed_at)}</b>
                </span>
                <span>
                  Müşteri onayı <b>{formatDate(s.buyer_confirmed_at)}</b>
                </span>
              </div>
              {s.dispute_reason && (
                <p className="notice">
                  Müşterinin sorun bildirimi: {s.dispute_reason}
                </p>
              )}
              {!["paid", "refunded"].includes(s.stage) && (
                <details className="issue-details">
                  <summary>İnceleme sonrası alıcıya bakiye iadesi</summary>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const fields = Object.fromEntries(
                        new FormData(e.currentTarget),
                      );
                      await run({
                        action: "refund_order",
                        id: s.id,
                        reason: fields.reason,
                      });
                    }}
                  >
                    <label>
                      İade gerekçesi
                      <textarea
                        name="reason"
                        minLength={10}
                        maxLength={1000}
                        rows={3}
                        required
                      />
                    </label>
                    <p className="muted">
                      Satıcı ödemesi iptal edilir, tutar alıcının platform
                      bakiyesine döner. Banka transferi kaydedilmiş sipariş iade
                      edilemez.
                    </p>
                    <button disabled={busy} className="button secondary">
                      Alıcıya bakiye iadesi yap <ArrowRight size={14} />
                    </button>
                  </form>
                </details>
              )}
            </article>
          ))}
        </section>
      )}
    </>
  );
}
