"use client";

import React, { useState } from "react";
import { Plus, Trash2, UserPlus } from "lucide-react";
import { ClayButton, ClayCard } from "@/components/ui/ClayPrimitives";
import type { AgeGroup } from "@/types/domain";
import type { WorkspacePayload } from "@/types/workspace";

interface MembersTabProps {
  workspace: WorkspacePayload;
  busy: boolean;
  onApiCall: (url: string, method: "POST" | "PATCH" | "DELETE", body?: unknown) => Promise<void>;
}

export function MembersTab({ workspace, busy, onApiCall }: MembersTabProps) {
  const [mName, setMName] = useState("");
  const [mAge, setMAge] = useState<AgeGroup>("child");
  const [mExposure, setMExposure] = useState<"low" | "moderate" | "high">("moderate");
  const [mSens, setMSens] = useState("");
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(
    workspace.members[0]?.id ?? null
  );

  const selectedMember =
    workspace.members.find((m) => m.id === selectedMemberId) ?? workspace.members[0] ?? null;

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-4">
        <div className="grid sm:grid-cols-2 gap-4">
          {workspace.members.map((m) => {
            const memberRecs =
              workspace.safety?.recommendations.filter((r) => r.memberId === m.id) ?? [];
            const active = selectedMember?.id === m.id;
            return (
              <ClayCard
                key={m.id}
                tone={active ? "mint" : "ivory"}
                className="space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedMemberId(m.id)}
                    className="flex items-center gap-3 text-left flex-1 rounded-xl clay-focus cursor-pointer"
                  >
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center font-display font-extrabold text-lg border border-white shadow-sm shrink-0"
                      style={{ backgroundColor: m.avatarColor }}
                      aria-hidden="true"
                    >
                      {m.name.slice(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <h2 className="font-display text-lg font-bold">{m.name}</h2>
                      <p className="text-xs text-[#52675D] capitalize">
                        {m.ageGroup.replace("_", " ")} · {m.role}
                        {m.managedByGuardian ? " · Guardian-managed" : ""}
                      </p>
                    </div>
                  </button>
                  {!m.linkedUserId && (
                    <button
                      type="button"
                      aria-label={`Remove ${m.name}`}
                      onClick={() => void onApiCall(`/api/members/${m.id}`, "DELETE")}
                      className="p-1.5 rounded-xl hover:bg-[#F7D5D1] text-[#9B2C2C] cursor-pointer clay-focus shrink-0"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className="text-xs space-y-1">
                  <p>
                    <strong>Outdoor exposure:</strong>{" "}
                    <span className="capitalize">{m.outdoorExposure}</span>
                  </p>
                  {m.sensitivities.length > 0 && (
                    <p>
                      <strong>Considerations:</strong> {m.sensitivities.join(", ")}
                    </p>
                  )}
                  <p className="font-bold text-[#276749]">
                    {memberRecs.length > 0
                      ? `${memberRecs.length} tailored recommendation(s) today`
                      : "No activity adjustments flagged"}
                  </p>
                </div>
              </ClayCard>
            );
          })}
        </div>

        {selectedMember && (
          <ClayCard tone="sky" className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">
                Individual Guidance for {selectedMember.name}
              </h3>
              <select
                aria-label="Notification channel"
                value={selectedMember.notificationChannel}
                onChange={(e) =>
                  void onApiCall(`/api/members/${selectedMember.id}`, "PATCH", {
                    notificationChannel: e.target.value,
                  })
                }
                className="clay-card px-3 py-1.5 text-xs font-bold"
              >
                <option value="in_app">Instant In-App Alerts</option>
                <option value="digest">Daily Morning Digest</option>
                <option value="muted">Muted</option>
              </select>
            </div>
            {(workspace.safety?.recommendations.filter((r) => r.memberId === selectedMember.id) ??
              []
            ).length === 0 ? (
              <p className="text-sm text-[#52675D]">
                No special outdoor restrictions triggered for {selectedMember.name} right now.
              </p>
            ) : (
              <div className="space-y-2">
                {workspace.safety?.recommendations
                  .filter((r) => r.memberId === selectedMember.id)
                  .map((r) => (
                    <div key={r.id} className="clay-inset bg-white/75 p-3 text-sm">
                      <p className="font-bold">{r.title}</p>
                      <p className="text-xs mt-1">{r.actionSummary}</p>
                    </div>
                  ))}
              </div>
            )}
          </ClayCard>
        )}
      </div>

      <ClayCard tone="ivory" className="space-y-4 h-fit">
        <div className="flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-[#276749]" />
          <h2 className="font-display text-lg font-bold">Add Family Member</h2>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void onApiCall("/api/members", "POST", {
              name: mName,
              ageGroup: mAge,
              role: "member",
              outdoorExposure: mExposure,
              sensitivities: mSens
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
              dailyActivities: [],
            }).then(() => {
              setMName("");
              setMSens("");
            });
          }}
          className="space-y-3"
        >
          <div>
            <label htmlFor="member-name" className="block text-xs font-bold mb-1">Display Name / Nickname</label>
            <input
              id="member-name"
              required
              value={mName}
              onChange={(e) => setMName(e.target.value)}
              placeholder="e.g., Maya"
              className="w-full clay-inset px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="member-age" className="block text-xs font-bold mb-1">Age Group</label>
            <select
              id="member-age"
              value={mAge}
              onChange={(e) => setMAge(e.target.value as AgeGroup)}
              className="w-full clay-inset px-3.5 py-2.5 text-sm"
            >
              <option value="child">Child (guardian-managed)</option>
              <option value="teen">Teenager</option>
              <option value="adult">Adult</option>
              <option value="older_adult">Older Adult</option>
            </select>
          </div>
          <div>
            <label htmlFor="member-exposure" className="block text-xs font-bold mb-1">Typical Outdoor Exposure</label>
            <select
              id="member-exposure"
              value={mExposure}
              onChange={(e) => setMExposure(e.target.value as "low" | "moderate" | "high")}
              className="w-full clay-inset px-3.5 py-2.5 text-sm"
            >
              <option value="low">Low (mostly indoors)</option>
              <option value="moderate">Moderate (commute/errands)</option>
              <option value="high">High (outdoor sports/work)</option>
            </select>
          </div>
          <div>
            <label htmlFor="member-sens" className="block text-xs font-bold mb-1">
              Optional Sensitivity Notes (no medical diagnosis)
            </label>
            <input
              id="member-sens"
              value={mSens}
              onChange={(e) => setMSens(e.target.value)}
              placeholder="e.g., Dust sensitivity, smog cough"
              className="w-full clay-inset px-3.5 py-2.5 text-sm"
            />
          </div>
          <ClayButton type="submit" disabled={busy} className="w-full">
            <Plus className="w-4 h-4" />
            Save Member
          </ClayButton>
        </form>
      </ClayCard>
    </div>
  );
}
