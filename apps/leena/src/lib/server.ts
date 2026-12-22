import "server-only";
import { NextResponse } from "next/server";
// Best-effort per-instance guard. Configure a deployment-wide Vercel Firewall
// rate-limit rule before exposing paid endpoints publicly (see README).
const buckets = new Map<string, { count: number; until: number }>();
export function guard(request: Request, limit = 15) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    return NextResponse.json(
      { error: "Requests must come from this workspace." },
      { status: 403 },
    );
  if (Number(request.headers.get("content-length") || 0) > 4_000_000)
    return NextResponse.json(
      { error: "Request is too large." },
      { status: 413 },
    );
  const now = Date.now();
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  for (const [key, value] of buckets)
    if (value.until < now) buckets.delete(key);
  const key = `${new URL(request.url).pathname}:${ip}`;
  const bucket = buckets.get(key) ?? { count: 0, until: now + 60_000 };
  if (bucket.count >= limit)
    return NextResponse.json(
      { error: "A little pause. Please try again in a minute." },
      { status: 429 },
    );
  bucket.count++;
  buckets.set(key, bucket);
  return null;
}
export function unavailable(service: string) {
  return NextResponse.json(
    {
      error: `${service} is not configured yet. Manual missions are ready to use.`,
    },
    { status: 503 },
  );
}
export function providerError() {
  return NextResponse.json(
    {
      error:
        "The AI service could not complete this request. Please try again shortly.",
    },
    { status: 502 },
  );
}
