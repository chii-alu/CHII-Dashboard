"use client";
import { useRouter } from "next/navigation";
import { Playfair_Display } from "next/font/google";
import { useState, useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase-client";
import HeaderDesign from "@/components/layout/header-design";
import { AuthShell, AuthPanel } from "@/components/auth/auth-shell";
import { isRole, type Role } from "@/lib/access";
import { LANDING, PORTAL_NAME } from "@/lib/landing";
import { isAluEmail, validateAnyEmail as validateEmail, validatePassword } from "@/lib/auth-rules";
import {
  ArrowRight, Check, X, Loader2,
  BarChart3, TrendingUp, Zap, FileText,
} from "lucide-react";


// ─── Palette ─────────────────────────────────────────────────────────────────
const PRIMARY   = "#14306B"; // buttons, focus (Executive KPI navy)
const HOVER     = "#0B2145";
const BORDER    = "#E3E0DA"; // warm neutral grey
const TEXT      = "#172B4D";
const SECONDARY = "#5E6C84"; // 5.3:1 on white — passes WCAG AA
const ERROR     = "#B42318";

// Where the Intervention Manager link goes. Left empty until its address is ready.
const INTERVENTION_MANAGER_HREF: string | null = null;

const CAPABILITIES = [
  { icon: BarChart3,  title: "Real Outcomes",       body: "Monitor progress toward your mission." },
  { icon: TrendingUp, title: "Impact Evidence",     body: "Data that proves change happens." },
  { icon: Zap,        title: "Strategic Insights",  body: "Evidence guiding better decisions." },
  { icon: FileText,   title: "Transform Stories",   body: "Reports that inspire action." },
] as const;

/** What the platform does — four capabilities, not a description of the org. */
const PARTNERS = [
  { src: "/logos/alu.png", alt: "African Leadership University" },
  { src: "/logos/ahc.jpg", alt: "Africa Health Collaborative" },
  { src: "/logos/mcf.png", alt: "Mastercard Foundation" },
];

const playfair = Playfair_Display({ subsets: ["latin"], weight: "600", display: "swap" });

const LABEL: React.CSSProperties = {
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: "0.1em",
  textTransform: "uppercase",
  color: "#6B7280",
  display: "block",
  marginBottom: 8,
};

type Phase = "form" | "verifying";
type StepStatus = "pending" | "active" | "done" | "failed";
interface Step { label: string; status: StepStatus; detail?: string }

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
/** Runs a check but keeps its step on screen for at least `ms`, so each step can be read. */
async function atLeast<T>(work: PromiseLike<T>, ms = 350): Promise<T> {
  const [result] = await Promise.all([work, sleep(ms)]);
  return result;
}

/** Plain-language message for a Supabase sign-in error. */
function signInMessage(err: { message?: string; status?: number; code?: string }): string {
  const m = (err.message ?? "").toLowerCase();
  if (err.code === "email_not_confirmed" || m.includes("not confirmed")) return "This email has not been confirmed yet. Open the confirmation email, or ask an administrator.";
  if (err.status === 429 || m.includes("rate limit")) return "Too many attempts. Wait a few minutes, then try again.";
  if (m.includes("fetch") || m.includes("network")) return "The sign-in service could not be reached. Check your connection and try again.";
  return "Email or password is not correct.";
}

export default function LoginPage() {
  const router = useRouter();
  const [phase, setPhase]               = useState<Phase>("form");
  const [steps, setSteps]               = useState<Step[]>([]);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [focused, setFocused]           = useState<string | null>(null);
  const [hovered, setHovered]           = useState(false);
  const [email, setEmail]               = useState("");
  const loading = phase !== "form";
  const [password, setPassword]         = useState("");
  const [touched, setTouched]           = useState({ email: false, password: false });
  const [submitted, setSubmitted]       = useState(false);
  const [passwordRequired, setPasswordRequired] = useState(false); // set when the email is not an Executive account
  const [error, setError]               = useState<string | null>(null);
  const [notice, setNotice]             = useState<string | null>(null);
  const emailRef    = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const messages: Record<string, string> = {
      "no-access": "Your account does not have access to a dashboard. Ask an administrator.",
      "link-expired": "That link has expired or was already used. Request a new one.",
      "session": "Please sign in to continue.",
      "signin-incomplete": "Google sign-in didn't finish. Please click Continue with Google again, once, and wait for it to open.",
      "access-requested": "Your request for access has been sent. You'll get an email with a sign-in link once it is approved.",
      "access-rejected": "Your request for access was not approved. Contact the CHII team if you think this is a mistake.",
    };
    const code = new URLSearchParams(window.location.search).get("error");
    if (code === "access-requested") setNotice(messages[code]);
    else if (code && messages[code]) setError(messages[code]);
  }, []);

  // Once a complete ALU email is typed, ask whether it needs a password. Executive accounts and
  // new ALU emails don't, so the password box disappears for them.
  const [emailOnly, setEmailOnly] = useState(false);
  useEffect(() => {
    const em = email.trim();
    if (validateEmail(em)) { setEmailOnly(false); return; }
    let active = true;
    const timer = setTimeout(async () => {
      const res = await fetch("/api/sign-in-method", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: em }),
      }).catch(() => null);
      const body = await res?.json().catch(() => null);
      if (active) setEmailOnly(body?.password === false);
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [email]);

  // Field checks. A field's error shows once it has been left (blurred) or Sign in was pressed.
  const emailProblem    = validateEmail(email);
  // The password may be left blank: Executive accounts sign in with their email alone.
  const passwordProblem = password
    ? validatePassword(password)
    : passwordRequired ? "Enter your password. This dashboard account needs one to sign in." : null;
  const emailMessage    = (touched.email || submitted) ? emailProblem : null;
  const passwordMessage = (touched.password || submitted || passwordRequired) ? passwordProblem : null;

  // Emails a reset link to the address typed above. The link opens /reset-password.
  async function sendResetLink() {
    setError(null);
    setNotice(null);
    setTouched(t => ({ ...t, email: true }));
    if (validateEmail(email)) {
      emailRef.current?.focus();
      return;
    }
    const { error: resetError } = await createClient().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    if (resetError) {
      setError("The reset link could not be sent. Try again shortly.");
      return;
    }
    setNotice("If this email has an account, a reset link has been sent to it.");
  }

  // Checks the fields, moves focus to the first wrong one, and signs in only when both are right.
  function submit(e?: React.FormEvent, override?: { email: string; password: string }) {
    e?.preventDefault();
    const em = (override?.email ?? email).trim();
    const pw = override?.password ?? password;
    setSubmitted(true);
    setNotice(null);
    if (validateEmail(em)) {
      emailRef.current?.focus();
      return;
    }
    if (emailOnly) {
      void signInWithEmailOnly(em);
      return;
    }
    if (pw && validatePassword(pw)) {
      passwordRef.current?.focus();
      return;
    }
    void (pw ? signIn(em, pw) : signInWithEmailOnly(em));
  }

  /** Email only: Executive accounts open Executive; ALU emails with no account or role open
   *  Executive too (EXEC role: Executive, HEMP, HENT and HECO). Accounts with another role are sent back to type
   *  their password. ALU-CHII opens only from its own sign-in page. */
  async function signInWithEmailOnly(em: string) {
    setError(null);
    const update = (i: number, patch: Partial<Step>) =>
      setSteps(s => s.map((step, j) => (j === i ? { ...step, ...patch } : step)));
    setSteps([
      { label: "Checking your email", status: "active" },
      { label: "Looking up your dashboard role", status: "pending" },
      { label: "Opening your dashboard", status: "pending" },
    ]);
    setPhase("verifying");

    // 1–2. The server finds the account, checks it is Executive, and starts the session.
    const res = await atLeast(
      fetch("/api/email-sign-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: em }),
      }).catch(() => null)
    );
    const body = await res?.json().catch(() => null);
    if (body?.needsPassword) {
      // Not an Executive account: back to the form to type the password.
      setPasswordRequired(true);
      setPhase("form");
      setTimeout(() => passwordRef.current?.focus(), 0);
      return;
    }
    // Emails without ALU access: approved ones get an emailed sign-in link; others become a request.
    if (body?.checkEmail || body?.requested || body?.rejected) {
      setSteps([]);
      setPhase("form");
      if (body.checkEmail) setNotice(`We've emailed a sign-in link to ${em}. Open it on this or any device to sign in. It works once.`);
      else if (body.requested) setNotice("Your request for access has been sent to the CHII team. You'll get an email with a sign-in link once it is approved.");
      else setError("Your request for access was not approved. Contact the CHII team if you think this is a mistake.");
      return;
    }
    if (!res?.ok || !body?.ok || !isRole(body.role)) {
      update(0, { status: "failed", label: "Sign-in failed", detail: body?.error ?? "The sign-in service could not be reached. Check your connection and try again." });
      return;
    }
    const role: Role = body.role;
    update(0, { status: "done", label: "Email recognised" });
    update(1, { status: "done", label: `Role found: ${PORTAL_NAME[role]}` });

    // 3. Open the dashboard. The server checks the role again before the page loads.
    update(2, { status: "active", label: `Opening the ${PORTAL_NAME[role]} portal` });
    router.push(LANDING[role]);
  }

  /** Signs in and shows each real check as a step: password, then role, then the dashboard. */
  async function signIn(em: string, pw: string) {
    setError(null);
    const update = (i: number, patch: Partial<Step>) =>
      setSteps(s => s.map((step, j) => (j === i ? { ...step, ...patch } : step)));
    setSteps([
      { label: "Checking your email and password", status: "active" },
      { label: "Looking up your dashboard role", status: "pending" },
      { label: "Opening your dashboard", status: "pending" },
    ]);
    setPhase("verifying");
    const supabase = createClient();

    // 1. Supabase Auth checks the password and starts the session.
    const { data: auth, error: signInError } = await atLeast(supabase.auth.signInWithPassword({ email: em, password: pw }));
    if (signInError || !auth.user) {
      update(0, { status: "failed", label: "Sign-in failed", detail: signInMessage(signInError ?? {}) });
      return;
    }
    update(0, { status: "done", label: "Email and password verified" });
    update(1, { status: "active" });

    // 2. The role in `profiles` decides which dashboard opens.
    const { data: profile, error: roleError } = await atLeast(
      supabase.from("profiles").select("role").eq("id", auth.user.id).maybeSingle()
    );
    if (roleError) {
      await supabase.auth.signOut();
      update(1, { status: "failed", label: "Role could not be checked", detail: "Your role could not be read. Try again in a moment." });
      return;
    }
    const role: Role | null = isRole(profile?.role) ? profile.role : null;
    if (!role) {
      await supabase.auth.signOut();
      update(1, { status: "failed", label: "No dashboard access", detail: "This account has no dashboard role. Leave the password blank to open the Executive dashboard, or ask an administrator." });
      return;
    }
    update(1, { status: "done", label: `Role found: ${PORTAL_NAME[role]}` });

    // 3. Open the dashboard. The server checks the role again before the page loads.
    // ALU-CHII is never opened from here; it has its own sign-in page.
    update(2, { status: "active", label: `Opening the ${PORTAL_NAME[role]} portal` });
    router.push(LANDING[role]);
  }

  /** Back to the form after a failed step, keeping the email. */
  function retry() {
    setPassword("");
    setSubmitted(false);
    setTouched({ email: true, password: false });
    setPhase("form");
    setTimeout(() => passwordRef.current?.focus(), 0);
  }

  // Signs in with Google. Google returns to /auth/callback, which checks the role.
  async function signInWithGoogle() {
    setError(null);
    setNotice(null);
    setGoogleLoading(true);
    // Ask Supabase first whether Google sign-in is switched on; otherwise the browser lands on a raw
    // "provider is not enabled" error page instead of staying here with a message.
    try {
      const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
      const settings = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: key } }).then(r => r.json());
      if (settings?.external && settings.external.google === false) {
        setError("Google sign-in isn't available yet. Please sign in with your email for now.");
        setGoogleLoading(false);
        return;
      }
    } catch {
      // If the check itself fails, carry on and let Supabase answer.
    }
    const { error: oauthError } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (oauthError) {
      setError("Google sign-in could not start. Try again shortly.");
      setGoogleLoading(false);
    }
  }

  const field = (name: string, invalid: boolean): React.CSSProperties => ({
    width: "100%",
    height: 36,
    fontSize: 16, // 16px stops iOS and Android zooming in on focus
    fontWeight: 500,
    color: TEXT,
    background: "white",
    border: `1px solid ${invalid ? ERROR : focused === name ? PRIMARY : "#D5D8E0"}`,
    boxShadow: focused === name
      ? `0 0 0 2px rgba(20,48,107,0.1), inset 0 0 0 1px ${invalid ? ERROR : PRIMARY}`
      : "none",
    borderRadius: 6,
    padding: "0 12px",
    outline: "none",
    transition: "border-color .15s, box-shadow .15s",
  });

  if (phase === "verifying") {
    // Same frame as the form: steps on the left, navy brand panel on the right (desktop).
    return (
      <AuthShell>
        <AuthPanel maxWidth="24rem">
          <Verifying email={email.trim()} steps={steps} onRetry={retry} />
        </AuthPanel>
      </AuthShell>
    );
  }

  return (
    <Shell>
      {/* ══ LEFT (form panel) ════════════════════════════════════════ */}
      <AuthPanel>

          <h1 className={`${playfair.className} chii-title`} style={{ fontSize: 34, fontWeight: 600, color: TEXT, lineHeight: 1.05, letterSpacing: "-0.015em", marginBottom: 6 }}>
            Welcome Back
          </h1>
          <p className="chii-gap" style={{ fontSize: 14, color: SECONDARY, marginTop: 8, lineHeight: 1.5, marginBottom: 0, fontWeight: 400 }}>
            Please sign in to access the dashboard
          </p>

          <button
            type="button"
            onClick={signInWithGoogle}
            disabled={loading || googleLoading}
            className="chii-gap w-full flex items-center justify-center gap-2.5"
            style={{
              marginTop: 24,
              height: 40,
              fontSize: 13,
              fontWeight: 600,
              color: TEXT,
              background: "white",
              border: `1px solid ${BORDER}`,
              borderRadius: 8,
              cursor: loading || googleLoading ? "not-allowed" : "pointer",
              opacity: loading || googleLoading ? 0.6 : 1,
              transition: "background .15s",
            }}
          >
            {googleLoading ? (
              <span
                className="animate-spin"
                style={{ width: 16, height: 16, border: "2px solid #D5D8E0", borderTopColor: PRIMARY, borderRadius: "50%", display: "inline-block" }}
              />
            ) : (
              <svg viewBox="0 0 48 48" width="16" height="16" aria-hidden>
                <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
                <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
                <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
              </svg>
            )}
            {googleLoading ? "Connecting to Google…" : "Continue with Google"}
          </button>

          <div className="chii-gap" style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 18, fontSize: 12, color: SECONDARY }}>
            <span style={{ flex: 1, height: 1, background: BORDER }} />
            or with email
            <span style={{ flex: 1, height: 1, background: BORDER }} />
          </div>

          <form noValidate onSubmit={submit} className="chii-gap" style={{ marginTop: 18 }}>

            <div style={{ marginBottom: 14 }} className="chii-gap">
              <label htmlFor="email" style={{ ...LABEL, marginBottom: 6 }}>Email address</label>
              <input
                ref={emailRef}
                id="email"
                type="email"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                value={email}
                onChange={e => { setEmail(e.target.value); setPasswordRequired(false); }}
                onFocus={() => setFocused("email")}
                onBlur={() => { setFocused(null); setTouched(t => ({ ...t, email: true })); }}
                placeholder="you@alueducation.com"
                aria-invalid={!!emailMessage}
                aria-describedby={emailMessage ? "email-error" : undefined}
                style={field("email", !!emailMessage)}
              />
              <FieldError id="email-error" message={emailMessage} />
            </div>

            {emailOnly ? (
              <p className="chii-gap" style={{ fontSize: 13, color: SECONDARY, marginTop: -4, marginBottom: 16, lineHeight: 1.45 }}>
                {isAluEmail(email)
                  ? "No password needed for this email. Sign in to open the Executive dashboard."
                  : "No password needed. We'll email you a sign-in link, or send your request to the CHII team if you're new."}
              </p>
            ) : (
            <div style={{ marginBottom: 16 }} className="chii-gap">
              <label htmlFor="password" style={{ ...LABEL, marginBottom: 6 }}>Password</label>
              <div style={{ position: "relative" }}>
                <input
                  ref={passwordRef}
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  onFocus={() => setFocused("password")}
                  onBlur={() => { setFocused(null); setTouched(t => ({ ...t, password: true })); }}
                  placeholder="••••••••"
                  aria-invalid={!!passwordMessage}
                  aria-describedby={passwordMessage ? "password-error" : undefined}
                  style={{ ...field("password", !!passwordMessage), paddingRight: 66 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  style={{
                    position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)",
                    fontSize: 13, fontWeight: 500, color: "#9CA3AF",
                    background: "none", border: "none", cursor: "pointer", padding: 0,
                  }}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
              <FieldError id="password-error" message={passwordMessage} />
            </div>
            )}

            <div className="flex items-center justify-between chii-gap" style={{ marginBottom: 18 }}>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" defaultChecked style={{ accentColor: PRIMARY, width: 16, height: 16 }} />
                <span style={{ fontSize: 13, color: SECONDARY }}>Remember me</span>
              </label>
              {!emailOnly && (
                <button
                  type="button"
                  onClick={sendResetLink}
                  className="hover:underline"
                  style={{ fontSize: 13, fontWeight: 500, color: PRIMARY, background: "none", border: "none", cursor: "pointer", padding: 0 }}
                >
                  Forgot password?
                </button>
              )}
            </div>

            {error && (
              <p role="alert" style={{ fontSize: 13, color: ERROR, marginBottom: 12, lineHeight: 1.4 }}>{error}</p>
            )}
            {notice && (
              <p role="status" style={{ fontSize: 13, color: "#166534", marginBottom: 12, lineHeight: 1.4 }}>{notice}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              onMouseEnter={() => setHovered(true)}
              onMouseLeave={() => setHovered(false)}
              className="w-full flex items-center justify-center gap-2"
              style={{
                height: 40,
                fontSize: 13,
                fontWeight: 700,
                letterSpacing: "0.01em",
                color: "white",
                background: hovered && !loading ? HOVER : PRIMARY,
                border: "none",
                borderRadius: 8,
                cursor: loading ? "not-allowed" : "pointer",
                opacity: loading ? 0.7 : 1,
                transform: hovered && !loading ? "translateY(-0.5px)" : "none",
                boxShadow: hovered && !loading
                  ? "0 4px 12px rgba(20,48,107,0.18)"
                  : "0 1px 3px rgba(0,0,0,0.08)",
                transition: "background .15s, transform .15s, box-shadow .15s",
              }}
            >
              {loading ? (
                <span
                  className="animate-spin"
                  style={{
                    width: 18, height: 18,
                    border: "2px solid rgba(255,255,255,0.35)",
                    borderTopColor: "white",
                    borderRadius: "50%",
                    display: "inline-block",
                  }}
                />
              ) : (
                <>Sign in <ArrowRight size={18} /></>
              )}
            </button>
          </form>

          {/* Intervention Manager link — shown once its address is set */}
          {INTERVENTION_MANAGER_HREF && (
            <p style={{ fontSize: 13, textAlign: "center", marginTop: 10 }}>
              <a href={INTERVENTION_MANAGER_HREF} className="hover:underline" style={{ color: PRIMARY, fontWeight: 600 }}>
                Go to Intervention Manager →
              </a>
            </p>
          )}

          {/* Partners — centred under a rule. They sit on the white panel because
              the logo files have an opaque white background baked in. */}
          <div className="chii-partners" style={{ borderTop: `1px solid ${BORDER}`, marginTop: 16, paddingTop: 14 }}>
            <p style={{ ...LABEL, textAlign: "center", marginBottom: 12 }}>
              In partnership with
            </p>
            <div className="flex items-center justify-center gap-8">
              {PARTNERS.map(p => (
                <img
                  key={p.src}
                  src={p.src}
                  alt={p.alt}
                  className="chii-partner-logo"
                  style={{ height: 48, width: "auto", objectFit: "contain", display: "block" }}
                />
              ))}
            </div>
          </div>
      </AuthPanel>

      {/* ══ RIGHT (brand panel) — desktop only; phones get the single form column ══ */}
      <div
        className="relative hidden lg:flex w-[50%] flex-col overflow-hidden px-12 py-10"
        style={{ background: "#102C5E" }}
      >
        <div className="relative z-10 flex flex-col h-full justify-between">
          {/* Logo */}
          <img
            src="/logos/CHII-Logo.png"
            alt="Centre for Health Innovation and Impact"
            style={{ height: 40, width: "auto", objectFit: "contain", display: "block", flexShrink: 0, marginBottom: 28 }}
          />

          {/* Mission narrative */}
          <div style={{ marginBottom: 32 }}>
            <p style={{ fontSize: 15, lineHeight: 1.8, color: "white", fontWeight: 500, maxWidth: "340px", margin: 0 }}>
              Explore how CHII builds the evidence base for health innovation across Africa, tracking how young people move through programmes into dignified work, ventures, and lasting impact on health systems across the continent.
            </p>
          </div>

          {/* Capabilities */}
          <div style={{ marginBottom: 24 }}>
            <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "rgba(255,255,255,0.5)", marginBottom: 20 }}>
              Platform Capabilities
            </p>
            <ul className="flex flex-col" style={{ listStyle: "none", margin: 0, padding: 0, gap: 18, maxWidth: "340px" }}>
              {CAPABILITIES.map(({ icon: Icon, title, body }) => (
                <li key={title} className="flex items-start gap-3">
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      minWidth: 32,
                      borderRadius: 8,
                      background: "rgba(255,255,255,0.08)",
                      border: "1px solid rgba(255,255,255,0.15)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      marginTop: 1,
                    }}
                  >
                    <Icon size={16} color="white" strokeWidth={1.5} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <p style={{ fontSize: 13, fontWeight: 600, color: "white", lineHeight: 1.3, margin: 0, marginBottom: 2 }}>{title}</p>
                    <p style={{ fontSize: 12.5, color: "rgba(255,255,255,0.7)", lineHeight: 1.5, margin: 0 }}>{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Copyright */}
          <p style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", flexShrink: 0, margin: 0 }}>
            © 2026 CHII · African Leadership University
          </p>
        </div>
      </div>
    </Shell>
  );
}

