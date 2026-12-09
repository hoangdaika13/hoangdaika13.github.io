(() => {
  "use strict";

  const tools = {
    "/dinh-dang-json/": "json-formatter",
    "/projects/hh-voice-studio/": "srt-shift"
  };
  const page = location.pathname.replace(/(?:\/index\.html|\/)?$/, "/");
  const tool = Object.hasOwn(tools, page) ? tools[page] : "";
  if (!tool) return;

  const stages = ["opened", "started", "completed"];
  let nextStage = 0;
  const pending = [];
  let sessionId;
  let queued = false;

  function allowed() {
    try {
      if (localStorage.getItem("hh-tracking-consent") !== "yes") return false;
      const setting = JSON.parse(localStorage.getItem("hh-consent-preferences.v1") || "null");
      return setting === null || setting.preferences?.analytics === true;
    } catch {
      return false;
    }
  }

  function flush() {
    queued = false;
    const events = pending.splice(0);
    if (!events.length) return;
    if (!allowed()) {
      nextStage -= events.length;
      return;
    }
    fetch("/api/platform/summary", {
      method: "POST",
      credentials: "omit",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visitorId: sessionId, sessionId, analyticsConsent: true, page, module: tool, events })
    }).catch(() => {});
  }

  function record(name, stage) {
    if (name !== tool || !stages.includes(stage) || !allowed()) return;
    if (stage === "started" && nextStage === 0) record(tool, "opened");
    if (stages[nextStage] !== stage) return;
    if (!sessionId) sessionId = globalThis.crypto?.randomUUID?.();
    if (!sessionId) return;
    nextStage++;
    pending.push({
      type: stage === "opened" ? "page_view" : stage === "completed" ? "conversion" : "action",
      route: page,
      module: tool,
      action: "seo-tool-" + stage
    });
    if (!queued) {
      queued = true;
      queueMicrotask(flush);
    }
  }

  window.HHPublicSeoEvents = Object.freeze({ record });
  record(tool, "opened");
})();
