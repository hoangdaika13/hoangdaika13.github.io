// A guided technique advances when the next real cube state matches its checkpoint.
// Target exercises still grade the player's final pattern independently.
export function createPracticeRoute(initial, moves, apply, equal = Object.is, criterion = "target") {
  const states = [initial];
  for (const move of moves) states.push(apply(states.at(-1), move));
  const strict = criterion === "sequence";
  function checkpoint(state, previous) {
    const before = states[previous.step];
    const step = previous.step + 1;
    if (step <= moves.length && equal(state, states[step]) &&
      (previous.aligned || !equal(before, states[step]))) {
      return { step, aligned: true };
    }
    if (equal(state, states[previous.step])) return { step: previous.step, aligned: true };
    const last = strict ? previous.step - 1 : moves.length;
    for (let i = last; i >= 0; i--) {
      if (equal(state, states[i])) return { step: i, aligned: true };
    }
    return { step: previous.step, aligned: false };
  }
  return { checkpoint, strict, moves, target: states.at(-1) };
}

export function createPracticeControls({ guide, config, signal, onHint, getMove, describe, focusMove, highlight, preview, showTarget }) {
  const root = document.createElement("section");
  root.className = "rb-guidance";
  root.setAttribute("aria-label", "Hướng dẫn thực hành");

  const actions = document.createElement("div");
  actions.className = "rb-controls rb-guidance-actions";
  const hint = document.createElement("button");
  hint.type = "button";
  hint.dataset.player = "hint";
  const target = document.createElement("button");
  target.type = "button";
  target.dataset.player = "target";
  target.textContent = "Xem trạng thái mục tiêu";
  target.setAttribute("aria-expanded", "false");
  actions.append(hint, target);

  const criterion = document.createElement("p");
  criterion.className = "rb-note rb-guidance-criterion";
  criterion.textContent = guide.strict
    ? "Hoàn thành các bước của kỹ thuật theo thứ tự. Một nước hợp lệ tạo đúng trạng thái của bước cũng được chấp nhận."
    : "Đưa khối về trạng thái mục tiêu bằng bất kỳ chuỗi nước hợp lệ nào. Các bước mẫu dùng để hướng dẫn.";

  const status = document.createElement("p");
  status.className = "rb-guidance-status";
  status.setAttribute("role", "status");
  status.dataset.rbGuidanceStatus = "";
  const cue = document.createElement("p");
  cue.className = "rb-note rb-guidance-cue";
  cue.dataset.rbGuidanceHint = "";
  cue.setAttribute("role", "status");
  const demoHost = document.createElement("div");
  demoHost.className = "rb-guidance-demo";
  demoHost.dataset.rbHintPreview = "";
  demoHost.hidden = true;
  const targetHost = document.createElement("div");
  targetHost.className = "rb-guidance-target";
  targetHost.dataset.rbTargetPreview = "";
  targetHost.hidden = true;
  root.append(actions, cue, status, criterion, demoHost, targetHost);

  let level = 0;
  let current;
  let complete;
  let disposeTarget;
  let disposeDemo;

  function closeDemo() {
    disposeDemo?.();
    disposeDemo = undefined;
    demoHost.replaceChildren();
    demoHost.hidden = true;
  }

  function closeTarget() {
    disposeTarget?.();
    disposeTarget = undefined;
    targetHost.replaceChildren();
    targetHost.hidden = true;
    target.setAttribute("aria-expanded", "false");
    target.textContent = "Xem trạng thái mục tiêu";
  }

  function step(location, reached, changed) {
    current = location;
    complete = reached;
    if (changed) {
      level = 0;
      delete root.dataset.hintLevel;
      cue.textContent = "";
      closeDemo();
    }
    const upcoming = complete ? "" : getMove(location);
    hint.disabled = !upcoming;
    if (level === 0) hint.textContent = "Gợi ý";
    const total = guide.moves.length;
    const progress = current.step + "/" + total + " bước theo mẫu";
    status.dataset.state = complete ? "done" : current.aligned ? "aligned" : "off-track";
    status.textContent = complete ? "Đã hoàn thành mục tiêu." :
      current.aligned ? progress + ". Tiếp tục với nước kế tiếp." :
        progress + ". Khối đang ở ngoài đường giải mẫu. Chọn Hoàn tác để quay lại một nước. " +
        (upcoming ? focusMove(upcoming) : "Đối chiếu lại trạng thái mục tiêu.");
  }

  hint.addEventListener("click", () => {
    if (complete || !current) return;
    const move = getMove(current);
    if (!move) return;
    const nextLevel = Math.min(3, level + 1);
    if (nextLevel !== level) onHint?.(nextLevel);
    level = nextLevel;
    root.dataset.hintLevel = String(level);
    const starting = current.aligned && current.step === 0;
    if (level === 1) {
      cue.textContent = (starting && config.focus || focusMove(move)) +
        (starting && config.previousHint > 1 ? " Hãy thử mức này trước khi mở lời chỉ dẫn." : "");
      highlight(move);
      hint.textContent = "Mở gợi ý mức 2";
    } else if (level === 2) {
      cue.textContent = (starting && config.hintGoal ? config.hintGoal + " " : "") + describe(move);
      highlight(move);
      hint.textContent = "Phát nước gợi ý";
    } else {
      cue.textContent = "Nước mẫu " + move + ". " + describe(move) +
        " Sau minh họa, tiếp tục từ trạng thái đang luyện.";
      closeDemo();
      disposeDemo = preview(move, demoHost);
      demoHost.hidden = !disposeDemo;
      hint.textContent = "Phát lại nước gợi ý";
    }
  }, { signal });

  target.addEventListener("click", () => {
    if (!targetHost.hidden) { closeTarget(); return; }
    targetHost.hidden = false;
    target.setAttribute("aria-expanded", "true");
    target.textContent = "Ẩn trạng thái mục tiêu";
    disposeTarget = showTarget(targetHost);
  }, { signal });

  return { root, step, closeDemo, destroy() { closeDemo(); closeTarget(); } };
}
