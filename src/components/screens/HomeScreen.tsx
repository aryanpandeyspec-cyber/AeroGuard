"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Home,
  Info,
  MapPin,
  Radio,
  Send,
  Share2,
  ShieldAlert,
  Sparkles,
  Wind,
  X,
} from "lucide-react";
import { buildCommunityAdvisoryText } from "@/lib/safety/engine";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AirBuddyIllustration,
  ClayButton,
  ClayCard,
  StatusPill,
  severityTone,
} from "@/components/ui/ClayPrimitives";
import type { NavTab } from "@/components/navigation/AppShell";
import type { WorkspacePayload } from "@/types/workspace";

interface HomeScreenProps {
  workspace: WorkspacePayload;
  onRefresh: () => Promise<void>;
  onNavigate: (tab: NavTab, subSection?: string) => void;
  onOpenPollutionEvent: () => void;
  onOpenLocationEdit: () => void;
}

export function HomeScreen({
  workspace,
  onRefresh,
  onNavigate,
  onOpenPollutionEvent,
  onOpenLocationEdit,
}: HomeScreenProps) {
  const [showTechDetails, setShowTechDetails] = useState(false);
  const [expandedEvidenceId, setExpandedEvidenceId] = useState<string | null>(null);
  const [broadcastSent, setBroadcastSent] = useState(false);
  const [communityCopied, setCommunityCopied] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const snapshot = workspace.snapshot;
  const safety = workspace.safety;
  if (!snapshot || !safety) return null;

  const reading = snapshot.current;
  const tone = severityTone(reading.aqi.severityLevel);
  const mood =
    reading.aqi.severityLevel === "unavailable"
      ? "unavailable"
      : snapshot.isSevereEvent || reading.aqi.severityLevel === "unhealthy"
      ? "alert"
      : "calm";

  const activeRecs = safety.recommendations.filter((r) => r.status !== "dismissed");

  async function handleRecAction(
    recId: string,
    status: "accepted" | "completed" | "dismissed",
    title: string,
    category: string,
    memberId: string | null
  ) {
    setBusyId(recId);
    setActionError(null);
    try {
      const res = await fetch(`/api/recommendations/${encodeURIComponent(recId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, title, category, memberId }),
      });
      if (!res.ok) {
        const j = await res.json();
        throw new Error(j.error || "Could not update recommendation.");
      }
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to save action.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleQuickBroadcast() {
    if (!safety) return;
    setBusyId("quick-broadcast");
    setActionError(null);
    try {
      const res = await fetch("/api/broadcasts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: snapshot?.isSevereEvent ? "Severe Air Action Plan" : "Today's Family Air Plan",
          message: safety.summary.familyMessageDraft,
          kind: snapshot?.isSevereEvent ? "air_alert" : "broadcast",
          recipientMemberIds: workspace.members.map((m) => m.id),
        }),
      });
      if (!res.ok) {
        const j = await res.json();
        throw new Error(j.error || "Could not send family broadcast.");
      }
      setBroadcastSent(true);
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Broadcast failed.");
    } finally {
      setBusyId(null);
    }
  }

  const forecastChartData = snapshot.hourlyForecast.slice(0, 12).map((pt) => ({
    time: new Date(pt.forecastFor).toLocaleTimeString("en-US", { hour: "numeric" }),
    pm25: pt.pollutants.pm25,
    aqi: pt.aqi.value,
  }));

  const measuredTimeStr = reading.measuredAt
    ? new Date(reading.measuredAt).toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "Unavailable";

  return (
    <div className="space-y-6">
      {actionError && (
        <div role="alert" className="clay-card-coral p-3.5 text-sm font-semibold text-[#9B2C2C]">
          {actionError}
        </div>
      )}

      {/* 1. DECISION-FIRST HERO BRIEFING */}
      <ClayCard tone={tone} className="relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <AirBuddyIllustration mood={mood} className="w-20 h-20 sm:w-24 sm:h-24 shrink-0" />
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill label={reading.aqi.category} level={reading.aqi.severityLevel} />
                <button
                  type="button"
                  onClick={onOpenLocationEdit}
                  className="clay-pill bg-white/80 px-3 py-1 text-xs font-bold inline-flex items-center gap-1 hover:bg-white cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#276749]" />
                  {snapshot.location.label}
                </button>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl font-extrabold leading-tight">
                {safety.summary.statusHeadline}
              </h1>
              <p className="text-sm sm:text-base text-[#24352D]/90 max-w-2xl">
                {safety.summary.changeSummary}
              </p>

              {/* Honest Data Provenance Strip */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#24352D]/80 pt-1">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Radio className="w-3.5 h-3.5" />
                  {reading.observationType === "observed_station"
                    ? `Ground Station (${reading.station?.distanceKm ?? "?"} km)`
                    : reading.observationType === "modelled_estimate"
                    ? "Atmospheric Model Estimate"
                    : "Readings Unavailable"}
                </span>
                <span>Source: {reading.providerName}</span>
                <span>Updated: {measuredTimeStr}</span>
                <span className="capitalize">Confidence: {reading.confidence}</span>
              </div>

              {snapshot.weather && (
                <div className="clay-inset bg-white/55 px-3.5 py-2 text-xs text-[#24352D] inline-flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="inline-flex items-center gap-1 font-bold text-[#276749]">
                    <Wind className="w-3.5 h-3.5" />
                    {snapshot.weather.temperatureC !== null ? `${snapshot.weather.temperatureC}°C` : "—"} ·
                    Wind {snapshot.weather.windSpeedKmh !== null ? `${snapshot.weather.windSpeedKmh} km/h` : "—"} ·
                    Humidity {snapshot.weather.relativeHumidityPct !== null ? `${snapshot.weather.relativeHumidityPct}%` : "—"}
                  </span>
                  <span>{snapshot.weather.dispersionNote}</span>
                </div>
              )}
            </div>
          </div>

          {/* Compact AQI Readout (Supports decision, does not dominate) */}
          <div className="clay-card px-5 py-4 min-w-[180px] text-center shrink-0">
            <p className="text-xs font-bold uppercase tracking-wider text-[#52675D]">
              Local AQI
            </p>
            <p className="font-display text-4xl font-extrabold mt-1">
              {reading.aqi.value !== null ? reading.aqi.value : "—"}
            </p>
            <p className="text-xs font-semibold text-[#52675D] mt-1">
              {reading.aqi.standardLabel}
            </p>
            {reading.aqi.dominantPollutant && (
              <p className="text-xs font-bold text-[#276749] mt-1 uppercase">
                Main: {reading.aqi.dominantPollutant.replace("pm25", "PM2.5").replace("pm10", "PM10")}
              </p>
            )}
          </div>
        </div>

        {/* Provider warnings if any */}
        {reading.warnings.length > 0 && (
          <div className="mt-4 clay-inset bg-white/60 px-4 py-2.5 text-xs text-[#24352D] flex items-start gap-2">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#276749]" />
            <div>{reading.warnings[0]}</div>
          </div>
        )}

        {/* Quick Decision Actions */}
        <div className="mt-5 flex flex-wrap gap-3">
          <ClayButton type="button" onClick={() => onNavigate("aero")}>
            <Sparkles className="w-4 h-4" />
            Ask Aero About Today
          </ClayButton>
          <ClayButton
            type="button"
            variant="soft"
            onClick={handleQuickBroadcast}
            disabled={busyId === "quick-broadcast"}
          >
            <Send className="w-4 h-4" />
            {broadcastSent ? "Sent to Family!" : "Tell Family Today's Plan"}
          </ClayButton>
          <ClayButton
            type="button"
            variant="secondary"
            onClick={async () => {
              const text = buildCommunityAdvisoryText(snapshot, safety.summary);
              try {
                if (navigator.share) {
                  await navigator.share({ title: "AEROGUARD Community Update", text });
                } else {
                  await navigator.clipboard.writeText(text);
                }
                setCommunityCopied(true);
                setTimeout(() => setCommunityCopied(false), 3000);
              } catch {
                // Ignore user-cancelled share dialog
              }
            }}
          >
            <Share2 className="w-4 h-4" />
            {communityCopied ? "Copied for Community!" : "Share with Neighbors"}
          </ClayButton>
          {snapshot.isSevereEvent && (
            <ClayButton type="button" variant="danger" onClick={onOpenPollutionEvent}>
              <ShieldAlert className="w-4 h-4" />
              Pollution Event Checklist
            </ClayButton>
          )}
        </div>
      </ClayCard>

      {/* 2. FIVE-QUESTION SNAPSHOT GRID */}
      <div className="grid md:grid-cols-3 gap-4">
        <ClayCard tone="ivory" className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#276749]">
            <Home className="w-4 h-4" />
            <span>Inside Your Home</span>
          </div>
          <p className="text-sm font-semibold leading-relaxed">{safety.summary.indoorReminder}</p>
          <button
            type="button"
            onClick={() => onNavigate("family", "home-coach")}
            className="text-xs font-bold text-[#276749] underline cursor-pointer"
          >
            Open Home Air Coach ({workspace.rooms.length} room{workspace.rooms.length === 1 ? "" : "s"}) →
          </button>
        </ClayCard>

        <ClayCard tone="sky" className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#2B6CB0]">
            <Clock className="w-4 h-4" />
            <span>Better-Time Finder</span>
          </div>
          <p className="text-sm font-semibold leading-relaxed">
            {safety.betterTime.available && safety.betterTime.windowLabel
              ? `Relatively lighter window: ${safety.betterTime.windowLabel} (${safety.betterTime.expectedCategory})`
              : "No clearly lower-pollution window found"}
          </p>
          <p className="text-xs text-[#52675D]">{safety.betterTime.explanation}</p>
        </ClayCard>

        <ClayCard tone="lavender" className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#553C9A]">
            <AlertTriangle className="w-4 h-4" />
            <span>Family Activities Checked</span>
          </div>
          <p className="text-sm font-semibold">
            {workspace.activities.length > 0
              ? `${workspace.activities.filter((a) => a.isOutdoor).length} outdoor routine(s) monitored across ${workspace.members.length} family member(s).`
              : "No daily activities saved yet."}
          </p>
          <button
            type="button"
            onClick={() => onNavigate("family", "scheduler")}
            className="text-xs font-bold text-[#553C9A] underline cursor-pointer"
          >
            Review Family Schedule →
          </button>
        </ClayCard>
      </div>

      {/* 3. TODAY'S PERSONALIZED RECOMMENDATIONS */}
      <section aria-labelledby="recs-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="recs-heading" className="font-display text-xl font-extrabold">
            Recommended Household Actions
          </h2>
          <span className="text-xs font-semibold text-[#52675D]">
            {activeRecs.length} active · Rule-verified
          </span>
        </div>

        <div className="space-y-3">
          {activeRecs.map((rec) => {
            const isExpanded = expandedEvidenceId === rec.id;
            const priorityTone =
              rec.priority === "urgent"
                ? "coral"
                : rec.priority === "high"
                ? "amber"
                : rec.category === "indoor"
                ? "mint"
                : "ivory";

            return (
              <ClayCard key={rec.id} tone={priorityTone} className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="clay-pill bg-white/80 px-2.5 py-0.5 text-xs font-bold uppercase">
                        {rec.priority} · {rec.category}
                      </span>
                      {rec.memberName && (
                        <span className="clay-pill bg-[#24352D] text-white px-2.5 py-0.5 text-xs font-semibold">
                          For {rec.memberName}
                        </span>
                      )}
                      {rec.status !== "active" && (
                        <span className="clay-pill bg-[#276749] text-white px-2.5 py-0.5 text-xs font-bold capitalize">
                          {rec.status}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-lg font-bold">{rec.title}</h3>
                    <p className="text-sm leading-relaxed">{rec.actionSummary}</p>
                  </div>

                  <div className="flex flex-wrap sm:flex-nowrap gap-2 shrink-0">
                    {rec.status !== "completed" && (
                      <ClayButton
                        type="button"
                        size="sm"
                        disabled={busyId === rec.id}
                        onClick={() =>
                          handleRecAction(rec.id, "completed", rec.title, rec.category, rec.memberId)
                        }
                      >
                        <Check className="w-3.5 h-3.5" />
                        Done
                      </ClayButton>
                    )}
                    {rec.status === "active" && (
                      <ClayButton
                        type="button"
                        size="sm"
                        variant="soft"
                        disabled={busyId === rec.id}
                        onClick={() =>
                          handleRecAction(rec.id, "accepted", rec.title, rec.category, rec.memberId)
                        }
                      >
                        Plan It
                      </ClayButton>
                    )}
                    <button
                      type="button"
                      aria-label={`Dismiss ${rec.title}`}
                      disabled={busyId === rec.id}
                      onClick={() =>
                        handleRecAction(rec.id, "dismissed", rec.title, rec.category, rec.memberId)
                      }
                      className="clay-btn bg-white/70 px-2.5 py-2 text-xs text-[#52675D] hover:bg-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-[#24352D]/10">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedEvidenceId(isExpanded ? null : rec.id)}
                    className="text-xs font-bold text-[#276749] inline-flex items-center gap-1 cursor-pointer clay-focus"
                  >
                    {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    Why this matters &amp; evidence ({rec.evidence.length})
                  </button>
                  <span className="text-[11px] text-[#52675D]">Rule {rec.ruleVersion}</span>
                </div>

                {isExpanded && (
                  <div className="clay-inset bg-white/70 p-3.5 space-y-2 text-xs">
                    <p className="font-semibold text-[#24352D]">{rec.whyItMatters}</p>
                    <ul className="space-y-1 text-[#52675D]">
                      {rec.evidence.map((ev, i) => (
                        <li key={i}>
                          • <strong>{ev.label}:</strong> {ev.value} ({ev.source}
                          {ev.observedAt ? ` · ${new Date(ev.observedAt).toLocaleTimeString()}` : ""})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </ClayCard>
            );
          })}
        </div>
      </section>

      {/* 4. PROGRESSIVE DISCLOSURE: POLLUTANTS & 12-HOUR FORECAST */}
      <ClayCard tone="ivory" className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold">
              Environmental Details &amp; Hourly Forecast
            </h2>
            <p className="text-xs text-[#52675D]">
              Pollutant measurements, WHO 2021 guideline comparison, and 12-hour forecast trend
            </p>
          </div>
          <ClayButton
            type="button"
            variant="secondary"
            size="sm"
            aria-expanded={showTechDetails}
            onClick={() => setShowTechDetails((s) => !s)}
          >
            {showTechDetails ? "Hide Details" : "Show Pollutant Details"}
          </ClayButton>
        </div>

        {showTechDetails && (
          <div className="space-y-5 pt-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
              {[
                { label: "PM2.5", val: reading.pollutants.pm25 },
                { label: "PM10", val: reading.pollutants.pm10 },
                { label: "NO2", val: reading.pollutants.no2 },
                { label: "O3", val: reading.pollutants.o3 },
                { label: "CO", val: reading.pollutants.co },
                { label: "SO2", val: reading.pollutants.so2 },
              ].map((p) => (
                <div key={p.label} className="clay-inset p-3 text-center">
                  <p className="text-xs font-bold text-[#52675D]">{p.label}</p>
                  <p className="font-display text-lg font-extrabold mt-0.5">
                    {p.val !== null ? p.val : "—"}
                  </p>
                  <p className="text-[10px] text-[#52675D]">µg/m³</p>
                </div>
              ))}
            </div>

            {reading.aqi.whoExceedanceNotes.length > 0 && (
              <div className="clay-card-amber p-3.5 text-xs space-y-1">
                <p className="font-bold">WHO 2021 Guideline Comparison (separate from {reading.aqi.standardLabel}):</p>
                {reading.aqi.whoExceedanceNotes.map((n, i) => (
                  <p key={i}>• {n}</p>
                ))}
              </div>
            )}

            {forecastChartData.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#52675D]">
                  Next 12-Hour Modelled PM2.5 Forecast (µg/m³ — Open-Meteo Forecast)
                </p>
                <div className="h-48 w-full clay-inset p-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={forecastChartData}>
                      <XAxis dataKey="time" tick={{ fontSize: 11, fill: "#52675D" }} />
                      <YAxis tick={{ fontSize: 11, fill: "#52675D" }} width={35} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="pm25"
                        stroke="#276749"
                        fill="#A8D5B5"
                        strokeWidth={2.5}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#52675D]">Hourly forecast data is currently unavailable.</p>
            )}
          </div>
        )}
      </ClayCard>
    </div>
  );
}
