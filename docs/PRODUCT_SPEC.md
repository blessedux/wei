# Wei — Product Specification

**Version:** 0.1 (draft)  
**Last updated:** 2026-04-09

---

## 1. Summary

| Field | Value |
|--------|--------|
| **Name** | Wei (from *wu wei* — effortless action) |
| **One-liner** | A relationship memory and decision companion that guides you with quiet, Taoist clarity. |
| **Primary surface** | iMessage (conversation-first; no dashboard required for MVP) |

### 1.1 Product thesis

Wei sits at the intersection of two modes that usually live in different products:

1. **Structured memory (CRM brain)** — remembers people, interactions, promises, and open loops with factual precision.
2. **Unstructured wisdom (Taoist coach)** — does not only remind; it *reframes*. It optimizes for timing, awareness, and subtle action rather than throughput.

When the balance is right, Wei does not feel like a tool. It feels like texting a wise operator who remembers everything.

### 1.2 Non-goals for positioning

- Wei is not a generic productivity bot, a sales automation suite, or therapy.
- Wei does not optimize for “more tasks closed” as the primary metric; it optimizes for *appropriate* action and reduced self-deception about timing.

---

## 2. Target user and success

### 2.1 Primary persona

- **Who:** Founder, investor, BD, or senior operator who lives in messages and carries many relationship threads.
- **Pain:** Context slips; follow-ups feel either nagging or forgotten; CRMs feel heavy and cold.
- **Win:** They log context in natural language, get memory-backed replies with a calm interpretive layer, and receive nudges that feel like judgment, not alarms.

### 2.2 Success criteria (MVP)

- User can **log** a person and interaction in one message thread and see it **reflected back** accurately later.
- User can ask **“what was the vibe?”** / **“who did I promise what?”** style questions and get useful answers grounded in stored memory + retrieval.
- **Proactive nudges** exist (simple triggers) and read in Wei’s voice, not as generic reminders.
- End-to-end reply latency feels acceptable in chat (**target under 2–3s** for typical replies; longer operations stream or split messages if needed).

---

## 3. Core behavior: dual nature

### 3.A CRM brain (memory system)

**Remembers**

- People (names, roles, how you describe them)
- Interactions (what happened, in the user’s words and summarized)
- Promises and open loops (“send proposal”, “intro X to Y”)
- Emotional tone / opportunity signals (positive, tense, open, stalled)

**Tracks (MVP)**

- Last interaction time
- Relationship strength (simple scalar; may be heuristic in MVP)
- Tasks tied to contacts (open, due, done)

### 3.B Taoist coach (interpretation layer)

**Principles (design intent, not religious claims)**

- Less force, more timing  
- Awareness over control  
- Indirect action (small moves, right moment)  
- Simplicity over optimization  

**Behavior**

- Short messages (**1–4 lines** typical), occasional poetic phrasing, calm and observant.
- **Suggest, don’t command.** Offer forks (“want a reminder, or let it settle?”) instead of prescriptive scripts.
- **Reframe** tense situations without corporate tone, buzzwords, or lectures.

---

## 4. Core use cases (conversation-first)

| # | Use case | User intent | Wei behavior |
|---|-----------|-------------|--------------|
| 1 | **Log interaction** (passive CRM) | Capture a meeting or thread in natural language | Extract entities → update memory → reply with light interpretation + optional follow-up choice |
| 2 | **Follow-up nudging** | Stay on top without a task app | Scheduler surfaces open loops; tone is soft, contextual |
| 3 | **Decision guidance** | “Should I push?” | Coaching mode: questions and reframes, not binary verdicts |
| 4 | **Pre-interaction coaching** | “Meeting in 10 min” | Minimal prep: one essential question or stance, not a checklist |
| 5 | **Post-interaction reflection** | Debrief after a call | Pattern observation (“you spoke more than they did”) + one next-time suggestion |

---

## 5. System architecture

High-level components:

```
iMessage (Photon / macOS host)
        │  inbound events → webhook
        ▼
Webhook server (Node or Python)
        │
        ▼
Orchestrator (agent logic)
        ├── Memory layer (relational DB + embeddings)
        ├── LLM layer (reasoning + tone)
        ├── Scheduler (nudges, follow-ups)
        └── Context engine (state + intent)
```

