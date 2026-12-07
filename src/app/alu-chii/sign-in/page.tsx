"use client";
// ALU-CHII sign-in: an ALU email is enough, no password. The server checks the domain and
// remembers the email; the middleware then lets the visitor open ALU-CHII.
import { useRef, useState } from "react";
import { Playfair_Display } from "next/font/google";
import { ArrowRight } from "lucide-react";
import { validateEmail } from "@/lib/auth-rules";
import { ALU_CHII_LANDING } from "@/lib/landing";
import { AuthShell, AuthPanel } from "@/components/auth/auth-shell";

const PRIMARY = "#14306B";
const HOVER = "#0B2145";
const TEXT = "#172B4D";
const SECONDARY = "#5E6C84";
const ERROR = "#B42318";

const playfair = Playfair_Display({ subsets: ["latin"], weight: "600", display: "swap" });

export default function AluChiiSignIn() {
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const problem = touched ? validateEmail(email) : null;
  const message = error ?? problem;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    setError(null);
    if (validateEmail(email)) return inputRef.current?.focus();
    setBusy(true);
    const res = await fetch("/api/alu-chii-access", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim() }),
    }).catch(() => null);
    if (!res?.ok) {
      const body = await res?.json().catch(() => null);
      setError(body?.error ?? "ALU-CHII could not be opened. Try again shortly.");
      setBusy(false);
      return inputRef.current?.focus();
    }
    window.location.href = ALU_CHII_LANDING;
  }

  return (
    <AuthShell>
      <AuthPanel>
            <h1 className={playfair.className} style={{ fontSize: 34, fontWeight: 600, color: TEXT, lineHeight: 1.05, letterSpacing: "-0.015em" }}>
              ALU-CHII
            </h1>
            <p style={{ fontSize: 14, color: SECONDARY, marginTop: 8, lineHeight: 1.5 }}>
              Enter your ALU staff or intern email to open the ALU-CHII dashboard.
            </p>

            <form noValidate onSubmit={submit} style={{ marginTop: 24 }}>
              <label htmlFor="alu-email" style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "#6B7280", display: "block", marginBottom: 6 }}>
                Email address
              </label>
              <input
                ref={inputRef}
                id="alu-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                autoFocus
                value={email}
                onChange={e => { setEmail(e.target.value); setError(null); }}
                onFocus={() => setFocused(true)}
                onBlur={() => { setFocused(false); if (email) setTouched(true); }}
                placeholder="you@alueducation.com"
                aria-invalid={!!message}
                aria-describedby={message ? "alu-email-error" : undefined}
                style={{
                  width: "100%", height: 40, fontSize: 16, fontWeight: 500, color: TEXT, background: "white",
                  border: `1px solid ${message ? ERROR : focused ? PRIMARY : "#D5D8E0"}`,
                  boxShadow: focused ? "0 0 0 2px rgba(20,48,107,0.1)" : "none",
                  borderRadius: 6, padding: "0 12px", outline: "none",
                }}
              />
              {message && (
                <p id="alu-email-error" role="alert" style={{ fontSize: 12, color: ERROR, marginTop: 6, lineHeight: 1.4 }}>{message}</p>
              )}

              <button
                type="submit"
                disabled={busy}
                onMouseEnter={() => setHovered(true)}
                onMouseLeave={() => setHovered(false)}
                className="w-full flex items-center justify-center gap-2"
                style={{
                  marginTop: 18, height: 40, fontSize: 13, fontWeight: 700, color: "white",
                  background: hovered && !busy ? HOVER : PRIMARY, border: "none", borderRadius: 8,
                  cursor: busy ? "not-allowed" : "pointer", opacity: busy ? 0.7 : 1,
                }}
              >
                {busy ? "Opening ALU-CHII…" : <>Continue <ArrowRight size={18} /></>}
              </button>
            </form>

            <p style={{ fontSize: 13, color: SECONDARY, marginTop: 20, textAlign: "center" }}>
              Have a dashboard account?{" "}
              <a href="/sign-in" className="hover:underline" style={{ color: PRIMARY, fontWeight: 600 }}>Sign in with password</a>
            </p>
      </AuthPanel>
    </AuthShell>
  );
}
