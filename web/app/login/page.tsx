"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthModal } from "@/components/auth/AuthModal";

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="min-h-screen flex items-center justify-center" />}>
      <LoginContent />
    </Suspense>
  );
}

function LoginContent() {
  const [open, setOpen] = useState(true);
  const router = useRouter();
  const params = useSearchParams();
  // Only allow same-origin relative paths. Reject absolute URLs, protocol-relative
  // (`//evil.com`), and anything not starting with a single `/` to block open redirects.
  const rawNext = params.get("next");
  const next =
    rawNext && /^\/(?!\/)/.test(rawNext) && !rawNext.includes("\\") ? rawNext : "/";

  return (
    <main className="min-h-screen flex items-center justify-center">
      <AuthModal
        open={open}
        allowGuest={false}
        onClose={() => setOpen(false)}
        onAuthenticated={() => {
          setOpen(false);
          router.push(next);
        }}
      />
    </main>
  );
}
