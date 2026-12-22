import { NextResponse } from "next/server";
import { z } from "zod";
import { guard, providerError, unavailable } from "@/lib/server";
export const runtime = "nodejs";
export const maxDuration = 60;
const schema = z.object({
  text: z.string().trim().min(1).max(1000),
  language: z.enum(["en-IN", "hi-IN", "kn-IN"]),
});
export async function POST(request: Request) {
  const blocked = guard(request, 10);
  if (blocked) return blocked;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { error: "Send text up to 1,000 characters and a supported language." },
      { status: 400 },
    );
  if (!process.env.SARVAM_API_KEY) return unavailable("Spoken replies");
  try {
    const response = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": process.env.SARVAM_API_KEY,
      },
      body: JSON.stringify({
        text: parsed.data.text,
        language_code: parsed.data.language,
        model: process.env.SARVAM_TTS_MODEL || "bulbul:v3",
        speaker: process.env.SARVAM_SPEAKER || "shubh",
        speech_sample_rate: 24000,
      }),
      signal: AbortSignal.timeout(35000),
    });
    if (!response.ok) return providerError();
    const data = await response.json();
    if (!data.audios?.[0]) return providerError();
    return NextResponse.json({ audio: data.audios[0] });
  } catch {
    return providerError();
  }
}
