"use client";

import React, { useState } from "react";
import { CheckCircle2, History, Leaf, ShieldCheck, Sparkles } from "lucide-react";
import { ClayButton, ClayCard } from "@/components/ui/ClayPrimitives";
import type { WorkspacePayload } from "@/types/workspace";

export function InsightsScreen({
  workspace,
  onRefresh,
}: {
  workspace: WorkspacePayload;
  onRefresh: () => Promise<void>;
}) {
  const [filter, setFilter] = useState<"all" | "personal_protection" | "emissions_reduction">("all");
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const protectionLogs = workspace.actionLogs.filter(
    (l) => l.impactCategory === "personal_protection"
  );
  const emissionLogs = workspace.actionLogs.filter(
    (l) => l.impactCategory === "emissions_reduction"
  );
  const totalCo2Saved = emissionLogs.reduce(
    (acc, item) => acc + (item.estimatedCo2SavedKg ?? 0),
    0
  );

  const visibleLogs = workspace.actionLogs.filter(
    (l) => filter === "all" || l.impactCategory === filter
  );

  const readyCount = workspace.readiness.filter((r) => r.completed).length;

  async function logSustainableChoice(choiceId: string, title: string, co2: number | null, assumptions: string) {
    setBusyKey(choiceId);
    try {
      await fetch("/api/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actionKind: "sustainable_choice",
          title,
          impactCategory: "emissions_reduction",
          estimatedCo2SavedKg: co2,
          assumptions,
        }),
      });
      await onRefresh();
    } finally {
      setBusyKey(null);
    }
  }

  async function toggleReadiness(key: string) {
    setBusyKey(key);
    try {
      await fetch("/api/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ readinessKey: key }),
      });
      await onRefresh();
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
          Sustainable Choices &amp; Family Insights
        </h1>
        <p className="text-sm text-[#52675D]">
          Tracks household protective actions separately from lower-emission daily choices
        </p>
      </div>

      {/* Summary Cards: Strictly separates Personal Protection from Emissions Avoided */}
      <div className="grid sm:grid-cols-3 gap-4">
        <ClayCard tone="mint" className="space-y-1">
          <p className="text-xs font-bold uppercase text-[#276749]">Personal Protection Actions</p>
          <p className="font-display text-3xl font-extrabold">{protectionLogs.length}</p>
          <p className="text-xs text-[#52675D]">
            Schedule adjustments, indoor air steps &amp; completed advisories (never converted into
            fabricated medical scores).
          </p>
        </ClayCard>

        <ClayCard tone="sky" className="space-y-1">
          <p className="text-xs font-bold uppercase text-[#2B6CB0]">Estimated CO2 Avoided</p>
          <p className="font-display text-3xl font-extrabold">{totalCo2Saved.toFixed(1)} kg</p>
          <p className="text-xs text-[#52675D]">
            Logged across {emissionLogs.length} sustainable choice(s). Individual trips do not
            directly alter city AQI.
          </p>
        </ClayCard>

        <ClayCard tone="lavender" className="space-y-1">
          <p className="text-xs font-bold uppercase text-[#553C9A]">Readiness Checklist</p>
          <p className="font-display text-3xl font-extrabold">
            {readyCount} / {workspace.readiness.length}
          </p>
          <p className="text-xs text-[#52675D]">
            Transparent household preparation items completed.
          </p>
        </ClayCard>
      </div>

      {/* Sustainable Daily Choices */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-extrabold flex items-center gap-2">
          <Leaf className="w-5 h-5 text-[#276749]" />
          Sustainable Daily Alternatives (Protection-First)
        </h2>
        <div className="grid md:grid-cols-2 gap-4">
          {workspace.sustainableChoices.map((c) => (
            <ClayCard
              key={c.id}
              tone={c.suitableRightNow ? "ivory" : "amber"}
              className="space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="clay-pill bg-white px-2.5 py-0.5 text-xs font-bold uppercase">
                    {c.category.replace("_", " ")}
                  </span>
                  {c.estimatedCo2SavedKg !== null && (
                    <span className="text-xs font-bold text-[#276749]">
                      ~{c.estimatedCo2SavedKg} kg CO2 est.
                    </span>
                  )}
                </div>
                <h3 className="font-display text-lg font-bold">{c.title}</h3>
                <p className="text-sm">{c.actionText}</p>
                <p className="text-xs font-semibold text-[#276749]">{c.protectionCheck}</p>
                <p className="text-[11px] text-[#52675D]">Assumptions: {c.assumptions}</p>
              </div>
              <ClayButton
                type="button"
                size="sm"
                variant={c.suitableRightNow ? "primary" : "soft"}
                disabled={!c.suitableRightNow || busyKey === c.id}
                onClick={() =>
                  logSustainableChoice(c.id, c.title, c.estimatedCo2SavedKg, c.assumptions)
                }
              >
                <Sparkles className="w-3.5 h-3.5" />
                {c.suitableRightNow ? "I Did This Today" : "Paused for Air Protection"}
              </ClayButton>
            </ClayCard>
          ))}
        </div>
      </section>

      {/* Readiness Scorecard + Air Event History */}
      <div className="grid lg:grid-cols-2 gap-6">
        <ClayCard tone="ivory" className="space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#276749]" />
            <h2 className="font-display text-lg font-bold">Family Air Readiness Scorecard</h2>
          </div>
          <div className="space-y-2">
            {workspace.readiness.map((item) => (
              <button
                key={item.key}
                type="button"
                disabled={busyKey === item.key}
                onClick={() => toggleReadiness(item.key)}
                className={`w-full text-left clay-inset p-3 flex items-start gap-3 cursor-pointer ${
                  item.completed ? "bg-[#DDF3E5]" : ""
                }`}
              >
                <CheckCircle2
                  className={`w-5 h-5 shrink-0 mt-0.5 ${
                    item.completed ? "text-[#276749]" : "text-[#52675D]/40"
                  }`}
                />
                <div>
                  <p className="text-sm font-bold">{item.label}</p>
                  <p className="text-xs text-[#52675D]">{item.description}</p>
                </div>
              </button>
            ))}
          </div>
        </ClayCard>

        <ClayCard tone="ivory" className="space-y-3">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-[#276749]" />
            <h2 className="font-display text-lg font-bold">
              What Changed Since Yesterday? (Air Event History)
            </h2>
          </div>
          <div className="space-y-2.5">
            {workspace.eventHistory.map((ev) => (
              <div key={ev.id} className="clay-inset p-3 text-xs space-y-1">
                <div className="flex justify-between font-bold">
                  <span>
                    {ev.category}
                    {ev.aqiValue !== null ? ` (AQI ${ev.aqiValue})` : ""}
                  </span>
                  <span className="text-[#52675D]">
                    {new Date(ev.recordedAt).toLocaleString([], {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p>{ev.changeNote}</p>
                <p className="text-[#52675D]">Source: {ev.sourceName}</p>
              </div>
            ))}
          </div>
        </ClayCard>
      </div>

      {/* Action Log History with Filter */}
      <ClayCard tone="ivory" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold">Household Action Log</h2>
          <div className="clay-inset p-1 flex gap-1">
            {[
              { id: "all", label: "All" },
              { id: "personal_protection", label: "Protection" },
              { id: "emissions_reduction", label: "Sustainable" },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() =>
                  setFilter(f.id as "all" | "personal_protection" | "emissions_reduction")
                }
                className={`px-3 py-1 rounded-xl text-xs font-bold cursor-pointer ${
                  filter === f.id ? "bg-[#276749] text-white" : "text-[#24352D]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {visibleLogs.length === 0 ? (
          <p className="text-sm text-[#52675D]">
            No actions logged in this filter yet. Mark a recommendation Done or log a sustainable
            choice above.
          </p>
        ) : (
          <div className="space-y-2">
            {visibleLogs.map((log) => (
              <div
                key={log.id}
                className="clay-inset px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <div>
                  <span className="font-bold">{log.title}</span>
                  <span className="ml-2 clay-pill bg-white px-2 py-0.5 text-[11px] font-bold">
                    {log.impactCategory === "emissions_reduction"
                      ? `${log.estimatedCo2SavedKg ?? 0} kg CO2 est.`
                      : "Protection"}
                  </span>
                </div>
                <span className="text-xs text-[#52675D]">
                  {new Date(log.loggedAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </ClayCard>
    </div>
  );
}
