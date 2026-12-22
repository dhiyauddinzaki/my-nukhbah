"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Eye, EyeOff, LockKeyhole, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signIn } from "./actions";
import { loginSchema, type LoginInput } from "./schema";

export function LoginForm({ configured }: { configured: boolean }) {
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  return (
    <form className="login-form" noValidate onSubmit={handleSubmit(async (values) => {
      setMessage("");
      const result = await signIn(values);
      if (result?.error) setMessage(result.error);
    })}>
      <div className="field">
        <label htmlFor="email" className="label">Email / nama pengguna</label>
        <div className="input">
          <UserRound className="size-[18px]" aria-hidden />
          <input id="email" className="v" type="email" autoComplete="username" placeholder="nama@hidayatullah.id"
            aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} {...register("email")} />
        </div>
        {errors.email && <p id="email-error" className="help hayaa-error">{errors.email.message}</p>}
      </div>
      <div className="field">
        <label htmlFor="password" className="label">Kata sandi</label>
        <div className="input">
          <LockKeyhole className="size-[18px]" aria-hidden />
          <input id="password" className="v" type={showPassword ? "text" : "password"} autoComplete="current-password"
            aria-invalid={!!errors.password} aria-describedby={errors.password ? "password-error" : undefined} {...register("password")} />
          <button type="button" className="login-password-toggle" aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} onClick={() => setShowPassword((show) => !show)}>
            {showPassword ? <EyeOff className="size-[18px]" aria-hidden /> : <Eye className="size-[18px]" aria-hidden />}
          </button>
        </div>
        {errors.password && <p id="password-error" className="help hayaa-error">{errors.password.message}</p>}
      </div>
      {message && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{message}</p>}
      {!configured && <p role="status" className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">Layanan masuk belum dikonfigurasi.</p>}
      <Button type="submit" className="login-submit" disabled={!configured || isSubmitting}>
        {isSubmitting ? "Memeriksa akun…" : "Masuk"} <ArrowRight className="size-4" aria-hidden />
      </Button>
    </form>
  );
}
