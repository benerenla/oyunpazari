"use client";
import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import {
  identityLabels,
  type IdentityDetails,
  type IdentityQueueItem,
} from "@/lib/identity-types";
export default function IdentityAdmin() {
  const [items, setItems] = useState<IdentityQueueItem[]>([]);
  const [selected, setSelected] = useState<IdentityDetails | null>(null);
  const [note, setNote] = useState("");
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  async function load() {
    const response = await fetch("/api/market?view=identity", {
      cache: "no-store",
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error);
    setItems(result.identities);
  }
  useEffect(() => {
    load()
      .catch((error) => setMessage(error.message))
      .finally(() => setLoading(false));
  }, []);
  async function inspect(userId: number) {
    setBusy(true);
    setMessage("");
    setSelected(null);
    setNote("");
    setAck(false);
    try {
      const response = await fetch(
        `/api/market?view=identity-detail&id=${userId}`,
        { cache: "no-store" },
      );
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      setSelected(result.identity);
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function decide(decision: "approved" | "rejected") {
    if (!selected) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/market", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "review_identity",
          userId: selected.userId,
          version: selected.version,
          decision,
          note,
          manualReviewAcknowledged: ack,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      setSelected(null);
      setNote("");
      setAck(false);
      setMessage(result.message);
      await load();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="admin-card">
      <div className="admin-card-heading">
        <div>
          <h2>Kimlik başvuruları</h2>
          <p className="muted">
            SMS kullanılmaz. Bu panel resmî nüfus kaydı eşleştirmesi yapmaz;
            yalnızca yönetici incelemesi kaydeder.
          </p>
        </div>
      </div>
      <p className="notice">
        <ShieldCheck size={17} /> Tam kimlik bilgilerini yalnızca inceleme için
        açın. Açma, onay ve iade işlemleri erişim kaydına alınır. Başvuru
        listesinde TCKN maskelenir.
      </p>
      {message && (
        <p role="status" className="form-message">
          {message}
        </p>
      )}
      {loading && <p className="muted">Başvurular yükleniyor…</p>}
      {!loading && !items.length && (
        <p className="admin-empty">Henüz kimlik başvurusu yok.</p>
      )}
      {items.map((item) => (
        <div className="admin-listing-row" key={item.userId}>
          <div>
            <span
              className={`status ${item.status === "approved" ? "status-green" : ""}`}
            >
              {identityLabels[item.status]}
            </span>
            <h3>{item.name}</h3>
            <small>
              {item.email} · TCKN {item.maskedTckn}
            </small>
          </div>
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => inspect(item.userId)}
          >
            Başvuruyu incele
          </button>
        </div>
      ))}
      {selected && (
        <div className="identity-admin-review">
          <div className="admin-card-heading">
            <h3>Başvuru #{selected.userId}</h3>
            <button
              className="button secondary"
              onClick={() => {
                setSelected(null);
                setAck(false);
                setNote("");
              }}
            >
              Bilgileri gizle
            </button>
          </div>
          <dl>
            <div>
              <dt>Ad</dt>
              <dd>{selected.firstName}</dd>
            </div>
            <div>
              <dt>Soyad</dt>
              <dd>{selected.lastName}</dd>
            </div>
            <div>
              <dt>TCKN</dt>
              <dd>{selected.tckn}</dd>
            </div>
            <div>
              <dt>Doğum tarihi</dt>
              <dd>{selected.birthDate}</dd>
            </div>
          </dl>
          {items.find((item) => item.userId === selected.userId)?.status ===
            "pending" && (
            <>
              <label className="identity-review-note">
                İnceleme notu
                <textarea
                  rows={3}
                  maxLength={300}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="İade için en az 5 karakter. TCKN veya doğum tarihi yazmayın."
                />
              </label>
              <label className="checkbox identity-consent">
                <input
                  type="checkbox"
                  checked={ack}
                  onChange={(event) => setAck(event.target.checked)}
                />
                İncelemeyi yaptım. Bu kararın resmî kimlik eşleştirmesi
                olmadığını biliyorum.
              </label>
              <div className="identity-form-actions">
                <button
                  className="button primary"
                  disabled={busy || !ack}
                  onClick={() => decide("approved")}
                >
                  Yönetici onayını kaydet
                </button>
                <button
                  className="button secondary"
                  disabled={busy || !ack || note.trim().length < 5}
                  onClick={() => decide("rejected")}
                >
                  Düzeltme iste
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
