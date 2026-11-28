"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, MapPin, Search, ShieldCheck, Sparkles, Users } from "lucide-react";
import { AirBuddyIllustration, ClayButton, ClayCard } from "@/components/ui/ClayPrimitives";
import type { AgeGroup, AqiStandard } from "@/types/domain";
import type { WorkspacePayload } from "@/types/workspace";

interface PlaceResult {
  label: string;
  city: string;
  region: string | null;
  countryCode: string;
  latitude: number;
  longitude: number;
}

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
        mode === "signup"
          ? { email, password, displayName, seedDemo }
          : { email, password };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Authentication failed.");
      }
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
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: `family.${stamp}@aeroguard.local`,
          password: "aeroguard-demo-pass",
          displayName: "Meera",
          seedDemo: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not launch demo household.");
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
        {/* Friendly Welcome Panel */}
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
              <p className="text-base text-[#52675D] mt-1">
                Breathe smarter. Protect together.
              </p>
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

        {/* Auth Card */}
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

          <form onSubmit={(e) => handleSubmit(e, false)} className="space-y-4">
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
              <div
                role="alert"
                className="clay-card-coral p-3 text-sm font-semibold text-[#9B2C2C]"
              >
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
              onClick={handleInstantDemo}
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

/**
 * Progressive Onboarding Wizard (Steps 1-7 from spec, with easy Skip for optional details)
 */
