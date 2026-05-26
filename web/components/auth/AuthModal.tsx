"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Mode = "login" | "register" | "guest";

export function AuthModal({
  open,
  onClose,
  onAuthenticated,
  onGuestContinue,
  allowGuest = true,
}: {
  open: boolean;
  onClose: () => void;
  onAuthenticated?: () => void;
  onGuestContinue?: (info: { email: string; phone: string; name: string }) => void;
  allowGuest?: boolean;
}) {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  if (!open) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      if (mode === "guest") {
        if (!email) throw new Error("email required");
        onGuestContinue?.({ email, phone, name });
        return;
      }
      const path = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const body: Record<string, string> = { email, password };
      if (mode === "register") {
        body.name = name;
        body.phone = phone;
      }
      const res = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.detail || `request failed (${res.status})`);
      }
      onAuthenticated?.();
      router.refresh();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-cashew-800">
            {mode === "login" ? "Welcome back" : mode === "register" ? "Create account" : "Continue as guest"}
          </h2>
          <button onClick={onClose} className="text-cashew-500 hover:text-cashew-700" aria-label="Close">✕</button>
        </div>

        <div className="mt-3 flex gap-2 text-sm">
          <TabBtn active={mode === "login"} onClick={() => setMode("login")}>Log in</TabBtn>
          <TabBtn active={mode === "register"} onClick={() => setMode("register")}>Register</TabBtn>
          {allowGuest && (
            <TabBtn active={mode === "guest"} onClick={() => setMode("guest")}>Guest</TabBtn>
          )}
        </div>

        <form onSubmit={submit} className="mt-4 space-y-3">
          <Field label="Email" type="email" value={email} onChange={setEmail} required />
          {mode !== "guest" && (
            <Field label="Password" type="password" value={password} onChange={setPassword} required />
          )}
          {(mode === "register" || mode === "guest") && (
            <>
              <Field label="Name" value={name} onChange={setName} />
              <Field label="Phone" value={phone} onChange={setPhone} />
            </>
          )}
          {err && <p className="text-sm text-red-600">{err}</p>}
          <button
            disabled={busy}
            className="w-full rounded-lg bg-cashew-700 px-4 py-2 text-white font-medium hover:bg-cashew-800 disabled:opacity-50"
          >
            {busy ? "…" : mode === "login" ? "Log in" : mode === "register" ? "Create account" : "Continue"}
          </button>
        </form>
      </div>
    </div>
  );
}

function TabBtn({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex-1 rounded-lg px-3 py-1.5 ${active ? "bg-cashew-100 text-cashew-800" : "text-cashew-500 hover:bg-cashew-50"}`}
    >
      {children}
    </button>
  );
}

function Field({
  label, type = "text", value, onChange, required,
}: { label: string; type?: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  return (
    <label className="block">
      <span className="text-xs uppercase tracking-wide text-cashew-600">{label}</span>
      <input
        type={type}
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-lg border border-cashew-200 px-3 py-2 outline-none focus:border-cashew-500"
      />
    </label>
  );
}
