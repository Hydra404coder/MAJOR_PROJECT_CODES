import { localAnswer } from "./local.js";
import { listen } from "./record.js";
const $ = (id) => document.getElementById(id);
const input = $("question").querySelector("input"),
  mic = $("mic"),
  chat = $("chat"),
  history = [];
const notice = (text) => ($("notice").textContent = text);
const scroll = () => (chat.scrollTop = chat.scrollHeight);
const icon = (id) =>
  '<svg class="icon" aria-hidden="true"><use href="/icons.svg#' +
  id +
  '"/></svg>';
let busy = false,
  recorder,
  voiceInput = false,
  session = 0,
  speaking,
  player,
  url,
  generation = 0,
  pendingQuestion,
  pendingSpeech;
async function post(route, body, controller) {
  const r = await fetch("/api/" + route, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.any([controller.signal, AbortSignal.timeout(17000)]),
  });
  if (!r.ok) throw Error("Request failed");
  return r;
}
function lock(value) {
  busy = value;
  $("cancelVoice").hidden = !value;
  input.disabled = $("send").disabled = value;
  mic.disabled = value && !recorder;
  document
    .querySelectorAll("#suggestions button")
    .forEach((b) => (b.disabled = value));
}
function stopAudio() {
  generation++;
  pendingSpeech?.abort();
  player?.pause();
  if (url) URL.revokeObjectURL(url);
  url = null;
  window.speechSynthesis?.cancel();
  if (speaking) speaking.innerHTML = icon("volume-2") + " Listen";
  speaking = null;
}
async function speak(button, text) {
  const playing = speaking === button;
  stopAudio();
  if (playing) return;
  const id = generation;
  speaking = button;
  button.innerHTML = icon("square") + " Stop";
  notice("");
  try {
    const data = await (
      await post(
        "speak",
        { text: text.slice(0, 1000) },
        (pendingSpeech = new AbortController()),
      )
    ).blob();
    if (id !== generation) return;
    url = URL.createObjectURL(data);
    player = new Audio(url);
    player.onended = () => {
      if (id === generation) stopAudio();
    };
    player.onerror = () => {
      if (id === generation) stopAudio();
    };
    await player.play();
  } catch {
    if (id !== generation) return;
    if (!window.speechSynthesis) {
      notice("Audio unavailable. You can read the answer above.");
      stopAudio();
      return;
    }
    notice("Using the browser voice.");
    const voice = new SpeechSynthesisUtterance(text);
    voice.onend = voice.onerror = () => {
      if (id === generation) stopAudio();
    };
    window.speechSynthesis.speak(voice);
  }
}
function message(text, mine = false) {
  const box = document.createElement("div");
  box.className = mine ? "bubble mine" : "bubble";
  box.textContent = text;
  $("messages").append(box);
  scroll();
  return box;
}
async function ask(question, aloud = false) {
  if (busy || !question.trim()) return;
  const active = session;
  stopAudio();
  input.value = "";
  $("suggestions").hidden = true;
  $("assistant").focus({ preventScroll: true });
  message(question, true);
  lock(true);
  notice("Checking project notes…");
  try {
    pendingQuestion = new AbortController();
    const { answer, source } = await post(
      "ask",
      { question, history: history.slice(-3) },
      pendingQuestion,
    )
      .then((response) => response.json())
      .catch(() => ({ answer: localAnswer(question), source: "Local notes" }));
    if (active !== session) return;
    history.push({ q: question, a: answer });
    const bubble = message(answer);
    const meta = document.createElement("div");
    meta.textContent = source || "LEENA";
    const listen = document.createElement("button");
    listen.className = "textlink";
    listen.innerHTML = icon("volume-2") + " Listen";
    listen.onclick = () => speak(listen, answer);
    meta.append(listen);
    bubble.append(meta);
    notice("");
    scroll();
    if (aloud && session === active) speak(listen, answer);
  } catch {
    if (active !== session) return;
    notice("Could not reach the assistant. Please try again in a minute.");
    input.value = question;
  } finally {
    if (active !== session) return;
    lock(false);
    if (
      session === active &&
      document.activeElement === $("assistant") &&
      window.matchMedia("(pointer: fine)").matches
    ) {
      input.focus({ preventScroll: true });
    }
  }
}
$("question").onsubmit = (e) => {
  e.preventDefault();
  ask(input.value.trim(), voiceInput && $("speakOption").checked);
  voiceInput = false;
};
for (const b of document.querySelectorAll("#suggestions button"))
  b.onclick = () => ask(b.textContent.trim());
function cancelAll() {
  session++;
  pendingQuestion?.abort();
  voiceInput = false;
  recorder?.cancel();
  recorder = null;
  stopAudio();
  lock(false);
  notice("");
}
$("cancelVoice").onclick = cancelAll;
$("assistant").addEventListener("hide.bs.offcanvas", cancelAll);
mic.onclick = () => {
  if (recorder) {
    recorder.stop();
    return;
  }
  stopAudio();
  lock(true);
  mic.disabled = false;
  mic.classList.add("recording");
  mic.innerHTML = icon("square");
  mic.title = "Stop and review";
  mic.setAttribute("aria-label", mic.title);
  recorder = listen(notice, (message, text) => {
    recorder = null;
    mic.classList.remove("recording");
    mic.innerHTML = icon("mic");
    mic.title = "Record question";
    mic.setAttribute("aria-label", mic.title);
    lock(false);
    notice(message);
    if (text) {
      input.value = text;
      voiceInput = true;
      input.focus();
    }
  });
};
