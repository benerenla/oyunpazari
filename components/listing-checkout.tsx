"use client";
import { useState } from "react";
import { Check, ShieldCheck, ShoppingBag } from "lucide-react";
import { money, type Listing } from "@/lib/catalog";
export default function ListingCheckout({
  listing,
  user,
  busy,
  onLogin,
  onSubmit,
  onOrders,
}: {
  listing: Listing;
  user: { balance_cents?: number } | null;
  busy: boolean;
  onLogin: () => void;
  onSubmit: (acknowledged: boolean) => Promise<boolean>;
  onOrders: () => void;
}) {
  const [ack, setAck] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <div className="listing-checkout">
      <span className="product-eyebrow">GÜVENLİ SİPARİŞ</span>
      <h2>{done ? "Siparişin oluşturuldu" : "Siparişini tamamla"}</h2>
      <div className="checkout-product">
        <ShoppingBag size={30} />
        <div>
          <small>
            {listing.game} · {listing.seller}
          </small>
          <h3>{listing.title}</h3>
        </div>
      </div>
      <div className="checkout-summary">
        <div>
          <span>Adet</span>
          <b>1</b>
        </div>
        <div>
          <span>Ürün fiyatı</span>
          <b>{money(Number(listing.price))}</b>
        </div>
        <div>
          <span>İşlem ücreti</span>
          <b>{money(0)}</b>
        </div>
        <div className="checkout-charge">
          <span>Toplam</span>
          <strong>{money(Number(listing.price))}</strong>
        </div>
      </div>
      {done ? (
        <>
          <div className="checkout-success">
            <Check size={24} />
            <p>
              {listing.auto_delivery
                ? "Teslimat bilgilerine ve sipariş durumuna hesabından ulaşabilirsin."
                : "Sipariş talebin kaydedildi. Henüz ödeme alınmadı ve stok ayrılmadı. Ödeme ve teslimat adımlarını hesabından takip edebilirsin."}
            </p>
          </div>
          <button className="button primary full" onClick={onOrders}>
            Siparişlerime git
          </button>
        </>
      ) : (
        <>
          <p className="checkout-notice">
            <ShieldCheck size={19} />
            {listing.auto_delivery
              ? `Bakiyenden ${money(Number(listing.price))} düşülür. Mevcut bakiyen: ${money(Number(user?.balance_cents || 0) / 100)}.`
              : "Sipariş talebini oluşturduğunda ödeme alınmaz. Ödeme ve teslimat durumu siparişinde ayrıca gösterilir."}
          </p>
          {!!listing.auto_delivery && (
            <label className="preview-ack">
              <input
                type="checkbox"
                checked={ack}
                onChange={(e) => setAck(e.target.checked)}
              />
              Satın alma ve teslimat kontrolü için cihazımda video kaydını
              başlattım.
            </label>
          )}
          <button
            className="button primary full"
            disabled={
              busy ||
              listing.stock < 1 ||
              (!!user && !!listing.auto_delivery && !ack)
            }
            onClick={async () => {
              if (!user) {
                onLogin();
                return;
              }
              if (await onSubmit(ack)) setDone(true);
            }}
          >
            <ShoppingBag size={17} />
            {busy
              ? "İşleniyor…"
              : !user
                ? "Giriş yap ve devam et"
                : listing.auto_delivery
                  ? `${money(Number(listing.price))} · Bakiyeyle satın al`
                  : "Siparişi oluştur"}
          </button>
        </>
      )}
    </div>
  );
}
