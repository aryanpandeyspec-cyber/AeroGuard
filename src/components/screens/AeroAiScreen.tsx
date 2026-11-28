"use client";

import React, { useEffect, useState } from "react";
import { PlusCircle, Send, ShieldCheck, Sparkles } from "lucide-react";
import { AirBuddyIllustration, ClayButton, ClayCard } from "@/components/ui/ClayPrimitives";
import type { ChatMessage, ExplanationStyle } from "@/types/domain";
import type { WorkspacePayload } from "@/types/workspace";

const SUGGESTED_QUESTIONS = [
  "Is it a good time for my child to play outside?",
  "Should I open my bedroom windows right now?",
  "What can I do to improve my indoor air?",
  "What should we change about today's family routine?",
  "What is PM2.5?",
  "How can we reduce exposure during our commute?",
];

export function AeroAiScreen({ workspace }: { workspace: WorkspacePayload }) {
  const [style, setStyle] = useState<ExplanationStyle>(
    workspace.user.preferredExplanationStyle || "simple"
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean>(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadChat(targetSessionId?: string) {
    setLoading(true);
    try {
      const url = targetSessionId
        ? `/api/aero?sessionId=${encodeURIComponent(targetSessionId)}`
        : "/api/aero";
      const res = await fetch(url);
      const json = await res.json();
      if (res.ok) {
        setSessionId(json.activeSession?.id ?? null);
        setMessages(json.messages ?? []);
        setGeminiConfigured(Boolean(json.geminiConfigured));
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadChat();
  }, []);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/aero", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          message: trimmed,
          explanationStyle: style,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Aero could not respond right now.");
      setSessionId(json.session.id);
      setMessages((prev) => [...prev, ...(json.messages ?? [])]);
      setInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error sending message.");
    } finally {
      setSending(false);
    }
  }

  async function startNewSession() {
    const res = await fetch("/api/aero", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "new_session" }),
    });
    const json = await res.json();
    if (res.ok) {
      setSessionId(json.session.id);
      setMessages([]);
    }
  }

  return (
    <div className="space-y-5">
      <ClayCard tone="mint" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <AirBuddyIllustration mood="calm" className="w-16 h-16 shrink-0" />
          <div>
            <h1 className="font-display text-2xl font-extrabold">Ask Aero AI</h1>
            <p className="text-xs sm:text-sm text-[#24352D]/85">
              Grounded in {workspace.primaryLocation?.label ?? "your location"}, your family
              profiles, and verified safety rules.
            </p>
            <p className="text-[11px] font-semibold text-[#276749] mt-0.5 inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              {geminiConfigured
                ? "Gemini API connected + Deterministic safety validator active"
                : "Deterministic Safety Briefing Mode active (add GEMINI_API_KEY in .env.local for generative phrasing)"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="clay-inset bg-white/70 p-1 flex gap-1" role="group" aria-label="Explanation style">
            {(["simple", "detailed", "child"] as ExplanationStyle[]).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={style === s}
                onClick={() => setStyle(s)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize cursor-pointer ${
                  style === s ? "bg-[#276749] text-white" : "text-[#24352D]"
                }`}
              >
                {s === "child" ? "Child-Friendly" : s}
              </button>
            ))}
          </div>
          <ClayButton type="button" variant="soft" size="sm" onClick={startNewSession}>
            <PlusCircle className="w-4 h-4" />
            New Chat
          </ClayButton>
        </div>
      </ClayCard>

      {/* Suggested Questions */}
      <div className="flex flex-wrap gap-2">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={sending}
            onClick={() => sendMessage(q)}
            className="clay-pill bg-[#FCFBF6] border border-[#24352D]/10 px-3.5 py-2 text-xs font-semibold hover:bg-[#DCEEFF] transition cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat History */}
      <ClayCard tone="ivory" className="space-y-4 min-h-[340px]">
        {loading ? (
          <p className="text-sm text-[#52675D]">Loading conversation history...</p>
        ) : messages.length === 0 ? (
          <div className="text-center py-10 space-y-2">
            <Sparkles className="w-8 h-8 mx-auto text-[#276749]" />
            <p className="font-display text-lg font-bold">How can Aero help your household today?</p>
            <p className="text-xs text-[#52675D] max-w-md mx-auto">
              Tap a question above or ask anything about outdoor play, window ventilation, purifiers,
              or commutes. Every answer explains its evidence and limits.
            </p>
          </div>
        ) : (
          <div role="log" aria-live="polite" aria-label="Aero AI conversation" className="space-y-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                {m.role === "user" ? (
                  <div className="clay-card-sky px-4 py-3 max-w-xl text-sm font-semibold">
                    {m.content}
                  </div>
                ) : (
                  <div className="clay-inset bg-[#F8F7F0] p-4 max-w-2xl space-y-3 w-full">
                    {m.structuredPayload ? (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="font-display text-base font-extrabold text-[#276749]">
                            {m.structuredPayload.headline}
                          </h2>
                          <span className="clay-pill bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#52675D]">
                            {m.structuredPayload.explanationStyle} ·{" "}
                            {m.structuredPayload.aiProvider === "gemini" ? "Gemini + Rules" : "Safety Engine"}
                          </span>
                        </div>
                        <p className="text-sm leading-relaxed">{m.structuredPayload.directAnswer}</p>
                        <div>
                          <p className="text-xs font-bold uppercase text-[#276749] mb-1">
                            Practical Next Steps
                          </p>
                          <ul className="space-y-1 text-sm">
                            {m.structuredPayload.recommendedActions.map((act, idx) => (
                              <li key={idx}>• {act}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="border-t border-[#24352D]/10 pt-2 text-xs text-[#52675D] space-y-1">
                          <p className="font-bold text-[#24352D]">Evidence &amp; Context</p>
                          {m.structuredPayload.whyAndEvidence.map((ev, idx) => (
                            <p key={idx}>– {ev}</p>
                          ))}
                          <p className="italic pt-1">
                            Limits: {m.structuredPayload.uncertaintyAndLimits}
                          </p>
                        </div>
                      </>
                    ) : (
                      <p className="text-sm">{m.content}</p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {error && (
          <div role="alert" className="clay-card-coral p-3 text-sm font-semibold text-[#9B2C2C]">
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="flex gap-2 pt-2 border-t border-[#24352D]/10"
        >
          <input
            aria-label="Ask Aero AI a question"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Aero about outdoor play, windows, cooking smoke, or commutes..."
            className="flex-1 clay-inset px-4 py-3 text-sm outline-none clay-focus"
          />
          <ClayButton type="submit" disabled={sending || !input.trim()}>
            <Send className="w-4 h-4" />
            {sending ? "Thinking..." : "Ask"}
          </ClayButton>
        </form>
      </ClayCard>
    </div>
  );
}
