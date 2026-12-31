"use client";
import { useState } from "react";
import Image from "next/image";
import {
  AlignLeft,
  ArrowRight,
  Check,
  Heart,
  MessageSquare,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Zap,
} from "lucide-react";
import { money, type Listing } from "@/lib/catalog";
import { sampleReviewsFor } from "@/lib/sample-reviews";
import SellerAvatar from "./seller-avatar";
export default function ListingDetail({
  listing,
  saved,
  onSave,
  onBuy,
  onCart,
  onStore,
  onHelp,
}: {
  listing: Listing;
  saved: boolean;
  onSave: () => void;
  onBuy: () => void;
  onCart: () => void;
  onStore: () => void;
  onHelp: () => void;
}) {
  const [tab, setTab] = useState("description");
  const [added, setAdded] = useState(false);
  const reviews = sampleReviewsFor(listing);
  const count = reviews.length;
  const tabs = [
    { id: "description", label: "Açıklama", icon: AlignLeft },
    { id: "reviews", label: `Değerlendirme (${count})`, icon: Star },
    { id: "security", label: "Güvenli Alışveriş", icon: ShieldCheck },
    { id: "questions", label: "Soru & Cevap", icon: MessageSquare },
  ];
  return (
    <div className="product-detail">
      <div className="product-breadcrumb">
        İlan pazarı <span>/</span> {listing.game} <span>/</span> {listing.kind}
      </div>
      <div className="product-layout">
        <div className="product-main">
          <div className="product-intro">
            <div className={`product-image ${listing.theme}`}>
              {listing.image ? (
                <Image
                  src={listing.image}
                  alt={listing.title}
                  fill
                  sizes="(max-width: 700px) 90vw, 400px"
                  className="product-photo"
                />
              ) : (
                <div className="product-placeholder">
                  <Store size={56} />
                  <b>{listing.game}</b>
                  <span>{listing.seller}</span>
                </div>
              )}
            </div>
            <div className="product-overview">
              <span className="product-eyebrow">
                {listing.game} · {listing.kind}
              </span>
              <h2>{listing.title}</h2>
              <button
                className="product-rating"
                onClick={() => setTab("reviews")}
              >
                <Star size={15} fill="currentColor" />{" "}
                {count ? `${count} değerlendirme` : "Henüz değerlendirme yok"}
              </button>
              <p>{listing.description.split("\n")[0]}</p>
              <div className="product-badges">
                <span>
                  <ShieldCheck size={15} /> OyunPazarı sipariş takibi
                </span>
                <span>
                  <Zap size={15} />
                  {listing.auto_delivery
                    ? "Otomatik teslimat"
                    : "Mağaza destekli teslimat"}
                </span>
              </div>
              <div className="product-highlights">
                <b>İlanın öne çıkan özellikleri</b>
                <span>
                  <Check size={14} /> Sipariş ve teslimat durumunu hesabından
                  takip et.
                </span>
                <span>
                  <Check size={14} /> Teslim aldığın ürünü kontrol ederek
                  onayla.
                </span>
              </div>
            </div>
          </div>
          <div
            className="product-tabs"
            role="tablist"
            aria-label="İlan bilgileri"
          >
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                id={`tab-${id}`}
                type="button"
                role="tab"
                aria-selected={tab === id}
                aria-controls={`panel-${id}`}
                tabIndex={tab === id ? 0 : -1}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                    e.preventDefault();
                    const next =
                      tabs[
                        (tabs.findIndex((t) => t.id === id) +
                          (e.key === "ArrowRight" ? 1 : 3)) %
                          4
                      ].id;
                    setTab(next);
                    document.getElementById(`tab-${next}`)?.focus();
                  }
                }}
                className={tab === id ? "active" : ""}
                onClick={() => setTab(id)}
              >
                <Icon size={17} />
                {label}
              </button>
            ))}
          </div>
          <div
            className="product-panel"
            id={`panel-${tab}`}
            role="tabpanel"
            aria-labelledby={`tab-${tab}`}
          >
            {tab === "description" && (
              <>
                <div className="product-features">
                  {(
                    listing.features || [
                      { label: "Kategori", value: listing.game },
                      { label: "Ürün türü", value: listing.kind },
                    ]
                  ).map((f) => (
                    <div key={f.label}>
                      <small>{f.label}</small>
                      <b>{f.value}</b>
                    </div>
                  ))}
                </div>
                <h3>Ürün açıklaması</h3>
                <div className="product-description">{listing.description}</div>
              </>
            )}
            {tab === "reviews" && (
              <>
                <div className="review-heading">
                  <div>
                    <h3>Mağaza değerlendirmeleri</h3>
                    <p>{count} değerlendirme</p>
                  </div>
                  {count > 0 && (
                    <span className="sample-badge">Örnek içerik</span>
                  )}
                </div>
                {count > 0 ? (
                  <>
                    <p className="muted">
                      Bu yorumlar tasarım için hazırlanmış örneklerdir; gerçek
                      müşteri veya doğrulanmış satın alma değerlendirmesi
                      değildir.
                    </p>
                    {reviews.map((r, i) => (
                      <article className="product-review" key={r.id}>
                        <span className="review-avatar">{r.name[0]}</span>
                        <div>
                          <b>
                            {r.name} <small>Örnek yorum {i + 1}</small>
                          </b>
                          <span
                            className="review-stars"
                            aria-label={`${r.stars} yıldız`}
                          >
                            {"★".repeat(r.stars)}
                            {"☆".repeat(5 - r.stars)}
                          </span>
                          <p>{r.text}</p>
                        </div>
                      </article>
                    ))}
                  </>
                ) : (
                  <p>Bu ilan için henüz müşteri değerlendirmesi bulunmuyor.</p>
                )}
              </>
            )}
            {tab === "security" && (
              <>
                <h3>OyunPazarı ile adım adım alışveriş</h3>
                <div className="security-steps">
                  {[
                    [
                      "01",
                      "Siparişini oluştur",
                      "Ürün, mağaza ve toplam tutarı kontrol et. Ödeme alınmadan oluşturulan talepler ödeme bekliyor olarak gösterilir.",
                    ],
                    [
                      "02",
                      "Teslimatı takip et",
                      "Sipariş ayrıntılarına yalnızca kendi hesabından ulaş. Giriş bilgilerini ve dijital kodları herkese açık alanlarda paylaşma.",
                    ],
                    [
                      "03",
                      "Kontrol et ve onayla",
                      "Teslimatı kontrol ettikten sonra onayla. Sorun varsa sipariş üzerinden destek talebi oluştur.",
                    ],
                  ].map(([n, title, text]) => (
                    <div key={n}>
                      <span>{n}</span>
                      <div>
                        <h4>{title}</h4>
                        <p>{text}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <button className="button secondary" onClick={onHelp}>
                  Yardım merkezine git <ArrowRight size={15} />
                </button>
              </>
            )}
            {tab === "questions" && (
              <>
                <h3>Sık sorulan sorular</h3>
                {[
                  [
                    "Ürün nasıl teslim edilir?",
                    "Teslimat yöntemi sipariş özetinde gösterilir. Mağaza destekli ürünlerde sipariş açıldıktan sonra teslimat organize edilir. Otomatik teslimat yalnızca teslimat içeriği tanımlı ürünlerde geçerlidir.",
                  ],
                  [
                    "Siparişimi nereden takip ederim?",
                    "Hesabım → Siparişlerim bölümünden ödeme ve teslimat durumunu görebilirsin.",
                  ],
                  [
                    "Bir sorun yaşarsam ne yapmalıyım?",
                    "Ürünü onaylamadan önce sipariş üzerinden sorun bildir. Dijital ürün bilgilerinin ekran kaydını kendi cihazında sakla.",
                  ],
                  [
                    "Satıcıya nasıl ulaşabilirim?",
                    "Mağazanın ilanlarını Mağazayı gör düğmesinden inceleyebilir, siparişinle ilgili yardım için destek bölümünü kullanabilirsin.",
                  ],
                ].map(([q, a]) => (
                  <details className="product-question" key={q}>
                    <summary>{q}</summary>
                    <p>{a}</p>
                  </details>
                ))}
                <button className="button secondary" onClick={onHelp}>
                  Destek al <MessageSquare size={15} />
                </button>
              </>
            )}
          </div>
        </div>
        <aside className="product-sidebar">
          <div className="store-heading">SATICI BİLGİLERİ</div>
          <div className="store-card">
            <SellerAvatar
              key={listing.seller}
              name={listing.seller}
              src={listing.sellerAvatar}
              size={44}
              className="store-avatar"
            />
            <div>
              <b>{listing.seller}</b>
              <small>OyunPazarı mağazası</small>
            </div>
          </div>
          <button className="store-profile" onClick={onStore}>
            <Store size={16} /> Mağazayı gör <ArrowRight size={14} />
          </button>
          <div className="product-price">
            <div>
              <strong>{money(Number(listing.price))}</strong>
              <small>İlan fiyatı</small>
            </div>
            <div>
              <b>{listing.stock}</b>
              <small>Stok adedi</small>
            </div>
          </div>
          <button
            className="button primary full product-buy"
            onClick={onBuy}
            disabled={listing.stock < 1}
          >
            <ShoppingBag size={17} />
            {listing.stock < 1 ? "Stok tükendi" : "Hemen Satın Al"}
          </button>
          <button
            className="button secondary full"
            disabled={listing.stock < 1}
            onClick={() => {
              onCart();
              setAdded(true);
            }}
          >
            {added ? <Check size={16} /> : <ShoppingBag size={16} />}{" "}
            {added ? "Sepete eklendi" : "Sepete Ekle"}
          </button>
          <button
            className={`product-save ${saved ? "saved" : ""}`}
            onClick={onSave}
          >
            <Heart size={16} fill={saved ? "currentColor" : "none"} />
            {saved ? "Kaydedildi" : "İlanı kaydet"}
          </button>
          <div className="product-assurance">
            <ShieldCheck size={28} />
            <h3>Kontrol sende.</h3>
            <p>
              Siparişini hesabından takip et. Ürünü kontrol etmeden teslimatı
              onaylama.
            </p>
          </div>
          <button className="product-help" onClick={onHelp}>
            <MessageSquare size={23} />
            <div>
              <b>Yardıma mı ihtiyacın var?</b>
              <span>Alışveriş adımlarını incele.</span>
            </div>
            <ArrowRight size={16} />
          </button>
        </aside>
      </div>
    </div>
  );
}