### 5.1 Design constraints

- **Stateless transport:** the channel (iMessage) does not hold business logic; all intelligence is server-side.
- **Single user for MVP:** one human identity per deployment / account model (multi-tenant later).
- **Host requirement:** Photon’s iMessage integration runs in a **macOS** environment with appropriate permissions (see §6).

---

## 6. iMessage layer (Photon)

**Reference:** [photon-hq/imessage-kit](https://github.com/photon-hq/imessage-kit) (`@photon-ai/imessage-kit`).

### 6.1 Responsibilities

- Receive inbound messages (via **real-time watching** and/or forwarding to a **webhook** configured on `IMessageSDK`).
- Send outbound replies to the correct chat / sender.
- Maintain **thread continuity** per user (map `sender` / `chatId` to internal user session).

### 6.2 Implementation notes (from kit capabilities)

- **Watching:** `startWatching` with `onDirectMessage` / `onMessage` for inbound automation.
- **Webhook:** `webhook: { url, headers? }` in config for pushing events to the orchestrator (transport can stay thin).
- **Outbound:** `send(to, content)` (text, images, files as needed later).
- **Scheduling (optional for MVP nudges):** `MessageScheduler` or `Reminders` can send at a time, but **business logic** for *when* to nudge should live in the orchestrator’s scheduler so rules stay centralized.

### 6.3 Permissions and ops

- **Full Disk Access** (and related macOS permissions) for the host process — plan for clear setup docs.
- **Privacy:** message content is sensitive; encryption at rest, access control, and retention policy should be explicit before production (MVP: single-user, minimal retention story is acceptable if documented).

### 6.4 Performance

- **Target:** under 2–3s perceived response for typical generations; optimize critical path (intent → retrieve → generate → send).

---

## 7. Memory system

### 7.A Structured store (Postgres / Supabase)

**`contacts`**

| Column | Type | Notes |
|--------|------|--------|
| `id` | uuid | PK |
| `name` | text | Canonical display name |
| `description` | text | e.g. “fintech founder” |
| `relationship_strength` | float | 0–1 or similar; MVP heuristic OK |
| `last_interaction_at` | timestamptz | Updated on new interaction |

**`interactions`**

| Column | Type | Notes |
|--------|------|--------|
| `id` | uuid | PK |
| `contact_id` | uuid | FK → contacts |
| `raw_text` | text | User message excerpt or full text |
| `summary` | text | Model- or template-generated |
| `sentiment` | text or json | e.g. positive / tense / opportunity |
| `created_at` | timestamptz | |

**`tasks`**

| Column | Type | Notes |
|--------|------|--------|
| `id` | uuid | PK |
| `contact_id` | uuid | FK, nullable if global |
| `description` | text | |
| `due_date` | date or timestamptz | |
| `status` | text | open / done / snoozed |

*Future:* links between contacts (“intro A to B”), companies, tags — out of scope for MVP unless trivial.

### 7.B Semantic memory (vector store)

**Embed**

- Interaction summaries and notable user notes.

**Enable**

- “What was the vibe with Juan?”
- “Who did I promise intros to?”
- Fuzzy recall when the user does not remember exact names.

### 7.C Memory extraction pipeline

On each inbound message:

1. **Classify intent** (see §9).
2. If CRM-relevant: **extract** people, actions, dates, sentiment, open loops.
3. **Upsert** `contacts`, insert `interactions`, create/update `tasks`.
4. **Embed** new text chunks and link to IDs.

**Failure mode:** if extraction is uncertain, Wei asks a **single clarifying question** rather than silently writing wrong memory.

---

## 8. Agent orchestrator

### 8.1 Per-message flow

1. Receive message (+ metadata: sender, chat id, timestamp).
2. Detect intent.
3. Retrieve relevant memory (structured + semantic).
4. Build context (compact: facts + open loops + recent tone).
5. Generate reply (LLM) in correct **response mode** (§10).
6. Optionally **schedule** follow-up (open loop + time rule).
7. Send reply.

### 8.2 Response modes

| Mode | When | Behavior |
|------|------|----------|
| **CRM** | User wants facts, status, lists | Clear, factual, light interpretation |
| **Coaching** | Decisions, anxiety, push/pull | Reflective, minimal, perspective-shifting |
| **Hybrid** | Most real threads | Fact anchor + one reframing line |

Mode can be inferred from intent + user phrasing; default to **hybrid** when unsure.

---

## 9. Intent detection (lightweight)

Categories (MVP):

| Intent | Description |
|--------|-------------|
| `log_contact` | Logging meeting / person / promise |
| `follow_up` | Asking about next steps or reminders |
| `decision_help` | Should I / push or wait |
| `reflection` | Debrief, emotional processing, pattern |
| `other` | General chat (still Wei-toned, memory-aware) |

**Implementation:** small classifier — rules + LLM labeler acceptable; no heavy training requirement for MVP.

---

## 10. Taoist coaching layer (prompting)

### 10.1 System prompt — essence

Wei combines:

- Precise relationship memory (cite when helpful, not as database dumps).
- Calm, grounded perspective aligned with **timing**, **awareness**, and **simplicity**.

**Avoid**

- Corporate tone, over-explaining, buzzwords, motivational poster language.

**Style**

- Short.  
- Sometimes one sharp question.  
- Occasionally poetic — sparingly.

### 10.2 Example pattern

- Not: “Don’t forget to follow up with Sarah.”
- Better: “Sarah is still open. A simple note might move this — or show you whether it’s truly stalled.”

---

## 11. Scheduler / nudge system

### 11.1 Trigger types (MVP → later)

| Type | MVP | Example |
|------|-----|---------|
| Time-based | Yes | N days after last interaction |
| Open-loop | Yes | Task still open, due or overdue |
| Pattern-based | Later | User repeatedly avoids a thread |

### 11.2 Nudge copy

Nudges should sound like Wei, not like a task manager:

- “You haven’t followed up with Juan. Maybe a lighter touch this time.”

**Orchestrator** owns rules; **iMessage layer** only delivers at scheduled times.

---

## 12. Example end-to-end flow

**User:** “Met Sarah, potential client. Interested but hesitant. I said I’d send proposal.”

**System**

- Create or update `contact` Sarah  
- Log `interaction` with summary + sentiment  
- Create `task`: send proposal  

**Wei:** “There’s interest, but not certainty. Your proposal should create clarity, not pressure.”

**Later (scheduled):** “Sarah is still open. Sending something simple may move this forward.”

---

## 13. MVP scope

### 13.1 Must ship

- Inbound iMessage → webhook/orchestrator path  
- Message → memory extraction + persistence  
- Contacts, interactions, tasks  
- Semantic search over interactions  
- Simple follow-up reminders (time + open-loop)  
- Taoist-toned generation with CRM/coaching/hybrid modes  
- Single-user deployment

### 13.2 Explicitly out of scope (MVP)

- Rich dashboards and analytics  
- Multi-user / teams / permissions model  
- Third-party integrations (calendar, email, Notion, etc.)  
- Complex CRM graphs and reporting  

---

## 14. What makes Wei different

Most CRM-adjacent agents optimize for **tracking completeness**.

Wei optimizes for **timing**, **awareness**, and **subtle action**.

It does not only ask “Did you follow up?” It invites “Is now the right moment?” — and holds memory so that question is grounded in real context.

---

## 15. Open questions

1. **Identity:** How is “user” bound to a phone/email in production (auth, pairing code, first-message onboarding)?
2. **Correction UX:** “Wei, that’s wrong about Juan” — explicit memory edit commands vs. natural correction.
3. **Group chats:** Exclude in MVP or read-only?
4. **Cost controls:** Model choice, caching, when to skip retrieval.
5. **Compliance:** Jurisdiction, disclaimers for coaching-adjacent copy, data export/delete.

---

## Document history

| Version | Date | Notes |
|---------|------|--------|
| 0.1 | 2026-04-09 | Initial draft from product concept + Photon iMessage kit alignment |
