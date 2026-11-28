"use client";

import React, { useEffect, useState } from "react";
import { LogOut, MapPin, Search, Shield, Trash2, X } from "lucide-react";
import { ClayButton, ClayCard } from "@/components/ui/ClayPrimitives";
import type { AqiStandard, ExplanationStyle } from "@/types/domain";
import type { WorkspacePayload } from "@/types/workspace";

interface PlaceResult {
  label: string;
  city: string;
  region: string | null;
  countryCode: string;
  latitude: number;
  longitude: number;
}

export function SettingsModal({
  workspace,
  onClose,
  onRefresh,
  onSignedOut,
}: {
  workspace: WorkspacePayload;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onSignedOut: () => Promise<void>;
}) {
  const [searchQ, setSearchQ] = useState("");
  const [places, setPlaces] = useState<PlaceResult[]>([]);
  const [searchedLoc, setSearchedLoc] = useState(false);
  const [style, setStyle] = useState<ExplanationStyle>(
    workspace.user.preferredExplanationStyle
  );
  const [aqiStd, setAqiStd] = useState<AqiStandard>(
    workspace.primaryLocation?.aqiStandard ?? "US_EPA"
  );
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function searchPlaces(override?: string) {
    const q = (override ?? searchQ).trim();
    if (q.length < 2) return;
    setError(null);
    try {
      const res = await fetch(`/api/locations/search?q=${encodeURIComponent(q)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Location search failed.");
      setPlaces(json.results || []);
      setSearchedLoc(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Location search unavailable.");
    }
  }

  useEffect(() => {
    const q = searchQ.trim();
    if (q.length < 3) {
      setPlaces([]);
      setSearchedLoc(false);
      return;
    }
    const timer = setTimeout(() => {
      searchPlaces(q);
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQ]);

  async function selectPlace(place: PlaceResult) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(place),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not update location.");
      await onRefresh();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save location.");
    } finally {
      setBusy(false);
    }
  }

  async function updateStandardOnly(standard: AqiStandard) {
    if (!workspace.primaryLocation) return;
    setAqiStd(standard);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: workspace.primaryLocation.label,
          city: workspace.primaryLocation.city,
          region: workspace.primaryLocation.region,
          countryCode: workspace.primaryLocation.countryCode,
          latitude: workspace.primaryLocation.latitude,
          longitude: workspace.primaryLocation.longitude,
          aqiStandard: standard,
        }),
      });
      if (!res.ok) throw new Error("Failed to switch AQI standard.");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update standard.");
    } finally {
      setBusy(false);
    }
  }

  async function updateStyle(newStyle: ExplanationStyle) {
    setStyle(newStyle);
    await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preferredExplanationStyle: newStyle }),
    });
    await onRefresh();
  }

  async function toggleConsent(
    consentType: "household_data" | "child_profile_guardian" | "location_lookup" | "notifications",
    granted: boolean
  ) {
    await fetch("/api/consents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ consentType, granted }),
    });
    await onRefresh();
  }

  async function handleSignOut() {
    await fetch("/api/auth/signout", { method: "POST" });
    await onSignedOut();
  }

  async function handleDeleteAccount() {
    await fetch("/api/auth/me", { method: "DELETE" });
    await onSignedOut();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings and Privacy Preferences"
      className="fixed inset-0 z-50 bg-[#24352D]/40 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <ClayCard tone="ivory" className="max-w-xl w-full space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-extrabold">Settings &amp; Privacy</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="clay-btn bg-[#F1EFE5] p-2 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div role="alert" className="clay-card-coral p-3 text-xs font-bold text-[#9B2C2C]">
            {error}
          </div>
        )}

        {/* Household Invite */}
        {workspace.household && (
          <div className="clay-card-mint p-4 text-sm space-y-1">
            <p className="font-bold">Household: {workspace.household.name}</p>
            <p className="text-xs">
              Invite Code (share with adult family members):{" "}
              <code className="clay-pill bg-white px-2.5 py-0.5 font-bold">
                {workspace.household.inviteCode}
              </code>
            </p>
          </div>
        )}

        {/* Location & Regional Standard */}
        <div className="space-y-3">
          <h3 className="font-display text-base font-bold flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#276749]" />
            Household Location &amp; AQI Standard
          </h3>
          <div className="flex gap-2">
            <input
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Change city, town, or neighborhood"
              className="flex-1 clay-inset px-3 py-2 text-sm"
            />
            <ClayButton type="button" size="sm" onClick={() => searchPlaces()}>
              <Search className="w-4 h-4" />
              Search
            </ClayButton>
          </div>
          {searchedLoc && places.length === 0 && (
            <p className="text-xs text-[#52675D]">No matching places found for &ldquo;{searchQ}&rdquo;.</p>
          )}
          {places.map((p, idx) => (
            <button
              key={idx}
              type="button"
              disabled={busy}
              onClick={() => selectPlace(p)}
              className="w-full text-left clay-inset px-3 py-2 text-xs font-bold hover:bg-[#DDF3E5] cursor-pointer"
            >
              {p.label} ({p.countryCode})
            </button>
          ))}
          <div>
            <label className="block text-xs font-bold mb-1">Regional AQI Methodology</label>
            <select
              value={aqiStd}
              onChange={(e) => updateStandardOnly(e.target.value as AqiStandard)}
              className="w-full clay-inset px-3 py-2 text-sm"
            >
              <option value="INDIA_CPCB">India CPCB National AQI (0–500)</option>
              <option value="US_EPA">US EPA AQI (0–500)</option>
              <option value="EU_EAQI">European Air Quality Index (1–6)</option>
            </select>
          </div>
        </div>

        {/* Default Explanation Style */}
        <div className="space-y-2">
          <label className="block font-display text-base font-bold">
            Aero AI Default Explanation Style
          </label>
          <div className="flex gap-2">
            {(["simple", "detailed", "child"] as ExplanationStyle[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => updateStyle(s)}
                className={`flex-1 py-2 rounded-xl text-xs font-bold capitalize cursor-pointer ${
                  style === s ? "bg-[#276749] text-white" : "clay-inset"
                }`}
              >
                {s === "child" ? "Child-Friendly" : s}
              </button>
            ))}
          </div>
        </div>

        {/* Consent & Privacy Controls */}
        <div className="space-y-2">
          <h3 className="font-display text-base font-bold flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#276749]" />
            Consent &amp; Data Controls
          </h3>
          {(
            [
              { key: "location_lookup", label: "Allow neighborhood coordinate lookup for air data" },
              { key: "child_profile_guardian", label: "Guardian management consent for child profiles" },
              { key: "notifications", label: "Allow household air broadcast alerts" },
            ] as const
          ).map((item) => {
            const record = workspace.consents.find((c) => c.consentType === item.key);
            const granted = record ? record.granted : true;
            return (
              <label
                key={item.key}
                className="clay-inset px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold cursor-pointer"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={granted}
                  onChange={(e) => toggleConsent(item.key, e.target.checked)}
                  className="accent-[#276749] w-4 h-4"
                />
              </label>
            );
          })}
        </div>

        {/* Sign Out & Account Deletion */}
        <div className="border-t border-[#24352D]/10 pt-4 flex flex-wrap items-center justify-between gap-3">
          <ClayButton type="button" variant="soft" size="sm" onClick={handleSignOut}>
            <LogOut className="w-4 h-4" />
            Sign Out
          </ClayButton>

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="text-xs font-bold text-[#9B2C2C] underline cursor-pointer"
            >
              Delete Account &amp; Household Data
            </button>
          ) : (
            <ClayButton type="button" variant="danger" size="sm" onClick={handleDeleteAccount}>
              <Trash2 className="w-4 h-4" />
              Confirm Permanent Deletion
            </ClayButton>
          )}
        </div>
      </ClayCard>
    </div>
  );
}
