"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Eye, EyeOff, Laptop, Loader2, Lock, X } from "lucide-react";
import { getLoginBarbersAction, loginAdminAction } from "@/app/actions/admin";
import { cn } from "@/lib/utils/cn";

interface LoginBarber {
  id: string;
  name: string;
  title: string;
}

function getInitial(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "B";
  return trimmed.charAt(0).toLocaleUpperCase("tr-TR");
}

export default function AdminLoginPage() {
  const router = useRouter();
  const [barbers, setBarbers] = useState<LoginBarber[]>([]);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [authTarget, setAuthTarget] = useState<{
    loginType: "manager" | "barber";
    barberId: string;
    title: string;
    subtitle: string;
  } | null>(null);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  useEffect(() => {
    getLoginBarbersAction()
      .then((list) => setBarbers(list))
      .catch(() => setBarbers([]));
  }, []);

  const openPasswordPrompt = (target: {
    loginType: "manager" | "barber";
    barberId: string;
    title: string;
    subtitle: string;
  }) => {
    if (loadingId) return;
    setServerError(null);
    setModalError(null);
    setPassword("");
    setShowPassword(false);
    setAuthTarget(target);
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authTarget || loadingId) return;
    if (!password.trim()) {
      setModalError("Lütfen şifrenizi girin.");
      return;
    }
    const key =
      authTarget.loginType === "manager" ? "manager" : authTarget.barberId;
    setModalError(null);
    setLoadingId(key);
    const res = await loginAdminAction({
      login_type: authTarget.loginType,
      barber_id: authTarget.barberId,
      password: password.trim(),
    });
    if (!res.success) {
      setLoadingId(null);
      setModalError(res.message);
      return;
    }
    router.push("/admin/randevular");
    router.refresh();
  };

  const handleKasaLogin = async () => {
    if (loadingId) return;
    setServerError(null);
    setLoadingId("kasa");
    const res = await loginAdminAction({
      login_type: "kasa",
      barber_id: "",
      password: "",
    });
    if (!res.success) {
      setLoadingId(null);
      setServerError(res.message);
      return;
    }
    router.push("/admin/kasa");
    router.refresh();
  };

  const staffBarbers = barbers.filter(
    (b) =>
      b.id !== "barber-mustafa-kemal" &&
      b.name.trim().toLocaleLowerCase("tr-TR") !== "mustafa kemal"
  );

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#0d0a0c] bg-[radial-gradient(circle_at_50%_15%,rgba(125,25,44,0.22),transparent_55%)] px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        {/* Logo & Subtitle */}
        <div className="text-center space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/media/mustafakemallogo.png"
            alt="Mustafa Kemal Hair Studio"
            className="mx-auto h-36 sm:h-40 w-auto object-contain drop-shadow-[0_6px_18px_rgba(0,0,0,0.65)]"
          />
          <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.28em] text-[#d4bfb2]">
            RANDEVU SİSTEMİ
          </p>
        </div>

        {serverError && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/30 bg-red-500/15 p-3 text-center text-sm text-red-200"
          >
            {serverError}
          </div>
        )}

        {/* Featured Manager Card: Mustafa Kemal (Larger & at the Top) */}
        <button
          type="button"
          disabled={Boolean(loadingId)}
          onClick={() =>
            openPasswordPrompt({
              loginType: "manager",
              barberId: "",
              title: "Mustafa Kemal",
              subtitle: "Yönetici Berber Şifresi",
            })
          }
          className={cn(
            "group relative flex w-full items-center justify-between gap-3 rounded-3xl bg-gradient-to-br from-[#311520] via-[#1f0d14] to-[#14080d] border border-[#d8a74a]/45 px-5 py-5 text-left shadow-[0_18px_42px_rgba(0,0,0,0.55)] transition-all duration-300 cursor-pointer",
            "hover:border-[#d8a74a]/80 hover:from-[#3c1927] hover:shadow-[0_22px_48px_rgba(216,167,74,0.2)] active:scale-[0.98]",
            loadingId && loadingId !== "manager" && "opacity-60"
          )}
        >
          <div className="relative z-10 flex items-center gap-4 min-w-0">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#f3d47c] via-[#d8a74a] to-[#a67624] font-display text-2xl font-bold text-[#140e08] shadow-[0_0_24px_rgba(216,167,74,0.5)] transition-transform duration-300 group-hover:scale-105">
              {loadingId === "manager" ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                "M"
              )}
            </span>
            <div className="space-y-1 min-w-0">
              <p className="font-display text-lg sm:text-xl font-bold text-[#f7e7c0] truncate">
                Mustafa Kemal
              </p>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#d8a74a]">
                YÖNETİCİ BERBER
              </p>
            </div>
          </div>

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/media/man.png"
            alt=""
            className={cn(
              "relative z-10 shrink-0 h-28 w-auto sm:h-32 object-contain pointer-events-none select-none drop-shadow-[0_12px_20px_rgba(0,0,0,0.9)] transition-transform duration-300 ease-out origin-bottom",
              "group-hover:scale-110 group-active:scale-115",
              loadingId === "manager" && "scale-115"
            )}
          />
        </button>

        {/* Staff Barber Profile Cards Grid */}
        <div className="grid grid-cols-2 gap-4">
          {staffBarbers.map((barber) => {
            const isLoading = loadingId === barber.id;
            return (
              <button
                key={barber.id}
                type="button"
                disabled={Boolean(loadingId)}
                onClick={() =>
                  openPasswordPrompt({
                    loginType: "barber",
                    barberId: barber.id,
                    title: barber.name,
                    subtitle: "Berber Giriş Şifresi",
                  })
                }
                className={cn(
                  "group relative flex items-center justify-between gap-2 rounded-3xl bg-gradient-to-br from-[#25131a] via-[#180c11] to-[#12080c] border border-[#d8a74a]/20 px-4 py-4 text-left shadow-[0_14px_34px_rgba(0,0,0,0.45)] transition-all duration-300 cursor-pointer",
                  "hover:border-[#d8a74a]/60 hover:from-[#2e1720] hover:shadow-[0_18px_40px_rgba(216,167,74,0.16)] active:scale-[0.98]",
                  loadingId && !isLoading && "opacity-60"
                )}
              >
                <div className="relative z-10 flex flex-col items-start gap-2.5 min-w-0">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#f3d47c] via-[#d8a74a] to-[#a67624] font-display text-base font-bold text-[#140e08] shadow-[0_0_18px_rgba(216,167,74,0.4)] transition-transform duration-300 group-hover:scale-105">
                    {isLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      getInitial(barber.name)
                    )}
                  </span>
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-display text-sm sm:text-base font-bold text-[#f7e7c0] truncate">
                      {barber.name}
                    </p>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9b8d84]">
                      BERBER
                    </p>
                  </div>
                </div>

                {/* Transparent PNG Mannequin Figure flush with card bottom, +15% scale on press */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/media/man.png"
                  alt=""
                  className={cn(
                    "relative z-10 shrink-0 h-24 w-auto sm:h-28 object-contain pointer-events-none select-none drop-shadow-[0_10px_18px_rgba(0,0,0,0.85)] transition-transform duration-300 ease-out origin-bottom",
                    "group-hover:scale-110 group-active:scale-115",
                    isLoading && "scale-115"
                  )}
                />
              </button>
            );
          })}
        </div>

        {/* Kasa Paneli */}
        <button
          type="button"
          disabled={Boolean(loadingId)}
          onClick={handleKasaLogin}
          className={cn(
            "flex w-full items-center justify-between rounded-2xl border border-[#d8a74a]/30 bg-[#181316]/95 px-5 py-4 transition-all cursor-pointer",
            "hover:border-[#d8a74a]/75 hover:bg-[#21191d] hover:shadow-[0_10px_30px_rgba(216,167,74,0.14)] active:scale-[0.98]",
            loadingId && loadingId !== "kasa" && "opacity-60"
          )}
        >
          <div className="flex items-center gap-3">
            {loadingId === "kasa" ? (
              <Loader2 className="h-5 w-5 animate-spin text-[#d8a74a]" />
            ) : (
              <Laptop className="h-5 w-5 text-[#d8a74a]" />
            )}
            <div className="text-left">
              <p className="font-display text-sm font-bold text-[#f7e7c0]">
                Kasa Paneli
              </p>
              <p className="text-[10px] font-medium text-[#9b8d84]">
                Bugünkü tüm berberlerin cirosu ve günlük kasa
              </p>
            </div>
          </div>
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#d8a74a]">
            GÜNLÜK KASA
          </span>
        </button>

        {/* Bottom Helper & Back Link */}
        <div className="text-center space-y-2.5 pt-1">
          <p className="text-xs text-[#9b8d84]">
            Giriş için adınıza veya ilgili panele dokunun
          </p>
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#d8a74a] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Müşteri sitesine dön
            </Link>
          </div>
        </div>
      </div>

      {/* Password Modal */}
      {authTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm px-4">
          <div className="w-full max-w-sm rounded-3xl border border-[#d8a74a]/40 bg-gradient-to-br from-[#251219] via-[#170b10] to-[#10070a] p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#f3d47c] via-[#d8a74a] to-[#a67624] text-[#140e08]">
                  <Lock className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-display text-lg font-bold text-[#f7e7c0]">
                    {authTarget.title}
                  </p>
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#d8a74a]">
                    {authTarget.subtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={Boolean(loadingId)}
                onClick={() => setAuthTarget(null)}
                className="p-1 text-[#9b8d84] hover:text-[#f7e7c0] cursor-pointer"
                aria-label="Kapat"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/35 bg-red-500/15 px-3 py-2 text-xs text-red-200"
              >
                {modalError}
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  autoFocus
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Şifrenizi girin..."
                  className="h-12 w-full rounded-xl border border-[#d8a74a]/35 bg-[#0d070a]/80 px-4 pr-11 text-sm text-[#f7e7c0] placeholder:text-[#9b8d84]/60 focus:border-[#d8a74a] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9b8d84] hover:text-[#f7e7c0] cursor-pointer"
                  aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  disabled={Boolean(loadingId)}
                  onClick={() => setAuthTarget(null)}
                  className="h-11 flex-1 rounded-xl border border-[#d8a74a]/25 bg-transparent text-xs font-semibold text-[#d4bfb2] hover:bg-white/5 cursor-pointer"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={Boolean(loadingId)}
                  className="h-11 flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#f3d47c] via-[#d8a74a] to-[#b8862b] text-xs font-bold text-[#140e08] shadow-md hover:brightness-105 disabled:opacity-60 cursor-pointer"
                >
                  {loadingId ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Giriş...
                    </>
                  ) : (
                    "Giriş Yap"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
