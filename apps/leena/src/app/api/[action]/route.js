import OpenAI from "openai";
import { guard } from "@/lib/server";
import { POST as transcribe } from "../speech/transcribe/route";
import { POST as synthesize } from "../speech/synthesize/route";
import { handle } from "../../../../../leena-jobsite/api.js";

export const runtime = "nodejs";
export const maxDuration = 30;

async function generate(parts, instructions, history = []) {
  const client = new OpenAI({ timeout: 14000, maxRetries: 0 });
  const result = await client.responses.create({
    model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
    instructions,
    input: [...history, { role: "user", parts }].map((turn) => ({
      role: turn.role === "model" ? "assistant" : "user",
      content: turn.parts.map((part) => part.text).join(" "),
    })),
    store: false,
    max_output_tokens: 450,
  });
  if (!result.output_text?.trim()) throw new Error("No answer available");
  return result.output_text.trim();
}

export async function POST(incoming) {
  // Next can normalize loopback addresses and use an internal host behind a proxy.
  // Compare the browser origin to the public Host, never to a supplied Origin alone.
  const url = new URL(incoming.url);
  const host = incoming.headers.get("host");
  if (host) url.host = host;
  if (process.env.VERCEL) url.protocol = "https:";
  if (incoming.headers.get("origin") !== url.origin) {
    return new Response(null, { status: 403 });
  }
  if (Number(incoming.headers.get("content-length")) > 1600000) {
    return new Response(null, { status: 413 });
  }
  const request = new Request(url, {
    method: "POST",
    headers: incoming.headers,
    body: incoming.body,
    duplex: "half",
  });
  const blocked = guard(request, 15);
  if (blocked) return blocked;

  // Reuse the console's server-side speech handlers and per-client limits.
  function speechRequest(action, body) {
    const headers = new Headers();
    for (const key of ["origin", "x-forwarded-for"]) {
      const value = request.headers.get(key);
      if (value) headers.set(key, value);
    }
    return new Request(new URL("/api/speech/" + action, request.url), {
      method: "POST",
      headers,
      body,
    });
  }

  const services = {};
  if (process.env.OPENAI_API_KEY) services.generate = generate;
  if (process.env.SARVAM_API_KEY) {
    services.transcribe = (wav) => {
      const form = new FormData();
      form.append("file", new Blob([wav], { type: "audio/wav" }), "speech.wav");
      form.append("language", "en-IN");
      return transcribe(speechRequest("transcribe", form));
    };
    services.speak = async (text) => {
      const language = /[\u0c80-\u0cff]/u.test(text)
        ? "kn-IN"
        : /[\u0900-\u097f]/u.test(text)
          ? "hi-IN"
          : "en-IN";
      const response = await synthesize(
        speechRequest("synthesize", JSON.stringify({ text, language })),
      );
      if (!response.ok) return response;
      const { audio } = await response.json();
      const bytes = Buffer.from(audio, "base64");
      const type =
        bytes.toString("ascii", 0, 4) === "RIFF" ? "audio/wav" : "audio/mpeg";
      return new Response(bytes, { headers: { "Content-Type": type } });
    };
  }
  return handle(request, services);
}
