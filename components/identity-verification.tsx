"use client";
import { useState } from "react";
import { Clock3, ShieldCheck, UserRound } from "lucide-react";
import { identityLabels, type IdentitySummary } from "@/lib/identity-types";
export default function IdentityVerification({
  identity,
  busy,
  onSubmit,
}: {
  identity: IdentitySummary | null;
  busy: boolean;
  onSubmit: (data: Record<string, unknown>) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(!identity);
  return (
    <section role="tabpanel" className="identity-verification">
      <span className="identity-eyebrow">HESAP GÜVENLİĞİ</span>
      <h3>Kimlik bilgileri ve doğrulama</h3>
      <p className="muted">
        TCKN, ad, soyad ve doğum tarihini kimliğinde yazdığı şekilde gir.
        Telefon numarası veya SMS kodu istenmez.
      </p>
      <div className="identity-status-card">
        <span>
          <UserRound size={23} />
        </span>
        <div>
          <b>
            {identity
              ? identityLabels[identity.status]
              : "Henüz başvuru yapılmadı"}
          </b>
          <small>
            {identity
              ? `TCKN: ${identity.maskedTckn}`
              : "Bilgilerini gönderdiğinde yönetici incelemesine alınır."}
          </small>
        </div>
        {identity?.status === "pending" && <Clock3 size={18} />}
      </div>
      <p className="identity-official-note">
        <ShieldCheck size={18} />
        <span>
          Bu form resmî kimlik eşleştirmesi yapmaz. TCKN’nin biçimi ve tarih
          alanları kontrol edilir; bilgilerin kaydedilmesi kimliğinin
          doğrulandığı anlamına gelmez. Yönetici onayı, resmî doğrulama yerine
          geçmez.
        </span>
      </p>
      {identity?.reviewNote && (
        <div className="notice">
          <b>İnceleme notu</b>
          <p>{identity.reviewNote}</p>
        </div>
      )}
      {!editing ? (
        <button className="button secondary" onClick={() => setEditing(true)}>
          Kimlik bilgilerimi güncelle
        </button>
      ) : (
        <form
          autoComplete="off"
          onSubmit={async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const fields = Object.fromEntries(new FormData(form));
            if (
              await onSubmit({
                action: "submit_identity",
                firstName: fields.firstName,
                lastName: fields.lastName,
                tckn: fields.tckn,
                birthDate: fields.birthDate,
                acknowledged: fields.acknowledged === "on",
              })
            ) {
              form.reset();
              setEditing(false);
            }
          }}
        >
          <div className="form-row">
            <label>
              Ad
              <input
                name="firstName"
                required
                minLength={2}
                maxLength={80}
                placeholder="Kimliğindeki adın"
              />
            </label>
            <label>
              Soyad
              <input
                name="lastName"
                required
                minLength={2}
                maxLength={80}
                placeholder="Kimliğindeki soyadın"
              />
            </label>
          </div>
          <label>
            T.C. kimlik numarası
            <input
              name="tckn"
              required
              inputMode="numeric"
              pattern="[1-9][0-9]{10}"
              minLength={11}
              maxLength={11}
              autoComplete="off"
              placeholder="11 haneli TCKN"
              spellCheck={false}
            />
          </label>
          <label>
            Doğum tarihi
            <input
              type="date"
              name="birthDate"
              required
              min="1900-01-01"
              max={new Date().toISOString().slice(0, 10)}
            />
          </label>
          <div className="account-privacy-card">
            <span className="account-privacy-icon">
              <ShieldCheck size={22} />
            </span>
            <div>
              <h4>Kimlik bilgilerinin gizliliği</h4>
              <p>
                TCKN, ad, soyad ve doğum tarihin şifrelenerek saklanır.
                Hesabında TCKN’nin yalnızca son dört hanesi gösterilir. Kimlik
                bilgilerin ilanlarda veya mağaza profilinde yayımlanmaz.
              </p>
              <p>
                Yetkili yöneticiler inceleme için bu bilgileri açabilir;
                erişimler kaydedilir. Bu form kimlik fotoğrafı, adres veya SMS
                kodu istemez. Bilgilerin bu tarayıcının yerel depolamasına
                kaydedilmez.
              </p>
            </div>
          </div>
          <label className="checkbox identity-consent">
            <input name="acknowledged" type="checkbox" required />
            Bilgilerimin kimlik incelemesi amacıyla kaydedileceğini ve yetkili
            yöneticilerin erişebileceğini anladım; bilgilerimin bana ait
            olduğunu beyan ediyorum.
          </label>
          {identity && (
            <p className="muted">
              Bilgilerini güncellersen önceki yönetici onayı kaldırılır ve
              başvurun yeniden incelemeye alınır.
            </p>
          )}
          <div className="identity-form-actions">
            <button className="button primary" disabled={busy}>
              {busy ? "Gönderiliyor…" : "İncelemeye gönder"}
            </button>
            {identity && (
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                onClick={() => setEditing(false)}
              >
                Vazgeç
              </button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
