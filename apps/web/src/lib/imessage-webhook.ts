/**
 * Contract between apps/bridge (Photon iMessage SDK) and Next.js.
 * Version bumps when fields change.
 */
export const IMESSAGE_WEBHOOK_VERSION = 1 as const;

export type IMessageInboundPayload = {
  version: typeof IMESSAGE_WEBHOOK_VERSION;
  eventId: string;
  text: string | null;
  sender: string;
  chatId: string;
  receivedAt: string;
  isGroupChat: boolean;
  service: "iMessage" | "SMS" | "RCS";
};

export type IMessageOutboundPayload =
  | { text: string }
  | { texts: string[] };

export function parseInboundPayload(
  body: unknown
): IMessageInboundPayload | null {
  if (!body || typeof body !== "object") return null;
  const o = body as Record<string, unknown>;
  if (o.version !== IMESSAGE_WEBHOOK_VERSION) return null;
  if (typeof o.eventId !== "string" || !o.eventId) return null;
  if (o.text != null && typeof o.text !== "string") return null;
  if (typeof o.sender !== "string" || !o.sender) return null;
  if (typeof o.chatId !== "string" || !o.chatId) return null;
  if (typeof o.receivedAt !== "string" || !o.receivedAt) return null;
  if (typeof o.isGroupChat !== "boolean") return null;
  if (o.service !== "iMessage" && o.service !== "SMS" && o.service !== "RCS") {
    return null;
  }
  return {
    version: IMESSAGE_WEBHOOK_VERSION,
    eventId: o.eventId,
    text: o.text ?? null,
    sender: o.sender,
    chatId: o.chatId,
    receivedAt: o.receivedAt,
    isGroupChat: o.isGroupChat,
    service: o.service,
  };
}

export function normalizeOutboundPayload(
  data: IMessageOutboundPayload
): string[] {
  if ("texts" in data && Array.isArray(data.texts)) {
    return data.texts.filter((t) => typeof t === "string" && t.length > 0);
  }
  if ("text" in data && typeof data.text === "string" && data.text.length > 0) {
    return [data.text];
  }
  return [];
}
