"use client";

import React, { useState } from "react";
import { ArrowLeft, CheckCircle2, Clock, Send, ShieldAlert } from "lucide-react";
import { ClayButton, ClayCard } from "@/components/ui/ClayPrimitives";
import type { WorkspacePayload } from "@/types/workspace";

export function PollutionEventView({
  workspace,
  onClose,
  onRefresh,
}: {
  workspace: WorkspacePayload;
  onClose: () => void;
  onRefresh: () => Promise<void>;
}) {
  const [checked, setChecked] = useState<string[]>([]);
  const [sent, setSent] = useState(false);

  const snapshot = workspace.snapshot;
  const safety = workspace.safety;
  if (!snapshot || !safety) return null;

  const outdoorActs = workspace.activities.filter((a) => a.isOutdoor && a.isEnabled);

  const checklist = [
    "Close exterior doors and windows facing busy roads or smog.",
    "Run HEPA air purifiers on medium or auto in occupied bedrooms/living room.",
    "Use kitchen exhaust fan before and after cooking; avoid candles or incense.",
    "Move children's active play and evening workouts indoors.",
  ];

  function toggleItem(item: string) {
    setChecked((prev) => (prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]));
  }

  async function sendEmergencyBroadcast() {
    await fetch("/api/broadcasts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Pollution Event Alert — Move Indoors",
        message: safety?.summary.familyMessageDraft ?? "Air quality is severe. Please move outdoor plans indoors.",
        kind: "air_alert",
        recipientMemberIds: workspace.members.map((m) => m.id),
      }),
    });
    setSent(true);
    await onRefresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <ClayButton type="button" variant="soft" size="sm" onClick={onClose}>
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </ClayButton>
        <span className="clay-pill bg-[#9B2C2C] text-white px-3.5 py-1 text-xs font-bold">
          POLLUTION EVENT MODE
        </span>
      </div>

      <ClayCard tone="coral" className="space-y-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-8 h-8 text-[#9B2C2C] shrink-0" />
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#24352D]">
              Severe Air Quality Protection Mode
            </h1>
            <p className="text-sm font-semibold mt-1">
              What changed: {snapshot.location.label} is currently at{" "}
              <strong>
                {snapshot.current.aqi.category} (AQI {snapshot.current.aqi.value} ·{" "}
                {snapshot.current.aqi.standardLabel})
              </strong>
              .
            </p>
          </div>
        </div>

        <div className="clay-inset bg-white/75 p-4 text-sm space-y-1.5">
          <p className="font-bold text-[#9B2C2C]">Why it matters &amp; Official Guidance</p>
          <p>
            High concentrations of fine particles increase short-term breathing strain, especially for
            children, older adults, and anyone doing vigorous outdoor activity.
          </p>
          {snapshot.officialAdvisoryNote && (
            <p className="font-semibold">{snapshot.officialAdvisoryNote}</p>
          )}
        </div>
      </ClayCard>

      <div className="grid md:grid-cols-2 gap-5">
        <ClayCard tone="ivory" className="space-y-3">
          <h2 className="font-display text-lg font-bold">Immediate Indoor-Air Checklist</h2>
          <div className="space-y-2.5">
            {checklist.map((item) => {
              const done = checked.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleItem(item)}
                  className={`w-full text-left clay-inset p-3.5 flex items-start gap-3 cursor-pointer ${
                    done ? "bg-[#DDF3E5]" : ""
                  }`}
                >
                  <CheckCircle2
                    className={`w-5 h-5 shrink-0 mt-0.5 ${
                      done ? "text-[#276749]" : "text-[#52675D]/40"
                    }`}
                  />
                  <span className={`text-sm font-medium ${done ? "line-through opacity-75" : ""}`}>
                    {item}
                  </span>
                </button>
              );
            })}
          </div>
        </ClayCard>

        <ClayCard tone="amber" className="space-y-4">
          <h2 className="font-display text-lg font-bold">Activities to Reconsider Today</h2>
          {outdoorActs.length === 0 ? (
            <p className="text-sm text-[#52675D]">No outdoor activities scheduled right now.</p>
          ) : (
            <ul className="space-y-2">
              {outdoorActs.map((act) => {
                const member = workspace.members.find((m) => m.id === act.memberId);
                return (
                  <li key={act.id} className="clay-inset bg-white/70 px-3.5 py-2.5 text-sm">
                    <strong>{member?.name ?? "Member"}:</strong> {act.title} at {act.scheduledStart}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="pt-2 border-t border-[#24352D]/10 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#52675D]">
              <Clock className="w-4 h-4" />
              <span>
                Next reassessment:{" "}
                {new Date(safety.summary.reassessAt).toLocaleTimeString([], {
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
            </div>
            <ClayButton
              type="button"
              variant="danger"
              onClick={sendEmergencyBroadcast}
              disabled={sent}
              className="w-full"
            >
              <Send className="w-4 h-4" />
              {sent ? "Alert Broadcast Sent to Family" : "Notify All Family Members Now"}
            </ClayButton>
          </div>
        </ClayCard>
      </div>
    </div>
  );
}
