"use client";

import React, { useEffect, useState } from "react";
import { CalendarClock, Home, Megaphone, Users } from "lucide-react";
import { apiRequest } from "@/lib/api/client";
import { BroadcastTab } from "@/components/screens/family/BroadcastTab";
import { HomeCoachTab } from "@/components/screens/family/HomeCoachTab";
import { MembersTab } from "@/components/screens/family/MembersTab";
import { SchedulerTab } from "@/components/screens/family/SchedulerTab";
import type { WorkspacePayload } from "@/types/workspace";

type FamilySubTab = "members" | "scheduler" | "home-coach" | "broadcast";

const SUB_TABS: Array<{ id: FamilySubTab; label: string; icon: typeof Users }> = [
  { id: "members", label: "Profiles", icon: Users },
  { id: "scheduler", label: "Scheduler", icon: CalendarClock },
  { id: "home-coach", label: "Home Air Coach", icon: Home },
  { id: "broadcast", label: "Broadcast", icon: Megaphone },
];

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

  async function apiCall(
    url: string,
    method: "POST" | "PATCH" | "DELETE",
    body?: unknown
  ): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      await apiRequest(url, { method, body });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Operation failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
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
          {SUB_TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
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

      {subTab === "members" && (
        <MembersTab workspace={workspace} busy={busy} onApiCall={apiCall} />
      )}
      {subTab === "scheduler" && (
        <SchedulerTab workspace={workspace} busy={busy} onApiCall={apiCall} />
      )}
      {subTab === "home-coach" && (
        <HomeCoachTab workspace={workspace} busy={busy} onApiCall={apiCall} />
      )}
      {subTab === "broadcast" && (
        <BroadcastTab workspace={workspace} busy={busy} onApiCall={apiCall} />
      )}
    </div>
  );
}
