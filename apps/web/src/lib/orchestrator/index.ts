import type {
  IMessageInboundPayload,
  IMessageOutboundPayload,
} from "@/lib/imessage-webhook";

/**
 * Stub intent labels — replace with real classifier + memory + LLM.
 */
export type StubIntent =
  | "empty"
  | "log_contact"
  | "follow_up"
  | "decision_help"
  | "reflection"
  | "general";

function stubClassifyIntent(text: string): StubIntent {
  const t = text.trim();
  if (!t) return "empty";

  if (
    /\b(should i|push|wait|worth it|scared|anxious)\b/i.test(t) ||
    /\?$/.test(t)
  ) {
    return "decision_help";
  }
  if (/\b(reflect|debrief|how did i|felt)\b/i.test(t)) return "reflection";
  if (/\b(follow up|remind|ping|check in)\b/i.test(t)) return "follow_up";
  if (
    /\b(met|introduced|coffee|call with|said i[’']?d|promised)\b/i.test(t)
  ) {
    return "log_contact";
  }
  return "general";
}

function clip(s: string, max: number): string {
  if (s.length <= max) return s;
  return `${s.slice(0, max)}…`;
}

/**
 * First real orchestration hook: validates flow for memory + coaching later.
 * Today: intent stub + short Wei-style replies.
 */
export async function runWeiOrchestrator(
  payload: IMessageInboundPayload
): Promise<IMessageOutboundPayload> {
  if (payload.isGroupChat) {
    return { text: "Wei only handles direct messages for now." };
  }

  const raw = payload.text?.trim() ?? "";
  const intent = stubClassifyIntent(raw);

  if (intent === "empty") {
    return {
      texts: [
        "I’m listening.",
        "Say what happened—or what you’re weighing.",
      ],
    };
  }

  if (intent === "decision_help") {
    return {
      text: "If it needs forcing, notice that. What changes if you give it a little room?",
    };
  }

  if (intent === "reflection") {
    return {
      text: "What felt true in the room—and what did you hold back?",
    };
  }

  if (intent === "follow_up") {
    return {
      text: "A light touch often travels farther than a second push. Want a nudge tomorrow?",
    };
  }

  if (intent === "log_contact") {
    const summary = clip(raw, 120);
    return {
      texts: [
        `Noted: ${summary}`,
        "I’ll hold the thread. Tell me if there’s a promise or a date I should track.",
      ],
    };
  }

  return {
    text: `Wei heard you: ${clip(raw, 80)}`,
  };
}
