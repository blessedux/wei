/** Mirrors apps/web/src/lib/imessage-webhook.ts (version 1). */
export type IMessageInboundPayload = {
  version: 1;
  eventId: string;
  text: string | null;
  sender: string;
  chatId: string;
  receivedAt: string;
  isGroupChat: boolean;
  service: "iMessage" | "SMS" | "RCS";
};
