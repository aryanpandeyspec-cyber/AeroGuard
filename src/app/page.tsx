"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell, type NavTab } from "@/components/navigation/AppShell";
import { AuthScreen, OnboardingFlow } from "@/components/onboarding/AuthAndOnboarding";
import { AeroAiScreen } from "@/components/screens/AeroAiScreen";
import { ExploreScreen } from "@/components/screens/ExploreScreen";
import { FamilyScreen } from "@/components/screens/FamilyScreen";
import { HomeScreen } from "@/components/screens/HomeScreen";
import { InsightsScreen } from "@/components/screens/InsightsScreen";
import { PollutionEventView } from "@/components/screens/PollutionEventView";
import { SettingsModal } from "@/components/screens/SettingsModal";
import { AirBuddyIllustration } from "@/components/ui/ClayPrimitives";
import type { WorkspacePayload } from "@/types/workspace";

export default function AeroGuardApp() {
  const [workspace, setWorkspace] = useState<WorkspacePayload | null>(null);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [familySubTab, setFamilySubTab] = useState<string>("members");
  const [pollutionMode, setPollutionMode] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const loadWorkspace = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) setRefreshing(true);
    setLoadError(null);
    try {
      const res = await fetch(`/api/workspace${forceRefresh ? "?refresh=1" : ""}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        setUnauthenticated(true);
        setWorkspace(null);
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Could not load workspace.");
      }
      setUnauthenticated(false);
      setWorkspace(json);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to connect.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F7F0] flex flex-col items-center justify-center gap-4 p-6">
        <AirBuddyIllustration mood="calm" className="w-24 h-24 animate-bounce" />
        <p className="font-display text-xl font-bold text-[#24352D]">
          Loading your family&apos;s air briefing...
        </p>
      </div>
    );
  }

  if (unauthenticated) {
    return <AuthScreen onAuthenticated={() => loadWorkspace(true)} />;
  }

  if (loadError || !workspace) {
    return (
      <div className="min-h-screen bg-[#F8F7F0] flex items-center justify-center p-6">
        <div className="clay-card-coral max-w-md p-6 text-center space-y-3">
          <h1 className="font-display text-xl font-bold">Could not load AEROGUARD</h1>
          <p className="text-sm">{loadError ?? "Unexpected error."}</p>
          <button
            type="button"
            onClick={() => loadWorkspace(true)}
            className="clay-btn bg-[#276749] text-white px-5 py-2.5 text-sm cursor-pointer"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (workspace.needsHousehold || workspace.needsLocation) {
    return (
      <OnboardingFlow workspace={workspace} onComplete={() => loadWorkspace(true)} />
    );
  }

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={(tab) => {
        setPollutionMode(false);
        setActiveTab(tab);
      }}
      householdName={workspace.household?.name}
      locationLabel={workspace.primaryLocation?.label}
      isSevereEvent={workspace.snapshot?.isSevereEvent}
      onOpenPollutionEvent={() => setPollutionMode(true)}
      onOpenSettings={() => setSettingsOpen(true)}
      onRefreshAir={() => loadWorkspace(true)}
      refreshing={refreshing}
    >
      {pollutionMode ? (
        <PollutionEventView
          workspace={workspace}
          onClose={() => setPollutionMode(false)}
          onRefresh={() => loadWorkspace(false)}
        />
      ) : activeTab === "home" ? (
        <HomeScreen
          workspace={workspace}
          onRefresh={() => loadWorkspace(false)}
          onNavigate={(tab, sub) => {
            if (sub) setFamilySubTab(sub);
            setActiveTab(tab);
          }}
          onOpenPollutionEvent={() => setPollutionMode(true)}
          onOpenLocationEdit={() => setSettingsOpen(true)}
        />
      ) : activeTab === "family" ? (
        <FamilyScreen
          workspace={workspace}
          initialSubTab={familySubTab}
          onRefresh={() => loadWorkspace(false)}
        />
      ) : activeTab === "aero" ? (
        <AeroAiScreen workspace={workspace} />
      ) : activeTab === "explore" ? (
        <ExploreScreen workspace={workspace} />
      ) : (
        <InsightsScreen workspace={workspace} onRefresh={() => loadWorkspace(false)} />
      )}

      {settingsOpen && (
        <SettingsModal
          workspace={workspace}
          onClose={() => setSettingsOpen(false)}
          onRefresh={() => loadWorkspace(true)}
          onSignedOut={() => {
            setSettingsOpen(false);
            return loadWorkspace(false);
          }}
        />
      )}
    </AppShell>
  );
}
