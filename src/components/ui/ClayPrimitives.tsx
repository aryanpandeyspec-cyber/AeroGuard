"use client";

import React from "react";
import type { DerivedAqi } from "@/types/domain";

type ClayTone = "ivory" | "mint" | "sky" | "lavender" | "amber" | "coral";

const TONE_CLASS: Record<ClayTone, string> = {
  ivory: "clay-card",
  mint: "clay-card-mint",
  sky: "clay-card-sky",
  lavender: "clay-card-lavender",
  amber: "clay-card-amber",
  coral: "clay-card-coral",
};

export function ClayCard({
  children,
  tone = "ivory",
  className = "",
}: {
  children: React.ReactNode;
  tone?: ClayTone;
  className?: string;
}) {
  return <div className={`${TONE_CLASS[tone]} p-5 sm:p-6 ${className}`}>{children}</div>;
}

export function ClayButton({
  children,
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "soft" | "danger";
  size?: "sm" | "md" | "lg";
}) {
  const variantClasses = {
    primary: "bg-[#276749] text-[#F8F7F0] hover:bg-[#20573d]",
    secondary: "bg-[#DDF3E5] text-[#24352D] hover:bg-[#ccebd8]",
    soft: "bg-[#FCFBF6] text-[#24352D] hover:bg-[#f2efe2]",
    danger: "bg-[#B83227] text-white hover:bg-[#9c281e]",
  }[variant];

  const sizeClasses = {
    sm: "px-3.5 py-2 text-sm",
    md: "px-5 py-2.5 text-sm sm:text-base",
    lg: "px-6 py-3.5 text-base",
  }[size];

  return (
    <button
      className={`clay-btn inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${variantClasses} ${sizeClasses} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function severityTone(level: DerivedAqi["severityLevel"]): ClayTone {
  switch (level) {
    case "good":
      return "mint";
    case "moderate":
      return "sky";
    case "sensitive":
      return "amber";
    case "unhealthy":
    case "very_unhealthy":
    case "severe":
      return "coral";
    default:
      return "lavender";
  }
}

export function severityBadgeStyle(level: DerivedAqi["severityLevel"]): string {
  switch (level) {
    case "good":
      return "bg-[#276749] text-[#F8F7F0]";
    case "moderate":
      return "bg-[#2B6CB0] text-white";
    case "sensitive":
      return "bg-[#9C5700] text-white";
    case "unhealthy":
    case "very_unhealthy":
    case "severe":
      return "bg-[#9B2C2C] text-white";
    default:
      return "bg-[#553C9A] text-white";
  }
}

export function StatusPill({
  label,
  level,
}: {
  label: string;
  level: DerivedAqi["severityLevel"];
}) {
  return (
    <span
      className={`clay-pill inline-flex items-center gap-1.5 px-3.5 py-1 text-xs sm:text-sm font-bold tracking-wide ${severityBadgeStyle(
        level
      )}`}
    >
      <span className="h-2 w-2 rounded-full bg-current opacity-85" aria-hidden="true" />
      {label}
    </span>
  );
}

/**
 * Friendly 3D clay-inspired SVG companion character for AEROGUARD.
 */
export function AirBuddyIllustration({
  mood = "calm",
  className = "w-20 h-20",
}: {
  mood?: "calm" | "alert" | "unavailable";
  className?: string;
}) {
  const fill =
    mood === "alert" ? "#F7D5D1" : mood === "unavailable" ? "#EAE3FA" : "#DDF3E5";
  const accent =
    mood === "alert" ? "#C53030" : mood === "unavailable" ? "#6B46C1" : "#276749";

  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      role="img"
      aria-label="AeroGuard friendly cloud companion"
    >
      <defs>
        <radialGradient id={`clayBody-${mood}`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="45%" stopColor={fill} />
          <stop offset="100%" stopColor="#C2DFCE" stopOpacity="0.9" />
        </radialGradient>
      </defs>
      {/* Soft shadow */}
      <ellipse cx="60" cy="105" rx="34" ry="7" fill="rgba(36,53,45,0.12)" />
      {/* Clay cloud body */}
      <path
        d="M32 82 C18 82 12 70 16 58 C18 50 25 45 33 45 C36 30 50 22 65 24 C78 26 88 35 90 48 C99 50 105 58 104 68 C103 77 95 82 85 82 Z"
        fill={`url(#clayBody-${mood})`}
        stroke="rgba(255,255,255,0.85)"
        strokeWidth="3"
      />
      {/* Friendly eyes */}
      <circle cx="48" cy="56" r="4" fill="#24352D" />
      <circle cx="72" cy="56" r="4" fill="#24352D" />
      <circle cx="49.5" cy="54.5" r="1.3" fill="#FFFFFF" />
      <circle cx="73.5" cy="54.5" r="1.3" fill="#FFFFFF" />
      {/* Rosy cheeks */}
      <ellipse cx="40" cy="63" rx="4.5" ry="2.5" fill="#F7B7B2" opacity="0.7" />
      <ellipse cx="80" cy="63" rx="4.5" ry="2.5" fill="#F7B7B2" opacity="0.7" />
      {/* Expression */}
      {mood === "alert" ? (
        <path
          d="M52 68 Q60 63 68 68"
          fill="none"
          stroke={accent}
          strokeWidth="3"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M52 65 Q60 72 68 65"
          fill="none"
          stroke={accent}
          strokeWidth="3"
          strokeLinecap="round"
        />
      )}
      {/* Little sprout leaf */}
      <path
        d="M60 24 C60 15 69 11 74 15 C74 21 67 25 60 24 Z"
        fill="#A8D5B5"
        stroke="#276749"
        strokeWidth="1.5"
      />
    </svg>
  );
}
