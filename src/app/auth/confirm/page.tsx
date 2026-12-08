"use client";

// Where an emailed sign-in link lands. New links are no longer sent (approved emails sign in directly);
// this page stays so links already in people's inboxes still work.
// Supabase puts the new session in the address after '#'. This page saves it in the browser,
// reads the role and opens that dashboard. An expired or used link goes back to sign-in.
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase-client";
import { isRole } from "@/lib/access";
import { landingFor } from "@/lib/landing";

export default function ConfirmPage() {
  const [message, setMessage] = useState("Signing you in…");

  useEffect(() => {
    (async () => {
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      // Remove the tokens from the address bar straight away.
      window.history.replaceState(null, "", window.location.pathname);
      const access_token = hash.get("access_token");
      const refresh_token = hash.get("refresh_token");
      if (!access_token || !refresh_token) {
        // Supabase says why in the address (e.g. otp_expired: the link was too old or already used).
        if (hash.get("error_description")) console.error("[auth/confirm]", hash.get("error_code"), hash.get("error_description"));
        await fetch("/api/sign-in-failed", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: hash.get("error_code") === "otp_expired" ? "otp_expired" : "invalid_link" }) }).catch(() => null);
        window.location.replace("/sign-in?error=link-expired");
        return;
      }
      const supabase = createClient();
      const { data, error } = await supabase.auth.setSession({ access_token, refresh_token });
      if (error || !data.user) {
        await fetch("/api/sign-in-failed", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason: "invalid_link" }) }).catch(() => null);
        window.location.replace("/sign-in?error=link-expired");
        return;
      }
      const { data: profile } = await supabase.from("profiles").select("role, dashboards").eq("id", data.user.id).maybeSingle();
      if (!isRole(profile?.role)) {
        await supabase.auth.signOut();
        window.location.replace("/sign-in?error=no-access");
        return;
      }
      // Note where this sign-in came from, for the Control Panel (never blocks the sign-in).
      await fetch("/api/sign-in-location", { method: "POST" }).catch(() => null);
      setMessage("Opening your dashboard…");
      window.location.replace(landingFor(profile.role, profile.dashboards));
    })();
  }, []);

  return (
    <main style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", backgroundColor: "#F7F8FA" }}>
      <p role="status" style={{ fontSize: 15, fontWeight: 600, color: "#102C5E" }}>{message}</p>
    </main>
  );
}
