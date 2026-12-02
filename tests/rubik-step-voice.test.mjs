import assert from "node:assert/strict";
import test from "node:test";
import { mountRubikStepVoice } from "../rubik-step-voice.mjs";

class Element extends EventTarget {
  constructor(ownerDocument) {
    super();
    this.ownerDocument = ownerDocument;
    this.children = [];
    this.dataset = {};
    this.attributes = new Map();
  }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  setAttribute(key, value) { this.attributes.set(key, value); }
  click() { if (!this.disabled) this.dispatchEvent(new Event("click")); }
}

function mount({ supported = true, voices = [], signal } = {}) {
  const called = [];
  const synthesis = Object.assign(new EventTarget(), {
    getVoices: () => voices,
    speak: (utterance) => called.push(utterance),
    cancel: () => called.push("cancel")
  });
  class Utterance { constructor(text) { this.text = text; } }
  const view = Object.assign(new EventTarget(), supported ? {
    speechSynthesis: synthesis, SpeechSynthesisUtterance: Utterance
  } : {});
  const doc = Object.assign(new EventTarget(), {
    defaultView: view, hidden: false, createElement: () => new Element(doc)
  });
  const host = new Element(doc);
  const voice = mountRubikStepVoice(host, { signal });
  const [controls, status] = host.children;
  const [toggle, read] = controls.children;
  return { voice, toggle, read, status, synthesis, doc, view, called };
}
const vi = { lang: "vi-VN", localService: true };

test("reading a Rubik step on demand uses Vietnamese without turning on automatic reading", () => {
  const { voice, toggle, read, called } = mount({ voices: [{ lang: "vi", localService: false }, vi] });
  voice.update({ move: "R'", index: 0, total: 2 });
  assert.equal(called.length, 0);
  assert.equal(toggle.attributes.get("aria-pressed"), "false");
  read.click();
  assert.equal(called[0].voice, vi);
  assert.match(called[0].text, /Bước 1\. .*mặt phải.*tâm đỏ 90 độ ngược chiều/);
  voice.update({ move: "F2", index: 1, total: 2 });
  assert.deepEqual(called.slice(1), ["cancel"]);
  read.click();
  assert.match(called.at(-1).text, /Bước 2\. .*mặt trước.*180 độ/);
  voice.update({ index: 2, total: 2 });
  assert.equal(read.disabled, true);
});

test("automatic reading replaces stale speech once and stops on hide and abort", () => {
  const route = new AbortController();
  const { voice, toggle, doc, called } = mount({ voices: [vi], signal: route.signal });
  voice.update({ move: "U", index: 0, total: 4 });
  toggle.click();
  assert.equal(toggle.attributes.get("aria-pressed"), "true");
  voice.update({ move: "U", index: 0, total: 4 });
  assert.equal(called.length, 1);
  voice.update({ move: "B'", index: 1, total: 4 });
  assert.equal(called[1], "cancel");
  assert.match(called[2].text, /mặt sau.*tâm xanh lá/);
  called[0].onend(); // The previous utterance must not clear the current one.
  doc.hidden = true;
  doc.dispatchEvent(new Event("visibilitychange"));
  voice.update({ move: "L", index: 2, total: 4 });
  assert.equal(called[3], "cancel");
  assert.equal(called.length, 4);
  doc.hidden = false;
  doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(called.length, 4);
  voice.update({ move: "D2", index: 3, total: 4 });
  assert.match(called[4].text, /Bước 4/);
  route.abort();
  assert.equal(called[5], "cancel");
  assert.equal(toggle.disabled, true);
  voice.update({ move: "U", index: 0, total: 4 });
  assert.equal(called.length, 6);
});

test("missing Vietnamese voices and playback failure leave a textual fallback", () => {
  const unavailable = mount({ supported: false });
  assert.equal(unavailable.read.disabled, true);
  assert.match(unavailable.status.textContent, /chưa hỗ trợ/);
  const voices = [];
  const { voice, read, synthesis, status, called } = mount({ voices });
  voice.update({ move: "F", index: 0, total: 1 });
  assert.equal(read.disabled, true);
  assert.match(status.textContent, /giọng đọc tiếng Việt/);
  voices.push(vi);
  synthesis.dispatchEvent(new Event("voiceschanged"));
  assert.equal(read.disabled, false);
  assert.equal(called.length, 0);
  read.click();
  called[0].onerror({ error: "synthesis-failed" });
  assert.match(status.textContent, /đọc hướng dẫn trên màn hình/);
  read.click();
  assert.equal(status.hidden, true);
  voice.dispose();
});
