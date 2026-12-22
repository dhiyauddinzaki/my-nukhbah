import { redirect } from "next/navigation";
import { BookOpen, ChartNoAxesColumn, FileText } from "lucide-react";
import { MosqueHeaderScene } from "@/components/mosque-header-scene";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme";
import { APP_CONFIG } from "@/config/constants";
import { getSupabaseConfig } from "@/features/auth/config";
import { ForgotPasswordForm } from "@/features/auth/forgot-password-form";
import { LoginForm } from "@/features/auth/login-form";
import { home } from "@/features/auth/permissions";
import { getActiveProfile } from "@/features/auth/session";

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await getActiveProfile();
  if (profile) redirect(home[profile.role]);
  const params = await searchParams;

  return (
    <main className="login-page">
      <div className="login-shell">
        <section className="login-hero hero">
          <MosqueHeaderScene />
          <div className="login-brand row g12">
            <span className="login-logo"><Logo size={48} /></span>
            <div>
              <p className="serif t24 w7">{APP_CONFIG.name}</p>
              <p className="t12 login-brand-sub">{APP_CONFIG.pesantrenName}</p>
            </div>
          </div>
          <div className="login-hero-copy">
            <p className="ar login-arabic">وَرَتِّلِ ٱلْقُرْءَانَ تَرْتِيلًا</p>
            <h1 className="serif">Istiqamah itu dicatat, bukan diingat-ingat.</h1>
            <p>Mutabaah yaumiyyah santri dalam satu portal: jurnal harian, target tahfizh, rekap otomatis, dan portfolio perkembangan.</p>
          </div>
          <div className="login-chips row wrap g12">
            <span className="hchip"><BookOpen className="size-4" aria-hidden />Jurnal Al-Quran</span>
            <span className="hchip"><ChartNoAxesColumn className="size-4" aria-hidden />Rekap otomatis</span>
            <span className="hchip"><FileText className="size-4" aria-hidden />Portfolio PDF</span>
          </div>
        </section>
        <section className="login-form-panel">
          <div className="login-theme-toggle"><ThemeToggle /></div>
          <div className="login-form-content">
            <div>
              <p className="eyebrow login-eyebrow">Assalamu’alaikum</p>
              <h2 className="serif login-title">Masuk ke akun Anda</h2>
              <p className="login-description">Gunakan akun yang diberikan oleh admin pesantren.</p>
            </div>
            {params.passwordUpdated === "1" && (
              <p role="status" className="login-status">Kata sandi berhasil diperbarui. Silakan masuk kembali.</p>
            )}
            {params.reset && (
              <p role="alert" className="login-alert">Tautan reset tidak valid atau sudah kedaluwarsa. Minta tautan baru.</p>
            )}
            <LoginForm configured={!!getSupabaseConfig()} />
            <details className="login-reset">
              <summary>Lupa kata sandi?</summary>
              <ForgotPasswordForm configured={!!getSupabaseConfig()} />
            </details>
            <div className="alert tone-sky login-help"><p>Belum punya akun atau lupa sandi? Hubungi admin pesantren.</p></div>
            <p className="login-copyright">© 2026 Pesantren Hidayatullah Yogyakarta</p>
          </div>
        </section>
      </div>
    </main>
  );
}