/** The card and page frame (shared AuthShell). Phones: one full-screen column with the logo bar. */
function Shell({ children }: { children: React.ReactNode }) {
  return <AuthShell aside={false}>{children}</AuthShell>;
}

/** Inline error under a field. */
function FieldError({ id, message }: { id: string; message: string | null }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" style={{ fontSize: 12, color: ERROR, marginTop: 6, lineHeight: 1.4 }}>
      {message}
    </p>
  );
}

/** The step screen after Sign in. Each step is ticked only when its real check has passed;
 *  a failed check shows a cross, the reason, and a way back to the form. */
function Verifying({ email, steps, onRetry }: { email: string; steps: Step[]; onRetry: () => void }) {
  const failed = steps.find(s => s.status === "failed");

  return (
    <div>
      <h1 style={{ fontSize: 30, fontWeight: 600, color: TEXT, lineHeight: 1.1 }}>
        {failed ? "Could not sign you in" : "Signing you in"}
      </h1>
      <p style={{ fontSize: 13, color: SECONDARY, marginTop: 8, wordBreak: "break-all" }}>{email}</p>

      <ul aria-live="polite" className="chii-gap" style={{ listStyle: "none", padding: 0, margin: "28px 0 0", display: "flex", flexDirection: "column", gap: 16 }}>
        {steps.map((step, i) => {
          const { status } = step;
          const lit = status !== "pending";
          return (
            <li key={i} style={{ display: "flex", alignItems: "flex-start", gap: 12, opacity: lit ? 1 : 0.4 }}>
              <span
                style={{
                  width: 24, height: 24, borderRadius: "50%", flexShrink: 0,
                  display: "grid", placeItems: "center",
                  background: status === "done" ? "#16A34A" : status === "failed" ? ERROR : "white",
                  border: status === "done" || status === "failed" ? "none" : `2px solid ${status === "active" ? PRIMARY : "#D5D8E0"}`,
                }}
              >
                {status === "done" ? (
                  <Check size={14} color="white" strokeWidth={3} />
                ) : status === "failed" ? (
                  <X size={14} color="white" strokeWidth={3} />
                ) : status === "active" ? (
                  <Loader2 size={14} color={PRIMARY} className="animate-spin" />
                ) : null}
              </span>
              <span style={{ minWidth: 0, paddingTop: 2 }}>
                <span style={{ display: "block", fontSize: 14, fontWeight: lit ? 600 : 500, color: status === "failed" ? ERROR : TEXT }}>
                  {step.label}
                </span>
                {step.detail && (
                  <span role="alert" style={{ display: "block", fontSize: 13, color: SECONDARY, marginTop: 4, lineHeight: 1.45 }}>
                    {step.detail}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>

      {failed && (
        <button
          type="button"
          onClick={onRetry}
          className="w-full flex items-center justify-center"
          style={{
            marginTop: 28, height: 40, fontSize: 13, fontWeight: 700, color: "white",
            background: PRIMARY, border: "none", borderRadius: 8, cursor: "pointer",
          }}
        >
          Back to sign in
        </button>
      )}
    </div>
  );
}
