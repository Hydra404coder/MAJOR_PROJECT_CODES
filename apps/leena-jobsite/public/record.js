import { wavData } from "./audio.js";
export function listen(report, done) {
  let stream,
    recorder,
    interval,
    ctx,
    cancelled = false,
    timer;
  const abort = new AbortController();
  function cleanup() {
    clearTimeout(timer);
    clearInterval(interval);
    if (recorder?.state === "recording") recorder.stop();
    stream?.getTracks().forEach((t) => t.stop());
    if (ctx && ctx.state !== "closed") ctx.close().catch(() => {});
  }
  function finish(message, text) {
    if (cancelled) return;
    cancelled = true;
    abort.abort();
    cleanup();
    done(message, text);
  }
  async function start() {
    try {
      report("Allow microphone access…");
      timer = setTimeout(
        () =>
          finish(
            "Microphone timed out. Check site permissions or type instead.",
          ),
        10000,
      );
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      if (cancelled) {
        cleanup();
        return;
      }
      clearTimeout(timer);
      recorder = new MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onerror = () =>
        finish("Recording failed. Retry or type instead.");
      recorder.onstop = async () => {
        if (cancelled) return;
        cleanup();
        try {
          report("Transcribing…");
          timer = setTimeout(
            () => finish("No transcription received. Retry or type instead."),
            23000,
          );
          const audio = await wavData(
            new Blob(chunks, { type: recorder.mimeType }),
          );
          if (cancelled) return;
          const r = await fetch("/api/transcribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ audio }),
            signal: abort.signal,
          });
          if (r.status === 422)
            return finish("No clear speech. Move closer and try again.");
          if (!r.ok) throw Error();
          const { text } = await r.json();
          finish("Review the transcript before sending.", text);
        } catch (error) {
          finish(
            error.message === "quiet"
              ? "No speech detected. Check your microphone."
              : "Transcription unavailable. Retry or type instead.",
          );
        }
      };
      recorder.start();
      let analyser, samples;
      try {
        ctx = new AudioContext();
        analyser = ctx.createAnalyser();
        ctx.createMediaStreamSource(stream).connect(analyser);
        samples = new Float32Array(analyser.fftSize);
      } catch {}
      const start = Date.now();
      let lastVoice = 0,
        voiced = 0;
      function meter() {
        const now = Date.now();
        if (analyser) {
          analyser.getFloatTimeDomainData(samples);
          if (
            Math.sqrt(
              samples.reduce((sum, n) => sum + n * n, 0) / samples.length,
            ) > 0.018
          ) {
            lastVoice = now;
            voiced++;
          }
        }
        report(
          "Listening · " +
            Math.floor((now - start) / 1000) +
            "s · Tap stop to finish",
        );
        if (now - start > 29000 || (voiced > 4 && now - lastVoice > 2100))
          stop();
      }
      meter();
      interval = setInterval(meter, 100);
    } catch {
      finish("Microphone unavailable. Check permission or type instead.");
    }
  }
  function stop() {
    if (cancelled) return;
    if (recorder?.state === "recording") {
      clearInterval(interval);
      recorder.stop();
      timer = setTimeout(
        () => finish("Recording timed out. Please retry."),
        3000,
      );
    } else finish("");
  }
  queueMicrotask(start);
  return { stop, cancel: () => finish("") };
}
