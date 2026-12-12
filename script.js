const $ = (selector) => document.querySelector(selector);
const byId = (id) => document.getElementById(id);

const canvas = $(".ambient-canvas");
const context = canvas?.getContext("2d");
const scrollMeter = $(".scroll-meter");
const themeToggle = $(".theme-toggle");
const colors = ["#ff4f9a", "#ffd84d", "#27d98b", "#29c7ff", "#3f63ff", "#ff7a59"];
let particles = [];
let particleAnimation = 0;
let clickAudioContext;
let musicEngine;
const CLOUD_VOTE_API = window.HH_VOTE_API_URL || "";
const REALTIME_URL = window.HH_REALTIME_URL || "";
const API_URL = String(window.HH_API_BASE || REALTIME_URL || location.origin).replace(/\/$/, "");
const SOCKET_URL = typeof window.HH_SOCKET_URL === "string" ? window.HH_SOCKET_URL : REALTIME_URL;
let adminRealtimeTimer = 0;

const readCurrentAuthUser = () => {
  try { return JSON.parse(localStorage.getItem("hh-auth-user") || "null"); }
  catch { return null; }
};
const isCurrentUserAdmin = (user = readCurrentAuthUser()) => user?.access?.admin === true;
window.HHAuthz = Object.freeze({ currentUser: readCurrentAuthUser, isAdmin: isCurrentUserAdmin });
const readAuthSessionToken = () => window.HHAuthSession?.token?.() || "";

const revokeCurrentSession = async () => {
  const token = readAuthSessionToken();
  if (!REALTIME_URL) return;
  try {
    await fetch(`${REALTIME_URL}/api/auth/logout`, { method: "POST", credentials: "include", headers: token ? { Authorization: `Bearer ${token}` } : {}, cache: "no-store" });
  } catch { /* Local logout still completes if the network is unavailable. */ }
};

const ambientTracks = [
  { name: "Pink Morning", mood: "piano pad", root: 261.63, scale: [0, 4, 7, 11], wave: "sine" },
  { name: "Soft Rain", mood: "dream bell", root: 293.66, scale: [0, 3, 7, 10], wave: "triangle" },
  { name: "Neon Lake", mood: "warm synth", root: 329.63, scale: [0, 5, 7, 12], wave: "sine" },
  { name: "Moon Walk", mood: "slow keys", root: 220.00, scale: [0, 3, 8, 10], wave: "triangle" },
  { name: "Cloud Room", mood: "air pad", root: 246.94, scale: [0, 4, 9, 11], wave: "sine" },
  { name: "HH Dream", mood: "sweet bell", root: 349.23, scale: [0, 4, 7, 12], wave: "triangle" },
  { name: "Tiny Stars", mood: "sparkle", root: 392.00, scale: [0, 2, 7, 9], wave: "sine" },
  { name: "Late Night", mood: "lofi pad", root: 196.00, scale: [0, 5, 8, 10], wave: "triangle" },
  { name: "Blue Garden", mood: "calm keys", root: 277.18, scale: [0, 4, 7, 9], wave: "sine" },
  { name: "Quiet City", mood: "soft pulse", root: 233.08, scale: [0, 3, 7, 12], wave: "triangle" },
  { name: "Rose Glass", mood: "neon pad", root: 311.13, scale: [0, 5, 7, 11], wave: "sine" },
  { name: "Ocean Code", mood: "wide synth", root: 174.61, scale: [0, 4, 7, 14], wave: "sine" },
  { name: "Warm Memory", mood: "gentle", root: 261.63, scale: [0, 3, 7, 10], wave: "triangle" },
  { name: "Cyber Sleep", mood: "dark calm", root: 207.65, scale: [0, 5, 8, 12], wave: "sine" },
  { name: "Golden Mist", mood: "bright pad", root: 369.99, scale: [0, 4, 7, 11], wave: "triangle" },
  { name: "Slow Bloom", mood: "soft rise", root: 185.00, scale: [0, 4, 9, 12], wave: "sine" },
  { name: "Pixel Love", mood: "tiny lead", root: 440.00, scale: [0, 3, 7, 10], wave: "triangle" },
  { name: "Violet Road", mood: "cinematic", root: 164.81, scale: [0, 5, 7, 10], wave: "sine" },
  { name: "Happy Focus", mood: "clean bell", root: 329.63, scale: [0, 4, 7, 14], wave: "triangle" },
  { name: "Night Halo", mood: "deep pad", root: 146.83, scale: [0, 3, 7, 12], wave: "sine" }
];

function showRevealedContent() {
  document.querySelectorAll(".reveal, .section, .project-card, .quote-band, .tool-app").forEach((target) => {
    target.classList.add("is-visible");
  });
}

window.addEventListener("error", showRevealedContent);
window.addEventListener("unhandledrejection", showRevealedContent);

function resizeCanvas() {
  if (!canvas || !context) return;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.floor(window.innerWidth * ratio);
  canvas.height = Math.floor(window.innerHeight * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  const prefersLessMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const maxParticles = prefersLessMotion ? 18 : Math.min(52, Math.floor(window.innerWidth / 22));
  particles = Array.from({ length: maxParticles }, () => ({
    x: Math.random() * window.innerWidth,
    y: Math.random() * window.innerHeight,
    radius: 2 + Math.random() * 5,
    speed: 0.18 + Math.random() * 0.55,
    drift: -0.25 + Math.random() * 0.5,
    color: colors[Math.floor(Math.random() * colors.length)]
  }));
}

function drawParticles() {
  if (!canvas || !context) return;
  if (document.hidden) {
    particleAnimation = 0;
    return;
  }
  context.clearRect(0, 0, window.innerWidth, window.innerHeight);
  for (const particle of particles) {
    particle.y += particle.speed;
    particle.x += particle.drift;
    if (particle.y > window.innerHeight + 16) {
      particle.y = -16;
      particle.x = Math.random() * window.innerWidth;
    }
    context.beginPath();
    context.globalAlpha = 0.34;
    context.fillStyle = particle.color;
    context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
    context.fill();
  }
  particleAnimation = requestAnimationFrame(drawParticles);
}

function updateScrollMeter() {
  if (!scrollMeter) return;
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const progress = maxScroll > 0 ? window.scrollY / maxScroll : 0;
  scrollMeter.style.width = `${Math.min(progress * 100, 100)}%`;
}

function initReveal() {
  const targets = document.querySelectorAll(".section, .project-card, .quote-band, .tool-app");
  if (!targets.length) return;
  targets.forEach((target) => {
    target.classList.add("reveal", "is-visible");
  });
  if (!("IntersectionObserver" in window)) return;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.14 }
  );
  targets.forEach((target) => observer.observe(target));
}

function initTheme() {
  if (!themeToggle) return;
  if (document.body.classList.contains("home-neon")) {
    const savedNeon = localStorage.getItem("hoangdaika13-neon-mode");
    const setNeonMode = (mode) => {
      const isStrong = mode === "strong";
      document.body.classList.toggle("neon-boost", isStrong);
      document.body.classList.toggle("neon-soft", !isStrong);
      themeToggle.textContent = isStrong ? "Neon mạnh" : "Neon nhẹ";
      localStorage.setItem("hoangdaika13-neon-mode", mode);
    };
    setNeonMode(savedNeon === "strong" ? "strong" : "soft");
    themeToggle.addEventListener("click", () => {
      const nextMode = document.body.classList.contains("neon-boost") ? "soft" : "strong";
      setNeonMode(nextMode);
      playClickSound(720);
    });
    return;
  }
  const saved = localStorage.getItem("hoangdaika13-theme");
  if (saved === "dark") document.body.classList.add("dark");
  themeToggle.textContent = document.body.classList.contains("dark") ? "Tối" : "Sáng";
  themeToggle.addEventListener("click", () => {
    document.body.classList.toggle("dark");
    const isDark = document.body.classList.contains("dark");
    themeToggle.textContent = isDark ? "Tối" : "Sáng";
    localStorage.setItem("hoangdaika13-theme", isDark ? "dark" : "light");
  });
}

function playClickSound(frequency = 560) {
  if (!document.body.classList.contains("home-neon")) return;
  try {
    clickAudioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = clickAudioContext.createOscillator();
    const gain = clickAudioContext.createGain();
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(frequency, clickAudioContext.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.6, clickAudioContext.currentTime + 0.07);
    gain.gain.setValueAtTime(0.0001, clickAudioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.075, clickAudioContext.currentTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, clickAudioContext.currentTime + 0.11);
    oscillator.connect(gain);
    gain.connect(clickAudioContext.destination);
    oscillator.start();
    oscillator.stop(clickAudioContext.currentTime + 0.12);
  } catch (error) {
    // Some browsers block WebAudio until the next user gesture; the UI still works.
  }
}

function initMusicPlayer() {
  if (!document.body.classList.contains("home-neon")) return;
  const grid = byId("trackGrid");
  const toggle = byId("musicToggle");
  const next = byId("musicNext");
  const volume = byId("musicVolume");
  const mood = byId("musicMood");
  const status = byId("musicStatus");
  if (!grid || !toggle || !next || !volume || !mood || !status) return;

  let activeTrack = Number(localStorage.getItem("hoangdaika13-track") || 0);
  let isPlaying = false;
  let timer = 0;
  let step = 0;

  const ensureEngine = () => {
    if (musicEngine) return musicEngine;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      status.textContent = "Mở bằng Chrome để phát nhạc";
      return null;
    }
    const ctx = new AudioCtx();
    const master = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1450;
    master.gain.value = Number(volume.value) / 520;
    filter.connect(master);
    master.connect(ctx.destination);
    musicEngine = { ctx, master, filter };
    return musicEngine;
  };

  const updateTrackButtons = () => {
    grid.querySelectorAll(".track-button").forEach((button) => {
      button.classList.toggle("is-active", Number(button.dataset.track) === activeTrack);
    });
    status.textContent = isPlaying ? `Đang phát: ${ambientTracks[activeTrack].name}` : "Đang tắt";
  };

  const playNote = () => {
    if (!isPlaying) return;
    const engine = ensureEngine();
    if (!engine) return;
    const track = ambientTracks[activeTrack];
    const now = engine.ctx.currentTime;
    const moodValue = Number(mood.value) / 100;
    engine.master.gain.setTargetAtTime(Number(volume.value) / 500, now, 0.08);
    engine.filter.frequency.setTargetAtTime(700 + moodValue * 2400, now, 0.12);

    const degree = track.scale[step % track.scale.length];
    const bassDegree = track.scale[(step + 2) % track.scale.length] - 12;
    const notes = [degree, degree + 12, bassDegree];
    notes.forEach((semitone, index) => {
      const osc = engine.ctx.createOscillator();
      const gain = engine.ctx.createGain();
      osc.type = index === 2 ? "sine" : track.wave;
      osc.frequency.value = track.root * Math.pow(2, semitone / 12);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(index === 2 ? 0.07 : 0.048, now + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
      osc.connect(gain);
      gain.connect(engine.filter);
      osc.start(now);
      osc.stop(now + 3.05);
    });
    step += 1;
    timer = window.setTimeout(playNote, 1250 + (1 - moodValue) * 520);
  };

  const stopMusic = () => {
    isPlaying = false;
    window.clearTimeout(timer);
    toggle.textContent = "Phát nhạc";
    updateTrackButtons();
  };

  const startMusic = async () => {
    const engine = ensureEngine();
    if (!engine) return;
    if (engine.ctx.state === "suspended") await engine.ctx.resume();
    isPlaying = true;
    toggle.textContent = "Tạm dừng";
    updateTrackButtons();
    window.clearTimeout(timer);
    playNote();
  };

  const tryAutoplay = async () => {
    try {
      status.textContent = "Đang tự bật nhạc...";
      await startMusic();
    } catch {
      status.textContent = "Bấm bất kỳ nút nào để bật nhạc";
      const startAfterGesture = () => {
        document.removeEventListener("pointerdown", startAfterGesture);
        setTimeout(async () => {
          if (!isPlaying) await startMusic();
        }, 90);
      };
      document.addEventListener("pointerdown", startAfterGesture, { once: true });
    }
  };

  ambientTracks.forEach((track, index) => {
    const button = document.createElement("button");
    button.className = "track-button interactive";
    button.type = "button";
    button.dataset.track = String(index);
    button.innerHTML = `<strong>${String(index + 1).padStart(2, "0")}. ${track.name}</strong><span>${track.mood}</span>`;
    button.addEventListener("click", async () => {
      activeTrack = index;
      step = 0;
      localStorage.setItem("hoangdaika13-track", String(activeTrack));
      playClickSound(520 + index * 12);
      updateTrackButtons();
      if (isPlaying) {
        window.clearTimeout(timer);
        await startMusic();
      }
    });
    grid.appendChild(button);
  });

  toggle.addEventListener("click", async () => {
    playClickSound(760);
    if (isPlaying) stopMusic();
    else await startMusic();
  });

  next.addEventListener("click", async () => {
    activeTrack = (activeTrack + 1) % ambientTracks.length;
    step = 0;
    localStorage.setItem("hoangdaika13-track", String(activeTrack));
    playClickSound(680);
    updateTrackButtons();
    if (isPlaying) {
      window.clearTimeout(timer);
      await startMusic();
    }
  });

  volume.addEventListener("input", () => {
    localStorage.setItem("hoangdaika13-volume", volume.value);
    if (musicEngine) musicEngine.master.gain.setTargetAtTime(Number(volume.value) / 500, musicEngine.ctx.currentTime, 0.05);
  });

  mood.addEventListener("input", () => {
    localStorage.setItem("hoangdaika13-mood", mood.value);
  });

  volume.value = localStorage.getItem("hoangdaika13-volume") || volume.value;
  mood.value = localStorage.getItem("hoangdaika13-mood") || mood.value;
  updateTrackButtons();
  setTimeout(tryAutoplay, 700);
}

function initVoteStats() {
  if (!document.body.classList.contains("home-neon")) return;
  const statsKey = "hoangdaika13-vote-stats";
  const defaultStats = { likes: 0, votes: [0, 0, 0, 0, 0] };
  let cloudReady = false;
  const readStats = () => {
    try {
      return { ...defaultStats, ...JSON.parse(localStorage.getItem(statsKey) || "{}") };
    } catch {
      return { ...defaultStats };
    }
  };
  const writeStats = (stats) => localStorage.setItem(statsKey, JSON.stringify(stats));
  const normalizeStats = (stats) => ({
    likes: Number(stats?.likes || 0),
    votes: Array.from({ length: 5 }, (_, index) => Number(stats?.votes?.[index] || 0))
  });
  const fetchCloudStats = async () => {
    if (!CLOUD_VOTE_API) return null;
    const response = await fetch(CLOUD_VOTE_API, { cache: "no-store" });
    if (!response.ok) throw new Error("Vote API unavailable");
    return normalizeStats(await response.json());
  };
  const sendCloudVote = async (payload) => {
    if (!CLOUD_VOTE_API) return null;
    const response = await fetch(CLOUD_VOTE_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!response.ok) throw new Error("Vote API unavailable");
    return normalizeStats(await response.json());
  };
  const renderStats = () => {
    const stats = readStats();
    const totalVotes = stats.votes.reduce((sum, count) => sum + count, 0);
    const totalScore = stats.votes.reduce((sum, count, index) => sum + count * (index + 1), 0);
    const average = totalVotes ? (totalScore / totalVotes).toFixed(1) : "0.0";
    setText("likeCount", String(stats.likes));
    setText("voteCount", String(totalVotes));
    setText("averageRating", average);
    stats.votes.forEach((count, index) => {
      const rating = index + 1;
      setText(`ratingCount${rating}`, String(count));
      const bar = document.querySelector(`[data-rating-bar="${rating}"]`);
      if (bar) bar.style.setProperty("--bar", `${totalVotes ? Math.round((count / totalVotes) * 100) : 0}%`);
    });
  };
  const applyCloudStats = (stats) => {
    if (!stats) return;
    writeStats(normalizeStats(stats));
    renderStats();
  };
  const syncCloudStats = async () => {
    if (!CLOUD_VOTE_API) return;
    try {
      const stats = await fetchCloudStats();
      cloudReady = true;
      applyCloudStats(stats);
    } catch {
      cloudReady = false;
    }
  };

  const bootstrapStats = () => {
    const stats = readStats();
    if (localStorage.getItem("hoangdaika13-liked") === "yes" && localStorage.getItem("hoangdaika13-like-counted") !== "yes") {
      stats.likes += 1;
      localStorage.setItem("hoangdaika13-like-counted", "yes");
    }
    const savedRating = Number(localStorage.getItem("hoangdaika13-rating"));
    if (savedRating && localStorage.getItem("hoangdaika13-rating-counted") !== String(savedRating)) {
      const previous = Number(localStorage.getItem("hoangdaika13-rating-counted") || 0);
      if (previous) stats.votes[previous - 1] = Math.max(0, stats.votes[previous - 1] - 1);
      stats.votes[savedRating - 1] += 1;
      localStorage.setItem("hoangdaika13-rating-counted", String(savedRating));
    }
    writeStats(stats);
  };

  byId("likePageButton")?.addEventListener("click", () => {
    const likedNow = byId("likePageButton")?.classList.contains("is-liked");
    const counted = localStorage.getItem("hoangdaika13-like-counted") === "yes";
    const stats = readStats();
    if (likedNow && !counted) {
      stats.likes += 1;
      localStorage.setItem("hoangdaika13-like-counted", "yes");
    } else if (!likedNow && counted) {
      stats.likes = Math.max(0, stats.likes - 1);
      localStorage.setItem("hoangdaika13-like-counted", "no");
    }
    writeStats(stats);
    renderStats();
    sendCloudVote({ action: "like", liked: likedNow }).then(applyCloudStats).catch(() => {});
  });

  document.querySelectorAll("[data-rating]").forEach((button) => {
    button.addEventListener("click", () => {
      const rating = Number(button.dataset.rating);
      const previous = Number(localStorage.getItem("hoangdaika13-rating-counted") || 0);
      const stats = readStats();
      if (previous) stats.votes[previous - 1] = Math.max(0, stats.votes[previous - 1] - 1);
      stats.votes[rating - 1] += 1;
      localStorage.setItem("hoangdaika13-rating-counted", String(rating));
      writeStats(stats);
      renderStats();
      sendCloudVote({ action: "rating", rating, previous }).then(applyCloudStats).catch(() => {});
    });
  });

  bootstrapStats();
  renderStats();
  syncCloudStats();
  if (CLOUD_VOTE_API) setInterval(syncCloudStats, 10000);
}

function randomId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `anon-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function initPublicPresence() {
  if (!REALTIME_URL) return;
  const key = "hh-presence-id";
  let visitorId = localStorage.getItem(key);
  if (!visitorId) {
    visitorId = randomId();
    localStorage.setItem(key, visitorId);
  }
  const sendPresence = () => {
    if (document.hidden) return;
    const token = readAuthSessionToken();
    if (!token) return;
    let sessionId = "default";
    let activeSeconds = 0;
    try { const session = JSON.parse(sessionStorage.getItem("hh.insights.session.v2") || "{}"); sessionId = session.id || sessionId; activeSeconds = Number(session.activeSeconds || 0); } catch {}
    const browser = navigator.userAgent.includes("Edg/") ? "edge" : navigator.userAgent.includes("Chrome/") ? "chrome" : navigator.userAgent.includes("Firefox/") ? "firefox" : navigator.userAgent.includes("Safari/") ? "safari" : "browser";
    fetch(`${REALTIME_URL}/api/platform/summary`, {
      method: "POST",
      credentials: "include",
      keepalive: true,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ visitorId, sessionId, page: location.pathname + location.hash, module: location.hash.split("/").filter(Boolean).at(-1) || "home", activeSeconds, activityState: "active", device: innerWidth < 640 ? "mobile" : innerWidth < 1024 ? "tablet" : "desktop", browser, viewport: `${Math.round(innerWidth / 100) * 100}x${Math.round(innerHeight / 100) * 100}`, analyticsConsent: localStorage.getItem("hh-tracking-consent") === "yes" })
    }).catch(() => {});
  };
  sendPresence();
  setInterval(sendPresence, 45000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) sendPresence(); });
}

function initPublicAuthPanel() {
  const gate = byId("authGate");
  const openButton = byId("authOpenButton");
  const loginForm = byId("gateLoginForm");
  const registerForm = byId("gateRegisterForm");
  const status = byId("authGateStatus");
  if (!gate || !openButton || !loginForm || !registerForm) return;

  const setStatus = (message) => { if (status) status.textContent = message; };
  const close = () => {
    document.body.classList.remove("auth-panel-open");
    gate.setAttribute("aria-hidden", "true");
  };
  openButton.addEventListener("click", () => {
    document.body.classList.add("auth-panel-open");
    gate.setAttribute("aria-hidden", "false");
    loginForm.querySelector("input[name=email]")?.focus();
  });
  gate.querySelector("[data-auth-close]")?.addEventListener("click", close);

  const authenticate = async (path, payload) => {
    if (!REALTIME_URL) throw new Error("Backend đăng nhập chưa được cấu hình.");
    const response = await fetch(`${REALTIME_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Không thể đăng nhập.");
    window.HHAuthSession?.setToken?.(data.token);
    localStorage.setItem("hh-auth-user", JSON.stringify(data.user || {}));
    localStorage.setItem("hh-chat-last-name", data.user?.name || data.user?.email || "Thành viên HH");
    window.dispatchEvent(new CustomEvent("hh:auth-change", { detail: { user: data.user, token: data.token } }));
    close();
    location.reload();
  };
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(loginForm);
    try { setStatus("Đang đăng nhập..."); await authenticate("/api/auth/login", { email: form.get("email"), password: form.get("password") }); }
    catch (error) { setStatus(error.message); }
  });
  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = new FormData(registerForm);
    try { setStatus("Đang tạo tài khoản..."); await authenticate("/api/auth/register", { name: form.get("name"), email: form.get("email"), password: form.get("password"), consent: form.get("consent") === "on" }); }
    catch (error) { setStatus(error.message); }
  });
}

function initRealtimeAuth() {
  if (window.HHAuthPlatform?.init) {
    return window.HHAuthPlatform.init({
      realtimeUrl: REALTIME_URL,
      socketUrl: SOCKET_URL,
      randomId
    });
  }
  if (!document.body.classList.contains("home-neon")) return;
  const status = byId("authStatus");
  const online = byId("onlineCount");
  const note = byId("realtimeNote");
  const consent = byId("trackingConsent");
  const registerForm = byId("registerForm");
  const loginForm = byId("loginForm");
  const gate = byId("authGate");
  const gateStatus = byId("authGateStatus");
  const gateRegisterForm = byId("gateRegisterForm");
  const gateLoginForm = byId("gateLoginForm");
  const logoutButton = byId("logoutButton");
  const authOpenButton = byId("authOpenButton");
  const oauthButtons = [...document.querySelectorAll("[data-oauth-provider]")];
  if (!status || !online || !note || !consent) return;

  let token = window.HHAuthSession?.token?.() || "";
  let user = null;
  let oauthProviders = null;
  const anonymousIdKey = "hh-anonymous-id";
  let anonymousId = localStorage.getItem(anonymousIdKey);
  if (!anonymousId) {
    anonymousId = randomId();
    localStorage.setItem(anonymousIdKey, anonymousId);
  }

  const params = new URLSearchParams(location.search);
  const oauthError = params.get("authError");
  if (oauthError) {
    history.replaceState({}, document.title, `${location.pathname}${location.hash || ""}`);
  }

  consent.checked = localStorage.getItem("hh-tracking-consent") === "yes";
  consent.addEventListener("change", () => {
    localStorage.setItem("hh-tracking-consent", consent.checked ? "yes" : "no");
    connectSocket();
  });

  const setStatus = (message) => {
    status.textContent = message;
    if (gateStatus) gateStatus.textContent = message;
  };

  const selectAuthPanel = (panelName) => {
    gate?.querySelectorAll("[data-auth-tab]").forEach((tab) => {
      const active = tab.dataset.authTab === panelName;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });
    gate?.querySelectorAll("[data-auth-panel]").forEach((panel) => {
      panel.hidden = panel.dataset.authPanel !== panelName;
    });
    gateStatus?.classList.remove("is-error", "is-success");
  };

  const setFormBusy = (formNode, busy) => {
    const submit = formNode?.querySelector('button[type="submit"]');
    if (!submit) return;
    const label = submit.querySelector("span") || submit;
    if (!submit.dataset.idleLabel) submit.dataset.idleLabel = label.textContent.trim();
    submit.disabled = busy;
    submit.setAttribute("aria-busy", String(busy));
    label.textContent = busy ? "Đang xử lý..." : submit.dataset.idleLabel;
  };

  const setGateState = () => {
    const authenticated = Boolean(user && token);
    const fallbackShell = byId("appShell");
    document.documentElement.dataset.hhSurface = authenticated ? "app" : "auth";
    document.body.classList.toggle("auth-unlocked", authenticated);
    document.body.classList.toggle("auth-locked", !authenticated);
    document.body.classList.toggle("auth-authenticated", authenticated);
    if (authenticated) document.body.classList.remove("auth-panel-open");
    if (gate) {
      gate.setAttribute("aria-hidden", String(authenticated));
      gate.hidden = authenticated;
      gate.inert = authenticated;
    }
    if (fallbackShell) {
      fallbackShell.hidden = !authenticated;
      fallbackShell.inert = !authenticated;
      fallbackShell.setAttribute("aria-hidden", String(!authenticated));
    }
    if (authOpenButton) authOpenButton.hidden = authenticated;
  };

  const persistAuthUser = () => {
    if (user) {
      localStorage.setItem("hh-auth-user", JSON.stringify(user));
      localStorage.setItem("hh-chat-last-name", user.name || user.email || "Khách HH");
    } else {
      localStorage.removeItem("hh-auth-user");
    }
    window.dispatchEvent(new CustomEvent("hh:auth-change", { detail: { user, token } }));
  };

  const api = async (path, options = {}) => {
    if (!REALTIME_URL) throw new Error("Chưa cấu hình realtime backend.");
    const response = await fetch(`${REALTIME_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {})
      }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Lỗi kết nối backend.");
    return data;
  };

  const updateOAuthButtons = () => {
    oauthButtons.forEach((button) => {
      const provider = button.dataset.oauthProvider;
      const enabled = Boolean(provider === "google" && REALTIME_URL && oauthProviders?.google);
      button.disabled = !enabled;
      button.title = enabled ? "Đăng nhập bằng Google" : "Google chưa được cấu hình trên Vercel";
    });
  };

  const loadOAuthProviders = async () => {
    if (!REALTIME_URL) return updateOAuthButtons();
    try {
      const response = await fetch(`${REALTIME_URL}/api/auth/providers`, { cache: "no-store" });
      oauthProviders = response.ok ? await response.json() : {};
    } catch { oauthProviders = {}; }
    updateOAuthButtons();
  };

  const renderAuth = () => {
    if (user) {
      setStatus(`Đã đăng nhập: ${user.name || user.email}`);
    } else if (oauthError) {
      setStatus(oauthError);
    } else if (token && REALTIME_URL) {
      setStatus("Đang kiểm tra tài khoản...");
    } else {
      setStatus("Chưa đăng nhập");
    }
    note.textContent = REALTIME_URL
      ? "Realtime backend đã cấu hình. Tracking chỉ chạy khi người dùng đồng ý hoặc đăng nhập."
      : "Chưa cấu hình realtime backend. Sau khi deploy server, dán URL vào config.js.";
    updateOAuthButtons();
    setGateState();
    persistAuthUser();
  };

  const loadMe = async () => {
    if (!token || !REALTIME_URL) return renderAuth();
    try {
      const data = await api("/api/auth/me");
      user = data.user;
      if (!user) {
        token = "";
        window.HHAuthSession?.setToken?.("");
      }
    } catch {
      window.HHAuthSession?.setToken?.("");
      token = "";
      user = null;
    }
    renderAuth();
  };

  const handleRegister = async (event, formNode) => {
    event.preventDefault();
    const form = new FormData(formNode);
    const password = String(form.get("password") || "");
    if (Array.from(password).length < 12) {
      setStatus("Mật khẩu cần ít nhất 12 ký tự.");
      gateStatus?.classList.add("is-error");
      formNode.querySelector('[name="password"]')?.focus();
      return;
    }
    if (form.has("confirmPassword") && form.get("password") !== form.get("confirmPassword")) {
      setStatus("Mật khẩu xác nhận chưa khớp.");
      gateStatus?.classList.add("is-error");
      formNode.querySelector('[name="confirmPassword"]')?.focus();
      return;
    }
    try {
      setFormBusy(formNode, true);
      setStatus("Đang tạo tài khoản...");
      const data = await api("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          password,
          consent: form.get("consent") === "on"
        })
      });
      token = data.token;
      user = data.user;
      window.HHAuthSession?.setToken?.(token);
      consent.checked = Boolean(user?.consent);
      localStorage.setItem("hh-tracking-consent", consent.checked ? "yes" : "no");
      renderAuth();
      connectSocket();
      formNode.reset();
      gateStatus?.classList.add("is-success");
      location.hash = "#/platform";
    } catch (error) {
      setStatus(error.message);
      gateStatus?.classList.add("is-error");
    } finally {
      setFormBusy(formNode, false);
    }
  };

  const handleLogin = async (event, formNode) => {
    event.preventDefault();
    const form = new FormData(formNode);
    try {
      setFormBusy(formNode, true);
      setStatus("Đang đăng nhập...");
      const data = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") })
      });
      token = data.token;
      user = data.user;
      window.HHAuthSession?.setToken?.(token);
      renderAuth();
      connectSocket();
      formNode.reset();
      gateStatus?.classList.add("is-success");
      location.hash = "#/platform";
    } catch (error) {
      setStatus(error.message);
      gateStatus?.classList.add("is-error");
    } finally {
      setFormBusy(formNode, false);
    }
  };

  registerForm?.addEventListener("submit", (event) => handleRegister(event, registerForm));
  gateRegisterForm?.addEventListener("submit", (event) => handleRegister(event, gateRegisterForm));
  loginForm?.addEventListener("submit", (event) => handleLogin(event, loginForm));
  gateLoginForm?.addEventListener("submit", (event) => handleLogin(event, gateLoginForm));
  gate?.querySelectorAll("[data-auth-tab]").forEach((tab) => tab.addEventListener("click", () => selectAuthPanel(tab.dataset.authTab)));
  gate?.querySelectorAll("[data-password-toggle]").forEach((button) => button.addEventListener("click", () => {
    const input = button.parentElement?.querySelector("input");
    if (!input) return;
    const reveal = input.type === "password";
    input.type = reveal ? "text" : "password";
    button.textContent = reveal ? "Ẩn" : "Hiện";
    button.setAttribute("aria-label", reveal ? "Ẩn mật khẩu" : "Hiện mật khẩu");
  }));
  gate?.querySelector("[data-register-password]")?.addEventListener("input", (event) => {
    const value = event.target.value;
    const score = [Array.from(value).length >= 12, /[a-zà-ỹ]/.test(value), /[A-ZÀ-Ỹ]/.test(value), /\d/.test(value), /[^A-Za-zÀ-ỹ\d]/.test(value)].filter(Boolean).length;
    const meter = gate.querySelector("[data-password-strength]");
    if (!meter) return;
    meter.dataset.score = String(score);
    const label = meter.querySelector("span");
    if (label) label.textContent = ["Độ mạnh mật khẩu", "Rất yếu", "Yếu", "Trung bình", "Mạnh", "Rất mạnh"][score];
  });

  oauthButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const provider = button.dataset.oauthProvider;
      if (provider !== "google") return;
      if (!REALTIME_URL) return setStatus("Backend đăng nhập chưa được cấu hình.");
      location.assign(`${REALTIME_URL}/api/auth/${provider}?returnTo=${encodeURIComponent(location.origin)}`);
    });
  });

  logoutButton?.addEventListener("click", async () => {
    await revokeCurrentSession();
    token = "";
    user = null;
    window.HHAuthSession?.setToken?.("");
    localStorage.removeItem("hh-auth-user");
    localStorage.removeItem("hh-chat-last-name");
    localStorage.removeItem("hh-community-center");
    Object.keys(localStorage).filter((key) => key.startsWith("hh-community-center:")).forEach((key) => localStorage.removeItem(key));
    sessionStorage.removeItem("hh-auth-return-to");
    window.HHRealtime?.unsubscribeScope?.("legacy-auth");
    window.HHRealtime?.disconnect?.({ clear: true });
    socket = null;
    renderAuth();
    location.hash = "";
  });

  let socket;
  async function connectSocket() {
    if (!SOCKET_URL) {
      online.textContent = "0 đang online";
      return;
    }
    try {
      if (!window.HHRealtime) throw new Error("Realtime core chưa sẵn sàng.");
      window.HHRealtime.configure({
        url: SOCKET_URL,
        auth: () => ({
          token,
          anonymousId,
          consent: consent.checked,
          page: location.pathname,
          referrer: document.referrer
        })
      });
      socket = await window.HHRealtime.connect();
      window.HHRealtime.unsubscribeScope("legacy-auth");
      window.HHRealtime.subscribe("legacy-auth", "site:stats", (stats) => {
        online.textContent = `${Number(stats.online || 0)} đang online`;
      });
      if (socket?.connected) window.HHRealtime.emit("page:event", { type: "page:view", path: location.pathname, detail: { title: document.title } }, { ack: false }).catch(() => {});
    } catch {
      note.textContent = "Không kết nối được realtime backend.";
    }
  }

  renderAuth();
  loadOAuthProviders();
  loadMe().then(connectSocket);
}

function initPlatformLivebar() {
  if (!document.body.classList.contains("home-neon")) return;
  const timeNode = byId("platformClockTime");
  const dateNode = byId("platformClockDate");
  const searchForm = byId("googleLiveSearch");
  const searchInput = byId("googleLiveQuery");

  const updateClock = () => {
    const now = new Date();
    const locale = document.documentElement.lang === "en" ? "en-US" : "vi-VN";
    const timeZone = document.body.dataset.hhTimezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Bangkok";
    const hour12 = document.body.dataset.hhTimeFormat === "12h";
    const dateLocale = document.body.dataset.hhDateFormat === "yyyy-mm-dd" ? "en-CA" : document.body.dataset.hhDateFormat === "mm/dd/yyyy" ? "en-US" : "vi-VN";
    const time = now.toLocaleTimeString(locale, { timeZone, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12 });
    const date = `${now.toLocaleDateString(locale, { timeZone, weekday: "long" })}, ${now.toLocaleDateString(dateLocale, { timeZone, day: "2-digit", month: "2-digit", year: "numeric" })}`;
    if (timeNode) timeNode.textContent = time;
    if (dateNode) dateNode.textContent = `${date} · Múi giờ ${timeZone}`;
    document.querySelectorAll("[data-command-time]").forEach((node) => { node.textContent = time; });
    document.querySelectorAll("[data-command-date]").forEach((node) => { node.textContent = date; });
    document.querySelectorAll("[data-module-now]").forEach((node) => {
      node.textContent = time;
    });
  };

  searchForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const query = (searchInput?.value || "").trim() || "tin tức công nghệ AI hôm nay";
    if (window.HHSearchWatch?.open) window.HHSearchWatch.open("google", query);
    else window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, "_blank", "noopener");
  });

  updateClock();
  setInterval(updateClock, 1000);
  addEventListener("hh:workspace-settings-applied", updateClock);
}

function initSuperPlatform() {
  if (!document.body.classList.contains("home-neon")) return;
  const grid = byId("moduleGrid");
  if (!grid) return;

  let modules = Array.isArray(window.HH_PLATFORM_MODULES) ? window.HH_PLATFORM_MODULES : [];
  const filters = document.querySelectorAll("[data-module-filter]");
  const search = byId("moduleSearch");
  const total = byId("moduleTotal");
  const core = byId("moduleCore");
  const backend = byId("moduleBackend");
  const detailTitle = byId("moduleDetailTitle");
  const detailDescription = byId("moduleDetailDescription");
  const detailMeta = byId("moduleDetailMeta");
  const detailFeatures = byId("moduleDetailFeatures");
  const toolGrid = byId("moduleToolGrid");
  const itemTitle = byId("moduleItemTitle");
  const actionMode = byId("moduleActionMode");
  const statusField = byId("moduleStatusField");
  const demoInput = byId("moduleDemoInput");
  const demoOutput = byId("moduleDemoOutput");
  const runDemo = byId("runModuleDemo");
  const saveState = byId("saveModuleState");
  const loadHistory = byId("loadModuleHistory");
  const exportData = byId("exportModuleData");
  const copyOutput = byId("copyModuleOutput");
  const itemList = byId("moduleItemList");
  const favoritesKey = "hh-platform-favorites";
  const stateKey = "hh-platform-module-state";
  let activeFilter = "all";
  let selectedModule = null;
  let favorites = JSON.parse(localStorage.getItem(favoritesKey) || "[]");
  let platformEmbedding = null;

  const setCounter = (node, value) => {
    if (node) node.textContent = String(value).padStart(2, "0");
  };

  const persistFavorites = () => localStorage.setItem(favoritesKey, JSON.stringify(favorites));
  const textOf = (module) => `${module.title} ${module.description} ${(module.features || []).join(" ")}`.toLowerCase();
  const escapeHtml = (value) => String(value || "").replace(/[<>&"']/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "\"": "&quot;", "'": "&#39;" }[char]));
  const readPlatformState = () => {
    try {
      return JSON.parse(localStorage.getItem(stateKey) || "{}");
    } catch {
      return {};
    }
  };
  const writePlatformState = (state) => localStorage.setItem(stateKey, JSON.stringify(state));
  const moduleStateFor = (moduleId) => readPlatformState()[moduleId] || {};
  const commandCenterKey = "hh-command-center-state";
  const commandTodoKey = "hh.command-center.todos.v2";
  const commandNotesKey = "hh.dashboard.sticky-notes.v1";
  const commandActivityKey = "hh.command-center.activity.v1";

  const readCommandCenterState = () => {
    const fallback = {
      notes: "Viết nhanh ý tưởng, lịch làm việc hoặc việc cần nhớ tại đây.",
      todos: [
        { text: "Kiểm tra tin nhắn mới", done: false },
        { text: "Cập nhật dự án nổi bật", done: false },
        { text: "Sao lưu dữ liệu quan trọng", done: true }
      ],
      activity: []
    };
    try {
      const legacy = JSON.parse(localStorage.getItem(commandCenterKey) || "{}");
      const homeTodos = JSON.parse(localStorage.getItem(commandTodoKey) || "null");
      const stickyNotes = JSON.parse(localStorage.getItem(commandNotesKey) || "null");
      const homeActivity = JSON.parse(localStorage.getItem(commandActivityKey) || "null");
      const primaryNote = Array.isArray(stickyNotes) ? ([...stickyNotes].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)))[0] || null) : null;
      return {
        ...fallback,
        ...legacy,
        noteId: primaryNote?.id || "",
        notes: primaryNote?.text ?? legacy.notes ?? fallback.notes,
        todos: Array.isArray(homeTodos) ? homeTodos.map((todo) => ({ ...todo, text: todo.title || todo.text || "", done: Boolean(todo.completed ?? todo.done) })) : (legacy.todos || fallback.todos),
        activity: Array.isArray(homeActivity) ? homeActivity.map((item) => typeof item === "string" ? item : `${new Date(item.time || Date.now()).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })} · ${item.action || "Hoạt động Command Center"}`) : (legacy.activity || [])
      };
    } catch { return fallback; }
  };

  const writeCommandCenterState = (state) => {
    localStorage.setItem(commandCenterKey, JSON.stringify(state));
    if (Array.isArray(state.todos)) {
      localStorage.setItem(commandTodoKey, JSON.stringify(state.todos.map((todo, index) => ({
        ...todo,
        id: todo.id || `todo-${Date.now()}-${index}`,
        title: todo.title || todo.text || "Công việc",
        priority: todo.priority || "medium",
        category: todo.category || "Command Center",
        deadline: todo.deadline || "",
        reminder: todo.reminder || "",
        repeat: todo.repeat || "none",
        completed: Boolean(todo.done ?? todo.completed),
        createdAt: todo.createdAt || Date.now()
      }))));
    }
    if (typeof state.notes === "string") {
      let sticky = [];
      try { sticky = JSON.parse(localStorage.getItem(commandNotesKey) || "[]"); } catch {}
      if (!Array.isArray(sticky)) sticky = [];
      const index = sticky.findIndex((note) => note.id === state.noteId) >= 0 ? sticky.findIndex((note) => note.id === state.noteId) : 0;
      if (sticky[index]) sticky[index] = { ...sticky[index], text: state.notes, updatedAt: Date.now() };
      else sticky.push({ id: `note-${Date.now()}`, text: state.notes, color: "#75f2d0", x: 20, y: 20, rotate: 0, pinned: true, tags: "command-center", reminder: "", updatedAt: Date.now() });
      localStorage.setItem(commandNotesKey, JSON.stringify(sticky));
    }
    if (Array.isArray(state.activity)) {
      localStorage.setItem(commandActivityKey, JSON.stringify(state.activity.slice(0, 30).map((item, index) => typeof item === "string" ? { id: `command-${Date.now()}-${index}`, action: item.replace(/^\d{1,2}:\d{2}\s*·\s*/, ""), icon: "C", color: "#5ce8f2", time: Date.now() - index * 1000 } : item)));
    }
    window.dispatchEvent(new CustomEvent("hh:command-center-sync"));
  };

  const moduleProfiles = {
    "ai-center": { verb: "Tạo prompt", subject: "AI workflow", sample: "Viết prompt tối ưu cho video YouTube 40+ về một câu chuyện gia đình cảm động.", metrics: ["Prompt", "History", "Model"], items: ["Prompt rewrite cảm xúc", "Prompt title YouTube", "Prompt tóm tắt nhanh"] },
    "download-center": { verb: "Tạo gói tải", subject: "download pack", sample: "HH Voice Studio bản Lite, version 3.1, changelog mới nhất.", metrics: ["Files", "Version", "Rating"], items: ["Windows Lite", "Portable ZIP", "Full Google Drive"] },
    "media-center": { verb: "Tạo playlist", subject: "media set", sample: "Playlist nhạc nền nhẹ nhàng cho portfolio neon.", metrics: ["Videos", "Images", "Playlist"], items: ["Short intro", "Gallery neon", "Music ambient"] },
    "project-center": { verb: "Lập roadmap", subject: "project plan", sample: "Nâng cấp website cá nhân, chat app, AI tools và voice studio.", metrics: ["Progress", "Bugs", "Demo"], items: ["Trang chủ neon", "HH Chat", "AI Script Tool"] },
    "knowledge-center": { verb: "Tạo bài wiki", subject: "knowledge note", sample: "Ghi chú cách deploy GitHub Pages + Vercel backend + MongoDB.", metrics: ["Articles", "Tags", "Bookmarks"], items: ["GitHub Pages", "MongoDB", "Vercel API"] },
    community: { verb: "Tạo chủ đề", subject: "community post", sample: "Chủ đề góp ý cho HH Community Chat.", metrics: ["Posts", "Reactions", "Users"], items: ["Forum", "Comments", "Leaderboard"] },
    "user-dashboard": { verb: "Lưu hồ sơ", subject: "user profile", sample: "Avatar, nickname, link dự án yêu thích và hoạt động gần đây.", metrics: ["Saved", "Favorites", "Activity"], items: ["Profile", "Settings", "Notifications"] },
    "admin-panel": { verb: "Tạo audit", subject: "admin task", sample: "Kiểm tra users, logs, database monitor và backup hôm nay.", metrics: ["Users", "Logs", "Backup"], items: ["User Manager", "Content Manager", "Database Monitor"] },
    "ai-automation": { verb: "Tự động hóa", subject: "AI automation", sample: "Tạo title, mô tả, tag, tóm tắt và thumbnail prompt.", metrics: ["Title", "Tags", "Summary"], items: ["Auto Title", "Auto Tags", "Auto Thumbnail"] },
    "creator-studio": { verb: "Tạo nội dung", subject: "creator asset", sample: "Video idea + SEO score + hashtags cho kênh kể chuyện.", metrics: ["SEO", "Scripts", "Hashtags"], items: ["Thumbnail", "Video Manager", "Script"] },
    analytics: { verb: "Tạo báo cáo", subject: "analytics report", sample: "Traffic hôm nay, thiết bị truy cập, lượt tải và AI usage.", metrics: ["Traffic", "Downloads", "Charts"], items: ["Devices", "Countries", "AI Usage"] },
    store: { verb: "Tạo sản phẩm", subject: "store item", sample: "Digital product: HH Voice Studio Full, coupon giảm giá, membership.", metrics: ["Products", "Orders", "Coupons"], items: ["Digital Product", "Membership", "Checkout"] },
    "cloud-storage": { verb: "Tạo file record", subject: "cloud file", sample: "File ZIP dự án, link share, folder và preview.", metrics: ["Files", "Folders", "Shares"], items: ["Upload", "Preview", "Recent Files"] },
    "notification-center": { verb: "Soạn thông báo", subject: "notification", sample: "Thông báo cập nhật website qua email, push, Discord, Telegram.", metrics: ["Email", "Push", "In-app"], items: ["Discord", "Telegram", "Email"] },
    "api-center": { verb: "Tạo API doc", subject: "API endpoint", sample: "Endpoint /api/modules/:id/items với ví dụ request/response.", metrics: ["Docs", "Keys", "Logs"], items: ["Playground", "Examples", "API Key"] },
    "developer-hub": { verb: "Tạo release", subject: "dev release", sample: "Release v15: nâng cấp toàn bộ module dashboard.", metrics: ["Git", "Releases", "CI/CD"], items: ["Changelog", "Packages", "Deploy"] },
    "security-center": { verb: "Kiểm tra bảo mật", subject: "security audit", sample: "Login history, sessions, devices, permissions và audit logs.", metrics: ["Sessions", "Devices", "2FA"], items: ["Permissions", "Audit Logs", "Login History"] },
    "smart-search": { verb: "Tìm toàn site", subject: "search query", sample: "Tìm dự án voice, AI script, downloads, settings và chat.", metrics: ["Projects", "Files", "Users"], items: ["AI", "Downloads", "Settings"] },
    "app-launcher": { verb: "Tạo shortcut", subject: "app shortcut", sample: "Shortcut mở AI Script, HH Voice Studio, Chat, GitHub, Drive.", metrics: ["Favorites", "Recent", "Categories"], items: ["AI Script", "Voice Studio", "GitHub"] },
    "widgets-engine": { verb: "Tạo widget", subject: "widget layout", sample: "Widget clock, weather, notes, todo, visitor counter.", metrics: ["Widgets", "Pinned", "Layout"], items: ["Drag Drop", "Resize", "Save Layout"] },
    marketplace: { verb: "Tạo listing", subject: "market item", sample: "Plugin neon theme, AI agent, script extension.", metrics: ["Plugins", "Themes", "Agents"], items: ["Extensions", "Scripts", "AI Agents"] },
    "mobile-pwa": { verb: "Tạo PWA checklist", subject: "PWA task", sample: "Responsive, installable, offline cache, sync data.", metrics: ["Mobile", "Offline", "Install"], items: ["Manifest", "Service Worker", "Sync"] },
    "modern-ui-kit": { verb: "Tạo UI kit", subject: "UI component", sample: "Glass neon button, command palette, dock nav, mega menu.", metrics: ["Components", "Motion", "Theme"], items: ["Command Palette", "Dock", "FAB"] },
    i18n: { verb: "Dịch giao diện", subject: "locale pack", sample: "Dịch trang sang tiếng Việt/English và lưu theo user.", metrics: ["Locales", "RTL", "Saved"], items: ["VI", "EN", "RTL"] },
    "accessibility-center": { verb: "Tạo preset", subject: "accessibility preset", sample: "Tăng chữ, tương phản cao, keyboard navigation.", metrics: ["Font", "Contrast", "Keyboard"], items: ["Screen-reader", "High Contrast", "Focus"] },
    gamification: { verb: "Tạo huy hiệu", subject: "game reward", sample: "XP, streak, badge cho người dùng hoạt động nhiều.", metrics: ["XP", "Badges", "Streak"], items: ["Leaderboard", "Daily Quest", "Reward"] },
    "onboarding-tour": { verb: "Tạo tour", subject: "tour step", sample: "Hướng dẫn người dùng mới qua profile, projects, chat, downloads.", metrics: ["Steps", "Progress", "Skipped"], items: ["Highlight", "Next", "Finish"] },
    "feedback-survey": { verb: "Tạo khảo sát", subject: "survey", sample: "NPS, góp ý nhanh, popup feedback cho khách ghé thăm.", metrics: ["NPS", "Responses", "Score"], items: ["Survey", "Popup", "Feedback"] },
    "helpdesk-ticketing": { verb: "Tạo ticket", subject: "support ticket", sample: "Ticket hỗ trợ tải tool hoặc báo lỗi website.", metrics: ["Open", "Pending", "Closed"], items: ["Assign", "History", "Status"] },
    "status-page": { verb: "Tạo sự cố", subject: "status update", sample: "Uptime backend, lịch bảo trì, sự cố đang xử lý.", metrics: ["Uptime", "Incidents", "Maintenance"], items: ["Operational", "Degraded", "Resolved"] },
    "feature-flag-dashboard": { verb: "Tạo flag", subject: "feature flag", sample: "Bật/tắt chat V2, neon boost, module studio, music player.", metrics: ["Flags", "Enabled", "A/B"], items: ["Runtime", "Experiment", "Rollout"] },
    "cookie-consent-manager": { verb: "Tạo consent", subject: "privacy rule", sample: "Cho phép vote, analytics, localStorage, notification.", metrics: ["Consent", "Cookies", "Privacy"], items: ["Necessary", "Analytics", "Marketing"] },
    "data-export-import": { verb: "Tạo backup", subject: "backup pack", sample: "Export/import localStorage, notes, todos, favorites, chat profile.", metrics: ["Export", "Import", "Backup"], items: ["JSON", "Restore", "Local Data"] },
    "referral-affiliate": { verb: "Tạo chiến dịch", subject: "referral campaign", sample: "Mã giới thiệu HH2026, lượt click, hoa hồng dự kiến.", metrics: ["Clicks", "Leads", "Commission"], items: ["Referral Code", "Campaign", "Payout"] },
    "wishlist-compare": { verb: "Tạo so sánh", subject: "compare list", sample: "So sánh bản Lite/Full, wishlist download và store.", metrics: ["Wishlist", "Compare", "Saved"], items: ["Lite", "Full", "Download"] },
    "team-collaboration": { verb: "Tạo công việc", subject: "team task", sample: "Phân công nâng cấp Community cho thành viên trong nhóm.", metrics: ["Tasks", "Members", "Done"], items: ["Board", "Comments", "Activity"] },
    "form-builder": { verb: "Tạo biểu mẫu", subject: "smart form", sample: "Biểu mẫu đăng ký dùng thử HH Voice Studio.", metrics: ["Fields", "Responses", "Export"], items: ["Text", "Choice", "Rating"] },
    "workflow-automation": { verb: "Tạo workflow", subject: "automation flow", sample: "Khi có feedback mới, lưu dữ liệu và tạo thông báo.", metrics: ["Triggers", "Actions", "Runs"], items: ["Condition", "Delay", "History"] }
  };

  const profileFor = (module) => moduleProfiles[module.id] || {
    verb: "Tạo mục",
    subject: module.title,
    sample: `Tạo dữ liệu mẫu cho ${module.title}.`,
    metrics: (module.features || []).slice(0, 3),
    items: (module.features || []).slice(0, 3)
  };

  const commandTodoMarkup = (todo, index) => `<label style="--todo-color:${todo.priority === "high" ? "#ff6688" : todo.priority === "low" ? "#62e6b0" : "#ffc75c"}"><input type="checkbox" data-command-toggle-todo="${index}" ${todo.done ? "checked" : ""}><span><strong>${escapeHtml(todo.text)}</strong><small>${escapeHtml(todo.category || "Command Center")} · ${todo.deadline ? new Date(`${todo.deadline}T12:00:00`).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" }) : "Không deadline"}</small></span><button class="interactive" type="button" data-command-remove-todo="${index}" aria-label="Xóa">×</button></label>`;

  const commandCenterMarkup = () => {
    const state = readCommandCenterState();
    let cachedWeather = null;
    let authUser = {};
    try { cachedWeather = JSON.parse(localStorage.getItem("hh.dashboard.weather.v1") || "null"); } catch {}
    try { authUser = JSON.parse(localStorage.getItem("hh-auth-user") || "{}"); } catch {}
    const currentWeather = cachedWeather?.payload?.weather?.current || {};
    const currentAir = cachedWeather?.payload?.air?.current || {};
    const weatherLocation = cachedWeather?.location?.name || "Hà Nội";
    const todos = state.todos || [];
    const completed = todos.filter((todo) => todo.done).length;
    const progress = todos.length ? Math.round(completed / todos.length * 100) : 0;
    let stickyCount = 0;
    try { stickyCount = JSON.parse(localStorage.getItem(commandNotesKey) || "[]").length || 0; } catch {}
    const userName = authUser.name || "Thành viên HH";
    const initials = userName.split(/\s+/).filter(Boolean).slice(-2).map((part) => part[0]).join("").toUpperCase() || "HH";
    const weatherReady = Number.isFinite(currentWeather.temperature_2m);
    return `
      <section class="command-center-app command-center-app--aurora" data-command-center>
        <div class="command-hero command-hero--aurora">
          <div class="command-hero__copy">
            <p class="section-kicker"><i></i> COMMAND CENTER 01 · SYNCED</p>
            <h4>Điều hành ngày mới<br><em>trong một không gian.</em></h4>
            <span>Đồng bộ trực tiếp với Trang chủ: thời tiết, Sticky Notes, Todo, hoạt động và trạng thái hệ thống.</span>
            <div class="command-hero__profile"><b>${authUser.avatar ? `<img src="${escapeHtml(authUser.avatar)}" alt="">` : escapeHtml(initials)}</b><div><strong>${escapeHtml(userName)}</strong><small>${completed}/${todos.length} công việc hoàn thành</small></div><span class="command-sync-badge"><i></i> Realtime local sync</span></div>
          </div>
          <div class="command-clock">
            <strong data-command-time>--:--:--</strong>
            <span data-command-date>Đang đồng bộ...</span>
            <small>${weatherReady ? `${Math.round(currentWeather.temperature_2m)}°C · ${escapeHtml(weatherLocation)}` : "Weather đang đồng bộ"}</small>
          </div>
        </div>
        <div class="command-overview">
          <article><i>✓</i><div><span>Tiến độ hôm nay</span><strong data-command-overview-progress>${progress}%</strong><small data-command-overview-remaining>${todos.length - completed} việc còn lại</small></div><b><u data-command-overview-bar style="width:${progress}%"></u></b></article>
          <article><i>N</i><div><span>Sticky Notes</span><strong>${stickyCount}</strong><small>Tự động lưu</small></div><b><u style="width:${Math.min(100, stickyCount * 18)}%"></u></b></article>
          <article><i>◉</i><div><span>Trạng thái</span><strong>${navigator.onLine ? "Online" : "Offline"}</strong><small>${navigator.onLine ? "Kết nối ổn định" : "Đang dùng cache"}</small></div><b><u style="width:${navigator.onLine ? 100 : 25}%"></u></b></article>
          <article><i>✦</i><div><span>Hoạt động</span><strong>${(state.activity || []).length}</strong><small>Lịch sử gần đây</small></div><b><u style="width:${Math.min(100, (state.activity || []).length * 8)}%"></u></b></article>
        </div>
        <div class="command-grid">
          <article class="command-widget command-widget--wide weather-widget">
            <header><div><small>LIVE WEATHER</small><strong>Thời tiết & chất lượng không khí</strong></div><button class="interactive" type="button" data-command-weather>↻ Làm mới</button></header>
            <div class="weather-readout command-weather-readout" data-command-weather-output>
              ${weatherReady ? `<div class="command-weather-main"><i>${currentWeather.is_day ? "☀" : "☾"}</i><div><strong>${Math.round(currentWeather.temperature_2m)}°C</strong><span>${escapeHtml(weatherLocation)} · Cảm giác ${Math.round(currentWeather.apparent_temperature || currentWeather.temperature_2m)}°</span></div></div><div class="command-weather-metrics"><span><b>${Math.round(currentWeather.relative_humidity_2m || 0)}%</b>Độ ẩm</span><span><b>${Math.round(currentWeather.wind_speed_10m || 0)} km/h</b>Gió</span><span><b>AQI ${Math.round(currentAir.us_aqi || 0)}</b>Không khí</span><span><b>${Math.round(currentWeather.surface_pressure || 0)} hPa</b>Áp suất</span></div>` : `<div class="command-widget-empty"><i>☁</i><span>Chọn “Làm mới” để tải thời tiết hiện tại.</span></div>`}
            </div>
          </article>
          <article class="command-widget command-google-widget">
            <header><div><small>QUICK ACCESS</small><strong>Google Hub</strong></div><button class="interactive" type="button" data-search-watch-open="google">Mở Hub</button></header>
            <form class="command-search-form" data-command-google-form><input data-command-search type="search" placeholder="Tìm trên Google..."><button class="interactive" type="submit" data-command-google aria-label="Tìm kiếm">⌕</button></form>
            <div class="command-mini-links command-app-links">
              ${[["Gmail","M","https://mail.google.com/"],["Drive","D","https://drive.google.com/"],["Calendar","C","https://calendar.google.com/"],["YouTube","▶","https://youtube.com/"],["Gemini","✦","https://gemini.google.com/"],["Maps","M","https://maps.google.com/"]].map(([label,icon,url]) => `<a href="${url}" target="_blank" rel="noopener"><i>${icon}</i><span>${label}</span></a>`).join("")}
            </div>
          </article>
          <article class="command-widget notes-widget">
            <header><div><small>SYNCED NOTES</small><strong>Ghi chú đang ghim</strong></div><button class="interactive" type="button" data-command-save-notes>✓ Lưu</button></header>
            <textarea data-command-notes rows="6" placeholder="Markdown, checklist hoặc ý tưởng...">${escapeHtml(state.notes || "")}</textarea>
            <footer><span data-command-note-count>${String(state.notes || "").length} ký tự</span><button type="button" data-app-route="/home">Mở Sticky Board ↗</button></footer>
          </article>
          <article class="command-widget command-widget--wide todo-widget">
            <header><div><small>TODO WORKSPACE</small><strong>Công việc đồng bộ</strong></div><span class="command-progress-label" data-command-progress-label>${progress}% hoàn thành</span></header>
            <div class="command-todo-progress"><i data-command-progress-bar style="width:${progress}%"></i></div>
            <div class="command-todo-compose"><input data-command-todo-input type="text" placeholder="Thêm công việc mới..."><button class="interactive" type="button" data-command-add-todo>＋ Thêm</button></div>
            <div class="command-todo-list" data-command-todos>
              ${todos.slice(0, 8).map(commandTodoMarkup).join("") || `<div class="command-widget-empty"><i>✓</i><span>Chưa có công việc. Thêm việc đầu tiên ở phía trên.</span></div>`}
            </div>
          </article>
          <article class="command-widget command-server-widget">
            <header><div><small>SYSTEM HEALTH</small><strong>Trạng thái dịch vụ</strong></div><button class="interactive" type="button" data-command-server>↻ Kiểm tra</button></header>
            <div class="server-readout command-service-list" data-command-server-output>${["Frontend","Backend","Database","Authentication"].map((service) => `<span data-status="checking"><i></i><b>${service}</b><small>Chờ kiểm tra</small></span>`).join("")}</div>
          </article>
          <article class="command-widget command-activity-widget">
            <header><div><small>RECENT ACTIVITY</small><strong>Dòng thời gian</strong></div><button class="interactive" type="button" data-command-clear-activity>Dọn</button></header>
            <div class="command-activity" data-command-activity>
              ${(state.activity || []).slice(0, 6).map((item, index) => `<p><i>${index === 0 ? "✦" : "•"}</i><span>${escapeHtml(item)}</span></p>`).join("") || `<div class="command-widget-empty"><i>◷</i><span>Hoạt động mới sẽ xuất hiện tại đây.</span></div>`}
            </div>
          </article>
          <article class="command-widget command-launch-widget">
            <header><div><small>QUICK LAUNCH</small><strong>Tiếp tục công việc</strong></div><button type="button" data-command-open>Ctrl K</button></header>
            <div class="command-launch-grid"><button type="button" data-app-route="/create/ai-center"><i>✦</i><span>AI Center</span></button><button type="button" data-app-route="/work/project-center"><i>P</i><span>Dự án</span></button><button type="button" data-app-route="/communication/community"><i>C</i><span>Cộng đồng</span></button><button type="button" data-app-route="/analytics"><i>↗</i><span>Analytics</span></button></div>
          </article>
        </div>
      </section>
    `;
  };

  const readAIState = () => {
    let state = {};
    try { state = JSON.parse(localStorage.getItem("hh-ai-center") || "{}"); } catch { state = {}; }
    const sessions = (Array.isArray(state.sessions) ? state.sessions : []).map((session, index) => ({
      id: session.id || `ai-legacy-${index}`,
      title: session.title || "Phiên Gemini",
      createdAt: session.createdAt || session.time || new Date().toISOString(),
      updatedAt: session.updatedAt || session.time || new Date().toISOString(),
      messages: Array.isArray(session.messages) ? session.messages : [
        ...(session.input ? [{ id: `u-${index}`, role: "user", text: session.input, time: session.time || "" }] : []),
        ...(session.result ? [{ id: `m-${index}`, role: "assistant", text: session.result, time: session.time || "", provider: "legacy" }] : [])
      ]
    }));
    if (!sessions.length) sessions.push({ id: "ai-new", title: "Cuộc trò chuyện mới", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), messages: [] });
    return {
      ...state,
      sessions: sessions.slice(0, 30),
      activeSessionId: sessions.some((session) => session.id === state.activeSessionId) ? state.activeSessionId : sessions[0].id,
      model: state.model || "auto",
      systemPrompt: state.systemPrompt || "Bạn là HH Creative AI, trợ lý sáng tạo chính xác, hữu ích và trả lời bằng tiếng Việt tự nhiên.",
      creativity: Number.isFinite(Number(state.creativity)) ? Number(state.creativity) : 72,
      useGoogleSearch: state.useGoogleSearch !== false
    };
  };
  const writeAIState = (state) => localStorage.setItem("hh-ai-center", JSON.stringify(state));
  const aiActiveSession = (state = readAIState()) => state.sessions.find((session) => session.id === state.activeSessionId) || state.sessions[0];
  const aiSafeSourceUrl = (value) => {
    try { const url = new URL(String(value || "")); return ["http:", "https:"].includes(url.protocol) ? url.href : ""; } catch { return ""; }
  };
  const aiMessageMarkup = (message) => {
    const sources = (Array.isArray(message.sources) ? message.sources : []).map((source) => ({ ...source, url: aiSafeSourceUrl(source.url) })).filter((source) => source.url).slice(0, 5);
    return `<article class="ai-message ${message.role === "user" ? "user" : "assistant"}" data-ai-message-id="${escapeHtml(message.id || "")}"><span>${message.role === "user" ? "Bạn" : "HH"}</span><div><strong>${message.role === "user" ? "Bạn" : `HH Creative AI${message.provider ? ` · ${escapeHtml(message.provider)}` : ""}`}</strong><p>${escapeHtml(message.text || "")}</p>${sources.length ? `<nav class="ai-message-sources" aria-label="Nguồn tham khảo">${sources.map((source, index) => `<a href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">${index + 1}. ${escapeHtml(source.title || new URL(source.url).hostname)}</a>`).join("")}</nav>` : ""}<small>${escapeHtml(message.time || "")}</small>${message.role !== "user" ? `<div class="ai-message-tools"><button type="button" data-ai-copy-message="${escapeHtml(message.id || "")}">Sao chép</button><button type="button" data-ai-regenerate="${escapeHtml(message.id || "")}">Tạo lại</button></div>` : ""}</div></article>`;
  };
  const aiSessionListMarkup = (state) => state.sessions.slice(0, 20).map((item) => `<button class="interactive ${item.id === state.activeSessionId ? "active" : ""}" type="button" data-ai-session="${escapeHtml(item.id)}"><span>${escapeHtml(item.title || "Phiên AI")}</span><small>${escapeHtml(new Date(item.updatedAt || item.createdAt).toLocaleString("vi-VN"))}</small><i data-ai-delete-session="${escapeHtml(item.id)}" role="button" tabindex="0" aria-label="Xóa phiên">×</i></button>`).join("");

  const aiCenterMarkup = () => {
    const state = readAIState();
    const activeSession = aiActiveSession(state);
    return `
      <section class="ai-center-app ai-center-pro" data-ai-center>
        <header class="ai-center-hero">
          <div><p class="section-kicker">AI Center 02</p><h4>Trung tâm trí tuệ sáng tạo</h4><span>Chat, thiết kế prompt, tối ưu, dịch và chạy workflow trong một không gian.</span></div>
          <div class="ai-model-status" data-ai-provider-state="checking"><i></i><div><strong data-ai-status>Đang kiểm tra Creative AI...</strong><span data-ai-status-detail>Khóa API chỉ tồn tại trên Vercel</span></div><b data-ai-pool>--</b></div>
        </header>
        <div class="ai-center-toolbar">
          <div class="ai-tool-tabs" role="tablist">
            ${[["chat","Chat AI"],["prompt","Prompt Studio"],["optimize","Tối ưu"],["translate","Dịch"],["workflow","Workflow"]].map(([id,label], index) => `<button class="interactive ${index === 0 ? "active" : ""}" type="button" data-ai-tab="${id}">${label}</button>`).join("")}
          </div>
          <label class="ai-model-select">Model<select data-ai-model><option value="auto" ${state.model === "auto" ? "selected" : ""}>Tự động · OpenAI → Gemini</option><option value="openai:gpt-5.6-sol" ${state.model === "openai:gpt-5.6-sol" ? "selected" : ""}>OpenAI GPT-5.6 Sol</option><option value="openai:gpt-5.6-terra" ${state.model === "openai:gpt-5.6-terra" ? "selected" : ""}>OpenAI GPT-5.6 Terra</option><option value="openai:gpt-5.6-luna" ${state.model === "openai:gpt-5.6-luna" ? "selected" : ""}>OpenAI GPT-5.6 Luna</option><option value="gemini-3.5-flash" ${state.model === "gemini-3.5-flash" ? "selected" : ""}>Gemini 3.5 Flash</option><option value="gemini-3.1-flash-lite" ${state.model === "gemini-3.1-flash-lite" ? "selected" : ""}>Gemini 3.1 Flash Lite</option><option value="smart-local" ${state.model === "smart-local" ? "selected" : ""}>HH Smart Local</option><option value="creative" ${state.model === "creative" ? "selected" : ""}>Creative Writer Local</option><option value="analyst" ${state.model === "analyst" ? "selected" : ""}>Deep Analyst Local</option><option value="fast" ${state.model === "fast" ? "selected" : ""}>Fast Assistant Local</option></select></label>
        </div>
        <div class="ai-center-layout">
          <aside class="ai-sidebar">
            <button class="ai-new-session interactive" type="button" data-ai-new>+ Cuộc trò chuyện mới</button>
            <label class="ai-history-search"><span>Tìm lịch sử</span><input type="search" data-ai-search placeholder="Tên hoặc nội dung..."></label>
            <div class="ai-session-list" data-ai-sessions>${aiSessionListMarkup(state)}</div>
            <div class="ai-quick-prompts">
              <strong>Prompt nhanh</strong>
              ${["Viết tiêu đề YouTube","Tóm tắt nội dung","Lập kế hoạch dự án","Sửa code HTML","Viết bài mạng xã hội"].map((item) => `<button class="interactive" type="button" data-ai-quick="${escapeHtml(item)}">${escapeHtml(item)}</button>`).join("")}
            </div>
          </aside>
          <main class="ai-workspace">
            <section class="ai-pane active" data-ai-pane="chat">
              <div class="ai-chat-stream" data-ai-stream>${activeSession.messages.length ? activeSession.messages.map(aiMessageMarkup).join("") : '<article class="ai-message assistant"><span>HH</span><div><strong>HH Creative AI</strong><p>Xin chào. Tôi có thể dùng OpenAI hoặc Gemini để trò chuyện nhiều lượt, phân tích ảnh, tra cứu web và hỗ trợ sáng tạo nội dung.</p></div></article>'}</div>
              <form class="ai-composer" data-ai-chat-form>
                <textarea data-ai-chat-input rows="3" placeholder="Nhập câu hỏi, ý tưởng, đoạn code hoặc nội dung cần xử lý..."></textarea>
                <div class="ai-attachment-tray" data-ai-attachments hidden></div>
                <div><span><b data-ai-char-count>0</b> ký tự</span><label class="ai-attach-button interactive" title="Đính kèm ảnh hoặc tệp văn bản">＋ Tệp<input type="file" data-ai-attach accept="image/png,image/jpeg,image/webp,image/gif,.txt,.md,.json,.csv" multiple></label><button class="interactive" type="button" data-ai-clear-chat>Xóa</button><button class="interactive ai-stop" type="button" data-ai-stop hidden>Dừng</button><button class="button primary interactive" type="submit" data-ai-send>Gửi Creative AI</button></div>
              </form>
            </section>
            <section class="ai-pane" data-ai-pane="prompt">
              <div class="ai-pane-heading"><div><span>Prompt Studio</span><h5>Thiết kế prompt chuyên nghiệp</h5></div><button class="interactive" type="button" data-ai-example>Điền ví dụ</button></div>
              <div class="ai-prompt-grid">
                <label>Vai trò<input data-ai-role placeholder="Ví dụ: Chuyên gia nội dung YouTube"></label>
                <label>Mục tiêu<input data-ai-goal placeholder="Kết quả bạn muốn nhận"></label>
                <label>Đối tượng<input data-ai-audience placeholder="Người xem / người đọc"></label>
                <label>Giọng điệu<select data-ai-tone><option>Chuyên nghiệp</option><option>Cảm xúc</option><option>Thân thiện</option><option>Thuyết phục</option><option>Sáng tạo</option></select></label>
                <label class="wide">Ngữ cảnh<textarea data-ai-context rows="4" placeholder="Thông tin nền, dữ liệu, giới hạn..."></textarea></label>
                <label class="wide">Yêu cầu đầu ra<textarea data-ai-output rows="3" placeholder="Cấu trúc, độ dài, ngôn ngữ, định dạng..."></textarea></label>
              </div>
              <button class="button primary interactive ai-build-prompt" type="button" data-ai-build-prompt>Tạo prompt hoàn chỉnh</button>
            </section>
            <section class="ai-pane" data-ai-pane="optimize">
              <div class="ai-pane-heading"><div><span>Prompt Optimizer</span><h5>Làm rõ và tăng chất lượng yêu cầu</h5></div><div class="ai-score"><strong data-ai-score>0</strong><span>/100</span></div></div>
              <textarea class="ai-large-input" data-ai-optimize-input rows="10" placeholder="Dán prompt cần tối ưu..."></textarea>
              <div class="ai-option-row"><label><input type="checkbox" data-ai-opt="structure" checked>Cấu trúc</label><label><input type="checkbox" data-ai-opt="constraints" checked>Ràng buộc</label><label><input type="checkbox" data-ai-opt="examples">Ví dụ</label><label><input type="checkbox" data-ai-opt="reasoning" checked>Các bước</label></div>
              <button class="button primary interactive" type="button" data-ai-optimize>Tối ưu ngay</button>
            </section>
            <section class="ai-pane" data-ai-pane="translate">
              <div class="ai-pane-heading"><div><span>Prompt Translator</span><h5>Chuyển ngôn ngữ, giữ nguyên ý nghĩa</h5></div><button class="interactive" type="button" data-ai-swap>Đổi chiều</button></div>
              <div class="ai-translate-grid"><label><select data-ai-source-lang><option value="vi">Tiếng Việt</option><option value="en">English</option></select><textarea data-ai-translate-input rows="10" placeholder="Nhập nội dung..."></textarea></label><label><select data-ai-target-lang><option value="en">English</option><option value="vi">Tiếng Việt</option></select><textarea data-ai-translate-output rows="10" readonly placeholder="Bản dịch..."></textarea></label></div>
              <button class="button primary interactive" type="button" data-ai-translate>Dịch prompt</button>
            </section>
            <section class="ai-pane" data-ai-pane="workflow">
              <div class="ai-pane-heading"><div><span>AI Workflow</span><h5>Chuỗi xử lý nhiều bước</h5></div><button class="interactive" type="button" data-ai-add-step>+ Thêm bước</button></div>
              <label class="ai-workflow-source">Dữ liệu đầu vào<textarea data-ai-workflow-input rows="4" placeholder="Chủ đề hoặc nội dung cần xử lý..."></textarea></label>
              <div class="ai-workflow-steps" data-ai-workflow-steps>${["Phân tích yêu cầu","Tạo bản nháp","Kiểm tra và cải thiện"].map((item,index) => `<label><span>${index+1}</span><input value="${item}" data-ai-step><button class="interactive" type="button" data-ai-remove-step aria-label="Xóa bước">×</button></label>`).join("")}</div>
              <button class="button primary interactive" type="button" data-ai-run-workflow>Chạy toàn bộ workflow</button>
            </section>
          </main>
          <aside class="ai-context-panel">
            <header><div><span>Kết quả AI</span><strong data-ai-result-title>Sẵn sàng</strong></div><button class="interactive" type="button" data-ai-copy-result>Sao chép</button></header>
            <pre data-ai-result>Chọn một công cụ và nhập yêu cầu để bắt đầu.</pre>
            <div class="ai-result-actions"><button class="interactive" type="button" data-ai-save-result>Lưu phiên</button><button class="interactive" type="button" data-ai-export-result>Xuất TXT</button></div>
            <div class="ai-insights"><strong>Phân tích nhanh</strong><span>Độ rõ ràng <i data-ai-clarity style="--value:20%"></i></span><span>Chi tiết <i data-ai-detail style="--value:15%"></i></span><span>Khả năng sử dụng <i data-ai-usability style="--value:25%"></i></span></div>
            <details class="ai-runtime-settings" open><summary>Cấu hình hội thoại</summary><label>Chỉ dẫn hệ thống<textarea rows="4" data-ai-system-prompt>${escapeHtml(state.systemPrompt)}</textarea></label><label>Sáng tạo <span data-ai-creativity-value>${state.creativity}%</span><input type="range" min="20" max="120" value="${state.creativity}" data-ai-creativity></label><label class="ai-toggle"><input type="checkbox" data-ai-google-search ${state.useGoogleSearch ? "checked" : ""}><span>Tìm kiếm Google cho câu trả lời mới</span></label><div class="ai-runtime-meta"><span data-ai-provider>Provider: đang kiểm tra</span><span data-ai-usage>Token: --</span><span data-ai-latency>Độ trễ: --</span></div></details>
          </aside>
        </div>
      </section>`;
  };

  const mediaCenterMarkup = () => {
    let state = {};
    try { state = JSON.parse(localStorage.getItem("hh-media-center") || "{}"); } catch { state = {}; }
    const defaults = [
      { id: "hh-ai-cover", title: "Kịch bản AI Studio", type: "image", category: "images", url: "assets/kich-ban-ai.png", source: "HH Projects", favorite: true, route: "/create/ai-script" },
      { id: "hh-ambient", title: "HH Neon Ambient", type: "audio", category: "music", url: "", source: "Music Engine", favorite: false },
      { id: "hh-profile", title: "Nhhoang · HH Neon Platform", type: "link", category: "gallery", url: "https://hoang8.com", source: "Website", favorite: false }
    ];
    const items = Array.isArray(state.items) && state.items.length ? state.items : defaults;
    const playlists = Array.isArray(state.playlists) && state.playlists.length ? state.playlists : [{ name: "Yêu thích", items: [] }, { name: "Xem sau", items: [] }];
    return `
      <section class="media-center-app" data-media-center>
        <header class="media-center-hero">
          <div><p class="section-kicker">Media Center 04</p><h4>Thư viện sáng tạo đa phương tiện</h4><span>Quản lý video, shorts, ảnh, nhạc, podcast, gallery và playlist trong một nơi.</span></div>
          <div class="media-hero-stats"><span><b data-media-total>${items.length}</b> Media</span><span><b data-media-favorites>${items.filter((item) => item.favorite).length}</b> Yêu thích</span><span><b>${playlists.length}</b> Playlist</span></div>
        </header>
        <div class="media-command-bar">
          <label class="media-search"><span>Tìm kiếm</span><input type="search" data-media-search placeholder="Tìm theo tên, nguồn hoặc loại..."></label>
          <div class="media-view-switch"><button class="interactive active" type="button" data-media-view="grid" title="Dạng lưới">Lưới</button><button class="interactive" type="button" data-media-view="list" title="Dạng danh sách">Danh sách</button></div>
          <button class="button ghost interactive" type="button" data-media-add-url>+ Thêm URL</button>
          <label class="button primary interactive media-upload">Chọn file<input type="file" data-media-upload multiple accept="image/*,video/*,audio/*"></label>
        </div>
        <div class="media-category-tabs">
          ${[["all","Tất cả"],["videos","Videos"],["shorts","Shorts"],["images","Hình ảnh"],["music","Âm nhạc"],["podcast","Podcast"],["gallery","Gallery"],["favorites","Yêu thích"]].map(([id,label], index) => `<button class="interactive ${index === 0 ? "active" : ""}" type="button" data-media-filter="${id}">${label}</button>`).join("")}
        </div>
        <div class="media-layout">
          <main class="media-library">
            <div class="media-grid" data-media-grid>
              ${items.map((item) => `
                <article class="media-card interactive-card" data-media-id="${escapeHtml(item.id)}" data-media-category="${escapeHtml(item.category || item.type)}" data-media-search-text="${escapeHtml(`${item.title} ${item.source} ${item.type}`.toLowerCase())}">
                  <button class="media-cover interactive" type="button" data-media-open="${escapeHtml(item.id)}">
                    ${item.type === "image" ? `<img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.title)}">` : `<span class="media-type-icon">${item.type === "audio" ? "♫" : item.type === "video" ? "▶" : "↗"}</span>`}
                    <i>${escapeHtml(item.category || item.type)}</i>
                  </button>
                  <div class="media-card-info"><div><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.source || "Nguồn cá nhân")}</span></div><button class="interactive ${item.favorite ? "active" : ""}" type="button" data-media-favorite="${escapeHtml(item.id)}" aria-label="Yêu thích">${item.favorite ? "♥" : "♡"}</button></div>
                  <div class="media-card-actions"><button class="interactive" type="button" data-media-open="${escapeHtml(item.id)}">Mở</button><button class="interactive" type="button" data-media-queue="${escapeHtml(item.id)}">+ Playlist</button><button class="interactive" type="button" data-media-more="${escapeHtml(item.id)}">•••</button></div>
                </article>`).join("")}
            </div>
            <div class="media-empty" data-media-empty hidden><span>MEDIA</span><strong>Không tìm thấy nội dung</strong><p>Thử từ khóa khác hoặc thêm media mới.</p></div>
          </main>
          <aside class="media-sidebar">
            <section class="media-now-playing">
              <header><span>Đang chọn</span><button class="interactive" type="button" data-media-close-preview>Đóng</button></header>
              <div class="media-preview-stage" data-media-preview><div class="media-preview-placeholder"><span>▶</span><strong>Chọn một media</strong><p>Ảnh, video hoặc âm thanh sẽ hiển thị tại đây.</p></div></div>
              <div class="media-preview-meta"><strong data-media-preview-title>Chưa chọn</strong><span data-media-preview-source>Media Library</span></div>
            </section>
            <section class="media-playlists">
              <header><div><span>Bộ sưu tập</span><strong>Playlist của tôi</strong></div><button class="interactive" type="button" data-media-new-playlist>+</button></header>
              <div data-media-playlists>${playlists.map((list, index) => `<button class="interactive" type="button" data-media-playlist="${index}"><span>▤</span><div><strong>${escapeHtml(list.name)}</strong><small>${(list.items || []).length} mục</small></div></button>`).join("")}</div>
            </section>
            <section class="media-activity"><header><span>Hoạt động gần đây</span><button class="interactive" type="button" data-media-clear-activity>Dọn</button></header><div data-media-activity>${(state.activity || []).slice(0,5).map((item) => `<p>${escapeHtml(item)}</p>`).join("") || "<p>Chưa có hoạt động.</p>"}</div></section>
          </aside>
        </div>
        <dialog class="media-dialog" data-media-dialog>
          <form method="dialog"><button type="submit" aria-label="Đóng">×</button></form>
          <div><p class="section-kicker">Thêm vào thư viện</p><h5>Media từ liên kết</h5><label>Tên nội dung<input data-media-url-title placeholder="Ví dụ: Video giới thiệu"></label><label>URL<input type="url" data-media-url-input placeholder="https://youtube.com/... hoặc link ảnh/audio/video"></label><label>Loại<select data-media-url-category><option value="videos">Video</option><option value="shorts">Short</option><option value="images">Hình ảnh</option><option value="music">Âm nhạc</option><option value="podcast">Podcast</option><option value="gallery">Gallery / Link</option></select></label><button class="button primary interactive" type="button" data-media-save-url>Lưu media</button></div>
        </dialog>
      </section>`;
  };

  const projectCenterAdvancedMarkup = ({ active, projects, tasks, state, projectView }) => {
    const activeTasks = tasks.filter((task) => task.project === active.id);
    const today = new Date();
    const isoDate = (date) => date.toISOString().slice(0, 10);
    const addDays = (date, amount) => { const next = new Date(date); next.setDate(next.getDate() + amount); return next; };
    const taskDate = (task, index) => task.due || isoDate(addDays(today, Math.max(1, index + 1)));
    const taskStatus = (column) => ({ todo: "Cần làm", doing: "Đang làm", review: "Kiểm tra", done: "Hoàn tất" }[column] || column || "Cần làm");
    const priorityTone = (priority) => priority === "Cao" ? "high" : priority === "Thấp" ? "low" : "medium";
    const taskSearchText = (task, index) => `${task.title} ${taskStatus(task.column)} ${task.priority || "Trung bình"} ${task.assignee || "Chưa giao"} ${taskDate(task, index)}`.toLowerCase();
    const linked = [
      ["knowledge-center", "Wiki dự án", "Tài liệu, quyết định và hướng dẫn liên quan", "/work/knowledge-center", "▤"],
      ["ai-center", "AI Center", "Tóm tắt, phân tích rủi ro và viết kế hoạch", "/create/ai-center", "✦"],
      ["team-collaboration", "Team Collaboration", "Giao việc, bình luận và activity log", "/work/team-collaboration", "⌘"],
      ["media-center", "Media Center", "Ảnh, video và tài sản của dự án", "/create/media-center", "◫"]
    ];
    const calendarDays = Array.from({ length: 14 }, (_, index) => addDays(today, index));
    const calendarMarkup = calendarDays.map((date) => {
      const day = isoDate(date);
      const dueTasks = activeTasks.map((task, index) => ({ task, index })).filter(({ task, index }) => taskDate(task, index) === day);
      const projectDue = active.due === day;
      return `<article class="project-calendar-day ${projectDue ? "is-project-due" : ""}" data-project-calendar-day="${day}"><header><strong>${date.toLocaleDateString("vi-VN", { weekday: "short" })}</strong><b>${date.getDate()}</b></header>${projectDue ? `<span class="project-calendar-project">Deadline dự án</span>` : ""}${dueTasks.map(({ task, index }) => `<button class="project-calendar-task interactive" type="button" data-project-task-search="${escapeHtml(taskSearchText(task, index))}" data-project-task-focus="${escapeHtml(task.id)}"><i class="${priorityTone(task.priority)}"></i><span>${escapeHtml(task.title)}</span><small>${escapeHtml(taskStatus(task.column))}</small></button>`).join("") || (!projectDue ? `<small class="project-calendar-empty">Trống</small>` : "")}</article>`;
    }).join("");
    const timelineMarkup = activeTasks.map((task, index) => {
      const left = Math.min(82, index * 8);
      const width = Math.max(15, 30 - index * 2);
      return `<article class="project-timeline-row" data-project-task-search="${escapeHtml(taskSearchText(task, index))}"><div class="project-timeline-label"><strong>${escapeHtml(task.title)}</strong><small>${escapeHtml(task.assignee || "Chưa giao")} · ${escapeHtml(taskDate(task, index))}</small></div><div class="project-timeline-track"><i class="${priorityTone(task.priority)}" style="--timeline-left:${left}%;--timeline-width:${width}%"><span>${escapeHtml(taskStatus(task.column))}</span></i></div></article>`;
    }).join("") || `<p class="project-empty-state">Chưa có nhiệm vụ cho dự án này. Mở Kanban để thêm việc đầu tiên.</p>`;
    const openTasks = activeTasks.filter((task) => task.column !== "done").length;
    const doneTasks = activeTasks.filter((task) => task.column === "done").length;
    const blockedTasks = activeTasks.filter((task) => task.blockedBy).length;
    const overdueTasks = activeTasks.filter((task, index) => task.column !== "done" && taskDate(task, index) < isoDate(today)).length;
    return `
          <section class="project-pane${projectView === "list" ? " active" : ""}" data-project-pane="list"><div class="project-pane-heading"><div><span>List view</span><h5>Danh sách công việc</h5></div><button class="interactive" type="button" data-project-add-task>+ Nhiệm vụ</button></div><div class="project-list-toolbar"><label><span>Tìm nhiệm vụ</span><input type="search" data-project-task-filter placeholder="Tên, người phụ trách hoặc deadline..."></label><label><span>Trạng thái</span><select data-project-task-status><option value="all">Tất cả trạng thái</option><option value="todo">Cần làm</option><option value="doing">Đang làm</option><option value="review">Kiểm tra</option><option value="done">Hoàn tất</option></select></label><button class="interactive" type="button" data-project-sort-tasks>Ưu tiên</button></div><div class="project-task-table" role="table"><div class="project-task-table-head" role="row"><span>Nhiệm vụ</span><span>Trạng thái</span><span>Ưu tiên</span><span>Deadline</span><span>Phụ trách</span><span></span></div>${activeTasks.map((task, index) => `<article class="project-task-row" role="row" data-project-task-row data-project-task-id="${escapeHtml(task.id)}" data-project-task-column="${escapeHtml(task.column || "todo")}" data-project-task-search="${escapeHtml(taskSearchText(task, index))}"><div><strong>${escapeHtml(task.title)}</strong><small>${task.blockedBy ? `Phụ thuộc: ${escapeHtml(task.blockedBy)}` : "Không có phụ thuộc"}</small></div><span class="project-task-status ${escapeHtml(task.column || "todo")}">${escapeHtml(taskStatus(task.column))}</span><span class="project-task-priority ${priorityTone(task.priority)}">${escapeHtml(task.priority || "Trung bình")}</span><time datetime="${escapeHtml(taskDate(task, index))}">${escapeHtml(taskDate(task, index))}</time><span>${escapeHtml(task.assignee || "Chưa giao")}</span><div class="project-row-actions"><button class="interactive" type="button" data-task-move="${escapeHtml(task.id)}">Chuyển</button><button class="interactive" type="button" data-task-delete="${escapeHtml(task.id)}" aria-label="Xóa nhiệm vụ">×</button></div></article>`).join("") || `<p class="project-empty-state">Chưa có nhiệm vụ phù hợp.</p>`}</div></section>
          <section class="project-pane${projectView === "calendar" ? " active" : ""}" data-project-pane="calendar"><div class="project-pane-heading"><div><span>Calendar view</span><h5>Deadline 14 ngày tới</h5></div><button class="interactive" type="button" data-project-add-task>+ Nhiệm vụ</button></div><div class="project-calendar-legend"><span><i class="high"></i> Ưu tiên cao</span><span><i class="medium"></i> Trung bình</span><span><i class="low"></i> Thấp</span><b>${openTasks} việc mở · ${overdueTasks} trễ hạn</b></div><div class="project-calendar-grid">${calendarMarkup}</div></section>
          <section class="project-pane${projectView === "timeline" ? " active" : ""}" data-project-pane="timeline"><div class="project-pane-heading"><div><span>Timeline view</span><h5>Lộ trình thực thi</h5></div><button class="interactive" type="button" data-project-add-milestone>+ Cột mốc</button></div><div class="project-timeline-scale"><span>Hôm nay</span><span>+ 1 tuần</span><span>+ 2 tuần</span></div><div class="project-timeline-board">${timelineMarkup}</div></section>
          <section class="project-pane${projectView === "insights" ? " active" : ""}" data-project-pane="insights"><div class="project-pane-heading"><div><span>Project insights</span><h5>Sức khỏe và dữ liệu liên kết</h5></div><button class="interactive" type="button" data-project-add-update>+ Cập nhật</button></div><div class="project-insight-grid"><article><span>Đang mở</span><strong>${openTasks}</strong><small>trên ${activeTasks.length} nhiệm vụ</small></article><article><span>Hoàn tất</span><strong>${doneTasks}</strong><small>${activeTasks.length ? Math.round(doneTasks / activeTasks.length * 100) : 0}% hoàn thành</small></article><article><span>Phụ thuộc</span><strong>${blockedTasks}</strong><small>cần theo dõi</small></article><article><span>Trễ hạn</span><strong class="${overdueTasks ? "is-warning" : ""}">${overdueTasks}</strong><small>deadline chưa hoàn thành</small></article></div><div class="project-linked-workspaces"><header><div><span>LINKED WORKSPACES</span><strong>Một nguồn dữ liệu, nhiều không gian làm việc</strong></div><small>Dữ liệu vẫn lưu theo từng module</small></header><div>${linked.map(([id,title,description,route,icon]) => `<button class="project-linked-card interactive" type="button" data-app-route="${route}"><i>${icon}</i><span><strong>${title}</strong><small>${description}</small></span><b>↗</b></button>`).join("")}</div></div><div class="project-insight-activity"><header><strong>Activity log</strong><span>${(state.activity || []).length} sự kiện được lưu cục bộ</span></header>${(state.activity || []).slice(0, 8).map((item) => `<p><i></i><span>${escapeHtml(item)}</span></p>`).join("") || `<p class="project-empty-state">Chưa có hoạt động. Các thay đổi trong dự án sẽ xuất hiện tại đây.</p>`}</div></section>`;
  };

  const projectCenterMarkup = () => {
    let state = {};
    try { state = JSON.parse(localStorage.getItem("hh-project-center") || "{}"); } catch { state = {}; }
    const projects = state.projects || [
      { id: "portfolio", name: "HH Neon Platform", status: "Đang phát triển", progress: 82, priority: "Cao", due: "2026-08-01", description: "Website cá nhân, AI Center, Media Center và cộng đồng.", color: "#ff3bd1" },
      { id: "script-ai", name: "Kịch bản AI", status: "Đang thử nghiệm", progress: 68, priority: "Cao", due: "2026-08-15", description: "Công cụ viết và quản lý kịch bản đa nền tảng.", color: "#55f3ec" },
      { id: "voice", name: "HH Voice Studio", status: "Bản ổn định", progress: 94, priority: "Trung bình", due: "2026-07-30", description: "Text/SRT, chia part, voice trình duyệt và humanize.", color: "#f5ff67" }
    ];
    const tasks = state.tasks || [
      { id:"t1", title:"Hoàn thiện Project Center", column:"doing", priority:"Cao", project:"portfolio" },
      { id:"t2", title:"Kiểm tra giao diện mobile", column:"todo", priority:"Cao", project:"portfolio" },
      { id:"t3", title:"Nâng cấp AI Center", column:"done", priority:"Cao", project:"portfolio" },
      { id:"t4", title:"Viết changelog v22", column:"review", priority:"Trung bình", project:"portfolio" }
    ];
    const projectView = ["overview", "list", "board", "calendar", "timeline", "roadmap", "bugs", "release", "insights"].includes(state.projectView) ? state.projectView : "overview";
    const active = projects.find((item) => item.id === state.activeProject) || projects[0];
    return `<section class="project-center-app" data-project-center data-active-project="${escapeHtml(active.id)}">
      <header class="project-center-hero"><div><p class="section-kicker">Project Center 05</p><h4>Điều hành dự án thông minh</h4><span>Tiến độ, Kanban, roadmap, timeline, bugs, changelog và nhóm trong một bảng điều khiển.</span></div><div class="project-health"><span>Project health</span><strong>${active.progress >= 80 ? "Tốt" : active.progress >= 55 ? "Ổn định" : "Cần chú ý"}</strong><i style="--health:${active.progress}%"></i></div></header>
      <div class="project-topbar"><label><span>Dự án hiện tại</span><select data-project-select>${projects.map((item) => `<option value="${escapeHtml(item.id)}" ${item.id === active.id ? "selected" : ""}>${escapeHtml(item.name)}</option>`).join("")}</select></label><div class="project-view-tabs">${[["overview","Tổng quan"],["list","Danh sách"],["board","Kanban"],["calendar","Lịch"],["timeline","Timeline"],["roadmap","Roadmap"],["bugs","Bugs"],["release","Changelog"],["insights","Insights"]].map(([id,label]) => `<button class="interactive ${projectView===id?"active":""}" type="button" data-project-tab="${id}">${label}</button>`).join("")}</div><button class="button primary interactive" type="button" data-project-new>+ Dự án</button></div>
      <div class="project-dashboard">
        <aside class="project-list-panel"><header><div><span>Danh mục</span><strong>${projects.length} dự án</strong></div><button class="interactive" type="button" data-project-sort>Sắp xếp</button></header><div data-project-list>${projects.map((item) => `<button class="project-list-item interactive ${item.id===active.id?"active":""}" type="button" data-project-open="${escapeHtml(item.id)}" style="--project-color:${item.color}"><i></i><div><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(item.status)} · ${item.progress}%</span></div><b>${escapeHtml(item.priority)}</b></button>`).join("")}</div><div class="project-mini-stats"><span><b>${tasks.filter((task)=>task.column!=="done").length}</b> đang mở</span><span><b>${tasks.filter((task)=>task.column==="done").length}</b> hoàn tất</span><span><b>${(state.bugs||[]).length}</b> bugs</span></div></aside>
        <main class="project-workspace">
          <section class="project-pane${projectView === "overview" ? " active" : ""}" data-project-pane="overview"><div class="project-overview-head"><div><span>${escapeHtml(active.status)}</span><h5>${escapeHtml(active.name)}</h5><p>${escapeHtml(active.description)}</p></div><button class="interactive" type="button" data-project-edit>Chỉnh sửa</button></div><div class="project-metric-grid"><article><span>Tiến độ</span><strong data-project-progress-value>${active.progress}%</strong><i><b style="width:${active.progress}%"></b></i></article><article><span>Deadline</span><strong>${escapeHtml(active.due)}</strong><small data-project-days>Đang tính...</small></article><article><span>Nhiệm vụ</span><strong>${tasks.filter((task)=>task.project===active.id).length}</strong><small>${tasks.filter((task)=>task.project===active.id&&task.column==="done").length} hoàn thành</small></article><article><span>Ưu tiên</span><strong>${escapeHtml(active.priority)}</strong><small>Theo dõi liên tục</small></article></div><div class="project-progress-control"><label>Cập nhật tiến độ <input type="range" min="0" max="100" value="${active.progress}" data-project-progress><b>${active.progress}%</b></label><button class="interactive" type="button" data-project-complete>Đánh dấu hoàn tất</button></div><div class="project-timeline"><header><strong>Hoạt động gần đây</strong><button class="interactive" type="button" data-project-add-update>+ Cập nhật</button></header><div data-project-activity>${(state.activity||[]).slice(0,6).map((item)=>`<p><i></i><span>${escapeHtml(item)}</span></p>`).join("")||"<p><i></i><span>Project Center đã được khởi tạo.</span></p>"}</div></div></section>
          <section class="project-pane${projectView === "board" ? " active" : ""}" data-project-pane="board"><div class="project-pane-heading"><div><span>Kanban board</span><h5>Luồng công việc</h5></div><button class="interactive" type="button" data-project-add-task>+ Nhiệm vụ</button></div><div class="project-kanban">${[["todo","Cần làm"],["doing","Đang làm"],["review","Kiểm tra"],["done","Hoàn tất"]].map(([id,label])=>`<section data-task-column="${id}"><header><strong>${label}</strong><span>${tasks.filter((task)=>task.column===id).length}</span></header><div>${tasks.filter((task)=>task.column===id).map((task)=>`<article draggable="true" data-task-id="${task.id}"><span>${escapeHtml(task.priority)}</span><strong>${escapeHtml(task.title)}</strong><small>${escapeHtml(projects.find((project)=>project.id===task.project)?.name||"")}</small><div><button class="interactive" type="button" data-task-move="${task.id}">Chuyển</button><button class="interactive" type="button" data-task-delete="${task.id}">×</button></div></article>`).join("")||"<p>Chưa có nhiệm vụ</p>"}</div></section>`).join("")}</div></section>
          <section class="project-pane${projectView === "roadmap" ? " active" : ""}" data-project-pane="roadmap"><div class="project-pane-heading"><div><span>Roadmap</span><h5>Các cột mốc phát triển</h5></div><button class="interactive" type="button" data-project-add-milestone>+ Cột mốc</button></div><div class="roadmap-list" data-roadmap-list>${(state.milestones||[{title:"Nền tảng lõi",date:"2026-07",progress:100},{title:"AI & Media workspace",date:"2026-08",progress:82},{title:"Community & Learning",date:"2026-09",progress:35}]).map((item,index)=>`<article><span>${String(index+1).padStart(2,"0")}</span><div><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.date)}</small><i><b style="width:${item.progress}%"></b></i></div><b>${item.progress}%</b></article>`).join("")}</div></section>
          <section class="project-pane${projectView === "bugs" ? " active" : ""}" data-project-pane="bugs"><div class="project-pane-heading"><div><span>Issue tracker</span><h5>Lỗi và rủi ro</h5></div><button class="interactive" type="button" data-project-add-bug>+ Báo lỗi</button></div><div class="bug-list" data-bug-list>${(state.bugs||[]).map((bug)=>`<article><span>${escapeHtml(bug.severity)}</span><div><strong>${escapeHtml(bug.title)}</strong><small>${escapeHtml(bug.status)} · ${escapeHtml(bug.time)}</small></div><button class="interactive" type="button" data-bug-resolve="${bug.id}">Xử lý</button></article>`).join("")||"<p>Không có lỗi đang theo dõi.</p>"}</div></section>
          <section class="project-pane${projectView === "release" ? " active" : ""}" data-project-pane="release"><div class="project-pane-heading"><div><span>Release notes</span><h5>Changelog dự án</h5></div><button class="interactive" type="button" data-project-add-release>+ Phiên bản</button></div><div class="release-list" data-release-list>${(state.releases||[{version:"v22",title:"Media Center workspace",date:"2026-07-11"},{version:"v21",title:"AI Center intelligent workspace",date:"2026-07-11"}]).map((item)=>`<article><b>${escapeHtml(item.version)}</b><div><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.date)}</span></div></article>`).join("")}</div></section>
          ${projectCenterAdvancedMarkup({ active, projects, tasks, state, projectView })}
        </main>
      </div>
      <dialog class="project-dialog" data-project-dialog><form method="dialog"><button aria-label="Đóng">×</button></form><div><p class="section-kicker">Project editor</p><h5 data-project-dialog-title>Dự án mới</h5><label>Tên<input data-project-name></label><label>Mô tả<textarea rows="3" data-project-description></textarea></label><div><label>Trạng thái<select data-project-status><option>Đang phát triển</option><option>Đang thử nghiệm</option><option>Tạm dừng</option><option>Bản ổn định</option></select></label><label>Ưu tiên<select data-project-priority><option>Cao</option><option>Trung bình</option><option>Thấp</option></select></label></div><label>Deadline<input type="date" data-project-due></label><button class="button primary interactive" type="button" data-project-save>Lưu dự án</button></div></dialog>
    </section>`;
  };

  const knowledgeCenterMarkup = () => {
    let state = {};
    try { state = JSON.parse(localStorage.getItem("hh-knowledge-center") || "{}"); } catch { state = {}; }
    const articles = state.articles || [{id:"deploy",title:"Deploy GitHub Pages và Vercel",category:"Hướng dẫn",tags:["github","vercel"],bookmark:true,updated:"2026-07-11",content:"# Deploy website HH\n\n## GitHub Pages\n- Push mã nguồn lên nhánh `main`.\n- Kiểm tra Pages trong Settings.\n\n## Vercel backend\nKết nối MongoDB và đặt biến môi trường trước khi deploy.\n\n> Luôn kiểm tra API sau khi phát hành."},{id:"ai-prompts",title:"Cấu trúc prompt AI hiệu quả",category:"AI",tags:["prompt","ai"],bookmark:false,updated:"2026-07-11",content:"# Prompt AI hiệu quả\n\nMột prompt tốt gồm **vai trò**, **mục tiêu**, **ngữ cảnh**, **ràng buộc** và **định dạng đầu ra**.\n\n## Checklist\n- Mục tiêu rõ ràng\n- Có ví dụ\n- Không bịa dữ kiện"}];
    const active = articles.find((item)=>item.id===state.activeArticle)||articles[0];
    return `<section class="knowledge-center-app" data-knowledge-center data-active-article="${escapeHtml(active?.id||"")}"><header class="wiki-hero"><div><p class="section-kicker">Knowledge Center 06</p><h4>Wiki kiến thức cá nhân</h4><span>Viết Markdown, tổ chức bài, tìm kiếm, tag, bookmark và liên kết kiến thức.</span></div><div class="wiki-stats"><span><b>${articles.length}</b>Bài viết</span><span><b>${new Set(articles.flatMap((item)=>item.tags||[])).size}</b>Tags</span><span><b>${articles.filter((item)=>item.bookmark).length}</b>Đã lưu</span></div></header><div class="wiki-toolbar"><label><span>Tìm toàn Wiki</span><input type="search" data-wiki-search placeholder="Tên bài, nội dung hoặc tag..."></label><div class="wiki-mode"><button class="interactive active" type="button" data-wiki-mode="split">Chia đôi</button><button class="interactive" type="button" data-wiki-mode="edit">Soạn thảo</button><button class="interactive" type="button" data-wiki-mode="preview">Xem bài</button></div><button class="button primary interactive" type="button" data-wiki-new>+ Bài mới</button></div><div class="wiki-layout"><aside class="wiki-sidebar"><div class="wiki-filter-row"><button class="interactive active" type="button" data-wiki-filter="all">Tất cả</button><button class="interactive" type="button" data-wiki-filter="bookmark">Đã lưu</button></div><div class="wiki-article-list" data-wiki-articles>${articles.map((item)=>`<button class="interactive ${item.id===active?.id?"active":""}" type="button" data-wiki-open="${item.id}"><span>${escapeHtml(item.category)}</span><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.updated)} · ${(item.tags||[]).map((tag)=>`#${escapeHtml(tag)}`).join(" ")}</small></button>`).join("")}</div><section class="wiki-categories"><strong>Danh mục</strong>${[...new Set(articles.map((item)=>item.category))].map((category)=>`<button class="interactive" type="button" data-wiki-category="${escapeHtml(category)}"><span>▤</span>${escapeHtml(category)}<b>${articles.filter((item)=>item.category===category).length}</b></button>`).join("")}</section></aside><main class="wiki-editor" data-wiki-editor-wrap><div class="wiki-document-head"><div><input data-wiki-title value="${escapeHtml(active?.title||"")}" placeholder="Tiêu đề bài viết"><span>Cập nhật <b data-wiki-updated>${escapeHtml(active?.updated||"")}</b></span></div><div><button class="interactive ${active?.bookmark?"active":""}" type="button" data-wiki-bookmark>${active?.bookmark?"★":"☆"}</button><button class="interactive" type="button" data-wiki-export>Xuất MD</button><button class="button primary interactive" type="button" data-wiki-save>Lưu</button></div></div><div class="wiki-meta-fields"><label>Danh mục<input data-wiki-category-input value="${escapeHtml(active?.category||"Ghi chú")}"></label><label>Tags<input data-wiki-tags value="${escapeHtml((active?.tags||[]).join(", "))}" placeholder="ai, html, hướng dẫn"></label></div><div class="wiki-format-bar">${[["# ","H1"],["## ","H2"],["**text**","B"],["- ","List"],["> ","Quote"],["`code`","Code"],["[text](url)","Link"]].map(([value,label])=>`<button class="interactive" type="button" data-wiki-format="${escapeHtml(value)}">${label}</button>`).join("")}</div><div class="wiki-split"><textarea data-wiki-content spellcheck="true">${escapeHtml(active?.content||"")}</textarea><article class="wiki-preview" data-wiki-preview></article></div></main><aside class="wiki-inspector"><section><header><span>Mục lục</span><button class="interactive" type="button" data-wiki-copy-link>Link</button></header><nav data-wiki-toc><p>Đang tạo mục lục...</p></nav></section><section><header><span>Bài liên quan</span></header><div data-wiki-related>${articles.filter((item)=>item.id!==active?.id).slice(0,4).map((item)=>`<button class="interactive" type="button" data-wiki-open="${item.id}">${escapeHtml(item.title)}</button>`).join("")}</div></section><section class="wiki-doc-info"><span><b data-wiki-word-count>0</b> từ</span><span><b data-wiki-read-time>1</b> phút đọc</span><span><b data-wiki-heading-count>0</b> đề mục</span></section></aside></div></section>`;
  };

  const communityInitials=(name="HH")=>String(name).trim().split(/\s+/).slice(-2).map((part)=>part[0]||"").join("").toUpperCase();
  const communityViewerName=()=>{try{return JSON.parse(localStorage.getItem("hh-auth-user")||"{}").name||"HH";}catch{return "HH";}};
  const communityNotice=(message,type="info")=>{const status=document.querySelector("[data-community-status]");if(!status)return;status.textContent=message;status.dataset.state=type;clearTimeout(communityNotice.timer);communityNotice.timer=setTimeout(()=>{status.dataset.state="";},4200);};
  const COMMUNITY_MEDIA_LIMIT=2.5*1024*1024;
  const communityComposerFiles=new WeakMap();
  const communityMediaSource=(item)=>item?.mediaId?`${REALTIME_URL}/api/community?media=${encodeURIComponent(item.mediaId)}`:item?.id&&item?.type?`${REALTIME_URL}/api/community?media=${encodeURIComponent(item.id)}`:item?.mediaUrl||"";
  const communityFileData=(file)=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||"").split(",")[1]||"");reader.onerror=()=>reject(new Error(`Không thể đọc ${file.name}.`));reader.readAsDataURL(file);});
  const communityUploadMedia=async(file,requestedType="")=>{const supported=/^(image|video|audio)\//.test(file.type)||["application/pdf","application/zip","application/x-zip-compressed","application/json","text/plain","text/csv","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.ms-excel","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"].includes(file.type);if(!supported)throw new Error(`${file.name} chưa thuộc định dạng được hỗ trợ.`);if(file.size>COMMUNITY_MEDIA_LIMIT)throw new Error(`${file.name} vượt 2,5 MB. Hãy nén tệp hoặc dùng liên kết HTTPS.`);return communityApi({method:"POST",body:{action:"media:upload",filename:file.name,mimeType:file.type,requestedType,data:await communityFileData(file)}});};
  const communityRenderComposerFiles=(form,files=[])=>{const fields=form.querySelector("[data-community-media-fields]");if(!fields)return;const previous=communityComposerFiles.get(form);(previous?.urls||[]).forEach((url)=>URL.revokeObjectURL(url));const urls=files.map((file)=>URL.createObjectURL(file));communityComposerFiles.set(form,{files,urls});let preview=fields.querySelector("[data-community-file-preview]");if(!preview){preview=document.createElement("div");preview.className="community-file-preview";preview.dataset.communityFilePreview="";fields.append(preview);}preview.hidden=!files.length;preview.innerHTML=files.map((file,index)=>`<figure>${file.type.startsWith("video/")?`<video src="${escapeHtml(urls[index])}" muted playsinline></video>`:`<img src="${escapeHtml(urls[index])}" alt="Xem trước ${index+1}">`}<figcaption><strong>${escapeHtml(file.name)}</strong><small>${(file.size/1024/1024).toFixed(2)} MB</small></figcaption></figure>`).join("")+(files.length?'<button type="button" data-community-remove-media aria-label="Bỏ tệp đã chọn">×</button>':"");};
  const communityDialog=({title="HH Social",message="",fields=[],actions=[{id:"cancel",label:"Hủy"},{id:"confirm",label:"Xác nhận",primary:true}]})=>new Promise((resolve)=>{document.querySelector("[data-hh-community-dialog]")?.remove();const dialog=document.createElement("dialog");dialog.className="hh-community-dialog";dialog.dataset.hhCommunityDialog="";dialog.innerHTML=`<section><header><div><span>HH SOCIAL</span><h5>${escapeHtml(title)}</h5></div><button type="button" data-dialog-close aria-label="Đóng">×</button></header>${message?`<p>${escapeHtml(message)}</p>`:""}<div class="hh-dialog-fields">${fields.map((field)=>`<label><span>${escapeHtml(field.label||"")}</span>${field.type==="textarea"?`<textarea name="${escapeHtml(field.name)}" rows="4" placeholder="${escapeHtml(field.placeholder||"")}">${escapeHtml(field.value||"")}</textarea>`:`<input name="${escapeHtml(field.name)}" type="${escapeHtml(field.type||"text")}" ${field.type==="file"?`accept="${escapeHtml(field.accept||"image/*,video/*")}"`:""} value="${field.type==="file"?"":escapeHtml(field.value||"")}" placeholder="${escapeHtml(field.placeholder||"")}">`}</label>`).join("")}</div><footer>${actions.map((action)=>`<button type="button" class="${action.primary?"primary":""} ${action.danger?"danger":""}" data-dialog-action="${escapeHtml(action.id)}">${escapeHtml(action.label)}</button>`).join("")}</footer></section>`;document.body.append(dialog);const finish=(action)=>{const named=[...dialog.querySelectorAll("[name]")];const values=Object.fromEntries(named.filter((field)=>field.type!=="file").map((field)=>[field.name,field.value.trim()]));const files=Object.fromEntries(named.filter((field)=>field.type==="file").map((field)=>[field.name,field.files?.[0]||null]));dialog.close();dialog.remove();resolve({action,values,files});};dialog.addEventListener("cancel",(event)=>{event.preventDefault();finish("cancel");},{once:true});dialog.addEventListener("click",(event)=>{if(event.target===dialog||event.target.closest("[data-dialog-close]"))finish("cancel");const button=event.target.closest("[data-dialog-action]");if(button)finish(button.dataset.dialogAction);});dialog.showModal();setTimeout(()=>dialog.querySelector("input,textarea,button")?.focus(),40);});
  const communityTime=(value)=>{const date=new Date(value);if(Number.isNaN(date.getTime()))return value||"Vừa xong";const seconds=Math.max(1,Math.floor((Date.now()-date.getTime())/1000));if(seconds<60)return "Vừa xong";if(seconds<3600)return `${Math.floor(seconds/60)} phút`;if(seconds<86400)return `${Math.floor(seconds/3600)} giờ`;return date.toLocaleDateString("vi-VN");};
  const communityReactionMeta={like:["Thích","👍"],love:["Yêu thích","❤"],care:["Thương thương","🤗"],haha:["Haha","😆"],wow:["Wow","😮"],sad:["Buồn","😢"],angry:["Phẫn nộ","😡"]};
  const communityStoryMarkup=(story)=>{const source=communityMediaSource(story);return `<button class="community-story interactive" type="button" data-story-id="${escapeHtml(story.id)}" data-story-content="${escapeHtml(story.content||"")}" data-story-media="${escapeHtml(source)}">${source?(story.mediaType==="video"?`<video src="${escapeHtml(source)}" muted playsinline preload="metadata"></video>`:`<img src="${escapeHtml(source)}" alt="" loading="lazy">`):""}<span>${communityInitials(story.author?.name)}</span><strong>${escapeHtml(story.author?.name||"Thành viên HH")}</strong><small>${communityTime(story.createdAt)}</small></button>`;};
  const communitySuggestionMarkup=(user)=>`<article><span>${communityInitials(user.name)}</span><div><strong>${escapeHtml(user.name)}</strong><small>Thành viên HH · Có thể bạn biết</small></div><button class="interactive ${user.following?"active":""}" type="button" data-community-follow="${escapeHtml(user.id)}">${user.following?"Đang theo dõi":"Theo dõi"}</button></article>`;
  const communityPostMarkup=(post)=>{const author=typeof post.author==="string"?{name:post.author}:post.author||{};const comments=post.comments||[];const reaction=communityReactionMeta[post.viewerReaction]||communityReactionMeta.like;const attachments=(post.media||[]).map((item)=>({...item,url:communityMediaSource(item)}));if(!attachments.length&&post.mediaUrl)attachments.push({type:post.mediaType||"image",url:post.mediaUrl});const media=attachments.length?`<div class="community-media-grid community-media-grid--${Math.min(attachments.length,4)}">${attachments.map((item,index)=>item.type==="video"?`<video class="community-media" controls playsinline preload="metadata" src="${escapeHtml(item.url)}" aria-label="Video ${index+1}"></video>`:`<img class="community-media" src="${escapeHtml(item.url)}" alt="Ảnh bài viết ${index+1}" loading="lazy">`).join("")}</div>`:"";return `<article class="community-post ${post.pinned?"is-pinned":""}" id="community-post-${escapeHtml(post.id)}" data-post-id="${escapeHtml(post.id)}"><header><span class="community-avatar">${author.avatar?`<img src="${escapeHtml(author.avatar)}" alt="">`:communityInitials(author.name)}</span><div><strong>${escapeHtml(author.name||"Thành viên HH")}${post.pinned?` <em>Đã ghim</em>`:""}</strong><small>${escapeHtml(communityTime(post.createdAt||post.time))} · ${post.privacy==="private"?"Riêng tư":post.privacy==="followers"?"Người theo dõi":"Công khai"} · #${escapeHtml(post.topic||post.category||"Thông báo")}</small></div><button class="community-icon-button interactive" type="button" aria-label="Tùy chọn bài viết" data-post-more="${escapeHtml(post.id)}">•••</button></header>${post.content?`<p>${escapeHtml(post.content).replace(/\n/g,"<br>")}</p>`:""}${media}<div class="post-social-proof"><span>${post.reactionCount||post.likes||0} lượt bày tỏ cảm xúc</span><span>${comments.length} bình luận · ${post.shares||0} lượt chia sẻ</span></div><div class="post-actions"><div class="reaction-wrap"><button class="interactive ${post.viewerReaction||post.liked?"active":""}" type="button" data-post-react="${escapeHtml(post.id)}" data-current-reaction="${escapeHtml(post.viewerReaction||"")}"><span>${reaction[1]}</span>${post.viewerReaction?reaction[0]:"Thích"}</button><div class="reaction-picker">${Object.entries(communityReactionMeta).map(([type,[label,icon]])=>`<button type="button" title="${label}" data-post-reaction="${escapeHtml(post.id)}" data-reaction-type="${type}">${icon}</button>`).join("")}</div></div><button class="interactive" type="button" data-post-comment-toggle="${escapeHtml(post.id)}">Bình luận</button><button class="interactive" type="button" data-post-share="${escapeHtml(post.id)}">Chia sẻ</button><button class="interactive ${post.saved?"active":""}" type="button" data-post-save="${escapeHtml(post.id)}">${post.saved?"Đã lưu":"Lưu"}</button></div><div class="post-comments" data-post-comments="${escapeHtml(post.id)}">${comments.map((comment)=>{const person=typeof comment.author==="string"?{name:comment.author}:comment.author||{name:"Thành viên"};return `<article class="community-comment"><span>${communityInitials(person.name)}</span><div><strong>${escapeHtml(person.name||"Thành viên")}</strong><p>${escapeHtml(comment.text||comment)}</p><small>${communityTime(comment.createdAt)} · <button type="button" data-comment-reply="${escapeHtml(comment.id||"")}">Trả lời</button></small></div></article>`;}).join("")}<form data-comment-form="${escapeHtml(post.id)}"><span>${communityInitials(communityViewerName())}</span><input placeholder="Viết bình luận công khai..."><button class="interactive" type="submit">Gửi</button></form></div></article>`;};
  const communityCenterMarkup=()=>{const state=ensureCommunityState();const posts=state.remotePosts||state.posts||communityDefaults();let auth={};try{auth=JSON.parse(localStorage.getItem("hh-auth-user")||"{}");}catch{}const name=auth.name||"Thành viên HH";return `<section class="community-center-app" data-community-center><header class="community-hero"><div><p class="section-kicker">HH Social</p><h4>Cộng đồng HH</h4><span>Kết nối bạn bè, chia sẻ khoảnh khắc và cùng phát triển hệ sinh thái HH.</span></div><div class="community-hero-actions"><label class="community-search"><span>⌕</span><input type="search" data-community-search placeholder="Tìm bài viết, chủ đề..."></label><a class="button primary interactive" href="#community">Mở Messenger HH</a></div></header><div class="community-layout"><aside class="community-nav"><section class="community-profile-card"><span class="community-avatar">${auth.avatar?`<img src="${escapeHtml(auth.avatar)}" alt="">`:communityInitials(name)}</span><div><strong>${escapeHtml(name)}</strong><small>${auth.email?"Tài khoản đã xác minh":"Đăng nhập để đăng bài"}</small></div></section>${[["all","Bảng tin"],["following","Đang theo dõi"],["popular","Phổ biến"],["saved","Đã lưu"]].map(([id,label],index)=>`<button class="interactive ${index===0?"active":""}" type="button" data-community-filter="${id}">${label}</button>`).join("")}<section><strong>Lối tắt</strong><button class="interactive" type="button" data-community-view="friends">Bạn bè</button><button class="interactive" type="button" data-community-view="groups">Nhóm của bạn</button><button class="interactive" type="button" data-community-view="events">Sự kiện</button><button class="interactive" type="button" data-community-view="memories">Kỷ niệm</button></section><section><strong>Chủ đề</strong>${["Thông báo","AI & Công nghệ","Website","Âm nhạc","Góp ý","Đời sống"].map((topic)=>`<button class="interactive" type="button" data-community-topic="${topic}"># ${topic}</button>`).join("")}</section><div class="community-online"><i></i><strong>Chat đang hoạt động</strong><span>Trò chuyện trực tiếp bằng Socket.io</span><a href="#community">Mở cuộc trò chuyện</a></div></aside><main class="community-feed"><section class="community-stories"><button class="community-story story-create interactive" type="button" data-story-create><span>＋</span><strong>Tạo tin</strong></button>${[["Nhhoang","HH"],["AI Creator","AI"],["Music Studio","MS"],["Neon Team","NT"]].map(([story,initials],index)=>`<button class="community-story interactive" type="button" data-story="${index}"><span>${initials}</span><strong>${story}</strong></button>`).join("")}</section><form class="community-composer" data-community-form><div><span class="community-avatar">${communityInitials(name)}</span><textarea rows="2" data-community-input placeholder="${escapeHtml(name)}, bạn đang nghĩ gì?"></textarea></div><div class="composer-media" data-community-media-fields hidden><input type="url" data-community-media placeholder="Dán liên kết HTTPS của ảnh hoặc video"><select data-community-media-type><option value="image">Ảnh</option><option value="video">Video</option></select></div><footer><div><button class="interactive" type="button" data-community-add-media>Ảnh / Video</button><button class="interactive" type="button" data-community-feeling>Cảm xúc</button><button class="interactive" type="button" data-community-checkin>Check in</button></div><label><span>Đối tượng</span><select data-community-privacy><option value="public">Công khai</option><option value="followers">Người theo dõi</option><option value="private">Chỉ mình tôi</option></select></label><label><span>Chủ đề</span><select data-community-category>${["Góp ý","AI & Công nghệ","Website","Âm nhạc","Đời sống"].map((item)=>`<option>${item}</option>`).join("")}</select></label><button class="button primary interactive" type="submit">Đăng</button></footer></form><div class="community-feed-status" data-community-status>${REALTIME_URL?"Đang đồng bộ bảng tin...":"Chế độ ngoại tuyến"}</div><div data-community-posts>${posts.map(communityPostMarkup).join("")}</div></main><aside class="community-side"><section><header><span>Được tài trợ</span></header><div class="community-sponsored"><b>HH Creator Studio</b><p>Bộ công cụ sáng tạo dành cho cộng đồng HH.</p><button class="interactive" type="button" data-community-view="creator">Khám phá</button></div></section><section><header><span>Gợi ý kết nối</span><button class="interactive" type="button" data-community-view="friends">Xem tất cả</button></header>${[["Nhhoang",980],["HH Creator",720],["Neon Member",540]].map((user)=>`<article><span>${communityInitials(user[0])}</span><div><strong>${user[0]}</strong><small>${user[1]} XP · 3 bạn chung</small></div><button class="interactive" type="button" data-community-follow="${user[0]}">Theo dõi</button></article>`).join("")}</section><section><header><span>Liên hệ</span><i class="community-presence"></i></header>${["HH Team","AI Creator","Music Studio","Neon Member"].map((user)=>`<button class="community-contact interactive" type="button" data-community-contact="${user}"><span>${communityInitials(user)}<i></i></span><strong>${user}</strong></button>`).join("")}</section><section class="community-guidelines"><strong>Cộng đồng an toàn</strong><p>Tôn trọng quyền riêng tư, không spam và chỉ chia sẻ nội dung bạn có quyền sử dụng.</p></section></aside></div></section>`;};

  const userDashboardMarkup=()=>{let user={};try{user=JSON.parse(localStorage.getItem("hh-auth-user")||"{}");}catch{}let state={};try{state=JSON.parse(localStorage.getItem("hh-user-dashboard")||"{}");}catch{}const name=state.nickname||user.name||"Thành viên HH";const initials=name.split(/\s+/).slice(-2).map((part)=>part[0]).join("").toUpperCase();return `<section class="user-dashboard-app" data-user-dashboard><header class="user-cover"><div class="user-avatar" data-user-avatar>${state.avatar?`<img src="${escapeHtml(state.avatar)}" alt="Avatar">`:initials}</div><div><p class="section-kicker">User Dashboard 09</p><h4>${escapeHtml(name)}</h4><span>${escapeHtml(user.email||"Tài khoản thành viên")}</span></div><button class="interactive" type="button" data-user-edit>Chỉnh sửa hồ sơ</button></header><div class="user-stat-row"><span><b>${Object.keys((readProjectState().favorites)||{}).length}</b>Đã lưu</span><span><b>${JSON.parse(localStorage.getItem("hh-module-favorites")||"[]").length}</b>Yêu thích</span><span><b>${(readWikiState().articles||[]).filter((item)=>item.bookmark).length}</b>Bookmark</span><span><b>${state.xp||120}</b>XP</span></div><div class="user-dashboard-layout"><aside class="user-menu">${[["profile","Hồ sơ"],["saved","Đã lưu"],["activity","Hoạt động"],["notifications","Thông báo"],["settings","Cài đặt"]].map(([id,label],index)=>`<button class="interactive ${index===0?"active":""}" type="button" data-user-tab="${id}">${label}</button>`).join("")}<button class="interactive danger" type="button" data-user-export>Xuất dữ liệu cá nhân</button></aside><main class="user-content"><section class="user-pane active" data-user-pane="profile"><div class="user-pane-head"><div><span>Thông tin công khai</span><h5>Hồ sơ cá nhân</h5></div><label class="button ghost interactive">Đổi avatar<input type="file" accept="image/*" data-user-avatar-upload></label></div><div class="user-form-grid"><label>Biệt danh<input data-user-nickname value="${escapeHtml(name)}"></label><label>Email<input value="${escapeHtml(user.email||"")}" disabled></label><label>Giới thiệu<textarea rows="4" data-user-bio>${escapeHtml(state.bio||"")}</textarea></label><label>Website<input data-user-website value="${escapeHtml(state.website||"")}" placeholder="https://..."></label></div><button class="button primary interactive" type="button" data-user-save>Lưu hồ sơ</button></section><section class="user-pane" data-user-pane="saved"><h5>Nội dung đã lưu</h5><div class="user-saved-grid"><article><span>Wiki</span><strong>Bookmark kiến thức</strong><p>${(readWikiState().articles||[]).filter((item)=>item.bookmark).length} bài đã lưu</p></article><article><span>Media</span><strong>Media yêu thích</strong><p>${(readMediaState().items||[]).filter((item)=>item.favorite).length} mục</p></article><article><span>Modules</span><strong>Ứng dụng yêu thích</strong><p>${JSON.parse(localStorage.getItem("hh-module-favorites")||"[]").length} module</p></article></div></section><section class="user-pane" data-user-pane="activity"><h5>Hoạt động gần đây</h5><div class="user-activity-list">${[...(readProjectState().activity||[]),...(readMediaState().activity||[])].slice(0,10).map((item)=>`<p><i></i>${escapeHtml(item)}</p>`).join("")||"<p>Chưa có hoạt động.</p>"}</div></section><section class="user-pane" data-user-pane="notifications"><h5>Trung tâm thông báo</h5>${["Cập nhật dự án","Tin nhắn cộng đồng","Bản phát hành mới","Nhắc lịch học"].map((item,index)=>`<label class="user-toggle"><span>${item}</span><input type="checkbox" data-user-notification="${index}" ${state.notifications?.[index]!==false?"checked":""}><i></i></label>`).join("")}</section><section class="user-pane" data-user-pane="settings"><h5>Cài đặt trải nghiệm</h5><label class="user-toggle"><span>Hiệu ứng neon mạnh</span><input type="checkbox" data-user-setting="neon" ${state.settings?.neon!==false?"checked":""}><i></i></label><label class="user-toggle"><span>Âm thanh click</span><input type="checkbox" data-user-setting="sound" ${state.settings?.sound!==false?"checked":""}><i></i></label><label class="user-toggle"><span>Animation khi cuộn</span><input type="checkbox" data-user-setting="motion" ${state.settings?.motion!==false?"checked":""}><i></i></label></section></main></div></section>`;};

  const adminPanelMarkup = () => `<section class="admin-panel-app" data-admin-panel><header class="admin-hero"><div><p class="section-kicker">Admin Panel 10</p><h4>Trung tâm quản trị hệ thống</h4><span>Dữ liệu thật từ MongoDB, chỉ mở cho email chủ sở hữu.</span></div><div class="admin-security"><i></i><strong data-admin-access>Đang xác minh quyền</strong><span>Owner-only access</span></div></header><div class="admin-toolbar"><div class="admin-tabs">${[["dashboard","Dashboard"],["users","Tài khoản"],["content","Nội dung"],["analytics","Analytics"],["logs","Logs"],["database","Database"],["backup","Backup"]].map(([id,label],index)=>`<button class="interactive ${index===0?"active":""}" type="button" data-admin-tab="${id}">${label}</button>`).join("")}</div><button class="button primary interactive" type="button" data-admin-refresh>Làm mới dữ liệu</button></div><div class="admin-status" data-admin-status>Đang kết nối backend an toàn...</div><div class="admin-pane active" data-admin-pane="dashboard"><div class="admin-metrics" data-admin-metrics>${["Users","Module records","Actions","Events"].map((label)=>`<article><span>${label}</span><strong>--</strong><small>MongoDB</small></article>`).join("")}</div><div class="admin-dashboard-grid"><section><header><strong>Người đang hoạt động</strong><span>2 phút gần nhất</span></header><div data-admin-visitors><p>Đang tải danh sách...</p></div></section><section><header><strong>Hoạt động hệ thống</strong><span>Realtime</span></header><div data-admin-events><p>Đang tải logs...</p></div></section><section><header><strong>Trạng thái dịch vụ</strong><span>Monitor</span></header>${["GitHub Pages","Vercel API","MongoDB Atlas","Realtime Chat"].map((service)=>`<p class="admin-service"><i></i><span>${service}</span><b>Đang kiểm tra</b></p>`).join("")}</section></div></div><div class="admin-pane" data-admin-pane="users"><div class="admin-users-toolbar"><label><span>Tìm tài khoản</span><input type="search" data-admin-user-search placeholder="Tên, email hoặc phương thức đăng nhập"></label><div><span data-admin-user-total>0 tài khoản</span><span data-admin-user-online>0 online</span><span data-admin-user-updated>Chưa đồng bộ</span></div></div><div class="admin-users-table-wrap"><table class="admin-users-table"><thead><tr><th>Tài khoản</th><th>Đăng nhập bằng</th><th>Quyền dữ liệu</th><th>Đăng ký</th><th>Đăng nhập cuối</th><th>Trạng thái</th></tr></thead><tbody data-admin-users><tr><td colspan="6">Đang tải danh sách tài khoản...</td></tr></tbody></table></div><p class="admin-privacy-note">Mật khẩu và mã băm không bao giờ được API hoặc Admin Panel trả về.</p></div>${["content","analytics","logs","database","backup"].map((id)=>`<div class="admin-pane" data-admin-pane="${id}"><div class="admin-placeholder"><span>${id.toUpperCase()}</span><strong>${id==="backup"?"Sao lưu cấu hình cá nhân":"Dữ liệu quản trị được bảo vệ"}</strong><p>${id==="backup"?"Xuất toàn bộ localStorage của website thành JSON để lưu trữ hoặc phục hồi.":"Tải dữ liệu thật để xem thống kê đã được chủ sở hữu cho phép."}</p>${id==="backup"?'<button class="button primary interactive" type="button" data-admin-backup>Tạo file backup</button>':""}</div></div>`).join("")}</section>`;

  const aiAutomationMarkup=()=>`<section class="automation-app" data-automation><header class="suite-hero"><div><p class="section-kicker">AI Automation 11</p><h4>Dây chuyền nội dung AI</h4><span>Tạo title, mô tả, tags, bản dịch, tóm tắt, voice prompt và thumbnail prompt chỉ trong một lần chạy.</span></div><div class="suite-badge"><i></i><strong>7 tác vụ</strong><span>Local-first pipeline</span></div></header><div class="automation-layout"><aside class="automation-steps"><strong>Pipeline</strong>${[["title","Auto Title"],["description","Auto Description"],["tags","Auto Tags"],["translation","Auto Translation"],["summary","Auto Summary"],["voice","Auto Voice"],["thumbnail","Auto Thumbnail"]].map(([id,label],index)=>`<label><span>${index+1}</span><input type="checkbox" data-auto-step="${id}" checked><i></i><b>${label}</b></label>`).join("")}</aside><main class="automation-workspace"><div class="suite-form-grid"><label>Chủ đề / nội dung<textarea rows="7" data-auto-input placeholder="Dán nội dung hoặc mô tả video..."></textarea></label><label>Nền tảng<select data-auto-platform><option>YouTube</option><option>TikTok</option><option>Facebook</option><option>Website</option></select></label><label>Ngôn ngữ<select data-auto-language><option>Tiếng Việt</option><option>English</option></select></label><label>Phong cách<select data-auto-style><option>Cảm xúc</option><option>Chuyên nghiệp</option><option>Thân thiện</option><option>Kịch tính</option></select></label></div><div class="suite-actions"><button class="button primary interactive" type="button" data-auto-run>Chạy toàn bộ</button><button class="button ghost interactive" type="button" data-auto-clear>Xóa</button><button class="button ghost interactive" type="button" data-auto-export>Xuất kết quả</button></div><div class="automation-progress"><i data-auto-progress></i><span data-auto-status>Sẵn sàng chạy workflow</span></div></main><aside class="automation-results"><header><strong>Kết quả</strong><button class="interactive" type="button" data-auto-copy>Sao chép</button></header><pre data-auto-output>Chọn các bước và nhập nội dung để bắt đầu.</pre></aside></div></section>`;

  const creatorStudioMarkup=()=>`<section class="creator-app" data-creator><header class="suite-hero"><div><p class="section-kicker">Creator Studio 12</p><h4>Xưởng sản xuất nội dung</h4><span>Ý tưởng, tiêu đề, SEO score, kịch bản, hashtag và thumbnail trong một quy trình.</span></div><div class="creator-score"><strong data-creator-score>0</strong><span>SEO Score</span></div></header><div class="creator-layout"><aside class="creator-nav">${[["idea","Ý tưởng"],["script","Kịch bản"],["seo","SEO"],["thumbnail","Thumbnail"],["hashtags","Hashtags"]].map(([id,label],index)=>`<button class="interactive ${index===0?"active":""}" type="button" data-creator-tab="${id}">${label}</button>`).join("")}<section><strong>Checklist xuất bản</strong>${["Hook rõ ràng","Tiêu đề dưới 70 ký tự","Có từ khóa chính","Thumbnail dễ đọc","CTA tự nhiên"].map((item)=>`<label><input type="checkbox" data-creator-check>${item}</label>`).join("")}</section></aside><main class="creator-workspace"><label>Chủ đề chính<input data-creator-topic placeholder="Ví dụ: Câu chuyện gia đình tuổi 40+"></label><div class="creator-fields"><label>Nền tảng<select data-creator-platform><option>YouTube</option><option>TikTok</option><option>Facebook Reels</option></select></label><label>Độ dài<select data-creator-length><option>8-12 phút</option><option>3-5 phút</option><option>60 giây</option></select></label><label>Đối tượng<input data-creator-audience value="Người xem 40-65 tuổi"></label><label>Tone<select data-creator-tone><option>Cảm xúc</option><option>Kịch tính</option><option>Truyền cảm hứng</option></select></label></div><button class="button primary interactive" type="button" data-creator-generate>Tạo bộ nội dung</button><div class="creator-output-tabs"><button class="interactive active" type="button" data-creator-output-tab="title">Tiêu đề</button><button class="interactive" type="button" data-creator-output-tab="script">Kịch bản</button><button class="interactive" type="button" data-creator-output-tab="seo">SEO</button><button class="interactive" type="button" data-creator-output-tab="thumbnail">Thumbnail</button></div><pre data-creator-output>Nhập chủ đề để tạo bộ nội dung.</pre></main><aside class="creator-inspector"><div class="thumbnail-canvas" data-thumbnail-preview><span>HH</span><strong>THUMBNAIL PREVIEW</strong><small>Chủ đề sẽ hiển thị tại đây</small></div><div class="creator-keywords"><strong>Từ khóa & hashtag</strong><div data-creator-tags><span>#Nhhoang</span><span>#CreatorStudio</span></div></div><button class="button ghost interactive" type="button" data-creator-export>Xuất TXT</button></aside></div></section>`;

  const analyticsMarkup=()=>{const nav=performance.getEntriesByType?.("navigation")?.[0];const load=Math.round(nav?.duration||0);const visits=Number(localStorage.getItem("hh-local-visits")||0)+1;localStorage.setItem("hh-local-visits",visits);return `<section class="analytics-app" data-analytics><header class="suite-hero"><div><p class="section-kicker">Analytics 13</p><h4>Phân tích hoạt động website</h4><span>Traffic cục bộ, thiết bị, trình duyệt, hiệu suất, downloads và AI usage.</span></div><button class="button primary interactive" type="button" data-analytics-refresh>Làm mới dữ liệu</button></header><div class="analytics-metrics"><article><span>Lượt mở thiết bị này</span><strong>${visits}</strong><small>localStorage</small></article><article><span>Thời gian tải</span><strong>${load} ms</strong><small>Navigation API</small></article><article><span>Màn hình</span><strong>${window.innerWidth}×${window.innerHeight}</strong><small>Viewport hiện tại</small></article><article><span>Modules dùng</span><strong>${Object.keys(JSON.parse(localStorage.getItem("hh-super-platform-state")||"{}")).length}</strong><small>Local activity</small></article></div><div class="analytics-grid"><section><header><strong>Hoạt động 7 ngày</strong><span>Thiết bị này</span></header><div class="analytics-bars">${[42,58,51,76,69,88,visits%100].map((value,index)=>`<i style="--bar:${Math.max(12,value)}%"><b>${["T2","T3","T4","T5","T6","T7","CN"][index]}</b></i>`).join("")}</div></section><section><header><strong>Thiết bị & trình duyệt</strong></header><div class="analytics-device"><span><b>Trình duyệt</b>${escapeHtml(navigator.userAgent.includes("Chrome")?"Chrome / Chromium":"Web Browser")}</span><span><b>Hệ điều hành</b>${escapeHtml(navigator.platform||"Không xác định")}</span><span><b>Ngôn ngữ</b>${escapeHtml(navigator.language||"vi-VN")}</span><span><b>Online</b>${navigator.onLine?"Đang kết nối":"Ngoại tuyến"}</span></div></section><section><header><strong>Usage theo module</strong></header><div class="analytics-rings"><span style="--ring:82%"><b>82%</b>AI</span><span style="--ring:68%"><b>68%</b>Media</span><span style="--ring:54%"><b>54%</b>Wiki</span></div></section><section><header><strong>Sự kiện gần đây</strong></header><div class="analytics-events">${[...(readProjectState().activity||[]),...(readMediaState().activity||[])].slice(0,8).map((item)=>`<p>${escapeHtml(item)}</p>`).join("")||"<p>Chưa có dữ liệu hoạt động.</p>"}</div></section></div></section>`;};

  const storeMarkup=()=>`<section class="store-app" data-store><header class="suite-hero"><div><p class="section-kicker">Store 14</p><h4>Cửa hàng sản phẩm số HH</h4><span>Tool, source code, membership, giỏ hàng và đơn hàng MongoDB.</span></div><button class="store-cart-button interactive" type="button" data-store-cart>Giỏ hàng <b data-cart-count>0</b></button></header><div class="store-toolbar"><input type="search" data-store-search placeholder="Tìm sản phẩm..."><div>${["Tất cả","Tool","Source","Membership"].map((item,index)=>`<button class="interactive ${index===0?"active":""}" type="button" data-store-filter="${item.toLowerCase()}">${item}</button>`).join("")}</div></div><div class="store-layout"><main class="product-grid" data-store-products><p>Đang tải sản phẩm từ API...</p></main><aside class="cart-panel" data-cart-panel><header><div><span>Giỏ hàng</span><strong>Đơn của bạn</strong></div><button class="interactive" type="button" data-cart-clear>Dọn</button></header><div data-cart-items><p>Chưa có sản phẩm.</p></div><div class="cart-total"><span>Tổng cộng</span><strong data-cart-total>0 ₫</strong></div><div class="checkout-form"><input data-checkout-name placeholder="Họ tên"><input data-checkout-email type="email" placeholder="Email"><input data-checkout-phone placeholder="Số điện thoại"><button class="button primary interactive" type="button" data-checkout>Đặt hàng</button><small data-checkout-status>Thanh toán online chưa kích hoạt; đơn sẽ ở trạng thái chờ.</small></div></aside></div></section>`;

  const cloudStorageMarkup=()=>`<section class="cloud-app" data-cloud><header class="suite-hero"><div><p class="section-kicker">Cloud Storage 15</p><h4>Kho dữ liệu cá nhân</h4><span>Upload file nhỏ, metadata MongoDB, preview, thư mục, chia sẻ và file gần đây.</span></div><div class="suite-badge"><i></i><strong data-cloud-status>Đang kết nối</strong><span>Tài khoản riêng tư</span></div></header><div class="cloud-toolbar"><label class="button primary interactive">Upload file<input type="file" data-cloud-upload multiple></label><button class="button ghost interactive" type="button" data-cloud-new-text>+ File văn bản</button><button class="button ghost interactive" type="button" data-cloud-refresh>Làm mới</button><input type="search" data-cloud-search placeholder="Tìm file..."></div><div class="cloud-layout"><aside class="cloud-nav"><button class="interactive active" type="button" data-cloud-filter="all">Tất cả file</button><button class="interactive" type="button" data-cloud-filter="recent">Gần đây</button><button class="interactive" type="button" data-cloud-filter="text">Văn bản</button><section><strong>Thư mục</strong><button class="interactive" type="button">▤ Dự án</button><button class="interactive" type="button">▤ Tài liệu</button><button class="interactive" type="button">▤ Media</button></section><div class="cloud-quota"><span>Dung lượng metadata</span><i><b style="width:12%"></b></i><small>Giới hạn 50 KB mỗi file</small></div></aside><main class="cloud-files"><div class="cloud-file-head"><span>Tên</span><span>Loại</span><span>Kích thước</span><span>Ngày tạo</span><span></span></div><div data-cloud-files><p>Đang tải dữ liệu của bạn...</p></div></main><aside class="cloud-preview"><header><strong>Preview</strong><button class="interactive" type="button" data-cloud-close>×</button></header><pre data-cloud-preview>Chọn một file để xem metadata.</pre><button class="button ghost interactive" type="button" data-cloud-export-list>Xuất danh sách</button></aside></div></section>`;

  const notificationCenterMarkup=()=>{let state={};try{state=JSON.parse(localStorage.getItem("hh-notification-center")||"{}");}catch{}const inbox=state.inbox||[{title:"Chào mừng đến HH Platform",message:"Các trung tâm 01-15 đã sẵn sàng để sử dụng.",time:"Hôm nay",read:false,type:"system"},{title:"Media Center v22",message:"Thư viện media đã được nâng cấp.",time:"Gần đây",read:true,type:"update"}];return `<section class="notification-app" data-notification><header class="suite-hero"><div><p class="section-kicker">Notification Center 16</p><h4>Thông báo đa kênh</h4><span>Email, Push, In-app, Discord và Telegram với tùy chọn theo tài khoản.</span></div><button class="button primary interactive" type="button" data-notification-enable>Cho phép thông báo trình duyệt</button></header><div class="notification-layout"><aside class="notification-nav">${[["all","Tất cả"],["unread","Chưa đọc"],["system","Hệ thống"],["update","Cập nhật"]].map(([id,label],index)=>`<button class="interactive ${index===0?"active":""}" type="button" data-notification-filter="${id}">${label}<b>${id==="unread"?inbox.filter((item)=>!item.read).length:""}</b></button>`).join("")}<section><strong>Kênh đã cấu hình</strong><span><i></i>In-app</span><span><i></i>Email</span><span><i></i>Push</span></section></aside><main class="notification-inbox"><header><div><span>Inbox</span><strong data-notification-count>${inbox.filter((item)=>!item.read).length} chưa đọc</strong></div><button class="interactive" type="button" data-notification-read-all>Đánh dấu đã đọc</button></header><div data-notification-list>${inbox.map((item,index)=>`<article class="${item.read?"read":""}" data-notification-item="${index}" data-notification-type="${item.type}"><i></i><div><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.message)}</p><small>${escapeHtml(item.time)}</small></div><button class="interactive" type="button" data-notification-read="${index}">${item.read?"✓":"Đọc"}</button></article>`).join("")}</div></main><aside class="notification-settings"><header><span>Kết nối kênh</span><strong>Preferences</strong></header><label>Kênh<select data-notification-channel><option value="email">Email</option><option value="push">Push Browser</option><option value="discord">Discord webhook</option><option value="telegram">Telegram chat</option><option value="in-app">In-app</option></select></label><label>Địa chỉ nhận<input data-notification-target placeholder="Email, webhook hoặc chat ID"></label>${["Cập nhật dự án","Tin nhắn cộng đồng","Sản phẩm mới","Cảnh báo bảo mật"].map((item,index)=>`<label class="notification-check"><input type="checkbox" data-notification-pref="${index}" checked>${item}</label>`).join("")}<button class="button primary interactive" type="button" data-notification-subscribe>Lưu đăng ký</button><p data-notification-status>Provider bên ngoài cần key riêng để gửi thật.</p></aside></div></section>`;};

  const apiCenterMarkup=()=>{const endpoints=[{method:"GET",path:"/api/auth/me",name:"Phiên người dùng"},{method:"GET",path:"/api/store/products",name:"Sản phẩm"},{method:"GET",path:"/api/storage/files",name:"Cloud files"},{method:"GET",path:"/api/platform/summary",name:"Admin summary"},{method:"POST",path:"/api/notifications/subscribe",name:"Đăng ký thông báo"},{method:"POST",path:"/api/store/orders",name:"Tạo đơn hàng"},{method:"GET",path:"/api/search/google?health=1",name:"Search Gateway"},{method:"GET",path:"/api/search/youtube?q=music",name:"YouTube Search"},{method:"GET",path:"/api/search/google?q=AI",name:"Google Search"}];return `<section class="api-center-app" data-api-center><header class="suite-hero"><div><p class="section-kicker">API Center 17</p><h4>API Docs & Playground</h4><span>Tài liệu endpoint, request builder, response viewer, ví dụ và trạng thái backend.</span></div><div class="suite-badge"><i></i><strong>${endpoints.length} endpoints</strong><span>Vercel Serverless</span></div></header><div class="api-layout"><aside class="api-sidebar"><label>Tìm endpoint<input type="search" data-api-search placeholder="auth, store, files..."></label><div data-api-list>${endpoints.map((item,index)=>`<button class="interactive ${index===0?"active":""}" type="button" data-api-open="${index}" data-api-search-text="${`${item.name} ${item.path}`.toLowerCase()}"><b class="${item.method.toLowerCase()}">${item.method}</b><span>${escapeHtml(item.name)}</span><small>${item.path}</small></button>`).join("")}</div></aside><main class="api-playground"><div class="api-request-line"><select data-api-method><option>GET</option><option>POST</option></select><input data-api-path value="/api/auth/me"><button class="button primary interactive" type="button" data-api-send>Gửi request</button></div><div class="api-tabs"><button class="interactive active" type="button">Body JSON</button><button class="interactive" type="button">Headers</button><button class="interactive" type="button">Examples</button></div><textarea data-api-body rows="12" spellcheck="false">{}</textarea><div class="api-response-head"><strong>Response</strong><span data-api-timing>Chưa gửi</span></div><pre data-api-response>Chọn endpoint và gửi request để xem dữ liệu.</pre></main><aside class="api-docs"><span>Endpoint đang chọn</span><h5 data-api-doc-title>Phiên người dùng</h5><code data-api-doc-path>GET /api/auth/me</code><p data-api-doc-description>Trả về tài khoản hiện tại và lịch sử đăng nhập được phép xem.</p><section><strong>Authentication</strong><p>Bearer token được tự động lấy từ phiên đăng nhập hiện tại.</p></section><button class="button ghost interactive" type="button" data-api-copy-curl>Sao chép cURL</button></aside></div></section>`;};

  const developerHubMarkup=()=>`<section class="developer-app" data-developer><header class="suite-hero"><div><p class="section-kicker">Developer Hub 18</p><h4>Git, Releases & CI/CD</h4><span>Theo dõi repository, commits, package, changelog và tình trạng triển khai.</span></div><a class="button primary interactive" href="https://github.com/hoangdaika13/hoangdaika13.github.io" target="_blank" rel="noopener">Mở GitHub</a></header><div class="developer-metrics"><article><span>Branch</span><strong>main</strong><small>Production</small></article><article><span>GitHub Pages</span><strong data-dev-pages>Checking</strong><small>Frontend</small></article><article><span>Vercel API</span><strong data-dev-api>Checking</strong><small>Backend</small></article><article><span>Version</span><strong>v26</strong><small>Current UI</small></article></div><div class="developer-layout"><aside class="developer-nav">${[["overview","Overview"],["commits","Commits"],["releases","Releases"],["packages","Packages"],["pipeline","CI/CD"]].map(([id,label],index)=>`<button class="interactive ${index===0?"active":""}" type="button" data-dev-tab="${id}">${label}</button>`).join("")}<section><strong>Quick links</strong><a href="https://github.com/hoangdaika13/hoangdaika13.github.io/actions" target="_blank" rel="noopener">Actions</a><a href="https://vercel.com/" target="_blank" rel="noopener">Vercel</a><a href="https://cloud.mongodb.com/" target="_blank" rel="noopener">MongoDB</a></section></aside><main class="developer-workspace"><section class="dev-pane active" data-dev-pane="overview"><div class="repo-card"><span>PUBLIC REPOSITORY</span><h5>hoangdaika13/hoangdaika13.github.io</h5><p>Neon portfolio và super platform chạy GitHub Pages + Vercel + MongoDB.</p><div><b>HTML</b><b>CSS</b><b>JavaScript</b><b>MongoDB</b></div></div><div class="pipeline-view"><strong>Production pipeline</strong>${["Commit","Push main","GitHub Pages","Vercel Build","Production"].map((item,index)=>`<span class="active"><i>${index+1}</i>${item}</span>`).join("")}</div></section><section class="dev-pane" data-dev-pane="commits"><div class="commit-list" data-dev-commits><p>Đang tải commits từ GitHub...</p></div></section><section class="dev-pane" data-dev-pane="releases"><div class="release-board"><article><b>v25</b><strong>Automation, Creator, Analytics, Store & Cloud</strong><span>Production</span></article><article><b>v24</b><strong>Learning, Community, User & Admin</strong><span>Production</span></article><article><b>v23</b><strong>Project Center & Knowledge Wiki</strong><span>Production</span></article></div></section><section class="dev-pane" data-dev-pane="packages"><pre>{\n  "runtime": "Node.js",\n  "database": "MongoDB",\n  "auth": "JWT + bcrypt",\n  "hosting": ["GitHub Pages", "Vercel"]\n}</pre></section><section class="dev-pane" data-dev-pane="pipeline"><div class="pipeline-log" data-pipeline-log><p>✓ Source uploaded</p><p>✓ Dependencies installed</p><p>✓ Serverless functions built</p><p>✓ Production alias assigned</p></div></section></main></div></section>`;

const securityCenterMarkup=()=>`<section class="security-app" data-security><header class="suite-hero"><div><p class="section-kicker">Security Center 19</p><h4>Bảo mật tài khoản</h4><span>Lịch sử đăng nhập, Passkey, phiên thiết bị và quyền dữ liệu cá nhân.</span></div><div class="security-score"><strong data-security-score>72</strong><span>Security score</span></div></header><div class="security-alert" data-security-alert><i></i><div><strong>Đang kiểm tra bảo mật tài khoản</strong><span>Phiên, thiết bị và Passkey được xác minh trực tiếp với máy chủ.</span></div></div><div class="security-layout"><aside class="security-nav">${[["overview","Tổng quan"],["history","Lịch sử đăng nhập"],["sessions","Phiên & thiết bị"],["passkeys","Passkey"],["permissions","Quyền dữ liệu"],["audit","Audit logs"]].map(([id,label],index)=>`<button class="interactive ${index===0?"active":""}" type="button" data-security-tab="${id}">${label}</button>`).join("")}</aside><main class="security-workspace"><section class="security-pane active" data-security-pane="overview"><div class="security-checks">${[["Mật khẩu tài khoản","Đã thiết lập","safe"],["Email đăng nhập","Đang kiểm tra","safe"],["Passkey","Có thể thêm sau khi đăng nhập","warn"],["Phiên hiện tại","Đang hoạt động","safe"]].map((item)=>`<article class="${item[2]}"><i></i><div><strong>${item[0]}</strong><span>${item[1]}</span></div></article>`).join("")}</div><button class="button ghost interactive" type="button" data-security-check>Kiểm tra lại tài khoản</button></section><section class="security-pane" data-security-pane="history"><div class="login-history" data-login-history><p>Đang tải lịch sử đăng nhập...</p></div></section><section class="security-pane" data-security-pane="sessions"><div class="security-session-list" data-security-sessions><p>Đang tải các phiên đã đăng nhập...</p></div><button class="button ghost interactive" type="button" data-security-logout-all>Đăng xuất khỏi thiết bị khác</button></section><section class="security-pane" data-security-pane="passkeys"><div class="security-passkey-head"><div><strong>Passkey của bạn</strong><span>Dùng vân tay, khuôn mặt hoặc PIN; không gửi sinh trắc học lên HH.</span></div><button class="button primary interactive" type="button" data-security-passkey-add>+ Tạo Passkey</button></div><div class="security-passkey-list" data-security-passkeys><p>Đang tải Passkey...</p></div></section><section class="security-pane" data-security-pane="permissions"><div class="permission-list">${["Lưu hồ sơ cá nhân","Lưu lịch sử module","Thông báo trong ứng dụng","Analytics cục bộ"].map((item,index)=>`<label><span>${item}</span><input type="checkbox" data-security-permission="${index}" checked><i></i></label>`).join("")}</div></section><section class="security-pane" data-security-pane="audit"><pre data-security-audit>Audit logs chỉ hiển thị hành động thuộc tài khoản hiện tại.</pre></section></main></div></section>`;

  const smartSearchMarkup=()=>`<section class="smart-search-app" data-smart-search><header class="smart-search-hero"><p class="section-kicker">Smart Search 20</p><h4>Tìm kiếm toàn bộ HH Platform</h4><label><span>⌕</span><input type="search" data-smart-query placeholder="Tìm dự án, Wiki, media, module, file hoặc cài đặt..." autofocus><kbd>Ctrl K</kbd></label><div>${["AI","Projects","Downloads","Wiki","Media","Settings"].map((item)=>`<button class="interactive" type="button" data-smart-suggestion="${item}">${item}</button>`).join("")}</div></header><div class="smart-search-layout"><aside class="smart-search-filters">${[["all","Tất cả"],["module","Modules"],["project","Projects"],["article","Wiki"],["media","Media"],["file","Files"]].map(([id,label],index)=>`<button class="interactive ${index===0?"active":""}" type="button" data-smart-filter="${id}">${label}<b data-smart-filter-count="${id}"></b></button>`).join("")}<section><strong>Tìm gần đây</strong><div data-smart-history><p>Chưa có tìm kiếm.</p></div></section></aside><main class="smart-results"><header><div><span>Kết quả</span><strong data-smart-summary>Nhập từ khóa để bắt đầu</strong></div><select data-smart-sort><option value="relevance">Liên quan nhất</option><option value="name">Theo tên</option><option value="type">Theo loại</option></select></header><div data-smart-results><div class="smart-empty"><span>⌕</span><strong>Một ô tìm kiếm cho toàn website</strong><p>Kết quả được lập chỉ mục trực tiếp từ dữ liệu của bạn.</p></div></div></main><aside class="smart-preview"><header><strong>Xem nhanh</strong></header><div data-smart-preview><p>Chọn một kết quả để xem chi tiết.</p></div></aside></div></section>`;
  const appLauncherMarkup=()=>`<section class="suite-app" data-app-launcher><header class="suite-hero"><div><p class="section-kicker">App Launcher 21</p><h4>Mở công cụ nhanh</h4><span>Tìm, ghim và mở workspace thật từ danh sách module.</span></div></header><label class="suite-search">Tìm ứng dụng<input data-launcher-query placeholder="AI, Media, Project..."></label><div class="suite-card-grid" data-launcher-list>${modules.slice(0,16).map(item=>`<button class="interactive" type="button" data-launcher-open="${item.id}"><b>${escapeHtml(item.title)}</b><span>${escapeHtml(item.features?.slice(0,2).join(" · ")||"")}</span></button>`).join("")}</div></section>`;
  const widgetsEngineMarkup=()=>`<section class="suite-app" data-widgets-engine><header class="suite-hero"><div><p class="section-kicker">Widgets Engine 22</p><h4>Bảng widget cá nhân</h4><span>Bật/tắt và lưu bố cục nhanh trên thiết bị này.</span></div><button class="button ghost interactive" type="button" data-widgets-reset>Khôi phục</button></header><div class="suite-card-grid">${[["clock","Đồng hồ"],["notes","Ghi chú"],["weather","Thời tiết"],["activity","Hoạt động"]].map(([id,label])=>`<label class="interactive"><input type="checkbox" data-widget-toggle="${id}" checked>${label}<small>Lưu local</small></label>`).join("")}</div><pre data-widgets-output>Chọn widget để tùy chỉnh dashboard.</pre></section>`;
  const marketplaceMarkup=()=>`<section class="suite-app" data-marketplace><header class="suite-hero"><div><p class="section-kicker">Marketplace 23</p><h4>Kho tiện ích HH</h4><span>Cài/gỡ plugin cục bộ và áp dụng ngay cho workspace.</span></div></header><div class="suite-card-grid">${[["neon-theme","Neon Theme","Giao diện neon"],["creator-pack","Creator Pack","Prompt & template"],["focus-mode","Focus Mode","Chế độ tập trung"]].map(([id,title,desc])=>`<article><b>${title}</b><span>${desc}</span><button class="button primary interactive" type="button" data-market-install="${id}">Cài đặt</button></article>`).join("")}</div><p data-market-status>Chưa có tiện ích được cài.</p></section>`;
  const mobilePwaMarkup=()=>`<section class="suite-app" data-mobile-pwa><header class="suite-hero"><div><p class="section-kicker">Mobile/PWA 24</p><h4>Trải nghiệm di động</h4><span>Kiểm tra trạng thái mạng, lưu offline và cài web app khi trình duyệt hỗ trợ.</span></div></header><div class="suite-card-grid"><article><b>Trạng thái mạng</b><strong data-pwa-network>${navigator.onLine?"Online":"Offline"}</strong></article><article><b>Offline cache</b><strong data-pwa-cache>Chưa kiểm tra</strong></article></div><div class="suite-actions"><button class="button primary interactive" type="button" data-pwa-check>Kiểm tra PWA</button><button class="button ghost interactive" type="button" data-pwa-install>Cài ứng dụng</button></div><p data-pwa-status>Sẵn sàng kiểm tra.</p></section>`;
  const uiKitMarkup=()=>`<section class="suite-app" data-ui-kit><header class="suite-hero"><div><p class="section-kicker">Modern UI Kit 25</p><h4>Tùy chỉnh giao diện</h4><span>Áp dụng ngay các tùy chọn hiển thị và lưu trên thiết bị.</span></div></header><div class="suite-card-grid">${[["compact","Mật độ gọn"],["contrast","Tương phản cao"],["motion","Giảm chuyển động"]].map(([id,label])=>`<label class="interactive"><input type="checkbox" data-ui-option="${id}">${label}<small>Áp dụng ngay</small></label>`).join("")}</div><button class="button primary interactive" type="button" data-ui-save>Lưu giao diện</button><p data-ui-status>Chưa lưu thay đổi.</p></section>`;

  const moduleStudioMarkup = (module) => {
    const profile = profileFor(module);
    const stored = JSON.parse(localStorage.getItem(`${stateKey}:${module.id}:studio`) || "null") || {};
    const created = stored.created || 0;
    const savedItems = stored.items || profile.items || [];
    return `
      <section class="module-studio-app" data-module-studio="${module.id}">
        <div class="studio-hero">
          <div>
            <p class="section-kicker">${String(module.order || "").padStart(2, "0")} Studio</p>
            <h4>${escapeHtml(profile.subject)}</h4>
            <span>${escapeHtml(profile.sample)}</span>
          </div>
          <div class="studio-score">
            <strong>${String(created).padStart(2, "0")}</strong>
            <span>mục đã tạo</span>
          </div>
        </div>
        <div class="studio-grid">
          <article class="studio-panel studio-metrics">
            ${(profile.metrics || []).slice(0, 3).map((metric, index) => `
              <span><strong>${String((stored.metricBase || 7) + index * 3).padStart(2, "0")}</strong>${escapeHtml(metric)}</span>
            `).join("")}
          </article>
          <article class="studio-panel">
            <header><strong>Quick Builder</strong><button class="interactive" type="button" data-studio-action="generate" data-studio-module="${module.id}">${escapeHtml(profile.verb)}</button></header>
            <textarea data-studio-input="${module.id}" rows="5" placeholder="${escapeHtml(profile.sample)}">${escapeHtml(stored.input || profile.sample)}</textarea>
            <div class="studio-actions">
              <button class="interactive" type="button" data-studio-action="save" data-studio-module="${module.id}">Lưu</button>
              <button class="interactive" type="button" data-studio-action="export" data-studio-module="${module.id}">Export</button>
              <button class="interactive" type="button" data-studio-action="google" data-studio-module="${module.id}">Google</button>
            </div>
          </article>
          <article class="studio-panel">
            <header><strong>Preview / Items</strong><button class="interactive" type="button" data-studio-action="clear" data-studio-module="${module.id}">Dọn</button></header>
            <div class="studio-preview" data-studio-preview="${module.id}">
              ${(savedItems || []).slice(0, 5).map((item, index) => `<p><b>${String(index + 1).padStart(2, "0")}</b>${escapeHtml(item.text || item)}</p>`).join("")}
            </div>
          </article>
        </div>
      </section>
    `;
  };

  const downloadCenterMarkup = () => {
    let history = [];
    try { history = JSON.parse(localStorage.getItem("hh-download-history") || "[]"); } catch { history = []; }
    const historyMarkup = history.slice(0, 6).map((item) => `
      <button class="download-history-item interactive" type="button" data-download-history-url="${escapeHtml(item.url)}">
        <span>${escapeHtml(item.platform || "Link")}</span>
        <strong>${escapeHtml(item.title || item.url)}</strong>
        <small>${escapeHtml(item.time || "")}</small>
      </button>`).join("");
    const platforms = [["YouTube", "YT"], ["TikTok", "TT"], ["Facebook", "f"], ["Instagram", "IG"], ["X / Twitter", "X"], ["Reddit", "R"], ["Vimeo", "V"], ["SoundCloud", "SC"], ["Twitch", "TW"], ["Pinterest", "P"]];
    return `
      <section class="social-downloader downloader-pro" data-social-downloader>
        <header class="downloader-hero">
          <div class="downloader-hero-copy"><p class="section-kicker">HH DOWNLOAD CENTER · 03</p><h4>Media Delivery Studio</h4><span>Nhận liên kết công khai, kiểm tra nguồn và đưa media bạn có quyền sử dụng vào một hàng đợi gọn gàng.</span><div class="downloader-hero-pills"><b><i></i> Kiểm tra nguồn</b><b>MP4 · MP3 · M4A</b><b>Queue riêng tư</b></div></div>
          <div class="downloader-live" data-download-service-card><i></i><div><small>DOWNLOAD ENGINE</small><strong data-download-service>Đang kiểm tra</strong><span data-download-service-note>Đang kết nối dịch vụ</span></div></div>
        </header>
        <section class="downloader-platform-ribbon" aria-label="Các nền tảng liên kết công khai được nhận diện">
          <div><span>NỀN TẢNG</span><strong>Nhận diện link nhanh</strong></div><div class="downloader-platforms">${platforms.map(([name, mark]) => `<button class="interactive" type="button" data-download-platform="${name}" title="Dùng mẫu link ${name}"><b>${mark}</b><span>${name}</span></button>`).join("")}</div>
        </section>
        <div class="downloader-main-grid">
          <form class="downloader-form downloader-control-deck" data-download-form>
            <div class="download-step"><b>01</b><div><span>Nguồn hợp lệ</span><strong>Liên kết media công khai</strong></div></div>
            <label class="download-url-field"><span>URL video, bài đăng, playlist hoặc kênh</span><div><input data-download-url type="url" inputmode="url" autocomplete="url" placeholder="Dán liên kết từ nền tảng được hỗ trợ..." required><button class="interactive" type="button" data-download-paste>Dán</button></div></label>
            <div class="download-source-type" role="group" aria-label="Loại nguồn tải"><button class="active interactive" type="button" data-download-source="single">Một bài</button><button class="interactive" type="button" data-download-source="collection">Playlist / album</button><button class="interactive" type="button" data-download-source="channel">Kênh của tôi</button></div>
            <input data-download-source-kind type="hidden" value="single">
            <div class="download-options">
              <label>Định dạng<select data-download-mode><option value="auto">MP4 video</option><option value="audio">MP3 âm thanh</option><option value="mute">Video không tiếng</option></select></label>
              <label>Chất lượng<select data-download-quality><option value="max">Tốt nhất có sẵn</option><option value="2160">4K / 2160p</option><option value="1080" selected>Full HD / 1080p</option><option value="720">HD / 720p</option><option value="480">480p</option><option value="360">360p</option></select></label>
              <label>Âm thanh<select data-download-audio><option value="320">320 kbps</option><option value="256">256 kbps</option><option value="128" selected>128 kbps</option></select></label>
            </div>
            <label class="download-rights"><input data-download-consent type="checkbox" required><span><b>Tôi xác nhận</b> mình sở hữu hoặc có quyền lưu nội dung này; không dùng để vượt DRM, nội dung riêng tư hay giới hạn của nền tảng.</span></label>
            <div class="download-primary-actions"><button class="button ghost interactive" type="button" data-download-analyze>Kiểm tra link</button><button class="button primary interactive" type="submit" data-download-submit>Thêm vào hàng đợi <i>→</i></button></div>
          </form>
          <article class="download-preview downloader-inspector" data-download-preview><div class="download-placeholder"><span>URL</span><strong>Sẵn sàng kiểm tra nguồn</strong><p>Dán một liên kết để xem nền tảng, phạm vi nguồn và lựa chọn tải phù hợp.</p></div></article>
        </div>
        <div class="downloader-workspace">
          <aside class="download-queue"><header><div><span>HÀNG ĐỢI THIẾT BỊ</span><strong data-download-count>${history.length} mục</strong></div><button class="interactive" type="button" data-download-clear>Xóa lịch sử</button></header><div data-download-history>${historyMarkup || "<p>Chưa có lượt tải trên thiết bị này.</p>"}</div></aside>
          <section class="download-safety-panel"><div><span>QUYỀN SỬ DỤNG</span><strong>Luồng tải có kiểm soát</strong><p>Tải trực tiếp chỉ được mở khi Download Engine được cấu hình. Kênh/playlist phải là nội dung bạn quản lý hoặc được ủy quyền.</p></div><button class="interactive" type="button" data-download-config>Hướng dẫn cấu hình</button><a class="interactive" href="#/work/cloud-storage">Lưu tệp vào Cloud Storage ↗</a></section>
        </div>
      </section>`;
  };

  const filteredModules = () => {
    const query = (search?.value || "").trim().toLowerCase();
    return modules.filter((module) => {
      if (module.id === "admin-panel" && !isCurrentUserAdmin()) return false;
      if (activeFilter === "backend" && !module.requiresBackend) return false;
      if (activeFilter === "core" && module.group !== "core") return false;
      if (activeFilter === "extension" && module.group !== "extension") return false;
      if (activeFilter === "favorite" && !favorites.includes(module.id)) return false;
      return !query || textOf(module).includes(query);
    });
  };

  const moduleDemoText = (module, input) => {
    const mode = actionMode?.value || (module.features || [])[0] || "run";
    const features = (module.features || []).slice(0, 9);
    const backendNote = module.requiresBackend
      ? "\n\nBackend thật cần có: database, auth, role, logs, sync API và bảo mật trước khi dùng cho nhiều người."
      : "\n\nChế độ hiện tại: chạy client-side trong HTML và có thể lưu localStorage.";
    return [
      `${String(module.order || "").padStart(2, "0")}. ${module.title}`,
      "",
      `Chức năng đang chạy: ${mode}`,
      "",
      `Mô tả: ${module.description}`,
      "",
      "Các bước xử lý như một module thật:",
      `1. Nhận dữ liệu từ ô nhập và chế độ "${mode}".`,
      "2. Tạo output/checklist có thể dùng ngay.",
      "3. Lưu localStorage để không mất dữ liệu khi tải lại.",
      "4. Nếu backend đã cấu hình, gửi action/item lên MongoDB.",
      "",
      "Checklist mở rộng:",
      ...features.map((feature, index) => `${index + 1}. ${feature}: UI + state + action + dữ liệu mẫu.`),
      "",
      "Dữ liệu bạn nhập:",
      input || "Chưa nhập dữ liệu.",
      "",
      "Output gợi ý:",
      `- ${mode}: ${input ? "đã nhận dữ liệu và sẵn sàng xử lý" : "hãy nhập dữ liệu cụ thể hơn để output chính xác hơn"}.`,
      `- ${module.title} có thể lưu, tải lịch sử và export JSON như một mini app.`,
      "- Những chức năng cần provider thật sẽ dùng chung giao diện này nhưng gọi API/provider riêng sau."
    ].join("\n") + backendNote;
  };

  const renderItems = (items = []) => {
    if (!itemList) return;
    if (!items.length) {
      itemList.innerHTML = "<p>Chưa có dữ liệu đã lưu cho module này.</p>";
      return;
    }
    itemList.innerHTML = items.slice(0, 8).map((item) => `
      <article>
        <strong>${item.title || item.type || "Module item"}</strong>
        <span>${new Date(item.createdAt || item.savedAt || Date.now()).toLocaleString("vi-VN")}</span>
        <p>${(item.data?.input || item.data?.output || item.input || "").toString().slice(0, 180)}</p>
      </article>
    `).join("");
  };

  const renderDetail = (module) => {
    if (!module) return;
    selectedModule = module;
    if (detailTitle) detailTitle.textContent = `${String(module.order || "").padStart(2, "0")}. ${module.title}`;
    if (detailDescription) detailDescription.textContent = module.description;
    if (detailMeta) {
      detailMeta.innerHTML = `
        <span>${module.group === "core" ? "Nhóm lõi" : "Nhóm mở rộng"}</span>
        <span>${module.status || "planned"}</span>
        <span>${module.requiresBackend ? "Cần backend thật" : "Chạy local trong HTML"}</span>
        <button class="module-fav-toggle interactive" type="button" data-module-fav="${module.id}">${favorites.includes(module.id) ? "Bỏ yêu thích" : "Yêu thích"}</button>`;
    }
    if (detailFeatures) detailFeatures.innerHTML = (module.features || []).map((feature) => `<span>${feature}</span>`).join("");
    if (toolGrid) {
      toolGrid.innerHTML = (module.features || []).slice(0, 12).map((feature, index) => `
        <button class="module-tool-button interactive" type="button" data-module-tool="${feature}">
          <span>${String(index + 1).padStart(2, "0")}</span>${feature}
        </button>
      `).join("");
    }
    if (actionMode) {
      actionMode.innerHTML = (module.features || ["Run"]).slice(0, 12).map((feature) => `<option value="${feature}">${feature}</option>`).join("");
    }
    if (itemTitle && !itemTitle.value) itemTitle.value = `${module.title} item`;
    if (statusField) statusField.value = module.requiresBackend ? "backend-ready" : "local-ready";
    const saved = JSON.parse(localStorage.getItem(stateKey) || "{}")[module.id];
    if (demoInput) demoInput.value = saved?.input || "";
    if (demoOutput) demoOutput.textContent = saved?.output || moduleDemoText(module, saved?.input || "");
    renderItems(saved?.history || []);
  };

  const render = () => {
    const embeddedView = platformEmbedding?.view || "";
    const visible = embeddedView
      ? modules.filter((module) => module.id === embeddedView)
      : filteredModules();
    if (!modules.length) {
      grid.innerHTML = `
        <article class="module-card skeleton-card">
          <span class="module-number">00</span>
          <p class="project-tag">Chưa có dữ liệu</p>
          <h3>Đang chờ module registry</h3>
          <p>Khi file config/modules.config.js sẵn sàng, các module sẽ tự hiển thị tại đây.</p>
        </article>`;
      return;
    }

    grid.innerHTML = visible.map((module, index) => {
      const quickState = moduleStateFor(module.id);
      const featureCount = (module.features || []).length;
      const doneSteps = Object.values(quickState.steps || {}).filter(Boolean).length;
      const progress = featureCount ? Math.round((doneSteps / Math.min(featureCount, 4)) * 100) : 0;
      const activity = (quickState.activity || []).slice(0, 4);
      return `
      <article class="module-card module-row interactive-card ${selectedModule?.id === module.id ? "active" : ""}" data-module-id="${module.id}" style="--module-accent:${module.accent || "#ff3bd4"}">
        <div class="module-row-head">
          <span class="module-number">${String(module.order || index + 1).padStart(2, "0")}</span>
          <div>
            <p class="project-tag">${module.group === "core" ? "Lõi" : "Mở rộng"}</p>
            <h3>${escapeHtml(module.title)}</h3>
            <p>${escapeHtml(module.description)}</p>
          </div>
          <button class="module-card-fav interactive" type="button" data-module-fav="${module.id}" aria-label="Yêu thích ${escapeHtml(module.title)}">${favorites.includes(module.id) ? "♥" : "♡"}</button>
        </div>
        <div class="module-row-body">
          <div class="module-function-panel">
            <div class="module-quick-head">
              <div>
                <p class="section-kicker">Sử dụng nhanh</p>
                <strong>${escapeHtml(module.title)}</strong>
              </div>
              <span>${module.requiresBackend ? "API" : "LOCAL"}</span>
            </div>
            <div class="module-quick-stats">
              <span><b>${String(featureCount).padStart(2, "0")}</b> chức năng</span>
              <span><b>${favorites.includes(module.id) ? "ON" : "OFF"}</b> yêu thích</span>
              <span><b>${progress}%</b> tiến độ</span>
            </div>
            <div class="module-progress-card">
              <div>
                <strong>Tiến độ sử dụng</strong>
                <span>${doneSteps}/${Math.min(featureCount, 4)} bước đã tick</span>
              </div>
              <i style="--progress:${Math.max(4, progress)}%"></i>
            </div>
            <div class="module-features full">
              ${(module.features || []).map((feature, featureIndex) => `
                <button class="module-feature-chip interactive" type="button" data-inline-feature="${escapeHtml(feature)}" data-inline-module="${module.id}">
                  <span>${String(featureIndex + 1).padStart(2, "0")}</span>${escapeHtml(feature)}
                </button>
              `).join("")}
            </div>
            <div class="module-playbook">
              <strong>Quy trình dùng ngay</strong>
              ${(module.features || []).slice(0, 4).map((feature, stepIndex) => `
                <label>
                  <input type="checkbox" data-module-step="${module.id}:${stepIndex}" ${quickState.steps?.[stepIndex] ? "checked" : ""}>
                  <span>${escapeHtml(feature)} đã sẵn sàng</span>
                </label>
              `).join("")}
            </div>
            <div class="module-note-card">
              <label>
                Ghi chú nhanh
                <textarea data-module-note="${module.id}" rows="3" placeholder="Ghi mục tiêu, link, ý tưởng hoặc dữ liệu cần xử lý...">${escapeHtml(quickState.note || "")}</textarea>
              </label>
              <button class="interactive" type="button" data-module-save-note="${module.id}">Lưu ghi chú</button>
            </div>
            <div class="module-quick-actions">
              <button class="interactive" type="button" data-inline-run="${module.id}">Chạy demo</button>
              <button class="interactive" type="button" data-inline-open="${module.id}">Workspace</button>
              <button class="interactive" type="button" data-inline-google="${module.id}">Google</button>
            </div>
            <div class="module-activity-feed" data-module-activity="${module.id}">
              <strong>Hoạt động gần đây</strong>
              ${activity.length ? activity.map((item) => `<p>${escapeHtml(item)}</p>`).join("") : "<p>Chưa có hoạt động. Bấm chức năng hoặc lưu ghi chú để bắt đầu.</p>"}
            </div>
            <div class="module-row-meta">
              <span>${escapeHtml(module.status || "planned")}</span>
              <span>${module.requiresBackend ? "Backend + MongoDB" : "Client-side + localStorage"}</span>
              <span>Cập nhật: <b data-module-now="${module.id}">--:--:--</b></span>
            </div>
          </div>
          <div class="module-inline-app" data-inline-app="${module.id}">
            ${module.id === "command-center" ? commandCenterMarkup(module) : module.id === "ai-center" ? aiCenterMarkup(module) : module.id === "download-center" ? downloadCenterMarkup(module) : module.id === "media-center" ? mediaCenterMarkup(module) : module.id === "project-center" ? projectCenterMarkup(module) : module.id === "knowledge-center" ? knowledgeCenterMarkup(module) : module.id === "community" ? communityCenterMarkup(module) : module.id === "user-dashboard" ? userDashboardMarkup(module) : module.id === "admin-panel" ? adminPanelMarkup(module) : module.id === "ai-automation" ? aiAutomationMarkup(module) : module.id === "creator-studio" ? creatorStudioMarkup(module) : module.id === "analytics" ? analyticsMarkup(module) : module.id === "store" ? storeMarkup(module) : module.id === "cloud-storage" ? cloudStorageMarkup(module) : module.id === "notification-center" ? notificationCenterMarkup(module) : module.id === "api-center" ? apiCenterMarkup(module) : module.id === "developer-hub" ? developerHubMarkup(module) : module.id === "security-center" ? securityCenterMarkup(module) : module.id === "smart-search" ? smartSearchMarkup(module) : module.id === "app-launcher" ? appLauncherMarkup(module) : module.id === "widgets-engine" ? widgetsEngineMarkup(module) : module.id === "marketplace" ? marketplaceMarkup(module) : module.id === "mobile-pwa" ? mobilePwaMarkup(module) : module.id === "modern-ui-kit" ? uiKitMarkup(module) : moduleStudioMarkup(module)}
            <label>
              Dữ liệu dùng nhanh
              <textarea data-inline-input="${module.id}" rows="4" placeholder="Nhập yêu cầu cho ${escapeHtml(module.title)}..."></textarea>
            </label>
            <div class="module-inline-actions">
              <button class="button primary interactive" type="button" data-inline-run="${module.id}">Chạy ngay</button>
              <button class="button ghost interactive" type="button" data-inline-google="${module.id}">Tìm Google</button>
              <button class="button ghost interactive" type="button" data-inline-save="${module.id}">Lưu local</button>
              <button class="button ghost interactive" type="button" data-inline-open="${module.id}">Mở workspace</button>
            </div>
            <pre class="module-inline-output" data-inline-output="${module.id}">${escapeHtml(moduleDemoText(module, ""))}</pre>
          </div>
        </div>
      </article>
    `;
    }).join("");

    if (embeddedView) {
      grid.querySelectorAll("[data-module-id]").forEach((card) => {
        const active = card.dataset.moduleId === embeddedView;
        card.hidden = !active;
        card.toggleAttribute("data-shell-active", active);
      });
    }
    if (visible.some((module) => module.id === "download-center")) checkDownloadService();
    if (visible.some((module) => module.id === "ai-center")) loadAICenterStatus();
    if (visible.some((module) => module.id === "knowledge-center")) updateWikiPreview();
    if (visible.some((module) => module.id === "admin-panel")) loadAdminSummary();
    if (visible.some((module) => module.id === "store")) loadStoreProducts();
    if (visible.some((module) => module.id === "cloud-storage")) loadCloudFiles();
    if (visible.some((module) => module.id === "developer-hub")) loadDeveloperData();
    if (visible.some((module) => module.id === "security-center")) loadSecurityData();
    if (visible.some((module) => module.id === "smart-search")) updateSmartIndex();
    if (visible.some((module) => module.id === "community")) loadCommunityFeed();
    if (visible.some((module) => module.id === "media-center")) hydrateMediaLibrary();
    if (visible.some((module) => module.id === "command-center")) requestAnimationFrame(() => {
      const center = grid.querySelector("[data-command-center]");
      center?.querySelector("[data-command-server]")?.click();
      if (center?.querySelector("[data-command-weather-output] .command-widget-empty")) center.querySelector("[data-command-weather]")?.click();
    });
    window.HHExtensionSuite?.mount?.(grid, visible);
    if (!selectedModule && modules.length) renderDetail(modules[0]);
  };

  const updateCounters = () => {
    const accessibleModules = modules.filter((module) => module.id !== "admin-panel" || isCurrentUserAdmin());
    setCounter(total, accessibleModules.length);
    setCounter(core, accessibleModules.filter((module) => module.group === "core").length);
    setCounter(backend, accessibleModules.filter((module) => module.requiresBackend).length);
  };

  filters.forEach((button) => {
    button.addEventListener("click", () => {
      filters.forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      activeFilter = button.dataset.moduleFilter || "all";
      render();
    });
  });

  search?.addEventListener("input", render);

  const toggleFavorite = (id) => {
    favorites = favorites.includes(id) ? favorites.filter((item) => item !== id) : [...favorites, id];
    persistFavorites();
  };

  const logModuleActivity = (moduleId, message) => {
    const allState = readPlatformState();
    const current = allState[moduleId] || {};
    const stamp = new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    const activity = [`${stamp} · ${message}`, ...(current.activity || [])].slice(0, 12);
    allState[moduleId] = { ...current, activity };
    writePlatformState(allState);
    const feed = grid.querySelector(`[data-module-activity="${CSS.escape(moduleId)}"]`);
    if (feed) {
      feed.innerHTML = `<strong>Hoạt động gần đây</strong>${activity.slice(0, 4).map((item) => `<p>${escapeHtml(item)}</p>`).join("")}`;
    }
  };

  const updateModuleProgress = (moduleId) => {
    const module = modules.find((item) => item.id === moduleId);
    const card = grid.querySelector(`[data-module-id="${CSS.escape(moduleId)}"]`);
    if (!module || !card) return;
    const state = moduleStateFor(moduleId);
    const maxSteps = Math.min((module.features || []).length, 4) || 1;
    const doneSteps = Object.values(state.steps || {}).filter(Boolean).length;
    const progress = Math.round((doneSteps / maxSteps) * 100);
    const progressCard = card.querySelector(".module-progress-card");
    const progressBar = progressCard?.querySelector("i");
    const progressText = progressCard?.querySelector("span");
    const stat = card.querySelector(".module-quick-stats span:nth-child(3) b");
    if (progressBar) progressBar.style.setProperty("--progress", `${Math.max(4, progress)}%`);
    if (progressText) progressText.textContent = `${doneSteps}/${maxSteps} bước đã tick`;
    if (stat) stat.textContent = `${progress}%`;
  };

  const openModuleWorkspace = (module, feature = "") => {
    const card = grid.querySelector(`[data-module-id="${CSS.escape(module.id)}"]`);
    const input = card?.querySelector(`[data-inline-input="${CSS.escape(module.id)}"]`);
    const output = card?.querySelector(`[data-inline-output="${CSS.escape(module.id)}"]`);
    if (input) input.value = `${feature ? `${feature}: ` : ""}${input.value.trim() || profileFor(module).sample}`;
    if (output) output.textContent = moduleDemoText(module, input?.value || feature);
    card?.querySelector(`[data-inline-app="${CSS.escape(module.id)}"]`)?.scrollIntoView({ behavior: "auto", block: "center" });
    logModuleActivity(module.id, `${feature || "Workspace"} đã sẵn sàng để thao tác`);
  };

  grid.addEventListener("click", async (event) => {
    const favoriteButton = event.target.closest("[data-module-fav]");
    if (favoriteButton) {
      toggleFavorite(favoriteButton.dataset.moduleFav);
      if (selectedModule?.id === favoriteButton.dataset.moduleFav) renderDetail(selectedModule);
      render();
      return;
    }

    if (event.target.closest("button, input, textarea, select, a, label")) return;
    const card = event.target.closest("[data-module-id]");
    if (!card) return;
    renderDetail(modules.find((item) => item.id === card.dataset.moduleId));
  });

  grid.addEventListener("click", (event) => {
    const featureButton = event.target.closest("[data-inline-feature]");
    const runButton = event.target.closest("[data-inline-run]");
    const googleButton = event.target.closest("[data-inline-google]");
    const saveButton = event.target.closest("[data-inline-save]");
    const openButton = event.target.closest("[data-inline-open]");
    const noteButton = event.target.closest("[data-module-save-note]");
    const moduleId = featureButton?.dataset.inlineModule || runButton?.dataset.inlineRun || googleButton?.dataset.inlineGoogle || saveButton?.dataset.inlineSave || openButton?.dataset.inlineOpen || noteButton?.dataset.moduleSaveNote;
    if (!moduleId) return;
    const module = modules.find((item) => item.id === moduleId);
    if (!module) return;
    const input = grid.querySelector(`[data-inline-input="${CSS.escape(moduleId)}"]`);
    const output = grid.querySelector(`[data-inline-output="${CSS.escape(moduleId)}"]`);
    if (noteButton) {
      const allState = readPlatformState();
      const note = grid.querySelector(`[data-module-note="${CSS.escape(moduleId)}"]`)?.value || "";
      allState[moduleId] = { ...(allState[moduleId] || {}), note, savedAt: new Date().toISOString() };
      writePlatformState(allState);
      logModuleActivity(moduleId, "Đã lưu ghi chú nhanh");
      return;
    }
    if (featureButton) {
      if (actionMode) actionMode.value = featureButton.dataset.inlineFeature;
      openModuleWorkspace(module, featureButton.dataset.inlineFeature);
      return;
    }
    if (runButton) {
      renderDetail(module);
      if (output) output.textContent = moduleDemoText(module, input?.value || "");
      logModuleActivity(moduleId, "Chạy demo nhanh");
      return;
    }
    if (googleButton) {
      const query = `${module.title} ${(input?.value || "").trim() || (module.features || []).join(" ")}`;
      window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, "_blank", "noopener");
      logModuleActivity(moduleId, "Mở tìm kiếm Google");
      return;
    }
    if (saveButton) {
      const allState = readPlatformState();
      const saved = {
        title: module.title,
        input: input?.value || "",
        output: output?.textContent || moduleDemoText(module, input?.value || ""),
        savedAt: new Date().toISOString()
      };
      allState[module.id] = {
        ...(allState[module.id] || {}),
        ...saved,
        history: [saved, ...(allState[module.id]?.history || [])].slice(0, 20)
      };
      writePlatformState(allState);
      if (output) output.textContent = `${saved.output}\n\n[Đã lưu nhanh local lúc ${new Date().toLocaleTimeString("vi-VN")}]`;
      logModuleActivity(moduleId, "Đã lưu output local");
      return;
    }
    if (openButton) {
      openModuleWorkspace(module, "Workspace");
    }
  });

  const logCommandActivity = (message) => {
    const state = readCommandCenterState();
    const stamp = new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
    state.activity = [`${stamp} · ${message}`, ...(state.activity || [])].slice(0, 20);
    writeCommandCenterState(state);
    const activity = grid.querySelector("[data-command-activity]");
    if (activity) activity.innerHTML = state.activity.slice(0, 6).map((item, index) => `<p><i>${index === 0 ? "✦" : "•"}</i><span>${escapeHtml(item)}</span></p>`).join("");
  };

  const renderCommandTodos = () => {
    const state = readCommandCenterState();
    const list = grid.querySelector("[data-command-todos]");
    if (!list) return;
    const todos = state.todos || [];
    list.innerHTML = todos.slice(0, 8).map(commandTodoMarkup).join("") || `<div class="command-widget-empty"><i>✓</i><span>Chưa có công việc. Thêm việc đầu tiên ở phía trên.</span></div>`;
    const completed = todos.filter((todo) => todo.done).length;
    const progress = todos.length ? Math.round(completed / todos.length * 100) : 0;
    grid.querySelectorAll("[data-command-progress-bar],[data-command-overview-bar]").forEach((node) => { node.style.width = `${progress}%`; });
    const label = grid.querySelector("[data-command-progress-label]");
    if (label) label.textContent = `${progress}% hoàn thành`;
    const overview = grid.querySelector("[data-command-overview-progress]");
    if (overview) overview.textContent = `${progress}%`;
    const remaining = grid.querySelector("[data-command-overview-remaining]");
    if (remaining) remaining.textContent = `${todos.length - completed} việc còn lại`;
  };

  let commandNoteSaveTimer = 0;
  grid.addEventListener("input", (event) => {
    const notes = event.target.closest("[data-command-notes]");
    if (!notes) return;
    const counter = grid.querySelector("[data-command-note-count]");
    if (counter) counter.textContent = `${notes.value.length} ký tự · đang tự lưu`;
    clearTimeout(commandNoteSaveTimer);
    commandNoteSaveTimer = setTimeout(() => {
      const state = readCommandCenterState();
      state.notes = notes.value;
      writeCommandCenterState(state);
      if (counter) counter.textContent = `${notes.value.length} ký tự · đã lưu`;
    }, 450);
  });

  grid.addEventListener("submit", (event) => {
    const form = event.target.closest("[data-command-google-form]");
    if (!form) return;
    event.preventDefault();
    form.querySelector("[data-command-google]")?.click();
  });

  grid.addEventListener("click", async (event) => {
    const saveNotes = event.target.closest("[data-command-save-notes]");
    const addTodo = event.target.closest("[data-command-add-todo]");
    const removeTodo = event.target.closest("[data-command-remove-todo]");
    const google = event.target.closest("[data-command-google]");
    const weather = event.target.closest("[data-command-weather]");
    const server = event.target.closest("[data-command-server]");
    const clearActivity = event.target.closest("[data-command-clear-activity]");

    if (saveNotes) {
      const state = readCommandCenterState();
      state.notes = grid.querySelector("[data-command-notes]")?.value || "";
      writeCommandCenterState(state);
      logCommandActivity("Đã lưu ghi chú");
      return;
    }
    if (addTodo) {
      const input = grid.querySelector("[data-command-todo-input]");
      const text = (input?.value || "").trim();
      if (!text) return;
      const state = readCommandCenterState();
      state.todos = [{ text, done: false }, ...(state.todos || [])].slice(0, 18);
      writeCommandCenterState(state);
      if (input) input.value = "";
      renderCommandTodos();
      logCommandActivity(`Thêm todo: ${text}`);
      return;
    }
    if (removeTodo) {
      const state = readCommandCenterState();
      state.todos = (state.todos || []).filter((_, index) => index !== Number(removeTodo.dataset.commandRemoveTodo));
      writeCommandCenterState(state);
      renderCommandTodos();
      logCommandActivity("Đã xóa todo");
      return;
    }
    if (google) {
      const query = (grid.querySelector("[data-command-search]")?.value || "").trim() || "tin tức AI hôm nay";
      if (window.HHSearchWatch?.open) window.HHSearchWatch.open("google", query);
      else window.open(`https://www.google.com/search?q=${encodeURIComponent(query)}`, "_blank", "noopener");
      logCommandActivity(`Tìm Google: ${query}`);
      return;
    }
    if (weather) {
      const output = grid.querySelector("[data-command-weather-output]");
      if (output) output.textContent = "Đang tải thời tiết...";
      try {
        const weatherUrl = "https://api.open-meteo.com/v1/forecast?latitude=21.0285&longitude=105.8542&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m,surface_pressure&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max&timezone=Asia%2FBangkok&forecast_days=7";
        const airUrl = "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=21.0285&longitude=105.8542&current=us_aqi,pm2_5,pm10&timezone=Asia%2FBangkok";
        const [weatherResponse, airResponse] = await Promise.all([fetch(weatherUrl), fetch(airUrl)]);
        if (!weatherResponse.ok || !airResponse.ok) throw new Error("Dịch vụ thời tiết chưa phản hồi");
        const [data, air] = await Promise.all([weatherResponse.json(), airResponse.json()]);
        const current = data.current || {};
        const aqi = air.current?.us_aqi ?? 0;
        if (output) output.innerHTML = `<div class="command-weather-main"><i>${current.is_day ? "☀" : "☾"}</i><div><strong>${Math.round(current.temperature_2m ?? 0)}°C</strong><span>Hà Nội · Cảm giác ${Math.round(current.apparent_temperature ?? 0)}°</span></div></div><div class="command-weather-metrics"><span><b>${Math.round(current.relative_humidity_2m ?? 0)}%</b>Độ ẩm</span><span><b>${Math.round(current.wind_speed_10m ?? 0)} km/h</b>Gió</span><span><b>AQI ${Math.round(aqi)}</b>Không khí</span><span><b>${Math.round(current.surface_pressure ?? 0)} hPa</b>Áp suất</span></div>`;
        localStorage.setItem("hh.dashboard.weather.v1", JSON.stringify({ payload: { weather: data, air, savedAt: Date.now() }, location: { name: "Hà Nội", latitude: 21.0285, longitude: 105.8542 }, savedAt: Date.now() }));
        logCommandActivity("Đã cập nhật thời tiết");
      } catch (error) {
        if (output) output.textContent = "Không tải được thời tiết. Hãy thử lại sau.";
      }
      return;
    }
    if (server) {
      const output = grid.querySelector("[data-command-server-output]");
      const checks = [["Frontend", `${location.origin}/?status=${Date.now()}`], ["Backend", `${REALTIME_URL}/api/store/products`], ["Database", `${REALTIME_URL}/api/donations`], ["Authentication", `${REALTIME_URL}/api/auth/me`]];
      if (output) output.innerHTML = checks.map(([name]) => `<span data-status="checking"><i></i><b>${name}</b><small>Đang kiểm tra...</small></span>`).join("");
      await Promise.all(checks.map(async ([name, url], index) => {
        const row = output?.children[index];
        const started = performance.now();
        let online = false;
        let message = "Mất kết nối";
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 7000);
          const response = await fetch(url, { signal: controller.signal, cache: "no-store", credentials: "omit" });
          clearTimeout(timer);
          online = response.status < 500;
          message = `HTTP ${response.status} · ${Math.round(performance.now() - started)}ms`;
        } catch (error) { message = error.name === "AbortError" ? "Quá thời gian" : "Không phản hồi"; }
        if (row) { row.dataset.status = online ? "online" : "offline"; row.querySelector("small").textContent = message; }
      }));
      logCommandActivity("Đã kiểm tra trạng thái dịch vụ");
      return;
    }
    if (clearActivity) {
      const state = readCommandCenterState();
      state.activity = [];
      writeCommandCenterState(state);
      const activity = grid.querySelector("[data-command-activity]");
      if (activity) activity.innerHTML = `<div class="command-widget-empty"><i>◷</i><span>Hoạt động mới sẽ xuất hiện tại đây.</span></div>`;
    }
  });

  const aiPanel = () => grid.querySelector("[data-ai-center]");
  let aiPendingAttachments = [];
  let aiActiveController = null;
  let aiLastPrompt = "";
  const aiIsCloudModel = (model) => {
    const value = String(model || "");
    return value === "auto" || value.startsWith("gemini-") || value.startsWith("openai:") || value.startsWith("gpt-5.6");
  };
  const renderAIConversation = () => {
    const panel = aiPanel();
    if (!panel) return;
    const state = readAIState();
    const session = aiActiveSession(state);
    const list = panel.querySelector("[data-ai-sessions]");
    const stream = panel.querySelector("[data-ai-stream]");
    if (list) list.innerHTML = aiSessionListMarkup(state);
    if (stream) {
      stream.innerHTML = session.messages.length
        ? session.messages.map(aiMessageMarkup).join("")
        : '<article class="ai-message assistant"><span>HH</span><div><strong>HH Creative AI</strong><p>Phiên mới đã sẵn sàng. Bạn muốn sáng tạo điều gì?</p></div></article>';
      stream.scrollTop = stream.scrollHeight;
    }
  };
  const renderAIAttachments = () => {
    const tray = aiPanel()?.querySelector("[data-ai-attachments]");
    if (!tray) return;
    tray.hidden = !aiPendingAttachments.length;
    tray.innerHTML = aiPendingAttachments.map((file, index) => `<span><b>${file.mimeType.startsWith("image/") ? "Ảnh" : "TXT"}</b>${escapeHtml(file.name)}<button type="button" data-ai-remove-attachment="${index}" aria-label="Bỏ tệp">×</button></span>`).join("");
  };
  const loadAICenterStatus = async () => {
    const panel = aiPanel();
    if (!panel) return;
    const base = String(window.HH_REALTIME_URL || location.origin).replace(/\/$/, "");
    const token = window.HHAuthSession?.token?.() || "";
    const anonymousId = creativeAnonymousId();
    try {
      const response = await fetch(`${base}/api/modules/ai-center/actions?anonymousId=${encodeURIComponent(anonymousId)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        cache: "no-store"
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Không kết nối được backend");
      panel.querySelector("[data-ai-provider-state]")?.setAttribute("data-ai-provider-state", data.configured ? "online" : "local");
      const status = panel.querySelector("[data-ai-status]");
      const detail = panel.querySelector("[data-ai-status-detail]");
      const pool = panel.querySelector("[data-ai-pool]");
      const openai = data.providers?.openai || {};
      const gemini = data.providers?.gemini || {};
      const connected = [openai.configured ? "OpenAI" : "", gemini.configured ? "Gemini" : ""].filter(Boolean);
      if (status) status.textContent = data.configured ? `${connected.join(" + ")} đã kết nối an toàn` : "Chưa cấu hình Creative AI";
      if (detail) detail.textContent = data.configured ? `${data.defaultModel} · server-side · tự động dự phòng` : "Cần cấu hình OPENAI_API_KEY hoặc GEMINI_API_KEYS trên Vercel";
      if (pool) pool.textContent = data.configured
        ? `OAI ${openai.availableKeyCount || 0}/${openai.keyPoolSize || 0} · G ${gemini.availableKeyCount || 0}/${gemini.keyPoolSize || 0}`
        : "OFFLINE";
      const provider = panel.querySelector("[data-ai-provider]");
      if (provider) provider.textContent = `Provider: ${connected.join(" → ") || "Chưa cấu hình"}`;
    } catch (error) {
      panel.querySelector("[data-ai-provider-state]")?.setAttribute("data-ai-provider-state", "offline");
      const status = panel.querySelector("[data-ai-status]");
      const detail = panel.querySelector("[data-ai-status-detail]");
      if (status) status.textContent = "Backend chưa phản hồi";
      if (detail) detail.textContent = error.message;
    }
  };
  const aiResult = (title, text) => {
    const panel = aiPanel();
    const output = panel?.querySelector("[data-ai-result]");
    const heading = panel?.querySelector("[data-ai-result-title]");
    if (output) output.textContent = text;
    if (heading) heading.textContent = title;
    const length = text.length;
    [["clarity", Math.min(96, 35 + Math.round(length / 18))], ["detail", Math.min(98, 25 + Math.round(length / 12))], ["usability", Math.min(97, 45 + Math.round(length / 20))]].forEach(([key, value]) => {
      panel?.querySelector(`[data-ai-${key}]`)?.style.setProperty("--value", `${value}%`);
    });
  };
  const aiLocalAnswer = (input, model) => {
    const text = input.trim();
    const lower = text.toLowerCase();
    const style = model === "creative" ? "sáng tạo, giàu hình ảnh" : model === "analyst" ? "phân tích sâu, có luận điểm" : model === "fast" ? "ngắn gọn, đi thẳng trọng tâm" : "rõ ràng, thực tế";
    if (/html|css|javascript|code|lỗi|bug/.test(lower)) return [`Tôi đã phân tích yêu cầu theo hướng ${style}.`, "", "Hướng xử lý:", "1. Xác định chính xác thành phần và hành vi cần thay đổi.", "2. Giữ cấu trúc hiện tại, tách giao diện, trạng thái và sự kiện.", "3. Kiểm tra responsive, lỗi JavaScript và trạng thái khi dữ liệu trống.", "4. Chạy kiểm thử trước khi xuất bản.", "", "Yêu cầu đã nhận:", text, "", "Gợi ý kỹ thuật: cung cấp đoạn code hoặc ảnh lỗi để tạo bản sửa chính xác đến từng dòng."].join("\n");
    if (/youtube|video|tiêu đề|kịch bản|nội dung/.test(lower)) return [`Chiến lược nội dung (${style}):`, "", `Chủ đề: ${text}`, "", "Cấu trúc đề xuất:", "1. Hook 5-10 giây tạo tò mò.", "2. Nêu xung đột hoặc vấn đề chính.", "3. Phát triển 3 điểm có ví dụ cụ thể.", "4. Cao trào và bài học.", "5. CTA tự nhiên, không ngắt cảm xúc.", "", "Tiêu đề mẫu:", `• Điều Không Ai Ngờ Đã Xảy Ra: ${text.slice(0, 70)}`, `• Sự Thật Phía Sau ${text.slice(0, 55)}`].join("\n");
    if (/kế hoạch|dự án|roadmap|công việc/.test(lower)) return [`Kế hoạch hành động (${style}):`, "", `Mục tiêu: ${text}`, "", "Giai đoạn 1 - Chuẩn bị: xác định đầu ra, dữ liệu và tiêu chí hoàn thành.", "Giai đoạn 2 - Thực hiện: chia thành nhiệm vụ nhỏ, ưu tiên phần ảnh hưởng lớn.", "Giai đoạn 3 - Kiểm tra: thử trường hợp thường gặp và trường hợp lỗi.", "Giai đoạn 4 - Phát hành: sao lưu, triển khai, theo dõi phản hồi.", "", "Bước tiếp theo: viết một đầu ra đo lường được và thời hạn cụ thể."].join("\n");
    return [`Phân tích theo phong cách ${style}:`, "", `Bạn đang yêu cầu: “${text}”`, "", "Câu trả lời đề xuất:", "• Mục tiêu chính cần được diễn đạt bằng một kết quả cụ thể.", "• Bổ sung đối tượng sử dụng, giới hạn và định dạng đầu ra.", "• Chia yêu cầu thành các bước có thể kiểm tra độc lập.", "", "Prompt tốt hơn:", `Hãy đóng vai chuyên gia phù hợp. Thực hiện yêu cầu sau: ${text}. Trình bày rõ ràng theo từng bước, đưa ví dụ cụ thể, nêu giả định và kết thúc bằng checklist hành động.`].join("\n");
  };
  const aiSaveSession = (title, input, result) => {
    const state = readAIState();
    const session = aiActiveSession(state);
    if (title) session.title = title;
    if (input) session.messages.push({ id: `u-${Date.now()}`, role: "user", text: input, time: new Date().toLocaleTimeString("vi-VN") });
    if (result && !session.messages.some((message) => message.text === result)) session.messages.push({ id: `m-${Date.now()}`, role: "assistant", text: result, time: new Date().toLocaleTimeString("vi-VN"), provider: "saved" });
    session.updatedAt = new Date().toISOString();
    writeAIState(state);
    renderAIConversation();
    return session;
  };
  const aiRunChat = async (form, overrideText = "") => {
    const panel = aiPanel();
    const input = form.querySelector("[data-ai-chat-input]");
    const text = overrideText || input?.value.trim() || "";
    if (!text) return input?.focus();
    const stream = panel?.querySelector("[data-ai-stream]");
    const model = panel?.querySelector("[data-ai-model]")?.value || "auto";
    const state = readAIState();
    const session = aiActiveSession(state);
    const history = session.messages.slice(-12).map((message) => ({ role: message.role === "assistant" ? "model" : "user", text: message.text }));
    session.title = session.messages.length ? session.title : text.slice(0, 52);
    session.messages.push({ id: `u-${Date.now()}`, role: "user", text: `${text}${aiPendingAttachments.length ? `\n[Đính kèm: ${aiPendingAttachments.map((file) => file.name).join(", ")}]` : ""}`, time: new Date().toLocaleTimeString("vi-VN") });
    session.updatedAt = new Date().toISOString();
    state.model = model;
    state.systemPrompt = panel?.querySelector("[data-ai-system-prompt]")?.value.trim() || state.systemPrompt;
    state.creativity = Number(panel?.querySelector("[data-ai-creativity]")?.value || 72);
    state.useGoogleSearch = Boolean(panel?.querySelector("[data-ai-google-search]")?.checked);
    writeAIState(state);
    renderAIConversation();
    stream?.insertAdjacentHTML("beforeend", '<article class="ai-message assistant thinking" data-ai-thinking><span>HH</span><div><strong>Creative AI đang xử lý...</strong><p>Đang đọc ngữ cảnh và chuẩn bị câu trả lời.</p></div></article>');
    if (input) input.value = "";
    aiLastPrompt = text;
    let answer = "";
    let action = null;
    const startedAt = performance.now();
    const stopButton = panel?.querySelector("[data-ai-stop]");
    const sendButton = panel?.querySelector("[data-ai-send]");
    if (stopButton) stopButton.hidden = false;
    if (sendButton) sendButton.disabled = true;
    if (aiIsCloudModel(model)) {
      try {
        aiActiveController?.abort();
        aiActiveController = new AbortController();
        action = await creativeAIRequest("ai-center", text, "chat", {
          model,
          history,
          systemPrompt: state.systemPrompt,
          creativity: state.creativity,
          useGoogleSearch: state.useGoogleSearch,
          requireProvider: true,
          attachments: aiPendingAttachments.filter((file) => file.mimeType.startsWith("image/")).map(({ name, mimeType, size, data }) => ({ name, mimeType, size, data }))
        }, { signal: aiActiveController.signal });
        answer = action.output || "Creative AI không trả về nội dung.";
      } catch (error) {
        if (error.name === "AbortError") answer = "Đã dừng yêu cầu theo lựa chọn của bạn.";
        else answer = `Creative AI chưa thể hoàn thành yêu cầu: ${error.message}\n\nKhông tạo dữ liệu mẫu. Hãy kiểm tra kết nối OpenAI/Gemini rồi bấm “Tạo lại”.`;
      }
    } else answer = aiLocalAnswer(text, model);
    const latestState = readAIState();
    const latestSession = aiActiveSession(latestState);
    latestSession.messages.push({ id: `m-${Date.now()}`, role: "assistant", text: answer, time: new Date().toLocaleTimeString("vi-VN"), provider: action?.provider || (aiIsCloudModel(model) ? "provider-error" : "local"), sources: action?.sources || [] });
    latestSession.updatedAt = new Date().toISOString();
    writeAIState(latestState);
    renderAIConversation();
    aiResult("Kết quả chat", answer);
    const provider = panel?.querySelector("[data-ai-provider]");
    const usage = panel?.querySelector("[data-ai-usage]");
    const latency = panel?.querySelector("[data-ai-latency]");
    if (provider) provider.textContent = `Provider: ${action?.provider || (aiIsCloudModel(model) ? "Chưa phản hồi" : "HH Local")}${action?.model ? ` · ${action.model}` : ""}`;
    if (usage) usage.textContent = `Token: ${action?.usage?.totalTokenCount || action?.usage?.total_tokens || "--"}`;
    if (latency) latency.textContent = `Độ trễ: ${Math.round(performance.now() - startedAt)}ms`;
    if (stopButton) stopButton.hidden = true;
    if (sendButton) sendButton.disabled = false;
    aiActiveController = null;
    aiPendingAttachments = [];
    renderAIAttachments();
  };

  grid.addEventListener("submit", (event) => {
    const form = event.target.closest("[data-ai-chat-form]");
    if (!form) return;
    event.preventDefault();
    aiRunChat(form);
  });

  grid.addEventListener("keydown", (event) => {
    if (event.target.matches("[data-ai-chat-input]") && event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      event.target.closest("[data-ai-chat-form]")?.requestSubmit();
    }
    if (event.target.matches("[data-ai-delete-session]") && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      event.target.click();
    }
  });

  grid.addEventListener("input", (event) => {
    if (event.target.matches("[data-ai-chat-input]")) {
      const counter = aiPanel()?.querySelector("[data-ai-char-count]");
      if (counter) counter.textContent = event.target.value.length;
    }
    if (event.target.matches("[data-ai-creativity]")) {
      const label = aiPanel()?.querySelector("[data-ai-creativity-value]");
      if (label) label.textContent = `${event.target.value}%`;
    }
    if (event.target.matches("[data-ai-search]")) {
      const query = event.target.value.toLowerCase();
      aiPanel()?.querySelectorAll("[data-ai-session]").forEach((item) => item.hidden = !item.textContent.toLowerCase().includes(query));
    }
    if (event.target.matches("[data-media-search]")) {
      const panel = event.target.closest("[data-media-center]");
      const query = event.target.value.trim().toLowerCase();
      let visible = 0;
      panel?.querySelectorAll("[data-media-id]").forEach((card) => {
        const match = !query || (card.dataset.mediaSearchText || "").includes(query);
        card.hidden = !match;
        if (match) visible += 1;
      });
      const empty = panel?.querySelector("[data-media-empty]");
      if (empty) empty.hidden = visible > 0;
    }
    if (event.target.matches("[data-project-progress]")) {
      const panel = event.target.closest("[data-project-center]");
      const value = Number(event.target.value);
      const label = event.target.closest("label")?.querySelector("b"); if (label) label.textContent = `${value}%`;
      const metric = panel?.querySelector("[data-project-progress-value]"); if (metric) metric.textContent = `${value}%`;
    }
    if (event.target.matches("[data-project-task-filter]")) {
      const panel = event.target.closest("[data-project-center]");
      const query = event.target.value.trim().toLowerCase();
      const status = panel?.querySelector("[data-project-task-status]")?.value || "all";
      panel?.querySelectorAll("[data-project-task-search]").forEach((node) => {
        const matchesText = !query || node.dataset.projectTaskSearch.includes(query);
        const matchesStatus = status === "all" || node.closest("[data-project-task-row]")?.dataset.projectTaskColumn === status;
        node.hidden = !(matchesText && matchesStatus);
      });
    }
    if (event.target.matches("[data-wiki-content]")) updateWikiPreview(event.target.closest("[data-knowledge-center]"));
    if (event.target.matches("[data-wiki-search]")) {
      const panel = event.target.closest("[data-knowledge-center]"); const query = event.target.value.toLowerCase();
      panel?.querySelectorAll("[data-wiki-open]").forEach((button) => { if (button.closest("[data-wiki-articles]")) button.hidden = !button.textContent.toLowerCase().includes(query); });
    }
    if(event.target.matches("[data-community-search]")){const query=event.target.value.trim().toLowerCase();event.target.closest("[data-community-center]")?.querySelectorAll("[data-post-id]").forEach((post)=>post.hidden=!post.textContent.toLowerCase().includes(query));}
    if(event.target.matches("[data-store-search]")){const query=event.target.value.toLowerCase();event.target.closest("[data-store]")?.querySelectorAll(".product-card").forEach((card)=>card.hidden=!card.dataset.productSearch.includes(query));}
    if(event.target.matches("[data-cloud-search]")){const query=event.target.value.toLowerCase();event.target.closest("[data-cloud]")?.querySelectorAll("[data-cloud-file]").forEach((row)=>row.hidden=!row.dataset.cloudSearchText.includes(query));}
    if(event.target.matches("[data-api-search]")){const query=event.target.value.toLowerCase();event.target.closest("[data-api-center]")?.querySelectorAll("[data-api-open]").forEach((button)=>button.hidden=!button.dataset.apiSearchText.includes(query));}
    if(event.target.matches("[data-smart-query]")){const panel=event.target.closest("[data-smart-search]");renderSmartSearch(event.target.value,panel?.querySelector("[data-smart-filter].active")?.dataset.smartFilter||"all");}
    if(event.target.matches("[data-launcher-query]")){const query=event.target.value.toLowerCase();event.target.closest("[data-app-launcher]")?.querySelectorAll("[data-launcher-open]").forEach(node=>node.hidden=!node.textContent.toLowerCase().includes(query));}
  });

  const readProjectState = () => {
    try { return JSON.parse(localStorage.getItem("hh-project-center") || "{}"); } catch { return {}; }
  };
  const writeProjectState = (state, activity) => {
    if (activity) state.activity = [`${new Date().toLocaleString("vi-VN")} · ${activity}`, ...(state.activity || [])].slice(0, 30);
    localStorage.setItem("hh-project-center", JSON.stringify(state));
  };
  const ensureProjectState = () => {
    const current = readProjectState();
    if (!current.projects) current.projects = [
      { id:"portfolio",name:"HH Neon Platform",status:"Đang phát triển",progress:82,priority:"Cao",due:"2026-08-01",description:"Website cá nhân, AI Center, Media Center và cộng đồng.",color:"#ff3bd1" },
      { id:"script-ai",name:"Kịch bản AI",status:"Đang thử nghiệm",progress:68,priority:"Cao",due:"2026-08-15",description:"Công cụ viết và quản lý kịch bản đa nền tảng.",color:"#55f3ec" },
      { id:"voice",name:"HH Voice Studio",status:"Bản ổn định",progress:94,priority:"Trung bình",due:"2026-07-30",description:"Text/SRT, chia part, voice trình duyệt và humanize.",color:"#f5ff67" }
    ];
    if (!current.tasks) current.tasks = [{id:"t1",title:"Hoàn thiện Project Center",column:"doing",priority:"Cao",project:"portfolio"},{id:"t2",title:"Kiểm tra giao diện mobile",column:"todo",priority:"Cao",project:"portfolio"},{id:"t3",title:"Nâng cấp AI Center",column:"done",priority:"Cao",project:"portfolio"},{id:"t4",title:"Viết changelog v22",column:"review",priority:"Trung bình",project:"portfolio"}];
    return current;
  };
  const activateProjectView = (project, view) => {
    if (!project || !view) return false;
    const tab = project.querySelector(`[data-project-tab="${view}"]`);
    if (!tab) return false;
    const state = ensureProjectState();
    state.projectView = view;
    writeProjectState(state);
    project.querySelectorAll("[data-project-tab]").forEach((item) => item.classList.toggle("active", item === tab));
    project.querySelectorAll("[data-project-pane]").forEach((item) => item.classList.toggle("active", item.dataset.projectPane === view));
    return true;
  };
  const rerenderModule = (moduleId, tabName) => {
    const scrollY = window.scrollY;
    render();
    requestAnimationFrame(() => {
      window.scrollTo(0, scrollY);
      const panel = grid.querySelector(`[data-${moduleId}]`);
      if (tabName && moduleId === "project-center") activateProjectView(panel, tabName);
      else if (tabName) panel?.querySelector(`[data-project-tab="${tabName}"]`)?.click();
    });
  };

  const readWikiState = () => {
    try { return JSON.parse(localStorage.getItem("hh-knowledge-center") || "{}"); } catch { return {}; }
  };
  const ensureWikiState = () => {
    const state = readWikiState();
    if (!state.articles) state.articles = [{id:"deploy",title:"Deploy GitHub Pages và Vercel",category:"Hướng dẫn",tags:["github","vercel"],bookmark:true,updated:"2026-07-11",content:"# Deploy website HH\n\n## GitHub Pages\n- Push mã nguồn lên nhánh `main`.\n- Kiểm tra Pages trong Settings.\n\n## Vercel backend\nKết nối MongoDB và đặt biến môi trường trước khi deploy.\n\n> Luôn kiểm tra API sau khi phát hành."},{id:"ai-prompts",title:"Cấu trúc prompt AI hiệu quả",category:"AI",tags:["prompt","ai"],bookmark:false,updated:"2026-07-11",content:"# Prompt AI hiệu quả\n\nMột prompt tốt gồm **vai trò**, **mục tiêu**, **ngữ cảnh**, **ràng buộc** và **định dạng đầu ra**.\n\n## Checklist\n- Mục tiêu rõ ràng\n- Có ví dụ\n- Không bịa dữ kiện"}];
    return state;
  };
  const writeWikiState = (state) => localStorage.setItem("hh-knowledge-center", JSON.stringify(state));
  const markdownToHtml = (source) => {
    const lines = String(source || "").split("\n");
    let inList = false; const html = [];
    lines.forEach((raw) => {
      let line = escapeHtml(raw);
      line = line.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
      const heading = line.match(/^(#{1,3})\s+(.+)/);
      if (heading) { if (inList) { html.push("</ul>"); inList=false; } const level=heading[1].length; const id=heading[2].replace(/<[^>]+>/g,"").toLowerCase().replace(/[^a-z0-9\u00C0-\u024f]+/g,"-"); html.push(`<h${level} id="${id}">${heading[2]}</h${level}>`); }
      else if (/^-\s+/.test(line)) { if (!inList) { html.push("<ul>"); inList=true; } html.push(`<li>${line.replace(/^-\s+/,"")}</li>`); }
      else { if (inList) { html.push("</ul>"); inList=false; } if (/^&gt;\s+/.test(line)) html.push(`<blockquote>${line.replace(/^&gt;\s+/,"")}</blockquote>`); else if (line.trim()) html.push(`<p>${line}</p>`); }
    });
    if (inList) html.push("</ul>"); return html.join("");
  };
  const updateWikiPreview = (panel = grid.querySelector("[data-knowledge-center]")) => {
    if (!panel) return; const source = panel.querySelector("[data-wiki-content]")?.value || ""; const preview = panel.querySelector("[data-wiki-preview]"); if (preview) preview.innerHTML = markdownToHtml(source);
    const words = source.trim() ? source.trim().split(/\s+/).length : 0; const headings = (source.match(/^#{1,3}\s+/gm)||[]).length;
    const wordNode=panel.querySelector("[data-wiki-word-count]"); if(wordNode) wordNode.textContent=words; const readNode=panel.querySelector("[data-wiki-read-time]"); if(readNode) readNode.textContent=Math.max(1,Math.ceil(words/220)); const headingNode=panel.querySelector("[data-wiki-heading-count]"); if(headingNode) headingNode.textContent=headings;
    const toc=panel.querySelector("[data-wiki-toc]"); if(toc) { const matches=[...source.matchAll(/^(#{1,3})\s+(.+)$/gm)]; toc.innerHTML=matches.map((match)=>`<a href="#${escapeHtml(match[2].toLowerCase().replace(/[^a-z0-9\u00C0-\u024f]+/g,"-"))}" style="--level:${match[1].length}">${escapeHtml(match[2])}</a>`).join("")||"<p>Chưa có đề mục.</p>"; }
  };
  const communityCacheKey=()=>{try{const account=JSON.parse(localStorage.getItem("hh-auth-user")||"{}");return `hh-community-center:${account.id||account.email||"guest"}`;}catch{return "hh-community-center:guest";}};
  const readCommunityState=()=>{try{return JSON.parse(localStorage.getItem(communityCacheKey())||"{}");}catch{return {};}};
  const communityDefaults=()=>[{id:"welcome",author:{name:"Nhhoang"},createdAt:new Date(Date.now()-36e5).toISOString(),topic:"Thông báo",privacy:"public",pinned:true,content:"Chào mừng bạn đến HH Community. Đây là nơi chia sẻ ý tưởng, kết nối thành viên và cùng xây dựng hệ sinh thái HH.",reactionCount:12,viewerReaction:"",comments:[{id:"c1",author:{name:"Thành viên HH"},text:"Giao diện cộng đồng rất đẹp!",createdAt:new Date(Date.now()-18e5).toISOString()}]},{id:"update",author:{name:"HH Team"},createdAt:new Date(Date.now()-72e5).toISOString(),topic:"Website",privacy:"public",content:"AI Center, Media Center, Project Center và Wiki đã được nâng cấp. Hãy chia sẻ tính năng bạn muốn thấy tiếp theo.",reactionCount:8,viewerReaction:"",comments:[]}];
  const ensureCommunityState=()=>{const state=readCommunityState();if(!state.posts)state.posts=communityDefaults();return state;};
  const writeCommunityState=(state)=>localStorage.setItem(communityCacheKey(),JSON.stringify(state));
  let communityLoadTimer=0;
  const communityApi=async(options={})=>{if(!REALTIME_URL)throw new Error("Backend cộng đồng chưa được cấu hình.");const token=window.HHAuthSession?.token?.() || "";const response=await fetch(`${REALTIME_URL}/api/community${options.query||""}`,{method:options.method||"GET",headers:{...(options.body?{"Content-Type":"application/json"}:{}),...(token?{Authorization:`Bearer ${token}`}:{})},body:options.body?JSON.stringify(options.body):undefined,cache:"no-store"});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"Không thể kết nối cộng đồng.");return data;};
  const loadCommunityFeed=async({silent=false}={})=>{const panel=grid.querySelector("[data-community-center]");if(!panel)return;const status=panel.querySelector("[data-community-status]");try{const data=await communityApi();const state=ensureCommunityState();state.remotePosts=data.posts||[];state.remoteStories=data.stories||[];state.communitySuggestions=data.suggestions||[];state.communityNotifications=data.notifications||[];state.communityNotificationSettings=data.notificationSettings||state.communityNotificationSettings||{};state.communityTrendingHashtags=data.trendingHashtags||[];state.communityGroups=data.groups||[];state.communityEvents=data.events||[];state.lastSync=Date.now();writeCommunityState(state);const list=panel.querySelector("[data-community-posts]");if(list)list.innerHTML=(state.remotePosts.length?state.remotePosts:communityDefaults()).map(communityPostMarkup).join("");const stories=panel.querySelector(".community-stories");if(stories)stories.innerHTML=`<button class="community-story story-create interactive" type="button" data-story-create><span>＋</span><strong>Tạo tin</strong><small>Chia sẻ 24 giờ</small></button>${state.remoteStories.map(communityStoryMarkup).join("")||[["Nhhoang","HH"],["AI Creator","AI"],["Music Studio","MS"]].map(([name,initials],index)=>`<button class="community-story interactive is-demo" type="button" data-story-demo="${index}"><span>${initials}</span><strong>${name}</strong><small>Tin nổi bật</small></button>`).join("")}`;const suggestionBox=panel.querySelector(".community-side>section:nth-child(2)");if(suggestionBox){suggestionBox.querySelectorAll(":scope>article,:scope>.community-empty-suggestions").forEach((item)=>item.remove());suggestionBox.insertAdjacentHTML("beforeend",state.communitySuggestions.length?state.communitySuggestions.map(communitySuggestionMarkup).join(""):'<p class="community-empty-suggestions">Chưa có tài khoản khác để gợi ý.</p>');}const heroActions=panel.querySelector(".community-hero-actions");let notificationButton=heroActions?.querySelector("[data-community-notifications]");if(heroActions&&!notificationButton){notificationButton=document.createElement("button");notificationButton.className="community-notification-button interactive";notificationButton.type="button";notificationButton.dataset.communityNotifications="";heroActions.insertBefore(notificationButton,heroActions.lastElementChild);}if(notificationButton)notificationButton.innerHTML=`Thông báo${data.unread?`<b>${data.unread}</b>`:""}`;if(status)status.textContent=`Đã đồng bộ ${state.remotePosts.length} bài viết · ${new Date().toLocaleTimeString("vi-VN")}`;}catch(error){if(status)status.textContent=`Bản tin dự phòng · ${error.message}`;}if(!silent){clearInterval(communityLoadTimer);communityLoadTimer=setInterval(()=>{if(grid.isConnected&&grid.querySelector("[data-community-center]"))loadCommunityFeed({silent:true});else clearInterval(communityLoadTimer);},30000);}};
  const communityMutate=async(body)=>{let payload=body;if(body?.action==="create"&&!body.commentPermission){const form=grid.querySelector("[data-community-form]");const commentPermission=form?.querySelector('[data-v2-composer-value="commentPermission"]')?.value||"everyone";payload={...body,commentPermission};}const data=await communityApi({method:"POST",body:payload});await loadCommunityFeed({silent:true});return data;};
  const loadCommunityFeedMode=async(mode="ranked")=>{const panel=grid.querySelector("[data-community-center]");if(!panel)return;const normalized=["ranked","latest","friends"].includes(mode)?mode:"ranked";const status=panel.querySelector("[data-community-status]");try{if(status)status.textContent="Đang sắp xếp bảng tin...";const data=await communityApi({query:`?feed=${encodeURIComponent(normalized)}`});const state=ensureCommunityState();state.remotePosts=data.posts||[];state.communityFeedMode=normalized;writeCommunityState(state);const list=panel.querySelector("[data-community-posts]");if(list)list.innerHTML=(state.remotePosts.length?state.remotePosts:communityDefaults()).map(communityPostMarkup).join("");if(status)status.textContent=`${normalized==="latest"?"Mới nhất":normalized==="friends"?"Bạn bè":"Dành cho bạn"} · ${state.remotePosts.length} bài viết`;}catch(error){if(status)status.textContent=error.message;throw error;}};
   window.HHCommunity={refresh:loadCommunityFeed,loadMode:loadCommunityFeedMode,mutate:communityMutate,api:communityApi,uploadMedia:communityUploadMedia,state:ensureCommunityState,notice:communityNotice};
  const readUserState=()=>{try{return JSON.parse(localStorage.getItem("hh-user-dashboard")||"{}");}catch{return {};}};
  const writeUserState=(state)=>localStorage.setItem("hh-user-dashboard",JSON.stringify(state));
  let adminUsersCache=[];
  const adminUserDate=(value)=>value?new Date(value).toLocaleString("vi-VN"):"Chưa có";
  const renderAdminUsers=(panel,query="")=>{
    const target=panel?.querySelector("[data-admin-users]");if(!target)return;
    const normalized=query.trim().toLowerCase();
    const users=adminUsersCache.filter((item)=>!normalized||`${item.name} ${item.email} ${item.provider}`.toLowerCase().includes(normalized));
    target.innerHTML=users.length?users.map((item)=>`<tr><td><div class="admin-user-identity"><span>${item.avatar?`<img src="${escapeHtml(item.avatar)}" alt="">`:escapeHtml((item.name||"HH").slice(0,2).toUpperCase())}</span><div><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.email)}</small></div></div></td><td><span class="admin-provider">${escapeHtml(item.provider==="local"?"Email":item.provider)}</span></td><td>${item.consent?'<span class="admin-consent yes">Đã đồng ý</span>':'<span class="admin-consent">Chưa đồng ý</span>'}</td><td>${adminUserDate(item.createdAt)}</td><td>${adminUserDate(item.lastLoginAt)}</td><td><span class="admin-online ${item.online?"is-online":""}"><i></i>${item.online?"Online":"Offline"}</span></td></tr>`).join(""):'<tr><td colspan="6">Không tìm thấy tài khoản phù hợp.</td></tr>';
  };
  const loadAdminUsers=async()=>{
    const panel=grid.querySelector("[data-admin-panel]");if(!panel||!REALTIME_URL)return;
    const token=window.HHAuthSession?.token?.() || "";
    const response=await fetch(`${REALTIME_URL}/api/platform/users`,{headers:{Authorization:`Bearer ${token}`},cache:"no-store"});
    const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"Không thể tải danh sách tài khoản.");
    adminUsersCache=data.users||[];
    const search=panel.querySelector("[data-admin-user-search]");
    if(search&&!search.dataset.bound){search.dataset.bound="true";search.addEventListener("input",()=>renderAdminUsers(panel,search.value));}
    renderAdminUsers(panel,search?.value||"");
    const total=panel.querySelector("[data-admin-user-total]");if(total)total.textContent=`${data.stats?.total||0} tài khoản`;
    const online=panel.querySelector("[data-admin-user-online]");if(online)online.textContent=`${data.stats?.online||0} online`;
    const updated=panel.querySelector("[data-admin-user-updated]");if(updated)updated.textContent=`Cập nhật ${new Date(data.checkedAt).toLocaleTimeString("vi-VN")}`;
  };
  const loadAdminSummary=async()=>{
    const panel=grid.querySelector("[data-admin-panel]");if(!panel||!REALTIME_URL)return;const status=panel.querySelector("[data-admin-status]");
    try{const token=window.HHAuthSession?.token?.() || "";const response=await fetch(`${REALTIME_URL}/api/platform/summary`,{headers:{...(token?{Authorization:`Bearer ${token}`}:{})},cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Không có quyền quản trị");const access=panel.querySelector("[data-admin-access]");if(access)access.textContent="Đã xác minh chủ sở hữu";const audience=data.audience||{};if(status)status.textContent=`Realtime · ${audience.onlineVisitors??0} đang hoạt động (${audience.onlineRegistered??0} đã đăng nhập) · cập nhật ${new Date(data.checkedAt).toLocaleString("vi-VN")}`;const labels=["Tài khoản đăng ký","Đang hoạt động","Đang đăng nhập","Sự kiện"];const values=[audience.registeredUsers??data.counts.users,audience.onlineVisitors,audience.onlineRegistered,data.counts.events];panel.querySelectorAll("[data-admin-metrics] article").forEach((card,index)=>{const label=card.querySelector("span");if(label)label.textContent=labels[index];const value=card.querySelector("strong");if(value)value.textContent=values[index]??0;const note=card.querySelector("small");if(note)note.textContent=index===1||index===2?"2 phút gần nhất":"MongoDB";});const visitors=panel.querySelector("[data-admin-visitors]");if(visitors)visitors.innerHTML=(audience.activeVisitors||[]).map((item)=>`<p><i></i><span>${escapeHtml(item.name)}${item.email?` · ${escapeHtml(item.email)}`:""}<small>${escapeHtml(item.page||"/")}</small></span><small>${new Date(item.lastSeenAt).toLocaleTimeString("vi-VN")}</small></p>`).join("")||"<p>Chưa có người hoạt động trong 2 phút gần nhất.</p>";const events=panel.querySelector("[data-admin-events]");if(events)events.innerHTML=(data.recentEvents||[]).map((item)=>`<p><i></i><span>${escapeHtml(item.type||"event")}${item.moduleId?` · ${escapeHtml(item.moduleId)}`:""}</span><small>${new Date(item.createdAt).toLocaleString("vi-VN")}</small></p>`).join("")||"<p>Chưa có sự kiện.</p>";panel.querySelectorAll(".admin-service").forEach((item)=>{item.classList.add("online");item.querySelector("b").textContent="Hoạt động";});loadAdminUsers().catch(()=>{});if(!adminRealtimeTimer)adminRealtimeTimer=setInterval(()=>{const activePanel=grid.querySelector("[data-admin-panel]");if(activePanel&&!activePanel.closest("[hidden]"))loadAdminSummary();},15000);}
    catch(error){const access=panel.querySelector("[data-admin-access]");if(access)access.textContent="Quyền truy cập bị giới hạn";if(status)status.textContent=error.message;}
  };
  const readCart=()=>{try{return JSON.parse(localStorage.getItem("hh-store-cart")||"[]");}catch{return [];}};
  const writeCart=(cart)=>localStorage.setItem("hh-store-cart",JSON.stringify(cart));
  let storeProductsCache=[];let cloudFilesCache=[];
  const renderCart=()=>{const panel=grid.querySelector("[data-store]");if(!panel)return;const cart=readCart();const count=panel.querySelector("[data-cart-count]");if(count)count.textContent=cart.reduce((sum,item)=>sum+item.quantity,0);const list=panel.querySelector("[data-cart-items]");if(list)list.innerHTML=cart.length?cart.map((item)=>`<article><div><strong>${escapeHtml(item.title)}</strong><span>${item.price.toLocaleString("vi-VN")} ₫ × ${item.quantity}</span></div><button class="interactive" type="button" data-cart-remove="${item.id}">×</button></article>`).join(""):"<p>Chưa có sản phẩm.</p>";const total=cart.reduce((sum,item)=>sum+item.price*item.quantity,0);const totalNode=panel.querySelector("[data-cart-total]");if(totalNode)totalNode.textContent=`${total.toLocaleString("vi-VN")} ₫`;};
  const loadStoreProducts=async()=>{const panel=grid.querySelector("[data-store]");if(!panel)return;try{const response=await fetch(`${REALTIME_URL}/api/store/products`,{cache:"no-store"});const data=await response.json();storeProductsCache=data.products||[];const list=panel.querySelector("[data-store-products]");if(list)list.innerHTML=storeProductsCache.map((item,index)=>`<article class="product-card" data-product-type="${item.type}" data-product-search="${escapeHtml(item.title.toLowerCase())}"><div class="product-art"><span>${["HH","AI","PRO"][index]||"HH"}</span><b>${item.type}</b></div><div><span>${item.price===0?"MIỄN PHÍ":item.type.toUpperCase()}</span><h5>${escapeHtml(item.title)}</h5><p>${item.type==="membership"?"Quyền truy cập nội dung và cập nhật dành cho creator.":"Sản phẩm số thuộc hệ sinh thái HH."}</p><strong>${item.price?`${item.price.toLocaleString("vi-VN")} ₫`:"Miễn phí"}</strong></div><button class="button primary interactive" type="button" data-product-add="${item.id}">${item.price===0?"Thêm vào thư viện":"Thêm giỏ hàng"}</button></article>`).join("");renderCart();}catch(error){const list=panel.querySelector("[data-store-products]");if(list)list.innerHTML=`<p>Không tải được Store API: ${escapeHtml(error.message)}</p>`;}};
  const loadCloudFiles=async()=>{const panel=grid.querySelector("[data-cloud]");if(!panel||!REALTIME_URL)return;const status=panel.querySelector("[data-cloud-status]");try{const token=window.HHAuthSession?.token?.() || "";const response=await fetch(`${REALTIME_URL}/api/storage/files`,{headers:{Authorization:`Bearer ${token}`},cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Cloud lỗi");cloudFilesCache=data.files||[];if(status)status.textContent="Đã đồng bộ";const list=panel.querySelector("[data-cloud-files]");if(list)list.innerHTML=cloudFilesCache.length?cloudFilesCache.map((item)=>`<button class="cloud-file-row interactive" type="button" data-cloud-file="${item._id}" data-cloud-search-text="${escapeHtml(item.name.toLowerCase())}"><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(item.mimeType)}</span><span>${Number(item.size||0).toLocaleString("vi-VN")} B</span><span>${new Date(item.createdAt).toLocaleDateString("vi-VN")}</span><b>›</b></button>`).join(""):"<p>Kho của bạn đang trống.</p>";}catch(error){if(status)status.textContent="Chưa kết nối";const list=panel.querySelector("[data-cloud-files]");if(list)list.innerHTML=`<p>${escapeHtml(error.message)}</p>`;}};
  const uploadCloudText=async(name,mimeType,content,size)=>{if(!REALTIME_URL)throw new Error("Backend chưa cấu hình");const token=window.HHAuthSession?.token?.() || "";const response=await fetch(`${REALTIME_URL}/api/storage/files`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({name,mimeType,content,size})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Upload thất bại");return data.file;};
  const loadDeveloperData=async()=>{const panel=grid.querySelector("[data-developer]");if(!panel)return;try{const [commits,pages,api]=await Promise.all([fetch("https://api.github.com/repos/hoangdaika13/hoangdaika13.github.io/commits?per_page=10",{headers:{Accept:"application/vnd.github+json"}}).then((res)=>res.json()),fetch("https://hoang8.com",{method:"HEAD",cache:"no-store"}),fetch(`${REALTIME_URL}/api/store/products`,{cache:"no-store"})]);panel.querySelector("[data-dev-pages]").textContent=pages.ok?"Online":"Lỗi";panel.querySelector("[data-dev-api]").textContent=api.ok?"Online":"Lỗi";const list=panel.querySelector("[data-dev-commits]");if(list)list.innerHTML=Array.isArray(commits)?commits.map((item)=>`<article><code>${item.sha.slice(0,7)}</code><div><strong>${escapeHtml(item.commit.message.split("\n")[0])}</strong><span>${escapeHtml(item.commit.author.name)} · ${new Date(item.commit.author.date).toLocaleString("vi-VN")}</span></div><a href="${item.html_url}" target="_blank" rel="noopener">Mở</a></article>`).join(""):"<p>GitHub API chưa phản hồi.</p>";}catch{panel.querySelector("[data-dev-pages]").textContent="Offline";panel.querySelector("[data-dev-api]").textContent="Offline";}};
  const loadSecurityData=async()=>{const panel=grid.querySelector("[data-security]");if(!panel||!REALTIME_URL)return;try{const token=window.HHAuthSession?.token?.() || "";const response=await fetch(`${REALTIME_URL}/api/auth/me`,{headers:{Authorization:`Bearer ${token}`},cache:"no-store"});const data=await response.json();if(!response.ok||!data.user)throw new Error("Phiên đăng nhập không còn hợp lệ.");const list=panel.querySelector("[data-login-history]");if(list)list.innerHTML=(data.loginHistory||[]).map((item)=>`<article><i></i><div><strong>${escapeHtml(item.userAgent||"Thiết bị không xác định")}</strong><span>${new Date(item.createdAt).toLocaleString("vi-VN")} · ${escapeHtml(String(item.forwardedFor||"").split(",")[0])}</span></div></article>`).join("")||"<p>Chưa có lịch sử đăng nhập được ghi nhận.</p>";const score=panel.querySelector("[data-security-score]");if(score)score.textContent=data.user.provider==="local"?"88":"92";const alert=panel.querySelector("[data-security-alert]");if(alert){alert.querySelector("strong").textContent="Phiên đã được máy chủ xác minh";alert.querySelector("span").textContent="JWT 12 giờ · chống thử mật khẩu · có thể thu hồi phiên · API giới hạn nguồn truy cập";}}catch(error){const list=panel.querySelector("[data-login-history]");if(list)list.innerHTML=`<p>${escapeHtml(error.message)}</p>`;const score=panel.querySelector("[data-security-score]");if(score)score.textContent="0";}};
  const securityAuthApi=async(path,options={})=>{if(!REALTIME_URL)throw new Error("Backend bảo mật chưa được cấu hình.");const token=window.HHAuthSession?.token?.()||"";const response=await fetch(`${REALTIME_URL}${path}`,{...options,credentials:"include",cache:"no-store",headers:{...(options.body?{"Content-Type":"application/json"}:{}),...(token?{Authorization:`Bearer ${token}`}:{})}});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"Không thể cập nhật Trung tâm bảo mật.");return data;};
  const securityDate=(value)=>value?new Date(value).toLocaleString("vi-VN"):"Chưa sử dụng";
  const loadSecuritySessions=async(security=grid.querySelector("[data-security]"))=>{const target=security?.querySelector("[data-security-sessions]");if(!target)return;target.innerHTML="<p>Đang tải các phiên đã đăng nhập...</p>";try{const data=await securityAuthApi("/api/auth/sessions");target.innerHTML=data.sessions?.length?data.sessions.map((item)=>`<article class="security-device ${item.current?"is-current":""}"><span>${item.current?"THIẾT BỊ NÀY":"THIẾT BỊ ĐÃ ĐĂNG NHẬP"}</span><div><strong>${escapeHtml(item.device?.label||item.device?.browser||"Thiết bị")}</strong><small>${escapeHtml(item.device?.ip||"")} · Hoạt động ${securityDate(item.lastSeenAt)}</small></div>${item.current?'<b>Đang dùng</b>':`<button class="interactive" type="button" data-security-session-revoke="${escapeHtml(item.id)}">Thu hồi</button>`}</article>`).join(""):"<p>Không có phiên đăng nhập đang hoạt động.</p>";}catch(error){target.innerHTML=`<p>${escapeHtml(error.message)}</p>`;}};
  const loadSecurityPasskeys=async(security=grid.querySelector("[data-security]"))=>{const target=security?.querySelector("[data-security-passkeys]");if(!target)return;target.innerHTML="<p>Đang tải Passkey...</p>";try{const data=await securityAuthApi("/api/auth/passkeys");target.innerHTML=data.passkeys?.length?data.passkeys.map((item)=>`<article class="security-device"><span>PASSKEY</span><div><strong>${escapeHtml(item.name||"Passkey")}</strong><small>Tạo ${securityDate(item.createdAt)} · Dùng gần nhất ${securityDate(item.lastUsedAt)}</small></div><button class="interactive" type="button" data-security-passkey-revoke="${escapeHtml(item.id)}">Thu hồi</button></article>`).join(""):"<div class=\"security-empty\"><strong>Chưa có Passkey</strong><p>Tạo Passkey để đăng nhập bằng vân tay, khuôn mặt hoặc PIN của thiết bị.</p></div>";}catch(error){target.innerHTML=`<p>${escapeHtml(error.message)}</p>`;}};
  const addSecurityPasskey=async(security)=>{if(!window.PublicKeyCredential||!navigator.credentials)throw new Error("Trình duyệt hoặc thiết bị này chưa hỗ trợ Passkey.");const options=await securityAuthApi("/api/auth/passkey-register-options",{method:"POST",body:"{}"});const credential=await navigator.credentials.create({publicKey:window.HHAuthPlatform.publicKeyOptions(options.options)});await securityAuthApi("/api/auth/passkey-register-verify",{method:"POST",body:JSON.stringify({requestId:options.requestId,response:window.HHAuthPlatform.credentialJSON(credential),name:`${navigator.platform||"Thiết bị"} Passkey`})});await loadSecurityPasskeys(security);};
  let smartSearchIndex=[];
  const updateSmartIndex=()=>{smartSearchIndex=[...modules.map((item)=>({type:"module",title:item.title,description:item.description,id:item.id})),...(ensureProjectState().projects||[]).map((item)=>({type:"project",title:item.name,description:item.description,id:item.id})),...(ensureWikiState().articles||[]).map((item)=>({type:"article",title:item.title,description:`${item.category} ${(item.tags||[]).join(" ")}`,id:item.id})),...(readMediaState().items||[]).map((item)=>({type:"media",title:item.title,description:item.source||item.category,id:item.id})),...cloudFilesCache.map((item)=>({type:"file",title:item.name,description:item.mimeType,id:String(item._id)})),{type:"setting",title:"Cài đặt neon",description:"Hiệu ứng giao diện",id:"neon"},{type:"setting",title:"Thông báo",description:"Email Push Discord Telegram",id:"notifications"}];const panel=grid.querySelector("[data-smart-search]");if(panel)panel.querySelectorAll("[data-smart-filter-count]").forEach((node)=>node.textContent=node.dataset.smartFilterCount==="all"?smartSearchIndex.length:smartSearchIndex.filter((item)=>item.type===node.dataset.smartFilterCount).length);};
  const renderSmartSearch=(query,filter="all")=>{const panel=grid.querySelector("[data-smart-search]");if(!panel)return;const normalized=query.trim().toLowerCase();let results=smartSearchIndex.filter((item)=>(filter==="all"||item.type===filter)&&(!normalized||`${item.title} ${item.description}`.toLowerCase().includes(normalized)));const sort=panel.querySelector("[data-smart-sort]")?.value;if(sort==="name")results.sort((a,b)=>a.title.localeCompare(b.title));if(sort==="type")results.sort((a,b)=>a.type.localeCompare(b.type));const summary=panel.querySelector("[data-smart-summary]");if(summary)summary.textContent=`${results.length} kết quả${normalized?` cho “${query}”`:""}`;const list=panel.querySelector("[data-smart-results]");if(list)list.innerHTML=results.length?results.slice(0,50).map((item,index)=>`<button class="smart-result interactive" type="button" data-smart-result="${index}" data-smart-item='${escapeHtml(JSON.stringify(item))}'><span>${item.type.toUpperCase()}</span><div><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.description||"")}</p></div><b>›</b></button>`).join(""):'<div class="smart-empty"><span>⌕</span><strong>Không tìm thấy kết quả</strong><p>Thử từ khóa hoặc bộ lọc khác.</p></div>';};

  const mediaDefaults = () => [
    { id: "hh-ai-cover", title: "Kịch bản AI Studio", type: "image", category: "images", url: "assets/kich-ban-ai.png", source: "HH Projects", favorite: true, route: "/create/ai-script" },
    { id: "hh-ambient", title: "HH Neon Ambient", type: "audio", category: "music", url: "", source: "Music Engine", favorite: false },
    { id: "hh-profile", title: "Nhhoang · HH Neon Platform", type: "link", category: "gallery", url: "https://hoang8.com", source: "Website", favorite: false }
  ];
  const mediaSessionItems = new Map();
  const MEDIA_DB_NAME="hh-media-library";
  const openMediaDatabase=()=>new Promise((resolve,reject)=>{if(!("indexedDB" in window))return reject(new Error("Trình duyệt không hỗ trợ lưu media cục bộ."));const request=indexedDB.open(MEDIA_DB_NAME,1);request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains("files"))db.createObjectStore("files",{keyPath:"id"});};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error||new Error("Không thể mở thư viện media."));});
  const mediaDbTransaction=async(mode,work)=>{const db=await openMediaDatabase();return new Promise((resolve,reject)=>{const transaction=db.transaction("files",mode);const store=transaction.objectStore("files");let result;try{result=work(store);}catch(error){db.close();reject(error);return;}transaction.oncomplete=()=>{db.close();resolve(result?.result);};transaction.onerror=()=>{db.close();reject(transaction.error||new Error("Không thể cập nhật thư viện media."));};});};
  const mediaDbPut=(item)=>mediaDbTransaction("readwrite",(store)=>store.put(item));
  const mediaDbDelete=(id)=>mediaDbTransaction("readwrite",(store)=>store.delete(id));
  const mediaDbList=()=>mediaDbTransaction("readonly",(store)=>store.getAll());
  const mediaDbFavorite=async(id,favorite)=>{const db=await openMediaDatabase();return new Promise((resolve,reject)=>{const transaction=db.transaction("files","readwrite");const store=transaction.objectStore("files");const request=store.get(id);request.onsuccess=()=>{if(request.result)store.put({...request.result,favorite});};transaction.oncomplete=()=>{db.close();resolve();};transaction.onerror=()=>{db.close();reject(transaction.error);};});};
  const hydrateMediaLibrary=async()=>{try{const records=await mediaDbList();for(const [id,item] of mediaSessionItems){if(item.persistent){URL.revokeObjectURL(item.url);mediaSessionItems.delete(id);}}records.forEach((record)=>{const url=URL.createObjectURL(record.file);mediaSessionItems.set(record.id,{id:record.id,title:record.title,type:record.type,category:record.category,url,source:`${(record.size/1024/1024).toFixed(1)} MB · Đã lưu trên thiết bị`,favorite:Boolean(record.favorite),local:true,persistent:true});});refreshMediaCenter();}catch(error){const panel=grid.querySelector("[data-media-center]");const activity=panel?.querySelector("[data-media-activity]");if(activity)activity.innerHTML=`<p>${escapeHtml(error.message)}</p>`;}};
  const readMediaState = () => {
    try {
      const state = JSON.parse(localStorage.getItem("hh-media-center") || "{}");
      return { items: Array.isArray(state.items) && state.items.length ? state.items : mediaDefaults(), playlists: Array.isArray(state.playlists) && state.playlists.length ? state.playlists : [{ name: "Yêu thích", items: [] }, { name: "Xem sau", items: [] }], activity: state.activity || [] };
    } catch { return { items: mediaDefaults(), playlists: [{ name: "Yêu thích", items: [] }, { name: "Xem sau", items: [] }], activity: [] }; }
  };
  const writeMediaState = (state, activity) => {
    if (activity) state.activity = [`${new Date().toLocaleTimeString("vi-VN")} · ${activity}`, ...(state.activity || [])].slice(0, 20);
    localStorage.setItem("hh-media-center", JSON.stringify(state));
  };
  const mediaItemById = (id) => mediaSessionItems.get(id) || readMediaState().items.find((item) => item.id === id);
  const mediaCardMarkup = (item) => `<article class="media-card interactive-card" data-media-id="${escapeHtml(item.id)}" data-media-category="${escapeHtml(item.category || item.type)}" data-media-search-text="${escapeHtml(`${item.title} ${item.source} ${item.type}`.toLowerCase())}"><button class="media-cover interactive" type="button" data-media-open="${escapeHtml(item.id)}">${item.type === "image" ? `<img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.title)}">` : item.thumbnail ? `<img src="${escapeHtml(item.thumbnail)}" alt="${escapeHtml(item.title)}">` : `<span class="media-type-icon">${item.type === "audio" ? "♫" : item.type === "video" ? "▶" : "↗"}</span>`}<i>${escapeHtml(item.category || item.type)}</i></button><div class="media-card-info"><div><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.source || "Nguồn cá nhân")}</span></div><button class="interactive ${item.favorite ? "active" : ""}" type="button" data-media-favorite="${escapeHtml(item.id)}" aria-label="Yêu thích">${item.favorite ? "♥" : "♡"}</button></div><div class="media-card-actions"><button class="interactive" type="button" data-media-open="${escapeHtml(item.id)}">Mở</button><button class="interactive" type="button" data-media-queue="${escapeHtml(item.id)}">+ Playlist</button><button class="interactive" type="button" data-media-more="${escapeHtml(item.id)}">•••</button></div></article>`;
  const refreshMediaCenter = () => {
    const panel = grid.querySelector("[data-media-center]");
    if (!panel) return;
    const state = readMediaState();
    const allItems = [...state.items, ...mediaSessionItems.values()];
    const mediaGrid = panel.querySelector("[data-media-grid]");
    if (mediaGrid) mediaGrid.innerHTML = allItems.map(mediaCardMarkup).join("");
    const total = panel.querySelector("[data-media-total]"); if (total) total.textContent = allItems.length;
    const favorites = panel.querySelector("[data-media-favorites]"); if (favorites) favorites.textContent = allItems.filter((item) => item.favorite).length;
    const activity = panel.querySelector("[data-media-activity]"); if (activity) activity.innerHTML = state.activity.slice(0, 5).map((item) => `<p>${escapeHtml(item)}</p>`).join("") || "<p>Chưa có hoạt động.</p>";
    const playlists = panel.querySelector("[data-media-playlists]"); if (playlists) playlists.innerHTML = state.playlists.map((list, index) => `<button class="interactive" type="button" data-media-playlist="${index}"><span>▤</span><div><strong>${escapeHtml(list.name)}</strong><small>${(list.items || []).length} mục</small></div></button>`).join("");
  };
  const youtubeIdOf = (url) => {
    try { const parsed = new URL(url); if (parsed.hostname.includes("youtu.be")) return parsed.pathname.split("/")[1]; if (parsed.hostname.includes("youtube")) return parsed.searchParams.get("v") || parsed.pathname.split("/").filter(Boolean).pop(); } catch {} return "";
  };
  const openMediaItem = (item) => {
    if (item?.route || item?.id === "hh-ai-cover") {
      location.hash = `#${item.route || "/create/ai-script"}`;
      return;
    }
    const panel = grid.querySelector("[data-media-center]");
    const stage = panel?.querySelector("[data-media-preview]");
    if (!stage || !item) return;
    const youtubeId = youtubeIdOf(item.url);
    let content = "";
    if (youtubeId) content = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId)}" title="${escapeHtml(item.title)}" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
    else if (item.type === "image") content = `<img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.title)}">`;
    else if (item.type === "video") content = `<video src="${escapeHtml(item.url)}" controls playsinline></video>`;
    else if (item.type === "audio" && item.url) content = `<div class="media-audio-art"><span>♫</span><strong>${escapeHtml(item.title)}</strong></div><audio src="${escapeHtml(item.url)}" controls></audio>`;
    else if (item.id === "hh-ambient") content = `<div class="media-audio-art"><span>♫</span><strong>Trình phát nhạc nền HH</strong><p>Dùng bộ chọn nhạc ở cuối trang để phát 20 bản ambient.</p></div>`;
    else content = `<div class="media-link-preview"><span>↗</span><strong>${escapeHtml(item.title)}</strong><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener">Mở liên kết</a></div>`;
    stage.innerHTML = content;
    const title = panel.querySelector("[data-media-preview-title]"); if (title) title.textContent = item.title;
    const source = panel.querySelector("[data-media-preview-source]"); if (source) source.textContent = item.source || item.category;
    const state = readMediaState(); writeMediaState(state, `Đã mở ${item.title}`);
  };

  const downloadPlatformOf = (value) => {
    try {
      const host = new URL(value).hostname.toLowerCase();
      if (host.includes("youtu")) return "YouTube";
      if (host.includes("tiktok")) return "TikTok";
      if (host.includes("facebook") || host.includes("fb.watch")) return "Facebook";
      if (host.includes("instagram")) return "Instagram";
      if (host.includes("twitter") || host === "x.com" || host.endsWith(".x.com")) return "X / Twitter";
      if (host.includes("reddit")) return "Reddit";
      if (host.includes("vimeo")) return "Vimeo";
      if (host.includes("soundcloud")) return "SoundCloud";
      if (host.includes("twitch")) return "Twitch";
      if (host.includes("pinterest")) return "Pinterest";
      if (host.includes("tumblr")) return "Tumblr";
      if (host.includes("bilibili")) return "Bilibili";
      return host.replace(/^www\./, "");
    } catch { return "Link chưa hợp lệ"; }
  };

  const downloadPanel = () => grid.querySelector("[data-social-downloader]");
  const downloadHistory = () => {
    try { return JSON.parse(localStorage.getItem("hh-download-history") || "[]"); } catch { return []; }
  };
  const updateDownloadHistory = (items) => {
    localStorage.setItem("hh-download-history", JSON.stringify(items.slice(0, 20)));
    const panel = downloadPanel();
    const list = panel?.querySelector("[data-download-history]");
    const count = panel?.querySelector("[data-download-count]");
    if (count) count.textContent = `${items.length} mục`;
    if (list) list.innerHTML = items.length ? items.slice(0, 8).map((item) => `
      <button class="download-history-item interactive" type="button" data-download-history-url="${escapeHtml(item.url)}">
        <span>${escapeHtml(item.platform)}</span><strong>${escapeHtml(item.title || item.url)}</strong><small>${escapeHtml(item.time)}</small>
      </button>`).join("") : "<p>Chưa có lượt tải trên thiết bị này.</p>";
  };
  const showDownloadPreview = (html, state = "") => {
    const preview = downloadPanel()?.querySelector("[data-download-preview]");
    if (!preview) return;
    preview.dataset.state = state;
    preview.innerHTML = html;
  };
  const checkDownloadService = async () => {
    const status = downloadPanel()?.querySelector("[data-download-service]");
    const note = downloadPanel()?.querySelector("[data-download-service-note]");
    if (!status) return;
    if (!REALTIME_URL) { status.textContent = "Chưa kết nối"; if (note) note.textContent = "Thiếu URL backend"; return; }
    try {
      const response = await fetch(`${REALTIME_URL}/api/modules/download-center/actions`, { cache: "no-store" });
      const data = await response.json();
      status.textContent = data.configured ? "Sẵn sàng nhận việc" : "Cần Download Engine";
      if (note) note.textContent = data.configured ? `${data.providers?.length || 0} nguồn được nhận diện` : "Cần VIDEO_DOWNLOADER_API_URL";
      status.closest(".downloader-live")?.classList.toggle("ready", Boolean(data.configured));
    } catch { status.textContent = "Mất kết nối"; if (note) note.textContent = "Không thể kiểm tra backend"; }
  };
  const analyzeDownloadUrl = (value, sourceKind = "single") => {
    const platform = downloadPlatformOf(value);
    if (!/^https?:\/\//i.test(value) || platform === "Link chưa hợp lệ") {
      showDownloadPreview('<div class="download-result error"><span>Lỗi URL</span><strong>Liên kết chưa hợp lệ</strong><p>Hãy dán đầy đủ link bắt đầu bằng https://</p></div>', "error");
      return false;
    }
    const scope = { single: "một bài đăng", collection: "playlist / album", channel: "kênh hoặc hồ sơ" }[sourceKind] || "nguồn đã chọn";
    showDownloadPreview(`<div class="download-result ready"><span>${escapeHtml(platform)}</span><strong>Nguồn đã được nhận diện</strong><p>${escapeHtml(value)}</p><dl class="download-inspector-data"><div><dt>Loại nguồn</dt><dd>${scope}</dd></div><div><dt>Trạng thái</dt><dd>Chờ xác minh quyền tải</dd></div><div><dt>Đầu ra</dt><dd>MP4 / MP3 theo lựa chọn</dd></div></dl><div class="download-result-actions"><a class="interactive" href="${escapeHtml(value)}" target="_blank" rel="noopener">Mở bài gốc</a><button class="interactive" type="button" data-download-copy="${escapeHtml(value)}">Sao chép link</button></div></div>`, "ready");
    return true;
  };
  const requestDownload = async (form) => {
    const url = form.querySelector("[data-download-url]")?.value.trim() || "";
    const sourceKind = form.querySelector("[data-download-source-kind]")?.value || "single";
    if (!analyzeDownloadUrl(url, sourceKind)) return;
    const submit = form.querySelector("[data-download-submit]");
    if (submit) { submit.disabled = true; submit.textContent = "Đang xử lý..."; }
    showDownloadPreview('<div class="download-loading"><i></i><strong>Đang chuẩn bị bản tải</strong><p>Máy chủ đang kiểm tra media và định dạng phù hợp...</p></div>', "loading");
    try {
      if (!REALTIME_URL) throw new Error("Backend chưa được cấu hình.");
      const token = window.HHAuthSession?.token?.() || "";
      const response = await fetch(`${REALTIME_URL}/api/modules/download-center/actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({
          url,
          downloadMode: form.querySelector("[data-download-mode]")?.value,
          videoQuality: form.querySelector("[data-download-quality]")?.value,
          audioBitrate: form.querySelector("[data-download-audio]")?.value,
          sourceKind,
          ownershipConfirmed: Boolean(form.querySelector("[data-download-consent]")?.checked)
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Không thể tạo bản tải.");
      const candidates = data.status === "picker" ? (data.picker || []) : [{ url: data.url, filename: data.filename }];
      const links = candidates.filter((item) => item?.url).slice(0, 20);
      if (!links.length) throw new Error("Máy chủ chưa trả về tệp có thể tải.");
      showDownloadPreview(`<div class="download-result success"><span>Đã sẵn sàng</span><strong>${links.length > 1 ? `${links.length} tệp trong bộ sưu tập` : escapeHtml(links[0].filename || "Media đã xử lý")}</strong><p>Liên kết có thể hết hạn, hãy tải ngay. Tệp do Download Engine cung cấp.</p><div class="download-file-list">${links.map((item, index) => `<a class="interactive" href="${escapeHtml(item.url)}" target="_blank" rel="noopener" download>${escapeHtml(item.filename || `Tải tệp ${index + 1}`)}</a>`).join("")}</div></div>`, "success");
      const history = [{ url, platform: downloadPlatformOf(url), title: links[0].filename || "Media", time: new Date().toLocaleString("vi-VN") }, ...downloadHistory().filter((item) => item.url !== url)];
      updateDownloadHistory(history);
    } catch (error) {
      showDownloadPreview(`<div class="download-result error"><span>Chưa thể tải</span><strong>${escapeHtml(error.message)}</strong><p>Hãy kiểm tra quyền sử dụng và cấu hình Download Engine. HH không bỏ qua DRM, đăng nhập, paywall hoặc giới hạn nền tảng.</p><div class="download-result-actions"><button class="interactive" type="button" data-download-config>Hướng dẫn cấu hình</button><button class="interactive" type="button" data-download-retry>Thử lại</button></div></div>`, "error");
    } finally {
      if (submit) { submit.disabled = false; submit.textContent = "Tạo bản tải"; }
    }
  };

  grid.addEventListener("submit", (event) => {
    const form = event.target.closest("[data-download-form]");
    if (!form) return;
    event.preventDefault();
    requestDownload(form);
  });

  grid.addEventListener("submit",(event)=>{
const communityForm=event.target.closest("[data-community-form]");if(communityForm){event.preventDefault();const input=communityForm.querySelector("[data-community-input]");const content=input?.value.trim();const mediaUrl=communityForm.querySelector("[data-community-media]")?.value.trim();const pending=communityComposerFiles.get(communityForm);const files=pending?.files||[];if(!content&&!mediaUrl&&!files.length)return input?.focus();const option=(name,fallback="")=>communityForm.querySelector(`[data-v2-composer-value="${name}"]`)?.value??fallback;const jsonOption=(name)=>{try{const value=JSON.parse(option(name,"[]"));return Array.isArray(value)?value:[];}catch{return [];}};const button=communityForm.querySelector('[type="submit"]');button.disabled=true;button.textContent=files.length?`Đang tải 0/${files.length}...`:"Đang đăng...";(async()=>{try{const mediaIds=[];for(let index=0;index<files.length;index+=1){button.textContent=`Đang tải ${index+1}/${files.length}...`;const uploaded=await communityUploadMedia(files[index]);mediaIds.push(uploaded.media.id);}button.textContent="Đang đăng...";await communityMutate({action:"create",content,mediaUrl,mediaIds,mediaType:communityForm.querySelector("[data-community-media-type]")?.value,topic:communityForm.querySelector("[data-community-category]")?.value,privacy:communityForm.querySelector("[data-community-privacy]")?.value,audienceIncludeIds:jsonOption("audienceIncludeIds"),audienceExcludeIds:jsonOption("audienceExcludeIds"),feeling:communityForm.querySelector("[data-community-feeling-value]")?.value||"",location:communityForm.querySelector("[data-community-location-value]")?.value||"",pollQuestion:communityForm.querySelector("[data-community-poll-question]")?.value||"",pollOptions:[...communityForm.querySelectorAll("[data-community-poll-option]")].map((field)=>field.value.trim()).filter(Boolean),scheduledAt:option("scheduledAt"),background:option("background"),canReshare:option("canReshare","true")!=="false",commentsEnabled:option("commentsEnabled","true")!=="false",hideReactionCounts:option("hideReactionCounts","false")==="true"});input.value="";const media=communityForm.querySelector("[data-community-media]");if(media)media.value="";const picker=communityForm.querySelector("[data-community-file]");if(picker)picker.value="";communityRenderComposerFiles(communityForm,[]);communityForm.querySelector("[data-community-media-fields]").hidden=true;communityNotice("Bài viết đã xuất hiện trên bảng tin.","success");localStorage.removeItem("hh-community-draft");communityForm.querySelector("[data-social-composer-extra]")?.remove();communityForm.querySelectorAll("[data-community-feeling-value],[data-community-location-value],[data-v2-composer-value]").forEach((field)=>field.remove());}catch(error){communityNotice(error.message,"error");}finally{button.disabled=false;button.textContent="Đăng";}})();return;}
    const commentForm=event.target.closest("[data-comment-form]");if(commentForm){event.preventDefault();const input=commentForm.querySelector("input");const text=input?.value.trim();if(!text)return;const button=commentForm.querySelector("button");button.disabled=true;(async()=>{try{await communityMutate({action:"comment",postId:commentForm.dataset.commentForm,text,parentId:commentForm.dataset.parentId||""});input.value="";communityNotice("Đã gửi bình luận.","success");}catch(error){communityNotice(error.message,"error");}finally{button.disabled=false;}})();return;}
  });

  grid.addEventListener("change", (event) => {
    const aiAttachment = event.target.closest("[data-ai-attach]");
    if (aiAttachment) {
      const files = Array.from(aiAttachment.files || []).slice(0, 4);
      (async () => {
        for (const file of files) {
          if (file.type.startsWith("image/")) {
            if (aiPendingAttachments.filter((item) => item.mimeType.startsWith("image/")).length >= 2) continue;
            if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type) || file.size > 1_500_000) continue;
            const dataUrl = await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result || ""));
              reader.onerror = () => reject(reader.error || new Error("Không thể đọc ảnh."));
              reader.readAsDataURL(file);
            });
            aiPendingAttachments.push({ name: file.name, mimeType: file.type, size: file.size, data: dataUrl.split(",")[1] || "" });
          } else if (file.size <= 256_000) {
            const input = aiPanel()?.querySelector("[data-ai-chat-input]");
            const content = await file.text();
            if (input) input.value = `${input.value}${input.value ? "\n\n" : ""}--- ${file.name} ---\n${content.slice(0, 12000)}`;
            aiPendingAttachments.push({ name: file.name, mimeType: file.type || "text/plain", size: file.size, data: "" });
          }
        }
        renderAIAttachments();
        aiAttachment.value = "";
      })().catch((error) => aiResult("Không thể đọc tệp", error.message));
      return;
    }
    const aiSetting = event.target.closest("[data-ai-model],[data-ai-system-prompt],[data-ai-creativity],[data-ai-google-search]");
    if (aiSetting) {
      const panel = aiSetting.closest("[data-ai-center]");
      const state = readAIState();
      state.model = panel?.querySelector("[data-ai-model]")?.value || state.model;
      state.systemPrompt = panel?.querySelector("[data-ai-system-prompt]")?.value.trim() || state.systemPrompt;
      state.creativity = Number(panel?.querySelector("[data-ai-creativity]")?.value || state.creativity);
      state.useGoogleSearch = Boolean(panel?.querySelector("[data-ai-google-search]")?.checked);
      writeAIState(state);
      return;
    }
    const cloudUpload=event.target.closest("[data-cloud-upload]");if(cloudUpload){const files=Array.from(cloudUpload.files||[]).slice(0,10);(async()=>{for(const file of files){if(file.size>45000){window.alert(`${file.name} vượt giới hạn 45 KB.`);continue;}const content=await file.text();await uploadCloudText(file.name,file.type||"text/plain",content,file.size);}await loadCloudFiles();})().catch((error)=>window.alert(error.message));cloudUpload.value="";return;}
    const communityFile=event.target.closest("[data-community-file]");if(communityFile){const form=communityFile.closest("[data-community-form]");const source=Array.from(communityFile.files||[]);const selected=source.slice(0,12);const accepted=selected.filter((file)=>/^(image|video)\//.test(file.type)&&file.size<=COMMUNITY_MEDIA_LIMIT);if(accepted.length!==source.length)communityNotice(`Đã nhận ${accepted.length}/${source.length} tệp hợp lệ. Tối đa 12 ảnh/video, mỗi tệp nhỏ hơn 2,5 MB.`,"error");communityRenderComposerFiles(form,accepted);return;}
    const avatarUpload=event.target.closest("[data-user-avatar-upload]");if(avatarUpload){const file=avatarUpload.files?.[0];if(!file)return;if(file.size>1024*1024){window.alert("Ảnh avatar cần nhỏ hơn 1 MB.");return;}const reader=new FileReader();reader.onload=()=>{const state=readUserState();state.avatar=reader.result;writeUserState(state);rerenderModule("user-dashboard");};reader.readAsDataURL(file);return;}
    const userToggle=event.target.closest("[data-user-notification],[data-user-setting]");if(userToggle){const state=readUserState();if(userToggle.dataset.userNotification!==undefined){state.notifications=state.notifications||{};state.notifications[userToggle.dataset.userNotification]=userToggle.checked;}else{state.settings=state.settings||{};state.settings[userToggle.dataset.userSetting]=userToggle.checked;}writeUserState(state);return;}
    const widgetToggle=event.target.closest("[data-widget-toggle]");if(widgetToggle){const state=JSON.parse(localStorage.getItem("hh-widgets-engine")||"{}");state[widgetToggle.dataset.widgetToggle]=widgetToggle.checked;localStorage.setItem("hh-widgets-engine",JSON.stringify(state));const panel=widgetToggle.closest("[data-widgets-engine]");if(panel)panel.querySelector("[data-widgets-output]").textContent=`Đã ${widgetToggle.checked?"bật":"ẩn"} widget ${widgetToggle.dataset.widgetToggle}.`;return;}
    if(event.target.matches("[data-smart-sort]")){const panel=event.target.closest("[data-smart-search]");renderSmartSearch(panel?.querySelector("[data-smart-query]")?.value||"",panel?.querySelector("[data-smart-filter].active")?.dataset.smartFilter||"all");return;}
     const projectSelect = event.target.closest("[data-project-select]");
     if (projectSelect) { const state=ensureProjectState(); state.activeProject=projectSelect.value; writeProjectState(state,`Đã mở ${state.projects.find((item)=>item.id===state.activeProject)?.name||"dự án"}`); rerenderModule("project-center","overview"); return; }
     const projectTaskStatus = event.target.closest("[data-project-task-status]");
     if (projectTaskStatus) { const panel=projectTaskStatus.closest("[data-project-center]");const query=panel?.querySelector("[data-project-task-filter]")?.value.trim().toLowerCase()||"";const status=projectTaskStatus.value;panel?.querySelectorAll("[data-project-task-search]").forEach((node)=>{const matchesText=!query||node.dataset.projectTaskSearch.includes(query);const matchesStatus=status==="all"||node.closest("[data-project-task-row]")?.dataset.projectTaskColumn===status;node.hidden=!(matchesText&&matchesStatus);});return; }
     const projectProgress = event.target.closest("[data-project-progress]");
    if (projectProgress) { const panel=projectProgress.closest("[data-project-center]");const state=ensureProjectState();const item=state.projects.find((entry)=>entry.id===panel?.dataset.activeProject);if(item){item.progress=Number(projectProgress.value);writeProjectState(state,`Tiến độ ${item.name}: ${item.progress}%`);}return; }
    const mediaUpload = event.target.closest("[data-media-upload]");
    if (mediaUpload) {
      const files=Array.from(mediaUpload.files||[]).slice(0,20);
      const panel=mediaUpload.closest("[data-media-center]");
      const activity=panel?.querySelector("[data-media-activity]");
      (async()=>{let saved=0;for(const file of files){const type=file.type.startsWith("image/")?"image":file.type.startsWith("video/")?"video":file.type.startsWith("audio/")?"audio":"";if(!type)continue;const category=type==="image"?"images":type==="video"?"videos":"music";const id=`device-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;const record={id,title:file.name,type,category,size:file.size,favorite:false,createdAt:new Date().toISOString(),file};try{await mediaDbPut(record);saved+=1;}catch{mediaSessionItems.set(id,{id,title:file.name,type,category,url:URL.createObjectURL(file),source:`${(file.size/1024/1024).toFixed(1)} MB · Phiên hiện tại`,favorite:false,local:true});}}const state=readMediaState();writeMediaState(state,`Đã nhập ${saved||files.length} tệp từ thiết bị`);await hydrateMediaLibrary();if(activity)activity.insertAdjacentHTML("afterbegin",`<p>Đã nhập ${saved||files.length} tệp từ thiết bị.</p>`);})().catch((error)=>{if(activity)activity.innerHTML=`<p>${escapeHtml(error.message)}</p>`;});
      mediaUpload.value = "";
      return;
    }
    const moduleStep = event.target.closest("[data-module-step]");
    if (moduleStep) {
      const [moduleId, stepIndex] = moduleStep.dataset.moduleStep.split(":");
      const allState = readPlatformState();
      const current = allState[moduleId] || {};
      const steps = { ...(current.steps || {}), [stepIndex]: moduleStep.checked };
      allState[moduleId] = { ...current, steps, savedAt: new Date().toISOString() };
      writePlatformState(allState);
      updateModuleProgress(moduleId);
      logModuleActivity(moduleId, moduleStep.checked ? `Hoàn thành bước ${Number(stepIndex) + 1}` : `Mở lại bước ${Number(stepIndex) + 1}`);
      return;
    }
    const toggle = event.target.closest("[data-command-toggle-todo]");
    if (!toggle) return;
    const state = readCommandCenterState();
    const todo = state.todos?.[Number(toggle.dataset.commandToggleTodo)];
    if (todo) todo.done = toggle.checked;
    writeCommandCenterState(state);
    renderCommandTodos();
    logCommandActivity(toggle.checked ? "Hoàn thành todo" : "Mở lại todo");
  });

  grid.addEventListener("click", async (event) => {
    const automationRun = event.target.closest("[data-auto-run]");
    if (automationRun) {
      const automation = automationRun.closest("[data-automation]");
      const input = automation?.querySelector("[data-auto-input]")?.value.trim() || "";
      if (!input) {
        automation?.querySelector("[data-auto-input]")?.focus();
        return;
      }
      const config = {
        platform: automation.querySelector("[data-auto-platform]")?.value || "YouTube",
        language: automation.querySelector("[data-auto-language]")?.value || "Tiếng Việt",
        style: automation.querySelector("[data-auto-style]")?.value || "Chuyên nghiệp",
        steps: Array.from(automation.querySelectorAll("[data-auto-step]:checked")).map((item) => item.dataset.autoStep)
      };
      const output = automation.querySelector("[data-auto-output]");
      const status = automation.querySelector("[data-auto-status]");
      const progress = automation.querySelector("[data-auto-progress]");
      automationRun.disabled = true;
      if (output) output.textContent = "Creative AI đang chạy pipeline thật...";
      if (status) status.textContent = `Đang xử lý ${config.steps.length} tác vụ`;
      if (progress) progress.style.width = "24%";
      try {
        const action = await creativeAIRequest(
          "ai-automation",
          JSON.stringify({ input, ...config }, null, 2),
          "workflow",
          { model: "auto", requireProvider: true, allowProviderFallback: true, config }
        );
        if (output) output.textContent = action.output || "Provider không trả về nội dung.";
        if (status) status.textContent = `Hoàn tất bằng ${action.provider} · ${action.model}`;
        if (progress) progress.style.width = "100%";
      } catch (error) {
        if (output) output.textContent = `Không chạy được workflow: ${error.message}`;
        if (status) status.textContent = "Pipeline thất bại · có thể thử lại";
        if (progress) progress.style.width = "0%";
      } finally {
        automationRun.disabled = false;
      }
      return;
    }

    const creatorGenerate = event.target.closest("[data-creator-generate]");
    if (creatorGenerate) {
      const creator = creatorGenerate.closest("[data-creator]");
      const topic = creator?.querySelector("[data-creator-topic]")?.value.trim() || "";
      if (!topic) {
        creator?.querySelector("[data-creator-topic]")?.focus();
        return;
      }
      const config = {
        platform: creator.querySelector("[data-creator-platform]")?.value || "YouTube",
        length: creator.querySelector("[data-creator-length]")?.value || "",
        audience: creator.querySelector("[data-creator-audience]")?.value.trim() || "",
        tone: creator.querySelector("[data-creator-tone]")?.value || "Cảm xúc"
      };
      const output = creator.querySelector("[data-creator-output]");
      creatorGenerate.disabled = true;
      creatorGenerate.textContent = "Creative AI đang tạo...";
      if (output) output.textContent = "Đang tạo gói nội dung thật và lưu lịch sử chạy...";
      try {
        const action = await creativeAIRequest(
          "creator-studio",
          topic,
          "content-pack",
          { model: "auto", requireProvider: true, allowProviderFallback: true, config }
        );
        let structured = action.structured;
        if (!structured && action.output) {
          try { structured = JSON.parse(String(action.output).replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "")); } catch {}
        }
        const outputs = {
          title: structured?.title || action.output || "",
          script: structured?.script || "",
          seo: structured?.seo || "",
          thumbnail: structured?.thumbnail || ""
        };
        creator.dataset.outputs = JSON.stringify(outputs);
        if (output) output.textContent = outputs.title;
        const firstTitle = outputs.title.split("\n").map((item) => item.replace(/^\s*\d+[.)-]?\s*/, "").trim()).find(Boolean) || topic;
        const score = [
          firstTitle.length > 0 && firstTitle.length <= 70 ? 25 : 0,
          firstTitle.toLowerCase().includes(topic.toLowerCase().split(/\s+/)[0]) ? 20 : 0,
          outputs.seo.length >= 60 ? 20 : 0,
          outputs.script.length >= 300 ? 20 : 0,
          outputs.thumbnail.length >= 40 ? 15 : 0
        ].reduce((sum, value) => sum + value, 0);
        creator.querySelector("[data-creator-score]").textContent = String(score);
        const preview = creator.querySelector("[data-thumbnail-preview] small");
        if (preview) preview.textContent = firstTitle.slice(0, 54);
        const tags = [...new Set((outputs.seo.match(/#[\p{L}\p{N}_-]+/gu) || topic.toLowerCase().split(/\s+/).filter((word) => word.length > 3).map((word) => `#${word}`)).slice(0, 8))];
        const tagHost = creator.querySelector("[data-creator-tags]");
        if (tagHost) tagHost.innerHTML = tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join("");
      } catch (error) {
        if (output) output.textContent = `Không tạo được nội dung: ${error.message}\n\nKhông có dữ liệu mẫu được tạo.`;
      } finally {
        creatorGenerate.disabled = false;
        creatorGenerate.textContent = "Tạo bộ nội dung";
      }
      return;
    }

    const notification=event.target.closest("[data-notification]");if(notification){const readState=()=>{try{return JSON.parse(localStorage.getItem("hh-notification-center")||"{}");}catch{return {};}};const defaults=[{title:"Chào mừng đến HH Platform",message:"Các trung tâm 01-15 đã sẵn sàng để sử dụng.",time:"Hôm nay",read:false,type:"system"},{title:"Media Center v22",message:"Thư viện media đã được nâng cấp.",time:"Gần đây",read:true,type:"update"}];const save=(state)=>localStorage.setItem("hh-notification-center",JSON.stringify(state));if(event.target.closest("[data-notification-enable]")){if("Notification" in window)Notification.requestPermission().then((permission)=>{event.target.closest("[data-notification-enable]").textContent=permission==="granted"?"Đã cho phép":"Chưa được cho phép";});return;}const filter=event.target.closest("[data-notification-filter]");if(filter){notification.querySelectorAll("[data-notification-filter]").forEach((item)=>item.classList.toggle("active",item===filter));notification.querySelectorAll("[data-notification-item]").forEach((item)=>item.hidden=filter.dataset.notificationFilter==="unread"&&item.classList.contains("read")||!["all","unread"].includes(filter.dataset.notificationFilter)&&item.dataset.notificationType!==filter.dataset.notificationFilter);return;}const read=event.target.closest("[data-notification-read]");if(read){const state=readState();state.inbox=state.inbox||defaults;state.inbox[Number(read.dataset.notificationRead)].read=true;save(state);rerenderModule("notification-center");return;}if(event.target.closest("[data-notification-read-all]")){const state=readState();state.inbox=(state.inbox||defaults).map((item)=>({...item,read:true}));save(state);rerenderModule("notification-center");return;}if(event.target.closest("[data-notification-subscribe]")){const status=notification.querySelector("[data-notification-status]");(async()=>{try{const token=window.HHAuthSession?.token?.() || "";const response=await fetch(`${REALTIME_URL}/api/notifications/subscribe`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({channel:notification.querySelector("[data-notification-channel]").value,target:notification.querySelector("[data-notification-target]").value,preferences:Object.fromEntries(Array.from(notification.querySelectorAll("[data-notification-pref]")).map((item)=>[item.dataset.notificationPref,item.checked]))})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Lưu thất bại");status.textContent=`Đã lưu đăng ký ${data.subscription.channel}. ${data.subscription.note}`;}catch(error){status.textContent=error.message;}})();return;}}
    const apiCenter=event.target.closest("[data-api-center]");if(apiCenter){const endpoints=[{method:"GET",path:"/api/auth/me",name:"Phiên người dùng",description:"Trả về tài khoản hiện tại và lịch sử đăng nhập."},{method:"GET",path:"/api/store/products",name:"Sản phẩm",description:"Danh sách sản phẩm số công khai."},{method:"GET",path:"/api/storage/files",name:"Cloud files",description:"Metadata file riêng của tài khoản."},{method:"GET",path:"/api/platform/summary",name:"Admin summary",description:"Thống kê chỉ dành cho chủ sở hữu."},{method:"POST",path:"/api/notifications/subscribe",name:"Đăng ký thông báo",description:"Lưu kênh thông báo vào MongoDB."},{method:"POST",path:"/api/store/orders",name:"Tạo đơn hàng",description:"Tạo đơn chờ thanh toán thủ công."},{method:"GET",path:"/api/search/google?health=1",name:"Search Gateway",description:"Một function động dùng chung cho Google và YouTube."},{method:"GET",path:"/api/search/youtube?q=music",name:"YouTube Search",description:"Tìm video, channel hoặc playlist qua YouTube Data API."},{method:"GET",path:"/api/search/google?q=AI",name:"Google Search",description:"Tìm web hoặc hình ảnh qua Programmable Search."}];const open=event.target.closest("[data-api-open]");if(open){const item=endpoints[Number(open.dataset.apiOpen)];apiCenter.querySelectorAll("[data-api-open]").forEach((node)=>node.classList.toggle("active",node===open));apiCenter.querySelector("[data-api-method]").value=item.method;apiCenter.querySelector("[data-api-path]").value=item.path;apiCenter.querySelector("[data-api-doc-title]").textContent=item.name;apiCenter.querySelector("[data-api-doc-path]").textContent=`${item.method} ${item.path}`;apiCenter.querySelector("[data-api-doc-description]").textContent=item.description;return;}if(event.target.closest("[data-api-send]")){const method=apiCenter.querySelector("[data-api-method]").value;const path=apiCenter.querySelector("[data-api-path]").value;const output=apiCenter.querySelector("[data-api-response]");const start=performance.now();output.textContent="Đang gửi request...";(async()=>{try{const token=window.HHAuthSession?.token?.() || "";const options={method,credentials:"include",cache:"no-store",headers:{"Content-Type":"application/json",...(token?{Authorization:`Bearer ${token}`}:{})}};if(method!=="GET")options.body=apiCenter.querySelector("[data-api-body]").value||"{}";const response=await fetch(`${API_URL}${path}`,options);const data=await response.json().catch(()=>({}));output.textContent=JSON.stringify({status:response.status,ok:response.ok,data},null,2);apiCenter.querySelector("[data-api-timing]").textContent=`${Math.round(performance.now()-start)} ms · HTTP ${response.status}`;}catch(error){output.textContent=error.message;apiCenter.querySelector("[data-api-timing]").textContent=`${Math.round(performance.now()-start)} ms · lỗi kết nối`;} })();return;}if(event.target.closest("[data-api-copy-curl]")){const method=apiCenter.querySelector("[data-api-method]").value;const path=apiCenter.querySelector("[data-api-path]").value;navigator.clipboard.writeText(`curl -X ${method} "${API_URL}${path}" -H "Authorization: Bearer YOUR_TOKEN" -H "Content-Type: application/json"`);return;}}
    const developer=event.target.closest("[data-developer]");if(developer){const tab=event.target.closest("[data-dev-tab]");if(tab){developer.querySelectorAll("[data-dev-tab]").forEach((item)=>item.classList.toggle("active",item===tab));developer.querySelectorAll("[data-dev-pane]").forEach((item)=>item.classList.toggle("active",item.dataset.devPane===tab.dataset.devTab));return;}}
    const security=event.target.closest("[data-security]");if(security){const tab=event.target.closest("[data-security-tab]");if(tab){security.querySelectorAll("[data-security-tab]").forEach((item)=>item.classList.toggle("active",item===tab));security.querySelectorAll("[data-security-pane]").forEach((item)=>item.classList.toggle("active",item.dataset.securityPane===tab.dataset.securityTab));if(tab.dataset.securityTab==="sessions")loadSecuritySessions(security);if(tab.dataset.securityTab==="passkeys")loadSecurityPasskeys(security);return;}const revokeSession=event.target.closest("[data-security-session-revoke]");if(revokeSession){revokeSession.disabled=true;securityAuthApi("/api/auth/session-revoke",{method:"POST",body:JSON.stringify({sessionId:revokeSession.dataset.securitySessionRevoke})}).then(()=>loadSecuritySessions(security)).catch((error)=>{revokeSession.disabled=false;security.querySelector("[data-security-alert] span").textContent=error.message;});return;}const revokePasskey=event.target.closest("[data-security-passkey-revoke]");if(revokePasskey){revokePasskey.disabled=true;securityAuthApi("/api/auth/passkey-revoke",{method:"POST",body:JSON.stringify({credentialId:revokePasskey.dataset.securityPasskeyRevoke})}).then(()=>loadSecurityPasskeys(security)).catch((error)=>{revokePasskey.disabled=false;security.querySelector("[data-security-alert] span").textContent=error.message;});return;}if(event.target.closest("[data-security-passkey-add]")){const add=event.target.closest("[data-security-passkey-add]");add.disabled=true;add.textContent="Đang tạo...";addSecurityPasskey(security).then(()=>{add.textContent="+ Tạo Passkey";security.querySelector("[data-security-alert] span").textContent="Passkey đã được thêm vào tài khoản.";}).catch((error)=>{add.textContent="+ Tạo Passkey";security.querySelector("[data-security-alert] span").textContent=error.name==="NotAllowedError"?"Bạn đã hủy tạo Passkey.":error.message;}).finally(()=>{add.disabled=false;});return;}if(event.target.closest("[data-security-logout-all]")){(async()=>{try{const data=await securityAuthApi("/api/auth/sessions");await Promise.all((data.sessions||[]).filter((item)=>!item.current).map((item)=>securityAuthApi("/api/auth/session-revoke",{method:"POST",body:JSON.stringify({sessionId:item.id})})));await loadSecuritySessions(security);security.querySelector("[data-security-alert] span").textContent="Đã đăng xuất khỏi mọi thiết bị khác.";}catch(error){security.querySelector("[data-security-alert] span").textContent=error.message;}})();return;}if(event.target.closest("[data-security-check]")){loadSecurityData();security.querySelector("[data-security-alert] strong").textContent="Đang xác minh phiên với máy chủ...";return;}if(event.target.closest("[data-security-logout]")){(async()=>{await revokeCurrentSession();window.HHAuthSession?.setToken?.("");localStorage.removeItem("hh-auth-user");localStorage.removeItem("hh-community-center");Object.keys(localStorage).filter((key)=>key.startsWith("hh-community-center:")).forEach((key)=>localStorage.removeItem(key));location.reload();})();return;}}
    const smart=event.target.closest("[data-smart-search]");if(smart){const suggestion=event.target.closest("[data-smart-suggestion]");if(suggestion){const input=smart.querySelector("[data-smart-query]");input.value=suggestion.dataset.smartSuggestion;renderSmartSearch(input.value);return;}const filter=event.target.closest("[data-smart-filter]");if(filter){smart.querySelectorAll("[data-smart-filter]").forEach((item)=>item.classList.toggle("active",item===filter));renderSmartSearch(smart.querySelector("[data-smart-query]").value,filter.dataset.smartFilter);return;}const result=event.target.closest("[data-smart-result]");if(result){try{const item=JSON.parse(result.dataset.smartItem);smart.querySelector("[data-smart-preview]").innerHTML=`<span>${escapeHtml(item.type.toUpperCase())}</span><h5>${escapeHtml(item.title)}</h5><p>${escapeHtml(item.description||"")}</p><button class="button primary interactive" type="button" data-smart-open-module="${escapeHtml(item.id)}">Mở nội dung</button>`;}catch{}return;}const openModule=event.target.closest("[data-smart-open-module]");if(openModule){const moduleCard=grid.querySelector(`[data-module-id="${CSS.escape(openModule.dataset.smartOpenModule)}"]`);moduleCard?.scrollIntoView({behavior:"smooth",block:"start"});return;}}
    const launcher=event.target.closest("[data-app-launcher]");if(launcher){const open=event.target.closest("[data-launcher-open]");if(open){const card=grid.querySelector(`[data-module-id="${CSS.escape(open.dataset.launcherOpen)}"]`);card?.scrollIntoView({behavior:"smooth",block:"start"});card?.querySelector("[data-inline-open]")?.click();return;}}
    const widgets=event.target.closest("[data-widgets-engine]");if(widgets&&event.target.closest("[data-widgets-reset]")){widgets.querySelectorAll("[data-widget-toggle]").forEach(item=>item.checked=true);localStorage.removeItem("hh-widgets-engine");widgets.querySelector("[data-widgets-output]").textContent="Đã khôi phục bố cục widget mặc định.";return;}
    const market=event.target.closest("[data-marketplace]");if(market){const install=event.target.closest("[data-market-install]");if(install){const key="hh-marketplace-installed";let items=[];try{items=JSON.parse(localStorage.getItem(key)||"[]");}catch{}items=items.includes(install.dataset.marketInstall)?items.filter(x=>x!==install.dataset.marketInstall):[...items,install.dataset.marketInstall];localStorage.setItem(key,JSON.stringify(items));install.textContent=items.includes(install.dataset.marketInstall)?"Đã cài · Gỡ":"Cài đặt";market.querySelector("[data-market-status]").textContent=`Đã cài ${items.length} tiện ích cục bộ.`;return;}}
    const pwa=event.target.closest("[data-mobile-pwa]");if(pwa){if(event.target.closest("[data-pwa-check]")){const cache="caches" in window?"Trình duyệt hỗ trợ cache":"Chưa hỗ trợ cache";pwa.querySelector("[data-pwa-cache]").textContent=cache;pwa.querySelector("[data-pwa-status]").textContent=`${navigator.onLine?"Online":"Offline"} · ${cache}`;return;}if(event.target.closest("[data-pwa-install]")){pwa.querySelector("[data-pwa-status]").textContent="Mở menu trình duyệt và chọn “Cài đặt ứng dụng” nếu thiết bị hỗ trợ.";return;}}
    const uiKit=event.target.closest("[data-ui-kit]");if(uiKit&&event.target.closest("[data-ui-save]")){const value=Object.fromEntries(Array.from(uiKit.querySelectorAll("[data-ui-option]")).map(node=>[node.dataset.uiOption,node.checked]));localStorage.setItem("hh-ui-kit",JSON.stringify(value));document.body.classList.toggle("ui-compact",value.compact);document.body.classList.toggle("ui-high-contrast",value.contrast);document.body.classList.toggle("ui-reduce-motion",value.motion);uiKit.querySelector("[data-ui-status]").textContent="Đã lưu và áp dụng giao diện.";return;}
    const automation=event.target.closest("[data-automation]");if(automation){if(event.target.closest("[data-auto-run]")){const input=automation.querySelector("[data-auto-input]")?.value.trim();if(!input)return automation.querySelector("[data-auto-input]")?.focus();const platform=automation.querySelector("[data-auto-platform]").value;const style=automation.querySelector("[data-auto-style]").value;const enabled=Array.from(automation.querySelectorAll("[data-auto-step]:checked")).map((item)=>item.dataset.autoStep);const keywords=[...new Set(input.toLowerCase().replace(/[^a-z0-9\u00C0-\u024f\s]/g,"").split(/\s+/).filter((word)=>word.length>4))].slice(0,8);const blocks={title:`TIÊU ĐỀ\n${input.slice(0,65)}: Điều Bạn Chưa Từng Biết`,description:`MÔ TẢ\nNội dung ${style.toLowerCase()} dành cho ${platform}: ${input}\n\nTheo dõi HH để xem thêm nội dung mới.`,tags:`TAGS\n${keywords.map((word)=>`#${word.replace(/\s/g,"")}`).join(" ")}`,translation:`TRANSLATION PROMPT\nTranslate the following content naturally while preserving tone and intent:\n${input}`,summary:`TÓM TẮT\n${input.split(/[.!?]/).filter(Boolean).slice(0,3).join(". ").trim()}.`,voice:`VOICE PROMPT\nGiọng đọc ${style.toLowerCase()}, tốc độ vừa, ngắt nghỉ tự nhiên, nhấn mạnh từ khóa chính.`,thumbnail:`THUMBNAIL PROMPT\nẢnh thumbnail ${platform}, chủ thể rõ, tương phản mạnh, chữ lớn 3-5 từ: “${input.slice(0,35).toUpperCase()}”, không watermark.`};const output=enabled.map((key)=>blocks[key]).join("\n\n---\n\n");automation.querySelector("[data-auto-output]").textContent=output;automation.querySelector("[data-auto-progress]").style.width="100%";automation.querySelector("[data-auto-status]").textContent=`Hoàn tất ${enabled.length}/7 tác vụ`;return;}if(event.target.closest("[data-auto-clear]")){automation.querySelector("[data-auto-input]").value="";automation.querySelector("[data-auto-output]").textContent="Đã xóa workflow.";return;}if(event.target.closest("[data-auto-copy]")){navigator.clipboard.writeText(automation.querySelector("[data-auto-output]").textContent);return;}if(event.target.closest("[data-auto-export]")){downloadText("hh-ai-automation.txt",automation.querySelector("[data-auto-output]").textContent);return;}}
    const creator=event.target.closest("[data-creator]");if(creator){const tab=event.target.closest("[data-creator-tab]");if(tab){creator.querySelectorAll("[data-creator-tab]").forEach((item)=>item.classList.toggle("active",item===tab));return;}if(event.target.closest("[data-creator-generate]")){const topic=creator.querySelector("[data-creator-topic]").value.trim();if(!topic)return creator.querySelector("[data-creator-topic]").focus();const platform=creator.querySelector("[data-creator-platform]").value;const tone=creator.querySelector("[data-creator-tone]").value;const score=Math.min(98,58+Math.round(topic.length/3)+creator.querySelectorAll("[data-creator-check]:checked").length*5);creator.querySelector("[data-creator-score]").textContent=score;const outputs={title:`1. ${topic}: Sự Thật Khiến Ai Cũng Bất Ngờ\n2. Điều Không Ai Nói Về ${topic}\n3. Sau Tất Cả, ${topic} Đã Thay Đổi Mọi Thứ`,script:`HOOK\nBạn có từng nghĩ rằng ${topic.toLowerCase()} lại dẫn tới một kết quả không ai đoán trước?\n\nMỞ ĐẦU\nGiới thiệu hoàn cảnh và nhân vật.\n\nPHÁT TRIỂN\n1. Vấn đề chính\n2. Xung đột tăng dần\n3. Bước ngoặt\n\nCAO TRÀO\nTiết lộ chi tiết quan trọng nhất.\n\nKẾT\nBài học và CTA tự nhiên.`,seo:`SEO SCORE: ${score}/100\nTừ khóa chính: ${topic}\nNền tảng: ${platform}\nTone: ${tone}\nKhuyến nghị: đưa từ khóa vào 60 ký tự đầu và 2 câu đầu mô tả.`,thumbnail:`Chủ thể biểu cảm rõ, nền tương phản hồng neon và cyan, ánh sáng điện ảnh, chữ lớn “${topic.slice(0,28).toUpperCase()}”, bố cục 16:9, không watermark.`};creator.dataset.outputs=JSON.stringify(outputs);creator.querySelector("[data-creator-output]").textContent=outputs.title;creator.querySelector("[data-thumbnail-preview] small").textContent=topic.slice(0,42);const tags=topic.toLowerCase().split(/\s+/).filter((word)=>word.length>3).slice(0,6);creator.querySelector("[data-creator-tags]").innerHTML=tags.map((tag)=>`<span>#${escapeHtml(tag)}</span>`).join("");return;}const outputTab=event.target.closest("[data-creator-output-tab]");if(outputTab){creator.querySelectorAll("[data-creator-output-tab]").forEach((item)=>item.classList.toggle("active",item===outputTab));try{creator.querySelector("[data-creator-output]").textContent=JSON.parse(creator.dataset.outputs||"{}")[outputTab.dataset.creatorOutputTab]||"Hãy tạo bộ nội dung trước.";}catch{}return;}if(event.target.closest("[data-creator-export]")){downloadText("hh-creator-studio.txt",creator.querySelector("[data-creator-output]").textContent);return;}}
    const analytics=event.target.closest("[data-analytics]");if(analytics&&event.target.closest("[data-analytics-refresh]")){rerenderModule("analytics");return;}
    const store=event.target.closest("[data-store]");if(store){if(event.target.closest("[data-store-cart]")){store.querySelector("[data-cart-panel]")?.scrollIntoView({behavior:"smooth",block:"center"});return;}const filter=event.target.closest("[data-store-filter]");if(filter){store.querySelectorAll("[data-store-filter]").forEach((item)=>item.classList.toggle("active",item===filter));store.querySelectorAll(".product-card").forEach((card)=>card.hidden=filter.dataset.storeFilter!=="tất cả"&&!card.dataset.productType.includes(filter.dataset.storeFilter.replace("tool","download").replace("source","source").replace("membership","membership")));return;}const add=event.target.closest("[data-product-add]");if(add){const product=storeProductsCache.find((item)=>item.id===add.dataset.productAdd);if(product){const cart=readCart();const row=cart.find((item)=>item.id===product.id);if(row)row.quantity+=1;else cart.push({...product,quantity:1});writeCart(cart);renderCart();}return;}const remove=event.target.closest("[data-cart-remove]");if(remove){writeCart(readCart().filter((item)=>item.id!==remove.dataset.cartRemove));renderCart();return;}if(event.target.closest("[data-cart-clear]")){writeCart([]);renderCart();return;}if(event.target.closest("[data-checkout]")){const cart=readCart();const status=store.querySelector("[data-checkout-status]");if(!cart.length){status.textContent="Giỏ hàng đang trống.";return;}(async()=>{try{const token=window.HHAuthSession?.token?.() || "";const response=await fetch(`${REALTIME_URL}/api/store/orders`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({items:cart,customer:{name:store.querySelector("[data-checkout-name]").value,email:store.querySelector("[data-checkout-email]").value,phone:store.querySelector("[data-checkout-phone]").value}})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Đặt hàng lỗi");status.textContent=`Đã tạo đơn ${data.order._id}. Trạng thái: chờ thanh toán thủ công.`;writeCart([]);renderCart();}catch(error){status.textContent=error.message;}})();return;}}
    const cloud=event.target.closest("[data-cloud]");if(cloud){const filter=event.target.closest("[data-cloud-filter]");if(filter){cloud.querySelectorAll("[data-cloud-filter]").forEach((item)=>item.classList.toggle("active",item===filter));cloud.querySelectorAll("[data-cloud-file]").forEach((row)=>{const item=cloudFilesCache.find((entry)=>String(entry._id)===row.dataset.cloudFile);row.hidden=filter.dataset.cloudFilter==="text"&&!String(item?.mimeType).includes("text")||filter.dataset.cloudFilter==="recent"&&(Date.now()-new Date(item?.createdAt).getTime()>7*86400000);});return;}if(event.target.closest("[data-cloud-refresh]")){loadCloudFiles();return;}if(event.target.closest("[data-cloud-new-text]")){const name=window.prompt("Tên file:","ghi-chu.txt")?.trim();const content=name&&window.prompt("Nội dung file:")||"";if(name)uploadCloudText(name,"text/plain",content,content.length).then(loadCloudFiles).catch((error)=>window.alert(error.message));return;}const file=event.target.closest("[data-cloud-file]");if(file){const item=cloudFilesCache.find((entry)=>String(entry._id)===file.dataset.cloudFile);cloud.querySelector("[data-cloud-preview]").textContent=JSON.stringify(item,null,2);return;}if(event.target.closest("[data-cloud-export-list]")){downloadText("hh-cloud-files.json",JSON.stringify(cloudFilesCache,null,2),"application/json;charset=utf-8");return;}if(event.target.closest("[data-cloud-close]")){cloud.querySelector("[data-cloud-preview]").textContent="Chọn một file để xem metadata.";return;}}
    const community=event.target.closest("[data-community-center]");if(community){
      const react=event.target.closest("[data-post-react]");if(react){const type=react.dataset.currentReaction?"remove":"like";communityMutate({action:"react",postId:react.dataset.postReact,type}).catch((error)=>communityNotice(error.message,"error"));return;}
      const picked=event.target.closest("[data-post-reaction]");if(picked){communityMutate({action:"react",postId:picked.dataset.postReaction,type:picked.dataset.reactionType}).catch((error)=>communityNotice(error.message,"error"));return;}
      const save=event.target.closest("[data-post-save]");if(save){communityMutate({action:"save",postId:save.dataset.postSave}).then(()=>communityNotice("Đã cập nhật bộ sưu tập đã lưu.","success")).catch((error)=>communityNotice(error.message,"error"));return;}
      const share=event.target.closest("[data-post-share]");if(share){const url=`${location.href.split("#")[0]}#community-post-${share.dataset.postShare}`;(navigator.share?navigator.share({title:"Bài viết HH Community",url}):navigator.clipboard.writeText(url)).then(()=>{share.textContent="Đã chia sẻ";}).catch(()=>{});return;}
      const toggle=event.target.closest("[data-post-comment-toggle]");if(toggle){const form=community.querySelector(`[data-comment-form="${toggle.dataset.postCommentToggle}"]`);form?.querySelector("input")?.focus();return;}
      const reply=event.target.closest("[data-comment-reply]");if(reply){const form=reply.closest("[data-post-comments]")?.querySelector("form");if(form){form.dataset.parentId=reply.dataset.commentReply;const input=form.querySelector("input");input.placeholder="Viết câu trả lời...";input.focus();}return;}
      if(event.target.closest("[data-community-add-media]")){const form=community.querySelector("[data-community-form]");const fields=form.querySelector("[data-community-media-fields]");fields.hidden=false;let picker=fields.querySelector("[data-community-file]");if(!picker){const label=document.createElement("label");label.className="community-device-picker";label.innerHTML="<span>＋ Chọn từ thiết bị</span><small>Tối đa 12 ảnh/video · 2,5 MB mỗi tệp</small>";picker=document.createElement("input");picker.type="file";picker.multiple=true;picker.accept="image/*,video/*";picker.dataset.communityFile="";picker.setAttribute("aria-label","Chọn tối đa 12 ảnh hoặc video từ thiết bị");label.prepend(picker);fields.prepend(label);}picker.click();return;}
      if(event.target.closest("[data-community-remove-media]")){const form=event.target.closest("[data-community-form]");const picker=form?.querySelector("[data-community-file]");if(picker)picker.value="";if(form)communityRenderComposerFiles(form,[]);return;}
      if(event.target.closest("[data-community-feeling]")){const input=community.querySelector("[data-community-input]");input.value+=`${input.value?" ":""}Đang cảm thấy vui vẻ 😊`;input.focus();return;}
      if(event.target.closest("[data-community-checkin]")){const input=community.querySelector("[data-community-input]");input.value+=`${input.value?" ":""}📍 Hưng Yên`;input.focus();return;}
      const topic=event.target.closest("[data-community-topic]");if(topic){community.querySelectorAll("[data-community-topic]").forEach((item)=>item.classList.toggle("active",item===topic));community.querySelectorAll("[data-post-id]").forEach((post)=>post.hidden=!post.textContent.includes(`#${topic.dataset.communityTopic}`));return;}
      const filter=event.target.closest("[data-community-filter]");if(filter){community.querySelectorAll("[data-community-filter]").forEach((item)=>item.classList.toggle("active",item===filter));const state=ensureCommunityState();const followingIds=new Set((state.communitySuggestions||[]).filter((item)=>item.following).map((item)=>String(item.id)));community.querySelectorAll("[data-post-id]").forEach((node)=>{const post=(state.remotePosts||state.posts||[]).find((item)=>String(item.id)===node.dataset.postId);const mode=filter.dataset.communityFilter;node.hidden=mode==="popular"&&(post?.reactionCount||post?.likes||0)<5||mode==="saved"&&!post?.saved||mode==="following"&&!followingIds.has(String(post?.author?.id||""));});return;}
      const view=event.target.closest("[data-community-view]");if(view){const mode=view.dataset.communityView;if(mode==="creator"){location.hash="/create/creator-studio";return;}if(mode==="memories"){const list=community.querySelector("[data-community-posts]");if(list)[...list.children].reverse().forEach((post)=>list.append(post));communityNotice("Đang xem các kỷ niệm theo thứ tự cũ nhất.","success");return;}(async()=>{const state=ensureCommunityState();if(mode==="friends"){const names=(state.communitySuggestions||[]).map((item)=>`• ${item.name}${item.following?" · đang theo dõi":""}`).join("\n")||"Chưa có gợi ý kết nối mới.";await communityDialog({title:"Bạn bè và kết nối",message:names,actions:[{id:"close",label:"Đóng"}]});return;}if(mode==="groups"){const groups=(state.communityGroups||[]).map((item)=>`• ${item.name} · ${item.memberCount} thành viên`).join("\n")||"Chưa có nhóm công khai.";const result=await communityDialog({title:"Nhóm cộng đồng",message:groups,actions:[{id:"close",label:"Đóng"},{id:"create",label:"Tạo nhóm",primary:true}]});if(result.action==="create"){const form=await communityDialog({title:"Tạo nhóm mới",fields:[{name:"name",label:"Tên nhóm",placeholder:"Ví dụ: AI Creator Việt Nam"},{name:"description",label:"Giới thiệu",type:"textarea",placeholder:"Mục tiêu và nội quy nhóm..."}],actions:[{id:"cancel",label:"Hủy"},{id:"save",label:"Tạo nhóm",primary:true}]});if(form.action==="save"){await communityMutate({action:"group:create",...form.values});communityNotice("Nhóm mới đã được tạo.","success");}}return;}if(mode==="events"){const events=(state.communityEvents||[]).map((item)=>`• ${item.name} · ${new Date(item.startsAt).toLocaleString("vi-VN")}`).join("\n")||"Chưa có sự kiện sắp tới.";const result=await communityDialog({title:"Sự kiện cộng đồng",message:events,actions:[{id:"close",label:"Đóng"},{id:"create",label:"Tạo sự kiện",primary:true}]});if(result.action==="create"){const form=await communityDialog({title:"Tạo sự kiện",fields:[{name:"name",label:"Tên sự kiện",placeholder:"Tên buổi gặp hoặc livestream"},{name:"startsAt",label:"Thời gian",type:"datetime-local"},{name:"description",label:"Mô tả",type:"textarea",placeholder:"Nội dung sự kiện..."}],actions:[{id:"cancel",label:"Hủy"},{id:"save",label:"Đăng sự kiện",primary:true}]});if(form.action==="save"){await communityMutate({action:"event:create",...form.values});communityNotice("Sự kiện đã được đăng.","success");}}}})().catch((error)=>communityNotice(error.message,"error"));return;}
      const follow=event.target.closest("[data-community-follow]");if(follow){follow.disabled=true;communityMutate({action:"follow",targetId:follow.dataset.communityFollow}).then((data)=>{follow.classList.toggle("active",data.following);follow.textContent=data.following?"Đang theo dõi":"Theo dõi";communityNotice(data.following?"Đã theo dõi thành viên.":"Đã bỏ theo dõi.","success");}).catch((error)=>communityNotice(error.message,"error")).finally(()=>{follow.disabled=false;});return;}
      const contact=event.target.closest("[data-community-contact]");if(contact){location.hash="community";return;}
      if(event.target.closest("[data-community-notifications]")){(async()=>{const state=ensureCommunityState();const notifications=state.communityNotifications||[];const message=notifications.length?notifications.slice(0,10).map((item)=>`• ${item.message} (${communityTime(item.createdAt)})`).join("\n"):"Bạn chưa có thông báo cộng đồng mới.";const result=await communityDialog({title:"Thông báo cộng đồng",message,actions:[{id:"close",label:"Đóng"},{id:"read",label:"Đánh dấu đã đọc",primary:true}]});if(result.action==="read"){await communityMutate({action:"notifications:read"});communityNotice("Đã đánh dấu toàn bộ thông báo là đã đọc.","success");}})().catch((error)=>communityNotice(error.message,"error"));return;}
      const story=event.target.closest("[data-story-id]");if(story){(async()=>{const result=await communityDialog({title:"Tin của thành viên",message:story.dataset.storyContent||"Khoảnh khắc được chia sẻ trong HH Social.",actions:[{id:"close",label:"Đóng"},...(story.dataset.storyMedia?[{id:"media",label:"Xem media",primary:true}]:[])]});if(result.action==="media")window.open(story.dataset.storyMedia,"_blank","noopener,noreferrer");})();return;}
      const more=event.target.closest("[data-post-more]");if(more){(async()=>{const state=ensureCommunityState();const post=(state.remotePosts||state.posts||[]).find((item)=>String(item.id)===more.dataset.postMore);const actions=post?.owned?[{id:"edit",label:"Sửa bài viết",primary:true},{id:"delete",label:"Xóa bài",danger:true},{id:"cancel",label:"Đóng"}]:[{id:"report",label:"Báo cáo bài viết",danger:true},{id:"cancel",label:"Đóng"}];const choice=await communityDialog({title:"Quản lý bài viết",message:post?.owned?"Bạn có thể chỉnh sửa hoặc xóa bài viết này.":"Chọn tác vụ phù hợp cho bài viết.",actions});if(choice.action==="edit"){const edited=await communityDialog({title:"Sửa bài viết",fields:[{name:"content",label:"Nội dung",type:"textarea",value:post?.content||""}],actions:[{id:"cancel",label:"Hủy"},{id:"save",label:"Lưu thay đổi",primary:true}]});if(edited.action==="save"&&edited.values.content)await communityMutate({action:"edit",postId:more.dataset.postMore,content:edited.values.content});}else if(choice.action==="delete"){const confirm=await communityDialog({title:"Xóa bài viết?",message:"Bài viết và toàn bộ bình luận sẽ bị xóa vĩnh viễn.",actions:[{id:"cancel",label:"Giữ lại"},{id:"delete",label:"Xóa vĩnh viễn",danger:true}]});if(confirm.action==="delete"){await communityApi({method:"DELETE",query:`?id=${encodeURIComponent(more.dataset.postMore)}`});await loadCommunityFeed({silent:true});communityNotice("Đã xóa bài viết.","success");}}else if(choice.action==="report"){const report=await communityDialog({title:"Báo cáo nội dung",fields:[{name:"reason",label:"Lý do",type:"textarea",placeholder:"Cho chúng tôi biết nội dung nào không phù hợp..."}],actions:[{id:"cancel",label:"Hủy"},{id:"send",label:"Gửi báo cáo",danger:true}]});if(report.action==="send"){await communityMutate({action:"report",postId:more.dataset.postMore,reason:report.values.reason});communityNotice("Báo cáo đã được gửi đến quản trị viên.","success");}}})().catch((error)=>communityNotice(error.message,"error"));return;}
      if(event.target.closest("[data-story-create]")){(async()=>{const result=await communityDialog({title:"Tạo Tin mới",message:"Chọn ảnh/video từ điện thoại hoặc máy tính. Tin tự biến mất sau 24 giờ.",fields:[{name:"content",label:"Nội dung",type:"textarea",placeholder:"Chia sẻ một khoảnh khắc..."},{name:"mediaFile",label:"Ảnh hoặc video từ thiết bị",type:"file",accept:"image/*,video/*"},{name:"mediaUrl",label:"Hoặc liên kết HTTPS",type:"url",placeholder:"https://..."}],actions:[{id:"cancel",label:"Hủy"},{id:"create",label:"Đăng Tin",primary:true}]});if(result.action!=="create")return;const file=result.files?.mediaFile;if(!result.values.content&&!result.values.mediaUrl&&!file)return communityNotice("Hãy nhập nội dung hoặc thêm ảnh/video.","error");communityNotice(file?"Đang tải media của Tin...":"Đang đăng Tin...");const uploaded=file?await communityUploadMedia(file):null;await communityMutate({action:"story:create",content:result.values.content,mediaUrl:result.values.mediaUrl,mediaId:uploaded?.media?.id||""});communityNotice("Tin đã được đăng và sẽ hết hạn sau 24 giờ.","success");})().catch((error)=>communityNotice(error.message,"error"));return;}
    }
    const dashboard=event.target.closest("[data-user-dashboard]");if(dashboard){const tab=event.target.closest("[data-user-tab]");if(tab){dashboard.querySelectorAll("[data-user-tab]").forEach((item)=>item.classList.toggle("active",item===tab));dashboard.querySelectorAll("[data-user-pane]").forEach((item)=>item.classList.toggle("active",item.dataset.userPane===tab.dataset.userTab));return;}if(event.target.closest("[data-user-edit]")){dashboard.querySelector('[data-user-tab="profile"]')?.click();dashboard.querySelector("[data-user-nickname]")?.focus();return;}if(event.target.closest("[data-user-save]")){const state=readUserState();state.nickname=dashboard.querySelector("[data-user-nickname]")?.value.trim();state.bio=dashboard.querySelector("[data-user-bio]")?.value.trim();state.website=dashboard.querySelector("[data-user-website]")?.value.trim();state.xp=(state.xp||120)+10;writeUserState(state);rerenderModule("user-dashboard");return;}if(event.target.closest("[data-user-export]")){const data={profile:readUserState(),community:readCommunityState(),projects:readProjectState(),wiki:readWikiState(),media:readMediaState(),learningStoragePrefix:"hh.school.v1"};downloadText("hh-personal-data.json",JSON.stringify(data,null,2),"application/json;charset=utf-8");return;}}
    const admin=event.target.closest("[data-admin-panel]");if(admin){const tab=event.target.closest("[data-admin-tab]");if(tab){admin.querySelectorAll("[data-admin-tab]").forEach((item)=>item.classList.toggle("active",item===tab));admin.querySelectorAll("[data-admin-pane]").forEach((item)=>item.classList.toggle("active",item.dataset.adminPane===tab.dataset.adminTab));if(tab.dataset.adminTab==="users")loadAdminUsers().catch((error)=>{const status=admin.querySelector("[data-admin-status]");if(status)status.textContent=error.message;});return;}if(event.target.closest("[data-admin-refresh]")){loadAdminSummary();return;}if(event.target.closest("[data-admin-backup]")){const backup={version:47,createdAt:new Date().toISOString(),localStorage:Object.fromEntries(Object.keys(localStorage).map((key)=>[key,localStorage.getItem(key)]))};downloadText(`hh-backup-${new Date().toISOString().slice(0,10)}.json`,JSON.stringify(backup,null,2),"application/json;charset=utf-8");return;}}
    const project = event.target.closest("[data-project-center]");
    if (project) {
      const tab=event.target.closest("[data-project-tab]"); if(tab){activateProjectView(project, tab.dataset.projectTab);return;}
      const taskFocus=event.target.closest("[data-project-task-focus]");if(taskFocus){project.querySelector('[data-project-tab="list"]')?.click();requestAnimationFrame(()=>project.querySelector(`[data-project-task-row][data-project-task-id="${taskFocus.dataset.projectTaskFocus}"]`)?.scrollIntoView({behavior:"smooth",block:"center"}));return;}
      if(event.target.closest("[data-project-sort-tasks]")){const state=ensureProjectState();const rank={Cao:0,"Trung bình":1,Thấp:2};state.tasks.sort((a,b)=>(rank[a.priority]??1)-(rank[b.priority]??1));writeProjectState(state,"Sắp xếp nhiệm vụ theo ưu tiên");rerenderModule("project-center","list");return;}
      if(event.target.closest("[data-project-sort]")){const state=ensureProjectState();state.projects.sort((a,b)=>b.progress-a.progress);writeProjectState(state);rerenderModule("project-center","overview");return;}
      const open=event.target.closest("[data-project-open]"); if(open){const state=ensureProjectState();state.activeProject=open.dataset.projectOpen;writeProjectState(state);rerenderModule("project-center","overview");return;}
      const dialog=project.querySelector("[data-project-dialog]");
      if(event.target.closest("[data-project-new]")){dialog?.removeAttribute("data-edit-id");["[data-project-name]","[data-project-description]","[data-project-due]"].forEach((selector)=>{const field=dialog?.querySelector(selector);if(field)field.value="";});dialog?.showModal();return;}
      if(event.target.closest("[data-project-edit]")){const state=ensureProjectState();const item=state.projects.find((entry)=>entry.id===project.dataset.activeProject);if(item&&dialog){dialog.dataset.editId=item.id;dialog.querySelector("[data-project-name]").value=item.name;dialog.querySelector("[data-project-description]").value=item.description;dialog.querySelector("[data-project-status]").value=item.status;dialog.querySelector("[data-project-priority]").value=item.priority;dialog.querySelector("[data-project-due]").value=item.due;dialog.showModal();}return;}
      if(event.target.closest("[data-project-save]")){const name=dialog?.querySelector("[data-project-name]")?.value.trim();if(!name)return dialog?.querySelector("[data-project-name]")?.focus();const state=ensureProjectState();const id=dialog.dataset.editId||`project-${Date.now()}`;const old=state.projects.find((item)=>item.id===id);const next={id,name,description:dialog.querySelector("[data-project-description]").value.trim(),status:dialog.querySelector("[data-project-status]").value,priority:dialog.querySelector("[data-project-priority]").value,due:dialog.querySelector("[data-project-due]").value,progress:old?.progress||0,color:old?.color||["#ff3bd1","#55f3ec","#f5ff67","#8f7cff"][state.projects.length%4]};state.projects=old?state.projects.map((item)=>item.id===id?next:item):[next,...state.projects];state.activeProject=id;writeProjectState(state,`${old?"Cập nhật":"Tạo"} dự án ${name}`);dialog.close();rerenderModule("project-center","overview");return;}
      if(event.target.closest("[data-project-complete]")){const state=ensureProjectState();const item=state.projects.find((entry)=>entry.id===project.dataset.activeProject);if(item){item.progress=100;item.status="Hoàn tất";writeProjectState(state,`Hoàn tất ${item.name}`);rerenderModule("project-center","overview");}return;}
      if(event.target.closest("[data-project-add-update]")){const text=window.prompt("Nội dung cập nhật:")?.trim();if(text){const state=ensureProjectState();writeProjectState(state,text);rerenderModule("project-center","overview");}return;}
      if(event.target.closest("[data-project-add-task]")){const title=window.prompt("Tên nhiệm vụ mới:")?.trim();if(title){const state=ensureProjectState();state.tasks.push({id:`task-${Date.now()}`,title,column:"todo",priority:"Trung bình",project:project.dataset.activeProject});writeProjectState(state,`Thêm nhiệm vụ ${title}`);rerenderModule("project-center","board");}return;}
      const move=event.target.closest("[data-task-move]");if(move){const state=ensureProjectState();const task=state.tasks.find((item)=>item.id===move.dataset.taskMove);const order=["todo","doing","review","done"];if(task)task.column=order[(order.indexOf(task.column)+1)%order.length];writeProjectState(state,`Chuyển nhiệm vụ ${task?.title}`);rerenderModule("project-center","board");return;}
      const delTask=event.target.closest("[data-task-delete]");if(delTask){const state=ensureProjectState();state.tasks=state.tasks.filter((item)=>item.id!==delTask.dataset.taskDelete);writeProjectState(state,"Đã xóa nhiệm vụ");rerenderModule("project-center","board");return;}
      if(event.target.closest("[data-project-add-milestone]")){const title=window.prompt("Tên cột mốc:")?.trim();if(title){const state=ensureProjectState();state.milestones=state.milestones||[];state.milestones.push({title,date:new Date().toISOString().slice(0,7),progress:0});writeProjectState(state,`Thêm cột mốc ${title}`);rerenderModule("project-center","roadmap");}return;}
      if(event.target.closest("[data-project-add-bug]")){const title=window.prompt("Mô tả lỗi:")?.trim();if(title){const state=ensureProjectState();state.bugs=state.bugs||[];state.bugs.unshift({id:`bug-${Date.now()}`,title,severity:"Cao",status:"Đang mở",time:new Date().toLocaleDateString("vi-VN")});writeProjectState(state,`Báo lỗi ${title}`);rerenderModule("project-center","bugs");}return;}
      const resolveBug=event.target.closest("[data-bug-resolve]");if(resolveBug){const state=ensureProjectState();const bug=(state.bugs||[]).find((item)=>item.id===resolveBug.dataset.bugResolve);if(bug)bug.status=bug.status==="Đã xử lý"?"Đang mở":"Đã xử lý";writeProjectState(state,`Cập nhật lỗi ${bug?.title}`);rerenderModule("project-center","bugs");return;}
      if(event.target.closest("[data-project-add-release]")){const version=window.prompt("Phiên bản:","v23")?.trim();const title=version&&window.prompt("Tên bản phát hành:")?.trim();if(title){const state=ensureProjectState();state.releases=state.releases||[];state.releases.unshift({version,title,date:new Date().toISOString().slice(0,10)});writeProjectState(state,`Phát hành ${version}`);rerenderModule("project-center","release");}return;}
    }
    const wiki=event.target.closest("[data-knowledge-center]");
    if(wiki){
      const state=ensureWikiState();
      const open=event.target.closest("[data-wiki-open]");if(open){state.activeArticle=open.dataset.wikiOpen;writeWikiState(state);rerenderModule("knowledge-center");return;}
      const mode=event.target.closest("[data-wiki-mode]");if(mode){wiki.querySelectorAll("[data-wiki-mode]").forEach((item)=>item.classList.toggle("active",item===mode));const split=wiki.querySelector(".wiki-split");if(split)split.dataset.mode=mode.dataset.wikiMode;return;}
      const filter=event.target.closest("[data-wiki-filter]");if(filter){wiki.querySelectorAll("[data-wiki-filter]").forEach((item)=>item.classList.toggle("active",item===filter));wiki.querySelectorAll("[data-wiki-articles] [data-wiki-open]").forEach((button)=>{const article=state.articles.find((item)=>item.id===button.dataset.wikiOpen);button.hidden=filter.dataset.wikiFilter==="bookmark"&&!article?.bookmark;});return;}
      const category=event.target.closest("[data-wiki-category]");if(category){wiki.querySelectorAll("[data-wiki-articles] [data-wiki-open]").forEach((button)=>{const article=state.articles.find((item)=>item.id===button.dataset.wikiOpen);button.hidden=article?.category!==category.dataset.wikiCategory;});return;}
      if(event.target.closest("[data-wiki-new]")){const item={id:`article-${Date.now()}`,title:"Bài viết chưa đặt tên",category:"Ghi chú",tags:[],bookmark:false,updated:new Date().toISOString().slice(0,10),content:"# Bài viết mới\n\nBắt đầu ghi lại kiến thức tại đây."};state.articles.unshift(item);state.activeArticle=item.id;writeWikiState(state);rerenderModule("knowledge-center");return;}
      if(event.target.closest("[data-wiki-save]")){const item=state.articles.find((entry)=>entry.id===wiki.dataset.activeArticle);if(item){item.title=wiki.querySelector("[data-wiki-title]").value.trim()||"Không có tiêu đề";item.category=wiki.querySelector("[data-wiki-category-input]").value.trim()||"Ghi chú";item.tags=wiki.querySelector("[data-wiki-tags]").value.split(",").map((tag)=>tag.trim()).filter(Boolean);item.content=wiki.querySelector("[data-wiki-content]").value;item.updated=new Date().toISOString().slice(0,10);writeWikiState(state);rerenderModule("knowledge-center");}return;}
      if(event.target.closest("[data-wiki-bookmark]")){const item=state.articles.find((entry)=>entry.id===wiki.dataset.activeArticle);if(item){item.bookmark=!item.bookmark;writeWikiState(state);event.target.closest("[data-wiki-bookmark]").textContent=item.bookmark?"★":"☆";event.target.closest("[data-wiki-bookmark]").classList.toggle("active",item.bookmark);}return;}
      const format=event.target.closest("[data-wiki-format]");if(format){const textarea=wiki.querySelector("[data-wiki-content]");const value=format.dataset.wikiFormat;const start=textarea.selectionStart;const end=textarea.selectionEnd;const selected=textarea.value.slice(start,end);const insertion=value.includes("text")?value.replace("text",selected||"text"):value+(selected||"");textarea.setRangeText(insertion,start,end,"end");textarea.focus();updateWikiPreview(wiki);return;}
      if(event.target.closest("[data-wiki-export]")){const item=state.articles.find((entry)=>entry.id===wiki.dataset.activeArticle);downloadText(`${(item?.title||"wiki").replace(/[^a-z0-9]+/gi,"-").toLowerCase()}.md`,wiki.querySelector("[data-wiki-content]").value,"text/markdown;charset=utf-8");return;}
      if(event.target.closest("[data-wiki-copy-link]")){navigator.clipboard.writeText(`${location.href.split("#")[0]}#wiki-${wiki.dataset.activeArticle}`);return;}
    }
    const media = event.target.closest("[data-media-center]");
    if (media) {
      const filterButton = event.target.closest("[data-media-filter]");
      if (filterButton) {
        media.querySelectorAll("[data-media-filter]").forEach((item) => item.classList.toggle("active", item === filterButton));
        let visible = 0;
        media.querySelectorAll("[data-media-id]").forEach((card) => {
          const item = mediaItemById(card.dataset.mediaId);
          const match = filterButton.dataset.mediaFilter === "all" || (filterButton.dataset.mediaFilter === "favorites" ? item?.favorite : card.dataset.mediaCategory === filterButton.dataset.mediaFilter);
          card.hidden = !match; if (match) visible += 1;
        });
        const empty = media.querySelector("[data-media-empty]"); if (empty) empty.hidden = visible > 0;
        return;
      }
      const viewButton = event.target.closest("[data-media-view]");
      if (viewButton) {
        media.querySelectorAll("[data-media-view]").forEach((item) => item.classList.toggle("active", item === viewButton));
        media.querySelector("[data-media-grid]")?.classList.toggle("list-view", viewButton.dataset.mediaView === "list");
        return;
      }
      if (event.target.closest("[data-media-add-url]")) { media.querySelector("[data-media-dialog]")?.showModal(); return; }
      if (event.target.closest("[data-media-save-url]")) {
        const title = media.querySelector("[data-media-url-title]")?.value.trim() || "Media mới";
        const url = media.querySelector("[data-media-url-input]")?.value.trim() || "";
        const category = media.querySelector("[data-media-url-category]")?.value || "gallery";
        if (!/^https?:\/\//i.test(url)) return media.querySelector("[data-media-url-input]")?.focus();
        const image = /\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(url);
        const audio = /\.(mp3|wav|ogg|m4a|aac)(\?|$)/i.test(url);
        const video = /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url) || Boolean(youtubeIdOf(url));
        const state = readMediaState();
        state.items.unshift({ id: `media-${Date.now()}`, title, url, category, type: image ? "image" : audio ? "audio" : video ? "video" : "link", source: new URL(url).hostname.replace(/^www\./, ""), favorite: false });
        writeMediaState(state, `Đã thêm ${title}`); refreshMediaCenter(); media.querySelector("[data-media-dialog]")?.close();
        return;
      }
      const openButton = event.target.closest("[data-media-open]");
      if (openButton) { openMediaItem(mediaItemById(openButton.dataset.mediaOpen)); return; }
      const favoriteButton = event.target.closest("[data-media-favorite]");
      if (favoriteButton) {
        const item = mediaItemById(favoriteButton.dataset.mediaFavorite);
        if (!item) return;
        if (item.local) { item.favorite = !item.favorite; if(item.persistent)mediaDbFavorite(item.id,item.favorite).catch(()=>{}); }
        else { const state = readMediaState(); const stored = state.items.find((entry) => entry.id === item.id); if (stored) stored.favorite = !stored.favorite; writeMediaState(state, `${stored?.favorite ? "Đã thích" : "Bỏ thích"} ${item.title}`); }
        refreshMediaCenter(); return;
      }
      const queueButton = event.target.closest("[data-media-queue]");
      if (queueButton) {
        const item = mediaItemById(queueButton.dataset.mediaQueue); const state = readMediaState(); const list = state.playlists[1] || state.playlists[0];
        if (item && list && !(list.items || []).includes(item.id)) { list.items = [...(list.items || []), item.id]; writeMediaState(state, `Đã thêm ${item.title} vào ${list.name}`); refreshMediaCenter(); }
        return;
      }
      const playlistButton = event.target.closest("[data-media-playlist]");
      if (playlistButton) {
        const state = readMediaState(); const list = state.playlists[Number(playlistButton.dataset.mediaPlaylist)]; const ids = new Set(list?.items || []); let visible = 0;
        media.querySelectorAll("[data-media-id]").forEach((card) => { const match = ids.has(card.dataset.mediaId); card.hidden = !match; if (match) visible += 1; });
        const empty = media.querySelector("[data-media-empty]"); if (empty) empty.hidden = visible > 0; return;
      }
      if (event.target.closest("[data-media-new-playlist]")) {
        const name = window.prompt("Tên playlist mới:", "Bộ sưu tập mới")?.trim();
        if (name) { const state = readMediaState(); state.playlists.push({ name, items: [] }); writeMediaState(state, `Đã tạo playlist ${name}`); refreshMediaCenter(); } return;
      }
      const moreButton = event.target.closest("[data-media-more]");
      if (moreButton) {
        const item = mediaItemById(moreButton.dataset.mediaMore); if (!item) return;
        if (item.local) { const removeLocal=async()=>{if(item.persistent)await mediaDbDelete(item.id);URL.revokeObjectURL(item.url);mediaSessionItems.delete(item.id);const state=readMediaState();state.playlists.forEach((list)=>list.items=(list.items||[]).filter((id)=>id!==item.id));writeMediaState(state,`Đã xóa ${item.title}`);refreshMediaCenter();};removeLocal().catch((error)=>{const activity=media.querySelector("[data-media-activity]");if(activity)activity.innerHTML=`<p>${escapeHtml(error.message)}</p>`;}); }
        else if (window.confirm(`Xóa “${item.title}” khỏi thư viện?`)) { const state = readMediaState(); state.items = state.items.filter((entry) => entry.id !== item.id); state.playlists.forEach((list) => list.items = (list.items || []).filter((id) => id !== item.id)); writeMediaState(state, `Đã xóa ${item.title}`); refreshMediaCenter(); }
        return;
      }
      if (event.target.closest("[data-media-close-preview]")) { const stage = media.querySelector("[data-media-preview]"); if (stage) stage.innerHTML = '<div class="media-preview-placeholder"><span>▶</span><strong>Chọn một media</strong><p>Ảnh, video hoặc âm thanh sẽ hiển thị tại đây.</p></div>'; return; }
      if (event.target.closest("[data-media-clear-activity]")) { const state = readMediaState(); state.activity = []; writeMediaState(state); refreshMediaCenter(); return; }
    }
    const ai = event.target.closest("[data-ai-center]");
    if (ai) {
      const tabButton = event.target.closest("[data-ai-tab]");
      if (tabButton) {
        ai.querySelectorAll("[data-ai-tab]").forEach((item) => item.classList.toggle("active", item === tabButton));
        ai.querySelectorAll("[data-ai-pane]").forEach((item) => item.classList.toggle("active", item.dataset.aiPane === tabButton.dataset.aiTab));
        return;
      }
      const quick = event.target.closest("[data-ai-quick]");
      if (quick) {
        const input = ai.querySelector("[data-ai-chat-input]");
        if (input) input.value = `${quick.dataset.aiQuick}: `;
        ai.querySelector('[data-ai-tab="chat"]')?.click();
        input?.focus();
        return;
      }
      const deleteSession = event.target.closest("[data-ai-delete-session]");
      if (deleteSession) {
        event.stopPropagation();
        const state = readAIState();
        state.sessions = state.sessions.filter((session) => session.id !== deleteSession.dataset.aiDeleteSession);
        if (!state.sessions.length) state.sessions.push({ id: `ai-${Date.now()}`, title: "Cuộc trò chuyện mới", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), messages: [] });
        if (!state.sessions.some((session) => session.id === state.activeSessionId)) state.activeSessionId = state.sessions[0].id;
        writeAIState(state);
        renderAIConversation();
        return;
      }
      if (event.target.closest("[data-ai-new]")) {
        const state = readAIState();
        const session = { id: `ai-${Date.now()}`, title: "Cuộc trò chuyện mới", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), messages: [] };
        state.sessions.unshift(session);
        state.activeSessionId = session.id;
        writeAIState(state);
        renderAIConversation();
        aiResult("Phiên mới", "Nhập yêu cầu để bắt đầu.");
        return;
      }
      if (event.target.closest("[data-ai-clear-chat]")) {
        const state = readAIState();
        const session = aiActiveSession(state);
        session.messages = [];
        session.title = "Cuộc trò chuyện mới";
        session.updatedAt = new Date().toISOString();
        writeAIState(state);
        renderAIConversation();
        return;
      }
      if (event.target.closest("[data-ai-stop]")) {
        aiActiveController?.abort();
        return;
      }
      const removeAttachment = event.target.closest("[data-ai-remove-attachment]");
      if (removeAttachment) {
        aiPendingAttachments.splice(Number(removeAttachment.dataset.aiRemoveAttachment), 1);
        renderAIAttachments();
        return;
      }
      const copyMessage = event.target.closest("[data-ai-copy-message]");
      if (copyMessage) {
        const message = aiActiveSession(readAIState()).messages.find((item) => item.id === copyMessage.dataset.aiCopyMessage);
        if (message) navigator.clipboard.writeText(message.text);
        return;
      }
      const regenerate = event.target.closest("[data-ai-regenerate]");
      if (regenerate) {
        const state = readAIState();
        const session = aiActiveSession(state);
        const index = session.messages.findIndex((message) => message.id === regenerate.dataset.aiRegenerate);
        const previousUser = session.messages.slice(0, index).reverse().find((message) => message.role === "user");
        if (previousUser) {
          session.messages = session.messages.slice(0, Math.max(0, index));
          writeAIState(state);
          const form = ai.querySelector("[data-ai-chat-form]");
          if (form) aiRunChat(form, previousUser.text.replace(/\n\[Đính kèm:.*\]$/, ""));
        }
        return;
      }
      const sessionButton = event.target.closest("[data-ai-session]");
      if (sessionButton) {
        const state = readAIState();
        const session = state.sessions.find((item) => item.id === sessionButton.dataset.aiSession);
        if (session) {
          state.activeSessionId = session.id;
          writeAIState(state);
          renderAIConversation();
          const last = [...session.messages].reverse().find((message) => message.role === "assistant");
          if (last) aiResult(session.title, last.text);
        }
        return;
      }
      if (event.target.closest("[data-ai-example]")) {
        const values = { "[data-ai-role]": "Chuyên gia chiến lược YouTube", "[data-ai-goal]": "Viết kịch bản giữ chân người xem", "[data-ai-audience]": "Nam nữ 40-65 tuổi", "[data-ai-context]": "Câu chuyện gia đình cảm động, thời lượng 12 phút", "[data-ai-output]": "Hook, 5 phần nội dung, cao trào, CTA; tiếng Việt tự nhiên" };
        Object.entries(values).forEach(([selector, value]) => { const field = ai.querySelector(selector); if (field) field.value = value; });
        return;
      }
      if (event.target.closest("[data-ai-build-prompt]")) {
        const value = (selector, fallback) => ai.querySelector(selector)?.value.trim() || fallback;
        const prompt = [`VAI TRÒ\nBạn là ${value("[data-ai-role]", "một chuyên gia phù hợp")}.`, `\nMỤC TIÊU\n${value("[data-ai-goal]", "Hoàn thành yêu cầu chính xác")}.`, `\nĐỐI TƯỢNG\n${value("[data-ai-audience]", "Người dùng phổ thông")}.`, `\nNGỮ CẢNH\n${value("[data-ai-context]", "Chưa cung cấp; hãy nêu giả định trước khi trả lời")}.`, `\nGIỌNG ĐIỆU\n${value("[data-ai-tone]", "Chuyên nghiệp")}.`, `\nĐẦU RA BẮT BUỘC\n${value("[data-ai-output]", "Trình bày từng bước, rõ ràng và có ví dụ")}.`, "\nQUY TẮC\n- Không bịa dữ kiện.\n- Nêu giả định và điểm chưa chắc chắn.\n- Tự kiểm tra kết quả trước khi trả lời.\n- Kết thúc bằng checklist hành động."].join("\n");
        aiResult("Prompt hoàn chỉnh", prompt);
        return;
      }
      if (event.target.closest("[data-ai-optimize]")) {
        const input = ai.querySelector("[data-ai-optimize-input]")?.value.trim() || "";
        if (!input) return ai.querySelector("[data-ai-optimize-input]")?.focus();
        const options = Array.from(ai.querySelectorAll("[data-ai-opt]:checked")).map((item) => item.dataset.aiOpt);
        if (aiIsCloudModel(ai.querySelector("[data-ai-model]")?.value)) {
          aiResult("Đang tối ưu với Gemini 3.5", "Creative AI đang phân tích cấu trúc và ràng buộc...");
          try {
            const action = await creativeAIRequest("ai-center", `Tối ưu prompt sau với các tiêu chí ${options.join(", ")}:\n\n${input}`, "chat", { model: ai.querySelector("[data-ai-model]")?.value, mode: "prompt-optimizer", requireProvider: true });
            const scoreNode = ai.querySelector("[data-ai-score]"); if (scoreNode) scoreNode.textContent = "96";
            aiResult("Prompt tối ưu · Gemini 3.5", action.output || "");
          } catch (error) {
            aiResult("Cloud AI chưa sẵn sàng", `${aiLocalAnswer(input, "analyst")}\n\n${error.message}`);
          }
          return;
        }
        const optimized = [`VAI TRÒ: Hãy đóng vai chuyên gia có kinh nghiệm thực tế phù hợp với nhiệm vụ.`, `\nNHIỆM VỤ: ${input}`, options.includes("structure") ? "\nCẤU TRÚC: Phân tích mục tiêu, thực hiện theo từng bước, sau đó tự kiểm tra kết quả." : "", options.includes("constraints") ? "\nRÀNG BUỘC: Không bịa thông tin; nêu rõ giả định; ưu tiên giải pháp có thể thực hiện ngay." : "", options.includes("examples") ? "\nVÍ DỤ: Cung cấp ít nhất 2 ví dụ cụ thể và một trường hợp cần tránh." : "", options.includes("reasoning") ? "\nQUY TRÌNH: Giải thích ngắn gọn cơ sở của từng quyết định quan trọng." : "", "\nĐẦU RA: Dùng tiêu đề ngắn, danh sách hành động và checklist hoàn thành."].filter(Boolean).join("\n");
        const score = Math.min(98, 58 + options.length * 9 + Math.min(8, Math.round(input.length / 80)));
        const scoreNode = ai.querySelector("[data-ai-score]"); if (scoreNode) scoreNode.textContent = score;
        aiResult(`Prompt tối ưu · ${score}/100`, optimized);
        return;
      }
      if (event.target.closest("[data-ai-swap]")) {
        const source = ai.querySelector("[data-ai-source-lang]"); const target = ai.querySelector("[data-ai-target-lang]");
        if (source && target) [source.value, target.value] = [target.value, source.value];
        const input = ai.querySelector("[data-ai-translate-input]"); const output = ai.querySelector("[data-ai-translate-output]");
        if (input && output) [input.value, output.value] = [output.value, input.value];
        return;
      }
      if (event.target.closest("[data-ai-translate]")) {
        const input = ai.querySelector("[data-ai-translate-input]")?.value.trim() || "";
        const target = ai.querySelector("[data-ai-target-lang]")?.value;
        if (!input) return ai.querySelector("[data-ai-translate-input]")?.focus();
        if (aiIsCloudModel(ai.querySelector("[data-ai-model]")?.value)) {
          aiResult("Đang dịch với Gemini 3.5", "Giữ nguyên ý nghĩa, tone và thuật ngữ...");
          try {
            const action = await creativeAIRequest("ai-center", `Dịch tự nhiên sang ${target === "en" ? "English" : "Tiếng Việt"}:\n\n${input}`, "translate", { model: ai.querySelector("[data-ai-model]")?.value, target, requireProvider: true });
            const output = ai.querySelector("[data-ai-translate-output]"); if (output) output.value = action.output || "";
            aiResult("Bản dịch Gemini 3.5", action.output || "");
          } catch (error) {
            aiResult("Cloud AI chưa sẵn sàng", error.message);
          }
          return;
        }
        const translated = target === "en" ? `Act as an expert assistant. Preserve the original intent and execute this request accurately:\n\n${input}\n\nReturn a clear, structured answer with practical examples and an action checklist.` : `Hãy đóng vai trợ lý chuyên gia. Giữ nguyên ý nghĩa ban đầu và thực hiện chính xác yêu cầu sau:\n\n${input}\n\nTrả lời rõ ràng, có cấu trúc, ví dụ thực tế và checklist hành động.`;
        const output = ai.querySelector("[data-ai-translate-output]"); if (output) output.value = translated;
        aiResult("Prompt đã chuyển ngữ", translated);
        return;
      }
      if (event.target.closest("[data-ai-add-step]")) {
        const steps = ai.querySelector("[data-ai-workflow-steps]");
        const number = (steps?.children.length || 0) + 1;
        steps?.insertAdjacentHTML("beforeend", `<label><span>${number}</span><input value="Bước xử lý ${number}" data-ai-step><button class="interactive" type="button" data-ai-remove-step aria-label="Xóa bước">×</button></label>`);
        return;
      }
      const removeStep = event.target.closest("[data-ai-remove-step]");
      if (removeStep) { removeStep.closest("label")?.remove(); return; }
      if (event.target.closest("[data-ai-run-workflow]")) {
        const source = ai.querySelector("[data-ai-workflow-input]")?.value.trim() || "Chưa có dữ liệu đầu vào";
        const steps = Array.from(ai.querySelectorAll("[data-ai-step]")).map((item) => item.value.trim()).filter(Boolean);
        if (aiIsCloudModel(ai.querySelector("[data-ai-model]")?.value)) {
          aiResult("Workflow Gemini đang chạy", "Các bước được gửi trong một tác vụ gộp để tiết kiệm quota...");
          try {
            const action = await creativeAIRequest("ai-center", JSON.stringify({ input: source, platform: "General", language: "Tiếng Việt", style: "Chuyên nghiệp", steps: steps.map((id) => ({ id, enabled: true })) }), "workflow", { model: ai.querySelector("[data-ai-model]")?.value, requireProvider: true });
            aiResult("Workflow Gemini hoàn tất", action.output || "");
          } catch (error) {
            aiResult("Cloud workflow chưa sẵn sàng", error.message);
          }
          return;
        }
        const result = [`WORKFLOW HOÀN TẤT`, `\nĐầu vào: ${source}`, ...steps.map((step, index) => `\nBƯỚC ${index + 1}: ${step}\n${aiLocalAnswer(`${step}. Dữ liệu: ${source}`, index === 0 ? "analyst" : "smart-local").split("\n").slice(0, 4).join("\n")}`), "\nKết luận: Các bước đã được xử lý. Hãy kiểm tra và tinh chỉnh kết quả trước khi xuất bản."].join("\n");
        aiResult("Workflow hoàn thành", result);
        return;
      }
      if (event.target.closest("[data-ai-copy-result]")) { navigator.clipboard.writeText(ai.querySelector("[data-ai-result]")?.textContent || ""); return; }
      if (event.target.closest("[data-ai-save-result]")) { const text = ai.querySelector("[data-ai-result]")?.textContent || ""; aiSaveSession(ai.querySelector("[data-ai-result-title]")?.textContent, "", text); return; }
      if (event.target.closest("[data-ai-export-result]")) { downloadText("hh-ai-center-result.txt", ai.querySelector("[data-ai-result]")?.textContent || ""); return; }
    }
    const panel = event.target.closest("[data-social-downloader]");
    if (panel) {
      const form = panel.querySelector("[data-download-form]");
      const urlInput = panel.querySelector("[data-download-url]");
      if (event.target.closest("[data-download-paste]")) {
        navigator.clipboard.readText().then((text) => { if (urlInput) { urlInput.value = text.trim(); analyzeDownloadUrl(urlInput.value, form?.querySelector("[data-download-source-kind]")?.value); } }).catch(() => urlInput?.focus());
        return;
      }
      const sourceButton = event.target.closest("[data-download-source]");
      if (sourceButton) { panel.querySelectorAll("[data-download-source]").forEach((item) => item.classList.toggle("active", item === sourceButton)); const kind = sourceButton.dataset.downloadSource || "single"; const sourceField = form?.querySelector("[data-download-source-kind]"); if (sourceField) sourceField.value = kind; analyzeDownloadUrl(urlInput?.value.trim() || "", kind); return; }
      const platformButton = event.target.closest("[data-download-platform]");
      if (platformButton) { const platform = platformButton.dataset.downloadPlatform || "nền tảng"; if (urlInput) { urlInput.placeholder = `Dán link ${platform} công khai...`; urlInput.focus(); } return; }
      if (event.target.closest("[data-download-analyze]")) { analyzeDownloadUrl(urlInput?.value.trim() || "", form?.querySelector("[data-download-source-kind]")?.value); return; }
      if (event.target.closest("[data-download-retry]")) { if (form) requestDownload(form); return; }
      if (event.target.closest("[data-download-config]")) { showDownloadPreview('<div class="download-result ready"><span>Cấu hình</span><strong>Kết nối Download Engine</strong><p>Trên Vercel, thêm <code>VIDEO_DOWNLOADER_API_URL</code> trỏ đến dịch vụ xử lý media do bạn quản lý và (nếu cần) <code>VIDEO_DOWNLOADER_API_KEY</code>. Dịch vụ phải chỉ xử lý URL công khai, kiểm tra quyền sử dụng và trả JSON gồm <code>url</code>, <code>filename</code> hoặc <code>picker</code>.</p><div class="download-result-actions"><button class="interactive" type="button" data-download-copy-config>Sao chép tên biến</button><a class="interactive" href="https://vercel.com/docs/environment-variables" target="_blank" rel="noopener">Mở Vercel</a></div></div>', "ready"); return; }
      const historyButton = event.target.closest("[data-download-history-url]");
      if (historyButton) { if (urlInput) urlInput.value = historyButton.dataset.downloadHistoryUrl; analyzeDownloadUrl(historyButton.dataset.downloadHistoryUrl, form?.querySelector("[data-download-source-kind]")?.value); return; }
      if (event.target.closest("[data-download-clear]")) { updateDownloadHistory([]); return; }
      const copyButton = event.target.closest("[data-download-copy]");
      if (copyButton) { navigator.clipboard.writeText(copyButton.dataset.downloadCopy || ""); copyButton.textContent = "Đã sao chép"; return; }
      if (event.target.closest("[data-download-copy-config]")) { navigator.clipboard.writeText("VIDEO_DOWNLOADER_API_URL\nVIDEO_DOWNLOADER_API_KEY"); event.target.closest("[data-download-copy-config]").textContent = "Đã sao chép"; return; }
    }
    const studioButton = event.target.closest("[data-studio-action]");
    if (!studioButton) return;
    const moduleId = studioButton.dataset.studioModule;
    const module = modules.find((item) => item.id === moduleId);
    if (!module) return;
    const profile = profileFor(module);
    const key = `${stateKey}:${module.id}:studio`;
    const input = grid.querySelector(`[data-studio-input="${CSS.escape(module.id)}"]`);
    const preview = grid.querySelector(`[data-studio-preview="${CSS.escape(module.id)}"]`);
    const current = JSON.parse(localStorage.getItem(key) || "null") || {};
    const action = studioButton.dataset.studioAction;
    const inputText = (input?.value || profile.sample).trim();
    const generated = {
      text: `${profile.verb}: ${inputText}`,
      at: new Date().toISOString(),
      module: module.title
    };

    if (action === "generate") {
      const items = [generated, ...(current.items || profile.items || []).map((item) => typeof item === "string" ? { text: item } : item)].slice(0, 12);
      const next = { ...current, input: inputText, items, created: Number(current.created || 0) + 1, metricBase: Math.min(99, Number(current.metricBase || 7) + 1) };
      localStorage.setItem(key, JSON.stringify(next));
      if (preview) preview.innerHTML = items.slice(0, 5).map((item, index) => `<p><b>${String(index + 1).padStart(2, "0")}</b>${escapeHtml(item.text || item)}</p>`).join("");
      const inlineOutput = grid.querySelector(`[data-inline-output="${CSS.escape(module.id)}"]`);
      if (inlineOutput) inlineOutput.textContent = moduleDemoText(module, inputText);
      return;
    }

    if (action === "save") {
      localStorage.setItem(key, JSON.stringify({ ...current, input: inputText, savedAt: new Date().toISOString() }));
      if (preview) preview.insertAdjacentHTML("afterbegin", `<p><b>OK</b>Đã lưu lúc ${new Date().toLocaleTimeString("vi-VN")}</p>`);
      return;
    }

    if (action === "export") {
      downloadText(`${module.id}-studio.json`, JSON.stringify({ module, studio: current, input: inputText }, null, 2), "application/json;charset=utf-8");
      return;
    }

    if (action === "google") {
      window.open(`https://www.google.com/search?q=${encodeURIComponent(`${module.title} ${inputText}`)}`, "_blank", "noopener");
      return;
    }

    if (action === "clear") {
      localStorage.removeItem(key);
      if (preview) preview.innerHTML = (profile.items || []).map((item, index) => `<p><b>${String(index + 1).padStart(2, "0")}</b>${escapeHtml(item)}</p>`).join("");
    }
  });

  detailMeta?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-module-fav]");
    if (!button) return;
    toggleFavorite(button.dataset.moduleFav);
    renderDetail(selectedModule);
    render();
  });

  toolGrid?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-module-tool]");
    if (!button || !selectedModule) return;
    if (actionMode) actionMode.value = button.dataset.moduleTool;
    openModuleWorkspace(selectedModule, button.dataset.moduleTool);
  });

  const platformRequest = async (path, options = {}) => {
    if (!REALTIME_URL) throw new Error("Realtime backend is not configured.");
    const token = window.HHAuthSession?.token?.() || "";
    const response = await fetch(`${REALTIME_URL}${path}`, {
      method: options.method || "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {})
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Backend request failed.");
    return data;
  };

  const platformApi = (path, payload) => platformRequest(path, { method: "POST", body: payload });

  runDemo?.addEventListener("click", async () => {
    if (!selectedModule || !demoOutput) return;
    const localOutput = moduleDemoText(selectedModule, demoInput?.value || "");
    if (!REALTIME_URL) {
      demoOutput.textContent = `${localOutput}\n\n[Backend chưa cấu hình: đang chạy local trong HTML.]`;
      return;
    }
    demoOutput.textContent = "Đang gửi module action lên backend...";
    try {
      const data = await platformApi(`/api/modules/${encodeURIComponent(selectedModule.id)}/actions`, {
        actionType: actionMode?.value || "run",
        input: demoInput?.value || "",
        meta: { title: selectedModule.title, requiresBackend: selectedModule.requiresBackend }
      });
      demoOutput.textContent = `${localOutput}\n\n[Backend MongoDB]\nAction ID: ${data.action?._id || "created"}\n${data.action?.output || ""}`;
    } catch (error) {
      demoOutput.textContent = `${localOutput}\n\n[Backend lỗi hoặc chưa deploy]\n${error.message}`;
    }
  });

  saveState?.addEventListener("click", async () => {
    if (!selectedModule) return;
    const allState = JSON.parse(localStorage.getItem(stateKey) || "{}");
    allState[selectedModule.id] = {
      title: itemTitle?.value || selectedModule.title,
      actionType: actionMode?.value || "save",
      input: demoInput?.value || "",
      output: demoOutput?.textContent || "",
      history: [
        { title: itemTitle?.value || selectedModule.title, input: demoInput?.value || "", output: demoOutput?.textContent || "", savedAt: new Date().toISOString() },
        ...(allState[selectedModule.id]?.history || [])
      ].slice(0, 20),
      savedAt: new Date().toISOString()
    };
    localStorage.setItem(stateKey, JSON.stringify(allState));
    renderItems(allState[selectedModule.id].history);
    if (REALTIME_URL) {
      try {
        const data = await platformApi(`/api/modules/${encodeURIComponent(selectedModule.id)}/items`, {
          title: itemTitle?.value || selectedModule.title,
          type: actionMode?.value || "module-state",
          data: allState[selectedModule.id]
        });
        if (demoOutput) demoOutput.textContent = `${demoOutput.textContent}\n\n[Đã lưu local + MongoDB: ${data.item?._id || "created"}]`;
        return;
      } catch (error) {
        if (demoOutput) demoOutput.textContent = `${demoOutput.textContent}\n\n[Đã lưu local, backend lỗi: ${error.message}]`;
        return;
      }
    }
    if (demoOutput) demoOutput.textContent = `${demoOutput.textContent}\n\n[Đã lưu local cho ${selectedModule.title}]`;
  });

  copyOutput?.addEventListener("click", async () => {
    const text = demoOutput?.textContent || "";
    if (text) await navigator.clipboard.writeText(text);
  });

  loadHistory?.addEventListener("click", async () => {
    if (!selectedModule) return;
    const localState = JSON.parse(localStorage.getItem(stateKey) || "{}")[selectedModule.id];
    renderItems(localState?.history || []);
    if (!REALTIME_URL) return;
    try {
      const data = await platformRequest(`/api/modules/${encodeURIComponent(selectedModule.id)}/items`, { method: "GET" });
      renderItems(data.items || []);
      if (demoOutput) demoOutput.textContent = `${demoOutput.textContent}\n\n[Đã tải lịch sử MongoDB: ${(data.items || []).length} mục]`;
    } catch (error) {
      if (demoOutput) demoOutput.textContent = `${demoOutput.textContent}\n\n[Tải lịch sử backend lỗi: ${error.message}]`;
    }
  });

  exportData?.addEventListener("click", () => {
    if (!selectedModule) return;
    const state = JSON.parse(localStorage.getItem(stateKey) || "{}")[selectedModule.id] || {};
    downloadText(`${selectedModule.id}-data.json`, JSON.stringify({ module: selectedModule, state }, null, 2), "application/json;charset=utf-8");
  });

  window.addEventListener("hh:modules-ready", (event) => {
    modules = Array.isArray(event.detail) ? event.detail : [];
    updateCounters();
    const active = document.querySelector("[data-module-filter].active");
    activeFilter = active?.dataset.moduleFilter || "all";
    selectedModule = modules[0] || null;
    renderDetail(selectedModule);
    render();
  });
  window.addEventListener("hh:auth-change", () => {
    updateCounters();
    render();
  });

  const creativeLegacyModuleIds = new Set(["ai-center", "creator-studio", "media-center", "ai-automation"]);
  const platformRoot = byId("platform");
  const platformHomeParent = platformRoot?.parentNode || null;
  const platformHomeAnchor = platformRoot?.ownerDocument?.createComment?.("hh-creative-platform-home") || null;
  if (platformRoot?.parentNode && platformHomeAnchor) platformRoot.parentNode.insertBefore(platformHomeAnchor, platformRoot);

  const restoreEmbeddedPlatform = (expectedEmbedding = platformEmbedding) => {
    if (!platformRoot || !expectedEmbedding || platformEmbedding !== expectedEmbedding) return false;
    const focusedInsidePlatform = platformRoot.contains(platformRoot.ownerDocument?.activeElement);
    const scrollNodes = [
      platformRoot.ownerDocument?.scrollingElement,
      expectedEmbedding.host?.closest?.(".creative-os__workspace"),
      expectedEmbedding.host?.closest?.(".app-main")
    ].filter((node, index, values) => node && values.indexOf(node) === index)
      .map((node) => ({ node, top: node.scrollTop, left: node.scrollLeft }));
    if (focusedInsidePlatform) platformRoot.ownerDocument?.activeElement?.blur?.();
    platformEmbedding = null;
    platformRoot.classList.remove("app-workspace__platform", "creative-os-embedded-platform");
    delete platformRoot.dataset.cosEmbeddedPlatform;
    const anchorParent = platformHomeAnchor?.parentNode;
    const connectedAnchorParent = anchorParent && anchorParent.isConnected !== false ? anchorParent : null;
    const connectedHomeParent = platformHomeParent && platformHomeParent.isConnected !== false ? platformHomeParent : null;
    const homeParent = connectedAnchorParent || connectedHomeParent || byId("top");
    if (homeParent === connectedAnchorParent) homeParent.insertBefore(platformRoot, platformHomeAnchor.nextSibling);
    else homeParent?.append?.(platformRoot);
    platformRoot.hidden = expectedEmbedding.hidden;
    render();
    scrollNodes.forEach(({ node, top, left }) => {
      node.scrollTop = top;
      node.scrollLeft = left;
    });
    if (focusedInsidePlatform && expectedEmbedding.returnFocus?.isConnected && !platformRoot.contains(expectedEmbedding.returnFocus)) {
      expectedEmbedding.returnFocus.focus?.({ preventScroll: true });
    }
    return true;
  };

  window.HHCreativeLegacyTools = {
    supports(view) {
      return view === "ai-script" || creativeLegacyModuleIds.has(view);
    },
    mount(host, options = {}) {
      const view = String(options.view || "");
      if (view === "ai-script") {
        host.innerHTML = '<div class="creative-ai-script-host tool-neon-page" data-ai-script-host><div class="creative-ai-script-loading"><i></i><strong>Đang mở Kịch bản AI Studio...</strong></div></div>';
        const scriptHost = host.firstElementChild;
        window.HHCreativeSuite?.mountScriptStudio?.(scriptHost);
        return { unmount() { scriptHost?.remove?.(); } };
      }
      if (!host || !platformRoot || !creativeLegacyModuleIds.has(view)) throw new Error("Công cụ sáng tạo chưa sẵn sàng.");
      restoreEmbeddedPlatform();
      const embedding = {
        view,
        host,
        hidden: platformRoot.hidden,
        returnFocus: platformRoot.ownerDocument?.activeElement || null
      };
      platformEmbedding = embedding;
      if (!grid.querySelector(`[data-module-id="${view}"]`)) render();
      if (!grid.querySelector(`[data-module-id="${view}"]`)) {
        platformEmbedding = null;
        throw new Error(`Không tìm thấy module ${view} trong registry.`);
      }
      platformRoot.hidden = false;
      platformRoot.classList.add("app-workspace__platform", "creative-os-embedded-platform");
      platformRoot.dataset.cosEmbeddedPlatform = view;
      grid.querySelectorAll("[data-module-id]").forEach((card) => {
        const active = card.dataset.moduleId === view;
        card.hidden = !active;
        card.toggleAttribute("data-shell-active", active);
      });
      host.replaceChildren(platformRoot);
      if (view === "ai-center") loadAICenterStatus();
      if (view === "media-center") hydrateMediaLibrary();
      window.HHExtensionSuite?.mount?.(grid, [modules.find((item) => item.id === view)].filter(Boolean));
      return {
        unmount() {
          restoreEmbeddedPlatform(embedding);
        }
      };
    },
    unmount() {
      restoreEmbeddedPlatform();
    }
  };

  updateCounters();
  render();
}
function initCreatorWorkspace() {
  if (!document.body.classList.contains("home-neon")) return;
  const consoleRoot = byId("platformConsole");
  if (!consoleRoot) return;

  const tabs = consoleRoot.querySelectorAll("[data-platform-tab]");
  const panels = consoleRoot.querySelectorAll("[data-platform-panel]");

  const activate = (name) => {
    tabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.platformTab === name));
    panels.forEach((panel) => panel.classList.toggle("active", panel.dataset.platformPanel === name));
  };

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => activate(tab.dataset.platformTab));
  });

  const val = (id) => byId(id)?.value.trim() || "";
  const write = (id, text) => {
    const node = byId(id);
    if (node) node.textContent = text;
  };
  const copyFrom = async (id) => {
    const text = byId(id)?.textContent || "";
    if (!text) return;
    await navigator.clipboard.writeText(text);
  };

  const roleLabels = {
    mentor: "Mentor sáng tạo",
    writer: "Biên kịch YouTube",
    designer: "UI/UX Designer",
    marketer: "Marketing Advisor"
  };

  byId("generateChatReply")?.addEventListener("click", () => {
    const role = val("chatRole") || "mentor";
    const goal = val("chatGoal") || "phát triển ý tưởng mới";
    const input = val("chatInput") || "Chưa có nội dung đầu vào.";
    const output = `${roleLabels[role] || role}\n\nMục tiêu: ${goal}\n\nGợi ý nhanh:\n1. Chốt một kết quả cụ thể cần đạt trước khi viết dài.\n2. Tách ý tưởng thành 3 phần: hook, nội dung chính, lời kêu gọi hành động.\n3. Giữ một tone xuyên suốt để người xem nhận ra phong cách của bạn.\n4. Nếu dùng AI thật, hãy gửi prompt dưới dạng vai trò + bối cảnh + yêu cầu + định dạng output.\n\nPrompt tiếp theo có thể dùng:\n\"Bạn là ${roleLabels[role] || role}. Hãy giúp tôi ${goal}. Dữ liệu đầu vào: ${input}. Trả lời bằng checklist rõ ràng, có ví dụ cụ thể.\"`;
    write("chatOutput", output);
  });

  byId("saveChatNote")?.addEventListener("click", () => {
    const notes = JSON.parse(localStorage.getItem("hh-chat-notes") || "[]");
    notes.unshift({ at: new Date().toISOString(), role: val("chatRole"), goal: val("chatGoal"), input: val("chatInput"), output: byId("chatOutput")?.textContent || "" });
    localStorage.setItem("hh-chat-notes", JSON.stringify(notes.slice(0, 30)));
    write("chatOutput", `${byId("chatOutput")?.textContent || ""}\n\n[Đã lưu note local: ${notes.length > 30 ? 30 : notes.length}/30]`);
  });
  byId("copyChatReply")?.addEventListener("click", () => copyFrom("chatOutput"));

  const promptTemplates = {
    rewrite: ({ tone, brief }) => `Bạn là biên kịch YouTube chuyên kể chuyện cảm xúc.\n\nNhiệm vụ: Viết lại nội dung dưới đây thành một kịch bản mới, giữ ý chính nhưng thay đổi cách kể, nhịp dựng và câu chữ.\n\nTone: ${tone}\n\nYêu cầu:\n- Mở đầu có hook mạnh trong 10 giây đầu.\n- Câu văn tự nhiên, dễ đọc voice-over.\n- Có cao trào, chuyển cảnh rõ, kết thúc có bài học và CTA.\n- Không sao chép nguyên văn.\n\nNội dung gốc:\n${brief}`,
    title: ({ tone, brief }) => `Hãy tạo 20 title YouTube tiếng Việt cho nội dung sau.\n\nTone: ${tone}\n\nQuy tắc:\n- Dưới 100 ký tự.\n- Có tò mò nhưng không lừa người xem.\n- Phù hợp khán giả 40+.\n- Chia thành 4 nhóm: cảm xúc, bí mật, gia đình, bài học.\n\nNội dung:\n${brief}`,
    image: ({ tone, brief }) => `Tạo prompt ảnh AI cinematic cho thumbnail/video.\n\nPhong cách: ${tone}\n\nTrả về:\n1. Prompt chính bằng tiếng Anh.\n2. Negative prompt.\n3. Gợi ý màu sắc, ánh sáng, bố cục.\n4. Text ngắn đặt trên thumbnail.\n\nBrief:\n${brief}`,
    summary: ({ tone, brief }) => `Tóm tắt nội dung sau theo tone ${tone}.\n\nTrả về:\n- 5 ý chính.\n- 3 điểm cảm xúc mạnh.\n- 1 câu hook.\n- 1 CTA phù hợp.\n\nNội dung:\n${brief}`
  };

  byId("buildPromptButton")?.addEventListener("click", () => {
    const template = promptTemplates[val("promptTemplate")] || promptTemplates.rewrite;
    write("promptOutput", template({ tone: val("promptTone") || "tự nhiên", brief: val("promptBrief") || "Chưa có brief." }));
  });
  byId("copyPromptButton")?.addEventListener("click", () => copyFrom("promptOutput"));
  byId("downloadPromptButton")?.addEventListener("click", () => downloadText("hh-prompt-studio.txt", byId("promptOutput")?.textContent || ""));

  byId("generateScriptButton")?.addEventListener("click", () => {
    const topic = val("scriptTopic") || "Một câu chuyện gia đình cảm động";
    const length = val("scriptLength");
    const audience = val("scriptAudience") || "người xem đại chúng";
    const notes = val("scriptNotes") || "Chưa có ghi chú thêm.";
    const beats = length === "short"
      ? ["0-3s: Câu hook gây tò mò", "3-15s: Vấn đề chính", "15-40s: Twist/cao trào", "40-55s: Bài học", "55-60s: CTA"]
      : length === "long"
        ? ["Tập 1: Hook và biến cố", "Tập 2: Bí mật cũ", "Tập 3: Hiểu lầm bùng nổ", "Tập 4: Bằng chứng xuất hiện", "Tập 5: Hóa giải và bài học"]
        : ["Mở đầu: Hook cảm xúc", "Phần 1: Bối cảnh và nhân vật", "Phần 2: Mâu thuẫn chính", "Phần 3: Cao trào", "Phần 4: Sự thật", "Kết: Bài học + CTA"];
    const output = `KHUNG KỊCH BẢN\n\nChủ đề: ${topic}\nKhán giả: ${audience}\nGhi chú: ${notes}\n\nCấu trúc:\n${beats.map((beat, index) => `${index + 1}. ${beat}`).join("\n")}\n\nHook mẫu:\n\"Ông ấy im lặng suốt 20 năm, cho đến ngày một lá thư cũ khiến cả gia đình phải nhìn lại mọi chuyện.\"\n\nCTA mẫu:\n\"Nếu bạn từng hiểu lầm một người thân yêu, hãy để lại một bình luận để câu chuyện này đến được với nhiều người hơn.\"`;
    write("scriptOutput", output);
  });
  byId("copyScriptButton")?.addEventListener("click", () => copyFrom("scriptOutput"));
  byId("downloadScriptButton")?.addEventListener("click", () => downloadText("hh-script-generator.txt", byId("scriptOutput")?.textContent || ""));
}

function initCommunityChat() {
  if (!document.body.classList.contains("home-neon")) return;
  const root = byId("chat");
  if (!root) return;

  const profileKey = "hh-chat-profile";
  const roomButtons = root.querySelectorAll("[data-chat-room]");
  const nicknameInput = byId("chatNickname");
  const avatarUrlInput = byId("chatAvatarUrl");
  const avatarPreview = byId("chatAvatarPreview");
  const saveProfile = byId("saveChatProfile");
  const userList = byId("chatUserList");
  const roomLabel = byId("chatRoomLabel");
  const status = byId("chatStatus");
  const messagesBox = byId("chatMessages");
  const messageInput = byId("chatMessageInput");
  const sendButton = byId("sendChatMessage");
  const refreshButton = byId("refreshChatButton");
  const voiceButton = byId("chatVoiceButton");
  const anonymousIdKey = "hh-anonymous-id";
  let room = "general";
  let pollingTimer;
  let lastMessageSignature = "";
  let profile = JSON.parse(localStorage.getItem(profileKey) || "{}");

  const fallbackName = () => {
    const tokenName = localStorage.getItem("hh-chat-last-name");
    return tokenName || "Khách HH";
  };

  const anonymousId = () => {
    let id = localStorage.getItem(anonymousIdKey);
    if (!id) {
      id = randomId();
      localStorage.setItem(anonymousIdKey, id);
    }
    return id;
  };

  const initials = (name) => (name || "HH").split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();

  const applyProfile = () => {
    profile = {
      nickname: (profile.nickname || fallbackName()).slice(0, 32),
      avatarUrl: profile.avatarUrl || "",
      color: profile.color || `hsl(${Math.floor(Math.random() * 360)} 90% 72%)`
    };
    if (nicknameInput) nicknameInput.value = profile.nickname;
    if (avatarUrlInput) avatarUrlInput.value = profile.avatarUrl;
    if (avatarPreview) {
      avatarPreview.textContent = profile.avatarUrl ? "" : initials(profile.nickname);
      avatarPreview.style.backgroundImage = profile.avatarUrl ? `url("${profile.avatarUrl}")` : "";
      avatarPreview.style.backgroundColor = profile.color;
    }
    localStorage.setItem(profileKey, JSON.stringify(profile));
  };

  const chatRequest = async (path, options = {}) => {
    if (!REALTIME_URL) throw new Error("Backend chat chưa cấu hình.");
    const token = window.HHAuthSession?.token?.() || "";
    const response = await fetch(`${REALTIME_URL}${path}`, {
      method: options.method || "GET",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {})
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Chat request failed.");
    return data;
  };

  const renderUsers = (messages) => {
    if (!userList) return;
    const users = new Map();
    messages.forEach((item) => {
      const data = item.data || {};
      if (!data.nickname) return;
      users.set(data.nickname, { nickname: data.nickname, avatarUrl: data.avatarUrl, color: data.color, at: item.createdAt });
    });
    const rows = [...users.values()].slice(-10).reverse();
    userList.innerHTML = rows.length ? rows.map((user) => `
      <div class="chat-user">
        <span style="${user.avatarUrl ? `background-image:url('${user.avatarUrl}')` : `background:${user.color || "#ff4fd8"}`}">${user.avatarUrl ? "" : initials(user.nickname)}</span>
        <strong>${user.nickname}</strong>
      </div>
    `).join("") : "<p>Chưa có ai trong phòng.</p>";
  };

  const renderMessages = (items) => {
    if (!messagesBox) return;
    const messages = items
      .filter((item) => item.type === "chat-message" && item.data?.room === room)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
      .slice(-80);
    const signature = messages.map((item) => item._id || item.createdAt).join("|");
    renderUsers(items.filter((item) => item.type === "chat-message"));
    if (signature === lastMessageSignature) return;
    lastMessageSignature = signature;
    messagesBox.innerHTML = messages.length ? messages.map((item) => {
      const data = item.data || {};
      const mine = data.senderId === anonymousId();
      return `
        <article class="chat-message ${mine ? "mine" : ""}">
          <div class="chat-avatar small" style="${data.avatarUrl ? `background-image:url('${data.avatarUrl}')` : `background:${data.color || "#ff4fd8"}`}">${data.avatarUrl ? "" : initials(data.nickname)}</div>
          <div>
            <header><strong>${data.nickname || "Khách"}</strong><span>${new Date(item.createdAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</span></header>
            <p>${String(data.message || "").replace(/[<>&]/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[char]))}</p>
          </div>
        </article>`;
    }).join("") : "<p class=\"chat-empty\">Chưa có tin nhắn. Hãy là người mở lời.</p>";
    messagesBox.scrollTop = messagesBox.scrollHeight;
  };

  const loadMessages = async () => {
    if (!status) return;
    if (!REALTIME_URL) {
      status.textContent = "Backend chưa cấu hình";
      return;
    }
    try {
      const data = await chatRequest("/api/modules/chat-app/items");
      renderMessages(data.items || []);
      status.textContent = "Đang online";
    } catch (error) {
      status.textContent = `Lỗi chat: ${error.message}`;
    }
  };

  const sendMessage = async () => {
    const message = (messageInput?.value || "").trim();
    if (!message) return;
    applyProfile();
    if (status) status.textContent = "Đang gửi...";
    try {
      await chatRequest("/api/modules/chat-app/items", {
        method: "POST",
        body: {
          title: `${profile.nickname} - ${room}`,
          type: "chat-message",
          anonymousId: anonymousId(),
          data: { room, message, senderId: anonymousId(), nickname: profile.nickname, avatarUrl: profile.avatarUrl, color: profile.color }
        }
      });
      if (messageInput) messageInput.value = "";
      await loadMessages();
    } catch (error) {
      if (status) status.textContent = `Gửi lỗi: ${error.message}`;
    }
  };

  applyProfile();

  saveProfile?.addEventListener("click", () => {
    profile.nickname = nicknameInput?.value.trim() || "Khách HH";
    profile.avatarUrl = avatarUrlInput?.value.trim() || "";
    applyProfile();
    if (status) status.textContent = "Đã lưu hồ sơ chat";
  });

  roomButtons.forEach((button) => {
    button.addEventListener("click", () => {
      roomButtons.forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
      room = button.dataset.chatRoom || "general";
      if (roomLabel) roomLabel.textContent = `# ${room === "general" ? "chung" : room}`;
      lastMessageSignature = "";
      loadMessages();
    });
  });

  sendButton?.addEventListener("click", sendMessage);
  refreshButton?.addEventListener("click", loadMessages);
  messageInput?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition && voiceButton) {
    voiceButton.disabled = true;
    voiceButton.textContent = "Trình duyệt chưa hỗ trợ nói";
  }
  voiceButton?.addEventListener("click", () => {
    if (!SpeechRecognition || !messageInput) return;
    const recognition = new SpeechRecognition();
    recognition.lang = "vi-VN";
    recognition.interimResults = false;
    recognition.onstart = () => { if (status) status.textContent = "Đang nghe giọng nói..."; };
    recognition.onresult = (event) => {
      messageInput.value = `${messageInput.value} ${event.results[0][0].transcript}`.trim();
      if (status) status.textContent = "Đã nhập giọng nói";
    };
    recognition.onerror = () => { if (status) status.textContent = "Không nhận được giọng nói"; };
    recognition.start();
  });

  const shouldPollMessages = () => {
    if (document.hidden) return false;
    const rect = root.getBoundingClientRect();
    return rect.top < window.innerHeight + 520 && rect.bottom > -520;
  };

  loadMessages();
  pollingTimer = setInterval(() => {
    if (shouldPollMessages()) loadMessages();
  }, 5000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      if (canvas && !particleAnimation) drawParticles();
      if (shouldPollMessages()) loadMessages();
    }
  });
  window.addEventListener("beforeunload", () => clearInterval(pollingTimer));
}

function initCommunityChatV2() {
  if (!document.body.classList.contains("home-neon")) return;
  const root = byId("chat");
  if (!root) return;

  const profileKey = "hh-chat-profile";
  const anonymousIdKey = "hh-anonymous-id";
  const customRoomsKey = "hh-chat-custom-rooms";
  const defaultRooms = [
    { id: "general", name: "chung", topic: "Kênh chung cho thông báo nhanh, hỏi đáp và cập nhật dự án." },
    { id: "projects", name: "dự án", topic: "Trao đổi tiến độ, demo, lỗi và ý tưởng nâng cấp dự án." },
    { id: "support", name: "hỗ trợ", topic: "Hỏi đáp nhanh khi cần hỗ trợ sử dụng web, tool hoặc tài khoản." },
    { id: "voice", name: "voice", topic: "Phòng hẹn voice, ghi chú cuộc nói chuyện và trạng thái tham gia." },
    { id: "announcements", name: "thông báo", topic: "Tin quan trọng, cập nhật phiên bản và lịch bảo trì." },
    { id: "media", name: "media", topic: "Chia sẻ ảnh, GIF, video, nhạc và tài nguyên sáng tạo." },
    { id: "ai-lab", name: "ai-lab", topic: "Thử prompt, workflow AI, ý tưởng tự động hóa và bot hỗ trợ." }
  ];
  let customRooms = [];
  try {
    customRooms = JSON.parse(localStorage.getItem(customRoomsKey) || "[]");
  } catch {
    customRooms = [];
  }
  if (!Array.isArray(customRooms)) customRooms = [];
  let rooms = [...defaultRooms, ...customRooms];
  let roomNames = Object.fromEntries(rooms.map((item) => [item.id, item.name]));
  const reactionEmojis = ["\u2764\ufe0f", "\ud83d\ude02", "\ud83d\udd25", "\ud83d\udc4f", "\u2728"];

  const roomList = byId("chatRoomList");
  const roomCreateForm = byId("chatRoomCreateForm");
  const newRoomInput = byId("newChatRoomName");
  const toggleRoomCreator = byId("toggleRoomCreator");
  const nicknameInput = byId("chatNickname");
  const avatarUrlInput = byId("chatAvatarUrl");
  const presenceInput = byId("chatPresenceStatus");
  const avatarPreview = byId("chatAvatarPreview");
  const saveProfile = byId("saveChatProfile");
  const userList = byId("chatUserList");
  const roomLabel = byId("chatRoomLabel");
  const roomTopic = byId("chatRoomTopic");
  const status = byId("chatStatus");
  const messagesBox = byId("chatMessages");
  const pinsBox = byId("chatPins");
  const messageInput = byId("chatMessageInput");
  const imageUrlInput = byId("chatImageUrl");
  const searchInput = byId("chatSearch");
  const onlineCount = byId("chatOnlineCount");
  const replyPreview = byId("chatReplyPreview");
  const replyText = byId("chatReplyText");
  const cancelReply = byId("cancelChatReply");
  const typingLabel = byId("chatTyping");
  const sendButton = byId("sendChatMessage");
  const refreshButton = byId("refreshChatButton");
  const exportButton = byId("exportChatButton");
  const clearButton = byId("clearChatViewButton");
  const notifyButton = byId("notifyChatButton");
  const copyRoomLinkButton = byId("copyRoomLinkButton");
  const voiceButton = byId("chatVoiceButton");
  const joinVoiceButton = byId("joinVoiceLounge");
  const voiceStatus = byId("voiceLoungeStatus");

  let room = "general";
  let pollingTimer = 0;
  let presenceTimer = 0;
  let typingTimer = 0;
  let lastMessageSignature = "";
  let lastSeenByRoom = JSON.parse(localStorage.getItem("hh-chat-last-seen") || "{}");
  let allItems = [];
  let currentMessages = [];
  let replyTarget = null;
  let voiceJoined = false;
  let profile = JSON.parse(localStorage.getItem(profileKey) || "{}");

  const escapeHtml = (value) => String(value || "").replace(/[<>&"']/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "\"": "&quot;", "'": "&#39;" }[char]));
  const slugifyRoom = (value) => {
    const normalized = String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32);
    return normalized || `room-${Date.now().toString(36)}`;
  };
  const initials = (name) => (name || "HH").split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const fallbackName = () => {
    try {
      const authUser = JSON.parse(localStorage.getItem("hh-auth-user") || "null");
      if (authUser?.name || authUser?.email) return authUser.name || authUser.email;
    } catch {
      // Ignore malformed local auth cache.
    }
    return localStorage.getItem("hh-chat-last-name") || "Khách HH";
  };
  const anonymousId = () => {
    let id = localStorage.getItem(anonymousIdKey);
    if (!id) {
      id = randomId();
      localStorage.setItem(anonymousIdKey, id);
    }
    return id;
  };
  const safeUrl = (value) => {
    const raw = String(value || "").trim();
    try {
      const url = new URL(raw);
      return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  };
  const linkify = (value) => escapeHtml(value)
    .replace(/(https?:\/\/[^\s<]+)/g, "<a href=\"$1\" target=\"_blank\" rel=\"noopener\">$1</a>")
    .replace(/\B@([\p{L}\p{N}_. -]{2,32})/gu, "<mark>@$1</mark>");
  const formatTime = (date) => new Date(date).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });

  const applyProfile = () => {
    profile = {
      nickname: (profile.nickname || fallbackName()).slice(0, 32),
      avatarUrl: safeUrl(profile.avatarUrl || ""),
      presence: profile.presence || "online",
      color: profile.color || `hsl(${Math.floor(Math.random() * 360)} 90% 72%)`
    };
    if (nicknameInput) nicknameInput.value = profile.nickname;
    if (avatarUrlInput) avatarUrlInput.value = profile.avatarUrl;
    if (presenceInput) presenceInput.value = profile.presence;
    if (avatarPreview) {
      avatarPreview.textContent = profile.avatarUrl ? "" : initials(profile.nickname);
      avatarPreview.style.backgroundImage = profile.avatarUrl ? `url("${profile.avatarUrl}")` : "";
      avatarPreview.style.backgroundColor = profile.color;
    }
    localStorage.setItem(profileKey, JSON.stringify(profile));
  };

  const syncRoomMaps = () => {
    customRooms = customRooms
      .filter((item) => item?.id && item?.name)
      .filter((item, index, arr) => arr.findIndex((roomItem) => roomItem.id === item.id) === index);
    rooms = [...defaultRooms, ...customRooms];
    roomNames = Object.fromEntries(rooms.map((item) => [item.id, item.name]));
  };

  const currentRoomMeta = () => rooms.find((item) => item.id === room) || { id: room, name: room, topic: "Phòng trò chuyện tùy chỉnh." };

  const saveCustomRooms = () => {
    localStorage.setItem(customRoomsKey, JSON.stringify(customRooms));
    syncRoomMaps();
  };

  const renderRooms = () => {
    if (!roomList) return;
    syncRoomMaps();
    roomList.innerHTML = rooms.map((item) => {
      const removable = customRooms.some((customRoom) => customRoom.id === item.id);
      return `<button class="chat-room ${item.id === room ? "active" : ""} interactive" type="button" data-chat-room="${escapeHtml(item.id)}">
        <b class="room-hash">#</b>
        <strong>${escapeHtml(item.name)}</strong>
        <span data-room-badge="${escapeHtml(item.id)}"></span>
        ${removable ? `<span class="room-remove" role="button" tabindex="0" data-remove-room="${escapeHtml(item.id)}" aria-label="Xóa phòng ${escapeHtml(item.name)}">x</span>` : ""}
      </button>`;
    }).join("");
  };

  const selectRoom = (nextRoom) => {
    room = nextRoom || "general";
    if (!rooms.some((item) => item.id === room)) room = "general";
    const meta = currentRoomMeta();
    if (roomLabel) roomLabel.textContent = `# ${meta.name}`;
    if (roomTopic) roomTopic.textContent = meta.topic || "Phòng trò chuyện tùy chỉnh.";
    lastMessageSignature = "";
    replyTarget = null;
    if (replyPreview) replyPreview.hidden = true;
    lastSeenByRoom[room] = Date.now();
    localStorage.setItem("hh-chat-last-seen", JSON.stringify(lastSeenByRoom));
    renderRooms();
    loadMessages();
    postPresence();
  };

  const chatRequest = async (path, options = {}) => {
    if (!REALTIME_URL) throw new Error("Backend chat chưa cấu hình.");
    const token = window.HHAuthSession?.token?.() || "";
    const response = await fetch(`${REALTIME_URL}${path}`, {
      method: options.method || "GET",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {})
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Chat request failed.");
    return data;
  };

  const canUseChat = () => !document.body.classList.contains("auth-locked") && Boolean(window.HHAuthSession?.token?.());

  const postChatItem = (type, data, title = type) => chatRequest("/api/modules/chat-app/items", {
    method: "POST",
    body: { title, type, anonymousId: anonymousId(), data }
  });

  const postPresence = async () => {
    if (!canUseChat()) return;
    applyProfile();
    try {
      await postChatItem("chat-presence", {
        room,
        senderId: anonymousId(),
        nickname: profile.nickname,
        avatarUrl: profile.avatarUrl,
        color: profile.color,
        presence: profile.presence,
        voiceJoined,
        at: Date.now()
      }, `${profile.nickname} presence`);
    } catch {
      // Presence is optional and should never block the UI.
    }
  };

  const buildReactionMap = (items) => {
    const map = new Map();
    items.filter((item) => item.type === "chat-reaction").forEach((item) => {
      const data = item.data || {};
      if (!data.messageId) return;
      const grouped = map.get(data.messageId) || {};
      const emoji = data.emoji || "\u2728";
      grouped[emoji] ||= new Set();
      grouped[emoji].add(data.senderId || item.anonymousId || item.createdAt);
      map.set(data.messageId, grouped);
    });
    return map;
  };

  const buildPinSet = (items) => new Set(items.filter((item) => item.type === "chat-pin" && item.data?.room === room).map((item) => item.data.messageId).filter(Boolean));

  const renderUsers = (items) => {
    if (!userList) return;
    const users = new Map();
    items.filter((item) => item.type === "chat-message" || item.type === "chat-presence").forEach((item) => {
      const data = item.data || {};
      if (data.room && data.room !== room) return;
      if (!data.nickname) return;
      users.set(data.senderId || data.nickname, {
        nickname: data.nickname,
        avatarUrl: data.avatarUrl,
        color: data.color,
        presence: data.presence || "online",
        voiceJoined: Boolean(data.voiceJoined),
        at: item.createdAt
      });
    });
    const rows = [...users.values()].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 12);
    const online = rows.filter((user) => Date.now() - new Date(user.at).getTime() < 5 * 60 * 1000);
    if (onlineCount) onlineCount.textContent = `${online.length} online`;
    userList.innerHTML = rows.length ? rows.map((user) => `
      <button class="chat-user interactive" type="button" data-mention="${escapeHtml(user.nickname)}">
        <span style="${user.avatarUrl ? `background-image:url('${escapeHtml(user.avatarUrl)}')` : `background:${user.color || "#ff4fd8"}`}">${user.avatarUrl ? "" : initials(user.nickname)}</span>
        <strong>${escapeHtml(user.nickname)}</strong>
        <em class="${Date.now() - new Date(user.at).getTime() < 5 * 60 * 1000 ? "online" : ""}">${user.voiceJoined ? "voice" : escapeHtml(user.presence)}</em>
      </button>
    `).join("") : "<p>Chưa có ai trong phòng.</p>";
    userList.querySelectorAll("[data-mention]").forEach((button) => {
      button.addEventListener("click", () => {
        if (!messageInput) return;
        messageInput.value = `${messageInput.value} @${button.dataset.mention} `.replace(/\s+/g, " ");
        messageInput.focus();
      });
    });
  };

  const renderBadges = (messages) => {
    const counts = {};
    messages.forEach((item) => {
      const data = item.data || {};
      if (!data.room || data.room === room) return;
      if (new Date(item.createdAt).getTime() > Number(lastSeenByRoom[data.room] || 0)) counts[data.room] = (counts[data.room] || 0) + 1;
    });
    root.querySelectorAll("[data-room-badge]").forEach((badge) => {
      const count = counts[badge.dataset.roomBadge] || 0;
      badge.textContent = count ? String(count) : "";
      badge.hidden = !count;
    });
  };

  const renderPins = (messages, pinSet) => {
    if (!pinsBox) return;
    const pins = messages.filter((item) => pinSet.has(item._id)).slice(-4).reverse();
    pinsBox.hidden = pins.length === 0;
    pinsBox.innerHTML = pins.map((item) => {
      const data = item.data || {};
      return `<button class="chat-pin interactive" type="button" data-jump-message="${item._id}">
        <strong>\ud83d\udccc ${escapeHtml(data.nickname || "Khách")}</strong>
        <span>${escapeHtml(data.message || data.imageUrl || "Tin đã ghim").slice(0, 120)}</span>
      </button>`;
    }).join("");
    pinsBox.querySelectorAll("[data-jump-message]").forEach((button) => {
      button.addEventListener("click", () => {
        const target = messagesBox?.querySelector(`[data-message-id="${button.dataset.jumpMessage}"]`);
        target?.scrollIntoView({ behavior: "auto", block: "center" });
        target?.classList.add("glow-burst");
      });
    });
  };

  const attachMessageActions = () => {
    messagesBox?.querySelectorAll("[data-reply-message]").forEach((button) => {
      button.addEventListener("click", () => {
        const item = currentMessages.find((message) => message._id === button.dataset.replyMessage);
        if (!item) return;
        replyTarget = { id: item._id, nickname: item.data?.nickname || "Khách", text: item.data?.message || "" };
        if (replyPreview && replyText) {
          replyPreview.hidden = false;
          replyText.textContent = `${replyTarget.nickname}: ${replyTarget.text.slice(0, 90)}`;
        }
        messageInput?.focus();
      });
    });
    messagesBox?.querySelectorAll("[data-pin-message]").forEach((button) => {
      button.addEventListener("click", async () => {
        await postChatItem("chat-pin", { room, messageId: button.dataset.pinMessage, senderId: anonymousId(), nickname: profile.nickname }, `${profile.nickname} pinned`);
        await loadMessages();
      });
    });
    messagesBox?.querySelectorAll("[data-copy-message]").forEach((button) => {
      button.addEventListener("click", async () => {
        const item = currentMessages.find((message) => message._id === button.dataset.copyMessage);
        if (!item) return;
        await navigator.clipboard?.writeText(item.data?.message || item.data?.imageUrl || "");
        if (status) status.textContent = "Đã copy tin nhắn";
      });
    });
    messagesBox?.querySelectorAll("[data-react-message]").forEach((button) => {
      button.addEventListener("click", async () => {
        await postChatItem("chat-reaction", { room, messageId: button.dataset.reactMessage, emoji: button.dataset.emoji, senderId: anonymousId(), nickname: profile.nickname }, `${profile.nickname} reacted`);
        await loadMessages();
      });
    });
  };

  const renderMessages = (items) => {
    if (!messagesBox) return;
    allItems = items;
    const search = (searchInput?.value || "").trim().toLowerCase();
    const reactions = buildReactionMap(items);
    const pinSet = buildPinSet(items);
    const messages = items
      .filter((item) => item.type === "chat-message" && item.data?.room === room)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
      .filter((item) => {
        if (!search) return true;
        const data = item.data || {};
        return `${data.nickname || ""} ${data.message || ""} ${data.imageUrl || ""}`.toLowerCase().includes(search);
      })
      .slice(-120);
    currentMessages = messages;
    const signature = [room, search, messages.map((item) => item._id || item.createdAt).join("|"), items.filter((item) => item.type === "chat-reaction" || item.type === "chat-pin").map((item) => item._id || item.createdAt).join("|")].join("::");
    renderUsers(items);
    renderBadges(items.filter((item) => item.type === "chat-message"));
    renderPins(messages, pinSet);
    if (signature === lastMessageSignature) return;
    lastMessageSignature = signature;
    messagesBox.innerHTML = messages.length ? messages.map((item) => {
      const data = item.data || {};
      const mine = data.senderId === anonymousId();
      const avatarStyle = data.avatarUrl ? `background-image:url('${escapeHtml(data.avatarUrl)}')` : `background:${data.color || "#ff4fd8"}`;
      const reply = data.replyTo ? `<div class="chat-reply-line">\u21a9 ${escapeHtml(data.replyTo.nickname || "Tin nhắn")}: ${escapeHtml(data.replyTo.text || "").slice(0, 100)}</div>` : "";
      const imageUrl = safeUrl(data.imageUrl);
      const image = imageUrl ? `<a class="chat-image" href="${escapeHtml(imageUrl)}" target="_blank" rel="noopener"><img src="${escapeHtml(imageUrl)}" alt="Ảnh chat" loading="lazy"></a>` : "";
      const groupedReactions = reactions.get(item._id) || {};
      const reactionHtml = Object.entries(groupedReactions).map(([emoji, users]) => `<button class="chat-reaction active interactive" type="button" data-react-message="${item._id}" data-emoji="${escapeHtml(emoji)}">${escapeHtml(emoji)} ${users.size}</button>`).join("");
      return `
        <article class="chat-message ${mine ? "mine" : ""} ${pinSet.has(item._id) ? "pinned" : ""}" data-message-id="${item._id}">
          <div class="chat-avatar small" style="${avatarStyle}">${data.avatarUrl ? "" : initials(data.nickname)}</div>
          <div class="chat-bubble">
            <header><strong>${escapeHtml(data.nickname || "Khách")}</strong><span>${formatTime(item.createdAt)}</span>${pinSet.has(item._id) ? "<b>Đã ghim</b>" : ""}</header>
            ${reply}
            <p>${linkify(data.message || "")}</p>
            ${image}
            <div class="chat-message-tools">
              <button class="interactive" type="button" data-reply-message="${item._id}">Trả lời</button>
              <button class="interactive" type="button" data-pin-message="${item._id}">Ghim</button>
              <button class="interactive" type="button" data-copy-message="${item._id}">Copy</button>
              ${reactionEmojis.map((emoji) => `<button class="chat-reaction interactive" type="button" data-react-message="${item._id}" data-emoji="${emoji}">${emoji}</button>`).join("")}
            </div>
            <div class="chat-reaction-row">${reactionHtml}</div>
          </div>
        </article>`;
    }).join("") : "<p class=\"chat-empty\">Chưa có tin nhắn. Hãy là người mở lời.</p>";
    messagesBox.scrollTop = messagesBox.scrollHeight;
    attachMessageActions();
  };

  async function loadMessages() {
    if (!status) return;
    if (!canUseChat()) {
      status.textContent = "Đăng nhập để dùng chat";
      if (messagesBox) messagesBox.innerHTML = "<p class=\"chat-empty\">Vui lòng đăng nhập để xem và gửi tin nhắn realtime.</p>";
      if (userList) userList.innerHTML = "<p>Đăng nhập để xem thành viên online.</p>";
      return;
    }
    if (!REALTIME_URL) {
      status.textContent = "Backend chưa cấu hình";
      return;
    }
    try {
      const data = await chatRequest("/api/modules/chat-app/items");
      renderMessages(data.items || []);
      lastSeenByRoom[room] = Date.now();
      localStorage.setItem("hh-chat-last-seen", JSON.stringify(lastSeenByRoom));
      status.textContent = "Đang online";
    } catch (error) {
      status.textContent = `Lỗi chat: ${error.message}`;
    }
  }

  const expandSlashCommand = (message) => {
    if (message === "/help") return "Lệnh nhanh: /help, /clear, /shrug, /me nội dung. Dùng @tên để nhắc người khác.";
    if (message === "/shrug") return "¯\\_(ツ)_/¯";
    if (message.startsWith("/me ")) return `* ${profile.nickname} ${message.slice(4)}`;
    if (message === "/clear") {
      if (messagesBox) messagesBox.innerHTML = "<p class=\"chat-empty\">Đã dọn màn hình local. Bấm tải lại để xem lại tin.</p>";
      return "";
    }
    return message;
  };

  const sendMessage = async () => {
    if (!canUseChat()) {
      if (status) status.textContent = "Bạn cần đăng nhập trước khi gửi tin nhắn";
      return;
    }
    const expanded = expandSlashCommand((messageInput?.value || "").trim());
    const imageUrl = safeUrl(imageUrlInput?.value || "");
    if (!expanded && !imageUrl) return;
    applyProfile();
    if (status) status.textContent = "Đang gửi...";
    try {
      await postChatItem("chat-message", {
        room,
        message: expanded,
        imageUrl,
        replyTo: replyTarget,
        senderId: anonymousId(),
        nickname: profile.nickname,
        avatarUrl: profile.avatarUrl,
        color: profile.color,
        presence: profile.presence
      }, `${profile.nickname} - ${room}`);
      if (messageInput) messageInput.value = "";
      if (imageUrlInput) imageUrlInput.value = "";
      replyTarget = null;
      if (replyPreview) replyPreview.hidden = true;
      if (typingLabel) typingLabel.textContent = "";
      await loadMessages();
      if ("Notification" in window && Notification.permission === "granted" && document.hidden) {
        new Notification(`HH Chat #${roomNames[room] || room}`, { body: `${profile.nickname}: ${expanded || "Đã gửi ảnh"}` });
      }
    } catch (error) {
      if (status) status.textContent = `Gửi lỗi: ${error.message}`;
    }
  };

  applyProfile();
  const hashRoom = decodeURIComponent((location.hash || "").replace(/^#chat-room-/, ""));
  if (hashRoom && rooms.some((item) => item.id === hashRoom)) room = hashRoom;
  renderRooms();
  selectRoom(room);

  window.addEventListener("hh:auth-change", (event) => {
    const authUser = event.detail?.user;
    if (!authUser) {
      loadMessages();
      return;
    }
    const oldDefault = !profile.nickname || profile.nickname === "Khách HH" || profile.nickname === "Khach HH";
    if (oldDefault) {
      profile.nickname = authUser.name || authUser.email || "Khách HH";
      applyProfile();
      postPresence();
      loadMessages();
    }
  });

  saveProfile?.addEventListener("click", async () => {
    profile.nickname = nicknameInput?.value.trim() || "Khách HH";
    profile.avatarUrl = safeUrl(avatarUrlInput?.value || "");
    profile.presence = presenceInput?.value || "online";
    applyProfile();
    await postPresence();
    if (status) status.textContent = "Đã lưu hồ sơ chat";
  });

  presenceInput?.addEventListener("change", async () => {
    profile.presence = presenceInput.value;
    applyProfile();
    await postPresence();
    await loadMessages();
  });

  toggleRoomCreator?.addEventListener("click", () => {
    if (!roomCreateForm) return;
    roomCreateForm.hidden = !roomCreateForm.hidden;
    if (!roomCreateForm.hidden) newRoomInput?.focus();
  });

  roomCreateForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = (newRoomInput?.value || "").trim();
    if (!name) {
      if (status) status.textContent = "Nhập tên phòng trước đã";
      return;
    }
    const idBase = slugifyRoom(name);
    let id = idBase;
    let suffix = 2;
    while (rooms.some((item) => item.id === id)) {
      id = `${idBase}-${suffix}`;
      suffix += 1;
    }
    customRooms.push({
      id,
      name: name.slice(0, 28),
      topic: `Phòng riêng do ${profile.nickname || "thành viên"} tạo.`
    });
    saveCustomRooms();
    if (newRoomInput) newRoomInput.value = "";
    if (roomCreateForm) roomCreateForm.hidden = true;
    if (status) status.textContent = `Đã tạo phòng # ${name}`;
    selectRoom(id);
  });

  roomList?.addEventListener("click", (event) => {
    const removeButton = event.target.closest("[data-remove-room]");
    if (removeButton) {
      event.stopPropagation();
      const removeId = removeButton.dataset.removeRoom;
      customRooms = customRooms.filter((item) => item.id !== removeId);
      saveCustomRooms();
      if (room === removeId) room = "general";
      renderRooms();
      selectRoom(room);
      if (status) status.textContent = "Đã xóa phòng tùy chỉnh";
      return;
    }
    const button = event.target.closest("[data-chat-room]");
    if (!button) return;
    selectRoom(button.dataset.chatRoom || "general");
  });

  cancelReply?.addEventListener("click", () => {
    replyTarget = null;
    if (replyPreview) replyPreview.hidden = true;
  });

  root.querySelectorAll("[data-chat-emoji]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!messageInput) return;
      messageInput.value = `${messageInput.value}${button.dataset.chatEmoji}`;
      messageInput.focus();
    });
  });

  searchInput?.addEventListener("input", () => {
    lastMessageSignature = "";
    renderMessages(allItems);
  });
  sendButton?.addEventListener("click", sendMessage);
  refreshButton?.addEventListener("click", loadMessages);
  copyRoomLinkButton?.addEventListener("click", async () => {
    const url = `${location.origin}${location.pathname}#chat-room-${encodeURIComponent(room)}`;
    await navigator.clipboard?.writeText(url);
    if (status) status.textContent = "Đã copy link phòng";
  });
  exportButton?.addEventListener("click", () => {
    downloadText(`hh-chat-${room}.json`, JSON.stringify(currentMessages, null, 2));
    if (status) status.textContent = "Đã xuất JSON phòng chat";
  });
  clearButton?.addEventListener("click", () => {
    if (messagesBox) messagesBox.innerHTML = "<p class=\"chat-empty\">Đã dọn màn hình local. Bấm tải lại để xem lại tin.</p>";
    lastMessageSignature = "";
  });
  notifyButton?.addEventListener("click", async () => {
    if (!("Notification" in window)) {
      if (status) status.textContent = "Trình duyệt chưa hỗ trợ thông báo";
      return;
    }
    const permission = await Notification.requestPermission();
    notifyButton.textContent = permission === "granted" ? "Thông báo đã bật" : "Bật thông báo";
  });
  joinVoiceButton?.addEventListener("click", async () => {
    voiceJoined = !voiceJoined;
    joinVoiceButton.textContent = voiceJoined ? "Rời voice" : "Tham gia";
    if (voiceStatus) voiceStatus.textContent = voiceJoined ? `${profile.nickname} đang trong voice lounge` : "Chưa tham gia voice";
    await postPresence();
    await loadMessages();
  });

  messageInput?.addEventListener("input", () => {
    if (typingLabel) typingLabel.textContent = messageInput.value.trim() ? `${profile.nickname} đang soạn...` : "";
    window.clearTimeout(typingTimer);
    typingTimer = window.setTimeout(() => { if (typingLabel) typingLabel.textContent = ""; }, 1800);
  });
  messageInput?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition && voiceButton) {
    voiceButton.disabled = true;
    voiceButton.textContent = "Trình duyệt chưa hỗ trợ nói";
  }
  voiceButton?.addEventListener("click", () => {
    if (!SpeechRecognition || !messageInput) return;
    const recognition = new SpeechRecognition();
    recognition.lang = "vi-VN";
    recognition.interimResults = false;
    recognition.onstart = () => { if (status) status.textContent = "Đang nghe giọng nói..."; };
    recognition.onresult = (event) => {
      messageInput.value = `${messageInput.value} ${event.results[0][0].transcript}`.trim();
      if (status) status.textContent = "Đã nhập giọng nói";
    };
    recognition.onerror = () => { if (status) status.textContent = "Không nhận được giọng nói"; };
    recognition.start();
  });

  const shouldPollMessages = () => {
    if (document.hidden) return false;
    const rect = root.getBoundingClientRect();
    return rect.top < window.innerHeight + 520 && rect.bottom > -520;
  };

  presenceTimer = setInterval(postPresence, 60000);
  pollingTimer = setInterval(() => {
    if (shouldPollMessages()) loadMessages();
  }, 3200);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      if (canvas && !particleAnimation) drawParticles();
      if (shouldPollMessages()) {
        loadMessages();
        postPresence();
      }
    }
  });
  window.addEventListener("beforeunload", () => {
    clearInterval(pollingTimer);
    clearInterval(presenceTimer);
  });
}

function initHomeNeonInteractions() {
  if (!document.body.classList.contains("home-neon")) return;

  window.addEventListener("pointermove", (event) => {
    const x = `${event.clientX}px`;
    const y = `${event.clientY}px`;
    document.documentElement.style.setProperty("--mx", x);
    document.documentElement.style.setProperty("--my", y);
  }, { passive: true });

  document.querySelectorAll(".tilt-card, .project-card").forEach((card) => {
    card.addEventListener("pointermove", (event) => {
      const rect = card.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width - 0.5) * 12;
      const y = ((event.clientY - rect.top) / rect.height - 0.5) * -12;
      card.style.transform = `perspective(900px) translateY(-10px) rotateX(${y}deg) rotateY(${x}deg)`;
    });
    card.addEventListener("pointerleave", () => {
      card.style.transform = "";
    });
  });

  document.querySelectorAll(".interactive").forEach((item) => {
    item.addEventListener("pointerdown", () => item.classList.add("is-pressed"));
    item.addEventListener("pointerup", () => item.classList.remove("is-pressed"));
    item.addEventListener("pointerleave", () => item.classList.remove("is-pressed"));
    item.addEventListener("click", (event) => {
      if (!item.matches("#likePageButton, [data-rating]")) playClickSound();
      item.classList.remove("glow-burst");
      void item.offsetWidth;
      item.classList.add("glow-burst");
      const rect = item.getBoundingClientRect();
      const dot = document.createElement("span");
      dot.className = "ripple-dot";
      dot.style.left = `${event.clientX - rect.left}px`;
      dot.style.top = `${event.clientY - rect.top}px`;
      item.appendChild(dot);
      setTimeout(() => dot.remove(), 560);
    });
  });

  const likeButton = byId("likePageButton");
  const likedInput = byId("visitorLiked");
  const ratingInput = byId("visitorRating");
  const ratingLabel = byId("ratingLabel");
  const ratingButtons = document.querySelectorAll("[data-rating]");

  if (likeButton && likedInput) {
    const applyLiked = (liked) => {
      likeButton.classList.toggle("is-liked", liked);
      likeButton.setAttribute("aria-pressed", liked ? "true" : "false");
      likeButton.querySelector("span").textContent = liked ? "♥" : "♡";
      likeButton.querySelector("strong").textContent = liked ? "Đã thích trang" : "Thích trang";
      likedInput.value = liked ? "Da bam thich" : "Chua bam thich";
      localStorage.setItem("hoangdaika13-liked", liked ? "yes" : "no");
    };
    applyLiked(localStorage.getItem("hoangdaika13-liked") === "yes");
    likeButton.addEventListener("click", () => {
      applyLiked(!likeButton.classList.contains("is-liked"));
      playClickSound(820);
    });
  }

  const applyRating = (rating) => {
    if (!ratingInput || !ratingLabel) return;
    ratingInput.value = `${rating} sao`;
    ratingLabel.textContent = `${rating}/5 sao`;
    ratingButtons.forEach((button) => {
      button.classList.toggle("is-active", Number(button.dataset.rating) <= rating);
    });
    localStorage.setItem("hoangdaika13-rating", String(rating));
  };

  ratingButtons.forEach((button) => {
    button.addEventListener("click", () => {
      applyRating(Number(button.dataset.rating));
      playClickSound(620 + Number(button.dataset.rating) * 60);
    });
  });

  const savedRating = Number(localStorage.getItem("hoangdaika13-rating"));
  if (savedRating) applyRating(savedRating);

  const setMailto = (link, subject, fields) => {
    if (!link) return;
    const update = () => {
      const body = fields
        .map(([label, selector]) => `${label}: ${document.querySelector(selector)?.value || ""}`)
        .join("\n");
      link.href = `mailto:nhhoang130803@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    };
    fields.forEach(([, selector]) => document.querySelector(selector)?.addEventListener("input", update));
    update();
  };

  setMailto(byId("visitorMailto"), "Danh gia moi tu website Nhhoang", [
    ["Da thich trang", "#visitorLiked"],
    ["Danh gia sao", "#visitorRating"],
    ["Ho ten", ".visitor-form input[name='Ho ten nguoi ghe tham']"],
    ["Email", ".visitor-form input[name='email']"],
    ["So dien thoai", ".visitor-form input[name='phone']"]
  ]);

  setMailto(byId("leadMailto"), "Lien he moi tu website Nhhoang", [
    ["Ho ten", ".lead-form input[name='Ho ten']"],
    ["Email", ".lead-form input[name='email']"],
    ["So dien thoai", ".lead-form input[name='So dien thoai']"],
    ["Noi dung", ".lead-form textarea[name='Noi dung']"]
  ]);
}

function valueOf(id) {
  return byId(id)?.value.trim() || "";
}

function setValue(id, value) {
  const el = byId(id);
  if (el) el.value = value;
}

function setText(id, value) {
  const el = byId(id);
  if (el) el.textContent = value;
}

function setStatus(message) {
  setText("toolStatus", message);
}

function words(text) {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter((word) => word.length > 1);
}

function wordCount(text) {
  return words(text).length;
}

function sentences(text) {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?。！？])\s+|[\r\n]+/u)
    .map((item) => item.trim())
    .filter(Boolean);
}

function topKeywords(text, limit = 12) {
  const stop = new Set("và là của có cho một những các trong với được không khi đã này người để thì vào như từ".split(" "));
  const counts = new Map();
  for (const word of words(text)) {
    if (stop.has(word) || word.length < 3) continue;
    counts.set(word, (counts.get(word) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);
}

function cleanText(text) {
  return text
    .replace(/\d{1,2}:\d{2}(?::\d{2})?(?:[,.]\d+)?/g, "")
    .replace(/^\s*\d+\s*$/gm, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function config() {
  return {
    projectName: valueOf("projectName") || "Dự án kể chuyện 40+",
    title: valueOf("storyTitle") || "Một câu chuyện đời thường nhiều cảm xúc",
    platform: valueOf("platform") || "YouTube",
    duration: valueOf("duration") || "8-12 phút",
    audience: valueOf("audience") || "Người xem 40+",
    tone: valueOf("tone") || "Ấm áp, chân thật, giàu cảm xúc",
    niche: valueOf("niche") || "Kể chuyện đời sống",
    cta: valueOf("cta") || "CTA mềm, tự nhiên",
    mode: valueOf("rewriteMode") || "Kể chuyện 40+ - nhanh và cảm xúc",
    thinking: valueOf("thinkingMode") || "balanced",
    creativity: Number(byId("creativity")?.value || 72),
    trainingProfile: valueOf("trainingProfile"),
    negativeRules: valueOf("negativeRules")
  };
}

function buildPrompt() {
  const cfg = config();
  const source = valueOf("sourceText") || "Chưa có nội dung nguồn. Hãy tự xây một câu chuyện mới theo chủ đề.";
  return `Bạn là biên kịch YouTube chuyên viết kịch bản kể chuyện.

Dự án: ${cfg.projectName}
Tiêu đề/chủ đề: ${cfg.title}
Nền tảng: ${cfg.platform}
Thời lượng mục tiêu: ${cfg.duration}
Người xem: ${cfg.audience}
Tone: ${cfg.tone}
Niche: ${cfg.niche}
CTA: ${cfg.cta}
Chế độ viết: ${cfg.mode}
Chế độ suy luận: ${cfg.thinking}
Độ sáng tạo: ${cfg.creativity}/100
Hồ sơ phong cách: ${cfg.trainingProfile || "Chưa thiết lập"}
Quy tắc khóa: ${cfg.negativeRules || "Không sao chép nguyên văn, không bịa dữ kiện."}

Yêu cầu:
1. Viết thành kịch bản hoàn chỉnh, không viết outline, không viết bảng.
2. Mở đầu có hook mạnh trong 20 giây đầu.
3. Mạch truyện rõ: mở chuyện, xung đột, bí mật, cao trào, giải quyết, bài học.
4. Không dùng timestamp, không ghi chú ngoài lề.
5. Ngôn ngữ tự nhiên, giàu cảm xúc, hợp để đọc voice YouTube.
6. Nếu nguồn ngắn, phát triển chi tiết hợp lý nhưng giữ ý lõi.
7. Kết thúc có dư âm và CTA mềm.

Nội dung nguồn:
${source}`;
}

function buildDraft() {
  const cfg = config();
  const source = valueOf("sourceText") || "Một nhân vật chính từng bị hiểu lầm, nhưng cuối cùng sự thật được hé lộ.";
  return `TIÊU ĐỀ: ${cfg.title}

ĐỊNH HƯỚNG
- Dự án: ${cfg.projectName}
- Người xem: ${cfg.audience}
- Thời lượng: ${cfg.duration}
- Tone: ${cfg.tone}
- Chế độ: ${cfg.mode}

HOOK MỞ ĐẦU
Không phải ai im lặng cũng là người sai. Có những sự thật bị chôn giấu rất lâu, chỉ chờ một ngày bình thường để khiến cả gia đình phải nhìn lại mọi chuyện.

TÓM TẮT NGUỒN
${source}

BẢN NHÁP KỊCH BẢN
Ngày hôm đó bắt đầu như bao ngày khác. Nhưng chỉ một câu nói vô tình đã kéo mọi người trở về với những vết thương tưởng như đã ngủ yên. Nhân vật chính không vội giải thích. Người ấy chỉ lặng lẽ nhìn từng người, như thể đã quen với việc bị hiểu lầm.

Trong quá khứ, có một quyết định rất khó khăn đã được đưa ra. Quyết định ấy khiến nhiều người tổn thương, nhưng phía sau nó lại là một lý do không ai biết. Càng đi sâu vào câu chuyện, người xem càng nhận ra điều đáng sợ nhất không phải là nghèo khó hay mất mát, mà là khi người thân không còn đủ kiên nhẫn để lắng nghe nhau.

Mâu thuẫn tăng lên khi một bằng chứng cũ xuất hiện: một lá thư, một cuộc gọi, một món đồ hoặc một người chứng kiến. Từ đây, những lời trách móc dần đổi thành im lặng. Người từng bị xem là vô tâm hóa ra lại là người âm thầm gánh phần nặng nhất.

CAO TRÀO
Sự thật được nói ra vào đúng lúc không ai còn có thể trốn tránh. Người gây tổn thương phải đối diện với lỗi lầm của mình, còn người chịu đựng cuối cùng cũng được trả lại sự công bằng.

KẾT
Câu chuyện khép lại bằng một bài học nhẹ nhưng sâu: trong gia đình, đôi khi điều cần nhất không phải là thắng trong một cuộc tranh cãi, mà là đủ thương để hỏi: "Ngày đó, bạn đã đau như thế nào?"`;
}

function analyzeText(text) {
  const sents = sentences(text);
  const kws = topKeywords(text);
  const wc = wordCount(text);
  const minutes = Math.max(1, wc / 145);
  return `Số từ: ${wc}
Số câu/đoạn: ${sents.length}
Ước lượng voice: ${minutes.toFixed(1)} phút

Keyword nổi bật:
${kws.map(([word, count]) => `- ${word}: ${count}`).join("\n") || "- Chưa đủ dữ liệu"}

Beat gợi ý:
- Hook: ${sents[0] || "Cần thêm mở đầu mạnh hơn."}
- Xung đột: cần làm rõ nhân vật muốn gì và bị cản bởi điều gì.
- Cao trào: nên có bằng chứng, đối thoại hoặc lựa chọn khó.
- Kết: nên có bài học hoặc dư âm cảm xúc.`;
}

function summarizeText(text) {
  const sents = sentences(text);
  if (!sents.length) return "Chưa có nội dung để tóm tắt.";
  return sents.slice(0, 7).map((sent, index) => `${index + 1}. ${sent}`).join("\n");
}

function compareTexts(source, draft) {
  const left = new Set(words(source));
  const right = new Set(words(draft));
  const shared = [...left].filter((word) => right.has(word)).length;
  const total = new Set([...left, ...right]).size || 1;
  const similarity = Math.round((shared / total) * 100);
  const originality = Math.max(0, 100 - similarity);
  const risk = similarity >= 55 ? "Cao" : similarity >= 32 ? "Vừa" : "Thấp";
  return { similarity, originality, risk };
}

function updateMetas() {
  setText("sourceMeta", `${wordCount(valueOf("sourceText"))} từ`);
  setText("draftMeta", `${wordCount(valueOf("outputText"))} từ`);
}

function setOutput(text, message) {
  setValue("outputText", text);
  setValue("draftText", text);
  setText("geminiOutput", text);
  updateMetas();
  setStatus(message);
}

function showMiniTab(tab) {
  const button = document.querySelector(`.mini-tab[data-mini-tab="${tab}"]`);
  if (button) button.click();
}

function currentProjectPayload() {
  return {
    projectName: valueOf("projectName"),
    storyTitle: valueOf("storyTitle"),
    duration: valueOf("duration"),
    audience: valueOf("audience"),
    tone: valueOf("tone"),
    niche: valueOf("niche"),
    cta: valueOf("cta"),
    mode: valueOf("rewriteMode"),
    platform: valueOf("platform"),
    model: valueOf("modelName"),
    thinking: valueOf("thinkingMode"),
    creativity: Number(byId("creativity")?.value || 72),
    trainingSamples: valueOf("trainingSamples"),
    trainingProfile: valueOf("trainingProfile"),
    negativeRules: valueOf("negativeRules"),
    source: valueOf("sourceText"),
    output: valueOf("outputText"),
    savedAt: new Date().toISOString()
  };
}

function loadProjectPayload(payload) {
  setValue("projectName", payload.projectName || "");
  setValue("storyTitle", payload.storyTitle || "");
  setValue("duration", payload.duration || "");
  setValue("audience", payload.audience || "");
  setValue("tone", payload.tone || "");
  setValue("niche", payload.niche || "");
  setValue("cta", payload.cta || "");
  setValue("rewriteMode", payload.mode || "");
  setValue("platform", payload.platform || "YouTube");
  setValue("modelName", payload.model || "auto");
  setValue("thinkingMode", payload.thinking || "balanced");
  if (byId("creativity")) byId("creativity").value = String(payload.creativity || 72);
  setText("creativityValue", `${payload.creativity || 72}%`);
  setValue("trainingSamples", payload.trainingSamples || "");
  setValue("trainingProfile", payload.trainingProfile || "");
  setValue("negativeRules", payload.negativeRules || "Không sao chép nguyên văn. Không bịa dữ kiện.");
  setValue("sourceText", payload.source || "");
  setValue("outputText", payload.output || "");
  updateMetas();
}

function downloadText(filename, text, type = "text/plain;charset=utf-8") {
  const blob = new Blob([text], { type });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

function creativeAnonymousId() {
  let id = localStorage.getItem("hh-anonymous-id");
  if (!id) {
    id = crypto.randomUUID?.() || `guest-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    localStorage.setItem("hh-anonymous-id", id);
  }
  return id;
}

async function creativeAIRequest(moduleId, input, actionType, meta = {}, options = {}) {
  const base = String(window.HH_REALTIME_URL || location.origin).replace(/\/$/, "");
  const token = window.HHAuthSession?.token?.() || "";
  let cacheInput = String(input ?? "");
  if (input && typeof input === "object") {
    try { cacheInput = JSON.stringify(input); } catch { cacheInput = "[unserializable-input]"; }
  }
  const cacheSeed = `${moduleId}|${actionType}|${meta.model || ""}|${cacheInput}`;
  const cacheHash = [...cacheSeed].reduce((hash, char) => ((hash << 5) - hash + char.charCodeAt(0)) | 0, 0);
  const cacheKey = `hh-creative-ai-cache:${cacheHash}`;
  if (meta.useCache) {
    try {
      const cached = JSON.parse(sessionStorage.getItem(cacheKey) || "null");
      if (cached?.output) return { ...cached, provider: `${cached.provider || "local"}-cache` };
    } catch {}
  }
  const response = await fetch(`${base}/api/modules/${encodeURIComponent(moduleId)}/actions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({
      input,
      actionType,
      meta,
      anonymousId: creativeAnonymousId()
    }),
    signal: options.signal
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Creative AI chưa phản hồi.");
  const action = data.action || {};
  if (meta.useCache && action.output) {
    try { sessionStorage.setItem(cacheKey, JSON.stringify(action)); } catch {}
  }
  return action;
}

async function checkCreativeAIStatus() {
  const target = byId("aiServerStatus");
  if (!target) return;
  const base = String(window.HH_REALTIME_URL || location.origin).replace(/\/$/, "");
  try {
    const response = await fetch(`${base}/api/modules/ai-script/actions`, { cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Không kết nối được.");
    const connected = [
      data.providers?.openai?.configured ? "OpenAI" : "",
      data.providers?.gemini?.configured ? "Gemini" : ""
    ].filter(Boolean);
    target.textContent = data.configured
      ? `Đã kết nối ${connected.join(" + ")} · ${data.defaultModel || "Creative AI"}`
      : "Chế độ local · chưa cấu hình OPENAI_API_KEY hoặc GEMINI_API_KEYS";
    target.classList.toggle("is-online", Boolean(data.configured));
  } catch {
    target.textContent = "Chế độ local · máy chủ AI tạm thời ngoại tuyến";
    target.classList.remove("is-online");
  }
}

function aiScriptMeta(extra = {}) {
  return {
    model: valueOf("modelName") || "auto",
    config: config(),
    context: valueOf("trainingProfile"),
    thinking: valueOf("thinkingMode") || "balanced",
    creativity: Number(byId("creativity")?.value || 72),
    stream: Boolean(byId("streamOutput")?.checked),
    useCache: Boolean(byId("useCache")?.checked),
    requireProvider: valueOf("modelName") !== "local",
    allowProviderFallback: true,
    ...extra
  };
}

async function runScriptAI(actionType, input, statusMessage) {
  setStatus(statusMessage || "Creative AI đang phân tích...");
  const action = await creativeAIRequest("ai-script", input, actionType, aiScriptMeta());
  const suffix = action.provider === "openai"
    ? `OpenAI ${action.model || "GPT-5.6"}`
    : action.provider === "gemini"
      ? `Gemini ${action.model || "3.5"}`
      : "HH Local";
  return { action, suffix };
}

async function callGemini() {
  try {
    const { action, suffix } = await runScriptAI("rewrite", buildPrompt(), "Creative AI đang viết kịch bản hoàn chỉnh...");
    setOutput(action.output || "AI không trả về nội dung.", `Đã hoàn tất bằng ${suffix}.`);
    if (byId("autoTranslate")?.checked) byId("translateGemini")?.click();
  } catch (error) {
    console.error(error);
    setStatus(`Không gọi được Creative AI: ${error.message}`);
  }
}

function initMiniTabs() {
  document.querySelectorAll(".mini-tab").forEach((button) => {
    if (button.dataset.miniTabBound === "true") return;
    button.dataset.miniTabBound = "true";
    button.addEventListener("click", () => {
      const tab = button.dataset.miniTab;
      document.querySelectorAll(".mini-tab").forEach((item) => item.classList.toggle("active", item === button));
      document.querySelectorAll(".mini-panel").forEach((panel) => panel.classList.toggle("active", panel.id === `mini-${tab}`));
    });
  });
}

function bind(id, event, handler) {
  byId(id)?.addEventListener(event, handler);
}

function initTool() {
  if (!byId("sourceText") && !byId("outputText")) return;
  const toolRoot = byId("sourceText")?.closest(".neon-app") || byId("outputText")?.closest(".neon-app");
  if (toolRoot?.dataset.aiScriptBound === "true") return;
  if (toolRoot) toolRoot.dataset.aiScriptBound = "true";
  let batchItems = [];
  let autoSaveTimer = 0;
  const saveProjectLocal = (quiet = false) => {
    const payload = currentProjectPayload();
    localStorage.setItem("kich-ban-ai-project", JSON.stringify(payload));
    setText("projectOutput", JSON.stringify(payload, null, 2));
    if (!quiet) setStatus("Đã lưu dự án trên thiết bị.");
    return payload;
  };
  const renderBatch = (note = "") => {
    const rows = batchItems.map(({ text, ...item }) => item);
    setText("batchOutput", `${JSON.stringify(rows, null, 2)}${note ? `\n\n${note}` : ""}`);
    localStorage.setItem("kich-ban-ai-batch", JSON.stringify(batchItems.slice(0, 60)));
  };
  const loadTextFiles = async (files, sourceLabel = "batch") => {
    batchItems = [];
    for (const file of [...files].slice(0, 60)) {
      const text = await file.text();
      batchItems.push({
        name: file.webkitRelativePath || file.name,
        words: wordCount(text),
        summary: summarizeText(text).slice(0, 240),
        source: sourceLabel,
        text
      });
    }
    renderBatch();
    setStatus(`Đã nạp ${batchItems.length} file từ ${sourceLabel}.`);
  };
  const videoMetadata = (file) => new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const media = document.createElement(file.type.startsWith("audio/") ? "audio" : "video");
    const finish = () => {
      const duration = Number.isFinite(media.duration) ? media.duration : 0;
      URL.revokeObjectURL(url);
      resolve({
        name: file.webkitRelativePath || file.name,
        type: file.type || "media",
        sizeMB: Number((file.size / 1024 / 1024).toFixed(2)),
        duration: duration ? `${Math.floor(duration / 60)}:${String(Math.round(duration % 60)).padStart(2, "0")}` : "Không đọc được"
      });
    };
    media.preload = "metadata";
    media.onloadedmetadata = finish;
    media.onerror = finish;
    media.src = url;
  });
  const showVideoFiles = async (files) => {
    const rows = await Promise.all([...files].slice(0, 40).map(videoMetadata));
    const report = `MEDIA THAM CHIẾU\n${rows.map((item, index) => `${index + 1}. ${item.name}\n   ${item.type} · ${item.sizeMB} MB · ${item.duration}`).join("\n")}\n\nGợi ý: dùng tên file, thời lượng và mô tả cảnh làm ngữ cảnh cho prompt; video lớn không được tải trực tiếp lên Vercel để tránh vượt giới hạn gói free.`;
    setText("batchOutput", report);
    showMiniTab("batch");
    setStatus(`Đã đọc metadata của ${rows.length} file media.`);
  };
  const localTitle = () => {
    const source = valueOf("sourceText");
    const kw = topKeywords(source, 4).map(([word]) => word).join(" ");
    return kw ? `Sự thật phía sau ${kw}` : "Một bí mật khiến cả gia đình im lặng";
  };
  const makeTitleHandler = async () => {
    if (!byId("aiPickTitle")?.checked || valueOf("modelName") === "local") {
      setValue("storyTitle", localTitle());
      return setStatus("Đã tạo title local.");
    }
    try {
      const { action, suffix } = await runScriptAI("chat", `Hãy tạo 5 tiêu đề YouTube dưới 70 ký tự và chọn 1 tiêu đề mạnh nhất cho nội dung sau:\n\n${valueOf("sourceText") || valueOf("outputText")}`, "AI đang tối ưu tiêu đề...");
      const first = String(action.output || "").split(/\r?\n/).map((line) => line.replace(/^\s*\d+[.)-]?\s*/, "").trim()).find(Boolean);
      setValue("storyTitle", first?.slice(0, 100) || localTitle());
      setText("geminiOutput", action.output || "");
      setStatus(`Đã tạo title bằng ${suffix}.`);
    } catch (error) {
      setValue("storyTitle", localTitle());
      setStatus(`Đã dùng title local vì AI chưa phản hồi: ${error.message}`);
    }
  };

  bind("sourceText", "input", updateMetas);
  bind("outputText", "input", updateMetas);
  toolRoot?.addEventListener("input", () => {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(() => saveProjectLocal(true), 700);
  });
  bind("creativity", "input", (event) => setText("creativityValue", `${event.target.value}%`));
  bind("scriptFile", "change", async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setValue("sourceText", await file.text());
    updateMetas();
    setStatus(`Đã nhập file: ${file.name}`);
  });
  bind("textFolderFiles", "change", (event) => loadTextFiles(event.target.files || [], "folder text"));
  bind("batchFiles", "change", (event) => loadTextFiles(event.target.files || [], "batch"));
  bind("videoFile", "change", (event) => showVideoFiles(event.target.files || []));
  bind("videoFolderFiles", "change", (event) => showVideoFiles(event.target.files || []));
  bind("pasteSource", "click", async () => {
    try {
      const text = await navigator.clipboard.readText();
      setValue("sourceText", text);
      updateMetas();
      setStatus("Đã dán nội dung từ clipboard.");
    } catch {
      setStatus("Trình duyệt chưa cho phép đọc clipboard. Hãy dán bằng Ctrl+V.");
    }
  });
  bind("cleanSource", "click", () => {
    setValue("sourceText", cleanText(valueOf("sourceText")));
    updateMetas();
    setStatus("Đã làm sạch text/phụ đề.");
  });
  bind("applyPreset", "click", () => {
    const preset = valueOf("preset");
    const profiles = {
      "Series nhiều tập": ["10-15 phút", "Người xem theo dõi series dài hạn", "Giàu cliffhanger, nhất quán nhân vật", "Series kể chuyện nhiều tập", "Kết mỗi tập bằng một câu hỏi hoặc cliffhanger."],
      "Storytelling 40+": ["8-12 phút", "Nam nữ 40-65 tuổi", "Ấm áp, chân thật, giàu cảm xúc", "Kể chuyện 40+ - nhanh và cảm xúc", "CTA mềm gợi người xem chia sẻ trải nghiệm."],
      "Drama gia đình": ["12-18 phút", "Người xem yêu thích drama gia đình", "Kịch tính, nhiều đối thoại, có plot twist", "Drama gia đình có plot twist", "Mời người xem bình luận ai đúng ai sai."],
      "Nhân quả báo ứng": ["10-14 phút", "Người xem thích bài học nhân sinh", "Căng thẳng, công bằng, có dư âm", "Viết lại 100% chỉ giữ ý tưởng lõi", "Kết bằng bài học về lựa chọn và hậu quả."],
      "Cinematic emotional": ["8-12 phút", "Khán giả yêu nội dung điện ảnh", "Điện ảnh, giàu hình ảnh, tiết chế", "Viết lại 100% chỉ giữ ý tưởng lõi", "CTA ngắn, không phá cảm xúc kết."]
    };
    const [duration, audience, tone, mode, cta] = profiles[preset] || profiles["Storytelling 40+"];
    setValue("duration", duration);
    setValue("audience", audience);
    setValue("tone", tone);
    setValue("rewriteMode", mode);
    setValue("cta", cta);
    setStatus(`Đã áp dụng mẫu ${preset}.`);
  });
  bind("suggestMode", "click", () => {
    const source = valueOf("sourceText").toLowerCase();
    const mode = /gia đình|mẹ|cha|con|hôn nhân/.test(source)
      ? "Drama gia đình có plot twist"
      : wordCount(source) > 1800
        ? "Viết lại 100% chỉ giữ ý tưởng lõi"
        : "Kể chuyện 40+ - nhanh và cảm xúc";
    setValue("rewriteMode", mode);
    setStatus(`Đề xuất: ${mode}.`);
  });
  bind("makeDraft", "click", () => setOutput(buildDraft(), "Đã tạo bản nháp local."));
  bind("oneClick", "click", () => {
    const cleaned = cleanText(valueOf("sourceText"));
    setValue("sourceText", cleaned);
    setOutput(buildDraft(), "Đã xử lý 1 chạm: làm sạch, phân tích nhanh và tạo bản nháp.");
    setText("analysisOutput", analyzeText(cleaned));
  });
  bind("makePrompt", "click", () => setOutput(buildPrompt(), "Đã tạo prompt sản xuất đầy đủ."));
  bind("callGemini", "click", callGemini);
  bind("makeTitle", "click", makeTitleHandler);
  bind("makeTitle2", "click", makeTitleHandler);
  bind("copyOutput", "click", async () => {
    const text = valueOf("outputText");
    if (!text) return setStatus("Chưa có nội dung để copy.");
    await navigator.clipboard.writeText(text);
    setStatus("Đã copy kết quả.");
  });
  bind("downloadOutput", "click", () => {
    const text = valueOf("outputText");
    if (!text) return setStatus("Chưa có nội dung để tải.");
    downloadText("kich-ban-ai.txt", text);
    setStatus("Đã tạo file TXT.");
  });
  bind("downloadWord", "click", () => {
    const text = valueOf("outputText");
    if (!text) return setStatus("Chưa có nội dung để xuất Word.");
    const safe = text.replace(/[&<>]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[char]).replace(/\n/g, "<br>");
    downloadText("kich-ban-ai.doc", `<html><meta charset="utf-8"><body style="font-family:Arial;line-height:1.6"><h1>${config().title}</h1><p>${safe}</p></body></html>`, "application/msword;charset=utf-8");
    setStatus("Đã tạo file Word tương thích.");
  });
  bind("writerGenerate", "click", async () => {
    try {
      const { action, suffix } = await runScriptAI("rewrite", buildPrompt(), "Gemini Writer đang tạo bản mới...");
      setOutput(action.output || buildDraft(), `Gemini Writer hoàn tất bằng ${suffix}.`);
    } catch (error) {
      setOutput(buildDraft(), `Đã dùng bản local: ${error.message}`);
    }
    showMiniTab("writer");
  });
  bind("writerImprove", "click", async () => {
    const draft = valueOf("outputText") || buildDraft();
    try {
      const { action, suffix } = await runScriptAI("improve", draft, "AI đang biên tập sâu bản nháp...");
      setOutput(action.output || draft, `Đã nâng cấp bằng ${suffix}.`);
    } catch (error) {
      setOutput(`${draft}\n\nCHECKLIST NÂNG CẤP\n- Tăng hook.\n- Thêm đối thoại ở cao trào.\n- Làm rõ bài học.\n- Tăng chi tiết nguyên bản.`, `Đã dùng bộ biên tập local: ${error.message}`);
    }
    showMiniTab("writer");
  });
  bind("writerPrompt", "click", () => {
    setOutput(buildPrompt(), "Đã tạo prompt đầy đủ.");
    showMiniTab("writer");
  });
  bind("analyzeScript", "click", () => {
    setText("analysisOutput", analyzeText(valueOf("outputText") || valueOf("sourceText")));
    setStatus("Đã phân tích local.");
  });
  bind("analyzeAI", "click", async () => {
    try {
      const { action, suffix } = await runScriptAI("analysis", valueOf("outputText") || valueOf("sourceText"), "Gemini đang chấm cấu trúc, retention và originality...");
      setText("analysisOutput", action.output || "Không có kết quả.");
      setStatus(`Đã phân tích sâu bằng ${suffix}.`);
    } catch (error) {
      setText("analysisOutput", analyzeText(valueOf("outputText") || valueOf("sourceText")));
      setStatus(`Đã dùng phân tích local: ${error.message}`);
    }
  });
  bind("storyScore", "click", () => {
    const draft = valueOf("outputText");
    const score = Math.min(100, 35 + Math.round(wordCount(draft) / 30) + topKeywords(draft, 8).length * 3);
    setText("analysisOutput", `Story score 40+: ${score}/100\n\nGợi ý:\n- Tăng hook mở đầu nếu score dưới 70.\n- Thêm cao trào, đối thoại và plot twist.\n- Kết thúc nên có bài học hoặc CTA mềm.`);
    setStatus(`Story score: ${score}/100`);
  });
  bind("summarizeScript", "click", () => {
    setText("summaryOutput", `TÓM TẮT NGUỒN\n${summarizeText(valueOf("sourceText"))}\n\nTÓM TẮT BẢN MỚI\n${summarizeText(valueOf("outputText"))}`);
    setStatus("Đã tóm tắt.");
    showMiniTab("summary");
  });
  bind("compareScript", "click", () => {
    const report = compareTexts(valueOf("sourceText"), valueOf("outputText"));
    setText("similarityPercent", `${report.similarity}%`);
    setText("originalityPercent", `${report.originality}%`);
    setText("riskLevel", report.risk);
    setText("compareOutput", `Độ giống: ${report.similarity}%\nĐộ mới: ${report.originality}%\nRủi ro: ${report.risk}\n\nKhuyến nghị:\n- Đổi cấu trúc cảnh, nhân vật và cách mở nút nếu rủi ro cao.\n- Giữ ý lõi nhưng thay diễn biến và câu chữ.\n- Tăng chi tiết mới ở phần giữa và cao trào.`);
    setStatus("Đã so sánh độ giống.");
    showMiniTab("compare");
  });
  bind("sendChat", "click", async () => {
    const question = valueOf("chatInput");
    if (!question) return setStatus("Chưa có câu hỏi chat.");
    const previous = byId("chatLog")?.textContent || "";
    setText("chatLog", `${previous}\n\nBẠN\n${question}\n\nAI\nĐang suy nghĩ...`);
    setValue("chatInput", "");
    try {
      const context = valueOf("chatMode").includes("kịch bản")
        ? valueOf("outputText") || valueOf("sourceText")
        : valueOf("chatMode").includes("training")
          ? valueOf("trainingProfile")
          : "";
      const { action, suffix } = await runScriptAI("chat", question, "Chat AI đang trả lời...");
      setText("chatLog", `${previous}\n\nBẠN\n${question}\n\nAI · ${suffix}\n${action.output || ""}${context ? `\n\nNgữ cảnh đang dùng: ${context.slice(0, 120)}...` : ""}`);
      setStatus(`Chat đã trả lời bằng ${suffix}.`);
    } catch (error) {
      setText("chatLog", `${previous}\n\nBẠN\n${question}\n\nAI LOCAL\nNên tăng xung đột ở phần giữa, thêm bằng chứng rõ ràng và làm đoạn kết có dư âm hơn.`);
      setStatus(`Chat dùng fallback local: ${error.message}`);
    }
  });
  bind("chatInput", "keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      byId("sendChat")?.click();
    }
  });
  bind("clearChat", "click", () => {
    setText("chatLog", "Chat log.");
    setStatus("Đã xóa chat.");
  });
  bind("runBatch", "click", () => {
    if (!batchItems.length) return setStatus("Hãy chọn file batch trước.");
    batchItems = batchItems.map((item) => ({ ...item, cleanedWords: wordCount(cleanText(item.text)), status: "ready" }));
    renderBatch("Batch local đã làm sạch, tóm tắt và sẵn sàng dùng từng item. Chỉ gửi một tác vụ gộp lên AI khi cần để tiết kiệm quota.");
    setStatus(`Đã xử lý local ${batchItems.length} file.`);
  });
  bind("runFolderText", "click", () => byId("runBatch")?.click());
  bind("useBatchFirst", "click", () => {
    if (!batchItems[0]) return setStatus("Batch chưa có item.");
    setValue("sourceText", batchItems[0].text || "");
    updateMetas();
    showMiniTab("editor");
    setStatus(`Đang dùng ${batchItems[0].name}.`);
  });
  bind("resumeBatch", "click", () => {
    try { batchItems = JSON.parse(localStorage.getItem("kich-ban-ai-batch") || "[]"); } catch { batchItems = []; }
    renderBatch(batchItems.length ? "Đã khôi phục phiên batch gần nhất." : "Chưa có batch đã lưu.");
    showMiniTab("batch");
    setStatus(batchItems.length ? `Đã resume ${batchItems.length} item.` : "Chưa có batch đã lưu.");
  });
  bind("downloadBatch", "click", () => downloadText("batch-results.json", JSON.stringify(batchItems.map(({ text, ...item }) => item), null, 2), "application/json;charset=utf-8"));
  bind("openUrlTab", "click", () => showMiniTab("url"));
  bind("viewUrlResults", "click", () => showMiniTab("url"));
  bind("parseUrls", "click", () => {
    const urls = valueOf("urlInput").split(/\s+/).filter((url) => /^https?:\/\//i.test(url));
    const prompt = `Hãy đọc và viết lại nội dung từ các URL sau theo cấu hình hiện tại:\n\n${urls.map((url, i) => `${i + 1}. ${url}`).join("\n")}\n\n${buildPrompt()}`;
    setText("urlOutput", prompt);
    setStatus(`Đã tạo prompt cho ${urls.length} URL.`);
  });
  bind("researchUrls", "click", async () => {
    const urls = valueOf("urlInput").split(/\s+/).filter((url) => /^https?:\/\//i.test(url)).slice(0, 12);
    if (!urls.length) return setStatus("Hãy nhập ít nhất một URL hợp lệ.");
    try {
      const { action, suffix } = await runScriptAI("url-research", `${urls.join("\n")}\n\nMục tiêu dự án: ${config().title}`, "Gemini đang đọc URL context và đối chiếu Google...");
      setText("urlOutput", action.output || "");
      setStatus(`Đã nghiên cứu ${urls.length} URL bằng ${suffix}.`);
    } catch (error) {
      byId("parseUrls")?.click();
      setStatus(`Đã tạo prompt URL local: ${error.message}`);
    }
  });
  bind("runUrlBatch", "click", () => {
    showMiniTab("url");
    byId("researchUrls")?.click();
  });
  bind("clearUrls", "click", () => {
    setValue("urlInput", "");
    setText("urlOutput", "Chưa có URL.");
    setStatus("Đã xóa URL.");
  });
  bind("translateLocal", "click", () => {
    setValue("sourceTranslation", `[Bản dịch kiểm tra local]\n${valueOf("sourceText")}`);
    setValue("draftTranslation", `[Bản dịch kiểm tra local]\n${valueOf("outputText")}`);
    setStatus("Đã tạo bản dịch kiểm tra local.");
  });
  bind("translateCheck", "click", () => {
    showMiniTab("translation");
    byId("translateGemini")?.click();
  });
  bind("translateGemini", "click", async () => {
    const source = valueOf("sourceText");
    const draft = valueOf("outputText");
    if (!source && !draft) return setStatus("Chưa có nội dung để dịch.");
    try {
      const sourceAction = source ? await runScriptAI("translate", source, "Đang dịch kiểm tra nguồn...") : null;
      const draftAction = draft ? await runScriptAI("translate", draft, "Đang dịch kiểm tra bản mới...") : null;
      setValue("sourceTranslation", sourceAction?.action.output || "");
      setValue("draftTranslation", draftAction?.action.output || "");
      setStatus(`Đã dịch bằng ${draftAction?.suffix || sourceAction?.suffix}.`);
    } catch (error) {
      byId("translateLocal")?.click();
      setStatus(`Đã dùng bản dịch local: ${error.message}`);
    }
  });
  bind("copyTranslation", "click", async () => {
    await navigator.clipboard.writeText(`${valueOf("sourceTranslation")}\n\n${valueOf("draftTranslation")}`);
    setStatus("Đã copy bản dịch.");
  });
  bind("buildTraining", "click", () => {
    const sample = valueOf("trainingSamples");
    if (!sample) return setStatus("Hãy dán kịch bản mẫu trước.");
    const sent = sentences(sample);
    const average = sent.length ? Math.round(wordCount(sample) / sent.length) : 0;
    const profile = `TRAINING PROFILE\n- Độ dài câu trung bình: ${average} từ\n- Keyword nổi bật: ${topKeywords(sample, 10).map(([word]) => word).join(", ")}\n- Nhịp: ${average > 22 ? "chậm, nhiều mô tả" : average > 12 ? "cân bằng" : "nhanh, câu ngắn"}\n- Hook mẫu: ${sent[0] || "Chưa xác định"}\n- Quy tắc: học nhịp, cấu trúc và tone; không sao chép câu chữ.`;
    setValue("trainingProfile", profile);
    setStatus("Đã phân tích phong cách mẫu.");
  });
  bind("applyTraining", "click", () => {
    if (!valueOf("trainingProfile")) return setStatus("Chưa có training profile.");
    setValue("tone", `${valueOf("tone")}\nÁp dụng training profile đã lưu, chỉ học phong cách và cấu trúc.`);
    showMiniTab("editor");
    setStatus("Đã áp dụng training profile vào cấu hình.");
  });
  bind("saveTraining", "click", () => {
    localStorage.setItem("kich-ban-ai-training", JSON.stringify({
      samples: valueOf("trainingSamples"),
      profile: valueOf("trainingProfile"),
      negative: valueOf("negativeRules"),
      savedAt: new Date().toISOString()
    }));
    setStatus("Đã lưu training profile.");
  });
  bind("makePlan", "click", () => {
    const title = valueOf("storyTitle") || "Series kể chuyện 40+";
    setText("plannerOutput", `KẾ HOẠCH SERIES: ${title}\n\nTập 1: Hook bí mật gia đình\nTập 2: Nhân vật chính bị hiểu lầm\nTập 3: Bằng chứng cũ xuất hiện\nTập 4: Cao trào đối mặt\nTập 5: Sự thật và bài học\n\nLịch đăng: 3 video/tuần\nCTA: bình luận trải nghiệm cá nhân ở cuối mỗi tập.`);
    setStatus("Đã tạo kế hoạch local.");
  });
  bind("makePlanAI", "click", async () => {
    try {
      const { action, suffix } = await runScriptAI("plan", `${config().title}\n\n${valueOf("sourceText").slice(0, 12000)}`, "AI đang xây kế hoạch series, KPI và lịch đăng...");
      setText("plannerOutput", action.output || "");
      setStatus(`Đã tạo kế hoạch bằng ${suffix}.`);
    } catch (error) {
      byId("makePlan")?.click();
      setStatus(`Đã dùng kế hoạch local: ${error.message}`);
    }
  });
  bind("ideaBank", "click", () => {
    setText("plannerOutput", "KHO Ý TƯỞNG 40+\n- Người mẹ bị con hiểu lầm\n- Di chúc mở ra bí mật cũ\n- Người cha nghèo âm thầm trả nợ cho con\n- Cuộc gọi cuối cùng trước ngày đoàn tụ\n- Hàng xóm giữ bí mật suốt 20 năm\n- Một bức ảnh cũ thay đổi cách cả nhà nhìn về quá khứ\n- Người lạ giữ lời hứa suốt ba thập kỷ");
    setStatus("Đã mở kho ý tưởng.");
  });
  bind("saveProject", "click", () => saveProjectLocal());
  bind("saveProjectTop", "click", () => saveProjectLocal());
  bind("loadProject", "click", () => {
    const raw = localStorage.getItem("kich-ban-ai-project");
    if (!raw) return setStatus("Chưa có dự án local.");
    const payload = JSON.parse(raw);
    loadProjectPayload(payload);
    setText("projectOutput", JSON.stringify(payload, null, 2));
    setStatus("Đã mở dự án local.");
  });
  bind("importProject", "change", async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const payload = JSON.parse(await file.text());
      loadProjectPayload(payload);
      localStorage.setItem("kich-ban-ai-project", JSON.stringify(payload));
      setText("projectOutput", JSON.stringify(payload, null, 2));
      setStatus(`Đã nhập dự án ${file.name}.`);
    } catch {
      setStatus("File dự án không phải JSON hợp lệ.");
    }
  });
  bind("exportProject", "click", () => downloadText("kich-ban-ai-project.json", JSON.stringify(currentProjectPayload(), null, 2), "application/json;charset=utf-8"));
  bind("deleteProject", "click", () => {
    localStorage.removeItem("kich-ban-ai-project");
    setText("projectOutput", "Đã xóa dự án local.");
    setStatus("Đã xóa dự án local.");
  });

  const savedTraining = (() => {
    try { return JSON.parse(localStorage.getItem("kich-ban-ai-training") || "null"); } catch { return null; }
  })();
  if (savedTraining) {
    setValue("trainingSamples", savedTraining.samples || "");
    setValue("trainingProfile", savedTraining.profile || "");
    setValue("negativeRules", savedTraining.negative || "");
  }
  checkCreativeAIStatus();
  updateMetas();
}

function initAppShell() {
  const shell = byId("appShell");
  const workspace = byId("appWorkspace");
  const navigation = document.querySelector("[data-app-navigation]");
  const breadcrumb = byId("appBreadcrumb");
  const pageHeader = byId("appPageHeader");
  const pageActions = byId("appPageActions");
  const siteTitle = document.title;
  const routeProgress = byId("appRouteProgress");
  const routeAnnouncer = byId("appRouteAnnouncer");
  const cosmicRouteLoader = byId("appCosmicLoader");
  const cosmicLoaderIcon = byId("appCosmicLoaderIcon");
  const cosmicLoaderEyebrow = byId("appCosmicLoaderEyebrow");
  const cosmicLoaderTitle = byId("appCosmicLoaderTitle");
  const cosmicLoaderStatus = byId("appCosmicLoaderStatus");
  const cosmicLoaderFrom = byId("appCosmicLoaderFrom");
  const cosmicLoaderTo = byId("appCosmicLoaderTo");
  const contextBar = byId("appContextBar");
  const contextGroup = byId("appContextGroup");
  const contextLabel = byId("appContextLabel");
  const platform = byId("platform");
  const legacyMain = byId("top");
  const dashboardHome = workspace.querySelector(".dashboard-home");
  const palette = byId("commandPalette");
  const paletteInput = byId("commandPaletteInput");
  const paletteResults = byId("commandPaletteResults");
  const paletteCount = byId("commandPaletteCount");
  const notificationDrawer = byId("notificationDrawer");
  const helpDrawer = byId("helpDrawer");
  const drawerBackdrop = document.querySelector(".app-drawer-backdrop");
  const userMenu = byId("appUserMenu");
  if (!shell || !workspace || !navigation || !platform) return;
  // HH Galaxy is the approved presentation layer for this release. Keep the
  // persisted feature flag as an explicit rollback switch: an existing false
  // preference is respected, while first-time clients enter the new shell.
  if (window.HHGalaxyShell) {
    const initialGalaxyRoute = (location.hash.replace(/^#/, "") || "/platform").split("?")[0];
    let hasGalaxyPreference = false;
    try { hasGalaxyPreference = localStorage.getItem(window.HHGalaxyShell.flagKey) !== null; } catch {}
    // The single Platform architecture keeps the Galaxy renderer available even
    // for clients that saved the retired shell rollback flag as `false`.
    // Without this override the embedded Galaxy module cannot render all its
    // existing workspaces.
    if (window.HHCoreGateway) window.HHGalaxyShell.setEnabled(true, { root: shell, route: initialGalaxyRoute });
    else if (hasGalaxyPreference) window.HHGalaxyShell.mount(shell, { route: initialGalaxyRoute });
    else window.HHGalaxyShell.setEnabled(true, { root: shell, route: initialGalaxyRoute });
  }
  // Keep the transit layer outside App Shell stacking contexts. This also
  // prevents route-specific overflow/contain rules from clipping the loader.
  if (cosmicRouteLoader && cosmicRouteLoader.parentElement !== document.body) document.body.append(cosmicRouteLoader);

  /*
   * The SPA shell replaces the former portfolio below the login gate. Keeping
   * both complete applications in the live DOM made the first unlock perform
   * layout/style work for thousands of hidden descendants at once. Preserve
   * the reusable module platform, then release the obsolete landing nodes.
   */
  if (legacyMain) {
    legacyMain.replaceChildren(platform);
    legacyMain.hidden = true;
  }
  document.body.querySelectorAll(":scope > .site-header, :scope > section#music, :scope > .neon-footer").forEach((node) => node.remove());

  const stateKey = "hh.app-shell.v1";
  const mobileSidebarQuery = window.matchMedia("(max-width: 760px)");
  const syncSidebarToggleState = (expanded = !document.body.classList.contains("app-sidebar-collapsed")) => {
    document.querySelectorAll("[data-shell-toggle]").forEach((button) => {
      button.setAttribute("aria-expanded", String(expanded));
      button.setAttribute("aria-label", expanded ? "Thu gọn thanh điều hướng" : "Mở thanh điều hướng");
    });
  };
  const syncMobileSidebarDock = () => {
    const mobileNavigation = document.querySelector(".app-mobile-nav");
    if (mobileNavigation) {
      const workspaceOwnsMobileDock = document.body.classList.contains("app-dharma-route")
        || document.body.classList.contains("app-eonwild-immersive")
        || document.querySelector("#appShell")?.dataset.galaxyImmersive === "true"
        || document.querySelector("#appShell")?.dataset.hhLayer === "gateway";
      if (mobileSidebarQuery.matches && !workspaceOwnsMobileDock) mobileNavigation.style.setProperty("display", "grid", "important");
      else mobileNavigation.style.removeProperty("display");
    }
    syncSidebarToggleState();
  };
  const localShellPreview = ["localhost", "127.0.0.1"].includes(location.hostname) && new URLSearchParams(location.search).has("shell-preview");
  const stored = () => {
    try { return JSON.parse(localStorage.getItem(stateKey) || "{}"); } catch { return {}; }
  };
  const saveState = (next) => localStorage.setItem(stateKey, JSON.stringify({ ...stored(), ...next }));
  const safeText = (value) => String(value ?? "").replace(/[<>&"']/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "\"": "&quot;", "'": "&#39;" }[char]));
  const mediaStudioItems = [
    { id: "media-core", icon: "MC", title: "Universal Project Pro", group: "Universal Project", planet: "universal", description: "Media Graph, branch, recovery, review, rights và audit" },
    { id: "universal-media", icon: "UP", title: "Universal Media Project", group: "Universal Project", planet: "universal", description: "Ngôi sao trung tâm, Media Bin, autosave, snapshot và gói .hhmedia" },
    { id: "asset-manager", icon: "MB", title: "Media Bin & Asset Manager", group: "Universal Project", planet: "universal", description: "Metadata, file trùng, media offline, Smart Collection và proxy" },
    { id: "review-studio", icon: "RV", title: "Review Studio", group: "Universal Project", planet: "universal", description: "Pixel, frame, time range, annotation, version compare và approval" },
    { id: "universal-canvas", icon: "UC", title: "Universal Canvas", group: "Universal Project", planet: "universal", description: "Canvas vô hạn cho artboard, asset, sequence, component và comment" },
    { id: "photo-workspace", icon: "P+", title: "Photo & Image Pro", group: "Photo & Image", planet: "photo", description: "Layer system, snapshot, action, PSD workflow và Controlled AI" },
    { id: "ai-task-center", icon: "AI", title: "AI Task Center", group: "Photo & Image", planet: "photo", description: "Provider, model, seed, cost, rights, provenance và output không phá hủy" },
    { id: "photo-editor", icon: "PI", title: "Photo Editor", group: "Photo & Image", planet: "photo", description: "Layer không phá hủy như các dải tinh vân" },
    { id: "background-remover", icon: "BG", title: "Background Remover", group: "Photo & Image", planet: "photo" },
    { id: "collage", icon: "CL", title: "Collage Maker", group: "Photo & Image", planet: "photo" },
    { id: "inspector", icon: "IN", title: "Image Inspector", group: "Photo & Image", planet: "photo" },
    { id: "compress", icon: "CP", title: "Image Compressor", group: "Photo & Image", planet: "photo" },
    { id: "convert", icon: "CV", title: "Image Converter", group: "Photo & Image", planet: "photo" },
    { id: "image", icon: "IT", title: "Image Toolkit", group: "Photo & Image", planet: "photo" },
    { id: "picker", icon: "PK", title: "Color Picker", group: "Photo & Image", planet: "photo" },
    { id: "video-workspace", icon: "V+", title: "Video & Motion Pro", group: "Video & Motion", planet: "video", description: "Source/Program, three-point edit, caption, color và audio bus" },
    { id: "motion-compositor", icon: "FX", title: "Motion & Compositing", group: "Video & Motion", planet: "video", description: "Node graph, keyframe, camera 2.5D, particle audio và cache manifest" },
    { id: "audio-workspace", icon: "AU", title: "Audio & Podcast Studio", group: "Audio & Podcast", planet: "audio", description: "Waveform, trim, fade, normalize, microphone và xuất WAV local-first" },
    { id: "document-workspace", icon: "D+", title: "Documents & Utility Pro", group: "Documents & Utility", planet: "documents", description: "Document queue, OCR, redaction, forms, PDF/A và compare" },
    { id: "pdf", icon: "PDF", title: "PDF Toolkit", group: "Documents & Utility", planet: "documents" },
    { id: "qr", icon: "QR", title: "QR Toolkit", group: "Documents & Utility", planet: "documents" },
    { id: "brand-workspace", icon: "B+", title: "Brand Universe Pro", group: "Brand Universe", planet: "brand", description: "Multi Brand Kit, token mode, component lock và brand lint" },
    { id: "dev-handoff", icon: "DV", title: "Dev Mode & Handoff", group: "Brand Universe", planet: "brand", description: "Inspect, token alias, code snippet, screenshot compare và Storybook" },
    { id: "color", icon: "PC", title: "Palette & Color Studio", group: "Brand Universe", planet: "brand" },
    { id: "type", icon: "TY", title: "Typography Studio", group: "Brand Universe", planet: "brand" },
    { id: "gradient", icon: "GR", title: "Gradient Generator", group: "Brand Universe", planet: "brand" },
    { id: "brand-kit", icon: "BK", title: "Brand Kit & Design Token", group: "Brand Universe", planet: "brand", description: "Logo, palette, type scale và token CSS/JSON" },
    { id: "asset-workspace", icon: "A+", title: "Asset Galaxy Pro", group: "Asset Galaxy", planet: "assets", description: "Verified ingest, checksum, provenance, license và private cloud" },
    { id: "media-cloud", icon: "MC", title: "Media Cloud", group: "Asset Galaxy", planet: "assets", description: "Private Blob, multipart upload, signed URL, role, quota và thùng rác" },
    { id: "icon", icon: "IC", title: "Icon Browser", group: "Asset Galaxy", planet: "assets" },
    { id: "svg", icon: "SV", title: "SVG Editor", group: "Asset Galaxy", planet: "assets" },
    { id: "export-workspace", icon: "E+", title: "Export & Publishing Pro", group: "Export & Publishing", planet: "export", description: "Preflight, adaptive queue, rights gate, manifest và C2PA" },
    { id: "production-workflow", icon: "RQ", title: "Render Queue & Workflow", group: "Export & Publishing", planet: "export", description: "Proxy, subtitle, review, version và render server có kiểm chứng" },
    { id: "social-post", icon: "SO", title: "Social Post Maker", group: "Export & Publishing", planet: "export" },
    { id: "favicon", icon: "FV", title: "Favicon Studio", group: "Export & Publishing", planet: "export" },
    { id: "meme", icon: "ME", title: "Meme Maker", group: "Export & Publishing", planet: "export" }
  ];
  const creativeStudioItems = [
    { id: "overview", icon: "CC", title: "Creative Command Center", group: "Điều hành", description: "Dự án, deadline, chi phí, lịch và tiến độ" },
    { id: "project", icon: "UP", title: "Universal Project", group: "Điều hành", description: "Quản lý brief, tài sản và phiên bản; công cụ chuyên trách lưu riêng" },
    { id: "ai-center", icon: "AI", title: "AI Center", group: "AI & Kịch bản", description: "Chat, prompt, phân tích và workflow AI" },
    { id: "ai-script", icon: "KS", title: "Kịch bản AI", group: "AI & Kịch bản", description: "Viết, phân tích, dịch, batch và quản lý series" },
    { id: "brief", icon: "BR", title: "Creative Brief", group: "Tiền kỳ", description: "Mục tiêu, đối tượng và kế hoạch nội dung" },
    { id: "moodboard", icon: "MB", title: "Moodboard", group: "Tiền kỳ", description: "Concept board kéo thả đa phương tiện" },
    { id: "storyboard", icon: "SB", title: "Storyboard", group: "Tiền kỳ", description: "Cảnh, shot, thoại và animatic" },
    { id: "world-bible", icon: "WB", title: "World Bible", group: "Tiền kỳ", description: "Nhân vật, địa điểm và tính nhất quán" },
    { id: "creator-studio", icon: "CS", title: "Creator Studio", group: "Sản xuất nội dung", description: "Gói nội dung đa nền tảng và nghiên cứu xu hướng" },
    { id: "media-center", icon: "MC", title: "Media Center", group: "Sản xuất nội dung", description: "Thư viện, Google và YouTube discovery" },
    { id: "workflow", icon: "WF", title: "Creative Workflow", group: "AI & Workflow", description: "Pipeline node, cache và approval gate" },
    { id: "ai-director", icon: "AD", title: "AI Director", group: "AI & Workflow", description: "Đề xuất quy trình có bước duyệt" },
    { id: "prompt-studio", icon: "MP", title: "Multimodal Prompt", group: "AI & Workflow", description: "Reference, camera, seed và lineage" },
    { id: "ai-automation", icon: "AU", title: "AI Automation", group: "AI & Workflow", description: "Pipeline sản xuất, preset và lịch sử chạy" },
    { id: "repurpose", icon: "RE", title: "Repurpose Engine", group: "Sản xuất chuyên sâu", description: "Một nội dung thành nhiều định dạng" },
    { id: "brand", icon: "BI", title: "Brand Intelligence", group: "Sản xuất chuyên sâu", description: "Brand voice, quy tắc và kiểm tra" },
    { id: "audio-dubbing", icon: "DB", title: "Audio & Dubbing", group: "Sản xuất chuyên sâu", description: "Voice, nhạc, SFX và subtitle" },
    { id: "prototype", icon: "PT", title: "Prototype from Prompt", group: "Sản xuất chuyên sâu", description: "Flow tương tác chỉnh sửa được" },
    { id: "review", icon: "RV", title: "Creative Review", group: "Cộng tác", description: "Comment, diff và phê duyệt" },
    { id: "collaboration", icon: "RT", title: "Realtime Collaboration", group: "Cộng tác", description: "Presence, chat, lock và timeline diff" },
    { id: "publishing", icon: "PB", title: "Publishing Calendar", group: "Xuất bản", description: "Lịch đa nền tảng và hàng đợi" },
    { id: "analytics", icon: "AN", title: "Creative Analytics", group: "Xuất bản", description: "CTR, retention và A/B test" },
    { id: "rights", icon: "RC", title: "Rights & Provenance", group: "Xuất bản", description: "Nguồn, giấy phép và manifest" },
    { id: "providers", icon: "PR", title: "Provider Router", group: "Xuất bản", description: "Quota, chi phí, độ trễ và cooldown" },
    { id: "marketplace", icon: "MK", title: "Creative Marketplace", group: "Mở rộng", description: "Template, workflow và asset pack" },
    { id: "idea-lab", icon: "IL", title: "Idea Lab", group: "Ý tưởng & Ngôn từ", description: "Ma trận ý tưởng có tiêu chí và lịch sử riêng" },
    { id: "naming-studio", icon: "NS", title: "Naming Studio", group: "Ý tưởng & Ngôn từ", description: "Đặt tên, lọc từ cấm và chấm độ phù hợp" },
    { id: "copy-studio", icon: "CP", title: "Copy Studio", group: "Ý tưởng & Ngôn từ", description: "Headline, CTA và copy riêng cho từng kênh" },
    { id: "writing-room", icon: "WR", title: "Writing Room", group: "Ý tưởng & Ngôn từ", description: "Dàn ý, bài dài và xuất Markdown" },
    { id: "campaign-planner", icon: "CA", title: "Campaign Planner", group: "Chiến dịch", description: "Mục tiêu, kênh, ngân sách và timeline" },
    { id: "photo-planner", icon: "PH", title: "Photo Planner", group: "Hình ảnh & Chuyển động", description: "Shot list, ánh sáng, ống kính và checklist" },
    { id: "motion-planner", icon: "MO", title: "Motion Planner", group: "Hình ảnh & Chuyển động", description: "Scene, cue, keyframe và timeline motion" },
    { id: "podcast-studio", icon: "PO", title: "Podcast Studio", group: "Âm thanh & Không gian", description: "Run-of-show, câu hỏi, segment và chapter" },
    { id: "three-d-planner", icon: "3D", title: "3D Scene Planner", group: "Hình ảnh & Chuyển động", description: "Scene graph, camera, ánh sáng và asset budget" },
    { id: "portfolio-builder", icon: "PF", title: "Portfolio Builder", group: "Xuất bản", description: "Case study và portfolio HTML độc lập" }
  ];
  const creativeOSViews = new Set(creativeStudioItems.map((item) => item.id));
  const isCreativeOSRoute = (route) => {
    if (route === "/create") return true;
    const routeParts = String(route || "").split("/").filter(Boolean);
    return routeParts[0] === "create" && creativeOSViews.has(routeParts[1]);
  };
  const musicAIPageItems = [
    { id: "autopilot", icon: "AP", section: "Bắt đầu", title: "HH Music Autopilot", description: "Từ brief đến 3 preview, full song, kiểm âm, master, Rights Pack và handoff xuất bản", route: "/music-ai/autopilot" },
    { id: "studio", icon: "ST", section: "Bắt đầu", title: "Music Production Studio", description: "DAW tạo nhạc AI thống nhất từ ý tưởng tới xuất bản", route: "/music-ai/studio" },
    { id: "musical-brain", icon: "MB", section: "Trí tuệ âm nhạc", title: "HH Musical Brain", description: "BPM, tone, hợp âm, cấu trúc và Song DNA", route: "/music-ai/musical-brain" },
    { id: "audio-midi", icon: "M2", section: "Trí tuệ âm nhạc", title: "Audio-to-MIDI 2.0", description: "Nhận diện note, hợp âm, quantize và MIDI export", route: "/music-ai/audio-midi" },
    { id: "session-band", icon: "SB", section: "Tạo & Phối", title: "AI Session Band", description: "Drums, bass, piano, guitar, synth và strings", route: "/music-ai/session-band" },
    { id: "region-editor", icon: "GR", section: "Tạo & Phối", title: "Generative Region Editor", description: "Biến thể theo vùng và phân nhánh không phá hủy", route: "/music-ai/region-editor" },
    { id: "adaptive-soundtrack", icon: "AS", section: "Audio thông minh", title: "Adaptive Soundtrack", description: "Nhạc và cue sheet khớp cảnh video", route: "/music-ai/adaptive-soundtrack" },
    { id: "sample-browser", icon: "SS", section: "Audio thông minh", title: "Semantic Sample Browser", description: "Tìm sample theo mô tả, BPM, tone và độ tương tự", route: "/music-ai/sample-browser" },
    { id: "mix-doctor", icon: "MD", section: "Hậu kỳ", title: "AI Mix Doctor", description: "Chẩn đoán tần số, dynamics, stereo và loudness", route: "/music-ai/mix-doctor" },
    { id: "live-performance", icon: "LP", section: "Trình diễn", title: "Live Performance", description: "Clip scene, MIDI Learn, macro và automation", route: "/music-ai/live-performance" },
    { id: "project-branches", icon: "PB", section: "Dự án & Quyền", title: "Project Branches", description: "Phiên bản phối, comment, review và phân quyền", route: "/music-ai/project-branches" },
    { id: "release-manager", icon: "RM", section: "Dự án & Quyền", title: "Rights & Release Manager", description: "Metadata, split, consent và provenance", route: "/music-ai/release-manager" },
    { id: "composer", icon: "AI", section: "Sáng tác", title: "AI Composer Pro", description: "Composition plan, section, seed và phương án A/B", route: "/music-ai/composer" },
    { id: "lyrics", icon: "LY", section: "Sáng tác", title: "Lyrics Studio", description: "Viết lời, nhịp âm tiết, phát âm và phiên bản", route: "/music-ai/lyrics" },
    { id: "arrange", icon: "AR", section: "DAW", title: "Phối khí", description: "Timeline nhiều track, clip, marker và take lane", route: "/music-ai/arrange" },
    { id: "record", icon: "RE", section: "DAW", title: "Thu âm", description: "Thu microphone, quản lý take và căn lời", route: "/music-ai/record" },
    { id: "mix", icon: "MX", section: "Hậu kỳ", title: "Mix", description: "Mixer, bus, send, EQ và automation", route: "/music-ai/mix" },
    { id: "master", icon: "MA", section: "Hậu kỳ", title: "Master", description: "Meter, preset, A/B và cảnh báo clipping", route: "/music-ai/master" },
    { id: "video", icon: "VI", section: "Hình ảnh", title: "Video", description: "Visualizer, lyric video và chuyển sang Video Editor", route: "/music-ai/video" },
    { id: "publish", icon: "PU", section: "Xuất bản", title: "Xuất bản", description: "YouTube OAuth, metadata, lịch phát và hàng đợi", route: "/music-ai/publish" },
    { id: "stems", icon: "SM", section: "Phòng chuyên sâu", title: "Stem & Remix Lab", description: "Stem lane, karaoke, acapella và export manifest", route: "/music-ai/stems" },
    { id: "vocal", icon: "VO", section: "Phòng chuyên sâu", title: "Vocal Studio", description: "Take giọng hát, timestamp và consent", route: "/music-ai/vocal" },
    { id: "sound-design", icon: "FX", section: "Phòng chuyên sâu", title: "Sound Design", description: "Ambience, Foley, impact và loop bằng AI", route: "/music-ai/sound-design" },
    { id: "image-music", icon: "IM", section: "Phòng chuyên sâu", title: "Image-to-Music", description: "Phân tích hình ảnh thành music brief", route: "/music-ai/image-music" },
    { id: "realtime-jam", icon: "JM", section: "Phòng chuyên sâu", title: "Realtime Music Jam", description: "Điều khiển mood, groove và automation trực tiếp", route: "/music-ai/realtime-jam" },
    { id: "visualizer", icon: "VZ", section: "Phòng chuyên sâu", title: "Visualizer", description: "Waveform, spectrum, particle và lyric animation", route: "/music-ai/visualizer" },
    { id: "rights", icon: "RC", section: "Xuất bản", title: "Rights & Provenance", description: "Nguồn asset, giấy phép, consent và manifest", route: "/music-ai/rights" }
  ];
  const musicAILegacyPageItems = [
    { id: "project", icon: "▣", section: "Bắt đầu", title: "Xưởng sản xuất", description: "Thiết lập dự án và chạy toàn bộ quy trình", route: "/music-ai/project" },
    { id: "app-center", icon: "◇", section: "Bắt đầu", title: "Tổng quan AI Apps", description: "Trạng thái và lối tắt tới từng engine", route: "/music-ai/app-center" },
    { id: "concept-lab", icon: "AI", section: "Sáng tạo", title: "AI Concept Lab", description: "Concept, moodboard và production brief", route: "/music-ai/concept-lab" },
    { id: "image-lab", icon: "IM", section: "Sáng tạo", title: "Gemini Image Studio", description: "Tạo key visual từ prompt hoặc ảnh mẫu", route: "/music-ai/image-lab" },
    { id: "music-lab", icon: "MU", section: "Sáng tạo", title: "Eleven Music Studio", description: "Tạo riêng track nhạc AI", route: "/music-ai/music-lab" },
    { id: "veo-lab", icon: "VE", section: "Sáng tạo", title: "Veo Motion Studio", description: "Chuyển prompt hoặc ảnh thành video", route: "/music-ai/veo-lab" },
    { id: "render-lab", icon: "FF", section: "Sản xuất", title: "Long-form Render Lab", description: "Ghép video nhạc dài bằng FFmpeg", route: "/music-ai/render-lab" },
    { id: "prompt-studio", icon: "PR", section: "Sản xuất", title: "Prompt đồng bộ", description: "Bộ prompt nhất quán cho cả dự án", route: "/music-ai/prompt-studio" },
    { id: "loop-builder", icon: "LP", section: "Sản xuất", title: "Loop 1–5 giờ", description: "Tạo vòng lặp dài và lệnh dựng", route: "/music-ai/loop-builder" },
    { id: "audio-qa", icon: "QA", section: "Sản xuất", title: "Kiểm âm", description: "Đo peak, RMS và clipping", route: "/music-ai/audio-qa" },
    { id: "chapters", icon: "CH", section: "Xuất bản", title: "Tracklist & Chapter", description: "Tạo timestamp chuẩn YouTube", route: "/music-ai/chapters" },
    { id: "youtube-pack", icon: "YT", section: "Xuất bản", title: "Gói YouTube", description: "Title, mô tả, tag và thumbnail", route: "/music-ai/youtube-pack" },
    { id: "youtube-publisher", icon: "UP", section: "Xuất bản", title: "Đăng YouTube tự động", description: "Chọn kênh, lịch phát và upload", route: "/music-ai/youtube-publisher" },
    { id: "publish-checklist", icon: "OK", section: "Xuất bản", title: "Kiểm tra xuất bản", description: "Chốt chất lượng và quyền sử dụng", route: "/music-ai/publish-checklist" }
  ];
  const musicAIPlanetItems = [
    { id: "ideas-lyrics", icon: "IL", color: "#ff70c8", accent: "#a971ff", identity: "constellation", section: "Music Galaxy", title: "Ý tưởng & Lyrics", description: "Creative Brief, Prompt Composer và Lyrics Sync", route: "/music-ai/ideas-lyrics", routes: ["/music-ai/composer", "/music-ai/lyrics", "/music-ai/concept-lab", "/music-ai/prompt-studio"] },
    { id: "compose-midi", icon: "CM", color: "#9b7cff", accent: "#665cff", identity: "electric-midi", section: "Music Galaxy", title: "Sáng tác & MIDI", description: "Song DNA, Variation Galaxy, chord, melody và MIDI", route: "/music-ai/compose-midi", routes: ["/music-ai/musical-brain", "/music-ai/audio-midi", "/music-ai/session-band", "/music-ai/region-editor", "/music-ai/music-lab"] },
    { id: "arrange-record", icon: "AR", color: "#61e9ef", accent: "#33bdda", identity: "track-rings", section: "Music Galaxy", title: "Phối khí & Thu âm", description: "Arrangement Canvas, DAW, stem và vocal", route: "/music-ai/arrange-record", routes: ["/music-ai/arrange", "/music-ai/record", "/music-ai/stems", "/music-ai/vocal", "/music-ai/sound-design", "/music-ai/sample-browser", "/music-ai/adaptive-soundtrack", "/music-ai/render-lab", "/music-ai/loop-builder"] },
    { id: "mix-master-hub", icon: "MM", color: "#b9f36a", accent: "#34e99a", identity: "reactor", section: "Music Galaxy", title: "Mix & Master", description: "AI Mix Doctor, mixer, loudness và master targets", route: "/music-ai/mix-master-hub", routes: ["/music-ai/mix", "/music-ai/master", "/music-ai/mix-doctor", "/music-ai/live-performance", "/music-ai/audio-qa"] },
    { id: "visual-universe", icon: "VU", color: "#ff9b5c", accent: "#ff5fa8", identity: "nebula", section: "Music Galaxy", title: "Visual Universe", description: "Cover, lyric video, visualizer và motion", route: "/music-ai/visual-universe", routes: ["/music-ai/video", "/music-ai/image-music", "/music-ai/visualizer", "/music-ai/realtime-jam", "/music-ai/image-lab", "/music-ai/veo-lab"] },
    { id: "release-control", icon: "RC", color: "#ffd76a", accent: "#ff9f43", identity: "satellites", section: "Music Galaxy", title: "Xuất bản & Bản quyền", description: "Metadata, split, provenance, checklist và lịch đăng", route: "/music-ai/release-control", routes: ["/music-ai/publish", "/music-ai/rights", "/music-ai/release-manager", "/music-ai/project-branches", "/music-ai/youtube-pack", "/music-ai/chapters", "/music-ai/youtube-publisher", "/music-ai/publish-checklist"] }
  ];
  const musicItemMatchesRoute = (item, route) => route === item.route || item.routes?.includes(route);
  const musicAIAllPageItems = [...musicAIPlanetItems, ...musicAIPageItems, ...musicAILegacyPageItems];
  const developerWorkspaceItems = [
    { id: "smart-input", icon: "SI", title: "Smart Input", group: "DEV Pro" },
    { id: "developer-recipe", icon: "DR", title: "Developer Recipe", group: "DEV Pro" },
    { id: "api-studio", icon: "AP", title: "API Studio Pro", group: "API & Realtime" },
    { id: "mock-api", icon: "MK", title: "Mock Server & Testing", group: "API & Realtime" },
    { id: "json-data-lab", icon: "JS", title: "JSON & Data Lab", group: "Data Lab" },
    { id: "security-encoding", icon: "SE", title: "Security & Encoding", group: "Data Lab" },
    { id: "regex-studio", icon: "RX", title: "Regex Studio", group: "Phân tích" },
    { id: "database-playground", icon: "DB", title: "Database Playground", group: "Phân tích" },
    { id: "code-playground", icon: "CP", title: "Code Playground", group: "Code & Git" },
    { id: "git-diff-studio", icon: "GD", title: "Git & Diff Studio", group: "Code & Git" },
    { id: "web-diagnostics", icon: "WD", title: "Web Diagnostics", group: "Quan sát & AI" },
    { id: "ai-developer", icon: "AI", title: "AI Developer Assistant", group: "Quan sát & AI" },
    { id: "json", icon: "{}", title: "JSON Formatter", group: "Dữ liệu" },
    { id: "base64", icon: "64", title: "Base64", group: "Dữ liệu" },
    { id: "uuid", icon: "#", title: "UUID & Token", group: "Bảo mật" },
    { id: "password", icon: "✦", title: "Password Generator", group: "Bảo mật" },
    { id: "timestamp", icon: "◷", title: "Timestamp", group: "Dữ liệu" },
    { id: "regex", icon: ".*", title: "Regex Tester", group: "Văn bản" },
    { id: "text", icon: "T", title: "Text Utilities", group: "Văn bản" },
    { id: "color", icon: "◉", title: "Color Studio", group: "Thiết kế" },
    { id: "compare", icon: "⇄", title: "Text Compare", group: "Văn bản" },
    { id: "calculator", icon: "∑", title: "Calculator", group: "Tiện ích" },
    { id: "notes", icon: "✓", title: "Notes & Todo", group: "Tiện ích" },
    { id: "system", icon: "◫", title: "System Monitor", group: "Hệ thống" },
    { id: "hash", icon: "#", title: "Hash Tools", group: "Bảo mật" },
    { id: "encryption", icon: "◇", title: "Encryption", group: "Bảo mật" },
    { id: "url", icon: "↗", title: "URL Tools", group: "Mạng & API" },
    { id: "qr-barcode", icon: "▦", title: "QR & Barcode", group: "Dữ liệu" },
    { id: "api", icon: "⇆", title: "API Tester", group: "Mạng & API" },
    { id: "image", icon: "▧", title: "Image Tools", group: "Thiết kế" },
    { id: "sql", icon: "DB", title: "SQL Tools", group: "Mã nguồn" },
    { id: "markdown", icon: "M", title: "Markdown", group: "Mã nguồn" },
    { id: "cron", icon: "◴", title: "Cron", group: "Mã nguồn" },
    { id: "network", icon: "◎", title: "DNS / IP", group: "Mạng & API" }
  ];
  const developerToolItems = [
    { id: "space-dock", icon: "SD", title: "Project Space Dock", group: "Developer Galaxy", description: "Universal Project, environment và phiên làm việc" },
    { id: "code-nebula", icon: "CN", title: "Code Nebula", group: "Developer Galaxy", description: "Code, sandbox, preview và test" },
    { id: "api-pulsar", icon: "AP", title: "API Pulsar", group: "Developer Galaxy", description: "REST, GraphQL, WebSocket, mock và monitor" },
    { id: "data-core", icon: "DC", title: "Data Core", group: "Developer Galaxy", description: "JSON, SQL, MongoDB, schema và migration" },
    { id: "git-orbit", icon: "GO", title: "Git Orbit", group: "Developer Galaxy", description: "Branch, commit, diff, merge và collaboration" },
    { id: "delivery-launchpad", icon: "DL", title: "Delivery Launchpad", group: "Developer Galaxy", description: "CI/CD, approval, preview và rollback" },
    { id: "security-shield", icon: "SS", title: "Security Shield", group: "Developer Galaxy", description: "Secret, crypto, dependency và policy" },
    { id: "observability-radar", icon: "OR", title: "Observability Radar", group: "Developer Galaxy", description: "Logs, traces, Web Vitals, incident và AI" }
  ];
  const developerAllToolItems = [...developerToolItems, ...developerWorkspaceItems];
  const workLegacyModuleIds = ["project-center", "cloud-storage", "download-center", "knowledge-center", "store", "wishlist-compare", "team-collaboration", "form-builder", "workflow-automation"];
  const workGalaxyPageItems = [
    { id: "mission-control", icon: "MC", title: "Mission Control", route: "/work/mission-control", color: "#62ecf2", description: "Việc hôm nay, rủi ro, lịch, focus và trạng thái dữ liệu thật." },
    { id: "projects-tasks", icon: "PT", title: "Projects & Tasks", route: "/work/projects-tasks", color: "#8f7cff", description: "List, Board, Calendar, Timeline, Gantt, Workload và Milestone." },
    { id: "roadmap-planning", icon: "RP", title: "Roadmap & Planning", route: "/work/roadmap-planning", color: "#ff70bf", description: "Initiative, cycle, dependency, capacity và risk detector." },
    { id: "team-orbit", icon: "TO", title: "Team Orbit", route: "/work/team-orbit", color: "#5b9dff", description: "Capacity, workload, meeting và action item." },
    { id: "knowledge-assets", icon: "KA", title: "Knowledge & Assets", route: "/work/knowledge-assets", color: "#49e4ad", description: "Wiki, tệp, Form và chín workspace kết nối." },
    { id: "automation-lab", icon: "AL", title: "Automation Lab", route: "/work/automation-lab", color: "#ff9a62", description: "Rule builder, approval, dry run và lịch sử thực thi." },
    { id: "portfolio-observatory", icon: "PO", title: "Portfolio Observatory", route: "/work/portfolio-observatory", color: "#ffd76a", description: "Sức khỏe, deadline, velocity, workload và snapshot." }
  ];
  const davinciResolvePages = [
    { id: "cosmic", icon: "HC", title: "H Cosmic Studio", route: "/davinci-resolve/cosmic", description: "Điều khiển batch production r38 trên web: preflight, timeline V1/V2, effect, RapidGrade, render queue, checkpoint, FFprobe và tải Portable ZIP." },
    { id: "davinci", icon: "DV", title: "DaVinci Resolve", route: "/davinci-resolve/davinci", description: "HH Video Studio chạy trực tiếp trên web: Media Pool, timeline, màu, audio, title và xuất MP4/WebM." },
    { id: "auto", icon: "AD", title: "Auto Video Director", route: "/davinci-resolve/auto", description: "Quét media thật, đo sáng–màu–waveform và tạo timeline tự động trước khi bạn xác nhận." },
    { id: "ai-video-remake", icon: "AI", title: "AI Video Remake Studio", route: "/davinci-resolve/ai-video-remake", description: "Remix video gốc, thay nhân vật, tạo video từ yêu cầu và điều phối storyboard theo từng cảnh bằng AI." },
    { id: "batch", icon: "BV", title: "Batch Video Factory", route: "/davinci-resolve/batch", description: "Dùng một sườn để trộn CSV, ảnh và video rồi render hàng loạt MP4/WebM với hàng đợi thật." },
    { id: "image-text", icon: "TX", title: "Text on Image Studio", route: "/davinci-resolve/image-text", description: "Chèn chữ nhanh vào 1.000+ ảnh, preview theo trang, font quốc tế, preset tối giản và xuất batch thumbnail YouTube 16:9." },
    { id: "youtube-batch", icon: "YB", title: "YouTube Batch Publisher", route: "/davinci-resolve/youtube-batch", description: "Chọn cả thư mục video, ghép thumbnail/sidecar, tạo metadata AI, chia lịch và upload hàng loạt tới nhiều kênh." },
    { id: "youtube", icon: "YT", title: "YouTube Creator Galaxy", route: "/davinci-resolve/youtube", description: "14 trung tâm YouTube dùng dữ liệu thật: OAuth, đa tài khoản/kênh, Analytics, upload, thumbnail, metadata, Shorts, caption, Community, Live và preflight." },
    { id: "facebook", icon: "FB", title: "Facebook Page Command Center", route: "/davinci-resolve/facebook", description: "Kết nối và quản lý nhiều Facebook Page qua Meta Graph API: đăng/lên lịch, bình luận, insights và Batch Page Setup." },
    { id: "tiktok", icon: "TT", title: "TikTok Creator Galaxy", route: "/davinci-resolve/tiktok", description: "18 workspace TikTok compliant: nghiên cứu, sáng tạo video, SEO, analytics, lịch nội bộ, Content Posting, Shop, Ads và API Console." }
  ];
  const groups = [
    { id: "home", label: "Trang chủ", icon: "⌂", accent: "#62e9f2", route: "/platform", items: ["command-center"] },
    { id: "hh-galaxy", label: "HH Galaxy", icon: "✧", accent: "#bd83ff", route: "/galaxy", items: [], description: "Bản đồ Galaxy cùng AI, âm nhạc, video, sáng tạo, trò chơi, lập trình và học tập — trong HH Platform." },
    { id: "social-media-tools", label: "Công cụ truyền thông xã hội", icon: "SM", accent: "#63ead8", route: "/social-media-tools", items: [] },
    { id: "create", label: "Sáng tạo", icon: "✦", accent: "#ff5dc8", route: "/create", items: [], studioItems: creativeStudioItems },
    { id: "draw", label: "Vẽ", icon: "✎", accent: "#55eaff", route: "/draw", items: [] },
    { id: "remote", label: "Remote", icon: "RM", accent: "#5df4ff", route: "/remote", items: [] },
    { id: "chat-ai", label: "Chat AI", icon: "AI", accent: "#7b8cff", route: "/chat-ai", items: [] },
    { id: "google", label: "Google", icon: "G", accent: "#63d7ff", route: "/google", items: [] },
    { id: "youtube-main", label: "YouTube", icon: "▶", accent: "#ff5c6c", route: "/youtube", items: [] },
    { id: "discord", label: "Discord", icon: "DC", accent: "#7c76ff", route: "/discord", items: [] },
    {
      id: "music-ai",
      label: "Làm nhạc AI",
      icon: "♫",
      accent: "#72eadb",
      route: "/music-ai",
      landingRoute: "/music-ai/autopilot",
      items: [],
      pages: musicAIPlanetItems
    },
    {
      id: "davinci-resolve",
      label: "Tool",
      icon: "H",
      accent: "#6be8ff",
      route: "/davinci-resolve",
      landingRoute: "/davinci-resolve",
      items: [],
      pages: davinciResolvePages
    },
    {
      id: "comic-motion",
      label: "Comic Motion",
      icon: "CM",
      accent: "#ffb15d",
      route: "/comic-motion-studio",
      items: []
    },
    {
      id: "comic-reader",
      label: "Đọc truyện",
      icon: "CR",
      accent: "#ff8f70",
      route: "/comic-reader",
      items: []
    },
    { id: "media-design", label: "Media & Design", icon: "◈", accent: "#c87cff", route: "/media-design", items: [], studioItems: mediaStudioItems },
    {
      id: "graphic-design",
      label: "Thiết kế đồ họa",
      icon: "✺",
      accent: "#ff65cf",
      route: "/graphic-design",
      items: [],
      pages: [
        { id: "vector", title: "Vector & Motion Core", route: "/graphic-design/vector" },
        { id: "nondestructive", title: "Non-destructive Editing", route: "/graphic-design/nondestructive" },
        { id: "typography", title: "Typography Studio Pro", route: "/graphic-design/typography" },
        { id: "effects", title: "Node Effects Composer", route: "/graphic-design/effects" },
        { id: "quick-motion", title: "Motion Maker", route: "/graphic-design/quick-motion" },
        { id: "animation", title: "Animation 2D", route: "/graphic-design/animation" },
        { id: "state-machine", title: "State Machine & Data Binding", route: "/graphic-design/state-machine" },
        { id: "3d", title: "3D Scene Studio", route: "/graphic-design/3d" },
        { id: "mockup", title: "3D Device Mockup", route: "/graphic-design/mockup" },
        { id: "character", title: "Character Creator 3.0", route: "/graphic-design/character" },
        { id: "simulation", title: "Simulation Lab", route: "/graphic-design/simulation" },
        { id: "prototype", title: "UI/UX Prototype", route: "/graphic-design/prototype" },
        { id: "motion", title: "Motion & Video", route: "/graphic-design/motion" },
        { id: "adaptive", title: "Adaptive Design", route: "/graphic-design/adaptive" },
        { id: "data", title: "Data-driven Design", route: "/graphic-design/data" },
        { id: "components", title: "Component & Variant System", route: "/graphic-design/components" },
        { id: "color", title: "Professional Color Pipeline", route: "/graphic-design/color" },
        { id: "projects", title: "Project & Version Vault", route: "/graphic-design/projects" },
        { id: "collaboration", title: "Live Collaboration", route: "/graphic-design/collaboration" },
        { id: "review", title: "Review & Approval", route: "/graphic-design/review" },
        { id: "dev-ai", title: "Dev Mode & Controlled AI", route: "/graphic-design/dev-ai" },
        { id: "export", title: "Export Center Pro", route: "/graphic-design/export" },
        { id: "plugins", title: "Plugin & Extension SDK", route: "/graphic-design/plugins" },
        { id: "performance", title: "Performance Workspace", route: "/graphic-design/performance" },
        { id: "composer", title: "Universal Scene Composer", route: "/graphic-design/composer" }
      ]
    },
    { id: "dev", label: "DEV", icon: "⌘", accent: "#61e7ff", route: "/dev-tools", items: [], studioItems: developerToolItems },
    { id: "all-tools", label: "All Tool", icon: "◫", accent: "#a9a0ff", route: "/tools", items: [], description: "86 công cụ riêng: dữ liệu, AI, tài liệu, năng suất và khả năng trình duyệt; không dùng chung dữ liệu với workspace khác.", get pages() { return (window.HHFeatureLab?.catalog?.() || []).map(tool => ({ id: tool.id, title: tool.name, description: tool.description, group: tool.group, route: `/tools/${tool.id}` })); } },
    { id: "work", label: "Công việc", icon: "□", accent: "#baf46b", route: "/work", items: [], pages: workGalaxyPageItems, legacyItems: workLegacyModuleIds },
    {
      id: "communication",
      label: "Giao tiếp",
      icon: "◌",
      accent: "#5ee8d7",
      route: "/communication",
      items: ["community", "notification-center", "user-dashboard", "feedback-survey", "helpdesk-ticketing", "referral-affiliate"],
      pages: [
        { id: "command-center", title: "Communication Center", route: "/communication/command-center" },
        { id: "unified-inbox", title: "Unified Inbox", route: "/communication/unified-inbox" },
        { id: "messenger", title: "Messenger Pro", route: "/communication/messenger" },
        { id: "channels", title: "Channels", route: "/communication/channels" },
        { id: "forum", title: "Forum", route: "/communication/forum" },
        { id: "live-room", title: "Live Room & Calls", route: "/communication/live-room" },
        { id: "shared-canvas", title: "Shared Canvas", route: "/communication/shared-canvas" },
        { id: "notifications", title: "Smart Notifications", route: "/communication/notifications" },
        { id: "universal-search", title: "Universal Search", route: "/communication/universal-search" },
        { id: "onboarding", title: "Onboarding", route: "/communication/onboarding" },
        { id: "moderation", title: "Moderation & Safety", route: "/communication/moderation" },
        { id: "automation", title: "Communication Automation", route: "/communication/automation" },
        { id: "hh-spaces", title: "HH Spaces", route: "/communication/hh-spaces" },
        { id: "smart-catch-up", title: "Smart Catch-up", route: "/communication/smart-catch-up" }
      ]
    },
    {
      id: "cinema",
      label: "Phim",
      icon: "▶",
      accent: "#7b8cff",
      route: "/cinema",
      items: []
    },
    {
      id: "music-library",
      label: "Nhạc",
      icon: "♪",
      accent: "#54e6bd",
      route: "/music",
      items: []
    },
    {
      id: "cosmic-observatory",
      label: "Vũ trụ",
      icon: "✦",
      accent: "#67e8ff",
      route: "/universe",
      items: [],
      pages: [
        { id: "overview", title: "Trung tâm Vũ trụ", route: "/universe" },
        { id: "solar-system", title: "Hệ Mặt Trời 3D", route: "/universe/solar-system" },
        { id: "live-sky", title: "Bầu trời đêm", route: "/universe/live-sky" },
        { id: "observatory", title: "Đài quan sát", route: "/universe/observatory" },
        { id: "missions", title: "Nhiệm vụ không gian", route: "/universe/missions" },
        { id: "dsn", title: "Liên lạc không gian DSN", route: "/universe/dsn" },
        { id: "asteroids", title: "Tiểu hành tinh và sao chổi", route: "/universe/asteroids" },
        { id: "surfaces", title: "Bề mặt hành tinh", route: "/universe/surfaces" },
        { id: "exoplanets", title: "Ngoại hành tinh", route: "/universe/exoplanets" },
        { id: "earth", title: "Trái Đất từ không gian", route: "/universe/earth" },
        { id: "space-weather", title: "Thời tiết không gian", route: "/universe/space-weather" },
        { id: "timeline", title: "Dòng thời gian Vũ trụ", route: "/universe/timeline" },
        { id: "learning", title: "Phòng học thiên văn", route: "/universe/learning" },
        { id: "media", title: "Thư viện ảnh và video", route: "/universe/media" },
        { id: "universe-map", title: "Vũ trụ đa bước sóng", route: "/universe/universe-map" },
        { id: "tours", title: "Hành trình dẫn dắt", route: "/universe/tours" },
        { id: "planner", title: "Kế hoạch quan sát", route: "/universe/planner" },
        { id: "data-center", title: "Trung tâm dữ liệu và nguồn", route: "/universe/data-center" }
      ]
    },
    {
      id: "play-center",
      label: "HH Play",
      icon: "◆",
      accent: "#63eaff",
      route: "/play",
      items: [],
      pages: [
        { id: "today", title: "Hôm nay", route: "/play/today" },
        { id: "arcade", title: "Arcade Galaxy", route: "/play/arcade" },
        { id: "party", title: "Party Room", route: "/play/party" },
        { id: "watch", title: "Watch Party", route: "/play/watch" },
        { id: "story", title: "Story Universe", route: "/play/story" },
        { id: "escape", title: "Escape Room", route: "/play/escape" },
        { id: "rhythm", title: "Rhythm Arena", route: "/play/rhythm" },
        { id: "pet", title: "HH Virtual Pet", route: "/play/pet" },
        { id: "chill", title: "Chill Rooms", route: "/play/chill" },
        { id: "quiz", title: "Quiz Arena", route: "/play/quiz" }
      ]
    },
    {
      id: "eonwild-game",
      label: "Game · EonWild",
      icon: "EW",
      accent: "#76ed9c",
      route: "/game",
      items: [],
      pages: [
        { id: "world", title: "Thế giới sống", route: "/game/world", description: "Nhập vai một loài, tìm nước và thức ăn, trưởng thành, di cư, phòng vệ và tạo tổ." },
        { id: "species", title: "Eon Codex", route: "/game/species", description: "Tra cứu và chọn 49 loài đại diện từ Cổ sinh đến động vật hiện đại." },
        { id: "ecosystem", title: "Lưới sinh thái", route: "/game/ecosystem", description: "Mô phỏng mùa, sinh khối và quan hệ giữa tài nguyên, con mồi, thú săn mồi và phân hủy." },
        { id: "timeline", title: "Eon Atlas", route: "/game/timeline", description: "Khám phá các kỷ địa chất và phân biệt Era Realm khoa học với sandbox Eon Convergence." },
        { id: "expeditions", title: "Thám hiểm", route: "/game/expeditions", description: "Theo dõi các nhiệm vụ sinh tồn ngắn do biến động tự nhiên tạo ra." },
        { id: "lineage", title: "Dòng gene", route: "/game/lineage", description: "Theo dõi thế hệ, đặc tính di truyền, tổ và những khám phá được giữ qua nhiều vòng đời." },
        { id: "observer", title: "Observer & Replay", route: "/game/observer", description: "Quan sát Biomass Ledger, heatmap, dấu vết và phát lại hành trình local gần nhất." },
        { id: "network", title: "Multiplayer Readiness", route: "/game/network", description: "Kiểm tra các điều kiện bảo mật trước multiplayer; không hiển thị phòng hay người online giả." },
        { id: "settings", title: "Cài đặt EonWild", route: "/game/settings", description: "Chọn độ khó, seed, mật độ wildlife, âm thanh, chuyển động và chế độ hợp lưu thời đại." }
      ]
    },
    {
      id: "copyright",
      label: "Bản quyền",
      icon: "©",
      accent: "#f7c86a",
      route: "/copyright",
      items: []
    },
    { id: "insights", label: "Phân tích", icon: "↗", accent: "#ffbd69", route: "/analytics", items: ["analytics", "smart-search", "api-center", "developer-hub", "security-center", "status-page", "feature-flag-dashboard"] },
    { id: "admin", label: "Admin Panel", icon: "A", accent: "#ff5eaa", route: "/admin", items: ["admin-panel"], adminOnly: true },
    {
      id: "learn",
      label: "Học tập",
      icon: "◫",
      accent: "#9a86ff",
      route: "/learn",
      items: [],
      pages: [
        { id: "today", title: "Hôm nay", route: "/learn/today" },
        { id: "paths", title: "Lộ trình lớp 1–12", route: "/learn/paths" },
        { id: "subjects", title: "Môn học", route: "/learn/subjects" },
        { id: "practice", title: "Luyện tập", route: "/learn/practice" },
        { id: "assessments", title: "Kiểm tra", route: "/learn/assessments" },
        { id: "library", title: "Thư viện", route: "/learn/library" },
        { id: "progress", title: "Tiến độ", route: "/learn/progress" }
      ]
    },
    {
      id: "focus-room",
      label: "Phòng học tập trung",
      icon: "◎",
      accent: "#7de9f2",
      route: "/focus-room",
      items: [],
      pages: [
        { id: "workspace", title: "Bàn học tập trung", route: "/focus-room", description: "Kế hoạch ngày, nghi thức một chạm, Timer chính xác, việc học, nhật ký xao nhãng, 16 âm môi trường và thống kê từ phiên thật." }
      ]
    },
    { id: "study-together", label: "Học cùng nhau", icon: "◉", accent: "#71e8e2", route: "/learn/study-together", items: [] },
    { id: "mathcore", label: "MATHCORE AI", icon: "∑", accent: "#79e5e9", route: "/mathcore", items: [], pages: [
      { id: "tutor", title: "Trợ giảng toán từng bước", route: "/mathcore" },
      { id: "photo", title: "Sửa bài toán qua ảnh", route: "/mathcore/photo" },
      { id: "theory", title: "Kiến thức & công thức", route: "/mathcore/theory" },
      { id: "practice", title: "Luyện trắc nghiệm toán", route: "/mathcore/practice" },
      { id: "lab", title: "Hình học 3D & đồ thị", route: "/mathcore/lab" },
      { id: "casio", title: "Máy tính & mẹo Casio", route: "/mathcore/casio" },
      { id: "notebook", title: "Sổ tay toán học", route: "/mathcore/notebook" }
    ] },
    { id: "vietnam-law", label: "Pháp Luật Việt Nam", icon: "§", accent: "#67dbc1", route: "/vietnam-law", items: [], pages: [
      { id: "home", title: "Trang chủ pháp luật", route: "/vietnam-law" },
      { id: "library", title: "Kho văn bản pháp luật", route: "/vietnam-law/library" },
      { id: "articles", title: "Tra cứu điều, khoản, điểm", route: "/vietnam-law/articles" },
      { id: "fields", title: "Lĩnh vực pháp luật", route: "/vietnam-law/fields" },
      { id: "status", title: "Theo dõi hiệu lực", route: "/vietnam-law/status" },
      { id: "ask", title: "AI hỏi đáp pháp luật", route: "/vietnam-law/ask" },
      { id: "updates", title: "Cập nhật & nguồn", route: "/vietnam-law/updates" },
      { id: "saved", title: "Văn bản đã lưu", route: "/vietnam-law/saved" }
    ] },
    { id: "multiverse", label: "HH MULTIVERSE", icon: "◎", accent: "#76e2ed", route: "/multiverse", items: [], pages: [
      { id: "create", title: "Tạo thực tại", route: "/multiverse/create" },
      { id: "explore", title: "Khám phá vũ trụ", route: "/multiverse/explore" },
      { id: "library", title: "Vũ trụ của tôi", route: "/multiverse/my-universes" },
      { id: "gallery", title: "Phòng tranh đa vũ trụ", route: "/multiverse/gallery" },
      { id: "photos", title: "Ảnh chụp thực tế", route: "/multiverse/gallery?category=photo" },
      { id: "atlas", title: "Cosmic Atlas", route: "/multiverse/atlas" }
    ] },
    { id: "university", label: "Đại học & Cao đẳng", icon: "◫", accent: "#67dbc1", route: "/university", items: [], pages: [
      { id: "schools", title: "Trường & ngành", route: "/university" },
      { id: "scores", title: "Điểm chuẩn 2020–2026", route: "/university/scores" },
      { id: "saved", title: "Trường đã lưu", route: "/university/saved" },
      { id: "study", title: "Bàn học đại học", route: "/university/study" }
    ] },
    { id: "english", label: "HH English", icon: "E", accent: "#60e9f2", route: "/english", items: [] },
    { id: "japanese", label: "HH Japanese", icon: "日", accent: "#e75158", route: "/japanese", items: [] },
    { id: "chinese", label: "HH Chinese", icon: "中", accent: "#ffcf68", route: "/chinese", items: [] },
    {
      id: "phat-phap",
      label: "Phật Pháp",
      icon: "☸",
      accent: "#d4a017",
      route: "/phat-phap",
      items: [],
      pages: [
        { id: "today", title: "Hôm nay", route: "/phat-phap/today", icon: "灯" },
        { id: "beginner", title: "Lộ trình tu học", route: "/phat-phap/beginner", icon: "路" },
        { id: "situations", title: "Pháp học đời sống", route: "/phat-phap/situations", icon: "心" },
        { id: "encyclopedia", title: "Phật Pháp Toàn Thư", route: "/phat-phap/encyclopedia", icon: "藏" },
        { id: "teachings", title: "Giáo lý", route: "/phat-phap/teachings", icon: "法" },
        { id: "scriptures", title: "Canonical Reader", route: "/phat-phap/scriptures", icon: "經" },
        { id: "research", title: "Tìm kiếm học thuật", route: "/phat-phap/research", icon: "索" },
        { id: "scholar", title: "Scholar & OCR Lab", route: "/phat-phap/scholar", icon: "學" },
        { id: "glossary", title: "Từ điển Phật học", route: "/phat-phap/glossary", icon: "字" },
        { id: "map", title: "Bản đồ giáo pháp", route: "/phat-phap/map", icon: "圖" },
        { id: "provenance", title: "Editorial & Trust Center", route: "/phat-phap/provenance", icon: "證" },
        { id: "review", title: "Ôn giáo lý", route: "/phat-phap/review", icon: "習" },
        { id: "practice", title: "Thiền đường số", route: "/phat-phap/practice", icon: "禪" },
        { id: "rituals", title: "Nghi thức căn bản", route: "/phat-phap/rituals", icon: "礼" },
        { id: "chanting", title: "Phòng tụng niệm", route: "/phat-phap/chanting", icon: "誦" },
        { id: "audio", title: "Thư viện nghe", route: "/phat-phap/audio", icon: "聽" },
        { id: "schedule", title: "Lịch tu học", route: "/phat-phap/schedule", icon: "曆" },
        { id: "temple", title: "Trung tâm Phật sự Việt Nam", route: "/phat-phap/temple", icon: "寺" },
        { id: "vietnam", title: "Phật giáo Việt Nam", route: "/phat-phap/vietnam", icon: "越" },
        { id: "talks", title: "Pháp thoại Observatory", route: "/phat-phap/talks", icon: "聽" },
        { id: "request", title: "Thỉnh kinh", route: "/phat-phap/request", icon: "請" },
        { id: "circles", title: "Nhóm đọc riêng tư", route: "/phat-phap/circles", icon: "眾" },
        { id: "qna", title: "HH Phật học có nguồn", route: "/phat-phap/qna", icon: "問" },
        { id: "journal", title: "Nhật ký mã hóa", route: "/phat-phap/journal", icon: "記" },
        { id: "profile", title: "Hồ sơ tu học", route: "/phat-phap/profile", icon: "行" },
        { id: "accessibility", title: "Trợ năng", route: "/phat-phap/accessibility", icon: "輔" },
        { id: "data-control", title: "Tủ dữ liệu", route: "/phat-phap/data-control", icon: "庫" }
      ]
    },
    { id: "all-game", label: "All Game", icon: "▦", accent: "#96eaff", route: "/all-game", items: [], get pages() { return [
      { id: "snake", title: "Neon Snake", route: "/all-game/snake" },
      { id: "breakout", title: "Prism Breaker", route: "/all-game/breakout" },
      { id: "star-guard", title: "Star Guard", route: "/all-game/star-guard" },
      { id: "merge", title: "Neon Merge", route: "/all-game/merge" },
      { id: "mines", title: "Crystal Mines", route: "/all-game/mines" },
      { id: "memory", title: "Memory Constellation", route: "/all-game/memory" },
      { id: "block-drop", title: "Block Drop", route: "/all-game/block-drop" },
      { id: "crate-lab", title: "Crate Lab", route: "/all-game/crate-lab" },
      { id: "orbit-runner", title: "Orbit Runner", route: "/all-game/orbit-runner" },
      ...[...(window.HHAllGameCatalog || []), ...(window.HHAllGameAtlasCatalog || [])].map(game => ({ id: game.id, title: game.title, route: game.route }))
    ]; } },
    { id: "patin", label: "Patin", icon: "🛼", accent: "#63ead5", route: "/patin", items: [], pages: [
      { id: "home", title: "Trung tâm Patin", route: "/patin" },
      { id: "skills", title: "Thư viện kỹ năng", route: "/patin/skills" },
      { id: "disciplines", title: "Bộ môn Patin", route: "/patin/disciplines" },
      { id: "speed", title: "Speed · Patin tốc độ", route: "/patin/speed" },
      { id: "slide", title: "Slide · Patin trượt ngang", route: "/patin/slide" },
      { id: "slalom", title: "Slalom · Patin luồn cọc", route: "/patin/slalom" },
      { id: "videos", title: "Video học Patin", route: "/patin/videos" },
      { id: "map", title: "Bản đồ nền tảng Patin", route: "/patin/map" },
      { id: "competition", title: "Tra cứu kỹ thuật thi đấu Patin", route: "/patin/competition" },
      { id: "routine", title: "Tổ hợp & chuẩn bị Patin", route: "/patin/routine" },
      { id: "studio", title: "Minh họa Patin", route: "/patin/studio" },
      { id: "path", title: "Lộ trình Patin", route: "/patin/path" },
      { id: "gear", title: "Giày & an toàn", route: "/patin/gear" },
      { id: "journal", title: "Nhật ký tập Patin", route: "/patin/journal" },
      { id: "resources", title: "Tra cứu Patin", route: "/patin/resources" }
    ] },
    { id: "rubik", label: "Giải Rubik", icon: "▦", accent: "#78e3c0", route: "/rubik", items: [], pages: [
      { id: "hoc", title: "Bắt đầu học", route: "/rubik/hoc" },
      { id: "cong-thuc", title: "Thư viện công thức", route: "/rubik/cong-thuc" },
      { id: "mo-phong", title: "Rubik 3D", route: "/rubik/mo-phong" },
      { id: "giai-khoi", title: "Giải khối của tôi", route: "/rubik/giai-khoi" },
      { id: "luyen-tap", title: "Luyện tập", route: "/rubik/luyen-tap" },
      { id: "dong-ho", title: "Đồng hồ", route: "/rubik/dong-ho" },
      { id: "tien-trinh", title: "Tiến trình", route: "/rubik/tien-trinh" }
    ] },
    { id: "fortune", label: "Xem bói", icon: "☾", accent: "#a983ff", route: "/fortune", items: [] },
    {
      id: "system",
      label: "Hệ thống",
      icon: "⚙",
      accent: "#68dda8",
      route: "/system",
      pages: [{ id: "system-center", title: "Trung tâm Hệ thống", route: "/system" }],
      items: ["app-launcher", "widgets-engine", "marketplace", "mobile-pwa", "modern-ui-kit", "cookie-consent-manager", "data-export-import"]
    },
    { id: "support", label: "Ủng hộ nhà phát triển", icon: "♥", accent: "#ff6fae", route: "/support", items: [] }
  ];
  const navigationSections = [
    { id: "galaxy-workspace", label: "HH Galaxy", icon: "✧", accent: "#bd83ff", accentSecondary: "#56deeb", groupIds: ["hh-galaxy"] },
    {
      id: "ai-creative",
      label: "AI & Sáng tạo",
      icon: "✦",
      accent: "#ff66d9",
      accentSecondary: "#9a78ff",
      groupIds: ["chat-ai", "create", "draw", "music-ai", "comic-motion", "media-design", "graphic-design"]
    },
    {
      id: "web-community",
      label: "Web & Cộng đồng",
      icon: "◎",
      accent: "#55eaff",
      accentSecondary: "#4988ff",
      groupIds: ["google", "youtube-main", "discord", "communication", "remote"]
    },
    {
      id: "entertainment",
      label: "Giải trí & Nội dung",
      icon: "▶",
      accent: "#ff6f82",
      accentSecondary: "#ffc65c",
      groupIds: ["cosmic-observatory", "play-center", "all-game", "rubik", "multiverse", "eonwild-game", "comic-reader", "cinema", "music-library", "patin", "fortune"]
    },
    {
      id: "work-tech",
      label: "Công việc & Công nghệ",
      icon: "⌘",
      accent: "#54e7ad",
      accentSecondary: "#4fddff",
      groupIds: ["work", "davinci-resolve", "dev", "all-tools", "insights", "copyright"]
    },
    {
      id: "learning",
      label: "Học tập & Ngôn ngữ",
      icon: "◫",
      accent: "#ffd66b",
      accentSecondary: "#a87cff",
      groupIds: ["learn", "mathcore", "focus-room", "study-together", "english", "japanese", "chinese", "phat-phap"]
    },
    {
      id: "vietnam-law-hub", label: "Pháp Luật Việt Nam", icon: "§", accent: "#67dbc1", accentSecondary: "#699cff", groupIds: ["vietnam-law"]
    },
    {
      id: "higher-education",
      label: "Đại học & Cao đẳng",
      icon: "◫",
      accent: "#67dbc1",
      accentSecondary: "#699cff",
      groupIds: ["university"]
    },
    {
      id: "system-admin",
      label: "Quản trị & Hệ thống",
      icon: "⚙",
      accent: "#c8f7ff",
      accentSecondary: "#5ce2bd",
      groupIds: ["admin", "system", "support"]
    }
  ];
  const sidebarSearchAliases = Object.freeze({
    multiverse: "glitchverse hh multiverse thực tại vũ trụ giả định giả tưởng what if reality internet mô phỏng timeline butterfly nhân vật phân nhánh gemini",
    mathcore: "mathcore ai toán học trợ giảng gợi ý công thức đại số giải tích hình học3d đồ thị trắc nghiệm sửa bài qua ảnh casio máy tính sổ tay",
    "chat-ai": "ai trợ lý hỏi đáp nghiên cứu viết code ảnh pdf intelligence",
    create: "sáng tạo nội dung ảnh video chiến dịch creator creative",
    draw: "vẽ tranh ảnh canvas brush bút màu silk",
    "music-ai": "nhạc âm thanh audio beat midi phối khí",
    "comic-motion": "truyện tranh animation chuyển động comic",
    "media-design": "ảnh video audio tài liệu thiết kế media design",
    "graphic-design": "đồ họa vector logo typography mockup thiết kế ảnh",
    google: "tìm kiếm web ảnh tin tức tài liệu search",
    "youtube-main": "video xem clip player playlist",
    discord: "cộng đồng server room kênh bot chat",
    communication: "giao tiếp nhắn tin messenger call cộng đồng",
    remote: "điều khiển từ xa chia sẻ màn hình điện thoại máy tính webrtc",
    "comic-reader": "đọc truyện sách manga comic",
    cinema: "phim điện ảnh movie video",
    "music-library": "nhạc nghe audio playlist",
    "play-center": "hh play game arcade trò chơi party room watch party truyện tương tác escape rhythm karaoke pet chill quiz giải trí nhiều người",
    "cosmic-observatory": "vũ trụ hh universe thiên văn nasa jpl hệ mặt trời hành tinh bầu trời sao đài quan sát dsn bề mặt dòng thời gian phòng học tiểu hành tinh ngoại hành tinh asteroid exoplanet solar system observatory",
    "eonwild-game": "game eonwild động vật muôn loài khủng long sinh tồn thế giới mở cổ sinh trung sinh tân sinh hiện đại không con người ecology survival",
    "all-game": "all game arcade chiến thuật phòng thủ rts cờ vua cờ vây pinball drift mô tô lập trình drone factory nhà máy hành động niệm lực 2d snake rắn phá gạch breakout bắn tàu ghép số 2048 dò mìn mines lật thẻ trí nhớ xếp khối đẩy thùng sokoban platformer runner trò chơi",
    patin: "patin trượt inline roller skating rollerblade quad giày bảo hộ phanh rẽ slalom freestyle fitness speed slide double push soul acid magic parallel ufo nelson crazy luồn cọc nhật ký tập video tua chậm lặp a b học trực quan performance arena thi đấu matrix classic battle bản đồ tổ hợp checklist",
    rubik: "giải rubik rubix rubic cube 3x3 2x2 speedcubing F2L OLL PLL CFOP Roux ZZ xếp khối đồng hồ công thức puzzle mô phỏng 3D",
    fortune: "xem bói tarot tử vi chiêm tinh kinh dịch",
    work: "công việc dự án task ghi chú lịch",
    "davinci-resolve": "tool công cụ video media batch youtube facebook tiktok",
    dev: "lập trình code api git database developer",
    "all-tools": "all tool all tools bộ công cụ độc lập json regex hash base64 uuid pomodoro kanban ghi chú ocr qr search settings browser workspace",
    insights: "phân tích analytics báo cáo dữ liệu",
    copyright: "bản quyền giấy phép license attribution",
    learn: "học tập trường học bài luyện kiến thức",
    "focus-room": "phòng học tập trung focus pomodoro đồng hồ nhiệm vụ todo kế hoạch mục tiêu nghi thức nhật ký xao nhãng csv wake lock phím tắt ghi chú âm thanh mưa nhiễu nâu quán cà phê deep work lofi piano không gian thư giãn lifeat",
    "study-together": "học cùng nhau học nhóm phòng học chung livekit mic camera cam share màn hình chat meet zoom discord lời mời khách mã qr đồng hồ tập trung bảng trắng whiteboard bình chọn poll phân công tổng kết nghỉ thảo luận",
    english: "tiếng anh english ngoại ngữ",
    japanese: "tiếng nhật japanese jlpt kanji",
    chinese: "tiếng trung chinese hsk hanzi pinyin",
    "phat-phap": "phật pháp phat phap giáo lý kinh điển canonical reader scholar ocr facsimile work version segment tìm kiếm học thuật study lab từ điển pali sanskrit hán việt thiền tụng niệm nghi thức bản đồ giáo pháp chùa phật giáo việt nam pháp thoại thỉnh kinh tu học đời sống kiểm chứng nguồn lịch thời khóa hồ sơ tu học nhóm đọc riêng tư trợ năng ôn giáo lý thư viện nghe tủ dữ liệu sao lưu khôi phục",
    admin: "quản trị admin điều hành",
    system: "hệ thống cài đặt pwa trạng thái",
    support: "ủng hộ donate nhà phát triển payos vietqr"
  });
  const sidebarIconPaths = Object.freeze({
    home: '<path d="M3.5 11.2 12 4l8.5 7.2"/><path d="M5.5 10.2V20h13v-9.8M9.5 20v-5.5h5V20"/>',
    sparkles: '<path d="m12 2 1.5 4.5L18 8l-4.5 1.5L12 14l-1.5-4.5L6 8l4.5-1.5L12 2Z"/><path d="m19 14 .8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8L19 14ZM5 13l.7 2.3L8 16l-2.3.7L5 19l-.7-2.3L2 16l2.3-.7L5 13Z"/>',
    orbit: '<circle cx="12" cy="12" r="3.2"/><ellipse cx="12" cy="12" rx="10" ry="5.2"/><path d="M7.2 3.8c4.8 1.1 8.9 5.2 10 10M6.8 20.2c-1.8-3.1-1.2-7.8 1.5-11"/><circle class="sidebar-icon-fill" cx="20.5" cy="11" r="1.3"/>',
    play: '<circle cx="12" cy="12" r="9.5"/><path class="sidebar-icon-fill" d="m10 8 6 4-6 4V8Z"/>',
    cpu: '<rect x="6" y="6" width="12" height="12" rx="3"/><rect x="9.3" y="9.3" width="5.4" height="5.4" rx="1"/><path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4"/>',
    book: '<path d="M3.5 5.5c3.2-.8 5.8-.2 8.5 1.7v12c-2.7-1.9-5.3-2.5-8.5-1.7v-12Z"/><path d="M20.5 5.5c-3.2-.8-5.8-.2-8.5 1.7v12c2.7-1.9 5.3-2.5 8.5-1.7v-12Z"/>',
    shield: '<path d="M12 2.5 20 6v5.4c0 5.1-3.2 8.7-8 10.1-4.8-1.4-8-5-8-10.1V6l8-3.5Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/>',
    bot: '<rect x="4" y="7" width="16" height="12" rx="4"/><path d="M12 3v4M8 13h.01M16 13h.01M8 17h8"/><circle class="sidebar-icon-fill" cx="12" cy="3" r="1.3"/>',
    wand: '<path d="m4 20 10.8-10.8M12.8 7.2l4 4M18.5 2l.7 2.3 2.3.7-2.3.7-.7 2.3-.7-2.3-2.3-.7 2.3-.7.7-2.3ZM7 3l.5 1.5L9 5l-1.5.5L7 7l-.5-1.5L5 5l1.5-.5L7 3Z"/>',
    brush: '<path d="M14.5 4.2 19.8 9.5 11 18.3 5.7 13l8.8-8.8Z"/><path d="M5.7 13c-2.7.5-3.8 2.4-3.5 5.5 2.9.3 4.9-.8 5.5-3.5"/>',
    music: '<path d="M9 18V5l10-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/><path d="M9 9l10-2"/>',
    panels: '<rect x="3" y="4" width="8" height="7" rx="1.5"/><rect x="13" y="4" width="8" height="7" rx="1.5"/><rect x="3" y="13" width="18" height="7" rx="1.5"/><path d="m15.5 15.5 3 1.8-3 1.7v-3.5Z"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m4.5 17 5-5 3.5 3 2.3-2.3 4.2 4.3"/>',
    pen: '<path d="m4 20 4.5-1 10-10-3.5-3.5-10 10L4 20Z"/><path d="m13.8 6.7 3.5 3.5M4.8 15.7l3.5 3.5M17 3.5l3.5 3.5"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
    video: '<rect x="3" y="5" width="18" height="14" rx="4"/><path class="sidebar-icon-fill" d="m10 9 5 3-5 3V9Z"/>',
    messages: '<path d="M4 4.5h12a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H9l-5 4v-15Z"/><path d="M8 9h7M8 12h4"/>',
    send: '<path d="m3 11 18-8-7.5 18-2.2-7.8L3 11Z"/><path d="m11.3 13.2 5.3-5.3"/>',
    monitor: '<rect x="2.5" y="4" width="19" height="13" rx="2.5"/><path d="M8 21h8M12 17v4M7 10h10m-3-3 3 3-3 3"/>',
    reader: '<path d="M4 4.5h7a3 3 0 0 1 3 3V20a3 3 0 0 0-3-3H4V4.5Z"/><path d="M20 4.5h-3a3 3 0 0 0-3 3V20a3 3 0 0 1 3-3h3V4.5Z"/>',
    clapper: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M3 8h18l-2-5H5L3 8Zm4-5 2 5m4-5 2 5"/><path class="sidebar-icon-fill" d="m10 12 5 2.5-5 2.5v-5Z"/>',
    headphones: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13" width="4" height="7" rx="2"/><rect x="17" y="13" width="4" height="7" rx="2"/>',
    moon: '<path d="M19.5 15.5A8.5 8.5 0 1 1 8.5 4.2a7 7 0 0 0 11 11.3Z"/><path d="m18 4 .5 1.5L20 6l-1.5.5L18 8l-.5-1.5L16 6l1.5-.5L18 4Z"/>',
    gamepad: '<path d="M7.2 8h9.6a4.5 4.5 0 0 1 4.2 6.1l-1.5 4a2.4 2.4 0 0 1-3.9.9l-2-2h-3.2l-2 2a2.4 2.4 0 0 1-3.9-.9l-1.5-4A4.5 4.5 0 0 1 7.2 8Z"/><path d="M8 11v4m-2-2h4m5.5-1.5h.01M18 14h.01"/><path d="M9 8V5h6v3"/>',
    paw: '<ellipse cx="12" cy="15.7" rx="5.2" ry="4.2"/><circle cx="5.8" cy="11.3" r="2.1"/><circle cx="9.2" cy="6.9" r="2.1"/><circle cx="14.8" cy="6.9" r="2.1"/><circle cx="18.2" cy="11.3" r="2.1"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8 7V4h8v3M3 12h18M10 12v2h4v-2"/>',
    sliders: '<path d="M4 6h10M18 6h2M4 12h3m4 0h9M4 18h8m4 0h4"/><circle cx="16" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="14" cy="18" r="2"/>',
    code: '<path d="m8 8-4 4 4 4m8-8 4 4-4 4m-2-11-4 14"/>',
    chart: '<path d="M4 20V10m6 10V4m6 16v-7m4 7H2"/><path d="m4 8 6-5 6 7 4-4"/>',
    copyright: '<circle cx="12" cy="12" r="9.5"/><path d="M15.5 9.2a4.2 4.2 0 1 0 0 5.6"/>',
    graduation: '<path d="m2.5 9 9.5-5 9.5 5-9.5 5-9.5-5Z"/><path d="M6 11.2V16c3.5 2.8 8.5 2.8 12 0v-4.8M21.5 9v6"/>',
    crown: '<path d="m3 7 4.5 4L12 4l4.5 7L21 7l-2 12H5L3 7Z"/><path d="M6 16h12"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.8 1.8 0 0 0 .4 2l.1.1-2.8 2.8-.1-.1a1.8 1.8 0 0 0-2-.4 1.8 1.8 0 0 0-1.1 1.7V21h-4v-.1A1.8 1.8 0 0 0 8.8 19a1.8 1.8 0 0 0-2 .4l-.1.1-2.8-2.8.1-.1a1.8 1.8 0 0 0 .4-2A1.8 1.8 0 0 0 2.7 13H2.5V9h.2a1.8 1.8 0 0 0 1.7-1.1 1.8 1.8 0 0 0-.4-2l-.1-.1L6.7 3l.1.1a1.8 1.8 0 0 0 2 .4A1.8 1.8 0 0 0 9.9 2H14a1.8 1.8 0 0 0 1.1 1.5 1.8 1.8 0 0 0 2-.4l.1-.1L20 5.8l-.1.1a1.8 1.8 0 0 0-.4 2A1.8 1.8 0 0 0 21.2 9h.3v4h-.3a1.8 1.8 0 0 0-1.8 2Z"/>',
    heart: '<path d="M20.8 5.8a5.2 5.2 0 0 0-7.4 0L12 7.2l-1.4-1.4a5.2 5.2 0 0 0-7.4 7.4L12 22l8.8-8.8a5.2 5.2 0 0 0 0-7.4Z"/>',
    english: '<rect x="3" y="4" width="18" height="16" rx="5"/><text class="sidebar-icon-label" x="12" y="15">EN</text>',
    japanese: '<rect x="3" y="4" width="18" height="16" rx="5"/><text class="sidebar-icon-label sidebar-icon-label--cjk" x="12" y="15">日</text>',
    chinese: '<rect x="3" y="4" width="18" height="16" rx="5"/><text class="sidebar-icon-label sidebar-icon-label--cjk" x="12" y="15">中</text>',
    dharma: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.7"/><path d="M12 3v6m0 6v6M3 12h6m6 0h6M5.6 5.6l4.2 4.2m4.4 4.4 4.2 4.2m0-12.8-4.2 4.2m-4.4 4.4-4.2 4.2"/>',
    timer: '<circle cx="12" cy="13" r="8.5"/><path d="M9 2h6M12 5v2m0 6 3.5-2.5M18.5 6.5l1.5-1.5"/><circle class="sidebar-icon-fill" cx="12" cy="13" r="1.3"/>',
    cube: '<path d="m12 2.5 8.5 4.8v9.4L12 21.5l-8.5-4.8V7.3L12 2.5Zm-8.5 4.8 8.5 4.8 8.5-4.8M12 12.1v9.4M7.75 4.9l8.5 4.8v9.4m-8.5 0V9.7l8.5-4.8M3.5 12l8.5 4.8 8.5-4.8"/>'
  });
  const sidebarIconNames = Object.freeze({
    multiverse: "orbit", "hh-multiverse": "orbit", rubik: "cube",
    home: "home", search: "search", "ai-creative": "sparkles", "web-community": "orbit", entertainment: "play", "work-tech": "cpu", learning: "book", "system-admin": "shield",
    "chat-ai": "bot", create: "wand", draw: "brush", "music-ai": "music", "comic-motion": "panels", "media-design": "image", "graphic-design": "pen",
    google: "search", "youtube-main": "video", discord: "messages", communication: "send", remote: "monitor", "cosmic-observatory": "orbit", "play-center": "gamepad", "eonwild-game": "paw", "comic-reader": "reader", cinema: "clapper", "music-library": "headphones", patin: "orbit", fortune: "moon",
    work: "briefcase", "davinci-resolve": "sliders", dev: "code", insights: "chart", copyright: "copyright", learn: "graduation", mathcore: "graduation", "focus-room": "timer", "study-together": "messages", english: "english", japanese: "japanese", chinese: "chinese", "phat-phap": "dharma",
    "vietnam-law": "book", "vietnam-law-hub": "book", university: "graduation", "higher-education": "graduation", admin: "crown", system: "settings", support: "heart"
  });
  const sidebarIconMarkup = (id) => `<svg class="app-sidebar__svg-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">${sidebarIconPaths[sidebarIconNames[id] || "sparkles"]}</svg>`;
  const normalizeSidebarSearch = (value = "") => String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const navigationGroupById = (id) => groups.find((group) => group.id === id);
  const navigationItemMatchesRoute = (item, route) => {
    const path = String(route || "").split("?")[0];
    if (!item) return false;
    if (item.id === "hh-galaxy") return window.HHCoreGateway?.isGalaxyRoute?.(route) === true;
    const matches = (candidate) => path === candidate.route || path.startsWith(`${candidate.route}/`);
    // A dedicated child workspace wins over its legacy parent, including invite links.
    return matches(item) && !groups.some((other) => other.route.length > item.route.length && matches(other));
  };
  const visibleNavigationSections = () => navigationSections.map((section) => ({
    ...section,
    items: section.groupIds.map(navigationGroupById).filter((item) => item && (!item.adminOnly || isCurrentUserAdmin()))
  })).filter((section) => section.items.length);
  const navigationSectionForRoute = (route) => visibleNavigationSections().find((section) => section.items.some((item) => navigationItemMatchesRoute(item, route)))
    || ((route === "/settings" || route.startsWith("/settings/")) ? visibleNavigationSections().find((section) => section.id === "system-admin") : null);
  const navigationItemForRoute = (route) => visibleNavigationSections().flatMap((section) => section.items).find((item) => item.route === route);
  const navigationItemForAnyRoute = (route) => visibleNavigationSections().flatMap((section) => section.items).find((item) => navigationItemMatchesRoute(item, route));
  const sidebarAccountScope = () => {
    const user = readCurrentAuthUser?.() || {};
    return String(user.id || user._id || user.email || "guest").toLowerCase().replace(/[^a-z0-9@._-]/g, "-").slice(0, 96) || "guest";
  };
  const sidebarStorageKey = (name) => `hh.sidebar.${name}:${sidebarAccountScope()}`;
  const readStoredArray = (key) => {
    try { const value = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(value) ? value : []; } catch { return []; }
  };
  const readSidebarPins = () => {
    const key = sidebarStorageKey("pins.v2");
    let pins = readStoredArray(key);
    if (!pins.length && !localStorage.getItem(key)) {
      try {
        const legacySettings = JSON.parse(localStorage.getItem("hh.settings-studio.v1") || "null")?.settings || {};
        pins = Array.isArray(legacySettings.layout?.pinnedRoutes) ? legacySettings.layout.pinnedRoutes : [];
      } catch {}
    }
    return [...new Set(pins)].filter((route) => navigationItemForRoute(route)).slice(0, 5);
  };
  const saveSidebarPins = (pins) => localStorage.setItem(sidebarStorageKey("pins.v2"), JSON.stringify([...new Set(pins)].filter((route) => navigationItemForRoute(route)).slice(0, 5)));
  const readSidebarRecent = () => readStoredArray(sidebarStorageKey("recent.v1")).filter((route) => navigationItemForRoute(route)).slice(0, 8);
  const rememberSidebarRoute = (route) => {
    const item = navigationItemForAnyRoute(route);
    if (!item) return;
    const recent = readSidebarRecent();
    localStorage.setItem(sidebarStorageKey("recent.v1"), JSON.stringify([item.route, ...recent.filter((entry) => entry !== item.route)].slice(0, 8)));
  };
  const readSidebarFavorites = () => readStoredArray(sidebarStorageKey("favorites.v1")).filter((route) => navigationItemForRoute(route));
  const saveSidebarFavorites = (routes) => localStorage.setItem(sidebarStorageKey("favorites.v1"), JSON.stringify([...new Set(routes)].filter((route) => navigationItemForRoute(route))));
  const platformHomeViewKey = () => `hh.platform.home.view.v1:${sidebarAccountScope()}`;
  const readPlatformHomeView = () => {
    try {
      const value = JSON.parse(localStorage.getItem(platformHomeViewKey()) || "null");
      return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    } catch { return {}; }
  };
  const savePlatformHomeView = (value = {}) => {
    const query = typeof value.query === "string" ? value.query.slice(0, 120) : "";
    const section = typeof value.section === "string" ? value.section.slice(0, 80) : "all";
    const capability = typeof value.capability === "string" ? value.capability.slice(0, 24) : "all";
    localStorage.setItem(platformHomeViewKey(), JSON.stringify({ version: 1, query, section, capability, favoritesOnly: value.favoritesOnly === true, motionPaused: value.motionPaused === true }));
  };
  const readHiddenSidebarRoutes = () => readStoredArray(sidebarStorageKey("hidden.v1")).filter((route) => navigationItemForRoute(route));
  const saveHiddenSidebarRoutes = (routes) => localStorage.setItem(sidebarStorageKey("hidden.v1"), JSON.stringify([...new Set(routes)].filter((route) => navigationItemForRoute(route))));
  const readSidebarItemOrder = () => {
    try { const value = JSON.parse(localStorage.getItem(sidebarStorageKey("item-order.v1")) || "{}"); return value && typeof value === "object" && !Array.isArray(value) ? value : {}; } catch { return {}; }
  };
  const orderedSidebarItems = (section) => {
    const order = readSidebarItemOrder()[section.id] || [];
    return [...section.items].sort((left, right) => {
      const leftIndex = order.indexOf(left.route), rightIndex = order.indexOf(right.route);
      return (leftIndex < 0 ? Number.MAX_SAFE_INTEGER : leftIndex) - (rightIndex < 0 ? Number.MAX_SAFE_INTEGER : rightIndex);
    });
  };
  const saveSidebarItemOrder = (sectionId, routes) => {
    const state = readSidebarItemOrder();
    state[sectionId] = routes;
    localStorage.setItem(sidebarStorageKey("item-order.v1"), JSON.stringify(state));
  };
  let pinnedSectionCollapsed = localStorage.getItem(sidebarStorageKey("pins-collapsed.v1")) === "true";
  const readSidebarSectionOrder = () => {
    const validIds = navigationSections.map((section) => section.id);
    const storedOrder = readStoredArray(sidebarStorageKey("section-order.v1")).filter((id) => validIds.includes(id));
    return [...storedOrder, ...validIds.filter((id) => !storedOrder.includes(id))];
  };
  const saveSidebarSectionOrder = (order) => localStorage.setItem(sidebarStorageKey("section-order.v1"), JSON.stringify(order));
  const orderedNavigationSections = () => {
    const sections = visibleNavigationSections();
    const order = readSidebarSectionOrder();
    return [...sections].sort((left, right) => order.indexOf(left.id) - order.indexOf(right.id));
  };
  let openNavigationSection = localStorage.getItem(sidebarStorageKey("open-section.v2")) || "ai-creative";
  const readExpandedNavigationSections = () => readStoredArray(sidebarStorageKey("expanded-sections.v1")).filter((id) => navigationSections.some((section) => section.id === id));
  let expandedNavigationSections = new Set(readExpandedNavigationSections());
  if (!expandedNavigationSections.size && openNavigationSection) expandedNavigationSections.add(openNavigationSection);
  let navigationRouteSnapshot = "";
  const saveExpandedNavigationSections = (sectionIds, primarySectionId = "") => {
    const visibleIds = new Set(visibleNavigationSections().map((section) => section.id));
    const validIds = [...new Set(sectionIds)].filter((id) => visibleIds.has(id));
    expandedNavigationSections = new Set(validIds);
    openNavigationSection = validIds.includes(primarySectionId) ? primarySectionId : validIds[0] || "";
    localStorage.setItem(sidebarStorageKey("expanded-sections.v1"), JSON.stringify(validIds));
    if (openNavigationSection) localStorage.setItem(sidebarStorageKey("open-section.v2"), openNavigationSection);
    else localStorage.removeItem(sidebarStorageKey("open-section.v2"));
  };
  const saveOpenNavigationSection = (sectionId) => saveExpandedNavigationSections(sectionId ? [sectionId] : [], sectionId);
  const graphicDesignPages = groups.find((group) => group.id === "graphic-design")?.pages || [];
  let activeRoute = "";
  let renderedRoute = "";
  let routeTransition = null;
  let routeTransitionRequest = 0;
  let galaxyEngineCleanup = null;
  const cleanupGalaxyEngineTakeover = () => {
    const cleanup = galaxyEngineCleanup;
    galaxyEngineCleanup = null;
    if (typeof cleanup !== "function") return;
    try { cleanup(); } catch { /* A detached feature host must not block routing. */ }
  };
  const moduleList = () => Array.isArray(window.HH_PLATFORM_MODULES) ? window.HH_PLATFORM_MODULES : [];
  const moduleById = (id) => moduleList().find((item) => item.id === id);
  const routeForModule = (id) => {
    if (id === "admin-panel") return "/admin";
    if (id === "user-dashboard") return "/settings/account/profile";
    if (id === "security-center") return "/settings/account/security";
    const group = groups.find((item) => item.items.includes(id) || item.legacyItems?.includes(id) || item.studioItems?.some((tool) => tool.id === id));
    return `${group?.route || "/tools"}/${id}`;
  };
  const homeNavigationCatalog = () => orderedNavigationSections().map((section) => ({
    id: section.id,
    label: section.label,
    icon: section.icon,
    accent: section.accent,
    accentSecondary: section.accentSecondary,
    items: section.items.map((group) => ({
      id: group.id,
      label: group.label,
      icon: group.icon,
      accent: group.accent,
      route: group.route,
      keywords: sidebarSearchAliases[group.id] || "",
      features: [
        ...(group.pages || []).map((item) => ({
          id: item.id,
          title: item.title || item.label || item.id,
          description: item.description || "",
          category: item.group || item.section || "Trong workspace",
          route: item.route || `${group.route}/${item.id}`
        })),
        ...(group.studioItems || []).map((item) => ({
          id: item.id,
          title: item.title || item.label || item.id,
          description: item.description || "",
          category: item.group || item.section || "Trong workspace",
          route: item.route || `${group.route}/${item.id}`
        })),
        ...(group.items || []).map((id) => {
          const item = moduleById(id);
          return {
            id,
            title: item?.title || item?.name || String(id).replaceAll("-", " "),
            description: item?.description || "",
            category: item?.category || item?.group || "Công cụ tích hợp",
            route: routeForModule(id)
          };
        }),
        ...(group.legacyItems || []).map((id) => {
          const item = moduleById(id);
          return {
            id,
            title: item?.title || item?.name || String(id).replaceAll("-", " "),
            description: item?.description || "",
            category: item?.category || item?.group || "Công cụ tích hợp",
            route: routeForModule(id)
          };
        })
      ]
    }))
  }));
  window.HHNavigationCatalog = Object.freeze({ version: 1, getSections: homeNavigationCatalog });
  const userName = () => {
    try { return JSON.parse(localStorage.getItem("hh-auth-user") || "{}").name || "Tài khoản"; } catch { return "Tài khoản"; }
  };
  const isUnlocked = () => localShellPreview || document.body.classList.contains("auth-unlocked");
  const releaseAuthInteractionLocks = () => {
    if (!isUnlocked()) return;
    const gate = byId("authGate");
    if (gate) {
      gate.hidden = true;
      gate.inert = true;
      gate.setAttribute("aria-hidden", "true");
      gate.style.pointerEvents = "none";
    }
    document.querySelectorAll(".auth-transition-runtime, .hcp-portal-transition").forEach((overlay) => {
      overlay.classList.remove("is-active", "is-playing");
      overlay.setAttribute("aria-hidden", "true");
      overlay.style.pointerEvents = "none";
    });
    document.body.classList.remove("auth-panel-open", "app-route-changing");
    window.HHAuthCreativeUniverse?.destroy?.();
    window.HHNeonGateway?.destroy?.();
  };
  let shellRevealFrame = 0;
  const setShellVisibility = () => {
    const unlocked = isUnlocked();
    if (localShellPreview) {
      document.body.classList.add("auth-unlocked");
      document.body.classList.remove("auth-locked");
    }
    if (unlocked && legacyMain) legacyMain.hidden = true;
    shell.hidden = !unlocked;
    shell.inert = !unlocked;
    shell.setAttribute("aria-hidden", String(!unlocked));
    document.body.classList.toggle("app-shell-enabled", unlocked);
    if (!unlocked) {
      const gate = byId("authGate");
      if (gate) {
        gate.hidden = false;
        gate.inert = false;
        gate.setAttribute("aria-hidden", "false");
        gate.style.pointerEvents = "";
      }
      cancelAnimationFrame(shellRevealFrame);
      return;
    }
    releaseAuthInteractionLocks();
    if (renderedRoute) {
      requestAnimationFrame(renderRouteWithTransition);
      return;
    }
    cancelAnimationFrame(shellRevealFrame);
    shellRevealFrame = requestAnimationFrame(() => {
      shellRevealFrame = requestAnimationFrame(renderRouteWithTransition);
    });
  };
  const setUser = () => {
    const name = userName();
    const initials = name.split(/\s+/).filter(Boolean).slice(-2).map((part) => part[0]).join("").toUpperCase() || "HH";
    const values = {
      shellUserName: name,
      shellUserInitials: initials,
      shellMenuName: name,
      shellMenuInitials: initials,
      dashboardGreeting: `Chào mừng trở lại, ${name}`
    };
    Object.entries(values).forEach(([id, value]) => {
      const target = byId(id);
      if (target) target.textContent = value;
    });
  };
  const renderNavigation = () => {
    const route = activeRoute || routeFromHash();
    if (route !== navigationRouteSnapshot) {
      navigationRouteSnapshot = route;
    }
    const hiddenRoutes = readHiddenSidebarRoutes();
    const validSections = orderedNavigationSections().map((section) => ({
      ...section,
      items: orderedSidebarItems(section).filter((item) => !hiddenRoutes.includes(item.route) || navigationItemMatchesRoute(item, route))
    }));
    if (openNavigationSection && !validSections.some((section) => section.id === openNavigationSection)) saveOpenNavigationSection(validSections[0]?.id || "");
    const pinnedRoutes = readSidebarPins().filter((itemRoute) => !hiddenRoutes.includes(itemRoute));
    const favoriteRoutes = readSidebarFavorites();
    const itemMarkup = (item, { pinned = false, compact = false, flyout = false, sectionId = "" } = {}) => {
      const isActive = navigationItemMatchesRoute(item, route);
      const isPinned = pinnedRoutes.includes(item.route);
      const isFavorite = favoriteRoutes.includes(item.route);
      const ownerSection = validSections.find((section) => section.id === sectionId) || navigationSectionForRoute(item.route);
      const motionModes = ["orbit", "pulse", "wave", "comet"];
      const motionSeed = [...String(item.id || item.route)].reduce((total, char) => total + char.charCodeAt(0), 0);
      const motionMode = motionModes[motionSeed % motionModes.length];
      const compactAccent = compact && ownerSection ? ` style="--nav-accent:${safeText(ownerSection.accent)};--nav-accent-secondary:${safeText(ownerSection.accentSecondary)}"` : "";
      const searchable = `${item.label} ${item.route} ${sidebarSearchAliases[item.id] || ""}`.toLowerCase();
      const draggable = !compact && !flyout;
      return `<div class="app-sidebar__tool-row ${isActive ? "is-active" : ""} ${pinned ? "is-pinned" : ""} ${compact ? "is-compact" : ""}" data-tool-motion="${motionMode}" data-nav-search-text="${safeText(searchable)}" data-sidebar-tool-route="${safeText(item.route)}" data-sidebar-tool-label="${safeText(item.label)}" data-sidebar-section-id="${safeText(sectionId)}"${compactAccent} ${pinned ? `data-pinned-route="${safeText(item.route)}"` : ""} ${draggable ? `draggable="true" data-nav-item-route="${safeText(item.route)}"` : ""}>
        ${pinned ? `<span class="app-sidebar__drag" aria-hidden="true" title="Kéo để sắp xếp">⠿</span>` : ""}
        <button class="app-sidebar__subitem ${isActive ? "is-active" : ""}" type="button" data-app-route="${safeText(item.route)}" title="${safeText(item.label)}" aria-keyshortcuts="Shift+F10" ${isActive ? "aria-current=page" : ""}>
          <span class="app-sidebar__tool-icon" aria-hidden="true">${sidebarIconMarkup(item.id)}</span><b>${safeText(item.label)}</b><i class="app-sidebar__active-dot" aria-hidden="true"></i>
        </button>
        ${compact ? "" : `<button class="app-sidebar__pin ${isPinned ? "is-pinned" : ""}" type="button" data-sidebar-pin="${safeText(item.route)}" aria-label="${isPinned ? "Bỏ ghim" : "Ghim"} ${safeText(item.label)}" title="${isPinned ? "Bỏ ghim" : "Ghim lên đầu sidebar"}">${isPinned ? "★" : (isFavorite ? "✦" : "☆")}</button>`}
      </div>`;
    };
    const pinnedItems = pinnedRoutes.map(navigationItemForRoute).filter(Boolean);
    const pinnedMarkup = pinnedItems.length ? `<section class="app-sidebar__pinned ${pinnedSectionCollapsed ? "is-collapsed" : ""}" data-sidebar-pinned-section>
      <button class="app-sidebar__pinned-toggle" type="button" data-sidebar-pins-toggle aria-expanded="${!pinnedSectionCollapsed}"><span>☆ Truy cập nhanh</span><small>${pinnedItems.length}/5</small><i aria-hidden="true">›</i></button>
      <div class="app-sidebar__pinned-list" data-sidebar-pinned-list>${pinnedItems.map((item) => itemMarkup(item, { pinned: true })).join("")}</div>
    </section>` : "";
    const sectionsMarkup = validSections.map((section) => {
      const isExpanded = expandedNavigationSections.has(section.id);
      const isActive = section.items.some((item) => navigationItemMatchesRoute(item, route));
      return `<section class="app-sidebar__group app-sidebar__category ${isExpanded ? "is-expanded" : ""} ${isActive ? "has-active-route" : ""}" data-nav-section="${safeText(section.id)}" data-nav-search-label="${safeText(section.label.toLowerCase())}" draggable="true" style="--nav-accent:${safeText(section.accent)};--nav-accent-secondary:${safeText(section.accentSecondary)}">
        <button class="app-sidebar__item app-sidebar__section-toggle ${isActive ? "is-active" : ""}" type="button" data-sidebar-section-toggle="${safeText(section.id)}" data-nav-label="${safeText(section.label)}" aria-label="${isExpanded ? "Thu gọn" : "Mở"} nhóm ${safeText(section.label)}, ${section.items.length} chức năng" aria-expanded="${isExpanded}" aria-controls="sidebar-section-${safeText(section.id)}" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Home End Alt+ArrowUp Alt+ArrowDown" title="${safeText(section.label)} · bấm hàng để mở riêng · bấm mũi tên để mở thêm · Shift+bấm mũi tên để mở/thu tất cả">
          <span class="app-sidebar__section-orb" aria-hidden="true">${sidebarIconMarkup(section.id)}</span><b>${safeText(section.label)}</b><small class="app-sidebar__count" aria-label="${section.items.length} chức năng">${section.items.length}</small><i class="app-sidebar__chevron" data-smart-chevron title="Bấm: mở thêm nhóm · Shift+bấm: mở hoặc thu tất cả" aria-hidden="true">›</i>
        </button>
        <div class="app-sidebar__submenu" id="sidebar-section-${safeText(section.id)}" aria-hidden="${!isExpanded}">${section.items.map((item) => itemMarkup(item, { sectionId: section.id })).join("")}</div>
        <aside class="app-sidebar__flyout" aria-label="${safeText(section.label)}"><header><span class="app-sidebar__section-orb" aria-hidden="true">${sidebarIconMarkup(section.id)}</span><div><small>NHÓM CÔNG CỤ</small><strong>${safeText(section.label)}</strong></div><b>${section.items.length}</b></header><div>${section.items.map((item) => itemMarkup(item, { flyout: true, sectionId: section.id })).join("")}</div></aside>
      </section>`;
    }).join("");
    navigation.innerHTML = `<div class="app-sidebar__fixed-head"><div class="app-sidebar__mobile-title"><span>HH Navigation</span><button type="button" data-sidebar-dismiss aria-label="Đóng danh mục">×</button></div><section class="app-sidebar__search-panel">
        <label><span aria-hidden="true">${sidebarIconMarkup("search")}</span><input type="search" data-sidebar-search placeholder="Tìm chức năng…" autocomplete="off" aria-label="Tìm chức năng trong sidebar"><kbd>Ctrl K</kbd></label>
        <div><small data-sidebar-search-status aria-live="polite">${validSections.reduce((total, section) => total + section.items.length, 0)} chức năng</small>${hiddenRoutes.length ? `<button type="button" data-sidebar-restore-hidden>Khôi phục ${hiddenRoutes.length} mục ẩn</button>` : ""}</div>
      </section>
      <button class="app-sidebar__home ${route === "/platform" ? "is-active" : ""}" type="button" data-app-route="/platform" title="Trang chủ HH Platform" ${route === "/platform" ? "aria-current=page" : ""}><span aria-hidden="true">${sidebarIconMarkup("home")}</span><b>Trang chủ</b><i aria-hidden="true">→</i></button></div>
      <div class="app-sidebar__scroll-region" data-sidebar-scroll-region>${pinnedMarkup}<div class="app-sidebar__categories" data-sidebar-categories>${sectionsMarkup}</div><section class="app-sidebar__search-empty" data-sidebar-search-empty hidden><span>⌕</span><strong>Chưa tìm thấy chức năng</strong><p>Thử tên ngắn hơn hoặc tìm trên toàn hệ thống.</p><button type="button" data-command-open>Mở Ctrl K</button></section></div>`;
    document.querySelectorAll(".app-sidebar__footer [data-app-route]").forEach((button) => {
      const target = button.dataset.appRoute;
      const isActive = route === target;
      button.classList.toggle("is-active", isActive);
      if (isActive) button.setAttribute("aria-current", "page"); else button.removeAttribute("aria-current");
    });
  };
  const setSidebarStatus = (message) => {
    const status = navigation.querySelector("[data-sidebar-search-status]");
    if (status) status.textContent = message;
    if (routeAnnouncer) routeAnnouncer.textContent = message;
  };
  const applySidebarSearch = (value = "") => {
    const rawQuery = String(value).toLowerCase().trim();
    const accentSensitive = rawQuery !== normalizeSidebarSearch(rawQuery);
    const query = accentSensitive ? rawQuery : normalizeSidebarSearch(rawQuery);
    const queryTokens = query.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const matchesSidebarSearch = (searchable = "") => {
      const source = accentSensitive ? String(searchable).toLowerCase() : normalizeSidebarSearch(searchable);
      const words = source.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      return queryTokens.every((token) => words.some((word) => word.startsWith(token)));
    };
    let matches = 0;
    navigation.classList.toggle("is-searching", Boolean(query));
    navigation.querySelectorAll("[data-nav-section]").forEach((section) => {
      const sectionMatch = Boolean(query) && matchesSidebarSearch(section.dataset.navSearchLabel);
      let sectionMatches = 0;
      section.querySelectorAll(":scope > .app-sidebar__submenu > [data-nav-search-text]").forEach((row) => {
        const visible = !query || sectionMatch || matchesSidebarSearch(row.dataset.navSearchText);
        row.hidden = !visible;
        if (visible && query) sectionMatches += 1;
      });
      const expanded = query ? sectionMatches > 0 : expandedNavigationSections.has(section.dataset.navSection);
      section.hidden = Boolean(query) && sectionMatches === 0;
      section.classList.toggle("is-expanded", expanded);
      section.querySelector(":scope > [data-sidebar-section-toggle]")?.setAttribute("aria-expanded", String(expanded));
      const submenu = section.querySelector(":scope > .app-sidebar__submenu");
      submenu?.setAttribute("aria-hidden", String(!expanded));
      matches += sectionMatches;
    });
    const home = navigation.querySelector(".app-sidebar__home");
    const homeMatch = Boolean(query) && matchesSidebarSearch("trang chủ home tổng quan");
    if (home) home.hidden = Boolean(query) && !homeMatch;
    if (homeMatch) matches += 1;
    const recentSection = navigation.querySelector(".app-sidebar__recent");
    if (recentSection) recentSection.hidden = Boolean(query);
    const pinnedSection = navigation.querySelector("[data-sidebar-pinned-section]");
    if (pinnedSection) {
      let pinnedMatches = 0;
      pinnedSection.querySelectorAll("[data-nav-search-text]").forEach((row) => {
        const visible = !query || matchesSidebarSearch(row.dataset.navSearchText);
        row.hidden = !visible;
        if (visible) pinnedMatches += 1;
      });
      pinnedSection.hidden = Boolean(query) && pinnedMatches === 0;
    }
    const empty = navigation.querySelector("[data-sidebar-search-empty]");
    if (empty) empty.hidden = !query || matches > 0;
    setSidebarStatus(query ? `${matches} kết quả trong danh mục` : `${validNavigationItemCount()} chức năng`);
  };
  const validNavigationItemCount = () => {
    const hidden = readHiddenSidebarRoutes();
    return visibleNavigationSections().reduce((total, section) => total + section.items.filter((item) => !hidden.includes(item.route)).length, 0);
  };
  const focusAndRevealNavigationSection = (sectionId, { focus = true } = {}) => {
    const toggle = navigation.querySelector(`[data-sidebar-section-toggle="${sectionId}"]`);
    const scrollRegion = navigation.querySelector("[data-sidebar-scroll-region]");
    const section = toggle?.closest("[data-nav-section]");
    if (!toggle || !scrollRegion || !section) return;
    if (focus) toggle.focus({ preventScroll: true });
    const regionRect = scrollRegion.getBoundingClientRect();
    const sectionRect = section.getBoundingClientRect();
    let delta = 0;
    // Long groups cannot fit at once: reveal their heading and scroll through the items.
    if (sectionRect.height > regionRect.height - 16) delta = sectionRect.top - regionRect.top - 8;
    else if (sectionRect.top < regionRect.top + 6) delta = sectionRect.top - regionRect.top - 8;
    else if (sectionRect.bottom > regionRect.bottom - 6) delta = sectionRect.bottom - regionRect.bottom + 8;
    if (delta) scrollRegion.scrollTo({ top: scrollRegion.scrollTop + delta, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  navigation.addEventListener("input", (event) => {
    if (event.target.matches("[data-sidebar-search]")) {
      applySidebarSearch(event.target.value);
      return;
    }
  });
  navigation.addEventListener("keydown", (event) => {
    const toolRow = event.target.closest("[data-sidebar-tool-route]");
    if (toolRow && (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10"))) {
      event.preventDefault();
      openSidebarContextMenu(event, toolRow);
      return;
    }
    const sectionToggle = event.target.closest("[data-sidebar-section-toggle]");
    if (!sectionToggle) return;
    const sectionId = sectionToggle.dataset.sidebarSectionToggle;
    if (event.altKey && ["ArrowUp", "ArrowDown"].includes(event.key)) {
      event.preventDefault();
      const order = readSidebarSectionOrder();
      const currentIndex = order.indexOf(sectionId);
      const nextIndex = Math.max(0, Math.min(order.length - 1, currentIndex + (event.key === "ArrowUp" ? -1 : 1)));
      if (currentIndex < 0 || currentIndex === nextIndex) return;
      order.splice(currentIndex, 1);
      order.splice(nextIndex, 0, sectionId);
      saveSidebarSectionOrder(order);
      renderNavigation();
      requestAnimationFrame(() => focusAndRevealNavigationSection(sectionId));
      setSidebarStatus(`Đã chuyển nhóm ${sectionToggle.dataset.navLabel || "điều hướng"}`);
      return;
    }
    if (event.altKey) return;
    const toggles = [...navigation.querySelectorAll("[data-sidebar-section-toggle]")].filter((button) => !button.closest("[data-nav-section]")?.hidden);
    const currentIndex = toggles.indexOf(sectionToggle);
    if (["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? toggles.length - 1 : Math.max(0, Math.min(toggles.length - 1, currentIndex + (event.key === "ArrowUp" ? -1 : 1)));
      const nextSectionId = toggles[nextIndex]?.dataset.sidebarSectionToggle;
      if (nextSectionId) focusAndRevealNavigationSection(nextSectionId);
      return;
    }
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    const nextExpanded = new Set(expandedNavigationSections);
    if (event.key === "ArrowRight") nextExpanded.add(sectionId);
    else nextExpanded.delete(sectionId);
    saveExpandedNavigationSections([...nextExpanded], event.key === "ArrowRight" ? sectionId : [...nextExpanded].at(-1) || "");
    renderNavigation();
    requestAnimationFrame(() => focusAndRevealNavigationSection(sectionId));
    setSidebarStatus(event.key === "ArrowRight" ? `Đã mở nhóm ${sectionToggle.dataset.navLabel}` : `Đã thu gọn nhóm ${sectionToggle.dataset.navLabel}`);
  });
  let sidebarDrag = null;
  navigation.addEventListener("dragstart", (event) => {
    if (event.target.closest(".app-sidebar__flyout")) { event.preventDefault(); return; }
    const pinned = event.target.closest("[data-pinned-route]");
    const item = event.target.closest("[data-nav-item-route]");
    const section = event.target.closest("[data-nav-section]");
    let dragNode = null;
    if (pinned) { sidebarDrag = { type: "pin", id: pinned.dataset.pinnedRoute }; dragNode = pinned; }
    else if (item) { sidebarDrag = { type: "item", id: item.dataset.navItemRoute, sectionId: item.dataset.sidebarSectionId }; dragNode = item; }
    else if (section) { sidebarDrag = { type: "section", id: section.dataset.navSection }; dragNode = section; }
    else return;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", sidebarDrag.id);
    requestAnimationFrame(() => dragNode?.classList.add("is-dragging"));
  });
  navigation.addEventListener("dragover", (event) => {
    if (!sidebarDrag) return;
    const target = sidebarDrag.type === "pin" ? event.target.closest("[data-pinned-route]") : sidebarDrag.type === "item" ? event.target.closest("[data-nav-item-route]") : event.target.closest("[data-nav-section]");
    if (sidebarDrag.type === "item" && target?.dataset.sidebarSectionId !== sidebarDrag.sectionId) return;
    if (!target) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    navigation.querySelectorAll(".is-drag-target").forEach((node) => node.classList.remove("is-drag-target"));
    target.classList.add("is-drag-target");
  });
  navigation.addEventListener("drop", (event) => {
    if (!sidebarDrag) return;
    const target = sidebarDrag.type === "pin" ? event.target.closest("[data-pinned-route]") : sidebarDrag.type === "item" ? event.target.closest("[data-nav-item-route]") : event.target.closest("[data-nav-section]");
    if (sidebarDrag.type === "item" && target?.dataset.sidebarSectionId !== sidebarDrag.sectionId) return;
    if (!target) return;
    event.preventDefault();
    const targetId = sidebarDrag.type === "pin" ? target.dataset.pinnedRoute : sidebarDrag.type === "item" ? target.dataset.navItemRoute : target.dataset.navSection;
    const order = sidebarDrag.type === "pin"
      ? readSidebarPins()
      : sidebarDrag.type === "item"
        ? [...target.closest(".app-sidebar__submenu").querySelectorAll(":scope > [data-nav-item-route]")].map((row) => row.dataset.navItemRoute)
        : readSidebarSectionOrder();
    const fromIndex = order.indexOf(sidebarDrag.id);
    const targetIndex = order.indexOf(targetId);
    if (fromIndex >= 0 && targetIndex >= 0 && fromIndex !== targetIndex) {
      order.splice(fromIndex, 1);
      order.splice(targetIndex, 0, sidebarDrag.id);
      if (sidebarDrag.type === "pin") saveSidebarPins(order);
      else if (sidebarDrag.type === "item") saveSidebarItemOrder(sidebarDrag.sectionId, order);
      else saveSidebarSectionOrder(order);
    }
    sidebarDrag = null;
    renderNavigation();
    setSidebarStatus("Đã lưu thứ tự điều hướng");
  });
  navigation.addEventListener("dragend", () => {
    sidebarDrag = null;
    navigation.querySelectorAll(".is-dragging,.is-drag-target").forEach((node) => node.classList.remove("is-dragging", "is-drag-target"));
  });
  const sidebarContextMenu = document.createElement("div");
  sidebarContextMenu.className = "app-sidebar-context-menu";
  sidebarContextMenu.hidden = true;
  sidebarContextMenu.setAttribute("role", "menu");
  shell.append(sidebarContextMenu);
  const closeSidebarContextMenu = () => {
    sidebarContextMenu.hidden = true;
    sidebarContextMenu.innerHTML = "";
    sidebarContextMenu.removeAttribute("data-route");
  };
  const openSidebarContextMenu = (event, row) => {
    const route = row.dataset.sidebarToolRoute;
    const item = navigationItemForRoute(route);
    if (!item) return;
    const pinned = readSidebarPins().includes(route);
    const favorite = readSidebarFavorites().includes(route);
    sidebarContextMenu.dataset.route = route;
    sidebarContextMenu.innerHTML = `<header><span>${safeText(item.icon)}</span><div><small>TÙY CHỌN CÔNG CỤ</small><strong>${safeText(item.label)}</strong></div></header>
      <button type="button" role="menuitem" data-sidebar-menu-action="pin"><span>${pinned ? "★" : "☆"}</span>${pinned ? "Bỏ ghim" : "Ghim lên đầu"}</button>
      <button type="button" role="menuitem" data-sidebar-menu-action="favorite"><span>${favorite ? "◆" : "◇"}</span>${favorite ? "Bỏ yêu thích" : "Thêm yêu thích"}</button>
      <button type="button" role="menuitem" data-sidebar-menu-action="new-tab"><span>↗</span>Mở trong tab mới</button>
      <button type="button" role="menuitem" data-sidebar-menu-action="hide"><span>◌</span>Ẩn khỏi sidebar</button>`;
    sidebarContextMenu.hidden = false;
    const sourceRect = row.getBoundingClientRect();
    const anchorX = Number.isFinite(event.clientX) && event.clientX > 0 ? event.clientX : sourceRect.right - 8;
    const anchorY = Number.isFinite(event.clientY) && event.clientY > 0 ? event.clientY : sourceRect.top + 12;
    const menuWidth = 226, menuHeight = 218;
    sidebarContextMenu.style.left = `${Math.max(8, Math.min(innerWidth - menuWidth - 8, anchorX))}px`;
    sidebarContextMenu.style.top = `${Math.max(8, Math.min(innerHeight - menuHeight - 8, anchorY))}px`;
    requestAnimationFrame(() => sidebarContextMenu.querySelector("[role=menuitem]")?.focus({ preventScroll: true }));
  };
  navigation.addEventListener("contextmenu", (event) => {
    const row = event.target.closest("[data-sidebar-tool-route]");
    if (!row) return;
    event.preventDefault();
    openSidebarContextMenu(event, row);
  });
  sidebarContextMenu.addEventListener("click", (event) => {
    const action = event.target.closest("[data-sidebar-menu-action]")?.dataset.sidebarMenuAction;
    const route = sidebarContextMenu.dataset.route;
    if (!action || !route) return;
    if (action === "pin") {
      const pins = readSidebarPins(), removing = pins.includes(route);
      if (!removing && pins.length >= 5) setSidebarStatus("Bạn chỉ có thể ghim tối đa 5 công cụ.");
      else saveSidebarPins(removing ? pins.filter((entry) => entry !== route) : [...pins, route]);
    } else if (action === "favorite") {
      const favorites = readSidebarFavorites();
      saveSidebarFavorites(favorites.includes(route) ? favorites.filter((entry) => entry !== route) : [...favorites, route]);
    } else if (action === "new-tab") {
      const url = new URL(location.href);
      url.hash = `#${route}`;
      window.open(url.href, "_blank", "noopener,noreferrer");
    } else if (action === "hide") {
      saveHiddenSidebarRoutes([...readHiddenSidebarRoutes(), route]);
      saveSidebarPins(readSidebarPins().filter((entry) => entry !== route));
    }
    closeSidebarContextMenu();
    if (action !== "new-tab") renderNavigation();
    setSidebarStatus(action === "hide" ? "Đã ẩn công cụ. Bạn có thể khôi phục bên dưới ô tìm kiếm." : "Đã cập nhật công cụ.");
  });
  const animateSidebarPin = (source, removing = false) => {
    if (!source || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = source.getBoundingClientRect();
    const ghost = document.createElement("span");
    ghost.className = `app-sidebar-pin-flight ${removing ? "is-removing" : ""}`;
    ghost.textContent = "★";
    ghost.style.left = `${rect.left + rect.width / 2}px`;
    ghost.style.top = `${rect.top + rect.height / 2}px`;
    document.body.append(ghost);
    ghost.addEventListener("animationend", () => ghost.remove(), { once: true });
  };
  const sidebarElement = navigation.closest(".app-sidebar");
  let sidebarSheetGesture = null;
  sidebarElement?.addEventListener("pointerdown", (event) => {
    if (!mobileSidebarQuery.matches || !event.target.closest(".app-sidebar__mobile-title") || event.target.closest("button")) return;
    sidebarSheetGesture = { pointerId: event.pointerId, startY: event.clientY, distance: 0 };
    sidebarElement.setPointerCapture?.(event.pointerId);
    sidebarElement.classList.add("is-sheet-dragging");
  });
  sidebarElement?.addEventListener("pointermove", (event) => {
    if (!sidebarSheetGesture || sidebarSheetGesture.pointerId !== event.pointerId) return;
    sidebarSheetGesture.distance = Math.max(0, event.clientY - sidebarSheetGesture.startY);
    sidebarElement.style.setProperty("--sheet-drag-y", `${sidebarSheetGesture.distance}px`);
  });
  const finishSidebarSheetGesture = (event) => {
    if (!sidebarSheetGesture || sidebarSheetGesture.pointerId !== event.pointerId) return;
    const shouldClose = sidebarSheetGesture.distance > 84;
    sidebarSheetGesture = null;
    sidebarElement.classList.remove("is-sheet-dragging");
    sidebarElement.style.removeProperty("--sheet-drag-y");
    if (shouldClose) {
      document.body.classList.add("app-sidebar-collapsed");
      syncMobileSidebarDock();
    }
  };
  sidebarElement?.addEventListener("pointerup", finishSidebarSheetGesture);
  sidebarElement?.addEventListener("pointercancel", finishSidebarSheetGesture);
  document.addEventListener("pointerdown", (event) => {
    if (!event.target.closest(".app-sidebar-context-menu")) closeSidebarContextMenu();
  });
  const updateDashboard = () => {
    const modules = moduleList();
    const localStorageBytes = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index)).filter(Boolean).reduce((total, key) => total + ((key.length + (localStorage.getItem(key)?.length || 0)) * 2), 0);
    const favorites = (() => { try { return JSON.parse(localStorage.getItem("hh-module-favorites") || "[]"); } catch { return []; } })();
    const recent = (() => { try { return JSON.parse(localStorage.getItem("hh.app-shell.recent") || "[]"); } catch { return []; } })();
    const recentItems = (recent.length ? recent : ["ai-center", "project-center", "media-center"]).map(moduleById).filter(Boolean);
    const recommended = (favorites.length ? favorites : ["ai-center", "creator-studio", "ai-automation"]).map(moduleById).filter(Boolean);
    const makeItem = (item) => `<button type="button" data-app-route="${routeForModule(item.id)}"><span>${item.group === "core" ? "Tool" : "More"}</span><strong>${item.title}</strong><small>${item.description}</small><b>›</b></button>`;
    const recentWork = byId("dashboardRecentWork");
    const recommendedList = byId("dashboardRecommended");
    if (recentWork) recentWork.innerHTML = recentItems.map(makeItem).join("") || "<p>Chưa có công việc gần đây.</p>";
    if (recommendedList) recommendedList.innerHTML = recommended.map(makeItem).join("") || modules.slice(0, 3).map(makeItem).join("");
    const metrics = {
      dashboardModuleCount: modules.length,
      dashboardFavoriteCount: favorites.length,
      dashboardRecentCount: recent.length,
      dashboardStorage: localStorageBytes < 1024 * 1024 ? `${(localStorageBytes / 1024).toFixed(1)} KB` : `${(localStorageBytes / 1024 / 1024).toFixed(1)} MB`,
      dashboardNetwork: navigator.onLine ? "ONLINE" : "OFFLINE"
    };
    Object.entries(metrics).forEach(([id, value]) => { const node = byId(id); if (node) node.textContent = value; });
  };

  const quickNote = byId("dashboardQuickNote");
  if (quickNote) {
    quickNote.value = localStorage.getItem("hh.dashboard.quick-note") || "";
    quickNote.addEventListener("input", () => {
      localStorage.setItem("hh.dashboard.quick-note", quickNote.value);
      const status = byId("dashboardQuickNoteStatus");
      if (status) status.textContent = `Đã lưu lúc ${new Date().toLocaleTimeString("vi-VN")}`;
    });
  }
  dashboardHome.addEventListener("click", (event) => {
    if (event.target.closest(".dashboard-dev-button")) document.querySelector(".feature-lab-open")?.click();
    if (event.target.closest("[data-dashboard-clear-note]")) {
      if (quickNote) quickNote.value = "";
      localStorage.removeItem("hh.dashboard.quick-note");
      const status = byId("dashboardQuickNoteStatus"); if (status) status.textContent = "Đã xóa ghi chú";
    }
  });
  addEventListener("online", updateDashboard);
  addEventListener("offline", updateDashboard);
  const mountPlatform = (activeModuleId = "") => {
    window.dispatchEvent(new CustomEvent("hh:workspace-open"));
    workspace.replaceChildren(platform);
    platform.hidden = false;
    platform.classList.add("app-workspace__platform");
    document.querySelectorAll("#moduleGrid [data-module-id]").forEach((card) => {
      card.hidden = Boolean(activeModuleId) && card.dataset.moduleId !== activeModuleId;
      card.toggleAttribute("data-shell-active", card.dataset.moduleId === activeModuleId);
    });
    if (activeModuleId) {
      requestAnimationFrame(() => {
        const main = document.querySelector(".app-main");
        if (main) main.scrollTop = 0;
        window.scrollTo(0, 0);
      });
    }
  };
  const featureHubMetadata = Object.freeze({
    create: { eyebrow: "CREATIVE UNIVERSE", title: "Biến ý tưởng thành sản phẩm hoàn chỉnh", description: "Chọn đúng studio cho từng bước: lên ý tưởng, viết kịch bản, sản xuất media, cộng tác, kiểm duyệt và xuất bản.", secondary: "#9a78ff" },
    "media-design": { eyebrow: "MEDIA PRODUCTION GALAXY", title: "Sản xuất mọi loại media trong một hệ thống", description: "Ảnh, video, podcast, tài liệu, thương hiệu, asset và xuất bản được chia thành các phòng chuyên biệt, dễ chọn theo việc cần làm.", secondary: "#62e9ff" },
    "music-ai": { eyebrow: "MUSIC CREATION GALAXY", title: "Từ giai điệu đầu tiên đến bản phát hành", description: "Khám phá sáng tác, MIDI, phối khí, thu âm, mix, master, visualizer và quản lý quyền theo một quy trình âm nhạc rõ ràng.", secondary: "#ff62c8" },
    "graphic-design": { eyebrow: "VISUAL DESIGN UNIVERSE", title: "Thiết kế 2D, 3D, motion và prototype", description: "Mỗi phòng giải quyết một nhiệm vụ cụ thể: vector, chữ, hiệu ứng, animation, mockup, component, cộng tác và bàn giao.", secondary: "#ff72d6" },
    work: { eyebrow: "WORK MISSION NETWORK", title: "Chọn không gian phù hợp cho công việc", description: "Tổ chức task, dự án, kế hoạch, đội nhóm, tri thức, tự động hóa và portfolio mà không phải đi qua màn hình không liên quan.", secondary: "#55e7b2" },
    "davinci-resolve": { eyebrow: "HH TOOL CONSTELLATION", title: "Xử lý video, ảnh chữ và xuất bản hàng loạt", description: "Chọn công cụ theo đầu ra bạn cần: dựng video, remix AI, batch media, tạo thumbnail hoặc vận hành kênh qua API chính thức.", secondary: "#7f85ff" },
    dev: { eyebrow: "DEVELOPER GALAXY", title: "Mọi công cụ DEV, được chia đúng nhiệm vụ", description: "Từ code, API, dữ liệu và Git đến delivery, security, quan sát hệ thống và các tiện ích hằng ngày cho lập trình viên.", secondary: "#61f0b1" },
    insights: { eyebrow: "DATA & INSIGHT OBSERVATORY", title: "Đo lường, phân tích và kiểm tra hệ thống", description: "Mở đúng trung tâm để đọc báo cáo, tìm dữ liệu, quản lý API, quan sát trạng thái hoặc kiểm tra an toàn nền tảng.", secondary: "#ff70be" }
  });
  const featureDescriptionFallbacks = Object.freeze({
    "media-design:background-remover": "Tách chủ thể khỏi nền ảnh và xuất PNG trong suốt để dùng ngay.",
    "media-design:collage": "Ghép nhiều ảnh thành bố cục có khoảng cách, nền và tỷ lệ tùy chỉnh.",
    "media-design:inspector": "Đọc kích thước, định dạng, màu và metadata cơ bản của hình ảnh.",
    "media-design:compress": "Giảm dung lượng ảnh với mức chất lượng có thể xem trước trước khi tải xuống.",
    "media-design:convert": "Chuyển ảnh giữa PNG, JPEG, WebP và các định dạng trình duyệt hỗ trợ.",
    "media-design:image": "Cắt, đổi kích thước, xoay và xử lý nhanh một hoặc nhiều ảnh.",
    "media-design:picker": "Lấy màu từ ảnh, sao chép mã màu và tạo bảng màu dùng lại.",
    "media-design:pdf": "Gộp, tách, sắp xếp và xuất trang PDF bằng quy trình local-first.",
    "media-design:qr": "Tạo và kiểm tra QR cho văn bản, liên kết hoặc dữ liệu liên hệ.",
    "media-design:icon": "Tìm, xem và chuẩn bị icon phù hợp cho giao diện hoặc thương hiệu.",
    "media-design:svg": "Mở, chỉnh thuộc tính và xuất đồ họa SVG có thể co giãn.",
    "media-design:social-post": "Tạo bố cục bài đăng theo tỷ lệ phổ biến của mạng xã hội.",
    "media-design:favicon": "Chuẩn bị bộ favicon nhiều kích thước cho website và PWA.",
    "media-design:meme": "Tạo ảnh chữ nhanh từ ảnh của bạn và xuất file hoàn chỉnh.",
    "graphic-design:vector": "Vẽ path, shape và chuyển động vector trong một canvas không phá hủy.",
    "graphic-design:nondestructive": "Chỉnh sửa bằng layer, mask và effect để luôn có thể quay lại bản gốc.",
    "graphic-design:typography": "Xây hệ chữ, căn chỉnh, scale và hierarchy cho sản phẩm thiết kế.",
    "graphic-design:effects": "Ghép hiệu ứng bằng node để thử nhiều phương án mà không làm hỏng thiết kế.",
    "graphic-design:quick-motion": "Tạo chuyển động ngắn từ preset, keyframe và easing dễ điều chỉnh.",
    "graphic-design:animation": "Dựng animation 2D theo timeline, layer và keyframe.",
    "graphic-design:state-machine": "Kết nối trạng thái và dữ liệu để prototype phản hồi như sản phẩm thật.",
    "graphic-design:3d": "Sắp xếp camera, ánh sáng, vật thể và vật liệu trong scene 3D.",
    "graphic-design:mockup": "Đặt thiết kế lên mô hình thiết bị 3D để trình bày và kiểm duyệt.",
    "graphic-design:character": "Tạo nhân vật, biểu cảm, màu sắc và biến thể dùng trong dự án.",
    "graphic-design:simulation": "Thử chuyển động và tương tác vật lý trước khi đưa vào thiết kế.",
    "graphic-design:prototype": "Nối màn hình thành luồng UI/UX có thể bấm và kiểm thử.",
    "graphic-design:motion": "Kết hợp video, chữ và graphic thành bố cục chuyển động.",
    "graphic-design:adaptive": "Thiết kế bố cục tự thích ứng theo màn hình và nội dung.",
    "graphic-design:data": "Tạo biến thể thiết kế từ dữ liệu thay vì chỉnh từng bản thủ công.",
    "graphic-design:components": "Xây component, variant và thuộc tính dùng lại nhất quán.",
    "graphic-design:color": "Quản lý palette, profile màu, contrast và đầu ra chuyên nghiệp.",
    "graphic-design:projects": "Lưu project, snapshot, nhánh phiên bản và khôi phục an toàn.",
    "graphic-design:collaboration": "Cùng chỉnh sửa, theo dõi presence và trao đổi ngay trên thiết kế.",
    "graphic-design:review": "Gửi bản duyệt, nhận comment và chốt trạng thái phê duyệt.",
    "graphic-design:dev-ai": "Kiểm tra token, thông số và dùng AI có bước xác nhận trước khi áp dụng.",
    "graphic-design:export": "Kiểm tra đầu ra và xuất nhiều định dạng, kích thước hoặc tỷ lệ.",
    "graphic-design:plugins": "Quản lý plugin và điểm mở rộng dành cho workflow thiết kế.",
    "graphic-design:performance": "Theo dõi scene nặng, cache và chất lượng render theo thiết bị.",
    "graphic-design:composer": "Ghép asset, component, motion và dữ liệu trong một scene thống nhất.",
    "dev:smart-input": "Nhận diện loại dữ liệu được dán vào và đề xuất công cụ xử lý phù hợp.",
    "dev:developer-recipe": "Chạy quy trình nhiều bước cho tác vụ DEV phổ biến với kết quả kiểm tra được.",
    "dev:api-studio": "Gửi REST, GraphQL hoặc WebSocket request và lưu môi trường làm việc.",
    "dev:mock-api": "Tạo phản hồi API giả có kiểm soát để phát triển và kiểm thử giao diện.",
    "dev:json-data-lab": "Định dạng, kiểm tra, biến đổi và so sánh dữ liệu JSON.",
    "dev:security-encoding": "Mã hóa, giải mã và kiểm tra dữ liệu nhạy cảm ngay trên thiết bị.",
    "dev:regex-studio": "Viết, thử và giải thích biểu thức chính quy trên dữ liệu mẫu.",
    "dev:database-playground": "Thử truy vấn và cấu trúc dữ liệu trước khi áp dụng vào database thật.",
    "dev:code-playground": "Chạy thử đoạn HTML, CSS hoặc JavaScript trong vùng preview cô lập.",
    "dev:git-diff-studio": "So sánh thay đổi, đọc diff và chuẩn bị nội dung commit dễ hiểu.",
    "dev:web-diagnostics": "Kiểm tra network, tài nguyên, lỗi runtime và tín hiệu hiệu suất web.",
    "dev:ai-developer": "Nhờ AI giải thích hoặc đề xuất code nhưng luôn giữ bước xem lại của bạn."
  });
  const featureCategoryFor = (groupId, item) => {
    if (item.group || item.section) return item.group || item.section;
    const id = String(item.id || "");
    if (groupId === "graphic-design") {
      if (/3d|mockup|character|simulation/.test(id)) return "3D & Nhân vật";
      if (/motion|animation|quick-motion|effects/.test(id)) return "Motion & Hiệu ứng";
      if (/prototype|state-machine|adaptive|data|components/.test(id)) return "UI/UX & Hệ thống";
      if (/projects|collaboration|review|export|plugins|performance|dev-ai/.test(id)) return "Vận hành & Bàn giao";
      return "Thiết kế nền tảng";
    }
    if (groupId === "dev") return /json|database|sql|data|base64|timestamp/.test(id) ? "Dữ liệu" : /security|password|hash|encryption|uuid/.test(id) ? "Bảo mật" : /api|network|url/.test(id) ? "API & Mạng" : /git|code|markdown|cron/.test(id) ? "Code & Git" : "DEV Utilities";
    return item.category || "Chức năng chuyên biệt";
  };
  const featureDescriptionFor = (group, item) => item.description || featureDescriptionFallbacks[`${group?.id}:${item.id}`] || `Mở ${item.title || item.label || item.id} để thực hiện tác vụ này trong một workspace chuyên biệt, có hướng dẫn và trạng thái riêng.`;
  const creativeCommandCenterMarkup = (entries = []) => {
    let recentIds = [];
    let localRecords = 0;
    try {
      recentIds = JSON.parse(localStorage.getItem("hh.app-shell.recent") || "[]");
      localRecords = Object.keys(localStorage).filter((key) => key.startsWith("hh.")).length;
    } catch {}
    const recentEntries = recentIds.map((id) => entries.find((entry) => entry.id === id) || (() => {
      const module = moduleById(id);
      return module ? { id: module.id, title: module.title, route: routeForModule(module.id), icon: "HH" } : null;
    })()).filter(Boolean).slice(0, 3);
    const quickActions = [
      ["✦", "AI Center", "/create/ai-center", "Chat, prompt và phân tích"],
      ["TX", "Thumbnail Studio", "/davinci-resolve/image-text", "Thiết kế và xuất 1280×720"],
      ["MD", "Media & Design", "/media-design", "Ảnh, video và asset"],
      ["♪", "Music Galaxy", "/music-ai", "Sản xuất âm thanh"]
    ];
    return `<section class="app-core-command" aria-labelledby="app-core-command-title">
      <header><div><p class="section-kicker"><i></i>CREATIVE COSMIC COMMAND CENTER</p><h3 id="app-core-command-title">Tiếp tục sáng tạo trong HH Platform</h3><p>Mỗi công cụ mở đúng workspace riêng; dữ liệu Layer 1 và Layer 2 luôn được tách biệt.</p></div><span class="app-core-command__network is-${navigator.onLine ? "online" : "offline"}"><i></i>${navigator.onLine ? "Trình duyệt online" : "Đang ngoại tuyến"}</span></header>
      <div class="app-core-command__grid">
        <section><div class="app-core-command__section-head"><span>Thao tác nhanh</span><b>4 workspace</b></div><div class="app-core-command__quick">${quickActions.map(([icon, title, route, note]) => `<button type="button" data-app-route="${route}"><i>${icon}</i><span><strong>${title}</strong><small>${note}</small></span><b>→</b></button>`).join("")}</div></section>
        <section><div class="app-core-command__section-head"><span>Gần đây trên thiết bị</span><b>${recentEntries.length || "—"}</b></div><div class="app-core-command__recent">${recentEntries.length ? recentEntries.map((entry) => `<button type="button" data-app-route="${safeText(entry.route)}"><i>${safeText(entry.icon || "◇")}</i><span><strong>${safeText(entry.title)}</strong><small>Dữ liệu hoạt động cục bộ</small></span><b>Tiếp tục →</b></button>`).join("") : '<div class="app-core-command__empty"><i>◌</i><span><strong>Chưa có hoạt động gần đây</strong><small>Mở một workspace để danh sách này bắt đầu ghi nhận.</small></span></div>'}</div></section>
        <aside><div><span>Trạng thái thật</span><strong>${localRecords}</strong><small>nhóm dữ liệu HH trên thiết bị</small></div><ul><li><i class="is-ready"></i>Route Layer 2 đã mở qua HH CORE</li><li><i class="${navigator.onLine ? "is-ready" : ""}"></i>${navigator.onLine ? "Có kết nối mạng" : "Không có kết nối mạng"}</li><li><i></i>AI/provider kiểm tra trong từng workspace</li></ul><button type="button" data-app-route="/settings">Mở cài đặt & dữ liệu →</button></aside>
      </div>
    </section>`;
  };

  const mountModuleHub = (group = null, options = {}) => {
    const moduleIds = [...(group?.items || (group ? [] : moduleList().map((item) => item.id))), ...(group?.legacyItems || [])];
    const moduleEntries = moduleIds
      .filter((id) => id !== "admin-panel" || isCurrentUserAdmin())
      .map((id) => {
        const item = moduleById(id);
        return item ? { id: item.id, icon: "HH", title: item.title, group: group?.label || item.group || "HH Platform", description: item.description, route: routeForModule(item.id) } : null;
      }).filter(Boolean);
    const studioEntries = (group?.studioItems || []).map((item) => ({ ...item, route: `${group.route}/${item.id}` }));
    const pageEntries = (group?.pages || []).map((item) => ({ ...item, icon: item.icon || "↗", group: item.group || group.label, description: item.description || "" }));
    const suppliedEntries = Array.isArray(options.entries) ? options.entries : [...studioEntries, ...pageEntries, ...moduleEntries];
    const seenRoutes = new Set();
    const entries = suppliedEntries.map((item) => ({
      ...item,
      route: item.route || `${group?.route || "/tools"}/${item.id}`,
      category: featureCategoryFor(group?.id, item),
      description: featureDescriptionFor(group, item)
    })).filter((item) => {
      const key = String(item.route || item.id);
      if (!key || seenRoutes.has(key)) return false;
      seenRoutes.add(key);
      return true;
    });
    const label = group?.label || "Tất cả công cụ";
    const metadata = featureHubMetadata[group?.id] || {};
    const categories = [...new Set(entries.map((item) => item.category))];
    workspace.innerHTML = `${group?.id === "create" ? creativeCommandCenterMarkup(entries) : ""}<section class="app-module-hub app-module-hub--cosmic" data-module-hub data-feature-hub="${safeText(group?.id || "all")}" style="--hub-secondary:${safeText(metadata.secondary || group?.accent || "#9b72ff")}">
      <div class="app-module-hub__space" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
      <header><div><p class="section-kicker"><i></i>${safeText(metadata.eyebrow || (group ? "KHÔNG GIAN CHỨC NĂNG" : "HH APP LIBRARY"))}</p><h2>${safeText(metadata.title || `Chọn một việc trong ${label}`)}</h2><p>${safeText(metadata.description || "Mỗi lựa chọn mở thành một trang riêng, lưu trạng thái và luôn có đường quay lại. Bạn không cần cuộn qua các module không liên quan.")}</p></div><span><b>${entries.length}</b><small>CHỨC NĂNG</small><em>${categories.length} nhóm nhiệm vụ</em></span></header>
      <ol class="app-module-hub__guide" aria-label="Cách bắt đầu"><li><b>1</b><span><strong>Chọn nhóm</strong><small>Lọc theo việc cần làm</small></span></li><li><b>2</b><span><strong>Đọc tóm tắt</strong><small>Biết công cụ dùng để làm gì</small></span></li><li><b>3</b><span><strong>Mở workspace</strong><small>Thao tác trong màn hình riêng</small></span></li><li><b>4</b><span><strong>Lưu kết quả</strong><small>Giữ project và lịch sử</small></span></li></ol>
      <div class="app-module-hub__toolbar"><label><span>⌕</span><input type="search" data-app-hub-search placeholder="Tìm theo tên, đầu ra hoặc việc cần làm..." autocomplete="off"><kbd>Ctrl K</kbd></label><button type="button" data-command-open>⌕ Tìm toàn hệ thống</button></div>
      <nav class="app-module-hub__filters" aria-label="Lọc nhóm chức năng"><button type="button" data-app-hub-filter="all" aria-pressed="true"><span>✦</span>Tất cả <b>${entries.length}</b></button>${categories.map((category) => `<button type="button" data-app-hub-filter="${safeText(normalizeSidebarSearch(category))}" aria-pressed="false"><span>◉</span>${safeText(category)} <b>${entries.filter((item) => item.category === category).length}</b></button>`).join("")}</nav>
      <div class="app-module-hub__grid" data-app-hub-grid>${entries.map((item, index) => `<button type="button" data-app-route="${safeText(item.route)}" data-app-hub-item="${safeText(normalizeSidebarSearch(`${item.title} ${item.category} ${item.group || ""} ${item.description || ""}`))}" data-app-hub-category="${safeText(normalizeSidebarSearch(item.category))}" style="--hub-index:${index};--hub-accent:${safeText(item.color || item.accent || group?.accent || "#56eaff")}"><span class="app-module-hub__icon"><b>${safeText(item.icon || "◇")}</b><i></i></span><div><small>${safeText(item.category)}</small><strong>${safeText(item.title)}</strong><p>${safeText(item.description)}</p><em>Phù hợp cho người mới · Có workspace riêng</em></div><i>Khám phá <b>→</b></i></button>`).join("") || `<div class="app-empty-state"><strong>Chưa có màn hình trong nhóm này</strong><p>Dùng tìm kiếm toàn hệ thống để mở công cụ khác.</p><button type="button" data-command-open>Tìm công cụ</button></div>`}</div>
      <p class="app-module-hub__empty" data-app-hub-empty hidden>Không tìm thấy chức năng phù hợp. Hãy thử từ khóa ngắn hơn hoặc nhấn Ctrl K.</p>
      <footer><span><i></i>Chọn card để mở đúng chức năng; dữ liệu đã nhập trong các workspace khác không bị xóa.</span><button type="button" data-app-route="/home">⌂ Về Trang chủ</button></footer>
    </section>`;
    requestAnimationFrame(() => {
      const main = workspace.closest(".app-main");
      if (main) main.scrollTop = 0;
      workspace.querySelector("[data-app-hub-search]")?.focus({ preventScroll: true });
    });
  };
  // Adapter owns no new state: use the existing account-scoped sidebar stores
  // and registry so Home, command search and navigation stay in agreement.
  const platformHomeChildren = (group) => {
    const entries = [
      ...(group.pages || []),
      ...(group.id === "music-ai" ? musicAIAllPageItems : []),
      ...(group.id === "dev" ? developerAllToolItems.map((item) => ({ ...item, route: `/dev-tools/${item.id}` })) : []),
      ...(group.studioItems || []).map((item) => ({ ...item, route: `${group.route}/${item.id}` })),
      ...[...(group.items || []), ...(group.legacyItems || [])].map((id) => {
        const item = moduleById(id);
        return item ? { title: item.title, description: item.description, route: routeForModule(id) } : null;
      }).filter(Boolean)
    ];
    return entries.filter((item) => item.route !== group.route);
  };
  const mountPlatformHome = () => {
    workspace.innerHTML = '<div data-platform-home-host></div>';
    let storage = null;
    try { storage = window.localStorage; } catch { /* Homepage remains usable without durable storage. */ }
    const mounted = window.HHPlatformHome?.mount?.(workspace.firstElementChild, {
      sections: navigationSections, groups, children: platformHomeChildren,
      aliases: sidebarSearchAliases, admin: isCurrentUserAdmin(), isAdmin: isCurrentUserAdmin,
      user: readCurrentAuthUser(), storage,
      navigate: (route) => { location.hash = `#${platformSafeRoute(route)}`; },
      getFavorites: readSidebarFavorites, getPins: readSidebarPins, getRecent: readSidebarRecent,
      getViewState: readPlatformHomeView, saveViewState: savePlatformHomeView,
      toggleFavorite: (route) => {
        if (!navigationItemForRoute(route)) return false;
        const routes = readSidebarFavorites();
        saveSidebarFavorites(routes.includes(route) ? routes.filter((entry) => entry !== route) : [...routes, route]);
        renderNavigation(); return true;
      },
      togglePin: (route) => {
        if (!navigationItemForRoute(route)) return false;
        const routes = readSidebarPins();
        if (!routes.includes(route) && routes.length >= 5) return false;
        saveSidebarPins(routes.includes(route) ? routes.filter((entry) => entry !== route) : [...routes, route]);
        renderNavigation(); return true;
      }
    });
    if (!mounted) mountSimpleView("Trang chủ HH Platform", "Chưa tải được danh mục. Dữ liệu trong các workspace vẫn được giữ nguyên.", '<button type="button" data-shell-retry-route>Thử lại</button>');
  };
  const mountSimpleView = (title, description, content) => {
    workspace.innerHTML = `<section class="app-simple-view"><div class="app-simple-view__intro"><p class="section-kicker">HH Platform</p><h2>${title}</h2><p>${description}</p></div>${content}</section>`;
  };
  const mountCommunicationOverview = () => {
    workspace.innerHTML = '<div data-communication-overview-host></div>';
    const host = workspace.firstElementChild;
    if (window.HHCommunicationSuite?.mount) {
      window.HHCommunicationSuite.mount(host, {
        view: "command-center",
        apiBase: REALTIME_URL,
        socketUrl: SOCKET_URL,
        currentUser: readCurrentAuthUser()
      });
      return;
    }
    if (window.HHCommunicationOverview?.mount) {
      window.HHCommunicationOverview.mount(host, { apiBase: REALTIME_URL });
      return;
    }
    mountSimpleView("Giao tiếp", "Không gian nhắn tin, cộng đồng và cộng tác realtime của HH Platform.", '<button class="app-primary-action" type="button" data-app-route="/communication/messenger">Mở Messenger</button>');
  };
  const mountWorkOverview = (view = "mission-control") => {
    workspace.innerHTML = '<div data-work-center-host></div>';
    const host = workspace.firstElementChild;
    if (window.HHWorkCenter?.mount) {
      window.HHWorkCenter.mount(host, { apiBase: REALTIME_URL, view });
      return;
    }
    mountSimpleView("Công việc", "Không gian dự án, tài liệu, tệp và tự động hóa của HH Platform.", '<button class="app-primary-action" type="button" data-app-route="/work/project-center">Mở Project Center</button>');
  };
  const featureHubRootRoutes = Object.freeze({
    "/create": "create",
    "/media-design": "media-design",
    "/music-ai": "music-ai",
    "/graphic-design": "graphic-design",
    "/work": "work",
    "/davinci-resolve": "davinci-resolve",
    "/dev-tools": "dev",
    "/analytics": "insights"
  });
  const mountFeatureGroupHub = (groupId) => {
    const group = navigationGroupById(groupId);
    if (!group) return mountModuleHub();
    const entries = groupId === "music-ai"
      ? musicAIAllPageItems
      : groupId === "dev"
        ? developerAllToolItems
        : null;
    mountModuleHub(group, entries ? { entries } : {});
    pageActions.innerHTML = `<button type="button" data-command-open>⌕ Tìm nhanh</button><button type="button" data-app-route="/favorites">☆ Yêu thích</button><button class="app-primary-action" type="button" data-app-hub-focus-search>Khám phá ${safeText(group.label)}</button>`;
    pageActions.querySelector("[data-app-hub-focus-search]")?.addEventListener("click", () => workspace.querySelector("[data-app-hub-search]")?.focus({ preventScroll: false }));
  };
  const remember = (moduleId) => {
    if (!moduleId) return;
    let recent = [];
    try { recent = JSON.parse(localStorage.getItem("hh.app-shell.recent") || "[]"); } catch {}
    localStorage.setItem("hh.app-shell.recent", JSON.stringify([moduleId, ...recent.filter((id) => id !== moduleId)].slice(0, 8)));
  };
  const updatePageHeader = (title, description, route, module) => {
    pageHeader.querySelector("h1").textContent = title;
    pageHeader.querySelector("p:not(.app-page-header__eyebrow)").textContent = description;
    const crumbs = route.split("?")[0].split("/").filter(Boolean);
    const crumbLabels = { multiverse: "HH MULTIVERSE", "my-universes": "Vũ trụ của tôi", butterfly: "Hiệu ứng bướm", branches: "Nhánh", characters: "Nhân vật", explore: "Khám phá", atlas: "Atlas", explorer: "Khám phá thế giới", mathcore: "MATHCORE AI", "vietnam-law": "Pháp Luật Việt Nam", university: "Đại học & Cao đẳng", home: "Trang chủ", universe: "Vũ trụ", observatory: "Đài quan sát", dsn: "Liên lạc DSN", surfaces: "Bề mặt hành tinh", timeline: "Dòng thời gian Vũ trụ", learning: "Phòng học thiên văn", create: "Sáng tạo", draw: "Vẽ", remote: "Remote", "chat-ai": "Chat AI", google: "Google", youtube: "YouTube", discord: "Discord", "music-ai": "Làm nhạc AI", music: "Nhạc", cinema: "Phim", copyright: "Bản quyền", fortune: "Xem bói", "phat-phap": "Phật Pháp", beginner: "Lộ trình tu học", situations: "Pháp học đời sống", teachings: "Giáo lý", scriptures: "Canonical Reader", research: "Tìm kiếm học thuật", scholar: "Scholar & OCR Lab", glossary: "Từ điển Phật học", map: "Bản đồ giáo pháp", provenance: "Editorial & Trust Center", practice: "Thiền đường số", rituals: "Nghi thức căn bản", chanting: "Phòng tụng niệm", audio: "Thư viện nghe", schedule: "Lịch tu học", temple: "Trung tâm Phật sự Việt Nam", vietnam: "Phật giáo Việt Nam", profile: "Hồ sơ tu học", request: "Thỉnh kinh", talks: "Pháp thoại Observatory", circles: "Nhóm đọc riêng tư", qna: "HH Phật học có nguồn", journal: "Nhật ký mã hóa", accessibility: "Trợ năng", "data-control": "Tủ dữ liệu", "davinci-resolve": "Tool", "media-design": "Media & Design", "graphic-design": "Thiết kế đồ họa", vector: "Vector & Motion Core", "quick-motion": "Motion Maker", animation: "Animation 2D", "state-machine": "State Machine & Data Binding", "3d": "3D Scene Studio", mockup: "3D Device Mockup", character: "Character Creator 2.0", prototype: "UI/UX Prototype", motion: "Motion & Video", adaptive: "Adaptive Design", projects: "Project & Version Vault", collaboration: "Live Collaboration", "dev-ai": "Dev Mode & Controlled AI", composer: "Universal Scene Composer", "dev-tools": "DEV", work: "Công việc", communication: "Giao tiếp", analytics: "Phân tích", admin: "Admin Panel", learn: "Học tập", "focus-room": "Phòng học tập trung", paths: "Lộ trình cá nhân", mastery: "Skill Graph", review: "Smart Review", mistakes: "Mistake Notebook", lesson: "Lesson Player", coach: "AI Learning Coach", assessments: "Kiểm tra & Chứng chỉ", classroom: "Classroom", "study-together": "Study Together", passport: "Learning Passport", english: "HH English", japanese: "HH Japanese", chinese: "HH Chinese", dictionary: "Từ điển", kanji: "Kanji", grammar: "Ngữ pháp", reader: "Đọc hiểu", jlpt: "Luyện JLPT", notebook: "Sổ tay & SRS", conversation: "Hội thoại", galaxy: "English Galaxy", lab: "19 chế độ học", plan: "Kế hoạch hôm nay", career: "Tiếng Anh chuyên ngành", survey: "Khảo sát nghề nghiệp", placement: "Kiểm tra xếp lớp", vocabulary: "Sổ từ vựng", speaking: "Phát âm", writing: "Luyện viết", progress: "Tiến độ", tools: "Công cụ", settings: "Cài đặt", support: "Ủng hộ nhà phát triển" };
    Object.assign(crumbLabels, { play: "HH Play", arcade: "Arcade Galaxy", party: "Party Room", watch: "Watch Party", story: "Story Universe", escape: "Escape Room", rhythm: "Rhythm Arena", pet: "HH Virtual Pet", chill: "Chill Rooms", quiz: "Quiz Arena", game: "Game · EonWild", world: "Thế giới sống", species: "Eon Codex", ecosystem: "Lưới sinh thái", timeline: "Eon Atlas", expeditions: "Thám hiểm", lineage: "Dòng gene", observer: "Observer & Replay", network: "Multiplayer Readiness" });
    if (route === "/universe/timeline" || route.startsWith("/universe/timeline/")) crumbLabels.timeline = "Dòng thời gian Vũ trụ";
    crumbLabels["social-media-tools"] = "Công cụ truyền thông xã hội";
    crumbLabels["focus-room"] = "Phòng học tập trung";
    crumbLabels["study-together"] = "Học cùng nhau";
    crumbLabels.platform = "Trang chủ";
    if (crumbs[0] === "multiverse") {
      Object.assign(crumbLabels, { gallery: "Phòng tranh", universe: "Vũ trụ", shared: "Ảnh chia sẻ", timeline: "Timeline", journal: "Nhật ký", settings: "Lưu & chia sẻ", overview: "Tổng quan", internet: "Internet", dna: "Universe DNA" });
      if (["universe", "shared"].includes(crumbs[1]) && crumbs[2]) crumbLabels[crumbs[2]] = "Thực tại";
    }
    if (crumbs[0] === "all-game") { crumbLabels["all-game"] = "All Game"; (groups.find(item => item.id === "all-game")?.pages || []).forEach(item => { crumbLabels[item.id] = item.title; }); }
    if (crumbs[0] === "rubik") { crumbLabels.rubik = "Giải Rubik"; (groups.find(item => item.id === "rubik")?.pages || []).forEach(item => { crumbLabels[item.id] = item.title; }); }
    if (crumbs[0] === "patin") Object.assign(crumbLabels, { patin: "Patin", videos: "Học qua video", map: "Bản đồ nền tảng", competition: "Thi đấu", routine: "Tổ hợp & chuẩn bị", skills: "Kỹ năng", disciplines: "Bộ môn", speed: "Speed", slide: "Slide", slalom: "Slalom", studio: "Minh họa", path: "Lộ trình", gear: "Giày & an toàn", journal: "Nhật ký tập", resources: "Tra cứu" });
    const knownTools = [...creativeStudioItems, ...mediaStudioItems, ...developerToolItems, ...musicAIAllPageItems, ...workGalaxyPageItems, ...davinciResolvePages];
    const routeTools = crumbs[0] === "patin" ? (groups.find((item) => item.id === "patin")?.pages || []) : crumbs[0] === "create" ? creativeStudioItems : crumbs[0] === "music-ai" ? musicAIAllPageItems : crumbs[0] === "davinci-resolve" ? davinciResolvePages : crumbs[0] === "media-design" ? mediaStudioItems : crumbs[0] === "graphic-design" ? graphicDesignPages : crumbs[0] === "dev-tools" ? developerAllToolItems : crumbs[0] === "work" ? workGalaxyPageItems : knownTools;
    const lawCrumbs = { library: "Kho văn bản", articles: "Tra cứu điều luật", fields: "Lĩnh vực", status: "Hiệu lực", ask: "Hỏi đáp AI", updates: "Cập nhật", saved: "Đã lưu", document: "Văn bản" };
    let crumbRoute = "";
    breadcrumb.innerHTML = route === "/home" ? `<button type="button" data-app-route="/platform">HH Platform</button><span aria-hidden="true">›</span><button type="button" aria-current="page">HH Galaxy</button>` : [`<button type="button" data-app-route="/platform">HH Platform</button>`, ...crumbs.map((crumb, index) => {
      crumbRoute += `/${crumb}`;
      const isCurrent = index === crumbs.length - 1;
      const label = isCurrent && module?.title ? module.title : (crumbs[0] === "vietnam-law" && lawCrumbs[crumb]) || routeTools.find((item) => item.id === crumb)?.title || crumbLabels[crumb] || crumb;
      return `<span aria-hidden="true">›</span><button type="button" ${isCurrent ? "aria-current=page" : `data-app-route="${safeText(crumbRoute)}"`}>${safeText(label)}</button>`;
    })].join("");
    pageActions.innerHTML = module ? `<button type="button" data-app-route="/tools">Tất cả công cụ</button><button class="app-primary-action" type="button" data-shell-favorite="${module.id}">☆ Yêu thích</button>` : "";
    if (contextBar) {
      const group = groups.find((item) => navigationItemMatchesRoute(item, route));
      const navigationSection = navigationSectionForRoute(route);
      pageHeader.querySelector(".app-page-header__eyebrow").textContent = navigationSection?.label || group?.label || "HH Platform";
      contextBar.hidden = route === "/home" || route === "/favorites" || route === "/recent";
      if (contextGroup) contextGroup.textContent = (navigationSection?.label || group?.label || "HH Platform").toUpperCase();
      if (contextLabel) contextLabel.textContent = title;
      const contextStatus = contextBar.querySelector(".app-context-bar__status");
      if (contextStatus) contextStatus.innerHTML = route === "/focus-room" || route.split("?")[0] === "/learn/study-together" ? "<i></i> Trong Học tập &amp; Ngôn ngữ" : "<i></i> Màn hình độc lập";
    }
  };
  const syncCoreLayer = () => {
    const value = "platform";
    shell.dataset.hhLayer = value;
    shell.dataset.hhProduct = value === "platform" ? "core" : "galaxy";
    document.body.dataset.hhLayer = value;
    document.body.dataset.hhProduct = value === "platform" ? "core" : "galaxy";
    syncMobileSidebarDock();
  };
  const platformSafeRoute = (input) => {
    const value = String(input || "").trim();
    if (!value) return input;
    const route = value.split("?")[0];
    const gateway = window.HHCoreGateway;
    if (route === "/galaxy") return gateway?.gatewayRoute || "/home";
    // Legacy tools use /home for the application Home action. The explicit
    // /galaxy registry entry above opens the embedded module instead.
    if (route === "/home") return gateway?.platformEntryRoute || "/platform";
    return input;
  };
  const grantCoreAccessFromGateway = (request = {}) => {
    return isUnlocked() && request.source === "hh-core" && (request.route || "/platform") === "/platform";
  };
  const routeFromHash = () => {
    const hash = location.hash.replace(/^#/, "") || "/platform";
    const rawRoute = hash === "top" || hash === "account" ? "/platform" : (hash.startsWith("/") ? hash : `/${hash}`);
    const route = rawRoute === "/entertainment" || rawRoute.startsWith("/entertainment/") || rawRoute === "/character-3d" || rawRoute.startsWith("/character-3d/") ? "/platform" : rawRoute;
    const gateway = window.HHCoreGateway;
    syncCoreLayer();
    if (!gateway?.resolveRoute) {
      history.replaceState({}, document.title, `${location.pathname}${location.search}#/platform`);
      return "/platform";
    }
    const resolution = gateway.resolveRoute(route);
    // Preserve valid deep-link queries, but canonicalize aliases and unknowns.
    const suffix = !resolution.redirected && hash.includes("?") ? `?${hash.split("?").slice(1).join("?")}` : "";
    const destination = `${resolution.route}${suffix}`;
    if (location.hash !== `#${destination}`) {
      history.replaceState({}, document.title, `${location.pathname}${location.search}#${destination}`);
    }
    return destination;
  };
  let cosmicLoaderRoute = "";
  let cosmicLoaderHideTimer = 0;
  let cosmicLoaderPhaseTimers = [];
  let cosmicLoaderRun = 0;
  const cosmicLoaderMessages = {
    home: "Đang đồng bộ Command Center và trạng thái hệ thống...",
    create: "Đang kết nối Universal Project và Creative Core...",
    "music-ai": "Đang nạp Music Galaxy, dự án và audio engine...",
    "davinci-resolve": "Đang tải Media Pool, timeline và bộ kết xuất video trên web...",
    "media-design": "Đang chuẩn bị Media Cosmos và thư viện tài nguyên...",
    "graphic-design": "Đang khởi tạo canvas, layer và bộ máy đồ họa...",
    dev: "Đang nạp Developer Galaxy và môi trường công cụ...",
    work: "Đang đồng bộ dự án, nhiệm vụ và lịch làm việc...",
    communication: "Đang kết nối tin nhắn, kênh và cộng tác realtime...",
    google: "Đang mở Google Search và khôi phục lịch sử tra cứu...",
    "youtube-main": "Đang mở YouTube, thư viện và hàng đợi video...",
    discord: "Đang kết nối Discord OAuth, server và kênh cộng đồng...",
    insights: "Đang tổng hợp dữ liệu và bảng phân tích...",
    admin: "Đang xác minh quyền và tải trung tâm quản trị...",
    learn: "Đang chuẩn bị lộ trình và dữ liệu học tập...",
    "study-together": "Đang mở phòng học nhóm và kiểm tra cấu hình LiveKit...",
    english: "Đang nạp bài học và tiến độ HH English...",
    japanese: "Đang nạp Từ điển, Kanji, ngữ pháp và lộ trình JLPT...",
    chinese: "Đang mở HH Chinese, Pinyin Lab, Hán tự và lộ trình HSK...",
    "phat-phap": "Đang mở trung tâm tu học, kiểm tra nguồn và khôi phục thời khóa riêng tư...",
    patin: "Đang tải thư viện kỹ năng, thiết bị và nhật ký Patin...",
    fortune: "Đang mở không gian Tarot, cung hoàng đạo và nhật ký suy ngẫm...",
    "play-center": "Đang mở HH Play, khôi phục điểm số và chuẩn bị trải nghiệm giải trí cục bộ...",
    "all-game": "Đang mở thư viện All Game...",
    rubik: "Đang mở bài học và thư viện công thức Rubik…",
    "eonwild-game": "Đang tái tạo Trái Đất Muôn Thời, lưới sinh thái và vòng đời động vật...",
    draw: "Đang mở Chromatic Studio và chuẩn bị 16 brush engine đa sắc...",
    remote: "Đang thiết lập không gian Remote, WebRTC và kết nối thiết bị P2P...",
    "chat-ai": "Đang khởi tạo HH Intelligence, lịch sử hội thoại và công cụ đa phương thức...",
    system: "Đang kiểm tra cấu hình và dịch vụ hệ thống...",
    support: "Đang mở trung tâm hỗ trợ và thanh toán an toàn..."
  };
  const describeRouteFeedback = (route) => {
    const normalized = String(route || "/home").split("?")[0];
    const parts = normalized.split("/").filter(Boolean);
    const group = groups.find((item) => navigationItemMatchesRoute(item, normalized)) || groups[0];
    const routePage = group?.id === "music-ai"
      ? musicAIAllPageItems.find((item) => item.route === normalized || item.routes?.includes(normalized))
      : (group?.pages || []).find((item) => item.route === normalized);
    const studioItem = (group?.studioItems || []).find((item) => item.id === parts[1]);
    const moduleItem = moduleById(parts.at(-1));
    const title = routePage?.title || studioItem?.title || moduleItem?.title || group?.label || "HH Platform";
    const icon = routePage?.icon || studioItem?.icon || group?.icon || "H";
    const kind = ({
      home: "home", create: "draw", draw: "draw", "music-ai": "music", "davinci-resolve": "media",
      "media-design": "media", "graphic-design": "media", dev: "dev", work: "data", insights: "data",
      communication: "network", google: "network", "youtube-main": "media", discord: "discord", remote: "network",
      "chat-ai": "ai", learn: "learning", "study-together": "learning", english: "english", japanese: "japanese", chinese: "chinese", "phat-phap": "dharma",
      patin: "play", fortune: "fortune", "play-center": "play", "eonwild-game": "play", admin: "data", system: "data", support: "home"
    })[group?.id] || "home";
    const secondary = ({ home: "#ffd166", ai: "#ff58c8", draw: "#ff5dc8", music: "#63f2b3", media: "#ff5f9e", dev: "#63f2b3", data: "#ffd166", network: "#5b8cff", discord: "#ff62c7", learning: "#9c72ff", english: "#a673ff", japanese: "#ffca69", chinese: "#ff6f78", fortune: "#ff58c8", play: "#ff68c7", dharma: "#983b22" })[kind] || "#ff63c9";
    return {
      accent: group?.accent || "#62e9f2",
      secondary,
      eyebrow: kind === "dharma" ? "PHẬT PHÁP · TRUNG TÂM TU HỌC" : `${group?.label || "HH Platform"} · COSMIC NAVIGATION`,
      icon: String(icon || "H").replace(/[^\p{L}\p{N}✦♫⌂◇◈⚙♥☸]/gu, "").slice(0, 2) || "H",
      kind,
      message: cosmicLoaderMessages[group?.id] || "Đang chuẩn bị giao diện và dữ liệu cần thiết...",
      title
    };
  };
  const cosmicMotionMode = () => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.body.classList.contains("app-reduce-motion") || document.body.dataset.appEffects === "off") return "static";
    return document.body.dataset.appEffects === "full" ? "cinematic" : "balanced";
  };
  const clearCosmicLoaderTimers = () => {
    cosmicLoaderPhaseTimers.forEach((timer) => clearTimeout(timer));
    cosmicLoaderPhaseTimers = [];
    clearTimeout(cosmicLoaderHideTimer);
  };
  const setCosmicLoaderPhase = (phase, progress, message = "") => {
    if (!cosmicRouteLoader) return;
    cosmicRouteLoader.style.setProperty("--loader-progress", `${Math.max(0, Math.min(100, progress))}%`);
    if (message && cosmicLoaderStatus) cosmicLoaderStatus.textContent = message;
    cosmicRouteLoader.querySelectorAll("[data-cosmic-loader-step]").forEach((step, index) => {
      step.classList.toggle("is-done", index < phase);
      step.classList.toggle("is-active", index === phase);
    });
  };
  const hideCosmicRouteLoaderImmediately = (outcome = "cancelled") => {
    if (!cosmicRouteLoader) return;
    const startedAt = Number(cosmicRouteLoader.dataset.transitionStartedAt || 0);
    if (startedAt) {
      cosmicRouteLoader.dataset.lastTransitionDuration = String(Math.max(0, Date.now() - startedAt));
      cosmicRouteLoader.dataset.lastTransitionKind = cosmicRouteLoader.dataset.transitionKind || "home";
      cosmicRouteLoader.dataset.lastTransitionOutcome = outcome;
      delete cosmicRouteLoader.dataset.transitionStartedAt;
      window.dispatchEvent(new CustomEvent(outcome === "complete" ? "hh:route-transition-complete" : "hh:route-transition-cancel", { detail: { route: cosmicLoaderRoute, kind: cosmicRouteLoader.dataset.lastTransitionKind, outcome } }));
    }
    cosmicRouteLoader.dataset.transitionState = "idle";
    cosmicLoaderRun += 1;
    clearCosmicLoaderTimers();
    cosmicRouteLoader.classList.remove("is-active", "is-departing", "is-arriving", "is-complete", "is-error");
    cosmicRouteLoader.hidden = true;
    cosmicRouteLoader.setAttribute("aria-hidden", "true");
    cosmicLoaderRoute = "";
  };
  const showCosmicRouteLoader = (route = routeFromHash()) => {
    if (!cosmicRouteLoader) return;
    const normalized = String(route || "/home").split("?")[0];
    if (document.body.classList.contains("hh-surface-pending") || document.body.classList.contains("hh-surface-releasing")) {
      hideCosmicRouteLoaderImmediately("superseded");
      return;
    }
    const continuing = cosmicRouteLoader.classList.contains("is-active") && cosmicLoaderRoute === normalized;
    const meta = describeRouteFeedback(normalized);
    const run = ++cosmicLoaderRun;
    const motion = cosmicMotionMode();
    const previousTitle = pageHeader.querySelector("h1")?.textContent?.trim() || "HH Platform";
    clearCosmicLoaderTimers();
    cosmicLoaderRoute = normalized;
    cosmicRouteLoader.hidden = false;
    cosmicRouteLoader.setAttribute("aria-hidden", "false");
    cosmicRouteLoader.classList.remove("is-arriving", "is-complete", "is-error");
    cosmicRouteLoader.classList.add("is-departing");
    cosmicRouteLoader.dataset.transitionKind = meta.kind;
    cosmicRouteLoader.dataset.motion = motion;
    cosmicRouteLoader.dataset.transitionState = "departing";
    cosmicRouteLoader.dataset.transitionStartedAt = String(Date.now());
    cosmicRouteLoader.style.setProperty("--loader-accent", meta.accent);
    cosmicRouteLoader.style.setProperty("--loader-secondary", meta.secondary);
    cosmicRouteLoader.style.setProperty("--transit-duration", motion === "cinematic" ? "520ms" : motion === "balanced" ? "340ms" : "40ms");
    if (cosmicLoaderIcon) cosmicLoaderIcon.textContent = meta.icon;
    if (cosmicLoaderEyebrow) cosmicLoaderEyebrow.textContent = meta.eyebrow;
    if (cosmicLoaderTitle) cosmicLoaderTitle.textContent = meta.title;
    if (cosmicLoaderFrom) cosmicLoaderFrom.textContent = continuing ? cosmicLoaderFrom.textContent : previousTitle;
    if (cosmicLoaderTo) cosmicLoaderTo.textContent = meta.title;
    window.dispatchEvent(new CustomEvent("hh:route-transition-start", { detail: { route: normalized, kind: meta.kind, motion } }));
    if (!continuing) {
      setCosmicLoaderPhase(0, 16, meta.message);
    } else {
      setCosmicLoaderPhase(1, 54, meta.message);
    }
    // hidden -> visible and route replacement used to happen in the same
    // frame, so Chromium could skip painting the card and only show the dark
    // backdrop. Force the visible state now; the router waits for the paint
    // barrier below before replacing the workspace.
    void cosmicRouteLoader.getBoundingClientRect();
    cosmicRouteLoader.classList.add("is-active");
    requestAnimationFrame(() => {
      if (run === cosmicLoaderRun) cosmicRouteLoader.dataset.transitionPaintedAt = String(Date.now());
    });
    cosmicLoaderPhaseTimers.push(
      // A failed CDN request must never leave a full-screen overlay trapping
      // the user. The route placeholder/error remains available underneath.
      setTimeout(() => {
        if (run !== cosmicLoaderRun) return;
        hideCosmicRouteLoaderImmediately("timeout");
        document.body.classList.remove("app-route-changing");
        routeProgress?.setAttribute("aria-hidden", "true");
      }, 8000)
    );
  };
  const finishCosmicRouteLoader = ({ error = false, message = "" } = {}) => {
    if (!cosmicRouteLoader || cosmicRouteLoader.hidden || !cosmicRouteLoader.classList.contains("is-active")) return;
    if (document.body.classList.contains("hh-surface-pending") || document.body.classList.contains("hh-surface-releasing")) {
      hideCosmicRouteLoaderImmediately("singularity");
      return;
    }
    const run = cosmicLoaderRun;
    const motion = cosmicRouteLoader.dataset.motion || "balanced";
    clearCosmicLoaderTimers();
    setCosmicLoaderPhase(2, 100, error ? (message || "Workspace chưa thể khởi tạo.") : "Workspace đã sẵn sàng.");
    cosmicRouteLoader.classList.toggle("is-error", error);
    cosmicRouteLoader.classList.remove("is-departing");
    cosmicRouteLoader.classList.add("is-arriving");
    cosmicRouteLoader.dataset.transitionState = "arriving";
    if (!error) cosmicRouteLoader.classList.add("is-complete");
    const duration = motion === "cinematic" ? 540 : motion === "balanced" ? 360 : 50;
    cosmicLoaderHideTimer = window.setTimeout(() => {
      if (run === cosmicLoaderRun) hideCosmicRouteLoaderImmediately(error ? "error" : "complete");
    }, duration);
  };
  window.HHCosmicRouteLoader = Object.freeze({
    start: (route) => showCosmicRouteLoader(route),
    finish: () => finishCosmicRouteLoader(),
    fail: (message) => finishCosmicRouteLoader({ error: true, message })
  });
  const beginRouteFeedback = (route = routeFromHash()) => {
    document.body.classList.add("app-route-changing");
    routeProgress?.setAttribute("aria-hidden", "false");
    showCosmicRouteLoader(route);
    if (routeAnnouncer) routeAnnouncer.textContent = `Đang mở ${route.split("/").filter(Boolean).at(-1) || "trang chủ"}`;
  };
  const endRouteFeedback = () => {
    document.body.classList.remove("app-route-changing");
    routeProgress?.setAttribute("aria-hidden", "true");
    finishCosmicRouteLoader();
    if (routeAnnouncer) routeAnnouncer.textContent = `${pageHeader.querySelector("h1")?.textContent || "Trang"} đã sẵn sàng`;
  };
  const finalizeRouteRender = (route) => {
    const home = ["/platform", "/home"].includes(route.split("?")[0]);
    document.title = home ? siteTitle : `${pageHeader.querySelector("h1").textContent} | HH Platform`;
    workspace.scrollTop = 0;
    requestAnimationFrame(() => {
      document.querySelector(".app-main")?.scrollTo({ top: 0, left: 0, behavior: "auto" });
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    });
    legacyMain.hidden = true;
    renderedRoute = route;
    document.documentElement.dataset.hhRouteReady = route;
    window.HHGalaxyShell?.syncRoute?.(route);
    window.dispatchEvent(new CustomEvent("hh:route-rendered", { detail: { route } }));
    if (route !== "/home" || document.querySelector('[data-glu], [data-gha-home-ai-host], [data-shell-view="home"].hgc-active #homeGalaxyCommandRoot [data-hgc-root]')) {
      window.HHSurfaceBoot?.release?.(route === "/home" ? "home" : "app", { route });
    }
  };
  const routePathOnly = (value) => String(value || "").split("?")[0];
  const releaseSupportLayout = (route) => {
    if (routePathOnly(route) === "/support") return;
    // Support owns a one-screen shell and deliberately locks the shared
    // scroll containers. Release that ownership before a target route starts
    // loading, otherwise every following workspace inherits Support's hidden
    // breadcrumb, mobile dock and overflow rules until the page is reloaded.
    window.HHSupportPage?.unmount?.();
    document.body.classList.remove("app-support-route");
  };
  const connectedWorkspaceHost = (selector) => {
    const host = workspace?.querySelector?.(selector) || null;
    if (!host?.isConnected) return null;
    if (typeof workspace?.contains === "function" && !workspace.contains(host)) return null;
    return host;
  };
  const hasLiveSameRouteWorkspace = (route) => {
    const routePath = routePathOnly(route);
    if (!routePath || routePath !== routePathOnly(renderedRoute) || routePath !== routePathOnly(activeRoute)) return false;
    // PDF and math-topic deep links can change context on the same workspace path.
    if ((routePath === "/mathcore" || routePath.startsWith("/mathcore/")) && route !== renderedRoute) return false;
    if ((routePath === "/vietnam-law" || routePath.startsWith("/vietnam-law/")) && route !== renderedRoute) return false;
    if (routePath === "/multiverse" || routePath.startsWith("/multiverse/")) return false;

    const layerOneHost = connectedWorkspaceHost("[data-hh-galaxy-layer-one-host]");
    if (layerOneHost?.querySelector?.(".hh-galaxy-app")) {
      const state = window.HHGalaxyLayerOne?.getState?.();
      if (state?.mounted === true && routePathOnly(state.route) === routePath) return true;
    }

    const galaxyHomeHost = connectedWorkspaceHost("[data-galaxy-home-ai-host], [data-gha-home-ai-host]");
    if (galaxyHomeHost?.querySelector?.("[data-gha-root]")) {
      const state = window.HHGalaxyHomeAI?.getState?.();
      if (state?.mounted === true && routePathOnly(state.route) === routePath) return true;
    }

    const galaxyDomainHost = connectedWorkspaceHost("[data-galaxy-domain-host]");
    if (galaxyDomainHost) {
      const planetState = galaxyDomainHost.querySelector?.("[data-ghph-root]")
        ? window.HHGalaxyPlanetHubs?.getState?.()
        : null;
      if (planetState?.mounted === true && routePathOnly(planetState.route) === routePath) return true;

      const communityState = galaxyDomainHost.querySelector?.("[data-gcs-root]")
        ? window.HHGalaxyCommunityShowcase?.getState?.(galaxyDomainHost)
        : null;
      if (communityState?.mounted === true && routePathOnly(communityState.route) === routePath) return true;

      const desktopState = galaxyDomainHost.querySelector?.("[data-gwd-root]")
        ? window.HHGalaxyWebDesktop?.getState?.(galaxyDomainHost)
        : null;
      if (desktopState?.mounted === true && routePathOnly(desktopState.route) === routePath) return true;

      const domainState = galaxyDomainHost.querySelector?.("[data-gdv-root]")
        ? window.HHGalaxyDomainViews?.getState?.(galaxyDomainHost)
        : null;
      if (domainState && routePathOnly(domainState.route) === routePath) return true;
    }

    if (routePath === "/youtube") {
      const youtubeHost = connectedWorkspaceHost("[data-youtube-hub-host]");
      const youtubeRoot = youtubeHost?.querySelector?.("[data-youtube-hub]");
      if (youtubeRoot && (window.HHYouTubeHub?.isMounted?.(youtubeHost) === true || youtubeHost.querySelector?.("[data-yh-player-frame]"))) return true;
    }

    if (routePath === "/google") {
      const googleHost = connectedWorkspaceHost("[data-google-hub-host]");
      if (googleHost?.querySelector?.("[data-google-hub]")) return true;
    }

    if (routePath === "/davinci-resolve/youtube" || routePath === "/davinci-resolve/youtube-batch") {
      const creatorHost = connectedWorkspaceHost("[data-davinci-resolve-host]");
      if (creatorHost?.querySelector?.(".ycg-shell[data-ycg-active]")) return true;
    }

    // A connected media/canvas island is already an active browser runtime.
    // Preserve it from unrelated ready events; loaders and error placeholders
    // contain no such live island and can still retry normally.
    const liveIsland = workspace?.querySelector?.("iframe[src], video, audio, canvas") || null;
    return Boolean(liveIsland?.isConnected && !liveIsland.closest?.(".app-route-loader, .app-simple-view, .app-runtime-error"));
  };
  const syncLiveGalaxyLayerOneRoute = (route) => {
    const routePath = routePathOnly(route);
    const previousPath = routePathOnly(renderedRoute || activeRoute);
    const gateway = window.HHCoreGateway;
    if (!routePath
      || gateway?.isGalaxyRoute?.(routePath) !== true
      || gateway?.isGalaxyRoute?.(previousPath) !== true) return false;
    const layerHost = connectedWorkspaceHost("[data-hh-galaxy-layer-one-host]");
    const layerOne = window.HHGalaxyLayerOne;
    const state = layerOne?.getState?.();
    if (!layerHost || state?.mounted !== true || gateway.isGalaxyRoute(state.route) !== true) return false;

    const entry = layerOne.routeManifest?.find?.((item) => item.route === routePath);
    if (!entry) return false;
    if (routePathOnly(state.route) !== routePath && !layerOne.syncRoute?.(routePath)) return false;

    // The Layer One runtime owns its shell and route-specific cleanup. Keep
    // the connected host intact and only synchronize the outer application
    // chrome, history state and accessibility announcement.
    activeRoute = routePath;
    rememberSidebarRoute(routePath);
    shell.dataset.activeSection = "home";
    document.body.classList.remove("app-single-module");
    renderNavigation();
    updateMobileNavigation();
    updatePageHeader(entry.title || entry.label || "HH Galaxy", entry.description || "Workspace độc lập thuộc lớp HH Galaxy.", routePath);
    finalizeRouteRender(routePath);
    return true;
  };
  const canKeepGalaxyLayerOneVisible = (route) => {
    const routePath = routePathOnly(route);
    const previousPath = routePathOnly(renderedRoute || activeRoute);
    const gateway = window.HHCoreGateway;
    if (gateway?.isGalaxyRoute?.(routePath) !== true || gateway?.isGalaxyRoute?.(previousPath) !== true) return false;
    const layerHost = connectedWorkspaceHost("[data-hh-galaxy-layer-one-host]");
    const layerOne = window.HHGalaxyLayerOne;
    const state = layerOne?.getState?.();
    const entry = layerOne?.routeManifest?.find?.((item) => item.route === routePath);
    const liveRoute = routePathOnly(state?.route);
    if (!layerHost || !entry || state?.mounted !== true || (liveRoute !== previousPath && liveRoute !== routePath)) return false;
    const loader = window.HHAssetLoader;
    return !loader?.isRouteReady || loader.isRouteReady(routePath) === true;
  };
  const renderRoute = () => {
    if (!isUnlocked()) return;
    let route = routeFromHash();
    if (route.split("?")[0] === "/learn/university") {
      route = "/university/study";
      history.replaceState({}, document.title, `${location.pathname}${location.search}#${route}`);
    }
    if (route === "/cosmic-observatory" || route.startsWith("/cosmic-observatory/")) {
      route = `/universe${route.slice("/cosmic-observatory".length)}`;
      history.replaceState({}, document.title, `${location.pathname}${location.search}#${route}`);
    }
    if (route === "/entertainment" || route.startsWith("/entertainment/") || route === "/character-3d" || route.startsWith("/character-3d/")) {
      route = "/home";
      history.replaceState({}, document.title, `${location.pathname}${location.search}#/home`);
    }
    if (route === "/communication/google-youtube") {
      route = "/google";
      history.replaceState({}, document.title, `${location.pathname}${location.search}#/google`);
    }
    if (route === "/analytics/admin-panel" || route.endsWith("/admin-panel")) {
      route = isCurrentUserAdmin() ? "/admin" : "/analytics";
      history.replaceState({}, document.title, `${location.pathname}${location.search}#${route}`);
    } else if ((route === "/admin" || route.startsWith("/admin/")) && !isCurrentUserAdmin()) {
      route = "/analytics";
      history.replaceState({}, document.title, `${location.pathname}${location.search}#${route}`);
    }
    releaseSupportLayout(route);
    if (hasLiveSameRouteWorkspace(route)) return;
    window.HHFeatureLab?.cleanup?.();
    if (route === activeRoute && routePathOnly(route) === "/learn/study-together" && window.HHStudyTogether?.activeHost?.()?.isConnected && window.HHStudyTogether?.activeOwner?.() === readCurrentAuthUser()?.id) return;
    if (syncLiveGalaxyLayerOneRoute(route)) return;
    cleanupGalaxyEngineTakeover();
    window.HHPlatformHome?.unmount?.();
    window.HHGalaxyLayerOne?.unmount?.();
    window.HHGalaxyCreatorStudio?.unmount?.();
    window.HHGalaxyHomeAI?.unmount?.();
    window.HHGalaxyCommunityShowcase?.unmount?.();
    window.HHGalaxyWebDesktop?.unmount?.();
    window.HHGalaxyDomainViews?.unmount?.();
    window.HHGalaxyPlanetHubs?.unmount?.();
    // The Home Cosmic OS owns a fixed command deck and temporarily applies
    // inline `overflow: clip` to #appMain. A hash transition can detach the
    // Home root before its observer gets the matching unmount callback,
    // leaving that lock on the next workspace (most visible in Universe,
    // whose 3D timeline intentionally extends below the first viewport).
    // Tear down the owner and restore only the exact properties it set before
    // rendering any non-Home route. This keeps Home's one-screen contract
    // while making every routed workspace scrollable again.
    if (route !== "/home") {
      window.HHHomeCosmicOS?.unmount?.();
      const appMain = document.querySelector(".app-main");
      if (appMain?.classList.contains("hco-command-active")) {
        appMain.classList.remove("hco-command-active");
        if (appMain.style.getPropertyValue("overflow-x") === "clip") appMain.style.removeProperty("overflow-x");
        if (appMain.style.getPropertyValue("overflow-y") === "clip") appMain.style.removeProperty("overflow-y");
        if (appMain.style.getPropertyValue("overscroll-behavior-y") === "none") appMain.style.removeProperty("overscroll-behavior-y");
      }
    }
    activeRoute = route;
    rememberSidebarRoute(route);
    document.body.classList.toggle("app-platform-home-route", route.split("?")[0] === "/platform");
    const activeGroup = groups.find((item) => navigationItemMatchesRoute(item, route));
    const activeNavigationSection = navigationSectionForRoute(route);
    shell.style.setProperty("--route-accent", activeNavigationSection?.accent || activeGroup?.accent || "#56eaff");
    shell.dataset.activeSection = activeNavigationSection?.id || activeGroup?.id || "home";
    document.body.classList.toggle("app-davinci-resolve-route", route === "/davinci-resolve" || route.startsWith("/davinci-resolve/"));
    document.body.classList.toggle("app-ai-video-remake-route", route === "/davinci-resolve/ai-video-remake");
    document.body.classList.toggle("app-image-text-route", route === "/davinci-resolve/image-text");
    document.body.classList.toggle("app-youtube-batch-route", route === "/davinci-resolve/youtube-batch");
    document.body.classList.toggle("app-facebook-page-route", route === "/davinci-resolve/facebook");
    document.body.classList.toggle("app-comic-motion-route", route === "/comic-motion-studio");
    document.body.classList.toggle("app-comic-reader-route", route === "/comic-reader");
    document.body.classList.toggle("app-cinema-route", route === "/cinema" || route.startsWith("/cinema/"));
    document.body.classList.toggle("app-music-library-route", route === "/music" || route.startsWith("/music/"));
    document.body.classList.toggle("app-copyright-route", route === "/copyright" || route.startsWith("/copyright/"));
    document.body.classList.toggle("app-media-design-route", route === "/media-design" || route.startsWith("/media-design/"));
    document.body.classList.toggle("app-graphic-design-route", route === "/graphic-design" || route.startsWith("/graphic-design/"));
    document.body.classList.toggle("app-graphic-design-tool-route", route.startsWith("/graphic-design/"));
    document.body.classList.toggle("app-dev-tools-route", route === "/dev-tools" || route.startsWith("/dev-tools/"));
    document.body.classList.toggle("app-all-tools-route", route === "/tools" || route.startsWith("/tools/"));
    document.body.classList.toggle("app-learning-route", (route === "/learn" || route.startsWith("/learn/")) && activeGroup?.id !== "study-together");
    document.body.classList.toggle("app-mathcore-route", route.split("?")[0] === "/mathcore" || route.startsWith("/mathcore/"));
    document.body.classList.toggle("app-vietnam-law-route", route.split("?")[0] === "/vietnam-law" || route.startsWith("/vietnam-law/"));
    document.body.classList.toggle("app-multiverse-route", route.split("?")[0] === "/multiverse" || route.startsWith("/multiverse/"));
    document.body.classList.toggle("app-university-route", route.split("?")[0] === "/university" || route.startsWith("/university/"));
    document.body.classList.toggle("app-study-together-route", activeGroup?.id === "study-together");
    document.body.classList.toggle("app-focus-study-route", route === "/focus-room");
    document.body.classList.toggle("app-english-route", route === "/english" || route.startsWith("/english/"));
    document.body.classList.toggle("app-japanese-route", route === "/japanese" || route.startsWith("/japanese/"));
    document.body.classList.toggle("app-chinese-route", route === "/chinese" || route.startsWith("/chinese/"));
    document.body.classList.toggle("app-dharma-route", route === "/phat-phap" || route.startsWith("/phat-phap/"));
    document.body.classList.toggle("app-fortune-route", route === "/fortune" || route.startsWith("/fortune/"));
    document.body.classList.toggle("app-play-route", route === "/play" || route.startsWith("/play/"));
    document.body.classList.toggle("app-cosmic-observatory-route", route === "/universe" || route.startsWith("/universe/"));
    document.body.classList.toggle("app-universe-route", route === "/universe" || route.startsWith("/universe/"));
    document.body.classList.toggle("app-eonwild-route", route === "/game" || route.startsWith("/game/"));
    document.body.classList.toggle("app-draw-route", route === "/draw" || route.startsWith("/draw/"));
    document.body.classList.toggle("app-remote-route", route === "/remote" || route.startsWith("/remote/"));
    document.body.classList.toggle("app-chat-ai-route", route === "/chat-ai" || route.startsWith("/chat-ai/"));
    document.body.classList.toggle("app-account-center-route", route.startsWith("/settings/account") || route === "/settings/user-dashboard" || route === "/settings/security-center");
    document.body.classList.toggle("app-settings-route", route === "/settings");
    document.body.classList.toggle("app-communication-route", route === "/communication" || route.startsWith("/communication/"));
    document.body.classList.toggle("app-search-route", route === "/google" || route === "/youtube");
    document.body.classList.toggle("app-discord-route", route === "/discord");
    document.body.classList.toggle("app-work-route", route === "/work" || route.startsWith("/work/"));
    document.body.classList.toggle("app-ai-script-route", route === "/create/ai-script");
    document.body.classList.toggle("app-creative-os-route", isCreativeOSRoute(route));
    document.body.classList.toggle("app-creative-route", route === "/create" || route.startsWith("/create/"));
    document.body.classList.toggle("app-music-ai-route", route === "/music-ai" || route.startsWith("/music-ai/"));
    document.body.classList.toggle("app-social-media-tools-route", route === "/social-media-tools" || route.startsWith("/social-media-tools/"));
    document.body.classList.toggle("app-capability-index-route", Boolean(featureHubRootRoutes[route]));
    if (route !== "/dev-tools" && !route.startsWith("/dev-tools/")) {
      window.HHDeveloperTools?.cleanup?.();
      window.HHDevProSuite?.cleanup?.();
    }
    if (route !== "/davinci-resolve" && !route.startsWith("/davinci-resolve/")) {
      window.HHDavinciResolveHub?.unmount?.();
      window.HHVideoBatchFactory?.unmount?.();
      window.HHYouTubeCreatorGalaxy?.cleanup?.();
      window.HHImageTextStudio?.unmount?.();
      window.HHFacebookPageCommandCenter?.unmount?.();
      window.HHTikTokCreatorGalaxy?.unmount?.();
    }
    if (route !== "/davinci-resolve/ai-video-remake") window.HHAIVideoRemakeStudio?.unmount?.();
    if (route !== "/comic-motion-studio") window.HHComicMotionStudio?.unmount?.();
    if (route !== "/comic-reader") window.HHComicReaderHub?.unmount?.();
    if (route !== "/cinema" && !route.startsWith("/cinema/")) window.HHCinemaHub?.unmount?.();
    if (route !== "/music" && !route.startsWith("/music/")) window.HHMusicLibrary?.unmount?.();
    if (route !== "/copyright" && !route.startsWith("/copyright/")) window.HHOpenMediaGovernance?.unmount?.();
    if (route !== "/english" && !route.startsWith("/english/")) window.HHEnglish?.unmount?.();
    if (route !== "/japanese" && !route.startsWith("/japanese/")) window.HHJapanese?.unmount?.();
    if (route !== "/chinese" && !route.startsWith("/chinese/")) window.HHChinese?.unmount?.();
    if (route !== "/focus-room") window.HHFocusRoom?.unmount?.();
    if (routePathOnly(route) !== "/learn/study-together" && !routePathOnly(route).startsWith("/learn/study-together/")) window.HHStudyTogether?.unmount?.();
    if (route !== "/phat-phap" && !route.startsWith("/phat-phap/")) window.HHPhatPhap?.unmount?.();
    if (route !== "/patin" && !route.startsWith("/patin/")) window.HHPatin?.unmount?.();
    if (route !== "/fortune" && !route.startsWith("/fortune/")) window.HHFortuneHub?.unmount?.();
    if (route !== "/play" && !route.startsWith("/play/")) window.HHPlay?.unmount?.();
    window.HHAllGame?.unmount?.();
    window.HHRubik?.unmount?.();
    if (route !== "/universe" && !route.startsWith("/universe/")) window.HHUniverse?.unmount?.();
    window.HHEonWild?.unmount?.();
    if (route !== "/draw" && !route.startsWith("/draw/")) window.HHDrawStudio?.unmount?.();
    if (route !== "/remote" && !route.startsWith("/remote/")) window.HHRemoteHub?.unmount?.();
      if (route !== "/chat-ai" && !route.startsWith("/chat-ai/")) window.HHChatAI?.unmount?.();
      if (!route.startsWith("/settings/account") && route !== "/settings/user-dashboard" && route !== "/settings/security-center") window.HHAccountCenter?.unmount?.();
    if (route !== "/settings") window.HHSettingsStudio?.unmount?.();
    if (route !== "/google") window.HHGoogleHub?.unmount?.();
    if (route !== "/youtube") window.HHYouTubeHub?.unmount?.();
    if (route !== "/discord") window.HHDiscordHub?.unmount?.();
    window.HHSearchWatch?.close?.();
    if (route !== "/communication") window.HHCommunicationOverview?.unmount?.();
    const communicationView = route === "/communication" ? "command-center" : route.split("/").filter(Boolean)[1];
    if (!(route === "/communication" || window.HHCommunicationSuite?.supports?.(communicationView))) window.HHCommunicationSuite?.unmount?.();
    window.HHUniversity?.unmount?.();
    window.HHMultiverse?.unmount?.();
    window.HHVietnamLaw?.unmount?.();
    window.HHMathCoreAI?.unmount?.();
    const learningView = route === "/learn" ? "today" : route.split("/").filter(Boolean)[1];
    if (!(route === "/learn" || window.HHSchool?.supports?.(learningView))) window.HHSchool?.unmount?.();
    if (route !== "/system") window.HHSystemPlatform?.unmount?.();
    if (!(route === "/work" || workGalaxyPageItems.some((item) => item.route === route))) window.HHWorkCenter?.unmount?.();
    if (route !== "/music-ai" && !route.startsWith("/music-ai/")) {
      window.HHMusicAutopilot?.unmount?.();
      window.HHMusicAIStudio?.unmount?.();
      window.HHMusicProductionSuite?.unmount?.();
    }
    if (route !== "/graphic-design" && !route.startsWith("/graphic-design/")) window.HHGraphicDesign?.unmount?.();
    if (!isCreativeOSRoute(route)) window.HHCreativeOS?.unmount?.();
    if (route !== "/social-media-tools" && !route.startsWith("/social-media-tools/")) window.HHSocialMediaTools?.unmount?.();
    setUser();
    renderNavigation();
    requestAnimationFrame(() => {
      const sidebar = navigation.closest(".app-sidebar");
      const activeItem = navigation.querySelector(".app-sidebar__subitem.is-active, .app-sidebar__studio-item.is-active, .app-sidebar__item.is-active");
      if (!sidebar || !activeItem) return;
      if (route === "/home") sidebar.scrollTo({ top: 0, behavior: "auto" });
      else activeItem.scrollIntoView({ block: "nearest", behavior: "auto" });
    });
    updateMobileNavigation();
    const routePath = route.split("?")[0];
    const parts = routePath.split("/").filter(Boolean);
    const possibleId = parts.at(-1);
    const module = moduleById(possibleId);
    document.body.classList.toggle("app-single-module", !isCreativeOSRoute(route) && Boolean(module));
    const galaxyViewsEnabled = Boolean(window.HHGalaxyShell?.isEnabled?.());
    const isGalaxyLayerOneRoute = galaxyViewsEnabled
      && window.HHCoreGateway?.isGalaxyRoute?.(routePath) === true;
    const isGalaxyHomeRoute = galaxyViewsEnabled && !isGalaxyLayerOneRoute && (routePath === "/home/dashboard" || routePath === "/create/ai-center" || routePath === "/chat-ai" || routePath.startsWith("/chat-ai/"));
    const isGalaxyDomainRoute = galaxyViewsEnabled && (routePath === "/create/workflow"
      || routePath === "/work/automation-lab"
      || routePath === "/work/projects-tasks"
      || routePath === "/communication/community"
      || routePath === "/music/ambient"
      || routePath === "/system/desktop");
    if (routePath === "/platform") {
      updatePageHeader("Trang chủ HH Platform", "Học tập, tra cứu thông tin, sáng tạo và giải trí trên Hoang8.com.", route);
      mountPlatformHome();
    } else if (isGalaxyHomeRoute) {
      const galaxyHomeMeta = route === "/home"
        ? ["HH Galaxy Map", "Bản đồ trực quan dẫn tới toàn bộ chức năng thật trong HH Platform."]
        : route === "/home/dashboard"
          ? ["Dashboard cá nhân", "Công việc, dự án, ghi chú, focus và dung lượng dựa trên dữ liệu của thiết bị."]
          : route === "/create/ai-center"
            ? ["AI Universe", "Không gian dẫn tới Chat AI, Prompt Studio, Image AI và Script Generator hiện có."]
            : ["HH AI Copilot", "Chat AI thật với lịch sử, provider, upload, voice và streaming hiện có."];
      updatePageHeader(galaxyHomeMeta[0], galaxyHomeMeta[1], route);
      workspace.innerHTML = '<div data-galaxy-home-ai-host></div>';
      const galaxyHost = workspace.firstElementChild;
      const mounted = window.HHGalaxyHomeAI?.mount?.(galaxyHost, {
        route,
        navigate: (nextRoute) => { location.hash = `#${platformSafeRoute(nextRoute)}`; },
        enterCore: (request = {}) => grantCoreAccessFromGateway(request),
        baseMount: (host, options = {}) => window.HHChatAI?.mount?.(host, {
          currentUser: readCurrentAuthUser(),
          apiBase: String(window.HH_REALTIME_URL || location.origin),
          newSession: Boolean(options.newSession)
        }),
        baseUnmount: () => window.HHChatAI?.unmount?.()
      });
      if (!mounted) mountSimpleView(galaxyHomeMeta[0], "Không thể khởi tạo lớp HH Galaxy cho workspace này.", '<button type="button" data-shell-retry-route>Thử lại</button>');
      if (route.startsWith("/chat-ai")) remember("chat-ai");
    } else if (isGalaxyLayerOneRoute) {
      const entry = window.HHGalaxyLayerOne?.routeManifest?.find?.((item) => item.route === routePath);
      updatePageHeader(entry?.title || entry?.label || "HH Galaxy", entry?.description || "Workspace độc lập thuộc lớp HH Galaxy.", route);
      workspace.innerHTML = '<div data-hh-galaxy-layer-one-host></div>';
      const layerHost = workspace.firstElementChild;
      const mounted = window.HHGalaxyLayerOne?.mount?.(layerHost, {
        route,
        embedded: true,
        user: readCurrentAuthUser(),
        universePersonal: {
          getFavorites: readSidebarFavorites, getPins: readSidebarPins, getRecent: readSidebarRecent,
          canPersonalize: (target) => Boolean(navigationItemForRoute(target)),
          toggleFavorite: (target) => {
            if (!navigationItemForRoute(target)) return false;
            const favorites = readSidebarFavorites();
            saveSidebarFavorites(favorites.includes(target) ? favorites.filter(item => item !== target) : [...favorites, target]);
            renderNavigation(); return true;
          },
          togglePin: (target) => {
            if (!navigationItemForRoute(target)) return false;
            const pins = readSidebarPins();
            if (!pins.includes(target) && pins.length >= 5) return false;
            saveSidebarPins(pins.includes(target) ? pins.filter(item => item !== target) : [...pins, target]);
            renderNavigation(); return true;
          }
        },
        navigate: (nextRoute) => { location.hash = `#${nextRoute}`; },
        mountHome: (homeHost, context = {}) => {
          const mountedHome = window.HHGalaxyHomeAI?.mount?.(homeHost, {
            route: context.route || "/home",
            storage: context.storage,
            embedded: true,
            navigate: (nextRoute) => { location.hash = `#${nextRoute}`; },
            enterCore: (request = {}) => grantCoreAccessFromGateway(request),
            baseMount: (host, options = {}) => window.HHChatAI?.mount?.(host, {
              currentUser: readCurrentAuthUser(),
              apiBase: String(window.HH_REALTIME_URL || location.origin),
              newSession: Boolean(options.newSession)
            }),
            baseUnmount: () => window.HHChatAI?.unmount?.()
          });
          if (!mountedHome) return false;
          return () => window.HHGalaxyHomeAI?.unmount?.(homeHost);
        },
        mountCreator: (creatorHost, context = {}) => {
          const result = window.HHGalaxyCreatorStudio?.mount?.(creatorHost, {
            route: context.route || "/galaxy/creator",
            storage: context.storage || window.localStorage
          });
          if (result === false || result == null) return false;
          return () => window.HHGalaxyCreatorStudio?.unmount?.(creatorHost);
        }
      });
      if (!mounted) mountSimpleView(entry?.title || "HH Galaxy", "Không thể khởi tạo workspace lớp 1.", '<button type="button" data-shell-retry-route>Thử lại</button>');
    } else if (isGalaxyDomainRoute) {
      const planetHub = window.HHGalaxyPlanetHubs?.canHandle?.(route) ? window.HHGalaxyPlanetHubs : null;
      const specializedView = window.HHGalaxyCommunityShowcase?.canHandle?.(route)
        ? window.HHGalaxyCommunityShowcase
        : window.HHGalaxyWebDesktop?.canHandle?.(route)
          ? window.HHGalaxyWebDesktop
          : null;
      const definition = Object.values(window.HHGalaxyDomainViews?.routes || {}).find((item) => item.canonical === routePath || item.aliases?.includes?.(routePath));
      const hubDefinition = planetHub?.ROUTES?.[planetHub.normalizeRoute?.(routePath)] || null;
      const specializedMeta = ["/communication/community", "/galaxy/community-showcase"].includes(routePath)
        ? { title: "Community Showcase", description: "Tác phẩm và tương tác chỉ hiển thị khi backend hoặc cache đã xác minh cung cấp dữ liệu." }
        : ["/system/desktop", "/galaxy/web-desktop"].includes(routePath)
          ? { title: "HH Web Desktop", description: "Desktop opt-in với launcher nhẹ, giới hạn tài nguyên và chỉ số thuộc tab hoặc origin hiện tại." }
          : null;
      updatePageHeader(hubDefinition?.label || specializedMeta?.title || definition?.title || "HH Galaxy Workspace", hubDefinition?.description || specializedMeta?.description || definition?.eyebrow || "Không gian chức năng dùng dữ liệu và engine thật.", route);
      workspace.innerHTML = '<div data-galaxy-domain-host></div>';
      const mounted = planetHub
        ? planetHub.mount?.(workspace.firstElementChild, {
          route,
          navigate: (nextRoute) => { location.hash = `#${platformSafeRoute(nextRoute)}`; },
          data: { account: readCurrentAuthUser() }
        })
        : specializedView
          ? specializedView.mount?.(workspace.firstElementChild, {
            route,
            apiBase: String(window.HH_REALTIME_URL || window.HH_API_BASE || ""),
            currentUser: readCurrentAuthUser(),
            navigate: (nextRoute) => { location.hash = `#${platformSafeRoute(nextRoute)}`; }
          })
        : window.HHGalaxyDomainViews?.mount?.(workspace.firstElementChild, {
          route,
          apiBase: String(window.HH_REALTIME_URL || ""),
          navigate: (nextRoute) => { location.hash = `#${platformSafeRoute(nextRoute)}`; },
          openEngine: ({ id, host }) => {
            if (!host) return false;
            if (id === "automation" || id === "projects") {
              const view = id === "automation" ? "automation-lab" : "projects-tasks";
              if (!window.HHWorkCenter?.supports?.(view)) return false;
              window.HHGalaxyDomainViews?.unmount?.(host);
              window.HHWorkCenter.mount(host, { view });
              galaxyEngineCleanup = () => window.HHWorkCenter?.unmount?.();
              return true;
            }
            if (id === "community" && window.HHCommunicationSuite?.supports?.("community")) {
              window.HHGalaxyDomainViews?.unmount?.(host);
              window.HHCommunicationSuite.mount(host, {
                view: "community",
                apiBase: REALTIME_URL,
                socketUrl: SOCKET_URL,
                currentUser: readCurrentAuthUser()
              });
              galaxyEngineCleanup = () => window.HHCommunicationSuite?.unmount?.();
              return true;
            }
            return false;
          }
        });
      if (!mounted) mountSimpleView(hubDefinition?.label || definition?.title || "HH Galaxy Workspace", "Không thể khởi tạo workspace Galaxy.", '<button type="button" data-shell-retry-route>Thử lại</button>');
    } else if (route === "/home") {
      updatePageHeader("Trang chủ", "Bắt đầu với các công cụ phù hợp cho công việc của bạn.", route);
      workspace.replaceChildren(dashboardHome);
      updateDashboard();
    } else if (route === "/social-media-tools" || route.startsWith("/social-media-tools/")) {
      updatePageHeader("Công cụ truyền thông xã hội", "61 công cụ sáng tạo, văn bản, liên kết, ảnh, video, xem trước, xuất asset và vận hành đa nền tảng bằng API chính thức khi có quyền.", route);
      pageActions.innerHTML = `<button type="button" data-app-route="/davinci-resolve/facebook">Facebook</button><button type="button" data-app-route="/davinci-resolve/tiktok">TikTok</button><button type="button" data-app-route="/davinci-resolve/youtube">YouTube</button>`;
      workspace.innerHTML = '<div data-social-media-tools-host></div>';
      if (window.HHSocialMediaTools?.mount) window.HHSocialMediaTools.mount(workspace.firstElementChild, { currentUser: readCurrentAuthUser(), navigate: (nextRoute) => { location.hash = `#${nextRoute}`; } });
      else mountSimpleView("Công cụ truyền thông xã hội", "Đang tải Social Creator OS…", "");
      remember("social-media-tools");
    } else if (route === "/work" || workGalaxyPageItems.some((item) => item.route === route)) {
      if (route === "/work") {
        updatePageHeader("Công việc", "Khám phá toàn bộ không gian quản lý task, dự án, kế hoạch, đội nhóm, tri thức, tự động hóa và portfolio.", route);
        mountFeatureGroupHub("work");
        remember("work");
        finalizeRouteRender(route);
        return;
      }
      const workView = route === "/work" ? "mission-control" : parts[1];
      const workPage = workGalaxyPageItems.find((item) => item.id === workView) || workGalaxyPageItems[0];
      updatePageHeader(workPage.title, workPage.description, route);
      pageActions.innerHTML = `<button type="button" data-app-route="/work/portfolio-observatory">Portfolio</button><button class="app-primary-action" type="button" data-work-capture>+ Tạo công việc</button>`;
      mountWorkOverview(workView);
    } else if (route === "/google" || route === "/youtube") {
      const isYouTube = route === "/youtube";
      const title = isYouTube ? "YouTube" : "Google";
      const description = isYouTube
        ? "Tìm, xem, lưu và sắp xếp video bằng YouTube Player cùng API chính thức trong một workspace độc lập."
        : "Tìm web, hình ảnh và tài liệu bằng Google Search Element/API chính thức trong một workspace độc lập.";
      updatePageHeader(title, description, route);
      pageActions.innerHTML = `<button type="button" data-app-route="${isYouTube ? "/google" : "/youtube"}">${isYouTube ? "Mở Google" : "Mở YouTube"}</button><button class="app-primary-action" type="button" data-search-workspace-focus>⌕ Tìm kiếm</button>`;
      // Locate the existing YouTube host anywhere in the workspace. A transient
      // status/placeholder node may be inserted before it during route updates;
      // relying on firstElementChild in that case would unnecessarily replace
      // the host and reload the active iframe.
      const activeYouTubeHost = isYouTube
        ? workspace.querySelector?.("[data-youtube-hub-host]") || null
        : null;
      const preserveYouTubePlayer = Boolean(activeYouTubeHost && window.HHYouTubeHub?.isMounted?.(activeYouTubeHost));
      if (!preserveYouTubePlayer) {
        workspace.innerHTML = isYouTube ? '<div data-youtube-hub-host></div>' : '<div data-google-hub-host></div>';
      }
      const searchHost = preserveYouTubePlayer ? activeYouTubeHost : workspace.firstElementChild;
      const mounted = isYouTube
        ? (window.HHYouTubeHub?.ensureMounted?.(searchHost) ?? window.HHYouTubeHub?.mount?.(searchHost))
        : window.HHGoogleHub?.mount?.(searchHost);
      if (!mounted) mountSimpleView(title, `Không thể khởi tạo ${title} Center.`, '<button type="button" data-shell-retry-route>Thử lại</button>');
      pageActions.querySelector("[data-search-workspace-focus]")?.addEventListener("click", () => (isYouTube ? window.HHYouTubeHub : window.HHGoogleHub)?.focus?.());
    } else if (route === "/discord") {
      updatePageHeader("Discord", "Liên kết tài khoản, mở server và trò chuyện an toàn bằng HH Discord Bot trong workspace riêng.", route);
      pageActions.innerHTML = `<a href="https://discord.com/app" target="_blank" rel="noopener">Mở Discord ↗</a><button class="app-primary-action" type="button" data-discord-workspace-focus>⌕ Tìm kiếm</button>`;
      workspace.innerHTML = '<div data-discord-hub-host></div>';
      const discordHost = workspace.firstElementChild;
      const mounted = window.HHDiscordHub?.mount?.(discordHost, { apiBase: String(window.HH_API_BASE || REALTIME_URL || location.origin) });
      if (!mounted) mountSimpleView("Discord", "Không thể khởi tạo Discord Center.", '<button type="button" data-shell-retry-route>Thử lại</button>');
      pageActions.querySelector("[data-discord-workspace-focus]")?.addEventListener("click", () => window.HHDiscordHub?.focus?.());
    } else if (route === "/communication" || (route.startsWith("/communication/") && window.HHCommunicationSuite?.supports?.(parts[1]))) {
      const communicationRouteView = route === "/communication" ? "command-center" : parts[1];
      const communicationMeta = window.HHCommunicationSuite?.views?.[communicationRouteView];
      updatePageHeader(communicationMeta?.title || "Giao tiếp", "Tin nhắn, kênh, cuộc gọi, cộng tác và thông báo trong một không gian realtime thống nhất.", route);
      pageActions.innerHTML = `<button type="button" data-app-route="/communication/unified-inbox">Hộp thư chung</button><button class="app-primary-action" type="button" data-app-route="/communication/messenger">Nhắn tin</button>`;
      workspace.innerHTML = '<div data-communication-suite-host></div>';
      if (window.HHCommunicationSuite?.mount) window.HHCommunicationSuite.mount(workspace.firstElementChild, {
        view: communicationRouteView,
        apiBase: REALTIME_URL,
        socketUrl: SOCKET_URL,
        currentUser: readCurrentAuthUser()
      });
      else mountCommunicationOverview();
    } else if (route === "/support") {
      updatePageHeader("Ủng hộ nhà phát triển", "Đóng góp minh bạch để duy trì máy chủ và phát triển các công cụ HH.", route);
      workspace.innerHTML = "";
      if (window.HHSupportPage?.mount) window.HHSupportPage.mount(workspace, { apiBase: REALTIME_URL });
      else mountSimpleView("Ủng hộ nhà phát triển", "Không thể tải giao diện ủng hộ. Vui lòng làm mới trang.", "");
    } else if (route === "/copyright" || route.startsWith("/copyright/")) {
      updatePageHeader("Bản quyền & giấy phép", "Kiểm tra quyền sử dụng, hồ sơ nguồn và gửi khiếu nại cho nội dung Phim hoặc Nhạc trên hoang8.com.", route);
      pageActions.innerHTML = `<button type="button" data-app-route="/cinema">Mở Phim</button><button type="button" data-app-route="/music">Mở Nhạc</button><button class="app-primary-action" type="button" data-copyright-email>Email bản quyền</button>`;
      workspace.innerHTML = '<div data-open-media-governance-host></div>';
      if (window.HHOpenMediaGovernance?.mount) window.HHOpenMediaGovernance.mount(workspace.firstElementChild, {
        apiBase: REALTIME_URL,
        currentUser: readCurrentAuthUser(),
        route,
        contactEmail: "nhhoang130803@gmail.com",
        navigate: (nextRoute) => { location.hash = `#${nextRoute}`; }
      });
      else mountSimpleView("Bản quyền & giấy phép", "Đang tải trung tâm quyền nội dung...", "");
    } else if (route === "/cinema" || route.startsWith("/cinema/")) {
      updatePageHeader("Phim", "Xem phim công cộng và phim có giấy phép mở, kèm nguồn, tác giả và điều kiện sử dụng minh bạch.", route);
      pageActions.innerHTML = `<button type="button" data-app-route="/music">Mở Nhạc</button><button type="button" data-app-route="/copyright">Quyền & giấy phép</button><button class="app-primary-action" type="button" data-cinema-search-focus>Tìm phim</button>`;
      workspace.innerHTML = '<div data-cinema-hub-host></div>';
      if (window.HHCinemaHub?.mount) window.HHCinemaHub.mount(workspace.firstElementChild, {
        apiBase: REALTIME_URL,
        currentUser: readCurrentAuthUser(),
        route,
        navigate: (nextRoute) => { location.hash = `#${nextRoute}`; }
      });
      else mountSimpleView("Phim", "Đang tải thư viện phim có giấy phép mở...", "");
    } else if (route === "/music" || route.startsWith("/music/")) {
      updatePageHeader("Nhạc", "Nghe nhạc Public Domain và Creative Commons được phép, với thông tin nguồn và giấy phép cho từng bản ghi.", route);
      pageActions.innerHTML = `<button type="button" data-app-route="/cinema">Mở Phim</button><button type="button" data-app-route="/copyright">Quyền & giấy phép</button><button class="app-primary-action" type="button" data-music-search-focus>Tìm nhạc</button>`;
      workspace.innerHTML = '<div data-open-music-host></div>';
      if (window.HHMusicLibrary?.mount) window.HHMusicLibrary.mount(workspace.firstElementChild, {
        apiBase: REALTIME_URL,
        currentUser: readCurrentAuthUser(),
        route
      });
      else mountSimpleView("Nhạc", "Đang tải thư viện nhạc có giấy phép mở...", "");
    } else if (route === "/focus-room") {
      updatePageHeader("Phòng học tập trung", "Trung tâm Deep Focus với 224 không gian (24 cảnh gốc + Atlas 200), 14 âm môi trường, Pomodoro và dữ liệu học thật.", route);
      pageActions.innerHTML = '<button type="button" data-focus-room-panel="plan">Kế hoạch</button><button type="button" data-focus-room-panel="scenes">Đổi không gian</button><button class="app-primary-action" type="button" data-focus-room-zen>Zen mode</button>';
      workspace.innerHTML = '<div data-hh-focus-room-host></div>';
      const focusRoomHost = workspace.firstElementChild;
      const mounted = window.HHFocusRoom?.mount?.(focusRoomHost, {
        currentUser: readCurrentAuthUser(),
        navigate: (nextRoute) => { location.hash = `#${nextRoute}`; }
      });
      if (!mounted) mountSimpleView("Phòng học tập trung", "Không thể khởi tạo Focus Room.", '<button type="button" data-shell-retry-route>Thử lại</button>');
      pageActions.querySelectorAll("[data-focus-room-panel]").forEach((button) => button.addEventListener("click", () => focusRoomHost.querySelector(`[data-hfr-action="panel"][data-panel="${button.dataset.focusRoomPanel}"]`)?.click()));
      pageActions.querySelector("[data-focus-room-zen]")?.addEventListener("click", () => focusRoomHost.querySelector('[data-hfr-action="zen"]')?.click());
      remember("focus-room");
    } else if (routePath === "/learn/study-together" || routePath.startsWith("/learn/study-together/")) {
      updatePageHeader("Học cùng nhau", "Phòng học chung LiveKit: hội thoại, camera, chia sẻ màn hình và phiên tập trung.", routePath);
      pageActions.innerHTML = '<button type="button" data-app-route="/learn">Về Học tập</button><button type="button" data-app-route="/focus-room">Phòng tập trung cá nhân</button>';
      workspace.innerHTML = '<div data-hh-study-together-host></div>';
      if (window.HHStudyTogether?.mount) window.HHStudyTogether.mount(workspace.firstElementChild, { currentUser: readCurrentAuthUser(), apiBase: window.HH_API_BASE || location.origin });
      else mountSimpleView("Học cùng nhau", "Không tải được module phòng học.", '<button type="button" data-shell-retry-route>Thử lại</button>');
      remember("study-together");
      remember("learn");
    } else if (routePath === "/mathcore" || routePath.startsWith("/mathcore/")) {
      updatePageHeader("MATHCORE AI", "Trợ giảng toán, luyện tập, sửa bài qua ảnh, hình học3D và Casio.", route);
      pageActions.innerHTML = "";
      workspace.innerHTML = '<div data-hh-mathcore-host></div>';
      if (window.HHMathCoreAI?.mount) window.HHMathCoreAI.mount(workspace.firstElementChild, { route, currentUser: readCurrentAuthUser() });
      else mountSimpleView("MATHCORE AI", "Chưa tải được trợ giảng toán.", '<button type="button" data-shell-retry-route>Thử lại</button>');
    } else if (routePath === "/vietnam-law" || routePath.startsWith("/vietnam-law/")) {
      updatePageHeader("Pháp Luật Việt Nam", "Đọc PDF trong trang, tra điều khoản và đối chiếu nguồn pháp luật chính thức.", route);
      pageActions.innerHTML = "";
      workspace.innerHTML = '<div data-hh-vietnam-law-host></div>';
      if (window.HHVietnamLaw?.mount) window.HHVietnamLaw.mount(workspace.firstElementChild, { route, currentUser: readCurrentAuthUser() });
      else mountSimpleView("Pháp Luật Việt Nam", "Chưa tải được kho pháp luật.", '<button type="button" data-shell-retry-route>Thử lại</button>');
    } else if (routePath === "/multiverse" || routePath.startsWith("/multiverse/")) {
      updatePageHeader("HH MULTIVERSE", "Tạo thế giới, khám phá câu chuyện và phòng tranh đa vũ trụ.", route);
      pageActions.innerHTML = "";
      workspace.innerHTML = '<div data-hh-multiverse-host></div>';
      if (window.HHMultiverse?.mount) window.HHMultiverse.mount(workspace.firstElementChild, { route, currentUser: readCurrentAuthUser() });
      else mountSimpleView("HH MULTIVERSE", "Chưa tải được Reality Engine.", '<button type="button" data-shell-retry-route>Thử lại</button>');
    } else if (routePath === "/university" || routePath.startsWith("/university/")) {
      updatePageHeader("HH University", "Trường, ngành, chương trình và điểm chuẩn đại học/cao đẳng Việt Nam từ2020 đến2026.", route);
      pageActions.innerHTML = "";
      workspace.innerHTML = '<div data-hh-university-host></div>';
      if (window.HHUniversity?.mount) window.HHUniversity.mount(workspace.firstElementChild, { route, currentUser: readCurrentAuthUser() });
      else mountSimpleView("Đại học", "Chưa tải được danh mục trường.", '<button type="button" data-shell-retry-route>Thử lại</button>');
    } else if (route === "/learn" || (route.startsWith("/learn/") && window.HHSchool?.supports?.(parts[1]))) {
      const learningRouteView = route === "/learn" ? "today" : parts[1];
      const learningMeta = window.HHSchool?.views?.[window.HHSchool?.normalizeView?.(learningRouteView) || learningRouteView];
      updatePageHeader(learningMeta?.title || "HH School", "Học tập lớp1–12: nội dung nguyên bản, luyện tập và tiến độ theo bài làm.", route);
      pageActions.innerHTML = `<button type="button" data-app-route="/learn/practice">Luyện tập</button><button class="app-primary-action" type="button" data-app-route="/learn/today">Hôm nay</button>`;
      workspace.innerHTML = '<div data-hh-school-shell></div>';
      if (window.HHSchool?.mount) window.HHSchool.mount(workspace.firstElementChild, {
        view: learningRouteView,
        currentUser: readCurrentAuthUser(),
        apiBase: "/api/education"
      });
      else mountSimpleView("HH School", "Đang tải trường học số lớp 1–12...", "");
    } else if (route === "/english" || route.startsWith("/english/")) {
      updatePageHeader("HH English", "Trung tâm học thuật theo CEFR 2020 với 19 chế độ luyện, cấp A0–C2 và 70 lộ trình nghề nghiệp tự thích ứng.", route);
      workspace.innerHTML = '<div data-hh-english-host></div>';
      if (window.HHEnglish?.mount) window.HHEnglish.mount(workspace.firstElementChild, { view: parts[1] || "dashboard" });
      else mountSimpleView("HH English", "Đang tải không gian học tiếng Anh...", "");
    } else if (route === "/japanese" || route.startsWith("/japanese/")) {
      updatePageHeader("HH Japanese OS V5", "42.301 từ/cụm, 30.000 câu có nguồn, 800 nhiệm vụ, Active Vocabulary, Particle Lab, Smart Reader V3 và Kanji Writing V2.", route);
      workspace.innerHTML = '<div data-hh-japanese-host></div>';
      if (window.HHJapanese?.mount) window.HHJapanese.mount(workspace.firstElementChild, {
        view: parts[1] || "dashboard",
        currentUser: readCurrentAuthUser(),
        runAI: (request) => creativeAIRequest("ai-center", JSON.stringify(request), request?.task || "japanese-learning", { source: "hh-japanese" })
      });
      else mountSimpleView("HH Japanese", "Đang tải Từ điển, Kanji và lộ trình JLPT...", "");
    } else if (route === "/chinese" || route.startsWith("/chinese/")) {
      updatePageHeader("HH Chinese", "Trung tâm Hán ngữ theo HSK 3.0 với Pinyin Lab, SRS từ vựng, Hanzi Studio, đọc hiểu, ngữ pháp, nghe–nói và HSK Simulator.", route);
      pageActions.innerHTML = '<button type="button" data-app-route="/chinese/pinyin">Pinyin + Tone Trainer</button><button type="button" data-app-route="/chinese/vocabulary">Bộ học cá nhân</button><button type="button" data-app-route="/chinese/dictionary">Tra cứu 50K</button><button type="button" data-app-route="/chinese/conversation">Hội thoại</button><button class="app-primary-action" type="button" data-app-route="/chinese/reading-nebula">Đọc chuyên sâu</button>';
      workspace.innerHTML = '<div data-hh-chinese-host></div>';
      if (window.HHChinese?.mount) window.HHChinese.mount(workspace.firstElementChild, { view: parts[1] || "dashboard", currentUser: readCurrentAuthUser() });
      else mountSimpleView("HH Chinese", "Đang tải Pinyin Lab, Hanzi Studio và lộ trình HSK...", "");
      remember("chinese");
    } else if (route === "/phat-phap" || route.startsWith("/phat-phap/")) {
      const dharmaView = parts[1] || "today";
      const dharmaPage = groups.find((item) => item.id === "phat-phap")?.pages?.find((item) => item.id === dharmaView);
      updatePageHeader(dharmaPage?.title || "Phật Pháp", "Trung tâm tu học Phật pháp có nguồn, lộ trình người mới, kinh điển, thiền, niệm Phật, chùa online, pháp thoại, thỉnh kinh và nhật ký mã hóa.", route);
      pageActions.innerHTML = '<button type="button" data-app-route="/phat-phap/encyclopedia">Phật Pháp Toàn Thư</button><button type="button" data-app-route="/phat-phap/practice">Thực hành</button><button class="app-primary-action" type="button" data-app-route="/phat-phap/today">Hôm nay</button>';
      workspace.innerHTML = '<div data-phat-phap-host></div>';
      if (window.HHPhatPhap?.mount) window.HHPhatPhap.mount(workspace.firstElementChild, { view: dharmaView, currentUser: readCurrentAuthUser() });
      else mountSimpleView("Phật Pháp", "Đang tải trung tâm tu học trang trọng...", "");
      remember("phat-phap");
    } else if (route === "/draw" || route.startsWith("/draw/")) {
      updatePageHeader("Vẽ · Chromatic Studio", "Vẽ ánh sáng đa sắc với 16 brush engine, đối xứng quay, phản chiếu và bảng màu chuyển sắc ngay trên trình duyệt.", route);
      pageActions.innerHTML = `<button type="button" data-draw-global-undo>Hoàn tác</button><button type="button" data-draw-global-fullscreen>Toàn màn hình</button><button class="app-primary-action" type="button" data-draw-global-export>Tải ảnh</button>`;
      workspace.innerHTML = '<div data-draw-studio-host></div>';
      if (window.HHDrawStudio?.mount) {
        window.HHDrawStudio.mount(workspace.firstElementChild, { currentUser: readCurrentAuthUser() });
        pageActions.querySelector("[data-draw-global-undo]")?.addEventListener("click", () => workspace.querySelector("[data-draw-undo]")?.click());
        pageActions.querySelector("[data-draw-global-fullscreen]")?.addEventListener("click", () => workspace.querySelector("[data-draw-fullscreen]")?.click());
        pageActions.querySelector("[data-draw-global-export]")?.addEventListener("click", () => workspace.querySelector("[data-draw-export]")?.click());
      } else mountSimpleView("Vẽ · Chromatic Studio", "Đang chuẩn bị canvas và brush engine đa sắc...", "");
      remember("draw");
    } else if (route === "/remote" || route.startsWith("/remote/")) {
      updatePageHeader("HH Quantum Remote", "Hỗ trợ từ xa WebRTC với PIN một lần, phê duyệt thiết bị, quyền theo tác vụ, chat, con trỏ, tệp P2P, ghi hình và chất lượng tự thích ứng.", route);
      pageActions.innerHTML = `<button type="button" data-remote-global-assist>Hỗ trợ trực tiếp</button><button type="button" data-remote-global-security>Bảo mật</button><button class="app-primary-action" type="button" data-remote-global-connect>Kết nối thiết bị</button>`;
      workspace.innerHTML = '<div data-remote-hub-host></div>';
      if (window.HHRemoteHub?.mount) {
        const remoteHost = workspace.firstElementChild;
        window.HHRemoteHub.mount(remoteHost, {
          currentUser: readCurrentAuthUser(),
          socketUrl: SOCKET_URL,
          apiBase: String(window.HH_API_BASE || location.origin)
        });
        pageActions.querySelector("[data-remote-global-assist]")?.addEventListener("click", () => remoteHost.querySelector('[data-remote-view="assist"]')?.click());
        pageActions.querySelector("[data-remote-global-security]")?.addEventListener("click", () => remoteHost.querySelector('[data-remote-view="security"]')?.click());
        pageActions.querySelector("[data-remote-global-connect]")?.addEventListener("click", () => remoteHost.querySelector("[data-remote-create-session]")?.focus());
      } else mountSimpleView("HH Quantum Remote", "Đang tải WebRTC Remote Hub...", "");
      remember("remote");
    } else if (route === "/universe" || route.startsWith("/universe/")) {
      const cosmicView = parts[1] || "overview";
      const cosmicMeta = window.HHUniverse?.views?.[window.HHUniverse?.normalizeView?.(cosmicView) || cosmicView];
      updatePageHeader(cosmicMeta?.title || "Vũ trụ HH", "Khám phá Hệ Mặt Trời, bầu trời, nhiệm vụ và dữ liệu NASA/JPL với nguồn, đơn vị và thời gian rõ ràng.", route);
      pageActions.innerHTML = '<button type="button" data-app-route="/universe/live-sky">Bầu trời tối nay</button><button type="button" data-app-route="/universe/observatory">Đài quan sát</button><button class="app-primary-action" type="button" data-app-route="/universe/solar-system">Tiếp tục khám phá</button>';
      workspace.innerHTML = '<div data-cosmic-observatory-host></div>';
      if (window.HHUniverse?.mount) window.HHUniverse.mount(workspace.firstElementChild, {
        view: cosmicView,
        currentUser: readCurrentAuthUser(),
        navigate: (nextRoute) => { location.hash = `#${nextRoute}`; }
      });
      else mountSimpleView("Vũ trụ HH", "Đang tải trung tâm dữ liệu thiên văn và renderer…", "");
      remember("cosmic-observatory");
    } else if (routePath === "/rubik" || routePath.startsWith("/rubik/")) {
      updatePageHeader("Giải Rubik", "Học từng nước xoay, tra cứu công thức và luyện giải.", route);
      workspace.innerHTML = '<div data-rubik-host></div>';
      if (window.HHRubik?.mount) window.HHRubik.mount(workspace.firstElementChild, { route, currentUser: readCurrentAuthUser() });
      else mountSimpleView("Giải Rubik", "Chưa tải được Giải Rubik. Hãy thử tải lại trang.", "");
      remember("rubik");
    } else if (route === "/all-game" || route.startsWith("/all-game/")) {
      const gameId = parts[1] || "";
      const gameMeta = groups.find(item => item.id === "all-game")?.pages?.find(item => item.id === gameId);
      updatePageHeader(gameMeta?.title || "All Game", "Chơi chiến thuật, hành động, giải đố và mô phỏng. Kỷ lục và điểm tiếp tục lưu trên thiết bị theo tài khoản.", route);
      pageActions.innerHTML = '<button type="button" data-app-route="/all-game">Thư viện game</button><button type="button" data-app-route="/all-game/merge">Ghép số</button><button type="button" data-app-route="/all-game/snake">Neon Snake</button>';
      workspace.innerHTML = '<div data-all-game-host></div>';
      if (window.HHAllGame?.mount) window.HHAllGame.mount(workspace.firstElementChild, { gameId, currentUser: readCurrentAuthUser() });
      else mountSimpleView("All Game", "Chưa tải được thư viện game. Hãy thử tải lại trang.", "");
      remember("all-game");
    } else if (route === "/play" || route.startsWith("/play/")) {
      const playView = parts[1] || "today";
      const playPage = groups.find((item) => item.id === "play-center")?.pages?.find((item) => item.id === playView);
      updatePageHeader(playPage?.title || "HH Play", "Trung tâm giải trí tương tác local-first với arcade, phòng chơi, truyện nhánh, escape room, rhythm, pet, chill và quiz.", route);
      pageActions.innerHTML = '<button type="button" data-app-route="/play/party">Tạo phòng</button><button type="button" data-app-route="/play/quiz">Quiz nhanh</button><button class="app-primary-action" type="button" data-app-route="/play/arcade">Chơi ngay</button>';
      workspace.innerHTML = '<div data-hh-play-host></div>';
      if (window.HHPlay?.mount) window.HHPlay.mount(workspace.firstElementChild, { view: playView, currentUser: readCurrentAuthUser() });
      else mountSimpleView("HH Play", "Đang tải Entertainment OS và tiến trình cục bộ...", "");
      remember("play-center");
    } else if (route === "/game" || route.startsWith("/game/")) {
      const gameView = parts[1] || "world";
      const gamePage = groups.find((item) => item.id === "eonwild-game")?.pages?.find((item) => item.id === gameView);
      updatePageHeader(gamePage?.title || "HH EonWild", "Game sinh tồn động vật nguyên bản xuyên các kỷ địa chất: chơi local, khám phá muôn loài và vận hành hệ sinh thái không có con người.", route);
      pageActions.innerHTML = '<button type="button" data-app-route="/game/species">Eon Codex</button><button type="button" data-app-route="/game/expeditions">Thám hiểm</button><button class="app-primary-action" type="button" data-app-route="/game/world">Chơi tiếp</button>';
      workspace.innerHTML = '<div data-hh-eonwild-host></div>';
      if (window.HHEonWild?.mount) window.HHEonWild.mount(workspace.firstElementChild, {
        view: gameView,
        currentUser: readCurrentAuthUser()
      });
      else mountSimpleView("HH EonWild", "Đang tái tạo thế giới động vật và lưới sinh thái...", "");
      remember("eonwild-game");
    } else if (route === "/patin" || route.startsWith("/patin/")) {
      const patinView = parts[1] || "home";
      const patinPage = groups.find((item) => item.id === "patin")?.pages?.find((item) => item.id === patinView);
      const patinSkill = patinView === "skills" ? window.HHPatinData?.skills?.find((item) => item.id === parts[2]) : null;
      updatePageHeader(patinSkill?.title || patinPage?.title || "Patin", "Kiến thức, kỹ năng, thiết bị và nhật ký tập riêng trên thiết bị. Nội dung chữ không thay thế HLV.", route, patinSkill);
      pageActions.innerHTML = '<button type="button" data-app-route="/patin/skills">Kỹ năng</button><button type="button" data-app-route="/patin/gear">Giày & an toàn</button><button type="button" data-app-route="/patin/journal">Nhật ký tập</button>';
      workspace.innerHTML = '<div data-patin-host></div>';
      if (window.HHPatin?.mount) window.HHPatin.mount(workspace.firstElementChild, { view: patinView, skillId: parts[2] || "", currentUser: readCurrentAuthUser() });
      else mountSimpleView("Patin", "Đang tải thư viện kỹ năng Patin...", "");
      remember("patin");
    } else if (route === "/fortune" || route.startsWith("/fortune/")) {
      updatePageHeader("Xem bói", "Tarot nguyên bản, cung hoàng đạo, con giáp, thần số học, Kinh Dịch và nhật ký riêng tư dành cho giải trí, tự chiêm nghiệm.", route);
      pageActions.innerHTML = `<button type="button" data-app-route="/fortune/tarot">Rút Tarot</button><button type="button" data-app-route="/fortune/journal">Nhật ký</button><button class="app-primary-action" type="button" data-app-route="/fortune/today">Hôm nay</button>`;
      workspace.innerHTML = '<div data-fortune-hub-host></div>';
      if (window.HHFortuneHub?.mount) window.HHFortuneHub.mount(workspace.firstElementChild, {
        currentUser: readCurrentAuthUser(),
        view: parts[1] || "today",
        apiBase: String(window.HH_API_BASE || location.origin)
      });
      else mountSimpleView("Xem bói", "Đang tải không gian tự chiêm nghiệm...", "");
      remember("fortune");
    } else if (route === "/chat-ai" || route.startsWith("/chat-ai/")) {
      updatePageHeader("HH Intelligence", "Trợ lý đa phương thức của HH: trò chuyện nhiều lượt, nghiên cứu có nguồn, phân tích ảnh/PDF, viết và lập trình.", route);
      pageActions.innerHTML = `<button type="button" data-app-route="/create/ai-center">Công cụ AI</button><button class="app-primary-action" type="button" data-app-route="/chat-ai/new">＋ Chat mới</button>`;
      workspace.innerHTML = '<div data-chat-ai-host></div>';
      if (window.HHChatAI?.mount) window.HHChatAI.mount(workspace.firstElementChild, { currentUser: readCurrentAuthUser(), apiBase: String(window.HH_REALTIME_URL || location.origin), newSession: parts[1] === "new" });
      else mountSimpleView("HH Intelligence", "Đang kết nối dịch vụ AI và lịch sử hội thoại...", "");
      remember("chat-ai");
    } else if (route === "/music-ai" || route.startsWith("/music-ai/")) {
      if (route === "/music-ai") {
        updatePageHeader("Làm nhạc AI", "Khám phá toàn bộ phòng sáng tác, MIDI, phối khí, thu âm, mix, master, visual và phát hành âm nhạc.", route);
        mountFeatureGroupHub("music-ai");
        remember("music-ai");
        finalizeRouteRender(route);
        return;
      }
      const musicView = parts[1] || "autopilot";
      const musicPage = musicAIAllPageItems.find((item) => item.id === musicView) || musicAIPageItems[0];
      const musicPlanet = musicAIPlanetItems.find((item) => musicItemMatchesRoute(item, route));
      const musicTitle = musicPlanet && musicPlanet.id !== musicView ? `${musicPlanet.title} · ${musicPage.title}` : musicPage.title;
      updatePageHeader(musicTitle, musicPage.description, route);
      pageActions.innerHTML = `<button type="button" data-app-route="/music-ai/studio">Music Galaxy</button><button class="app-primary-action" type="button" data-app-route="/music-ai/autopilot">AP · Autopilot</button>${musicPlanet ? `<button type="button" data-app-route="${musicPlanet.route}">${musicPlanet.icon} · ${musicPlanet.title}</button>` : ""}`;
      workspace.innerHTML = '<div data-music-ai-studio-host></div>';
      if (musicView === "autopilot" && window.HHMusicAutopilot?.mount) {
        window.HHMusicAIStudio?.unmount?.();
        window.HHMusicProductionSuite?.unmount?.();
        window.HHMusicAutopilot.mount(workspace.firstElementChild);
      } else if (window.HHMusicProductionSuite?.supports?.(musicView)) {
        window.HHMusicAutopilot?.unmount?.();
        window.HHMusicAIStudio?.unmount?.();
        window.HHMusicProductionSuite.mount(workspace.firstElementChild, {
          view: musicView,
          onNavigate: (nextView) => {
            const nextMusicRoute = `/music-ai/${nextView}`;
            location.hash = `#${nextMusicRoute}`;
          }
        });
      } else if (window.HHMusicAIStudio?.mount) {
        window.HHMusicAutopilot?.unmount?.();
        window.HHMusicProductionSuite?.unmount?.();
        window.HHMusicAIStudio.mount(workspace.firstElementChild, { view: musicView });
      }
      else mountSimpleView("Làm nhạc AI", "Đang tải xưởng sản xuất âm nhạc...", "");
    } else if (isCreativeOSRoute(route)) {
      if (route === "/create") {
        updatePageHeader("Sáng tạo", "Khám phá toàn bộ studio từ ý tưởng, kịch bản và media đến cộng tác, kiểm duyệt, phân tích và xuất bản.", route);
        mountFeatureGroupHub("create");
        remember("create");
        finalizeRouteRender(route);
        return;
      }
      const creativeView = route === "/create" ? "overview" : parts[1];
      const creativePage = creativeStudioItems.find((item) => item.id === creativeView) || creativeStudioItems[0];
      updatePageHeader(creativePage.title, creativePage.description, route);
      workspace.innerHTML = '<div data-creative-os-host></div>';
      if (window.HHCreativeOS?.mount) window.HHCreativeOS.mount(workspace.firstElementChild, {
        view: creativeView,
        apiBase: REALTIME_URL,
        socketUrl: SOCKET_URL,
        currentUser: readCurrentAuthUser(),
        runAI: (input, meta = {}) => {
          let payload = String(input ?? "");
          if (input && typeof input === "object") {
            try { payload = JSON.stringify(input, null, 2); } catch { throw new Error("Dữ liệu AI không thể chuyển thành JSON an toàn."); }
          }
          const actionType = String(input?.task || meta.actionType || "chat").slice(0, 80);
          return creativeAIRequest("creative-os", payload, actionType, {
            model: "auto",
            requireProvider: true,
            allowProviderFallback: true,
            ...meta
          });
        },
        onNavigate: (target) => { location.hash = `#${target}`; },
        onViewChange: (nextView) => {
          const nextPage = creativeStudioItems.find((item) => item.id === nextView) || creativeStudioItems[0];
          const nextRoute = nextView === "overview" ? "/create" : `/create/${nextView}`;
          history.replaceState(null, "", `#${nextRoute}`);
          updatePageHeader(nextPage.title, nextPage.description, nextRoute);
          renderNavigation();
          remember(nextView);
          document.title = `${nextPage.title} | HH Platform`;
        }
      });
      else mountSimpleView("Creative OS", "Đang tải hệ điều hành sáng tạo...", "");
      remember(creativeView);
    } else if (route === "/create/ai-script") {
      updatePageHeader("Kịch bản AI Studio", "Workspace biên kịch thông minh: viết, phân tích, dịch, batch, URL research và quản lý series.", route);
      workspace.innerHTML = '<div class="creative-ai-script-host tool-neon-page" data-ai-script-host><div class="creative-ai-script-loading"><i></i><strong>Đang mở Kịch bản AI Studio...</strong></div></div>';
      window.HHCreativeSuite?.mountScriptStudio?.(workspace.firstElementChild);
      remember("ai-script");
    } else if (route === "/comic-motion-studio") {
      updatePageHeader("Comic Motion Studio", "Nhận truyện/chương từ HH Comics qua handoff bảo mật, kiểm tra quyền và điều phối video hàng loạt theo từng chương.", route);
      pageActions.innerHTML = `<button type="button" data-app-route="/comic-reader">Chọn truyện</button><button type="button" data-app-route="/davinci-resolve">Video Studio</button><button class="app-primary-action" type="button" data-command-open>Tìm công cụ</button>`;
      workspace.innerHTML = '<div data-comic-motion-host></div>';
      if (window.HHComicMotionStudio?.mount) {
        const comicHost = workspace.firstElementChild;
        Promise.resolve(window.HHComicMotionStudio.mount(comicHost, { apiBase: REALTIME_URL })).catch((error) => {
          if (routeFromHash() === route && comicHost.isConnected) renderRouteFailure(error);
        });
      }
      else mountSimpleView("Comic Motion Studio", "Đang tải editor truyện thành video...", "");
      remember("comic-motion-studio");
    } else if (route === "/comic-reader") {
      updatePageHeader("HH Comics · Đọc truyện online", "Khám phá, theo dõi và đọc truyện trong catalog do bạn sở hữu hoặc nguồn/API được cấp phép.", route);
      pageActions.innerHTML = `<button type="button" data-app-route="/comic-motion-studio">Comic Motion</button><button class="app-primary-action" type="button" data-command-open>Tìm truyện</button>`;
      workspace.innerHTML = '<div data-comic-reader-host></div>';
      if (window.HHComicReaderHub?.mount) window.HHComicReaderHub.mount(workspace.firstElementChild);
      else mountSimpleView("HH Comics", "Đang tải kho truyện online...", "");
      remember("comic-reader");
    } else if (route === "/davinci-resolve" || route.startsWith("/davinci-resolve/")) {
      if (route === "/davinci-resolve") {
        updatePageHeader("Tool", "Khám phá toàn bộ công cụ video, batch media, ảnh chữ, AI remake và trung tâm xuất bản mạng xã hội.", route);
        mountFeatureGroupHub("davinci-resolve");
        remember("davinci-resolve");
        finalizeRouteRender(route);
        return;
      }
      const resolveView = parts[1] || "davinci";
      const resolvePage = davinciResolvePages.find((item) => item.id === resolveView) || davinciResolvePages[0];
      updatePageHeader(
        resolvePage.id === "davinci" ? "Tool · DaVinci Resolve" : resolvePage.id === "youtube" ? "Tool · YouTube Creator Galaxy" : resolvePage.id === "youtube-batch" ? "Tool · YouTube Batch Publisher" : `Tool · ${resolvePage.title}`,
        resolvePage.description,
        route,
        resolvePage
      );
      workspace.innerHTML = '<div data-davinci-resolve-host></div>';
      const resolveHost = workspace.firstElementChild;
      resolveHost.dataset.davinciResolveView = resolveView;
      window.HHDavinciResolveHub?.unmount?.();
      window.HHVideoBatchFactory?.unmount?.();
      window.HHYouTubeCreatorGalaxy?.cleanup?.();
      window.HHCosmicWebStudio?.unmount?.();
      window.HHImageTextStudio?.unmount?.();
      window.HHFacebookPageCommandCenter?.unmount?.();
      window.HHAIVideoRemakeStudio?.unmount?.();
      if (resolveView === "youtube" || resolveView === "youtube-batch") window.HHYouTubeCreatorGalaxy?.mount(resolveHost, { view: resolveView });
      else if (resolveView === "batch") window.HHVideoBatchFactory?.mount(resolveHost);
      else if (resolveView === "cosmic") window.HHCosmicWebStudio?.mount(resolveHost);
      else if (resolveView === "image-text") window.HHImageTextStudio?.mount(resolveHost);
      else if (resolveView === "facebook") window.HHFacebookPageCommandCenter?.mount(resolveHost);
      else if (resolveView === "tiktok") window.HHTikTokCreatorGalaxy?.mount(resolveHost);
      else if (resolveView === "ai-video-remake" && window.HHAIVideoRemakeStudio?.mount) {
        window.HHAIVideoRemakeStudio.mount(resolveHost, {
          currentUser: readCurrentAuthUser(),
          navigate: (nextRoute) => { location.hash = `#${nextRoute}`; }
        });
      }
      else if (resolveView === "ai-video-remake") mountSimpleView("AI Video Remake Studio", "Đang tải không gian tạo và remix video AI...", "");
      else window.HHDavinciResolveHub?.mount(resolveHost, { view: resolveView });
      remember(`davinci-resolve-${resolveView}`);
    } else if (route === "/media-design" || route.startsWith("/media-design/")) {
      if (route === "/media-design") {
        updatePageHeader("Media & Design", "Khám phá đầy đủ Project Core, Photo & Image, Video & Motion, Audio, Documents, Brand, Asset và Delivery Center.", route);
        mountFeatureGroupHub("media-design");
        remember("media-design");
        finalizeRouteRender(route);
        return;
      }
      updatePageHeader("Media & Design", "Universal Media Project kết nối ảnh, video, âm thanh, motion, review và xuất bản trong một quy trình.", route);
      workspace.innerHTML = '<div data-media-design-page-host></div>';
      const mediaHost = workspace.firstElementChild;
      mediaHost.dataset.mediaDesignTool = parts[1] || "";
      window.HHMediaDesignPage?.mount(mediaHost, { toolId: parts[1] || "" });
    } else if (route === "/graphic-design" || route.startsWith("/graphic-design/")) {
      const graphicView = parts[1] || "overview";
      const graphicTitle = ({ vector: "Vector & Motion Core", nondestructive: "Non-destructive Editing", typography: "Typography Studio Pro", effects: "Node Effects Composer", "quick-motion": "Motion Maker", animation: "Animation 2D", "state-machine": "State Machine & Data Binding", "3d": "3D Scene Studio", mockup: "3D Device Mockup", character: "Character Creator 3.0", simulation: "Simulation Lab", prototype: "UI/UX Prototype", motion: "Motion & Video", adaptive: "Adaptive Design", data: "Data-driven Design", components: "Component & Variant System", color: "Professional Color Pipeline", projects: "Project & Version Vault", collaboration: "Live Collaboration", review: "Review & Approval", "dev-ai": "Dev Mode & Controlled AI", export: "Export Center Pro", plugins: "Plugin & Extension SDK", performance: "Performance Workspace", composer: "Universal Scene Composer" })[graphicView] || "Thiết kế đồ họa";
      updatePageHeader(graphicTitle, "Thiết kế nhanh, animation tương tác, 3D, mockup, prototype UI/UX, motion video và nhân vật trong một studio thống nhất.", route);
      workspace.innerHTML = '<div data-graphic-design-host></div>';
      if (window.HHGraphicDesign?.mount) window.HHGraphicDesign.mount(workspace.firstElementChild, { view: graphicView, apiBase: REALTIME_URL, socketUrl: SOCKET_URL });
      else mountSimpleView("Thiết kế đồ họa", "Đang tải Graphic Design Studio...", "");
      if (route === "/graphic-design") remember("graphic-design");
    } else if (route === "/dev-tools" || route.startsWith("/dev-tools/")) {
      if (route === "/dev-tools") {
        updatePageHeader("DEV", "Khám phá toàn bộ công cụ code, API, dữ liệu, Git, delivery, bảo mật, chẩn đoán và tiện ích lập trình.", route);
        mountFeatureGroupHub("dev");
        remember("dev");
        finalizeRouteRender(route);
        return;
      }
      const devToolId = parts[1] || "overview";
      const devTool = developerAllToolItems.find((item) => item.id === devToolId);
      updatePageHeader(devTool?.title || "Developer Galaxy", "Universal Dev Project kết nối code, API, dữ liệu, Git, delivery, bảo mật và quan sát trong tám hành tinh chuyên sâu.", route);
      workspace.innerHTML = '<div data-developer-tools-host></div>';
      if (devToolId === "overview" || window.HHDevProSuite?.supports?.(devToolId)) {
        window.HHDeveloperTools?.cleanup?.();
        window.HHDevProSuite?.mount(workspace.firstElementChild, { toolId: devToolId });
      } else {
        window.HHDevProSuite?.cleanup?.();
        window.HHDeveloperTools?.mount(workspace.firstElementChild, { toolId: devToolId });
      }
    } else if (route === "/analytics") {
      updatePageHeader("Phân tích", "Đo lường hiệu suất, hành vi sử dụng, vận hành API và an toàn hệ thống trong một trung tâm thống nhất.", route);
      mountFeatureGroupHub("insights");
      remember("insights");
    } else if (route === "/analytics/analytics") {
      updatePageHeader("Analytics", "Báo cáo hoạt động, hiệu suất trình duyệt, hành trình module và dữ liệu có thể xuất.", route, module);
      workspace.innerHTML = '<div data-insights-analytics-host></div>';
      window.HHInsights?.mountAnalytics?.(workspace.firstElementChild);
      remember("analytics");
    } else if (route === "/admin") {
      updatePageHeader("Admin Panel", "Theo dõi hoạt động realtime, quản trị người dùng, phiên, quyền tính năng, nội dung, audit log và sức khỏe hệ thống.", route, module);
      workspace.innerHTML = '<div class="admin-panel-route" data-admin-application-host><section class="insights-loading"><i></i><strong>Đang xác minh quyền quản trị...</strong></section></div>';
      const host = workspace.firstElementChild;
      const mountAdmin = async (attempt = 0) => {
        if (!window.HHCommunityAdmin?.mount) {
          if (attempt < 30) setTimeout(() => mountAdmin(attempt + 1), 100);
          else host.innerHTML = '<section class="insights-error"><strong>Không thể tải ứng dụng quản trị.</strong><p>Hãy làm mới trang để thử lại.</p></section>';
          return;
        }
        try { await window.HHCommunityAdmin.mount(host); }
        catch (error) {
          const user = readCurrentAuthUser();
          host.innerHTML = `
            <section class="insights-error admin-access-recovery">
              <strong>Quyền truy cập bị từ chối</strong>
              <p></p>
              <div class="admin-access-card">
                <span>Tài khoản đang kiểm tra</span>
                <b>${escapeHtml(user?.email || user?.name || "Chưa nhận diện")}</b>
                <small>Admin Panel chỉ mở sau khi máy chủ xác minh email Google và đối chiếu allowlist quản trị.</small>
              </div>
              <nav>
                <button class="button primary interactive" type="button" data-admin-access-retry>Kiểm tra lại quyền</button>
                <button class="button interactive" type="button" data-auth-start>Đăng nhập lại</button>
              </nav>
            </section>`;
          host.querySelector("p").textContent = String(error.message || error);
          host.querySelector("[data-admin-access-retry]")?.addEventListener("click", async () => {
            host.innerHTML = '<div class="admin-panel-route" data-admin-application-host><section class="insights-loading"><i></i><strong>Đang kiểm tra lại quyền quản trị...</strong></section></div>';
            try {
              await window.HHCommunityAdmin.refreshAccess?.();
              await window.HHCommunityAdmin.mount(host);
            } catch (retryError) {
              host.innerHTML = '<section class="insights-error"><strong>Quyền truy cập bị từ chối</strong><p></p><button class="button primary interactive" type="button" data-app-route="/home">Về trang chủ</button></section>';
              host.querySelector("p").textContent = String(retryError.message || retryError);
            }
          }, { once: true });
        }
      };
      mountAdmin();
      remember("admin-panel");
    } else if (route === "/system") {
      updatePageHeader("Trung tâm Hệ thống", "Theo dõi sức khỏe hệ thống, PWA, lưu trữ, sao lưu, phiên bảo mật, tích hợp, tác vụ và chẩn đoán trong một nơi.", route);
      workspace.innerHTML = '<div data-system-platform-host></div>';
      if (window.HHSystemPlatform?.mount) window.HHSystemPlatform.mount(workspace.firstElementChild, {
        // System REST routes are Vercel/same-origin APIs. Realtime is probed
        // separately so /api/* is never sent to the Socket.IO host.
        apiBase: window.HH_API_BASE || "",
        realtimeUrl: SOCKET_URL,
        currentUser: readCurrentAuthUser()
      });
      else mountSimpleView("Hệ thống", "Đang tải trung tâm hệ thống...", "");
    } else if (route === "/system/cookie-consent-manager") {
      updatePageHeader("Trung tâm quyền riêng tư", "Kiểm soát cookie thiết yếu, phân tích và cá nhân hóa trên thiết bị này.", route, module);
      workspace.innerHTML = '<div data-privacy-consent-host></div>';
      if (window.HHPrivacyConsent?.mount) window.HHPrivacyConsent.mount(workspace.firstElementChild);
      else mountSimpleView("Trung tâm quyền riêng tư", "Không thể tải trình quản lý quyền riêng tư.", "");
      remember("cookie-consent-manager");
    } else if (route.startsWith("/settings/account") || route === "/settings/user-dashboard" || route === "/settings/security-center") {
      const requestedTab = route === "/settings/user-dashboard" ? "profile" : route === "/settings/security-center" ? "security" : (parts[2] || "overview");
      const accountTabs = new Set(["overview", "profile", "privacy", "security", "sessions", "passkeys", "notifications", "data"]);
      const accountTab = accountTabs.has(requestedTab) ? requestedTab : "overview";
      updatePageHeader("Trung tâm tài khoản", "Hồ sơ, quyền riêng tư, đăng nhập, Passkey, phiên thiết bị và dữ liệu cá nhân trong một nơi.", route);
      pageActions.innerHTML = `<button type="button" data-app-route="/settings/account/profile">Hồ sơ</button><button type="button" data-app-route="/settings/account/sessions">Thiết bị</button><button class="app-primary-action" type="button" data-app-route="/settings/account/security">Bảo mật</button>`;
      workspace.innerHTML = '<div data-account-center-host></div>';
      if (window.HHAccountCenter?.mount) window.HHAccountCenter.mount(workspace.firstElementChild, { activeTab: accountTab });
      else mountSimpleView("Trung tâm tài khoản", "Đang tải hồ sơ và dữ liệu bảo mật từ máy chủ...", "");
      remember("account-center");
    } else if (route === "/tools" || route.startsWith("/tools/")) {
      const legacyGroup = parts.length === 3 && /^(platform|voice-ai|workspace-files|developer|productivity|system)$/.test(parts[1]);
      const toolId = (legacyGroup ? parts[2] : parts[1]) || "global-search";
      const toolMeta = window.HHFeatureLab?.getTool?.(toolId);
      updatePageHeader(route === "/tools" ? "All Tool" : toolMeta?.name || "All Tool", route === "/tools" ? "Tìm công cụ theo việc bạn muốn làm." : toolMeta?.description || "", route);
      workspace.innerHTML = '<div data-feature-lab-route-host></div>';
      const toolHost = workspace.firstElementChild;
      if (window.HHFeatureLab?.mount) {
        window.HHFeatureLab.mount(toolHost, {
          toolId,
          catalogue: route === "/tools",
          onNavigate: (nextToolId) => { location.hash = `#/tools/${nextToolId}`; }
        });
      } else {
        mountSimpleView("HH Professional Toolkit", "Đang tải hệ thống công cụ chuyên nghiệp...", "");
      }
    } else if (module) {
      updatePageHeader(module.title, module.description, route, module);
      mountPlatform(module.id);
      remember(module.id);
    } else if (groups.some((group) => group.route === route)) {
      const currentGroup = groups.find((group) => group.route === route);
      updatePageHeader(currentGroup?.label || "Tất cả công cụ", "Chọn một việc để mở thành màn hình độc lập, không phải cuộn qua các module khác.", route);
      mountModuleHub(currentGroup);
    } else if (route === "/favorites" || route === "/recent") {
      const key = route === "/favorites" ? "hh-module-favorites" : "hh.app-shell.recent";
      const ids = (() => { try { return JSON.parse(localStorage.getItem(key) || "[]"); } catch { return []; } })();
      const label = route === "/favorites" ? "Yêu thích" : "Gần đây";
      const navigationRoutes = route === "/favorites" ? readSidebarFavorites() : readSidebarRecent();
      const navigationEntries = navigationRoutes.map(navigationItemForRoute).filter(Boolean);
      const cardByRoute = new Map();
      navigationEntries.forEach((item) => cardByRoute.set(item.route, { route: item.route, type: "Workspace", title: item.label, description: `Mở lại không gian ${item.label} trong HH Platform.` }));
      ids.map(moduleById).filter(Boolean).forEach((item) => {
        const itemRoute = routeForModule(item.id);
        if (!cardByRoute.has(itemRoute)) cardByRoute.set(itemRoute, { route: itemRoute, type: "Công cụ", title: item.title, description: item.description });
      });
      const collectionCards = [...cardByRoute.values()].map((item) => `<button type="button" data-app-route="${safeText(item.route)}"><span>${safeText(item.type)}</span><strong>${safeText(item.title)}</strong><p>${safeText(item.description)}</p></button>`).join("");
      updatePageHeader(label, `Các công cụ ${route === "/favorites" ? "đã lưu" : "vừa sử dụng"} của bạn.`, route);
      workspace.innerHTML = `<section class="app-simple-view app-simple-view--collection"><div class="app-item-grid">${collectionCards || "<div class=app-empty-state><strong>Chưa có mục nào</strong><p>Hãy đánh dấu yêu thích hoặc mở một công cụ để xem tại đây.</p><button type=button data-app-route=/tools>Mở công cụ</button></div>"}</div></section>`;
    } else if (route === "/settings") {
      updatePageHeader("Cài đặt", "Điều chỉnh giao diện và dữ liệu cá nhân.", route);
      workspace.innerHTML = `<section class="app-route-loader" role="status"><i></i><div><strong>Đang khởi tạo HH Settings Studio</strong><p>Chuẩn bị bản xem trước và cấu hình của thiết bị.</p></div></section>`;
      if (!window.HHSettingsStudio?.mount?.(workspace)) throw new Error("Settings Studio chưa sẵn sàng.");
    } else if (route === "/profile") {
      updatePageHeader("Profile", "Trang portfolio và thông tin liên hệ.", route);
      mountSimpleView("Profile", "Mở portfolio gốc trong trang này.", `<button class="app-primary-action" type=button data-shell-show-profile>Mở portfolio</button>`);
    } else {
      updatePageHeader("Không tìm thấy trang", "Route này chưa có workspace tương ứng.", route);
      mountSimpleView("Không tìm thấy trang", "Hãy quay lại dashboard hoặc dùng tìm kiếm toàn hệ thống.", `<button type=button data-app-route=/home>Về trang chủ</button>`);
    }
    finalizeRouteRender(route);
  };
  const runtimeIssueKey = "hh.runtime.issues.v1";
  const readRuntimeIssues = () => {
    try { return JSON.parse(localStorage.getItem(runtimeIssueKey) || "[]"); } catch { return []; }
  };
  const rememberRuntimeIssue = (error, context = "runtime") => {
    const issue = {
      id: `issue-${Date.now()}`,
      context,
      route: routeFromHash(),
      message: String(error?.message || error || "Lỗi không xác định").slice(0, 500),
      name: String(error?.name || "Error").slice(0, 80),
      time: new Date().toISOString()
    };
    try { localStorage.setItem(runtimeIssueKey, JSON.stringify([issue, ...readRuntimeIssues()].slice(0, 20))); } catch {}
    window.dispatchEvent(new CustomEvent("hh:runtime-issue", { detail: issue }));
    console.error(`[HH Platform:${context}]`, error);
    return issue;
  };
  const renderRouteFailure = (error) => {
    const issue = rememberRuntimeIssue(error, "route-render");
    const escapeRouteHtml = (value) => String(value || "").replace(/[<>&"']/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "\"": "&quot;", "'": "&#39;" }[char]));
    activeRoute = routeFromHash();
    updatePageHeader("Không thể mở workspace", "HH Platform đã giữ phần còn lại của ứng dụng hoạt động.", activeRoute);
    mountSimpleView("Workspace gặp lỗi", "Bạn có thể thử tải lại module hoặc trở về Command Center.", `<section class="app-runtime-error" role="alert"><span>!</span><div><strong>${escapeRouteHtml(issue.name)}</strong><p>${escapeRouteHtml(issue.message)}</p><small>Mã: ${escapeRouteHtml(issue.id)} · Không lưu nội dung riêng tư.</small></div><div><button type="button" data-shell-retry-route>Thử lại</button><button type="button" data-app-route="/home">Về Command Center</button></div></section>`);
    legacyMain.hidden = true;
    renderedRoute = activeRoute;
    document.documentElement.dataset.hhRouteReady = activeRoute;
    window.HHSurfaceBoot?.fail?.(error, { route: activeRoute, surface: "app-error", detail: `Mã lỗi: ${issue.id}` });
    document.body.classList.remove("app-route-changing");
    routeProgress?.setAttribute("aria-hidden", "true");
    finishCosmicRouteLoader({ error: true, message: issue.message });
  };
  let pendingAssetRoute = "";
  const routeAssetRetries = new Map();
  const renderRouteLoading = (route) => {
    releaseSupportLayout(route);
    window.HHPlatformHome?.unmount?.();
    activeRoute = route;
    window.HHSurfaceBoot?.hold?.({
      route,
      phase: "interface",
      message: "Đang tải giao diện…",
      detail: "Chỉ tải engine và dữ liệu cần cho workspace đã chọn"
    });
    showCosmicRouteLoader(route);
    setCosmicLoaderPhase(1, 42, "Đang tải tài nguyên chuyên dụng cho workspace...");
    updatePageHeader("Đang mở workspace", "HH chỉ tải tài nguyên cần cho màn hình này để trang luôn nhẹ và mượt.", route);
    workspace.innerHTML = `<section class="app-route-loader" role="status" aria-live="polite"><i></i><div><strong>Đang tải chức năng cần thiết</strong><p>Các workspace khác vẫn được để nghỉ cho đến khi bạn mở.</p></div></section>`;
    legacyMain.hidden = true;
  };
  const renderRouteSafely = () => {
    if (!isUnlocked()) return false;
    const requestedRoute = routeFromHash();
    const loader = window.HHAssetLoader;
    if (loader && !loader.isRouteReady(requestedRoute)) {
      if (pendingAssetRoute !== requestedRoute) {
        pendingAssetRoute = requestedRoute;
        renderRouteLoading(requestedRoute);
        loader.ensureForRoute(requestedRoute).then(() => {
          if (routeFromHash() !== requestedRoute) return;
          pendingAssetRoute = "";
          routeAssetRetries.delete(requestedRoute);
          renderRouteWithTransition();
        }).catch((error) => {
          if (routeFromHash() !== requestedRoute) return;
          pendingAssetRoute = "";
          if (!isUnlocked()) return;
          const attempts = routeAssetRetries.get(requestedRoute) || 0;
          if (attempts < 1) {
            routeAssetRetries.set(requestedRoute, attempts + 1);
            window.setTimeout(() => {
              if (routeFromHash() === requestedRoute) renderRouteSafely();
            }, 250);
          } else {
            routeAssetRetries.delete(requestedRoute);
            renderRouteFailure(error);
          }
        });
      }
      return true;
    }
    pendingAssetRoute = "";
    try { renderRoute(); return true; }
    catch (error) { renderRouteFailure(error); return false; }
  };
  const isExpectedRuntimeCancellation = (error) => {
    const name = String(error?.name || "");
    const message = String(error?.message || error || "");
    return name === "AbortError" || /transition was skipped|transition was aborted|operation was aborted|request was cancelled|timeout in dom update/i.test(message);
  };
  window.HHRuntimeDiagnostics = Object.freeze({
    list: () => readRuntimeIssues().map((item) => ({ ...item })),
    clear: () => localStorage.removeItem(runtimeIssueKey)
  });
  window.addEventListener("error", (event) => rememberRuntimeIssue(event.error || event.message, "window-error"));
  window.addEventListener("unhandledrejection", (event) => {
    if (isExpectedRuntimeCancellation(event.reason)) {
      event.preventDefault?.();
      return;
    }
    rememberRuntimeIssue(event.reason, "unhandled-rejection");
  });
  const afterCosmicLoaderPaint = (route, callback) => {
    const request = ++routeTransitionRequest;
    const startedAt = Number(cosmicRouteLoader?.dataset.transitionStartedAt || Date.now());
    const motion = cosmicMotionMode();
    const minimumDeparture = motion === "cinematic" ? 240 : motion === "balanced" ? 180 : 0;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!isUnlocked() || request !== routeTransitionRequest || routeFromHash() !== route) return;
      const remaining = Math.max(0, minimumDeparture - (Date.now() - startedAt));
      window.setTimeout(() => {
        if (!isUnlocked() || request !== routeTransitionRequest || routeFromHash() !== route) return;
        callback();
      }, remaining);
    }));
  };
  const renderRouteWithTransition = () => {
    if (!isUnlocked()) return;
    const nextRoute = routeFromHash();
    if (renderedRoute && nextRoute === renderedRoute && !pendingAssetRoute) {
      renderRouteSafely();
      return;
    }
    const touchesHomeSurface = nextRoute === "/home" || renderedRoute === "/home";
    const canTransition = Boolean(document.startViewTransition) && Boolean(renderedRoute) && nextRoute !== renderedRoute && !touchesHomeSurface && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (canKeepGalaxyLayerOneVisible(nextRoute)) {
      // Layer One owns a persistent sidebar/cosmos shell. Do not cover it with
      // the full-screen inter-workspace loader or snapshot it into a view
      // transition; update only its main outlet and keep motion uninterrupted.
      document.body.classList.add("app-route-changing");
      routeProgress?.setAttribute("aria-hidden", "false");
      if (routeAnnouncer) routeAnnouncer.textContent = `Đang mở ${nextRoute.split("/").filter(Boolean).at(-1) || "workspace"}`;
      renderRouteSafely();
      if (!pendingAssetRoute) requestAnimationFrame(() => requestAnimationFrame(endRouteFeedback));
      return;
    }
    beginRouteFeedback(nextRoute);
    routeTransition?.skipTransition?.();
    afterCosmicLoaderPaint(nextRoute, () => {
      if (!canTransition) {
        renderRouteSafely();
        if (!pendingAssetRoute) requestAnimationFrame(() => requestAnimationFrame(endRouteFeedback));
        return;
      }
      document.documentElement.dataset.routeDirection = nextRoute.split("/").length >= renderedRoute.split("/").length ? "forward" : "back";
      routeTransition = document.startViewTransition(() => renderRouteSafely());
      const activeTransition = routeTransition;
      Promise.resolve(activeTransition.updateCallbackDone || activeTransition.finished).catch(() => {}).finally(() => {
        if (!pendingAssetRoute) endRouteFeedback();
      });
      Promise.resolve(activeTransition.finished).catch(() => {}).finally(() => {
        if (routeTransition === activeTransition) routeTransition = null;
        delete document.documentElement.dataset.routeDirection;
      });
    });
  };
  const searchItems = () => {
    const modules = moduleList().filter((item) => item.id !== "admin-panel" || isCurrentUserAdmin()).map((item) => ({ type: "Công cụ", title: item.title, description: item.description, route: routeForModule(item.id), key: `${item.title} ${item.description} ${(item.features || []).join(" ")}` }));
    const commandCenter = [
      { type: "HH Platform", title: "Trang chủ HH Platform", description: "Sáu nhóm chức năng, yêu thích, gần đây và lộ trình bắt đầu.", route: "/platform", key: "trang chủ lớp 2 platform homepage dashboard" },
      ...visibleNavigationSections().flatMap((section) => section.items.map((item) => ({ type: section.label, title: item.label, description: sidebarSearchAliases[item.id] || item.label, route: item.route, key: `${item.label} ${sidebarSearchAliases[item.id] || ""}` }))),
      ...(window.HHCommandCenter?.searchItems?.() || []),
      ...(window.HHFeatureLab?.catalog?.() || []).map(tool => ({ type: "All Tool", title: tool.name, description: tool.description, route: `/tools/${tool.id}`, key: `all tool ${tool.name} ${tool.group} ${tool.description}` }))
    ];
    const projectCommands = [
      { type: "Project", title: "Project · Tổng quan", description: "Mở bảng điều hành và sức khỏe dự án.", action: "project-view:overview", key: "project center tổng quan health dashboard" },
      { type: "Project", title: "Project · Danh sách", description: "Quản lý nhiệm vụ theo bảng dữ liệu, lọc và ưu tiên.", action: "project-view:list", key: "project center list danh sách task filter priority" },
      { type: "Project", title: "Project · Lịch", description: "Xem deadline dự án và nhiệm vụ trong 14 ngày tới.", action: "project-view:calendar", key: "project center calendar lịch deadline" },
      { type: "Project", title: "Project · Timeline", description: "Theo dõi lộ trình thực thi và các cột mốc.", action: "project-view:timeline", key: "project center timeline roadmap milestone gantt" },
      { type: "Project", title: "Project · Insights", description: "Kiểm tra tiến độ, phụ thuộc, trễ hạn và workspace liên kết.", action: "project-view:insights", key: "project center insights metrics dependencies overdue linked workspace" }
    ];
    const creativeTools = creativeStudioItems.map((item) => ({ type: "Sáng tạo", title: item.title, description: item.description || item.group, route: `/create/${item.id}`, key: `${item.title} ${item.group} ${item.description || ""} creative sáng tạo kịch bản ai` }));
    const developerTools = developerAllToolItems.map((item) => ({ type: "DEV", title: item.title, description: item.description || item.group, route: `/dev-tools/${item.id}`, key: `${item.title} ${item.description || ""} ${item.group} developer galaxy toolbox` }));
    const workGalaxy = workGalaxyPageItems.map((item) => ({ type: "Công việc", title: item.title, description: item.description, route: item.route, key: `${item.title} ${item.description} work galaxy công việc project task board calendar timeline gantt workload roadmap planning team knowledge automation portfolio` }));
    const musicAI = musicAIAllPageItems.map((item) => ({
      type: "Làm nhạc AI",
      title: item.title,
      description: item.description,
      route: item.route,
      key: `${item.title} ${item.section || ""} ${item.description} AI DAW music composer lyrics timeline stems vocal mix master visualizer youtube rights`
    }));
    const comicMotion = [
      { type: "Sản xuất video AI", title: "AI Video Remake Studio", description: "Remix video gốc, thay nhân vật, tạo video theo yêu cầu và điều phối storyboard theo từng cảnh.", route: "/davinci-resolve/ai-video-remake", key: "tool ai video remake studio video remix thay nhân vật character replacement motion transfer tạo video prompt tiếng việt ai director storyboard veo gemini wan render queue" },
      { type: "Sản xuất hình ảnh", title: "Text on Image Studio", description: "Chèn chữ hàng loạt vào 1.000+ ảnh, font quốc tế, preview nhanh và xuất thumbnail YouTube 16:9.", route: "/davinci-resolve/image-text", key: "tool text on image studio chèn chữ ảnh hàng loạt batch thumbnail youtube font quốc tế preview folder zip 1280 720 1920 1080 4k" },
      { type: "YouTube", title: "YouTube Batch Publisher", description: "Chọn thư mục video, ghép thumbnail và sidecar, tự tạo metadata, lập lịch rồi upload resumable hàng loạt tới nhiều kênh.", route: "/davinci-resolve/youtube-batch", key: "tool youtube batch publisher folder upload hàng loạt nhiều kênh title mô tả tags thumbnail lịch đăng resumable private oauth" },
      { type: "Mạng xã hội", title: "Facebook Page Command Center", description: "Quản lý nhiều Facebook Page thật qua Meta Graph API, đăng/lên lịch, bình luận, insights và chuẩn bị Page hàng loạt.", route: "/davinci-resolve/facebook", key: "tool facebook meta page manager command center bulk page setup oauth graph api schedule post comments insights multi page" },
      { type: "Mạng xã hội", title: "TikTok Creator Galaxy", description: "18 workspace TikTok compliant cho nghiên cứu, video, SEO, analytics, lịch nội bộ, Content Posting, Shop, Ads và API.", route: "/davinci-resolve/tiktok", key: "tool tiktok creator galaxy trend seo analytics competitor video ai script subtitle scheduler publisher community shop affiliate product research live ads influencer developer api media utilities" },
      { type: "Đọc truyện", title: "HH Comics", description: "Kho truyện online một trang với tìm kiếm, thể loại, theo dõi, lịch sử, chi tiết truyện, reader cuộn dọc/từng trang và import CBZ/JSON/API.", route: "/comic-reader", key: "đọc truyện online hh comics manga manhwa manhua webtoon catalog chapter reader theo dõi lịch sử cbz zip json api licensed" },
      { type: "Sản xuất video", title: "Comic Motion Studio", description: "Biến ảnh truyện được cấp phép từ ảnh, folder, ZIP, CBZ, PDF hoặc URL đã xác minh thành video có voice, camera, nhạc và phụ đề.", route: "/comic-motion-studio", key: "comic motion studio truyện tranh ảnh panel speech bubble voice tts timeline subtitle zip cbz pdf website bản quyền" }
    ];
    modules.unshift(
      ...[
        ["HH Galaxy", "Galaxy Map", "Bản đồ trực quan của toàn bộ chức năng thật trong HH Platform.", "/galaxy", "galaxy map home hành tinh lớp 1"],
        ["HH Galaxy", "Dashboard cá nhân", "Task, project, ghi chú, focus và dung lượng từ dữ liệu thiết bị.", "/home/dashboard", "dashboard widget cá nhân"],
        ["HH Galaxy", "AI Universe", "Điểm vào Chat AI, Prompt Studio, Image AI và Script Generator.", "/create/ai-center", "ai universe copilot"],
        ["HH Galaxy", "Creator Pipeline", "Quy trình Idea đến Publish, mỗi bước mở engine chuyên trách.", "/create/workflow", "creator pipeline workflow"],
        ["HH Galaxy", "Automation Builder", "Tổng quan automation, dry run và execution log không dùng dữ liệu giả.", "/work/automation-lab", "automation builder workflow dag"],
        ["HH Galaxy", "Project Hub & Media Vault", "Dự án, tài nguyên, storage và cổng provider có trạng thái thật.", "/work/projects-tasks", "project hub media vault"],
        ["HH Galaxy", "Community Showcase", "Showcase và lối vào Community backend, không tạo tương tác giả.", "/communication/community", "community showcase feed"],
        ["HH Galaxy", "Ambient Room", "Mixer Web Audio, waveform thật, scene và Pomodoro.", "/music/ambient", "ambient room rain focus audio"],
        ["HH Galaxy", "HH Web Desktop", "Desktop đa cửa sổ tùy chọn với launcher tới ứng dụng thật.", "/system/desktop", "web desktop window launcher"],
        ["HH Galaxy", "HH AI Copilot", "Chat AI hiện có trong lớp giao diện Galaxy.", "/chat-ai", "chat ai copilot"]
      ].map(([type, title, description, route, key]) => ({ type, title, description, route, key })),
      ...comicMotion,
      {
        type: "Sáng tạo",
        title: "Vẽ · Chromatic Studio",
        description: "Chromatic Studio với 16 brush engine đa sắc, đối xứng, Plasma, Electric, Nebula, Prism, Galaxy và xuất ảnh độ phân giải cao.",
        route: "/draw",
        key: "vẽ draw chromatic silk studio ánh sáng đối xứng symmetry mirror spiral mandala kaleidoscope aurora neon plasma electric nebula prism fire galaxy comet ripple quantum rainbow ink canvas png webp jpeg"
      },
      {
        type: "Học tập & thực hành",
        title: "Phật Pháp",
        description: "Trung tâm tu học màu vàng trang trọng với giáo lý có nguồn, kinh điển, lộ trình người mới, thiền, niệm Phật, chùa online, pháp thoại, thỉnh kinh và nhật ký mã hóa.",
        route: "/phat-phap",
        key: "phật pháp phat phap giáo lý kinh điển tứ diệu đế bát chánh đạo thiền niệm phật chùa online pháp thoại thỉnh kinh nhật ký tu học"
      },
      {
        type: "Kết nối thiết bị",
        title: "Remote máy tính & điện thoại",
        description: "Chia sẻ màn hình WebRTC, mã phiên + PIN, phê duyệt thiết bị, chat, con trỏ, clipboard và truyền tệp P2P.",
        route: "/remote",
        key: "remote máy tính điện thoại chia sẻ màn hình screen share webrtc p2p pin thiết bị chat con trỏ clipboard truyền tệp hỗ trợ từ xa"
      },
      {
        type: "Bản quyền",
        title: "Bản quyền & giấy phép",
        description: "Tra cứu quyền sử dụng, tải hồ sơ ghi công và gửi khiếu nại nội dung tới hoang8.com.",
        route: "/copyright",
        key: "bản quyền copyright giấy phép license rights attribution takedown khiếu nại phim nhạc content id"
      },
      {
        type: "Mạng xã hội",
        title: "Công cụ truyền thông xã hội",
        description: "61 công cụ tạo nội dung, xử lý văn bản, liên kết chia sẻ, chỉnh ảnh, metadata, oEmbed, lịch, queue và xuất Social Media Kit.",
        route: "/social-media-tools",
        key: "social media tools instagram facebook tiktok x threads whatsapp imessage youtube vimeo open graph utm caption thumbnail story mockup queue"
      },
      ...(groups.find((item) => item.id === "mathcore")?.pages || []).map((item) => ({ type: "Học tập", title: `MATHCORE AI · ${item.title}`, description: "Trợ giảng toán gợi mở, công thức, luyện tập, ảnh bài làm, hình học3D và Casio", route: item.route, key: `mathcore toán ${item.title} ${sidebarSearchAliases.mathcore}` })),
      ...(groups.find((item) => item.id === "patin")?.pages || []).filter((item) => item.route !== "/patin").map((item) => ({ type: "Giải trí", title: `Patin · ${item.title}`, description: "Kỹ năng, thiết bị, lộ trình và tự ghi nhận Patin cục bộ", route: item.route, key: `patin ${item.title} ${sidebarSearchAliases.patin}` })),
      {
        type: "Chiêm nghiệm",
        title: "Xem bói",
        description: "Tarot 1/3/5 lá, cung và con giáp, thần số học có công thức, quẻ biến, pha Mặt Trăng, đối chiếu hai hồ sơ và nhật ký riêng tư.",
        route: "/fortune",
        key: "xem bói tarot 5 lá cung hoàng đạo zodiac 12 con giáp thần số học numerology chu kỳ cá nhân tên pythagoras kinh dịch quẻ biến gieo quẻ sáu hào moon pha mặt trăng tương tác biểu tượng nhật ký chiêm nghiệm giải trí"
      },
      {
        type: "Trí tuệ nhân tạo",
        title: "Chat AI",
        description: "HH Intelligence nhiều lượt, tìm kiếm có nguồn, phân tích ảnh/PDF, hỗ trợ code, viết, giọng nói, nhánh hội thoại và xuất dữ liệu.",
        route: "/chat-ai",
        key: "chat ai hh intelligence research web search image pdf code writing voice conversation smart router"
      }
    );
    return [...modules, ...commandCenter, ...projectCommands, ...creativeTools, ...developerTools, ...workGalaxy, ...musicAI, { type: "Học tập", title: "HH English", description: "Trung tâm CEFR với kho từ vựng tải theo gói, 19 chế độ học, cấp A0-C2, Mistake Notebook và 70 lộ trình chuyên ngành.", route: "/english", key: "hh english english galaxy galaxy vocabulary words collocations idioms phrasal verbs a0 a1 a2 b1 b2 c1 c2 cefr flashcard typed recall audio cloze matching sentence order dictation shadowing mini story role play speed review mistake notebook word family picture vocabulary speaking writing placement career business technology healthcare education tourism engineering" }, { type: "Học tập", title: "HH Japanese OS V5", description: "42.301 từ/cụm, 30.000 câu có nguồn, 800 nhiệm vụ, Active Vocabulary, Particle Lab, Smart Reader V3, Kanji Writing V2 và Review Console.", route: "/japanese", key: "hh japanese os v5 42301 30000 sentences 800 missions active vocabulary particle lab smart reader v3 kanji writing v2 shadowing review console jmdict tatoeba kanjivg conversation writing immersion teacher family collocation onomatopoeia keigo counter tiếng nhật vietnamese core can-do jf cefr dual progress grammar mora life in japan jlpt simulator little kids kids teens students adults senior từ điển nhật việt kanji hiragana katakana romaji ngữ pháp jlpt n5 n4 n3 n2 n1 flashcard srs đọc nghe nói hội thoại" }, { type: "Sản xuất video", title: "HH Video Studio", description: "Trình dựng video chạy trực tiếp trên web: Media Pool, timeline nhiều rãnh, màu, audio, phụ đề, phiên bản và xuất MP4/WebM thật.", route: "/davinci-resolve", key: "tool davinci resolve hh video studio web editor media pool timeline multi track trim ripple color audio subtitle srt vtt mp4 webm export queue indexeddb" }, { type: "YouTube", title: "YouTube Creator Galaxy", description: "14 trung tâm YouTube dùng dữ liệu thật: OAuth, đa tài khoản/kênh, Analytics, upload, thumbnail, metadata, Shorts, caption, Community, Live và preflight.", route: "/davinci-resolve/youtube", key: "tool youtube creator galaxy oauth multi account channel fleet analytics upload scheduler thumbnail seo shorts caption community comments live calendar copyright preflight" }, { type: "Phim", title: "Phim", description: "Phim công cộng và Creative Commons đã kiểm tra nguồn, giấy phép và điều kiện ghi công.", route: "/cinema", key: "phim cinema movie public domain creative commons phim mở miễn phí hợp pháp bản quyền giấy phép attribution" }, { type: "Nhạc", title: "Nhạc", description: "Thư viện nhạc Public Domain và Creative Commons có nguồn, tác giả và giấy phép rõ ràng.", route: "/music", key: "nhạc music audio public domain creative commons nghe nhạc miễn phí hợp pháp giấy phép attribution playlist" }, { type: "Studio", title: "Media & Design", description: "35 công cụ trong Media Cosmos với Media Cloud, Review Studio, Motion Compositing, Universal Canvas, AI Task Center và Dev Handoff.", route: "/media-design", key: "media design media cosmos professional universal project media cloud private blob multipart review studio annotation version compare approval universal canvas infinite artboard motion compositing node graph ai task center provenance dev mode handoff storybook photo editor photoshop render queue rights consent c2pa" }, { type: "Developer", title: "Developer Galaxy", description: "8 hành tinh DEV, 13 workspace chuyên sâu và 34 công cụ cho project, code, API, data, Git, delivery, security và observability.", route: "/dev-tools", key: "developer galaxy dev project code api data git delivery security observability smart input recipe pipeline mock json regex database playground diagnostics ai toolbox base64 uuid token password timestamp sql markdown cron dns ip" }, { type: "Ủng hộ", title: "Ủng hộ nhà phát triển", description: "VietQR payOS nhúng trực tiếp, tự đối soát và gửi email cảm ơn.", route: "/support", key: "ủng hộ donate nhà phát triển vietqr payos tự động thanh toán" }, { type: "Hướng dẫn", title: "Bắt đầu sử dụng", description: "Lộ trình dành cho người mới.", route: "/learn/today", key: "bắt đầu hướng dẫn học" }, { type: "Cài đặt", title: "Cài đặt tài khoản", description: "Hồ sơ, giao diện và quyền riêng tư.", route: "/settings", key: "cài đặt tài khoản profile" }];
  };
  const renderPalette = (query = "") => {
    const normalized = query.trim().toLowerCase();
    const tokens = normalized.split(/\s+/).filter(Boolean);
    const results = searchItems().filter((item) => {
      const haystack = `${item.title} ${item.description || ""} ${item.key || ""}`.toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    }).sort((a, b) => normalized === "patin" ? Number(b.route === "/patin") - Number(a.route === "/patin") : 0).slice(0, 12);
    if (paletteCount) paletteCount.textContent = `${results.length} kết quả`;
    paletteResults.innerHTML = results.length ? results.map((item, index) => `<button type="button" role="option" aria-selected="${index === 0}" class="${index === 0 ? "is-selected" : ""}" ${item.action ? `data-command-action="${item.action}"` : `data-app-route="${item.route}"`}><span>${item.type}</span><div><strong>${item.title}</strong><small>${item.description}</small></div><b>↵</b></button>`).join("") : "<p>Không tìm thấy công cụ hoặc hướng dẫn phù hợp.</p>";
  };
  const openPalette = () => {
    if (!palette.open) palette.showModal();
    paletteInput.value = "";
    renderPalette();
    requestAnimationFrame(() => paletteInput.focus());
  };
  const closePalette = () => palette.open && palette.close();
  let drawerTrigger = null;
  const closeOverlays = ({ restoreFocus = true } = {}) => {
    [notificationDrawer, helpDrawer].forEach((drawer) => {
      drawer?.classList.remove("is-open");
      drawer?.setAttribute("aria-hidden", "true");
    });
    userMenu?.classList.remove("is-open");
    userMenu?.setAttribute("aria-hidden", "true");
    document.querySelectorAll("[data-notification-toggle], [data-help-toggle], [data-user-menu-toggle]").forEach((button) => button.setAttribute("aria-expanded", "false"));
    if (drawerBackdrop) drawerBackdrop.hidden = true;
    if (restoreFocus) drawerTrigger?.focus();
    drawerTrigger = null;
  };
  const openDrawer = (drawer, trigger) => {
    closeOverlays({ restoreFocus: false });
    drawerTrigger = trigger;
    drawer?.classList.add("is-open");
    drawer?.setAttribute("aria-hidden", "false");
    trigger?.setAttribute("aria-expanded", "true");
    if (drawerBackdrop) drawerBackdrop.hidden = false;
    requestAnimationFrame(() => drawer?.querySelector("button, input")?.focus());
  };
  const toggleUserMenu = (trigger) => {
    const opening = !userMenu?.classList.contains("is-open");
    closeOverlays({ restoreFocus: false });
    if (!opening || !userMenu) return;
    drawerTrigger = trigger;
    userMenu.classList.add("is-open");
    userMenu.setAttribute("aria-hidden", "false");
    trigger?.setAttribute("aria-expanded", "true");
    requestAnimationFrame(() => userMenu.querySelector("[role=menuitem]")?.focus());
  };
  const updateMobileNavigation = () => {
    document.querySelectorAll(".app-mobile-nav [data-app-route]").forEach((button) => {
      const target = button.dataset.appRoute;
      const active = target === "/home" ? activeRoute === target : activeRoute === target || activeRoute.startsWith(`${target}/`);
      button.classList.toggle("is-active", active);
      if (active) button.setAttribute("aria-current", "page"); else button.removeAttribute("aria-current");
    });
    syncMobileSidebarDock();
  };

  const executePaletteOption = (option) => {
    if (!option) return;
    const action = option.dataset.commandAction || "";
    const route = platformSafeRoute(option.dataset.appRoute || "");
    if (action.startsWith("project-view:")) {
      const view = action.slice("project-view:".length);
      const openProjectView = () => activateProjectView(document.querySelector("[data-project-center]"), view);
      if (activeRoute === "/work/project-center") openProjectView();
      else {
        location.hash = "#/work/project-center";
        window.setTimeout(openProjectView, 180);
      }
    } else if (route) {
      const nextHash = `#${route}`;
      if (location.hash === nextHash) renderRouteWithTransition();
      else {
        beginRouteFeedback(route);
        location.hash = nextHash;
      }
      if (mobileSidebarQuery.matches) {
        document.body.classList.add("app-sidebar-collapsed");
        syncMobileSidebarDock();
      }
      closeOverlays({ restoreFocus: false });
    } else {
      window.HHCommandCenter?.runAction?.(action);
    }
    closePalette();
  };
  paletteResults?.addEventListener("click", (event) => {
    const option = event.target.closest("[data-command-action], [data-app-route]");
    if (!option || !paletteResults.contains(option)) return;
    event.stopPropagation();
    executePaletteOption(option);
  });

  document.addEventListener("click", (event) => {
    const hubFilter = event.target.closest("[data-app-hub-filter]");
    if (hubFilter) {
      const hub = hubFilter.closest("[data-module-hub]");
      hub?.querySelectorAll("[data-app-hub-filter]").forEach((button) => button.setAttribute("aria-pressed", String(button === hubFilter)));
      const search = hub?.querySelector("[data-app-hub-search]");
      search?.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    if (event.target.closest("[data-sidebar-dismiss]")) {
      document.body.classList.add("app-sidebar-collapsed");
      syncMobileSidebarDock();
      return;
    }
    if (event.target.closest("[data-sidebar-pins-toggle]")) {
      pinnedSectionCollapsed = !pinnedSectionCollapsed;
      localStorage.setItem(sidebarStorageKey("pins-collapsed.v1"), String(pinnedSectionCollapsed));
      renderNavigation();
      return;
    }
    if (event.target.closest("[data-sidebar-restore-hidden]")) {
      saveHiddenSidebarRoutes([]);
      renderNavigation();
      setSidebarStatus("Đã khôi phục toàn bộ công cụ bị ẩn.");
      return;
    }
    if (event.target.closest("[data-copyright-email]")) {
      window.location.href = "mailto:nhhoang130803@gmail.com?subject=Khi%E1%BA%BFu%20n%E1%BA%A1i%20b%E1%BA%A3n%20quy%E1%BB%81n%20tr%C3%AAn%20hoang8.com";
      return;
    }
    if (event.target.closest("[data-cinema-search-focus]")) {
      window.HHCinemaHub?.focusSearch?.();
      document.querySelector("[data-cinema-search]")?.focus({ preventScroll: true });
      return;
    }
    if (event.target.closest("[data-music-search-focus]")) {
      window.HHMusicLibrary?.focusSearch?.();
      document.querySelector("[data-omh-search]")?.focus({ preventScroll: true });
      return;
    }
    const commandAction = event.target.closest("[data-command-action]");
    if (commandAction) {
      executePaletteOption(commandAction);
      return;
    }
    const sidebarPin = event.target.closest("[data-sidebar-pin]");
    if (sidebarPin) {
      event.preventDefault();
      event.stopPropagation();
      const route = sidebarPin.dataset.sidebarPin;
      const pins = readSidebarPins();
      const removing = pins.includes(route);
      if (!removing && pins.length >= 5) {
        setSidebarStatus("Bạn chỉ có thể ghim tối đa 5 công cụ.");
        return;
      }
      animateSidebarPin(sidebarPin, removing);
      saveSidebarPins(removing ? pins.filter((item) => item !== route) : [...pins, route]);
      renderNavigation();
      setSidebarStatus(removing ? "Đã bỏ ghim công cụ." : "Đã ghim công cụ lên đầu sidebar.");
      return;
    }
    const sidebarSectionToggle = event.target.closest("[data-sidebar-section-toggle]");
    if (sidebarSectionToggle) {
      event.preventDefault();
      const sectionId = sidebarSectionToggle.dataset.sidebarSectionToggle;
      const smartChevron = event.target.closest("[data-smart-chevron]");
      if (smartChevron && event.shiftKey) {
        const visibleIds = orderedNavigationSections().map((section) => section.id);
        const allExpanded = visibleIds.every((id) => expandedNavigationSections.has(id));
        saveExpandedNavigationSections(allExpanded ? [] : visibleIds, allExpanded ? "" : sectionId);
        setSidebarStatus(allExpanded ? "Đã thu gọn tất cả nhóm." : "Đã mở tất cả nhóm để xem tối đa chức năng.");
      } else if (smartChevron) {
        const nextExpanded = new Set(expandedNavigationSections);
        if (nextExpanded.has(sectionId)) nextExpanded.delete(sectionId); else nextExpanded.add(sectionId);
        saveExpandedNavigationSections([...nextExpanded], nextExpanded.has(sectionId) ? sectionId : [...nextExpanded].at(-1) || "");
        setSidebarStatus(nextExpanded.has(sectionId) ? `Đã mở thêm nhóm ${sidebarSectionToggle.dataset.navLabel}.` : `Đã thu gọn nhóm ${sidebarSectionToggle.dataset.navLabel}.`);
      } else {
        saveOpenNavigationSection(expandedNavigationSections.size === 1 && expandedNavigationSections.has(sectionId) ? "" : sectionId);
      }
      renderNavigation();
      requestAnimationFrame(() => focusAndRevealNavigationSection(sectionId));
      return;
    }
    const workCapture = event.target.closest("[data-work-capture]");
    if (workCapture && !workCapture.closest(".work-center")) {
      window.HHWorkCenter?.openCapture?.();
      return;
    }
    if (event.target.closest("[data-hh-core-exit]")) {
      event.preventDefault();
      location.hash = "#/home";
      return;
    }
    if (event.target.closest("[data-shell-back]")) {
      location.hash = "#/platform";
      return;
    }
    if (event.target.closest("[data-shell-retry-route]")) {
      beginRouteFeedback(routeFromHash());
      pendingAssetRoute = "";
      routeAssetRetries.delete(routeFromHash());
      const retry = window.HHAssetLoader?.retryForRoute?.(routeFromHash());
      if (retry) retry.then(() => renderRouteWithTransition()).catch(renderRouteFailure);
      else renderRouteSafely();
      return;
    }
    const routeButton = event.target.closest("[data-app-route]");
    if (routeButton) {
      event.preventDefault();
      const route = platformSafeRoute(routeButton.dataset.appRoute);
      if (route) {
        routeButton.closest(".app-sidebar__tool-row")?.classList.add("is-launching");
        const nextHash = `#${route}`;
        if (location.hash === nextHash) renderRouteWithTransition();
        else {
          beginRouteFeedback(route);
          location.hash = nextHash;
        }
        if (mobileSidebarQuery.matches) {
          document.body.classList.add("app-sidebar-collapsed");
          syncMobileSidebarDock();
        }
        closePalette();
        closeOverlays({ restoreFocus: false });
      }
      return;
    }
    const toggle = event.target.closest("[data-shell-toggle]");
    if (toggle) {
      const collapsed = !document.body.classList.contains("app-sidebar-collapsed");
      document.body.classList.toggle("app-sidebar-collapsed", collapsed);
      syncMobileSidebarDock();
      if (!mobileSidebarQuery.matches) saveState({ collapsed });
      return;
    }
    if (event.target.closest("[data-command-open]")) { openPalette(); return; }
    const notificationToggle = event.target.closest("[data-notification-toggle]");
    if (notificationToggle) { openDrawer(notificationDrawer, notificationToggle); return; }
    const helpToggle = event.target.closest("[data-help-toggle]");
    if (helpToggle) { openDrawer(helpDrawer, helpToggle); return; }
    const userToggle = event.target.closest("[data-user-menu-toggle]");
    if (userToggle) { toggleUserMenu(userToggle); return; }
    if (event.target.closest("[data-drawer-close]")) { closeOverlays(); return; }
    if (event.target.closest("[data-shell-logout]")) {
      closeOverlays({ restoreFocus: false });
      window.HHCoreGateway?.leave?.({ source: "logout" });
      window.dispatchEvent(new CustomEvent("hh:logout-request"));
      return;
    }
    const favorite = event.target.closest("[data-shell-favorite]");
    if (favorite) {
      let favorites = [];
      try { favorites = JSON.parse(localStorage.getItem("hh-module-favorites") || "[]"); } catch {}
      const id = favorite.dataset.shellFavorite;
      const enabled = !favorites.includes(id);
      localStorage.setItem("hh-module-favorites", JSON.stringify(enabled ? [...favorites, id] : favorites.filter((item) => item !== id)));
      favorite.textContent = enabled ? "★ Đã yêu thích" : "☆ Yêu thích";
      return;
    }
    if (event.target.closest("[data-shell-show-profile]")) {
      shell.hidden = true;
      document.body.classList.remove("app-shell-enabled");
      legacyMain.hidden = false;
      platform.hidden = false;
      history.replaceState(null, "", `${location.pathname}${location.search}#about`);
      requestAnimationFrame(() => document.querySelector("#about")?.scrollIntoView({ behavior: "auto", block: "start" }));
      return;
    }
    if (userMenu?.classList.contains("is-open") && !event.target.closest("#appUserMenu")) closeOverlays({ restoreFocus: false });
  });
  document.addEventListener("input", (event) => {
    if (!event.target.matches("[data-app-hub-search]")) return;
    const query = normalizeSidebarSearch(event.target.value);
    const hub = event.target.closest("[data-module-hub]");
    const activeCategory = hub?.querySelector("[data-app-hub-filter][aria-pressed='true']")?.dataset.appHubFilter || "all";
    let visible = 0;
    hub?.querySelectorAll("[data-app-hub-item]").forEach((item) => {
      const matchesQuery = !query || item.dataset.appHubItem.includes(query);
      const matchesCategory = activeCategory === "all" || item.dataset.appHubCategory === activeCategory;
      item.hidden = !(matchesQuery && matchesCategory);
      visible += item.hidden ? 0 : 1;
    });
    const empty = hub?.querySelector("[data-app-hub-empty]");
    if (empty) empty.hidden = visible > 0;
  });
  document.addEventListener("change", (event) => {
    const setting = event.target.closest("[data-shell-setting]");
    if (!setting) return;
    const next = { [setting.dataset.shellSetting]: setting.checked };
    saveState(next);
    if (setting.dataset.shellSetting === "collapsed") {
      document.body.classList.toggle("app-sidebar-collapsed", setting.checked);
      syncMobileSidebarDock();
    }
    if (setting.dataset.shellSetting === "advanced") { document.body.classList.toggle("app-advanced-mode", setting.checked); renderNavigation(); }
  });
  document.addEventListener("keydown", (event) => {
    const galaxyLayerActive = document.body.dataset.hhProduct === "galaxy";
    const focusGalaxySearch = () => document.querySelector(".hh-galaxy-app [data-hgl1-global-search], .hh-galaxy-app [data-hgl1-sidebar-search], [data-gha-home-ai-host] [data-gha-search]")?.focus?.();
    if (!event.defaultPrevented && !event.repeat && !event.isComposing && !event.altKey && !event.shiftKey && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (galaxyLayerActive) focusGalaxySearch();
      else openPalette();
    }
    const typing = Boolean(event.target?.closest?.("input, textarea, select, [contenteditable], [role=textbox]"));
    if (!event.defaultPrevented && !event.repeat && !event.isComposing && !typing && !event.ctrlKey && !event.metaKey && !event.altKey && event.key === "/") {
      event.preventDefault();
      if (galaxyLayerActive) focusGalaxySearch();
      else openPalette();
    }
    if (!event.defaultPrevented && !event.repeat && !event.isComposing && !typing && event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && event.key.toLowerCase() === "h") { event.preventDefault(); location.hash = "#/platform"; }
    if (!event.defaultPrevented && !event.repeat && !event.isComposing && !typing && event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && event.key.toLowerCase() === "m") { event.preventDefault(); location.hash = galaxyLayerActive ? "#/galaxy/music" : "#/music-ai/project"; }
    if (event.key === "Escape") { closePalette(); closeOverlays(); closeSidebarContextMenu(); }
    if (!event.defaultPrevented && !event.repeat && !event.isComposing && palette?.open && ["ArrowDown", "ArrowUp", "Enter"].includes(event.key)) {
      const options = [...paletteResults.querySelectorAll("[role=option]")];
      if (!options.length) return;
      event.preventDefault();
      const current = Math.max(0, options.findIndex((option) => option.classList.contains("is-selected")));
      const next = event.key === "ArrowDown" ? (current + 1) % options.length : event.key === "ArrowUp" ? (current - 1 + options.length) % options.length : current;
      options.forEach((option, index) => {
        option.classList.toggle("is-selected", index === next);
        option.setAttribute("aria-selected", String(index === next));
      });
      if (event.key === "Enter") executePaletteOption(options[current]); else options[next].scrollIntoView({ block: "nearest" });
    }
  });
  paletteInput?.addEventListener("input", () => renderPalette(paletteInput.value));
  window.addEventListener("hh:assets-loading", (event) => {
    if (event.detail?.route && String(event.detail.route).split("?")[0] === cosmicLoaderRoute) {
      setCosmicLoaderPhase(1, 48, "Đang tải tài nguyên chuyên dụng cho workspace...");
    }
  });
  window.addEventListener("hh:assets-ready", (event) => {
    if (event.detail?.route && String(event.detail.route).split("?")[0] === cosmicLoaderRoute) {
      setCosmicLoaderPhase(2, 82, "Đang khởi tạo module và khôi phục trạng thái...");
    }
  });
  window.addEventListener("hh:route-rendered", (event) => {
    if (event.detail?.route && String(event.detail.route).split("?")[0] === cosmicLoaderRoute) {
      setCosmicLoaderPhase(2, 96, "Workspace đã sẵn sàng, đang hoàn thiện hiển thị...");
    }
  });
  window.addEventListener("hh:galaxy-shell-enabled-change", () => {
    cleanupGalaxyEngineTakeover();
    window.HHGalaxyLayerOne?.unmount?.();
    window.HHGalaxyCreatorStudio?.unmount?.();
    window.HHGalaxyHomeAI?.unmount?.();
    window.HHGalaxyCommunityShowcase?.unmount?.();
    window.HHGalaxyWebDesktop?.unmount?.();
    window.HHGalaxyDomainViews?.unmount?.();
    window.HHGalaxyPlanetHubs?.unmount?.();
    renderRouteSafely();
  });
  window.addEventListener("hashchange", renderRouteWithTransition);
  window.addEventListener("hh:modules-ready", () => {
    renderNavigation();
    renderRouteSafely();
  });
  window.addEventListener("hh:developer-tools-ready", renderRouteSafely);
  window.addEventListener("hh:youtube-creator-ready", renderRouteSafely);
  window.addEventListener("hh:comic-motion-ready", renderRouteSafely);
  window.addEventListener("hh:facebook-page-command-center-ready", renderRouteSafely);
  window.addEventListener("hh:settings-studio-ready", renderRouteSafely);
  window.addEventListener("hh:settings-saved", () => renderNavigation());
  window.addEventListener("hh:auth-change", (event) => {
    if (!event.detail?.user) window.HHCoreGateway?.leave?.({ source: "auth-cleared" });
    openNavigationSection = localStorage.getItem(sidebarStorageKey("open-section.v2")) || "ai-creative";
    expandedNavigationSections = new Set(readExpandedNavigationSections());
    if (!expandedNavigationSections.size && openNavigationSection) expandedNavigationSections.add(openNavigationSection);
    navigationRouteSnapshot = "";
    setShellVisibility();
    setUser();
    renderNavigation();
    requestAnimationFrame(releaseAuthInteractionLocks);
    window.setTimeout(releaseAuthInteractionLocks, 600);
  });
  const initial = stored();
  const syncResponsiveSidebar = (isMobile = mobileSidebarQuery.matches) => {
    document.body.classList.toggle("app-sidebar-collapsed", isMobile || Boolean(stored().collapsed));
    syncMobileSidebarDock();
  };
  syncResponsiveSidebar();
  if (mobileSidebarQuery.addEventListener) mobileSidebarQuery.addEventListener("change", (event) => syncResponsiveSidebar(event.matches));
  else mobileSidebarQuery.addListener((event) => syncResponsiveSidebar(event.matches));
  document.body.classList.toggle("app-advanced-mode", Boolean(initial.advanced));
  const updateClock = () => {
    const now = new Date();
    const clock = byId("shellClock");
    const date = byId("shellDate");
    const headerClock = byId("shellHeaderClock");
    const locale = document.documentElement.lang === "en" ? "en-US" : "vi-VN";
    const timeZone = document.body.dataset.hhTimezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Bangkok";
    const hour12 = document.body.dataset.hhTimeFormat === "12h";
    const dateLocale = document.body.dataset.hhDateFormat === "yyyy-mm-dd" ? "en-CA" : document.body.dataset.hhDateFormat === "mm/dd/yyyy" ? "en-US" : "vi-VN";
    const time = now.toLocaleTimeString(locale, { timeZone, hour: "2-digit", minute: "2-digit", hour12 });
    if (clock) clock.textContent = time;
    if (date) date.textContent = `${now.toLocaleDateString(locale, { timeZone, weekday: "long" })}, ${now.toLocaleDateString(dateLocale, { timeZone, day: "2-digit", month: "2-digit", year: "numeric" })}`;
    if (headerClock) headerClock.textContent = time;
  };
  const updateHeaderNetwork = () => {
    const status = byId("shellHeaderNetwork");
    if (!status) return;
    status.textContent = navigator.onLine ? "Online" : "Ngoại tuyến";
    status.closest(".app-live-status")?.classList.toggle("is-offline", !navigator.onLine);
  };
  updateClock();
  updateHeaderNetwork();
  setInterval(updateClock, 60000);
  addEventListener("online", updateHeaderNetwork);
  addEventListener("offline", updateHeaderNetwork);
  addEventListener("hh:workspace-settings-applied", updateClock);
  setShellVisibility();
}

// The platform workspaces create thousands of DOM nodes.  They used to be
// rendered behind the sign-in gate, which made the first visit feel frozen on
// desktop computers.  Start optional, authenticated features only after a
// verified session is available.
function initPlatformOnDemand(initializer) {
  let initialized = false;
  const start = () => {
    if (initialized) return;
    initialized = true;
    initializer();
  };
  window.addEventListener("hh:workspace-open", start);
}

function initAppShellAfterGalaxyRuntime() {
  const brandReady = window.HHAssetLoader?.ensureGroup?.("brand");
  if (!brandReady || typeof brandReady.then !== "function") {
    initAppShell();
    return;
  }
  brandReady.then(initAppShell, initAppShell);
}

resizeCanvas();
updateScrollMeter();
initReveal();
initTheme();
initVoteStats();
initPublicPresence();
initRealtimeAuth();
initAppShellAfterGalaxyRuntime();
initPlatformOnDemand(() => {
  drawParticles();
  initHomeNeonInteractions();
  initPlatformLivebar();
  initSuperPlatform();
  initCreatorWorkspace();
  initCommunityChatV2();
  initMusicPlayer();
  initMiniTabs();
  initTool();
});
if (document.body.classList.contains("tool-neon-page")) {
  initMiniTabs();
  initTool();
}
window.addEventListener("hh:ai-script-mounted", () => {
  initMiniTabs();
  initTool();
});

window.addEventListener("resize", resizeCanvas);
window.addEventListener("scroll", updateScrollMeter, { passive: true });

