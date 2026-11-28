"use client";

import React, { useState } from "react";
import { ArrowRight, ShieldCheck, Sparkles } from "lucide-react";
import { AirBuddyIllustration, ClayButton, ClayCard } from "@/components/ui/ClayPrimitives";
import { apiRequest } from "@/lib/api/client";

export function AuthScreen({ onAuthenticated }: { onAuthenticated: () => Promise<void> }) {
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent, seedDemo = false) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === "signup" ? "/api/auth/signup" : "/api/auth/signin";
      const payload =
        mode === "signup" ? { email, password, displayName, seedDemo } : { email, password };
      const json = await apiRequest<{ requiresEmailConfirmation?: boolean; message?: string }>(
        endpoint,
        { method: "POST", body: payload }
      );
      if (json.requiresEmailConfirmation) {
        setError(json.message || "Check your email inbox to confirm your account, then sign in.");
        setMode("signin");
        return;
      }
      await onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function handleInstantDemo() {
    setError(null);
    setLoading(true);
    try {
      const stamp = Date.now().toString().slice(-5);
      await apiRequest("/api/auth/signup", {
        method: "POST",
        body: {
          email: `family.${stamp}@aeroguard.local`,
          password: "aeroguard-demo-pass",
          displayName: "Meera",
          seedDemo: true,
        },
      });
      await onAuthenticated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start sample family.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8F7F0] py-10 px-4 flex items-center justify-center">
      <div className="max-w-5xl w-full grid md:grid-cols-2 gap-8 items-center">
        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 clay-pill bg-[#DDF3E5] px-4 py-1.5 text-sm font-bold text-[#276749]">
            <ShieldCheck className="w-4 h-4" />
            <span>Your family&apos;s everyday air-protection companion</span>
          </div>

          <div className="flex items-center gap-4">
            <AirBuddyIllustration mood="calm" className="w-24 h-24 shrink-0" />
            <div>
              <h1 className="font-display text-4xl font-extrabold tracking-tight text-[#24352D]">
                AEROGUARD
              </h1>
              <p className="text-base text-[#52675D] mt-1">Breathe smarter. Protect together.</p>
            </div>
          </div>

          <ClayCard tone="mint" className="space-y-3">
            <h2 className="font-display text-xl font-bold">
              Decisions first, not confusing pollution charts
            </h2>
            <p className="text-sm leading-relaxed text-[#24352D]">
              AEROGUARD turns local air measurements and hourly forecasts into clear everyday
              answers for your household—when kids can play outside, when to keep windows closed,
              how to cut indoor smoke, and lower-emission ways to travel.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2 text-xs font-semibold">
              <div className="clay-inset px-3 py-2.5">Personalized per family member</div>
              <div className="clay-inset px-3 py-2.5">Home Air Coach &amp; room tips</div>
              <div className="clay-inset px-3 py-2.5">Evidence-backed Aero AI</div>
              <div className="clay-inset px-3 py-2.5">Honest local &amp; regional AQI</div>
            </div>
          </ClayCard>
        </div>

        <ClayCard tone="ivory" className="space-y-5">
          <div className="flex gap-2 clay-inset p-1.5">
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError(null);
              }}
              className={`flex-1 py-2 rounded-xl text-sm font-bold cursor-pointer ${
                mode === "signup" ? "bg-[#276749] text-white" : "text-[#24352D]"
              }`}
            >
              Create Family Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
              className={`flex-1 py-2 rounded-xl text-sm font-bold cursor-pointer ${
                mode === "signin" ? "bg-[#276749] text-white" : "text-[#24352D]"
              }`}
            >
              Sign In
            </button>
          </div>

          <form onSubmit={(e) => void handleSubmit(e, false)} className="space-y-4">
            {mode === "signup" && (
              <div>
                <label htmlFor="auth-name" className="block text-sm font-bold mb-1">
                  Your Name or Nickname
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g., Meera"
                  className="w-full clay-inset px-4 py-3 text-sm outline-none clay-focus"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-sm font-bold mb-1">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="parent@family.org"
                className="w-full clay-inset px-4 py-3 text-sm outline-none clay-focus"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-sm font-bold mb-1">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full clay-inset px-4 py-3 text-sm outline-none clay-focus"
              />
            </div>

            {error && (
              <div role="alert" className="clay-card-coral p-3 text-sm font-semibold text-[#9B2C2C]">
                {error}
              </div>
            )}

            <ClayButton type="submit" disabled={loading} className="w-full" size="lg">
              {loading
                ? "Please wait..."
                : mode === "signup"
                ? "Start Guided Setup"
                : "Sign In to Household"}
              <ArrowRight className="w-4 h-4" />
            </ClayButton>
          </form>

          <div className="border-t border-[#24352D]/10 pt-4 space-y-2">
            <p className="text-xs text-[#52675D] text-center">
              Want to explore immediately with live New Delhi data and a sample 3-member household?
            </p>
            <ClayButton
              type="button"
              variant="secondary"
              disabled={loading}
              onClick={() => void handleInstantDemo()}
              className="w-full"
            >
              <Sparkles className="w-4 h-4" />
              Launch Sample Family Household
            </ClayButton>
          </div>
        </ClayCard>
      </div>
    </div>
  );
}
