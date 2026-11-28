"use client";

import React, { useState } from "react";
import { Check, Trash2 } from "lucide-react";
import { ClayButton, ClayCard } from "@/components/ui/ClayPrimitives";
import type { ActivityCategory } from "@/types/domain";
import type { WorkspacePayload } from "@/types/workspace";

interface SchedulerTabProps {
  workspace: WorkspacePayload;
  busy: boolean;
  onApiCall: (url: string, method: "POST" | "PATCH" | "DELETE", body?: unknown) => Promise<void>;
}

export function SchedulerTab({ workspace, busy, onApiCall }: SchedulerTabProps) {
  const [actMemberId, setActMemberId] = useState(workspace.members[0]?.id ?? "");
  const [actTitle, setActTitle] = useState("");
  const [actCat, setActCat] = useState<ActivityCategory>("outdoor_sports");
  const [actTime, setActTime] = useState("17:00");
  const [actOutdoor, setActOutdoor] = useState(true);
  const [actRecurring, setActRecurring] = useState(true);

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-4">
        <ClayCard tone="sky" className="space-y-1">
          <h2 className="font-display text-lg font-bold">Better-Time Finder</h2>
          <p className="text-sm">{workspace.safety?.betterTime.explanation}</p>
          {workspace.safety?.betterTime.forecastTimestamp && (
            <p className="text-xs text-[#52675D]">
              Source: {workspace.safety.betterTime.sourceName} · Confidence:{" "}
              {workspace.safety.betterTime.confidence}
            </p>
          )}
        </ClayCard>

        <div className="space-y-3">
          {workspace.activities.length === 0 ? (
            <ClayCard tone="ivory">
              <p className="text-sm text-[#52675D]">
                No routines added yet. Add a morning walk, school commute, or sports practice to
                get forecast-aware recommendations.
              </p>
            </ClayCard>
          ) : (
            workspace.activities.map((act) => {
              const member = workspace.members.find((m) => m.id === act.memberId);
              return (
                <ClayCard
                  key={act.id}
                  tone="ivory"
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="clay-pill bg-[#DDF3E5] px-2.5 py-0.5 text-xs font-bold">
                        {member?.name ?? "Member"}
                      </span>
                      <span className="clay-pill bg-[#EAE3FA] px-2.5 py-0.5 text-xs font-bold">
                        {act.scheduledStart} · {act.isOutdoor ? "Outdoor" : "Indoor"}
                      </span>
                      {act.isRecurring && (
                        <span className="text-xs font-semibold text-[#276749]">Saved Routine</span>
                      )}
                    </div>
                    <h3 className="font-display text-lg font-bold">{act.title}</h3>
                    <p className="text-xs text-[#52675D] capitalize">
                      Status: {act.status.replace("_", " ")} · {act.durationMinutes} mins
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <ClayButton
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        void onApiCall(`/api/activities/${act.id}`, "PATCH", {
                          status: "moved_indoors",
                          isOutdoor: false,
                        })
                      }
                    >
                      Move Indoors
                    </ClayButton>
                    <ClayButton
                      type="button"
                      size="sm"
                      variant="soft"
                      onClick={() =>
                        void onApiCall(`/api/activities/${act.id}`, "PATCH", {
                          status: "completed",
                        })
                      }
                    >
                      <Check className="w-3.5 h-3.5" />
                      Done
                    </ClayButton>
                    <button
                      type="button"
                      aria-label={`Delete ${act.title}`}
                      onClick={() => void onApiCall(`/api/activities/${act.id}`, "DELETE")}
                      className="p-2 rounded-xl hover:bg-[#F7D5D1] text-[#9B2C2C] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </ClayCard>
              );
            })
          )}
        </div>
      </div>

      <ClayCard tone="ivory" className="space-y-4 h-fit">
        <h2 className="font-display text-lg font-bold">Schedule Activity / Routine</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void onApiCall("/api/activities", "POST", {
              memberId: actMemberId || workspace.members[0]?.id,
              title: actTitle,
              category: actCat,
              scheduledStart: actTime,
              durationMinutes: 45,
              isOutdoor: actOutdoor,
              isRecurring: actRecurring,
              recurrenceDays: actRecurring ? ["Mon", "Wed", "Fri"] : [],
            }).then(() => setActTitle(""));
          }}
          className="space-y-3"
        >
          <div>
            <label htmlFor="sched-member" className="block text-xs font-bold mb-1">Family Member</label>
            <select
              id="sched-member"
              value={actMemberId || workspace.members[0]?.id || ""}
              onChange={(e) => setActMemberId(e.target.value)}
              className="w-full clay-inset px-3 py-2.5 text-sm"
            >
              {workspace.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sched-title" className="block text-xs font-bold mb-1">Activity Name</label>
            <input
              id="sched-title"
              required
              value={actTitle}
              onChange={(e) => setActTitle(e.target.value)}
              placeholder="e.g., School Commute or Morning Walk"
              className="w-full clay-inset px-3 py-2.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="sched-cat" className="block text-xs font-bold mb-1">Category</label>
              <select
                id="sched-cat"
                value={actCat}
                onChange={(e) => setActCat(e.target.value as ActivityCategory)}
                className="w-full clay-inset px-2.5 py-2.5 text-sm"
              >
                <option value="morning_walk">Morning walk</option>
                <option value="school_commute">School commute</option>
                <option value="office_commute">Office commute</option>
                <option value="outdoor_sports">Outdoor sports</option>
                <option value="shopping">Shopping</option>
                <option value="exercise">Exercise</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label htmlFor="sched-time" className="block text-xs font-bold mb-1">Time</label>
              <input
                id="sched-time"
                type="time"
                value={actTime}
                onChange={(e) => setActTime(e.target.value)}
                className="w-full clay-inset px-2.5 py-2.5 text-sm"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={actOutdoor}
              onChange={(e) => setActOutdoor(e.target.checked)}
              className="accent-[#276749]"
            />
            Takes place outdoors
          </label>
          <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={actRecurring}
              onChange={(e) => setActRecurring(e.target.checked)}
              className="accent-[#276749]"
            />
            Save as recurring Air Routine Memory
          </label>
          <ClayButton type="submit" disabled={busy} className="w-full">
            Add to Schedule
          </ClayButton>
        </form>
      </ClayCard>
    </div>
  );
}