export function OnboardingFlow({
  workspace,
  onComplete,
}: {
  workspace: WorkspacePayload;
  onComplete: () => Promise<void>;
}) {
  const initialStep = workspace.needsHousehold ? 2 : workspace.needsLocation ? 3 : 4;
  const [step, setStep] = useState<number>(initialStep);
  const [householdName, setHouseholdName] = useState(`${workspace.user.displayName}'s Family`);
  const [inviteCode, setInviteCode] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  // Manual fallback coordinates
  const [manualCity, setManualCity] = useState("New Delhi");
  const [manualCountry, setManualCountry] = useState("IN");
  const [manualLat, setManualLat] = useState("28.6139");
  const [manualLon, setManualLon] = useState("77.2090");
  const [manualStd, setManualStd] = useState<AqiStandard>("INDIA_CPCB");

  // Optional family member
  const [memberName, setMemberName] = useState("");
  const [memberAge, setMemberAge] = useState<AgeGroup>("child");
  const [routineTitle, setRoutineTitle] = useState("Evening Outdoor Play");
  const [routineTime, setRoutineTime] = useState("17:00");
  const [addedMemberId, setAddedMemberId] = useState<string | null>(null);

  // Optional room
  const [roomName, setRoomName] = useState("Living Room");
  const [hasPurifier, setHasPurifier] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreateHousehold(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/households", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: householdName }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not create household.");
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinHousehold() {
    if (!inviteCode.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/households", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join", inviteCode }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Invalid invite code.");
      await onComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  }

  async function handleLocationSearch(overrideQuery?: string) {
    const q = (overrideQuery ?? searchQuery).trim();
    if (q.length < 2) return;
    setSearching(true);
    setError(null);
    try {
      const res = await fetch(`/api/locations/search?q=${encodeURIComponent(q)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Search failed.");
      setSearchResults(json.results || []);
      setHasSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed.");
    } finally {
      setSearching(false);
    }
  }

  useEffect(() => {
    if (step !== 3) return;
    const q = searchQuery.trim();
    if (q.length < 3) {
      setSearchResults([]);
      setHasSearched(false);
      return;
    }
    const timer = setTimeout(() => {
      handleLocationSearch(q);
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, step]);

  async function saveLocation(place: PlaceResult, customStandard?: AqiStandard) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...place,
          ...(customStandard ? { aqiStandard: customStandard } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not save location.");
      setStep(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save location.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddMember() {
    if (!memberName.trim()) {
      setStep(5);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: memberName,
          ageGroup: memberAge,
          role: "member",
          dailyActivities: [],
          outdoorExposure: "moderate",
          sensitivities: [],
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not add member.");
      setAddedMemberId(json.member.id);
      setStep(5);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error adding member.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddRoutine() {
    const targetMemberId = addedMemberId || workspace.members[0]?.id;
    if (!targetMemberId || !routineTitle.trim()) {
      setStep(6);
      return;
    }
    setBusy(true);
    try {
      await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId: targetMemberId,
          title: routineTitle,
          category: "outdoor_sports",
          scheduledStart: routineTime,
          durationMinutes: 45,
          isOutdoor: true,
          isRecurring: true,
          recurrenceDays: ["Mon", "Wed", "Fri"],
        }),
      });
      setStep(6);
    } finally {
      setBusy(false);
    }
  }

  async function handleAddRoomAndFinish(skipRoom = false) {
    if (!skipRoom && roomName.trim()) {
      setBusy(true);
      await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: roomName,
          roomType: "living_room",
          sizeSqm: 22,
          ventilationType: "natural_windows",
          hasWindows: true,
          indoorSources: [],
          cookingExposure: "low",
          hasPurifier,
        }),
      });
      setBusy(false);
    }
    await onComplete();
  }

  return (
    <div className="min-h-screen bg-[#F8F7F0] py-8 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AirBuddyIllustration mood="calm" className="w-14 h-14" />
            <div>
              <h1 className="font-display text-2xl font-extrabold">Welcome to AEROGUARD</h1>
              <p className="text-sm text-[#52675D]">
                Step {step} of 6 · Simple household setup (skip optional steps anytime)
              </p>
            </div>
          </div>
        </div>

        {/* Progress dots */}
        <div className="flex gap-2">
          {[2, 3, 4, 5, 6].map((s) => (
            <div
              key={s}
              className={`h-2.5 flex-1 rounded-full transition ${
                step >= s ? "bg-[#276749]" : "bg-[#E2DFD2]"
              }`}
            />
          ))}
        </div>

        {error && (
          <div role="alert" className="clay-card-coral p-4 text-sm font-semibold text-[#9B2C2C]">
            {error}
          </div>
        )}

        {step === 2 && (
          <ClayCard tone="ivory" className="space-y-5">
            <div>
              <h2 className="font-display text-xl font-bold">Create your household</h2>
              <p className="text-sm text-[#52675D] mt-1">
                Give your home a friendly name so everyone shares the same air briefings.
              </p>
            </div>
            <form onSubmit={handleCreateHousehold} className="space-y-4">
              <input
                type="text"
                required
                value={householdName}
                onChange={(e) => setHouseholdName(e.target.value)}
                className="w-full clay-inset px-4 py-3 text-base outline-none clay-focus"
              />
              <ClayButton type="submit" disabled={busy} className="w-full">
                Create Household &amp; Continue
                <ArrowRight className="w-4 h-4" />
              </ClayButton>
            </form>

            <div className="border-t border-[#24352D]/10 pt-4 space-y-2">
              <p className="text-xs font-semibold text-[#52675D]">Or join an existing household with an invite code:</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="AG-XXXXXX"
                  className="flex-1 clay-inset px-3 py-2 text-sm outline-none"
                />
                <ClayButton type="button" variant="secondary" onClick={handleJoinHousehold} disabled={busy}>
                  Join
                </ClayButton>
              </div>
            </div>
          </ClayCard>
        )}

        {step === 3 && (
          <ClayCard tone="sky" className="space-y-5">
            <div className="flex items-start gap-3">
              <MapPin className="w-6 h-6 text-[#276749] shrink-0 mt-1" />
              <div>
                <h2 className="font-display text-xl font-bold">Select your neighborhood or city</h2>
                <p className="text-sm text-[#52675D] mt-1">
                  Used strictly to fetch local air quality and pick the right regional AQI standard.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleLocationSearch()}
                placeholder="Search city, town, or neighborhood (e.g., Secunderabad, Delhi, London)"
                className="flex-1 min-w-[200px] clay-inset bg-[#FCFBF6] px-4 py-3 text-sm outline-none clay-focus"
              />
              <ClayButton type="button" onClick={() => handleLocationSearch()} disabled={searching}>
                <Search className="w-4 h-4" />
                {searching ? "..." : "Find"}
              </ClayButton>
              <ClayButton
                type="button"
                variant="soft"
                disabled={busy}
                onClick={() => {
                  if (!navigator.geolocation) {
                    setError("Browser location is unavailable; please search or enter coordinates manually.");
                    return;
                  }
                  setBusy(true);
                  setError(null);
                  navigator.geolocation.getCurrentPosition(
                    async (pos) => {
                      await saveLocation({
                        label: `Current Location (${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)})`,
                        city: "Local Area",
                        region: null,
                        countryCode: manualCountry || "IN",
                        latitude: pos.coords.latitude,
                        longitude: pos.coords.longitude,
                      });
                    },
                    () => {
                      setBusy(false);
                      setError("Location permission denied. Search your town above or enter coordinates manually below.");
                    },
                    { timeout: 6000 }
                  );
                }}
              >
                <MapPin className="w-4 h-4" />
                Use GPS
              </ClayButton>
            </div>

            {searching && (
              <p className="text-xs font-semibold text-[#52675D]">Searching matching towns and neighborhoods...</p>
            )}

            {!searching && hasSearched && searchResults.length === 0 && (
              <div className="clay-inset bg-white/70 p-3 text-xs text-[#52675D]">
                No matches found for <strong>&ldquo;{searchQuery}&rdquo;</strong>. Check spelling or enter the town &amp; coordinates manually below.
              </div>
            )}

            {searchResults.length > 0 && (
              <div className="space-y-2">
                {searchResults.map((place, idx) => (
                  <button
                    key={`${place.latitude}-${idx}`}
                    type="button"
                    onClick={() => saveLocation(place)}
                    disabled={busy}
                    className="w-full text-left clay-btn bg-[#FCFBF6] px-4 py-3 flex items-center justify-between hover:bg-[#DDF3E5] cursor-pointer"
                  >
                    <div>
                      <p className="font-bold text-sm">{place.label}</p>
                      <p className="text-xs text-[#52675D]">
                        {place.latitude.toFixed(2)}, {place.longitude.toFixed(2)} · Country: {place.countryCode}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#276749]" />
                  </button>
                ))}
              </div>
            )}

            <details className="clay-inset p-3 text-sm">
              <summary className="font-bold cursor-pointer">
                Or enter coordinates / city manually
              </summary>
              <div className="grid grid-cols-2 gap-3 mt-3">
                <input
                  value={manualCity}
                  onChange={(e) => setManualCity(e.target.value)}
                  placeholder="City"
                  className="clay-card px-3 py-2 text-sm"
                />
                <input
                  value={manualCountry}
                  onChange={(e) => setManualCountry(e.target.value)}
                  placeholder="Country (e.g., IN, US, GB)"
                  className="clay-card px-3 py-2 text-sm"
                />
                <input
                  value={manualLat}
                  onChange={(e) => setManualLat(e.target.value)}
                  placeholder="Latitude"
                  className="clay-card px-3 py-2 text-sm"
                />
                <input
                  value={manualLon}
                  onChange={(e) => setManualLon(e.target.value)}
                  placeholder="Longitude"
                  className="clay-card px-3 py-2 text-sm"
                />
                <select
                  value={manualStd}
                  onChange={(e) => setManualStd(e.target.value as AqiStandard)}
                  className="col-span-2 clay-card px-3 py-2 text-sm"
                >
                  <option value="INDIA_CPCB">India CPCB AQI</option>
                  <option value="US_EPA">US EPA AQI</option>
                  <option value="EU_EAQI">European EAQI</option>
                </select>
                <ClayButton
                  type="button"
                  className="col-span-2"
                  disabled={busy}
                  onClick={() =>
                    saveLocation(
                      {
                        label: `${manualCity}, ${manualCountry}`,
                        city: manualCity,
                        region: null,
                        countryCode: manualCountry,
                        latitude: Number(manualLat) || 28.6139,
                        longitude: Number(manualLon) || 77.209,
                      },
                      manualStd
                    )
                  }
                >
                  Save Manual Location
                </ClayButton>
              </div>
            </details>
          </ClayCard>
        )}

        {step === 4 && (
          <ClayCard tone="mint" className="space-y-4">
            <div className="flex items-start gap-3">
              <Users className="w-6 h-6 text-[#276749] shrink-0 mt-1" />
              <div>
                <h2 className="font-display text-xl font-bold">Add a family member (Optional)</h2>
                <p className="text-sm text-[#52675D]">
                  Children and older adults receive tailored outdoor timing and sensitivity tips.
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Name or Nickname</label>
                <input
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  placeholder="e.g., Aarav or Grandma"
                  className="w-full clay-inset bg-[#FCFBF6] px-4 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Age Group</label>
                <select
                  value={memberAge}
                  onChange={(e) => setMemberAge(e.target.value as AgeGroup)}
                  className="w-full clay-inset bg-[#FCFBF6] px-4 py-2.5 text-sm"
                >
                  <option value="child">Child (managed by parent/guardian)</option>
                  <option value="teen">Teenager</option>
                  <option value="adult">Adult</option>
                  <option value="older_adult">Older Adult</option>
                </select>
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <ClayButton type="button" variant="soft" onClick={() => setStep(5)}>
                Skip for now
              </ClayButton>
              <ClayButton type="button" onClick={handleAddMember} disabled={busy} className="flex-1">
                {memberName.trim() ? "Save Member & Continue" : "Continue"}
                <ArrowRight className="w-4 h-4" />
              </ClayButton>
            </div>
          </ClayCard>
        )}

        {step === 5 && (
          <ClayCard tone="amber" className="space-y-4">
            <h2 className="font-display text-xl font-bold">Add a daily outdoor routine (Optional)</h2>
            <p className="text-sm text-[#52675D]">
              AEROGUARD checks this activity against hourly forecasts so you know if timing needs adjustment.
            </p>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                value={routineTitle}
                onChange={(e) => setRoutineTitle(e.target.value)}
                placeholder="e.g., Morning walk or Football"
                className="clay-inset bg-[#FCFBF6] px-4 py-2.5 text-sm"
              />
              <input
                type="time"
                value={routineTime}
                onChange={(e) => setRoutineTime(e.target.value)}
                className="clay-inset bg-[#FCFBF6] px-4 py-2.5 text-sm"
              />
            </div>
            <div className="flex gap-3 pt-2">
              <ClayButton type="button" variant="soft" onClick={() => setStep(6)}>
                Skip
              </ClayButton>
              <ClayButton type="button" onClick={handleAddRoutine} disabled={busy} className="flex-1">
                Save Routine &amp; Continue
              </ClayButton>
            </div>
          </ClayCard>
        )}

        {step === 6 && (
          <ClayCard tone="lavender" className="space-y-4">
            <h2 className="font-display text-xl font-bold">Optional: Register a key room</h2>
            <p className="text-sm text-[#52675D]">
              Helps Home Air Coach tailor ventilation and purifier guidance. You can add more rooms anytime.
            </p>
            <div className="space-y-3">
              <input
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder="Room name (e.g., Living Room, Kitchen)"
                className="w-full clay-inset bg-[#FCFBF6] px-4 py-2.5 text-sm"
              />
              <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasPurifier}
                  onChange={(e) => setHasPurifier(e.target.checked)}
                  className="w-4 h-4 accent-[#276749]"
                />
                We have an air purifier in this room
              </label>
            </div>
            <div className="flex gap-3 pt-2">
              <ClayButton type="button" variant="soft" onClick={() => handleAddRoomAndFinish(true)}>
                Skip &amp; View Briefing
              </ClayButton>
              <ClayButton
                type="button"
                onClick={() => handleAddRoomAndFinish(false)}
                disabled={busy}
                className="flex-1"
              >
                <CheckCircle2 className="w-4 h-4" />
                See My Family Air Briefing
              </ClayButton>
            </div>
          </ClayCard>
        )}
      </div>
    </div>
  );
}
