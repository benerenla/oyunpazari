"use client";
import { useState, type FormEvent } from "react";
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Gamepad2,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
export default function AuthForm({
  mode,
  busy,
  onSubmit,
  onModeChange,
}: {
  mode: "login" | "register";
  busy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onModeChange: (mode: "login" | "register") => void;
}) {
  const [visible, setVisible] = useState(false);
  const register = mode === "register";
  return (
    <div className="auth-layout">
      <aside className="auth-story">
        <div className="auth-brand">
          <span>
            <Gamepad2 size={23} />
          </span>
          <b>
            oyun<span>pazarı</span>
          </b>
        </div>
        <div className="auth-story-content">
          <span className="auth-kicker">
            <Sparkles size={14} /> OYUNUN BURADA BAŞLAR
          </span>
          <h3>
            Bir sonraki
            <br />
            seviyen burada.
          </h3>
          <p>
            Oyununu bul, favorilerini kaydet.
            <br />
            Alışverişini tek yerden takip et.
          </p>
          <div className="auth-story-points">
            <span>
              <Check size={14} /> Sana özel favori listesi
            </span>
            <span>
              <Check size={14} /> Sipariş ve teslimat takibi
            </span>
            <span>
              <Check size={14} /> Kolay ilan oluşturma
            </span>
          </div>
        </div>
        <div className="auth-story-footer">
          <ShieldCheck size={18} />
          <span>
            Hesabın sana özel.
            <small>Giriş bilgilerini kimseyle paylaşma.</small>
          </span>
        </div>
      </aside>
      <div className="auth-form-panel">
        <div
          className="auth-mode-switch"
          role="group"
          aria-label="Hesap işlemi"
        >
          <button
            type="button"
            className={!register ? "active" : ""}
            aria-pressed={!register}
            onClick={() => onModeChange("login")}
          >
            Giriş yap
          </button>
          <button
            type="button"
            className={register ? "active" : ""}
            aria-pressed={register}
            onClick={() => onModeChange("register")}
          >
            Kayıt ol
          </button>
        </div>
        <span className="auth-form-kicker">
          {register ? "OYUNPAZARI’NA KATIL" : "KALDIĞIN YERDEN DEVAM ET"}
        </span>
        <h2>{register ? "Aramıza katıl." : "Tekrar hoş geldin."}</h2>
        <p className="auth-intro">
          {register
            ? "Hesabını oluştur, oyun dünyasındaki yerini al."
            : "Favorilerin, siparişlerin ve ilanların seni bekliyor."}
        </p>
        <form onSubmit={onSubmit}>
          {register && (
            <label htmlFor="auth-name">
              Görünen adın
              <div className="auth-input">
                <UserRound size={17} />
                <input
                  id="auth-name"
                  name="name"
                  required
                  minLength={2}
                  maxLength={60}
                  autoComplete="nickname"
                  placeholder="Oyuncu adın"
                />
              </div>
            </label>
          )}
          <label htmlFor="auth-email">
            E-posta
            <div className="auth-input">
              <Mail size={17} />
              <input
                id="auth-email"
                name="email"
                required
                type="email"
                autoComplete="email"
                placeholder="oyuncu@ornek.com"
              />
            </div>
          </label>
          <label htmlFor="auth-password">
            Parola
            <div className="auth-input">
              <LockKeyhole size={17} />
              <input
                id="auth-password"
                name="password"
                required
                type={visible ? "text" : "password"}
                minLength={10}
                maxLength={72}
                autoComplete={register ? "new-password" : "current-password"}
                placeholder={register ? "En az 10 karakter" : "Parolanı gir"}
              />
              <button
                className="auth-password-toggle"
                type="button"
                aria-label={visible ? "Parolayı gizle" : "Parolayı göster"}
                aria-pressed={visible}
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </label>
          {register && (
            <>
              <p className="auth-password-hint">
                10–72 karakter kullan. Başka hesaplarında kullandığın parolayı
                seçme.
              </p>
              <details className="auth-policy">
                <summary>Kullanım ve gizlilik bilgilerini oku</summary>
                <p>
                  Hesabın için görünen adın, e-posta adresin ve parolanın
                  güvenli özeti saklanır. Sipariş ve teslimat kayıtları
                  hesabınla ilişkilendirilir. Favorilerin ve sepetin bu
                  tarayıcıda tutulur. İlan içeriklerin herkese açık olabilir;
                  özel teslimat ve banka bilgilerini ilan açıklamasında
                  paylaşma.
                </p>
              </details>
              <label className="checkbox auth-consent">
                <input type="checkbox" required />
                Kullanım koşullarını ve gizlilik bilgilerini okudum, kabul
                ediyorum.
              </label>
            </>
          )}
          <button disabled={busy} className="button primary full auth-submit">
            {busy
              ? "İşlem yapılıyor…"
              : register
                ? "Hesap oluştur"
                : "Hesabıma giriş yap"}
            <ArrowRight size={17} />
          </button>
        </form>
        <div className="auth-privacy-note">
          <ShieldCheck size={16} />
          <p>
            Parolanın kendisi saklanmaz, güvenli özeti tutulur. Banka bilgilerin
            herkese açık profilinde gösterilmez.
          </p>
        </div>
        <p className="auth-switch">
          {register ? "Zaten üye misin?" : "Hesabın yok mu?"}
          <button
            type="button"
            onClick={() => onModeChange(register ? "login" : "register")}
          >
            {register ? "Giriş yap" : "Ücretsiz üye ol"}
          </button>
        </p>
      </div>
    </div>
  );
}
