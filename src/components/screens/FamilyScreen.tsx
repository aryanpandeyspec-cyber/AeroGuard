"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  CalendarClock,
  Check,
  Home,
  Megaphone,
  Plus,
  Radio,
  Share2,
  Shield,
  Trash2,
  UserPlus,
  Users,
  Wind,
} from "lucide-react";
import { ClayButton, ClayCard } from "@/components/ui/ClayPrimitives";
import { buildCommunityAdvisoryText } from "@/lib/safety/engine";
import type { ActivityCategory, AgeGroup, RoomType, VentilationType } from "@/types/domain";
import type { WorkspacePayload } from "@/types/workspace";

type FamilySubTab = "members" | "scheduler" | "home-coach" | "broadcast";

export function FamilyScreen({
  workspace,
  initialSubTab = "members",
  onRefresh,
}: {
  workspace: WorkspacePayload;
  initialSubTab?: string;
  onRefresh: () => Promise<void>;
}) {
  const mappedInitial: FamilySubTab =
    initialSubTab === "home-coach" || initialSubTab === "scheduler" || initialSubTab === "broadcast"
      ? initialSubTab
      : "members";

  const [subTab, setSubTab] = useState<FamilySubTab>(mappedInitial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (
      initialSubTab === "home-coach" ||
      initialSubTab === "scheduler" ||
      initialSubTab === "broadcast" ||
      initialSubTab === "members"
    ) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  // Member form state
  const [mName, setMName] = useState("");
  const [mAge, setMAge] = useState<AgeGroup>("child");
  const [mExposure, setMExposure] = useState<"low" | "moderate" | "high">("moderate");
  const [mSens, setMSens] = useState("");
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(
    workspace.members[0]?.id ?? null
  );

  // Activity form state
  const [actMemberId, setActMemberId] = useState(workspace.members[0]?.id ?? "");
  const [actTitle, setActTitle] = useState("");
  const [actCat, setActCat] = useState<ActivityCategory>("outdoor_sports");
  const [actTime, setActTime] = useState("17:00");
  const [actOutdoor, setActOutdoor] = useState(true);
  const [actRecurring, setActRecurring] = useState(true);

  // Room & indoor reading & purifier state
  const [rName, setRName] = useState("");
  const [rType, setRType] = useState<RoomType>("bedroom");
  const [rSize, setRSize] = useState("18");
  const [rVent, setRVent] = useState<VentilationType>("natural_windows");
  const [rCooking, setRCooking] = useState<"none" | "low" | "moderate" | "high">("none");
  const [rPurifier, setRPurifier] = useState(false);

  const [sensorRoomId, setSensorRoomId] = useState(workspace.rooms[0]?.id ?? "");
  const [sensorSource, setSensorSource] = useState<"esp32_sensor" | "manual_sensor" | "user_observation">("manual_sensor");
  const [sensorPm25, setSensorPm25] = useState("");
  const [sensorDeviceId, setSensorDeviceId] = useState("");

  const [pRoomId, setPRoomId] = useState(workspace.rooms[0]?.id ?? "");
  const [pModel, setPModel] = useState("");
  const [pFilter, setPFilter] = useState("True HEPA H13");
  const [pInterval, setPInterval] = useState("180");

  // Broadcast state
  const [bTitle, setBTitle] = useState("");
  const [bMsg, setBMsg] = useState("");
  const [copiedCommunity, setCopiedCommunity] = useState(false);

  async function apiCall(url: string, method: string, body?: unknown) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Request failed.");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Operation failed.");
    } finally {
      setBusy(false);
    }
  }

  const selectedMember =
    workspace.members.find((m) => m.id === selectedMemberId) ?? workspace.members[0] ?? null;

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
            Family Protection Center
          </h1>
          <p className="text-sm text-[#52675D]">
            Profiles, daily schedules, Home Air Coach, and household broadcasts
          </p>
        </div>
        <div className="clay-inset p-1.5 flex flex-wrap gap-1">
          {[
            { id: "members", label: "Profiles", icon: Users },
            { id: "scheduler", label: "Scheduler", icon: CalendarClock },
            { id: "home-coach", label: "Home Air Coach", icon: Home },
            { id: "broadcast", label: "Broadcast", icon: Megaphone },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id as FamilySubTab)}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  subTab === t.id ? "bg-[#276749] text-white" : "text-[#24352D]"
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div role="alert" className="clay-card-coral p-3.5 text-sm font-semibold text-[#9B2C2C]">
          {error}
        </div>
      )}

      {/* SUBTAB 1: PROFILES */}
      {subTab === "members" && (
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
                    className="space-y-3 cursor-pointer"
                  >
                    <div
                      onClick={() => setSelectedMemberId(m.id)}
                      className="flex items-start justify-between gap-2"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-11 h-11 rounded-2xl flex items-center justify-center font-display font-extrabold text-lg border border-white shadow-sm"
                          style={{ backgroundColor: m.avatarColor }}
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
                      </div>
                      {!m.linkedUserId && (
                        <button
                          type="button"
                          aria-label={`Remove ${m.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            apiCall(`/api/members/${m.id}`, "DELETE");
                          }}
                          className="p-1.5 rounded-xl hover:bg-[#F7D5D1] text-[#9B2C2C] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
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

            {/* Individual Profile Detail */}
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
                      apiCall(`/api/members/${selectedMember.id}`, "PATCH", {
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

          {/* Add Family Member Form */}
          <ClayCard tone="ivory" className="space-y-4 h-fit">
            <div className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-[#276749]" />
              <h2 className="font-display text-lg font-bold">Add Family Member</h2>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                apiCall("/api/members", "POST", {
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
                <label className="block text-xs font-bold mb-1">Display Name / Nickname</label>
                <input
                  required
                  value={mName}
                  onChange={(e) => setMName(e.target.value)}
                  placeholder="e.g., Maya"
                  className="w-full clay-inset px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Age Group</label>
                <select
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
                <label className="block text-xs font-bold mb-1">Typical Outdoor Exposure</label>
                <select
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
                <label className="block text-xs font-bold mb-1">
                  Optional Sensitivity Notes (no medical diagnosis)
                </label>
                <input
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
      )}

      {/* SUBTAB 2: SCHEDULER & ROUTINE MEMORY */}
      {subTab === "scheduler" && (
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
                    <ClayCard key={act.id} tone="ivory" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="clay-pill bg-[#DDF3E5] px-2.5 py-0.5 text-xs font-bold">
                            {member?.name ?? "Member"}
                          </span>
                          <span className="clay-pill bg-[#EAE3FA] px-2.5 py-0.5 text-xs font-bold">
                            {act.scheduledStart} · {act.isOutdoor ? "Outdoor" : "Indoor"}
                          </span>
                          {act.isRecurring && (
                            <span className="text-xs font-semibold text-[#276749]">
                              Saved Routine
                            </span>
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
                            apiCall(`/api/activities/${act.id}`, "PATCH", {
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
                            apiCall(`/api/activities/${act.id}`, "PATCH", {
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
                          onClick={() => apiCall(`/api/activities/${act.id}`, "DELETE")}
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
                apiCall("/api/activities", "POST", {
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
                <label className="block text-xs font-bold mb-1">Family Member</label>
                <select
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
                <label className="block text-xs font-bold mb-1">Activity Name</label>
                <input
                  required
                  value={actTitle}
                  onChange={(e) => setActTitle(e.target.value)}
                  placeholder="e.g., School Commute or Morning Walk"
                  className="w-full clay-inset px-3 py-2.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold mb-1">Category</label>
                  <select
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
                  <label className="block text-xs font-bold mb-1">Time</label>
                  <input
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
      )}

      {/* SUBTAB 3: HOME AIR COACH, ROOMS, PURIFIER & ESP32 READINGS */}
      {subTab === "home-coach" && (
        <div className="space-y-6">
          <ClayCard tone="mint" className="flex items-start gap-3">
            <Wind className="w-6 h-6 text-[#276749] shrink-0 mt-1" />
            <div>
              <h2 className="font-display text-lg font-bold">
                Home Air Coach: Source Control, Ventilation &amp; Filtration
              </h2>
              <p className="text-sm text-[#24352D]/90">
                AEROGUARD never pretends outdoor AQI tells us your indoor air. Register rooms for
                tailored guidance, or log an optional ESP32 / indoor PM2.5 reading.
              </p>
            </div>
          </ClayCard>

          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              {workspace.roomGuidance.length === 0 ? (
                <ClayCard tone="ivory">
                  <p className="text-sm text-[#52675D]">
                    No rooms registered yet. Add your kitchen, living room, or children&apos;s bedroom
                    on the right.
                  </p>
                </ClayCard>
              ) : (
                workspace.roomGuidance.map((rg) => (
                  <ClayCard key={rg.roomId} tone="ivory" className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-lg font-bold">{rg.roomName}</h3>
                      <button
                        type="button"
                        aria-label={`Remove ${rg.roomName}`}
                        onClick={() => apiCall(`/api/rooms/${rg.roomId}`, "DELETE")}
                        className="p-1.5 rounded-xl hover:bg-[#F7D5D1] text-[#9B2C2C] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="clay-inset px-3.5 py-2 text-xs font-semibold flex items-center gap-2">
                      <Radio className="w-4 h-4 text-[#276749] shrink-0" />
                      <span>{rg.measurementLabel}</span>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-3 text-xs">
                      <div className="clay-card-sky p-3 space-y-1">
                        <p className="font-bold">Ventilation</p>
                        <p>{rg.ventilationAdvice}</p>
                      </div>
                      <div className="clay-card-amber p-3 space-y-1">
                        <p className="font-bold">Source Control</p>
                        {rg.sourceControlAdvice.map((s, idx) => (
                          <p key={idx}>• {s}</p>
                        ))}
                      </div>
                      <div className="clay-card-mint p-3 space-y-1">
                        <p className="font-bold">Filtration</p>
                        <p>{rg.filtrationAdvice}</p>
                        {rg.purifierMaintenanceNote && (
                          <p className="font-semibold pt-1 text-[#276749]">
                            {rg.purifierMaintenanceNote}
                          </p>
                        )}
                      </div>
                    </div>
                  </ClayCard>
                ))
              )}
            </div>

            <div className="space-y-4">
              {/* Add Room */}
              <ClayCard tone="ivory" className="space-y-3">
                <h3 className="font-display text-base font-bold">Add Room</h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    apiCall("/api/rooms", "POST", {
                      name: rName,
                      roomType: rType,
                      sizeSqm: Number(rSize) || 18,
                      ventilationType: rVent,
                      hasWindows: rVent !== "limited",
                      indoorSources: rCooking === "high" ? ["Gas stove"] : [],
                      cookingExposure: rCooking,
                      hasPurifier: rPurifier,
                    }).then(() => setRName(""));
                  }}
                  className="space-y-2.5"
                >
                  <input
                    required
                    value={rName}
                    onChange={(e) => setRName(e.target.value)}
                    placeholder="Room name (e.g., Kids Bedroom)"
                    className="w-full clay-inset px-3 py-2 text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={rType}
                      onChange={(e) => setRType(e.target.value as RoomType)}
                      className="clay-inset px-2 py-2 text-xs"
                    >
                      <option value="bedroom">Bedroom</option>
                      <option value="living_room">Living room</option>
                      <option value="kitchen">Kitchen</option>
                      <option value="childrens_room">Children&apos;s room</option>
                      <option value="study_room">Study room</option>
                      <option value="other">Other</option>
                    </select>
                    <input
                      type="number"
                      value={rSize}
                      onChange={(e) => setRSize(e.target.value)}
                      placeholder="Size m²"
                      className="clay-inset px-2 py-2 text-xs"
                    />
                  </div>
                  <select
                    value={rVent}
                    onChange={(e) => setRVent(e.target.value as VentilationType)}
                    className="w-full clay-inset px-2.5 py-2 text-xs"
                  >
                    <option value="natural_windows">Natural Windows</option>
                    <option value="exhaust_fan">Exhaust Fan</option>
                    <option value="mechanical_hvac">Filtered HVAC</option>
                    <option value="limited">Limited Ventilation</option>
                  </select>
                  <select
                    value={rCooking}
                    onChange={(e) =>
                      setRCooking(e.target.value as "none" | "low" | "moderate" | "high")
                    }
                    className="w-full clay-inset px-2.5 py-2 text-xs"
                  >
                    <option value="none">Cooking exposure: None</option>
                    <option value="low">Cooking exposure: Low</option>
                    <option value="moderate">Cooking exposure: Moderate</option>
                    <option value="high">Cooking exposure: High</option>
                  </select>
                  <label className="flex items-center gap-2 text-xs font-bold">
                    <input
                      type="checkbox"
                      checked={rPurifier}
                      onChange={(e) => setRPurifier(e.target.checked)}
                      className="accent-[#276749]"
                    />
                    Has air purifier
                  </label>
                  <ClayButton type="submit" size="sm" disabled={busy} className="w-full">
                    Save Room
                  </ClayButton>
                </form>
              </ClayCard>

              {/* Sensor-Ready Indoor Monitoring */}
              {workspace.rooms.length > 0 && (
                <ClayCard tone="lavender" className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[#553C9A]" />
                    <h3 className="font-display text-base font-bold">
                      Log Indoor Reading (ESP32 / Meter)
                    </h3>
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      apiCall("/api/indoor-readings", "POST", {
                        roomId: sensorRoomId || workspace.rooms[0].id,
                        sourceKind: sensorSource,
                        sensorDeviceId: sensorDeviceId || null,
                        pm25: sensorPm25 ? Number(sensorPm25) : null,
                      }).then(() => setSensorPm25(""));
                    }}
                    className="space-y-2"
                  >
                    <select
                      value={sensorRoomId || workspace.rooms[0].id}
                      onChange={(e) => setSensorRoomId(e.target.value)}
                      className="w-full clay-inset bg-white/80 px-2.5 py-2 text-xs"
                    >
                      {workspace.rooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={sensorSource}
                      onChange={(e) =>
                        setSensorSource(
                          e.target.value as "esp32_sensor" | "manual_sensor" | "user_observation"
                        )
                      }
                      className="w-full clay-inset bg-white/80 px-2.5 py-2 text-xs"
                    >
                      <option value="esp32_sensor">ESP32 PM2.5 Sensor</option>
                      <option value="manual_sensor">Handheld Indoor Meter</option>
                      <option value="user_observation">User Observation</option>
                    </select>
                    <input
                      value={sensorDeviceId}
                      onChange={(e) => setSensorDeviceId(e.target.value)}
                      placeholder="Device ID (optional, e.g., esp32-lr-01)"
                      className="w-full clay-inset bg-white/80 px-2.5 py-2 text-xs"
                    />
                    <input
                      type="number"
                      step="0.1"
                      required
                      value={sensorPm25}
                      onChange={(e) => setSensorPm25(e.target.value)}
                      placeholder="Measured PM2.5 (µg/m³)"
                      className="w-full clay-inset bg-white/80 px-2.5 py-2 text-xs"
                    />
                    <ClayButton type="submit" size="sm" disabled={busy} className="w-full">
                      Save Measured Reading
                    </ClayButton>
                  </form>
                </ClayCard>
              )}

              {/* Purifier & Filter Companion */}
              <ClayCard tone="ivory" className="space-y-3">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#276749]" />
                  <h3 className="font-display text-base font-bold">Purifier Filter Companion</h3>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    apiCall("/api/purifiers", "POST", {
                      roomId: pRoomId || null,
                      modelName: pModel,
                      filterType: pFilter,
                      roomCoverageSqm: 28,
                      installedAt: new Date().toISOString().slice(0, 10),
                      manufacturerIntervalDays: Number(pInterval) || 180,
                    }).then(() => setPModel(""));
                  }}
                  className="space-y-2"
                >
                  <input
                    required
                    value={pModel}
                    onChange={(e) => setPModel(e.target.value)}
                    placeholder="Purifier model"
                    className="w-full clay-inset px-2.5 py-2 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      value={pFilter}
                      onChange={(e) => setPFilter(e.target.value)}
                      placeholder="Filter type"
                      className="clay-inset px-2.5 py-2 text-xs"
                    />
                    <input
                      type="number"
                      required
                      value={pInterval}
                      onChange={(e) => setPInterval(e.target.value)}
                      placeholder="Days (manufacturer)"
                      className="clay-inset px-2.5 py-2 text-xs"
                    />
                  </div>
                  {workspace.rooms.length > 0 && (
                    <select
                      value={pRoomId}
                      onChange={(e) => setPRoomId(e.target.value)}
                      className="w-full clay-inset px-2.5 py-2 text-xs"
                    >
                      <option value="">Assign to room (optional)</option>
                      {workspace.rooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <ClayButton type="submit" size="sm" variant="secondary" disabled={busy} className="w-full">
                    Track Filter Schedule
                  </ClayButton>
                </form>
              </ClayCard>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 4: FAMILY AIR BROADCAST */}
      {subTab === "broadcast" && (
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            {workspace.broadcasts.length === 0 ? (
              <ClayCard tone="ivory">
                <p className="text-sm text-[#52675D]">
                  No household announcements yet. Share a quick update so everyone knows today&apos;s
                  outdoor and window plan.
                </p>
              </ClayCard>
            ) : (
              workspace.broadcasts.map((b) => (
                <ClayCard
                  key={b.id}
                  tone={b.kind === "air_alert" ? "coral" : "ivory"}
                  className="space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="clay-pill bg-white/80 px-2.5 py-0.5 text-[11px] font-bold uppercase">
                        From {b.senderName} · {new Date(b.createdAt).toLocaleString()}
                      </span>
                      <h3 className="font-display text-lg font-bold mt-1">{b.title}</h3>
                      <p className="text-sm mt-1">{b.message}</p>
                    </div>
                  </div>

                  {/* Shared-device family acknowledgement & action completion */}
                  <div className="clay-inset bg-white/70 p-3 space-y-2">
                    <p className="text-xs font-bold text-[#52675D]">
                      Family Acknowledgement &amp; Completion (shared-device friendly)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {workspace.members.map((m) => {
                        const isDone = b.completedBy.includes(m.id);
                        const isAck = b.acknowledgedBy.includes(m.id);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() =>
                              apiCall(`/api/broadcasts/${b.id}`, "PATCH", {
                                memberId: m.id,
                                action: isAck ? "complete" : "acknowledge",
                              })
                            }
                            className={`clay-pill px-3 py-1.5 text-xs font-bold cursor-pointer ${
                              isDone
                                ? "bg-[#276749] text-white"
                                : isAck
                                ? "bg-[#DDF3E5] text-[#24352D]"
                                : "bg-white text-[#52675D]"
                            }`}
                          >
                            {m.name}: {isDone ? "Completed ✓" : isAck ? "Seen (Tap Done)" : "Mark Seen"}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </ClayCard>
              ))
            )}
          </div>

          <ClayCard tone="amber" className="space-y-4 h-fit">
            <h2 className="font-display text-lg font-bold">Send Household Broadcast</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                apiCall("/api/broadcasts", "POST", {
                  title: bTitle,
                  message: bMsg,
                  kind: "broadcast",
                  recipientMemberIds: workspace.members.map((m) => m.id),
                }).then(() => {
                  setBTitle("");
                  setBMsg("");
                });
              }}
              className="space-y-3"
            >
              <input
                required
                value={bTitle}
                onChange={(e) => setBTitle(e.target.value)}
                placeholder="Headline (e.g., Keep windows shut)"
                className="w-full clay-inset bg-white/80 px-3 py-2.5 text-sm"
              />
              <textarea
                required
                rows={4}
                value={bMsg}
                onChange={(e) => setBMsg(e.target.value)}
                placeholder="Message for family members..."
                className="w-full clay-inset bg-white/80 px-3 py-2.5 text-sm"
              />
              <ClayButton type="submit" disabled={busy} className="w-full">
                Send to Household
              </ClayButton>
            </form>
          </ClayCard>

          {workspace.snapshot && workspace.safety && (
            <ClayCard tone="sky" className="lg:col-span-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Share2 className="w-5 h-5 text-[#276749]" />
                  <h2 className="font-display text-lg font-bold">
                    Community &amp; Neighborhood Share Card
                  </h2>
                </div>
                <ClayButton
                  type="button"
                  size="sm"
                  onClick={async () => {
                    const txt = buildCommunityAdvisoryText(
                      workspace.snapshot!,
                      workspace.safety!.summary
                    );
                    await navigator.clipboard.writeText(txt);
                    setCopiedCommunity(true);
                    setTimeout(() => setCopiedCommunity(false), 3000);
                  }}
                >
                  <Share2 className="w-4 h-4" />
                  {copiedCommunity ? "Copied to Clipboard ✓" : "Copy for School / Neighborhood Chat"}
                </ClayButton>
              </div>
              <pre className="clay-inset bg-white/80 p-3.5 text-xs whitespace-pre-wrap font-sans leading-relaxed">
                {buildCommunityAdvisoryText(workspace.snapshot, workspace.safety.summary)}
              </pre>
            </ClayCard>
          )}
        </div>
      )}
    </div>
  );
}
