# Wei — iMessage bridge (Photon)

This process runs **only on macOS**. It uses [`@photon-ai/imessage-kit`](https://github.com/photon-hq/imessage-kit) to watch **direct iMessages** and forward each inbound message to the Next.js webhook, then sends whatever text the API returns.

Intelligence stays in `apps/web`; this package is transport only.

## Requirements

- macOS with Messages / iMessage set up for the account you are automating
- Node.js 18+ (pnpm workspace uses the repo root)
- **Full Disk Access** for the **app that hosts your terminal** (the SDK reads `~/Library/Messages/chat.db`). If you see `unable to open database file` / `Failed to open database at ... chat.db`, macOS is blocking access — see [Troubleshooting](../../docs/LOCAL_TESTING.md#troubleshooting-chat-db-access).

  1. **System Settings → Privacy & Security → Full Disk Access**
  2. Add **Cursor** (if you use Cursor’s terminal), **Terminal**, **iTerm**, or whatever actually runs `pnpm dev:bridge`
  3. **Quit and reopen** that app after toggling (otherwise the permission may not apply)

## Environment variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `WEBHOOK_URL` | No | `http://127.0.0.1:3000/api/webhooks/imessage` | Next.js webhook URL |
| `WEBHOOK_SECRET` | Yes (prod) | empty | Same value as `WEBHOOK_SECRET` in `apps/web/.env.local` |
| `BRIDGE_FETCH_TIMEOUT_MS` | No | `8000` | Max wait for the webhook HTTP call |

**How to set the secret:** generate one string (e.g. `openssl rand -hex 32`), put it in `apps/web/.env.local` as `WEBHOOK_SECRET`. The bridge **auto-loads** that file—see [docs/LOCAL_TESTING.md](../../docs/LOCAL_TESTING.md). You normally do **not** need `export WEBHOOK_SECRET`.

```bash
pnpm dev:bridge
```

## Run (local, same Mac as Next.js)

Terminal 1 — API:

```bash
cd /path/to/wei
cp apps/web/.env.example apps/web/.env.local
# edit WEBHOOK_SECRET if you like
pnpm dev:web
```

Terminal 2 — bridge (`WEBHOOK_SECRET` comes from `apps/web/.env.local` automatically):

```bash
cd /path/to/wei
pnpm dev:bridge
```

Send yourself an **iMessage DM** (not SMS-only if you filtered to iMessage). You should get a short auto-reply from the stub handler (`Wei heard you: …`).

## SDK webhook vs this bridge

`IMessageSDK` can be configured with `webhook: { url, headers }`. That mode **POSTs** `{ event: "new_message", message: { … } }` and only checks that the response is HTTP OK; it does **not** read reply text from the body to send back.

We use **`startWatching` + `fetch`** so the Next route can return `{ text }` or `{ texts }` and the bridge calls `sdk.send()` with that content. Same Bearer secret as the app.

## Filters (MVP)

- Direct messages only (`onDirectMessage`)
- Skips messages from you, group chats, non–iMessage channels, and tapback reactions

## Remote Next.js (optional)

If the app is hosted (e.g. Vercel), set `WEBHOOK_URL` to the public `https://…/api/webhooks/imessage` and keep `WEBHOOK_SECRET` strong. The bridge must still run on a Mac that can reach that URL.
