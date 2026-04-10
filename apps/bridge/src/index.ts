import "./load-env.js";
import { randomUUID } from "node:crypto";
import { IMessageSDK } from "@photon-ai/imessage-kit";
import type { IMessageInboundPayload } from "./payload.js";

const WEBHOOK_URL =
  process.env.WEBHOOK_URL ?? "http://127.0.0.1:3000/api/webhooks/imessage";
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET ?? "";
const FETCH_TIMEOUT_MS = Number(process.env.BRIDGE_FETCH_TIMEOUT_MS ?? "8000");
const BRIDGE_DEBUG = process.env.BRIDGE_DEBUG === "1" || process.env.BRIDGE_DEBUG === "true";

let printedDbHelp = false;

function printDatabaseAccessHelp(): void {
  if (printedDbHelp) return;
  printedDbHelp = true;
  console.error(`
[bridge] Cannot open ~/Library/Messages/chat.db — macOS is blocking the Messages database.

Fix (do all of these):
  1. System Settings → Privacy & Security → Full Disk Access
  2. Click "+" and add the app that runs this bridge:
       • Cursor (if you use Cursor’s terminal)
       • Terminal (if you use Terminal.app)
       • iTerm2, Warp, etc. — match your actual terminal app
  3. Turn the toggle ON for that app.
  4. Quit that app completely and reopen it (FDA often applies only after restart).

Then run pnpm dev:bridge again.

Docs: apps/bridge/README.md and docs/LOCAL_TESTING.md
`);
}

async function postToNext(
  payload: IMessageInboundPayload
): Promise<string[] | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${WEBHOOK_SECRET}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const raw = await res.text();
    if (!res.ok) {
      console.error("[bridge] webhook failed", res.status, raw);
      return null;
    }
    let data: unknown;
    try {
      data = JSON.parse(raw) as unknown;
    } catch {
      console.error("[bridge] webhook returned non-JSON", raw);
      return null;
    }
    const o = data as { text?: unknown; texts?: unknown };
    if (Array.isArray(o.texts)) {
      return o.texts.filter((t): t is string => typeof t === "string" && t.length > 0);
    }
    if (typeof o.text === "string" && o.text.length > 0) {
      return [o.text];
    }
    return null;
  } catch (e) {
    console.error("[bridge] webhook error", e);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function main() {
  if (!WEBHOOK_SECRET) {
    console.warn(
      "[bridge] WEBHOOK_SECRET is empty; set it to match apps/web (.env.local)"
    );
  }

  const sdk = new IMessageSDK({
    watcher: {
      // When debugging, show your own sends in logs (they are isFromMe and still skipped for Wei).
      excludeOwnMessages: BRIDGE_DEBUG ? false : undefined,
    },
  });

  sdk.startWatching({
    ...(BRIDGE_DEBUG
      ? {
          onMessage: (msg) => {
            console.log("[bridge][debug] message", {
              id: msg.id,
              isFromMe: msg.isFromMe,
              isGroupChat: msg.isGroupChat,
              service: msg.service,
              isReaction: msg.isReaction,
              text:
                msg.text && msg.text.length > 80
                  ? `${msg.text.slice(0, 80)}…`
                  : msg.text,
            });
          },
        }
      : {}),
    onDirectMessage: async (msg) => {
      if (BRIDGE_DEBUG) {
        console.log("[bridge][debug] onDirectMessage (after SDK filters)", {
          isFromMe: msg.isFromMe,
          service: msg.service,
        });
      }
      if (msg.isFromMe) {
        if (BRIDGE_DEBUG) {
          console.log(
            "[bridge][debug] skip: isFromMe (your own send — see docs/LOCAL_TESTING.md)"
          );
        }
        return;
      }
      if (msg.isGroupChat) return;
      if (msg.service !== "iMessage") {
        if (BRIDGE_DEBUG) {
          console.log(
            "[bridge][debug] skip: service is",
            msg.service,
            "(need blue bubble iMessage)"
          );
        }
        return;
      }
      if (msg.isReaction) return;

      const payload: IMessageInboundPayload = {
        version: 1,
        eventId: randomUUID(),
        text: msg.text,
        sender: msg.sender,
        chatId: msg.chatId,
        receivedAt: msg.date.toISOString(),
        isGroupChat: msg.isGroupChat,
        service: msg.service,
      };

      const texts = await postToNext(payload);
      if (!texts?.length) return;

      for (const text of texts) {
        await sdk.send(msg.sender, text);
      }
    },
    onError: (err) => {
      console.error("[bridge]", err);
      const code =
        err && typeof err === "object" && "code" in err
          ? (err as { code?: string }).code
          : undefined;
      const msg = String(err);
      if (
        code === "DATABASE" ||
        msg.includes("chat.db") ||
        msg.includes("unable to open database")
      ) {
        printDatabaseAccessHelp();
      }
    },
  });

  console.log("[bridge] watching DMs →", WEBHOOK_URL);

  const shutdown = async () => {
    try {
      sdk.stopWatching();
      await sdk.close();
    } catch (e) {
      console.error("[bridge] shutdown error", e);
    }
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main();
