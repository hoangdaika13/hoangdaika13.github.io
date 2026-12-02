import { describeMethodMove } from "./rubik-method-lessons.mjs?v=1";

function vietnameseVoice(synthesis) {
  const voices = synthesis.getVoices?.() || [];
  const localized = voices.filter(({ lang }) => /^vi(?:[-_]|$)/i.test(lang || ""));
  return localized.find(({ localService }) => localService) || localized[0];
}

function spokenCue(step) {
  if (!Number.isInteger(step?.index) || !Number.isInteger(step.total) || step.index < 0 || step.index >= step.total) return "";
  const description = describeMethodMove(step.move);
  return description ? "Bước " + (step.index + 1) + ". " + description.replaceAll("°", " độ") : "";
}

export function mountRubikStepVoice(host, { signal } = {}) {
  const doc = host.ownerDocument;
  const view = doc.defaultView;
  const synthesis = view?.speechSynthesis;
  const Utterance = view?.SpeechSynthesisUtterance;
  const supported = typeof synthesis?.speak === "function" && typeof synthesis?.cancel === "function" &&
    typeof Utterance === "function";
  const controller = new AbortController();
  const events = { signal: controller.signal };

  const controls = doc.createElement("div");
  controls.className = "rb-controls rb-step-voice-controls";
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "Đọc hướng dẫn Rubik");
  const toggle = doc.createElement("button");
  toggle.type = "button";
  toggle.dataset.rbVoiceToggle = "";
  toggle.textContent = "Tự đọc bước";
  const read = doc.createElement("button");
  read.type = "button";
  read.dataset.rbVoiceRead = "";
  read.textContent = "Đọc bước này";
  controls.append(toggle, read);
  const status = doc.createElement("p");
  status.className = "rb-note rb-step-voice-status";
  status.dataset.rbVoiceStatus = "";
  status.setAttribute("role", "status");
  host.replaceChildren(controls, status);

  let automatic = false;
  let voice;
  let cue = "";
  let active;
  let failure = "";

  function render() {
    const unavailable = !supported || !voice;
    toggle.disabled = read.disabled = unavailable || !cue || controller.signal.aborted;
    toggle.setAttribute("aria-pressed", String(automatic));
    status.textContent = !supported ? "Trình duyệt chưa hỗ trợ đọc hướng dẫn." :
      !voice ? "Thiết bị chưa có giọng đọc tiếng Việt." : failure;
    status.hidden = !status.textContent;
  }

  function stop() {
    if (!active) return;
    active = undefined;
    synthesis.cancel();
  }

  function play() {
    if (!cue || !voice || doc.hidden || controller.signal.aborted) return;
    stop();
    failure = "";
    render();
    try {
      const next = new Utterance(cue);
      next.lang = voice.lang;
      next.voice = voice;
      next.rate = .95;
      next.onend = () => { if (active === next) active = undefined; };
      next.onerror = (event) => {
        if (active !== next) return;
        active = undefined;
        if (["canceled", "interrupted"].includes(event.error)) return;
        failure = "Chưa phát được giọng đọc. Bạn có thể đọc hướng dẫn trên màn hình.";
        render();
      };
      active = next;
      synthesis.speak(next);
    } catch {
      active = undefined;
      failure = "Chưa phát được giọng đọc. Bạn có thể đọc hướng dẫn trên màn hình.";
      render();
    }
  }

  function refreshVoices() {
    try { voice = supported ? vietnameseVoice(synthesis) : undefined; }
    catch { voice = undefined; }
    if (!voice) stop();
    render();
  }

  function update(step) {
    if (controller.signal.aborted) return;
    const nextCue = spokenCue(step);
    if (nextCue === cue) return;
    stop();
    cue = nextCue;
    failure = "";
    render();
    if (automatic) play();
  }

  function dispose() {
    if (controller.signal.aborted) return;
    stop();
    automatic = false;
    controller.abort();
    signal?.removeEventListener("abort", dispose);
    render();
  }

  toggle.addEventListener("click", () => {
    automatic = !automatic;
    if (automatic) play();
    else stop();
    render();
  }, events);
  read.addEventListener("click", play, events);
  doc.addEventListener("visibilitychange", () => { if (doc.hidden) stop(); }, events);
  view?.addEventListener("pagehide", stop, events);
  synthesis?.addEventListener?.("voiceschanged", refreshVoices, events);
  signal?.addEventListener("abort", dispose, { once: true });
  refreshVoices();
  if (signal?.aborted) dispose();

  return { update, stop, dispose };
}
