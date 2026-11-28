"use client";

import React from "react";
import {
  AlertTriangle,
  Compass,
  HeartHandshake,
  Home,
  Leaf,
  RefreshCw,
  Settings,
  Sparkles,
  Users,
} from "lucide-react";

export type NavTab = "home" | "family" | "aero" | "explore" | "insights";

interface AppShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  householdName?: string;
  locationLabel?: string;
  isSevereEvent?: boolean;
  onOpenPollutionEvent: () => void;
  onOpenSettings: () => void;
  onRefreshAir: () => void;
  refreshing?: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "home", label: "Home", icon: Home },
  { id: "family", label: "Family", icon: Users },
  { id: "aero", label: "Aero AI", icon: Sparkles },
  { id: "explore", label: "Explore", icon: Compass },
  { id: "insights", label: "Insights", icon: Leaf },
];

export function AppShell({
  activeTab,
  onSelectTab,
  householdName,
  locationLabel,
  isSevereEvent,
  onOpenPollutionEvent,
  onOpenSettings,
  onRefreshAir,
  refreshing,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F0] text-[#24352D] pb-24 md:pb-8">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 clay-pill bg-[#276749] text-white px-4 py-2 text-sm font-bold shadow-lg"
      >
        Skip to main content
      </a>
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#F8F7F0]/90 backdrop-blur-md border-b border-[#24352D]/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#DDF3E5] flex items-center justify-center shadow-sm border border-white shrink-0">
              <HeartHandshake className="w-5 h-5 text-[#276749]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display font-extrabold text-lg tracking-tight text-[#24352D]">
                  AEROGUARD
                </span>
                {householdName && (
                  <span className="hidden sm:inline-block clay-pill bg-[#EAE3FA] px-2.5 py-0.5 text-xs font-semibold text-[#24352D] truncate max-w-[180px]">
                    {householdName}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#52675D] truncate">
                {locationLabel || "Your family's everyday air-protection companion"}
              </p>
            </div>
          </div>

          {/* Desktop 5-destination nav */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1.5 clay-inset p-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={`clay-focus flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
                    active
                      ? "bg-[#276749] text-[#F8F7F0] shadow-md"
                      : "text-[#24352D] hover:bg-[#FCFBF6]"
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Utility controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRefreshAir}
              disabled={refreshing}
              aria-label="Refresh live air readings"
              title="Refresh live air readings"
              className="clay-btn bg-[#FCFBF6] p-2.5 text-[#24352D] hover:bg-[#DDF3E5] cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open settings and privacy preferences"
              title="Settings & Privacy"
              className="clay-btn bg-[#FCFBF6] p-2.5 text-[#24352D] hover:bg-[#EAE3FA] cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Severe Pollution Event Banner */}
        {isSevereEvent && (
          <div role="region" aria-live="polite" aria-label="High pollution alert" className="bg-[#9B2C2C] text-white px-4 py-2.5">
            <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>High Pollution Alert active for your household location.</span>
              </div>
              <button
                type="button"
                onClick={onOpenPollutionEvent}
                className="clay-pill bg-white text-[#9B2C2C] px-3.5 py-1 text-xs font-bold hover:bg-[#FFE8B6] cursor-pointer clay-focus"
              >
                Open Pollution Event Mode
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-6 outline-none">
        {children}
      </main>

      {/* Mobile Bottom 5-tab Bar */}
      <nav
        aria-label="Mobile primary navigation"
        className="md:hidden fixed bottom-3 inset-x-3 z-40 clay-card p-2 flex items-center justify-around"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={active ? "page" : undefined}
              className={`clay-focus flex flex-col items-center gap-1 px-3 py-1.5 rounded-2xl text-xs font-bold transition cursor-pointer ${
                active ? "bg-[#276749] text-[#F8F7F0]" : "text-[#24352D]"
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
