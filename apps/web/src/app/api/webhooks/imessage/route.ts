import { NextResponse } from "next/server";
import { runWeiOrchestrator } from "@/lib/orchestrator";
import { parseInboundPayload } from "@/lib/imessage-webhook";

export const runtime = "nodejs";

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

function verifyBearer(request: Request, secret: string | undefined): boolean {
  if (!secret) return false;
  const auth = request.headers.get("authorization");
  return auth === `Bearer ${secret}`;
}

/**
 * Inbound: Photon bridge POSTs JSON (see IMessageInboundPayload).
 * Outbound: JSON body with { text } or { texts } for Wei to send back via the bridge.
 */
export async function POST(request: Request) {
  const secret = process.env.WEBHOOK_SECRET;
  if (!verifyBearer(request, secret)) {
    return unauthorized();
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const payload = parseInboundPayload(json);
  if (!payload) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const reply = await runWeiOrchestrator(payload);
  return NextResponse.json(reply);
}
