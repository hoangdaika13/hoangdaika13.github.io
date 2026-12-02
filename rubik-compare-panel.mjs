import { compareSolvePlans } from "./rubik-compare-plans.mjs?v=1";
import { SOLVE_METHODS } from "./rubik-method-lessons.mjs?v=1";
import { esc } from "./rubik-player.mjs?v=8";

export function mountComparePanel(host, { methods, signal, onClose, onChoose }) {
  host.innerHTML = '<div class="rb-tool-heading"><div><h4>So sánh phương pháp</h4><p class="rb-note" data-rb-method-compare-source></p></div>' +
    '<button type="button" data-rb-method-compare-close>Đóng so sánh</button></div>' +
    '<p class="rb-note">Mỗi ký hiệu tính là một nước. Lượt 180° được tính thêm trong tổng lượt 90° tương đương.</p>' +
    '<div class="rb-compare-method-rows"></div>' +
    '<div class="rb-controls"><button type="button" data-rb-method-compare-stop hidden>Dừng tính</button>' +
    '<button type="button" data-rb-method-compare-retry hidden>Tính các cách còn lại</button>' +
    '<p class="rb-solve-status" data-rb-method-compare-status role="status"></p></div>';
  const at = (key) => host.querySelector("[data-rb-method-compare-" + key + "]");
  const list = host.querySelector(".rb-compare-method-rows");
  const stop = at("stop");
  const retry = at("retry");
  const status = at("status");
  const saved = new Map();
  let snapshot;
  let running;
  let rows;

  function finishStatus(message) {
    stop.hidden = !running;
    retry.hidden = Boolean(running) || !rows || [...rows.values()].every((row) => row.status === "ready");
    status.textContent = message;
  }

  function render() {
    const available = [...rows.values()].filter((row) => row.status === "ready");
    const minimum = Math.min(...available.map(({ summary }) => summary.turns));
    const done = available.length;
    for (const card of list.children) {
      const row = rows.get(card.dataset.rbCompareRow);
      const metrics = card.querySelector("[data-rb-compare-metrics]");
      const use = card.querySelector("button");
      card.dataset.status = row.status;
      use.hidden = row.status !== "ready";
      if (row.status === "ready") {
        const { turns, quarterTurns, halfTurns, activeStages } = row.summary;
        metrics.textContent = turns + " nước · " + activeStages + " chặng có nước · " + halfTurns +
          " nước 180° · " + quarterTurns + " lượt 90° tương đương";
      } else if (row.status === "error") {
        metrics.textContent = row.error || "Chưa tính được lời giải này.";
      } else {
        metrics.textContent = row.status === "running" ? "Đang tính…" : row.status === "stopped" ? "Chưa tính" : "Đang chờ";
      }
      const shortest = !running && done > 1 && row.summary?.turns === minimum;
      card.toggleAttribute("data-shortest", shortest);
      card.querySelector("[data-rb-compare-best]").hidden = !shortest;
    }
  }

  function cancel() {
    if (!running) return;
    const previous = running;
    running = undefined;
    previous.abort();
    for (const row of rows.values()) {
      if (row.status === "queued" || row.status === "running") row.status = "stopped";
    }
    render();
    finishStatus("Đã dừng. Bạn có thể dùng các lời giải đã tính xong.");
  }

  function close() {
    cancel();
    snapshot = undefined;
    host.hidden = true;
  }

  async function calculate(requested) {
    const run = new AbortController();
    running = run;
    const base = snapshot;
    const cache = saved.get(base.facelets);
    finishStatus("Đang tính lời giải cho cùng một trạng thái khối…");
    try {
      await compareSolvePlans(base.facelets, {
        methods: requested,
        signal: run.signal,
        cachedPlans: cache,
        onUpdate(row) {
          if (running !== run || signal.aborted) return;
          rows.set(row.method, row);
          if (row.status === "ready") cache.set(row.method, row.plan);
          render();
        }
      });
    } catch (error) {
      if (running !== run || signal.aborted) return;
      running = undefined;
      for (const row of rows.values()) if (row.status === "running" || row.status === "queued") row.status = "stopped";
      render();
      finishStatus("Đã lưu các kết quả có sẵn. Bạn có thể thử lại phần còn lại.");
      return;
    }
    if (running !== run || signal.aborted) return;
    running = undefined;
    render();
    const ready = [...rows.values()].filter((row) => row.status === "ready");
    finishStatus("Đã đối chiếu " + ready.length + "/" + methods.length + " lời giải bằng mô phỏng." +
      (ready.length > 1 ? " Có thể chọn theo số nước hoặc theo cách bạn muốn luyện." : ""));
    return ready;
  }

  function open(base, { focus = true } = {}) {
    cancel();
    snapshot = base;
    if (!saved.has(base.facelets)) {
      if (saved.size >= 3) saved.delete(saved.keys().next().value);
      saved.set(base.facelets, new Map());
    }
    if (base.plan) saved.get(base.facelets).set(base.plan.method, base.plan);
    rows = new Map(methods.map((method) => [method, { method, status: "queued" }]));
    at("source").textContent = base.label;
    list.innerHTML = methods.map((method) => '<article data-rb-compare-row="' + method +
      '"><div><h5>' + esc(SOLVE_METHODS[method].label) + '</h5><p class="rb-note" data-rb-compare-metrics></p>' +
      '<p class="rb-compare-best" data-rb-compare-best hidden>Ít nước nhất trong bảng</p></div>' +
      '<button type="button" data-rb-compare-use="' + method + '" aria-label="Dùng lời giải ' +
      esc(SOLVE_METHODS[method].label) + '" hidden>Dùng lời giải</button></article>').join("");
    host.hidden = false;
    if (focus) at("close").focus();
    render();
    return calculate(methods);
  }

  at("close").addEventListener("click", () => { close(); onClose?.(); }, { signal });
  stop.addEventListener("click", () => {
    cancel();
    retry.focus();
  }, { signal });
  retry.addEventListener("click", () => {
    if (running || !snapshot) return;
    calculate(methods.filter((method) => rows.get(method).status !== "ready"));
    stop.focus();
  }, { signal });
  list.addEventListener("click", (event) => {
    const button = event.target.closest("[data-rb-compare-use]");
    const row = button && rows.get(button.dataset.rbCompareUse);
    if (row?.status === "ready" && snapshot) onChoose(snapshot, row.plan);
  }, { signal });
  signal.addEventListener("abort", close, { once: true });
  return { open, close,
    reveal(facelets) {
      if (host.hidden || snapshot?.facelets !== facelets) return false;
      host.scrollIntoView({ block: "nearest" });
      at("close").focus({ preventScroll: true });
      return true;
    }
  };
}
