"use client";

import React, { useState } from "react";
import { Share2 } from "lucide-react";
import { ClayButton, ClayCard } from "@/components/ui/ClayPrimitives";
import { buildCommunityAdvisoryText } from "@/lib/safety/engine";
import type { WorkspacePayload } from "@/types/workspace";

interface BroadcastTabProps {
  workspace: WorkspacePayload;
  busy: boolean;
  onApiCall: (url: string, method: "POST" | "PATCH" | "DELETE", body?: unknown) => Promise<void>;
}

export function BroadcastTab({ workspace, busy, onApiCall }: BroadcastTabProps) {
  const [bTitle, setBTitle] = useState("");
  const [bMsg, setBMsg] = useState("");
  const [copiedCommunity, setCopiedCommunity] = useState(false);

  return (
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
                          void onApiCall(`/api/broadcasts/${b.id}`, "PATCH", {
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
            void onApiCall("/api/broadcasts", "POST", {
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
            aria-label="Broadcast headline"
            required
            value={bTitle}
            onChange={(e) => setBTitle(e.target.value)}
            placeholder="Headline (e.g., Keep windows shut)"
            className="w-full clay-inset bg-white/80 px-3 py-2.5 text-sm"
          />
          <textarea
            aria-label="Broadcast message for family members"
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
  );
}
