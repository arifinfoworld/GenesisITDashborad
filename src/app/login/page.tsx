"use client";

import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function handleCredentialsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage("");

    const formData = new FormData(event.currentTarget);
    const result = await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirect: false,
    });

    setIsSubmitting(false);
    if (!result || result.error) {
      setErrorMessage("The email or password is incorrect.");
      return;
    }

    toast.success("Welcome back.");
    router.replace(searchParams.get("callbackUrl") || "/dashboard");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f2f5fa] p-5 dark:bg-[#091626]">
      <section className="w-full max-w-md rounded-2xl border bg-card p-8 shadow-panel">
        <div className="mb-8">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-white">
            <span className="text-lg font-bold">IT</span>
          </div>
          <p className="text-xs font-semibold tracking-[0.18em] text-accent">OPERATIONS</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">Sign in to your dashboard</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Use your work account to continue.
          </p>
        </div>

        <form className="space-y-4" onSubmit={handleCredentialsSubmit}>
          <label className="block text-sm font-medium">
            Email address
            <input
              autoComplete="email"
              className="mt-1.5 h-11 w-full rounded-lg border bg-background px-3 text-sm"
              name="email"
              required
              type="email"
            />
          </label>
          <label className="block text-sm font-medium">
            Password
            <input
              autoComplete="current-password"
              className="mt-1.5 h-11 w-full rounded-lg border bg-background px-3 text-sm"
              name="password"
              required
              type="password"
            />
          </label>
          {errorMessage ? (
            <p className="text-sm text-danger" role="alert">
              {errorMessage}
            </p>
          ) : null}
          <Button className="w-full" disabled={isSubmitting} type="submit">
            {isSubmitting ? "Signing in..." : "Sign in"}
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
          <div className="h-px flex-1 bg-border" />
          OR
          <div className="h-px flex-1 bg-border" />
        </div>

        <Button
          className="w-full"
          onClick={() => signIn("google", { callbackUrl: "/dashboard" })}
          variant="outline"
        >
          Continue with Google
        </Button>
        <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
          New Google accounts are assigned read-only Viewer access.
        </p>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#f2f5fa] p-5 dark:bg-[#091626]">
          <div aria-label="Loading sign-in page" className="h-[420px] w-full max-w-md animate-pulse rounded-2xl border bg-card shadow-panel" />
        </main>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
