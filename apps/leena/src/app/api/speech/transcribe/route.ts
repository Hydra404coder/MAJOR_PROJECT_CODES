import { NextResponse } from "next/server";
import { guard, providerError, unavailable } from "@/lib/server";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(request: Request) {
  const blocked = guard(request, 10);
  if (blocked) return blocked;
  if (!process.env.SARVAM_API_KEY) return unavailable("Voice input");
  try {
    const input = await request.formData();
    const file = input.get("file");
    const language = input.get("language");
    if (
      !(file instanceof File) ||
      file.size < 1 ||
      file.size > 3_500_000 ||
      !["audio/webm", "audio/mp4", "audio/wav", "audio/ogg", "audio/mpeg"].some(
        (t) => file.type.startsWith(t),
      ) ||
      !["en-IN", "hi-IN", "kn-IN"].includes(String(language))
    )
      return NextResponse.json(
        { error: "Send an audio clip under 30 seconds (maximum 3.5 MB)." },
        { status: 400 },
      );
    const form = new FormData();
    form.append("file", file);
    form.append("model", process.env.SARVAM_STT_MODEL || "saaras:v4");
    form.append("language_code", String(language));
    form.append("mode", "transcribe");
    const response = await fetch("https://api.sarvam.ai/speech-to-text", {
      method: "POST",
      headers: { "api-subscription-key": process.env.SARVAM_API_KEY },
      body: form,
      signal: AbortSignal.timeout(35000),
    });
    if (!response.ok) return providerError();
    const data = await response.json();
    if (typeof data.transcript !== "string" || !data.transcript.trim())
      return NextResponse.json(
        { error: "No speech was detected. Please try again." },
        { status: 422 },
      );
    return NextResponse.json({ text: data.transcript });
  } catch {
    return providerError();
  }
}
