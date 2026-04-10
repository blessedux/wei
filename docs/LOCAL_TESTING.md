# Local testing (Next.js + bridge)

## 1. Create the webhook secret (you choose it)

`WEBHOOK_SECRET` is **not** an API key from Apple, GitHub, or Photon. It is a **shared password** between:

- the Next.js app (reads `apps/web/.env.local`), and  
- the bridge process (reads the shell environment).

Anyone who knows the secret can POST to your webhook, so treat it like a password.

**Generate a random value** (recommended):

```bash
openssl rand -hex 32
```

Copy the output. You will paste the **same** string in two places below.

**Or** for quick local tries only, you can use a short string like `dev-local-wei` — do not use that in production.

## 2. Configure Next.js

From the repo root:

```bash
cp apps/web/.env.example apps/web/.env.local
```

Edit `apps/web/.env.local` and set:

```env
WEBHOOK_SECRET=paste-the-same-value-here
```

Restart `pnpm dev:web` after changing env files.

## 3. Configure the bridge (same secret as Next)

There is **one** secret, not two. Whatever you put in `apps/web/.env.local` as `WEBHOOK_SECRET` is what the bridge must use to call the webhook.

**Easiest (recommended):** do nothing extra. The bridge **auto-loads** `apps/web/.env.local` on startup, so `WEBHOOK_SECRET` is picked up automatically:

```bash
pnpm dev:bridge
```

You should **not** see `[bridge] WEBHOOK_SECRET is empty` if `.env.local` exists and contains `WEBHOOK_SECRET=...`.

**Alternative:** set it in the shell (overrides / supplements depending on load order — env vars from the shell are already in `process.env` when dotenv runs; dotenv by default does not override existing env). Actually dotenv default is not to override - so if empty in file, export works.

**Optional:** create `apps/bridge/.env` (see `apps/bridge/.env.example`) for bridge-only values; it loads **after** `.env.local` and can override.

**Manual export** (if you prefer not to rely on files):

```bash
export WEBHOOK_SECRET=paste-the-same-value-as-env-local
pnpm dev:bridge
```

## 4. Test the webhook without iMessage (optional)

With the dev server running (`pnpm dev:web`):

```bash
export SECRET='paste-the-same-value-here'

curl -sS -X POST "http://127.0.0.1:3000/api/webhooks/imessage" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $SECRET" \
  -d '{
    "version": 1,
    "eventId": "test-1",
    "text": "Met Alex, wants an intro to Pat.",
    "sender": "+10000000000",
    "chatId": "chat-test",
    "receivedAt": "2026-04-09T12:00:00.000Z",
    "isGroupChat": false,
    "service": "iMessage"
  }'
```

You should get JSON with `text` or `texts` from the orchestrator.

Wrong or missing `Authorization: Bearer …` returns **401**.

## 5. Test with real iMessage

1. **Full Disk Access is mandatory** — see [Troubleshooting (chat.db)](#troubleshooting-chat-db-access) below.
2. Terminal A: `pnpm dev:web`
3. Terminal B: `pnpm dev:bridge` (secret loads from `apps/web/.env.local`)
4. Send a **direct iMessage** (blue bubble) from **someone else’s number or Apple ID** — see [Why “texting myself” fails](#why-texting-myself-doesnt-trigger-wei) below.
5. Optional: run with `BRIDGE_DEBUG=1 pnpm dev:bridge` to log every message the SDK sees (`isFromMe`, `service`, etc.).

You should see multi-bubble replies when the orchestrator returns `texts`.

### Why “texting myself” doesn’t trigger Wei

Messages you send **to yourself** are stored in Apple’s database as **from you** (`is_from_me`). The bridge **ignores** your own sends on purpose: otherwise Wei’s **outgoing** replies would also be processed and could loop.

The Photon watcher also defaults to **excluding your own messages** before callbacks, so self-sent lines often never reach the bot.

**What works for testing**

- Ask someone to iMessage you, or use a **second phone / Apple ID** and DM your Mac’s number or email.
- Or use the [curl test](#4-test-the-webhook-without-imessage-optional) to exercise Next.js only.

**Sanity check with logs**

```bash
BRIDGE_DEBUG=1 pnpm dev:bridge
```

Send any message (including to yourself). You should see `[bridge][debug] message` with `isFromMe: true` for your own sends — those are expected to be skipped by Wei.

## Troubleshooting: chat.db access

If the bridge logs something like:

`Failed to open database at .../Library/Messages/chat.db: unable to open database file`

macOS is **not** allowing the process that runs Node to read the Messages database. Granting access is **not** automatic for dev tools.

### Fix

1. Open **System Settings → Privacy & Security → Full Disk Access**.
2. Click **+** (you may need to unlock with your password).
3. Add the **exact application** that launched the terminal you use for `pnpm dev:bridge`:
   - **Cursor** — if you use Cursor’s integrated terminal (add **Cursor.app**, not only `node`).
   - **Terminal** — if you use Apple Terminal.app.
   - Same idea for iTerm2, Warp, etc.
4. Ensure the toggle for that app is **on**.
5. **Quit that application completely** (Cmd+Q) and open it again. Permission changes often do not apply to already-running processes.
6. Run `pnpm dev:bridge` again.

### Quick check

In the **same** terminal app, after FDA is set:

```bash
ls -la ~/Library/Messages/chat.db
```

If that fails or hangs oddly, Full Disk Access still is not applied to this terminal’s host app.

### Note on `WEBHOOK_SECRET`

The bridge and Next.js must use the **identical** secret. If `openssl rand -hex 32` produced `78530bb8…`, put that in `apps/web/.env.local` **and** `export WEBHOOK_SECRET=78530bb8…` for the bridge — not `your-secret-here`.
