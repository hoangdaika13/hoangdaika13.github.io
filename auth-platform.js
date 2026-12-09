(() => {
  "use strict";

  const GUEST_KEY = "hh.auth.guest";
  const LAST_PROFILE_KEY = "hh.auth.last-profile";
  const STREAK_KEY = "hh.auth.login-streak";
  const PUBLIC_GUIDE_FEATURES = new Map([
    ["#/rubik/giai-khoi", "Giải khối Rubik 3×3"], ["#/rubik/mo-phong", "Mô phỏng Rubik 3D"],
    ["#/mathcore", "MATHCORE AI"], ["#/university", "Đại học & Cao đẳng"],
    ["#/all-game", "All Game"], ["#/all-game/merge", "Neon Merge"], ["#/all-game/sudoku-mini", "Sudoku Mini"],
    ["#/all-game/connect-four", "Four Connect"], ["#/all-game/futsal-match", "Futsal Sắc Màu"]
  ]);
  const PUBLIC_FEATURE_ROUTES = new Set([
    "#/chat-ai", "#/create", "#/draw", "#/music-ai", "#/comic-motion-studio", "#/media-design", "#/graphic-design",
    "#/social-media-tools", "#/work", "#/davinci-resolve", "#/dev-tools", "#/tools", "#/copyright",
    "#/learn", "#/focus-room", "#/learn/study-together", "#/english", "#/japanese", "#/chinese", "#/phat-phap",
    "#/universe", "#/play", "#/rubik", "#/multiverse", "#/game", "#/comic-reader", "#/cinema", "#/music", "#/patin", "#/fortune",
    "#/google", "#/youtube", "#/discord", "#/communication", "#/remote", "#/vietnam-law", "#/galaxy", "#/support",
    ...PUBLIC_GUIDE_FEATURES.keys()
  ]);
  // The public catalogues link to these modules and their public game/tool entries.
  const rubikLearningRoute = (hash) =>
    /^#\/rubik(?:\/(?:hoc|cong-thuc|mo-phong|giai-khoi|luyen-tap|dong-ho|tien-trinh)(?:\/[a-z0-9-]{1,60})?)?(?:\?[a-z0-9=&_%+.-]*)?$/i.test(hash)
      ? hash : "";
  const catalogDetailRoute = /^#\/(?:all-game|tools)\/[a-z0-9-]{1,60}$/;
  const publicFeatureRoute = (hash = location.hash) =>
    PUBLIC_FEATURE_ROUTES.has(hash) || catalogDetailRoute.test(hash) ? hash : rubikLearningRoute(hash);
  const studyInviteRoute = () => {
    const raw=location.hash.replace(/^#/,"");
    if(raw.split("?")[0]!=="/learn/study-together")return "";
    const code=new URLSearchParams(raw.split("?").slice(1).join("?")).get("invite")||"";
    return /^[a-f0-9]{16}$/i.test(code)?"#/learn/study-together?invite="+code.toUpperCase():"";
  };
  const AUTH_REQUEST_TIMEOUT = 9000;
  const SESSION_VISUAL_TIMEOUT = 4200;
  let memoryToken = "";
  let initialized = false;
  let qrPoll = 0;
  let credentialedFetchInstalled = false;
  let turnstileLoader = null;
  let bootReleaseAllowed = false;
  let bootReleaseTimer = 0;
  let bootSoundEnabled = false;
  const bootSurface = document.querySelector("#hhBootSurface");
  const bootMessage = bootSurface?.querySelector("[data-hh-boot-message]");
  const bootTitle = bootSurface?.querySelector("[data-hh-boot-title]");
  const bootDetail = bootSurface?.querySelector("[data-hh-boot-detail]");
  const bootRouteLabel = bootSurface?.querySelector("[data-hh-boot-route]");
  const bootRouteSymbol = bootSurface?.querySelector("[data-hh-boot-symbol]");
  const BOOT_MOTION_KEY = "hh.boot.motion-mode";
  const BOOT_SOUND_KEY = "hh.boot.sound-enabled";
  const BOOT_ROUTES = Object.freeze([
    { prefix: "/chat-ai", visual: "chat", label: "Chat AI", symbol: "AI" },
    { prefix: "/draw", visual: "draw", label: "Vẽ", symbol: "∿" },
    { prefix: "/music-ai", visual: "music", label: "Làm nhạc AI", symbol: "♫" },
    { prefix: "/media-design", visual: "media", label: "Media & Design", symbol: "◈" },
    { prefix: "/dev-tools", visual: "dev", label: "DEV", symbol: "</>" },
    { prefix: "/chinese", visual: "chinese", label: "HH Chinese", symbol: "中" },
    { prefix: "/fortune", visual: "fortune", label: "Xem bói", symbol: "✦" },
    { prefix: "/discord", visual: "discord", label: "Discord", symbol: "◌" },
    { prefix: "/home", visual: "home", label: "Trang chủ", symbol: "⌂" }
  ]);
  const BOOT_PHASES = Object.freeze({
    verify: { progress: "16.67%", message: "Đang xác minh phiên an toàn…", detail: "Phiên được kiểm tra riêng tư trên thiết bị" },
    interface: { progress: "50%", message: "Đang tải giao diện…", detail: "Chỉ tải tài nguyên của workspace hiện tại" },
    restore: { progress: "50%", message: "Đang khôi phục workspace…", detail: "Đang đồng bộ bố cục và tùy chọn đã lưu" },
    complete: { progress: "100%", message: "Workspace đã sẵn sàng.", detail: "Hoàn tất · Mở cổng an toàn" },
    error: { progress: "100%", message: "Không thể mở workspace.", detail: "Bạn có thể thử lại mà không mất dữ liệu" }
  });
  const currentRoute = () => {
    const value = location.hash.replace(/^#/, "").split("?")[0] || "/platform";
    return value.startsWith("/") ? value : `/${value}`;
  };
  const routeVisual = (route = currentRoute()) => {
    const value = String(route || "/platform").split("?")[0];
    return BOOT_ROUTES.find((item) => value === item.prefix || value.startsWith(`${item.prefix}/`)) || BOOT_ROUTES.at(-1);
  };
  const readBootStorage = (key) => {
    try { return localStorage.getItem(key); }
    catch { return null; }
  };
  const preferredBootMotion = () => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return "static";
    const saved = readBootStorage(BOOT_MOTION_KEY);
    if (["static", "balanced", "cinematic"].includes(saved)) return saved;
    try {
      const workspaceSettings = JSON.parse(readBootStorage("hh.settings-studio.v1") || "{}");
      const workspaceMode = workspaceSettings?.settings?.motion?.level;
      if (["static", "balanced", "cinematic"].includes(workspaceMode)) return workspaceMode;
    } catch {}
    const authMode = document.body?.dataset.authMotionMode || readBootStorage("hh.auth.motion-mode");
    if (["off", "static"].includes(authMode)) return "static";
    if (["high", "vivid", "cinematic"].includes(authMode)) return "cinematic";
    try {
      const preferences = JSON.parse(readBootStorage("hh.app-theme.preferences.v1") || "{}");
      if (preferences.reducedMotion || preferences.effects === "off") return "static";
    } catch {}
    return "balanced";
  };
  const setBootMotion = (mode = "balanced", persist = true) => {
    const requested = ["static", "balanced", "cinematic"].includes(mode) ? mode : "balanced";
    const effective = matchMedia("(prefers-reduced-motion: reduce)").matches ? "static" : requested;
    if (bootSurface) bootSurface.dataset.motionMode = effective;
    if (persist) {
      try { localStorage.setItem(BOOT_MOTION_KEY, requested); } catch {}
    }
    return effective;
  };
  const updateSurfaceBoot = (options = {}) => {
    const input = typeof options === "string" ? { message: options } : options;
    const route = input.route || currentRoute();
    const phaseName = BOOT_PHASES[input.phase] ? input.phase : (bootSurface?.dataset.bootPhase || "verify");
    const phase = BOOT_PHASES[phaseName];
    const visual = routeVisual(route);
    if (bootSurface) {
      bootSurface.dataset.bootRoute = visual.visual;
      bootSurface.dataset.bootPhase = input.error ? "error" : phaseName;
      bootSurface.style.setProperty("--boot-progress", phase.progress);
      bootSurface.setAttribute("aria-label", input.error ? "HH Platform gặp lỗi khi khởi tạo" : `${visual.label} đang khởi tạo`);
    }
    if (bootRouteLabel) bootRouteLabel.textContent = visual.label;
    if (bootRouteSymbol) bootRouteSymbol.textContent = visual.symbol;
    if (bootTitle) bootTitle.textContent = input.title || `Đang mở ${visual.label === "Trang chủ" ? "HH Platform" : visual.label}`;
    if (bootMessage) bootMessage.textContent = input.message || phase.message;
    if (bootDetail) bootDetail.textContent = input.detail || phase.detail;
    const phaseOrder = { verify: 0, interface: 1, restore: 1, complete: 2 };
    const activeIndex = phaseOrder[phaseName] ?? 1;
    bootSurface?.querySelectorAll("[data-hh-boot-step]").forEach((step, index) => {
      const state = input.error && index === activeIndex ? "error" : index < activeIndex || phaseName === "complete" ? "done" : index === activeIndex ? "active" : "pending";
      step.dataset.state = state;
    });
    return { route: visual.visual, phase: phaseName };
  };
  const holdSurfaceBoot = (options = {}) => {
    const input = typeof options === "string" ? { message: options } : options;
    clearTimeout(bootReleaseTimer);
    document.body.classList.add("hh-surface-pending", "auth-resolving");
    document.body.classList.remove("hh-surface-releasing");
    document.documentElement.dataset.hhSurface = "boot";
    if (bootSurface) {
      bootSurface.classList.remove("is-completing");
      bootSurface.hidden = false;
      bootSurface.inert = false;
      bootSurface.setAttribute("aria-hidden", "false");
    }
    setBootMotion(input.mode || preferredBootMotion(), false);
    updateSurfaceBoot({ route: input.route, phase: input.phase || "verify", message: input.message, detail: input.detail, title: input.title });
    return true;
  };
  const playBootCompletionTone = () => {
    if (!bootSoundEnabled || !navigator.userActivation?.hasBeenActive) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      const context = new AudioContextClass();
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.035, context.currentTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.24);
      gain.connect(context.destination);
      [523.25, 783.99].forEach((frequency, index) => {
        const oscillator = context.createOscillator();
        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        oscillator.connect(gain);
        oscillator.start(context.currentTime + index * 0.045);
        oscillator.stop(context.currentTime + 0.25);
      });
      window.setTimeout(() => context.close().catch(() => {}), 320);
    } catch {}
  };
  const releaseSurfaceBoot = (surface = "app", options = {}) => {
    if (!bootReleaseAllowed) return false;
    const input = typeof options === "string" ? { message: options } : options;
    const route = input.route || currentRoute();
    const wasVisible = Boolean(bootSurface && !bootSurface.hidden && document.body.classList.contains("hh-surface-pending"));
    clearTimeout(bootReleaseTimer);
    if (input.error) {
      updateSurfaceBoot({ route, phase: "error", error: true, message: input.message, detail: input.detail });
    } else {
      updateSurfaceBoot({ route, phase: "complete", message: input.message || (route === "/home" ? "Trang chủ đã sẵn sàng." : `${routeVisual(route).label} đã sẵn sàng.`) });
    }
    const mode = setBootMotion(preferredBootMotion(), false);
    document.body.classList.remove("hh-surface-pending", "auth-resolving");
    document.body.classList.remove("hh-auth-surface-preparing");
    document.documentElement.dataset.hhSurface = surface;
    document.documentElement.dataset.hhSurfaceReady = surface;
    if (!wasVisible) {
      document.body.classList.remove("hh-surface-releasing");
      if (bootSurface) {
        bootSurface.hidden = true;
        bootSurface.inert = true;
        bootSurface.classList.remove("is-completing");
        bootSurface.setAttribute("aria-hidden", "true");
      }
      return true;
    }
    document.body.classList.add("hh-surface-releasing");
    if (bootSurface) {
      bootSurface.classList.add("is-completing");
      bootSurface.inert = true;
    }
    playBootCompletionTone();
    const releaseDuration = mode === "cinematic" ? 320 : mode === "balanced" ? 220 : 1;
    bootReleaseTimer = window.setTimeout(() => {
      document.body.classList.remove("hh-surface-releasing");
      if (bootSurface) {
        bootSurface.hidden = true;
        bootSurface.classList.remove("is-completing");
        bootSurface.setAttribute("aria-hidden", "true");
      }
    }, releaseDuration);
    return true;
  };
  const failSurfaceBoot = (error, options = {}) => {
    const message = typeof error === "string" ? error : String(error?.message || "Không thể mở workspace.");
    updateSurfaceBoot({ route: options.route || currentRoute(), phase: "error", error: true, message, detail: options.detail });
    return releaseSurfaceBoot(options.surface || "app-error", { route: options.route || currentRoute(), message, detail: options.detail, error: true });
  };
  const setBootSound = (enabled, persist = true) => {
    bootSoundEnabled = Boolean(enabled);
    if (persist) {
      try { localStorage.setItem(BOOT_SOUND_KEY, bootSoundEnabled ? "1" : "0"); } catch {}
    }
    return bootSoundEnabled;
  };
  const storedBootSound = readBootStorage(BOOT_SOUND_KEY);
  if (storedBootSound == null) {
    try {
      const workspaceSettings = JSON.parse(readBootStorage("hh.settings-studio.v1") || "{}");
      bootSoundEnabled = workspaceSettings?.settings?.motion?.portalSound === true;
    } catch { bootSoundEnabled = false; }
  } else bootSoundEnabled = storedBootSound === "1";
  setBootMotion(preferredBootMotion(), false);
  window.HHSurfaceBoot = Object.freeze({
    hold: holdSurfaceBoot,
    update: updateSurfaceBoot,
    release: releaseSurfaceBoot,
    fail: failSurfaceBoot,
    setMode: setBootMotion,
    setSound: setBootSound,
    pending: () => document.body.classList.contains("hh-surface-pending")
  });
  window.addEventListener("hh:auth-motion-mode-change", (event) => {
    const mode = event.detail?.mode === "vivid" ? "cinematic" : event.detail?.mode === "static" ? "static" : "balanced";
    setBootMotion(mode, false);
  });
  const syncBootSettings = (event) => {
    const settings = event.detail?.settings;
    if (!settings) return;
    setBootMotion(settings.accessibility?.reducedMotion ? "static" : settings.motion?.level, false);
    setBootSound(settings.motion?.portalSound === true, false);
  };
  window.addEventListener("hh:workspace-settings-applied", syncBootSettings);
  window.addEventListener("hh:settings-applied", syncBootSettings);
  window.addEventListener("hh:settings-preview", syncBootSettings);
  const AUTH_ENDPOINTS = Object.freeze({
    passkeyLoginOptions: "/api/auth/passkey-login-options",
    passkeyLoginVerify: "/api/auth/passkey-login-verify",
    recoveryRequest: "/api/auth/password-recovery-request",
    recoveryVerify: "/api/auth/password-recovery-verify",
    recoveryReset: "/api/auth/password-recovery-reset",
    recoveryCodeLogin: "/api/auth/recovery-code-login",
    emailVerificationRequest: "/api/auth/email-verification-request",
    emailVerificationVerify: "/api/auth/email-verification-verify",
    qrCreate: "/api/auth/qr-create",
    qrStatus: "/api/auth/qr-status",
    qrApprove: "/api/auth/qr-approve"
  });

  const token = () => memoryToken;
  const setToken = (value = "") => {
    memoryToken = String(value || "");
  };

  const fromBase64Url = (value) => {
    const normalized = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="));
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  };

  const toBase64Url = (value) => {
    const bytes = new Uint8Array(value || []);
    let binary = "";
    bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  };

  const credentialJSON = (credential) => ({
    id: credential.id,
    rawId: toBase64Url(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment || undefined,
    clientExtensionResults: credential.getClientExtensionResults?.() || {},
    response: {
      clientDataJSON: toBase64Url(credential.response.clientDataJSON),
      authenticatorData: credential.response.authenticatorData ? toBase64Url(credential.response.authenticatorData) : undefined,
      signature: credential.response.signature ? toBase64Url(credential.response.signature) : undefined,
      userHandle: credential.response.userHandle ? toBase64Url(credential.response.userHandle) : undefined,
      attestationObject: credential.response.attestationObject ? toBase64Url(credential.response.attestationObject) : undefined,
      transports: credential.response.getTransports?.() || undefined
    }
  });

  const publicKeyOptions = (options = {}) => ({
    ...options,
    challenge: fromBase64Url(options.challenge),
    user: options.user ? { ...options.user, id: fromBase64Url(options.user.id) } : undefined,
    allowCredentials: options.allowCredentials?.map((item) => ({ ...item, id: fromBase64Url(item.id) })),
    excludeCredentials: options.excludeCredentials?.map((item) => ({ ...item, id: fromBase64Url(item.id) }))
  });

  const readJSON = (storage, key, fallback = null) => {
    try { return JSON.parse(storage.getItem(key) || "null") ?? fallback; }
    catch { return fallback; }
  };

  const writePublicProfile = (user) => {
    if (!user) return;
    const profile = {
      id: user.id || "",
      name: user.name || user.email || "Thành viên HH",
      email: user.email || "",
      avatar: user.avatar || "",
      nickname: user.nickname || "",
      creativeColor: user.creativeColor || "#f05caf",
      interests: Array.isArray(user.interests) ? user.interests : [],
      roles: Array.isArray(user.roles) ? user.roles : [],
      systemRoles: Array.isArray(user.systemRoles) ? user.systemRoles : [],
      access: user.access && typeof user.access === "object"
        ? { admin: user.access.admin === true, owner: user.access.owner === true }
        : undefined,
      guest: Boolean(user.guest),
      lastWorkspace: user.lastWorkspace || localStorage.getItem("hh.auth.last-workspace") || "Command Center",
      lastSeenAt: new Date().toISOString()
    };
    localStorage.setItem("hh-auth-user", JSON.stringify(profile));
    if (!profile.guest) localStorage.setItem(LAST_PROFILE_KEY, JSON.stringify(profile));
    localStorage.setItem("hh-chat-last-name", profile.name);
  };

  const installCredentialedFetch = (backendOrigin) => {
    if (credentialedFetchInstalled || !backendOrigin) return;
    credentialedFetchInstalled = true;
    const nativeFetch = window.fetch.bind(window);
    window.fetch = (input, init = {}) => {
      const target = typeof input === "string" || input instanceof URL ? String(input) : String(input?.url || "");
      if (!target.startsWith(backendOrigin)) return nativeFetch(input, init);
      return nativeFetch(input, { credentials: "include", ...init });
    };
  };

  const recordLoginStreak = () => {
    const state = readJSON(localStorage, STREAK_KEY, { count: 0, lastDate: "" });
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    if (state.lastDate !== today) state.count = state.lastDate === yesterday ? Number(state.count || 0) + 1 : 1;
    state.lastDate = today;
    localStorage.setItem(STREAK_KEY, JSON.stringify(state));
    return state.count;
  };

  const compressAvatar = (file) => new Promise((resolve, reject) => {
    if (!file || file.size > 2 * 1024 * 1024) return reject(new Error("Ảnh đại diện cần nhỏ hơn 2 MB."));
    const image = new Image();
    const source = URL.createObjectURL(file);
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 160;
      canvas.height = 160;
      const context = canvas.getContext("2d");
      const scale = Math.max(160 / image.width, 160 / image.height);
      const width = image.width * scale;
      const height = image.height * scale;
      context.drawImage(image, (160 - width) / 2, (160 - height) / 2, width, height);
      URL.revokeObjectURL(source);
      resolve(canvas.toDataURL("image/webp", 0.78));
    };
    image.onerror = () => { URL.revokeObjectURL(source); reject(new Error("Không thể đọc ảnh đã chọn.")); };
    image.src = source;
  });

  function init({ realtimeUrl = "", socketUrl = "", randomId = () => crypto.randomUUID() } = {}) {
    if (initialized) return;
    initialized = true;
    installCredentialedFetch(realtimeUrl);

    const gate = document.querySelector("#authGate");
    const appShell = document.querySelector("#appShell");
    const statusNode = document.querySelector("#authGateStatus");
    const statusText = statusNode?.querySelector("span") || statusNode;
    const loginForm = document.querySelector("#gateLoginForm");
    const registerForm = document.querySelector("#gateRegisterForm");
    const logoutButton = document.querySelector("#logoutButton");
    const online = document.querySelector("#onlineCount");
    const note = document.querySelector("#realtimeNote");
    const consent = document.querySelector("#trackingConsent");
    if (!gate || !loginForm || !registerForm) return;
    /* Keep the gate laid out behind the opaque boot surface. WebGL can then
       render at its real viewport size without exposing any intermediate UI. */
    document.body.classList.add("hh-auth-surface-preparing");
    gate.dataset.authView = "login";

    let user = null;
    let socket = null;
    let oauthProviders = realtimeUrl ? { google: true, email: true } : {};
    let signupStep = 1;
    let emailTimer = 0;
    let captchaToken = "";
    let captchaWidgetId = null;
    let sessionWatchdog = 0;
    let authEpoch = 0;
    const anonymousIdKey = "hh-anonymous-id";
    let anonymousId = localStorage.getItem(anonymousIdKey);
    if (!anonymousId) {
      anonymousId = randomId();
      localStorage.setItem(anonymousIdKey, anonymousId);
    }

    const isAuthGalaxyVisualReady = () => {
      const galaxy = gate.querySelector("[data-hh-galaxy]");
      if (!galaxy || matchMedia("(max-width: 760px)").matches) return true;
      return galaxy.classList.contains("is-webgl-ready")
        || galaxy.dataset.livingGalaxy === "css-fallback";
    };

    const releaseAuthSurfaceWhenReady = () => {
      bootReleaseAllowed = true;
      if (isAuthGalaxyVisualReady()) return releaseSurfaceBoot("auth");
      holdSurfaceBoot({
        route: currentRoute(),
        phase: "interface",
        message: "Đang dựng ngân hà đăng nhập 3D…",
        detail: "Giữ một lớp hiển thị · Không chồng cảnh cũ"
      });
      return false;
    };

    gate.addEventListener("hh:auth-galaxy-ready", () => {
      if (user || gate.dataset.authSession === "background") return;
      releaseAuthSurfaceWhenReady();
    });

    const setStatus = (message, kind = "info", quiet = false) => {
      statusNode?.classList.toggle("is-quiet", quiet);
      if (statusText) statusText.textContent = message;
      statusNode?.classList.toggle("is-error", kind === "error");
      statusNode?.classList.toggle("is-success", kind === "success");
      statusNode?.classList.toggle("is-loading", kind === "loading");
      gate.dataset.authStatus = kind;
      const authCard = gate.querySelector("[data-auth-card]");
      if (authCard) authCard.dataset.authState = kind;
      window.HHAuthExperience?.setStatus?.(message, kind);
    };

    const finishSessionCheck = () => {
      window.clearTimeout(sessionWatchdog);
      gate.dataset.authSession = "ready";
      gate.removeAttribute("aria-busy");
    };

    gate.dataset.authSession = "background";
    gate.removeAttribute("aria-busy");
    setStatus("Cổng đăng nhập đã sẵn sàng · đang khôi phục phiên nền.", "info");
    sessionWatchdog = window.setTimeout(() => {
      if (gate.dataset.authSession !== "background" || user) return;
      setStatus("Sẵn sàng đăng nhập an toàn.", "info", true);
    }, SESSION_VISUAL_TIMEOUT);

    const setOAuthError = (message) => {
      setStatus(message, "error");
      loginForm.querySelectorAll("input, button").forEach((control) => { control.disabled = false; });
      loginForm.querySelector('[name="email"]')?.focus();
    };

    const setBusy = (form, busy, message = "Đang xác thực...") => {
      form?.classList.toggle("auth-authenticating", busy);
      form?.querySelectorAll("button, input, select").forEach((control) => {
        if (control.matches("[data-password-toggle]")) return;
        if (busy) {
          control.dataset.authDisabledBeforeBusy = control.disabled ? "true" : "false";
          control.disabled = true;
          return;
        }
        control.disabled = control.dataset.authDisabledBeforeBusy === "true";
        delete control.dataset.authDisabledBeforeBusy;
      });
      const submit = form?.querySelector('button[type="submit"]');
      if (submit) {
        const label = submit.querySelector("span") || submit;
        if (!submit.dataset.idleLabel) submit.dataset.idleLabel = label.textContent.trim();
        label.textContent = busy ? message : submit.dataset.idleLabel;
        submit.setAttribute("aria-busy", String(busy));
      }
    };

    const clearErrors = (form) => {
      form?.querySelectorAll("[data-field-error]").forEach((node) => { node.textContent = ""; });
      form?.querySelectorAll("[aria-invalid]").forEach((node) => node.removeAttribute("aria-invalid"));
    };

    const fieldError = (form, name, message) => {
      const input = form?.querySelector(`[name="${name}"]`);
      const error = form?.querySelector(`[data-field-error="${name}"]`) || input?.closest(".auth-field")?.querySelector("[data-field-error]");
      if (input) input.setAttribute("aria-invalid", "true");
      if (error) { error.textContent = message; error.hidden = false; }
      input?.focus();
      setStatus(message, "error");
      return false;
    };

    const api = async (path, options = {}) => {
      if (!realtimeUrl) throw new Error("Backend đăng nhập chưa được cấu hình.");
      const {
        timeout = AUTH_REQUEST_TIMEOUT,
        signal: externalSignal,
        ...requestOptions
      } = options;
      const controller = new AbortController();
      const abortFromCaller = () => controller.abort(externalSignal?.reason);
      if (externalSignal?.aborted) abortFromCaller();
      else externalSignal?.addEventListener?.("abort", abortFromCaller, { once: true });
      const timeoutId = window.setTimeout(() => controller.abort("auth-timeout"), Math.max(1000, Number(timeout) || AUTH_REQUEST_TIMEOUT));

      try {
        const response = await fetch(`${realtimeUrl}${path}`, {
          ...requestOptions,
          credentials: "include",
          cache: "no-store",
          signal: controller.signal,
          headers: {
            ...(requestOptions.body ? { "Content-Type": "application/json" } : {}),
            ...(token() ? { Authorization: `Bearer ${token()}` } : {}),
            ...(requestOptions.headers || {})
          }
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          const error = new Error(data.error || "Không thể kết nối máy chủ.");
          error.code = data.code || "";
          error.status = response.status;
          error.fields = data.fields || {};
          throw error;
        }
        return data;
      } catch (error) {
        if (controller.signal.aborted && !externalSignal?.aborted) {
          const timeoutError = new Error("Máy chủ phản hồi quá lâu. Hãy kiểm tra kết nối và thử lại.");
          timeoutError.code = "AUTH_TIMEOUT";
          timeoutError.status = 408;
          throw timeoutError;
        }
        throw error;
      } finally {
        window.clearTimeout(timeoutId);
        externalSignal?.removeEventListener?.("abort", abortFromCaller);
      }
    };

    const loadTurnstile = () => {
      if (window.turnstile) return Promise.resolve(window.turnstile);
      if (turnstileLoader) return turnstileLoader;
      turnstileLoader = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.onload = () => resolve(window.turnstile);
        script.onerror = () => reject(new Error("Không tải được bước xác minh bảo mật."));
        document.head.append(script);
      });
      return turnstileLoader;
    };

    const showAdaptiveCaptcha = async () => {
      const panel = loginForm.querySelector("[data-auth-captcha]");
      const mount = panel?.querySelector("[data-turnstile-widget]");
      const sitekey = oauthProviders.turnstileSiteKey;
      if (!panel || !mount || !sitekey) throw new Error("Máy chủ chưa cấu hình đầy đủ CAPTCHA thích ứng.");
      panel.hidden = false;
      const turnstile = await loadTurnstile();
      if (captchaWidgetId !== null) turnstile.reset(captchaWidgetId);
      else captchaWidgetId = turnstile.render(mount, {
        sitekey,
        theme: "dark",
        size: "flexible",
        callback: (value) => { captchaToken = value; setStatus("Xác minh bảo mật hoàn tất. Bạn có thể đăng nhập lại.", "success"); },
        "expired-callback": () => { captchaToken = ""; },
        "error-callback": () => { captchaToken = ""; setStatus("Không thể xác minh bảo mật. Hãy thử lại.", "error"); }
      });
      mount.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
    };

    const showPanel = (name) => {
      const authForms = gate.querySelector(".auth-gate-forms");
      const social = gate.querySelector(".auth-social-row");
      const divider = gate.querySelector(".auth-divider");
      const tabs = gate.querySelector(".auth-mode-tabs");
      const recovery = gate.querySelector("[data-forgot-panel]");
      const qr = gate.querySelector("[data-qr-panel]");
      const emailVerify = gate.querySelector("[data-email-verify-panel]");
      const previous = gate.dataset.authView;
      const special = name === "recovery" || name === "qr" || name === "verify-email";
      gate.dataset.authView = name;
      [authForms, social, divider, tabs].forEach((node) => { if (node) node.hidden = special; });
      if (recovery) recovery.hidden = name !== "recovery";
      if (qr) qr.hidden = name !== "qr";
      if (emailVerify) emailVerify.hidden = name !== "verify-email";
      if (!special) selectAuthPanel(name);
      else setStatus({
        recovery: "Khôi phục mật khẩu bằng email đã xác minh.",
        qr: "Đăng nhập an toàn bằng thiết bị khác.",
        "verify-email": "Nhập mã 6 số để hoàn tất xác minh email."
      }[name]);
      const focusSelector = {
        recovery: "[data-recovery-email]",
        "verify-email": "[data-email-verify-code]",
        qr: "[data-qr-close]"
      }[name] || (previous === "recovery" ? "[data-forgot-open]" : "");
      if (focusSelector) gate.querySelector(focusSelector)?.focus({ preventScroll: true });
    };

    const selectAuthPanel = (name) => {
      gate.dataset.authView = name;
      gate.querySelectorAll("[data-auth-tab]").forEach((tab) => {
        const active = tab.dataset.authTab === name;
        tab.classList.toggle("active", active);
        tab.setAttribute("aria-selected", String(active));
      });
      gate.querySelectorAll("[data-auth-panel]").forEach((panel) => { panel.hidden = panel.dataset.authPanel !== name; });
      clearErrors(name === "login" ? loginForm : registerForm);
      setStatus(name === "register" ? "Tạo HH ID miễn phí trong 3 bước." : "Sẵn sàng đăng nhập an toàn.", "info", name === "login");
    };

    const setSignupStep = (step) => {
      signupStep = Math.min(3, Math.max(1, Number(step) || 1));
      registerForm.querySelectorAll("[data-signup-step]").forEach((panel) => {
        panel.hidden = Number(panel.dataset.signupStep) !== signupStep;
        panel.setAttribute("aria-hidden", String(panel.hidden));
      });
      registerForm.querySelectorAll("[data-signup-step-nav]").forEach((button) => {
        const current = Number(button.dataset.signupStepNav);
        button.classList.toggle("active", current === signupStep);
        button.classList.toggle("complete", current < signupStep);
        button.setAttribute("aria-current", current === signupStep ? "step" : "false");
      });
      const stepMessages = {
        1: "Bước 1/3 · Tạo thông tin đăng nhập an toàn.",
        2: "Bước 2/3 · Hoàn thiện hồ sơ hiển thị.",
        3: "Bước 3/3 · Chọn sở thích để cá nhân hóa HH."
      };
      if (!registerForm.hidden) setStatus(stepMessages[signupStep]);
      window.HHAuthExperience?.setSignupStep?.(signupStep);
      const active = registerForm.querySelector(`[data-signup-step="${signupStep}"]`);
      active?.querySelector("input:not([type=hidden]), button")?.focus({ preventScroll: true });
    };

    const validateStep = (step) => {
      clearErrors(registerForm);
      const data = new FormData(registerForm);
      const email = String(data.get("email") || "").trim();
      const password = String(data.get("password") || "");
      if (step === 1) {
        if (!/^\S+@\S+\.\S+$/.test(email)) return fieldError(registerForm, "email", "Hãy nhập một địa chỉ email hợp lệ.");
        if (Array.from(password).length < 12) return fieldError(registerForm, "password", "Mật khẩu cần ít nhất 12 ký tự.");
        if (password !== data.get("confirmPassword")) return fieldError(registerForm, "confirmPassword", "Mật khẩu xác nhận chưa khớp.");
      }
      if (step === 2 && String(data.get("name") || "").trim().length < 2) return fieldError(registerForm, "name", "Tên hiển thị cần ít nhất 2 ký tự.");
      return true;
    };

    const renderReturningUser = () => {
      const profile = readJSON(localStorage, LAST_PROFILE_KEY);
      const card = gate.querySelector("[data-returning-user]");
      if (!card || !profile) return;
      card.hidden = false;
      card.querySelector("[data-returning-name]").textContent = String(profile.name || "bạn").split(/\s+/).at(-1);
      card.querySelector("[data-returning-workspace]").textContent = profile.lastWorkspace || "Command Center";
      card.querySelector("[data-returning-device]").textContent = profile.lastDevice || "Thiết bị gần nhất";
      const recentProject = card.querySelector("[data-auth-recent-project]");
      if (recentProject) recentProject.textContent = `Tiếp tục ${profile.lastProjectName || "dự án gần đây"} →`;
      const avatar = card.querySelector("[data-returning-avatar]");
      if (profile.avatar) {
        avatar.style.backgroundImage = `url(${JSON.stringify(profile.avatar).slice(1, -1)})`;
        avatar.textContent = "";
      } else avatar.textContent = String(profile.name || "HH").split(/\s+/).slice(-2).map((part) => part[0]).join("").toUpperCase();
      const loginEmail = loginForm.querySelector('[name="email"]');
      if (loginEmail && !loginEmail.value) loginEmail.value = profile.email || "";
    };

    const guideEntry = gate.querySelector("[data-auth-guide-entry]");
    const guideName = guideEntry?.querySelector("[data-auth-guide-name]");
    const guestRow = gate.querySelector("[data-guest-login]")?.closest(".auth-guest-row");
    const defaultGuestArea = guestRow?.parentElement;
    const syncGuideEntry = () => {
      if (!guideName || !guestRow || !defaultGuestArea) return;
      const hash = location.hash;
      const name = PUBLIC_GUIDE_FEATURES.get(hash) || (PUBLIC_FEATURE_ROUTES.has(hash) || catalogDetailRoute.test(hash) ? "công cụ đã chọn" : "");
      guideEntry.hidden = !name;
      if (name) guideName.textContent = name;
      const area = name ? guideEntry : defaultGuestArea;
      if (guestRow.parentElement !== area) area.append(guestRow);
    };
    window.addEventListener("hashchange", () => { if (!user) syncGuideEntry(); });

    const setGateState = () => {
      const authenticated = Boolean(user);
      if (!authenticated) syncGuideEntry();
      const sessionResolving = gate.dataset.authSession === "background" && !authenticated;
      document.body.classList.toggle("auth-unlocked", authenticated);
      document.body.classList.toggle("auth-locked", !authenticated && !sessionResolving);
      document.body.classList.toggle("auth-authenticated", authenticated);
      document.body.classList.toggle("auth-guest", Boolean(user?.guest));
      gate.setAttribute("aria-hidden", String(authenticated || sessionResolving));
      gate.hidden = authenticated || sessionResolving;
      gate.inert = authenticated || sessionResolving;
      gate.style.pointerEvents = authenticated ? "none" : "";
      if (appShell) {
        appShell.hidden = !authenticated;
        appShell.inert = !authenticated;
        appShell.setAttribute("aria-hidden", String(!authenticated));
      }
      if (!authenticated) {
        document.querySelectorAll(".hh-living-warp, .auth-transition-runtime, .hcp-portal-transition").forEach((overlay) => {
          overlay.classList.remove("is-active", "is-playing");
          overlay.setAttribute("aria-hidden", "true");
          overlay.style.pointerEvents = "none";
        });
      }
      if (authenticated) {
        bootReleaseAllowed = true;
        const route = currentRoute();
        const routeReady = document.documentElement.dataset.hhRouteReady === route;
        const homeReady = route !== "/home" || Boolean(document.querySelector('[data-shell-view="home"].hgc-active #homeGalaxyCommandRoot [data-hgc-root]'));
        if (routeReady && homeReady) releaseSurfaceBoot(route === "/home" ? "home" : "app", { route });
        else holdSurfaceBoot({ route, phase: "restore", message: route === "/home" ? "Đang hoàn thiện Trang chủ…" : "Đang mở workspace của bạn…" });
        document.body.classList.remove("auth-panel-open", "app-route-changing");
        document.querySelectorAll(".auth-transition-runtime, .hcp-portal-transition").forEach((overlay) => {
          overlay.classList.remove("is-active", "is-playing");
          overlay.setAttribute("aria-hidden", "true");
          overlay.style.pointerEvents = "none";
        });
        window.HHAuthCreativeUniverse?.destroy?.();
        writePublicProfile(user);
        window.dispatchEvent(new CustomEvent("hh:auth-change", { detail: { user, token: token(), guest: Boolean(user.guest) } }));
      } else if (sessionResolving) {
        bootReleaseAllowed = false;
        holdSurfaceBoot({ route: currentRoute(), phase: "verify", message: "Đang khôi phục phiên an toàn…" });
      } else {
        releaseAuthSurfaceWhenReady();
      }
    };

    const completeAuth = async (data, message) => {
      setToken(data.token || "");
      sessionStorage.removeItem(GUEST_KEY);
      user = data.user || null;
      if (!user) throw new Error("Máy chủ không trả về hồ sơ tài khoản.");
      const streak = recordLoginStreak();
      gate.classList.add("auth-success");
      setStatus(`${message} · Chuỗi hoạt động ${streak} ngày`, "success");
      const pendingRoute = sessionStorage.getItem("hh.auth.pending-route") || studyInviteRoute() || publicFeatureRoute() || "#/platform";
      sessionStorage.removeItem("hh.auth.pending-route");
      finishSessionCheck();
      if (location.hash !== pendingRoute) history.replaceState({}, document.title, `${location.pathname}${location.search}${pendingRoute}`);
      setGateState();
      connectSocket();

      // The workspace is already unlocked. The cinematic transition is visual
      // polish only and must never hold the authenticated session hostage.
      const transition = window.HHAuthTransitionRuntime;
      if (transition?.available && typeof transition.play === "function") {
        Promise.resolve(transition.play({ user, message })).catch(() => {});
      }
    };

    const loadMe = async () => {
      const restoreEpoch = authEpoch;
      try {
        if (sessionStorage.getItem(GUEST_KEY) === "1") {
          user = readJSON(sessionStorage, "hh.auth.guest-user", { id: "guest", name: "Khách HH", email: "", roles: [], guest: true });
          setStatus("Đang dùng chế độ khách · dữ liệu chỉ lưu trên thiết bị.", "success");
          return;
        }
        if (!realtimeUrl) {
          setStatus("Bạn có thể dùng thử công cụ local với chế độ khách.");
          return;
        }
        const data = await api("/api/auth/me?compact=1", { timeout: 5000 });
        if (restoreEpoch !== authEpoch) return;
        user = data.user || null;
        if (user) {
          writePublicProfile(user);
          setStatus(`Chào mừng ${user.name || user.email} quay lại.`, "success");
        } else setStatus("Sẵn sàng đăng nhập an toàn.", "info", true);
      } catch (error) {
        if (restoreEpoch !== authEpoch) return;
        setToken("");
        user = null;
        const localPreview = ["localhost", "127.0.0.1"].includes(location.hostname) && [0, 404].includes(Number(error.status || 0));
        setStatus(
          localPreview
            ? "Bản xem trước local · đăng nhập máy chủ cần Vercel, chế độ khách vẫn hoạt động."
            : "Không khôi phục được phiên cũ · bạn vẫn có thể đăng nhập ngay.",
          "info"
        );
      } finally {
        if (restoreEpoch === authEpoch) {
          finishSessionCheck();
          setGateState();
        }
      }
    };

    const login = async (event) => {
      event.preventDefault();
      authEpoch += 1;
      finishSessionCheck();
      clearErrors(loginForm);
      const data = new FormData(loginForm);
      const email = String(data.get("email") || "").trim();
      const password = String(data.get("password") || "");
      if (!/^\S+@\S+\.\S+$/.test(email)) return fieldError(loginForm, "email", "Hãy nhập một địa chỉ email hợp lệ.");
      if (!password) return fieldError(loginForm, "password", "Hãy nhập mật khẩu của bạn.");
      try {
        setBusy(loginForm, true);
        setStatus("Đang xác thực tài khoản...");
        const result = await api("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email: data.get("email"), password: data.get("password"), remember: data.get("remember") === "on", captchaToken })
        });
        captchaToken = "";
        await completeAuth(result, "Đăng nhập thành công");
        loginForm.reset();
      } catch (error) {
        if (error.code === "CAPTCHA_REQUIRED") {
          try { await showAdaptiveCaptcha(); }
          catch (captchaError) { setStatus(captchaError.message, "error"); }
        }
        const field = error.status === 401 ? "password" : (error.fields?.email ? "email" : "password");
        fieldError(loginForm, field, error.message);
      } finally { setBusy(loginForm, false); }
    };

    const register = async (event) => {
      event.preventDefault();
      authEpoch += 1;
      finishSessionCheck();
      if (signupStep < 3) {
        if (validateStep(signupStep)) setSignupStep(signupStep + 1);
        return;
      }
      if (!validateStep(1) || !validateStep(2)) return;
      if (oauthProviders.email === false) {
        setStatus("Đăng ký bằng email đang tạm tắt vì máy chủ chưa cấu hình gửi mã xác minh. Hãy tiếp tục bằng Google.", "error");
        gate.querySelector('[data-oauth-provider="google"]')?.focus({ preventScroll: true });
        return;
      }
      const data = new FormData(registerForm);
      const interests = data.getAll("interests");
      if (!interests.length) return setStatus("Hãy chọn ít nhất một lĩnh vực để cá nhân hóa.", "error");
      if (data.get("consent") !== "on") return setStatus("Bạn cần đồng ý điều khoản để tạo tài khoản.", "error");
      try {
        setBusy(registerForm, true, "Đang tạo HH ID...");
        setStatus("Đang tạo hồ sơ và gửi email xác minh...");
        const result = await api("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({
            email: data.get("email"), password: data.get("password"), name: data.get("name"), nickname: data.get("nickname"),
            avatar: data.get("avatar"), creativeColor: data.get("creativeColor"), interests, consent: true
          })
        });
        if (result.verificationRequired) {
          setToken(result.token || "");
          user = result.user;
          gate.querySelector("[data-email-verify-address]").textContent = String(data.get("email") || "");
          const verifyStatus = gate.querySelector("[data-email-verify-status]");
          verifyStatus.textContent = result.verificationDelivery === "sent"
            ? "Mã xác minh đã được gửi. Hãy kiểm tra cả thư mục Spam."
            : result.verificationDelivery === "failed"
              ? "Tài khoản đã tạo nhưng Resend chưa giao được mã. Hãy bấm Gửi lại mã; nếu vẫn lỗi, dùng Google và báo quản trị viên."
              : "Máy chủ chưa có khóa Resend và người gửi hợp lệ. Hãy dùng Google trong lúc quản trị viên hoàn tất cấu hình.";
          if (result.developmentCode) gate.querySelector("[data-email-verify-code]").value = result.developmentCode;
          showPanel("verify-email");
          setStatus("Tài khoản đã tạo · còn một bước xác minh email.", "success");
        } else {
          await completeAuth(result, "Tạo tài khoản thành công");
          registerForm.reset();
          setSignupStep(1);
        }
      } catch (error) {
        const field = error.status === 409 ? "email" : (error.fields?.name ? "name" : "email");
        fieldError(registerForm, field, error.message);
      } finally { setBusy(registerForm, false); }
    };

    const passkeyLogin = async () => {
      if (!window.PublicKeyCredential || !navigator.credentials) return setStatus("Trình duyệt này chưa hỗ trợ Passkey.", "error");
      const email = loginForm.querySelector('[name="email"]')?.value.trim() || "";
      try {
        setStatus("Đang chuẩn bị Passkey...");
        const options = await api(AUTH_ENDPOINTS.passkeyLoginOptions, { method: "POST", body: JSON.stringify({ email }) });
        const credential = await navigator.credentials.get({ publicKey: publicKeyOptions(options.options || options) });
        const result = await api(AUTH_ENDPOINTS.passkeyLoginVerify, { method: "POST", body: JSON.stringify({ requestId: options.requestId, response: credentialJSON(credential) }) });
        await completeAuth(result, "Đăng nhập bằng Passkey thành công");
      } catch (error) { setStatus(error.name === "NotAllowedError" ? "Bạn đã hủy yêu cầu Passkey." : error.message, "error"); }
    };

    const requestRecovery = async () => {
      const panel = gate.querySelector("[data-forgot-panel]");
      const email = panel.querySelector("[data-recovery-email]").value.trim();
      const verify = panel.querySelector("[data-recovery-verify]");
      const code = panel.querySelector("[data-recovery-code]").value.trim();
      const password = panel.querySelector("[data-recovery-password]").value;
      const status = panel.querySelector("[data-recovery-status]");
      try {
        if (verify.hidden) {
          if (oauthProviders.email === false) {
            status.textContent = "Khôi phục bằng email đang tạm tắt vì dịch vụ gửi mã chưa được cấu hình. Bạn vẫn có thể đăng nhập bằng Google.";
            return;
          }
          if (!/^\S+@\S+\.\S+$/.test(email)) {
            status.textContent = "Hãy nhập một địa chỉ email hợp lệ.";
            panel.querySelector("[data-recovery-email]").focus();
            return;
          }
          const result = await api(AUTH_ENDPOINTS.recoveryRequest, { method: "POST", body: JSON.stringify({ email }) });
          if (result.delivery === "email-provider-unavailable") {
            status.textContent = "Máy chủ chưa cấu hình dịch vụ gửi mã. Vui lòng đăng nhập bằng Google.";
            return;
          }
          if (result.delivery === "failed") {
            status.textContent = "Dịch vụ email đang tạm gián đoạn. Hãy thử lại sau ít phút hoặc đăng nhập bằng Google.";
            return;
          }
          verify.hidden = false;
          verify.classList.remove("is-recovery-code");
          panel.querySelector("[data-recovery-password]").hidden = false;
          panel.querySelector("[data-recovery-password]").disabled = false;
          panel.querySelector("[data-recovery-action]").textContent = "Xác minh và đổi mật khẩu";
          status.textContent = result.message || "Nếu email tồn tại, mã xác minh đã được gửi.";
        } else {
          const recoveryCode = /^HH-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/i.test(code);
          if (!recoveryCode && !/^\d{6}$/.test(code)) {
            status.textContent = "Nhập OTP 6 số hoặc mã khôi phục dạng HH-XXXX-XXXX-XXXX.";
            return;
          }
          if (recoveryCode) {
            const result = await api(AUTH_ENDPOINTS.recoveryCodeLogin, { method: "POST", body: JSON.stringify({ email, code }) });
            await completeAuth(result, "Đăng nhập bằng mã khôi phục thành công");
            return;
          }
          if (Array.from(password).length < 12) {
            status.textContent = "Mật khẩu mới cần ít nhất 12 ký tự.";
            return;
          }
          const verified = await api(AUTH_ENDPOINTS.recoveryVerify, { method: "POST", body: JSON.stringify({ email, code }) });
          const result = await api(AUTH_ENDPOINTS.recoveryReset, { method: "POST", body: JSON.stringify({ email, password, resetToken: verified.resetToken }) });
          status.textContent = result.message || "Đã đổi mật khẩu. Bạn có thể đăng nhập.";
          setTimeout(() => showPanel("login"), 900);
        }
      } catch (error) { status.textContent = error.message; }
    };

    const verifyEmail = async () => {
      const panel = gate.querySelector("[data-email-verify-panel]");
      const code = panel.querySelector("[data-email-verify-code]").value.trim();
      const status = panel.querySelector("[data-email-verify-status]");
      const action = panel.querySelector("[data-email-verify-action]");
      if (!/^\d{6}$/.test(code)) { status.textContent = "Hãy nhập đủ mã xác minh 6 số."; return; }
      try {
        if (action) { action.disabled = true; action.setAttribute("aria-busy", "true"); }
        status.textContent = "Đang xác minh...";
        await api(AUTH_ENDPOINTS.emailVerificationVerify, { method: "POST", body: JSON.stringify({ code }) });
        user = { ...user, emailVerified: true, verified: true };
        await completeAuth({ user, token: token() }, "Email đã xác minh");
        registerForm.reset();
        setSignupStep(1);
      } catch (error) { status.textContent = error.message; }
      finally { if (action) { action.disabled = false; action.removeAttribute("aria-busy"); } }
    };

    const useSavedRecoveryCode = () => {
      const panel = gate.querySelector("[data-forgot-panel]");
      const verify = panel.querySelector("[data-recovery-verify]");
      const password = panel.querySelector("[data-recovery-password]");
      verify.hidden = false;
      verify.classList.add("is-recovery-code");
      password.hidden = true;
      password.disabled = true;
      panel.querySelector("[data-recovery-code]").value = "";
      panel.querySelector("[data-recovery-code]").focus();
      panel.querySelector("[data-recovery-action]").textContent = "Đăng nhập bằng mã khôi phục";
      panel.querySelector("[data-recovery-status]").textContent = "Mỗi mã chỉ dùng được một lần. Email cảnh báo sẽ được gửi sau khi mã được sử dụng.";
    };

    const resendEmailVerification = async () => {
      const panel = gate.querySelector("[data-email-verify-panel]");
      const status = panel.querySelector("[data-email-verify-status]");
      const action = panel.querySelector("[data-email-verify-resend]");
      try {
        if (action) { action.disabled = true; action.setAttribute("aria-busy", "true"); }
        status.textContent = "Đang gửi lại mã...";
        const result = await api(AUTH_ENDPOINTS.emailVerificationRequest, { method: "POST", body: "{}" });
        status.textContent = result.delivery === "sent" ? "Đã gửi mã mới. Hãy kiểm tra cả Spam." : result.delivery === "failed" ? "Resend chưa giao được mã. Hãy đợi một phút rồi thử lại hoặc dùng Google." : "Dịch vụ email chưa có khóa/người gửi hợp lệ trên máy chủ.";
        if (result.developmentCode) panel.querySelector("[data-email-verify-code]").value = result.developmentCode;
      } catch (error) { status.textContent = error.message; }
      finally { if (action) { action.disabled = false; action.removeAttribute("aria-busy"); } }
    };

    const openQr = async () => {
      showPanel("qr");
      const panel = gate.querySelector("[data-qr-panel]");
      const qr = panel.querySelector("[data-qr-code]");
      const label = panel.querySelector("[data-qr-code-text]");
      const status = panel.querySelector("[data-qr-status]");
      clearInterval(qrPoll);
      try {
        const result = await api(AUTH_ENDPOINTS.qrCreate, { method: "POST", body: JSON.stringify({ returnTo: location.origin }) });
        label.textContent = result.code || result.id;
        if (result.qrDataUrl) qr.innerHTML = `<img src="${result.qrDataUrl}" alt="Mã QR đăng nhập HH">`;
        else qr.innerHTML = `<span>${String(result.code || "QR").replace(/[^A-Z0-9-]/gi, "")}</span>`;
        status.textContent = "Đang chờ điện thoại xác nhận...";
        qrPoll = setInterval(async () => {
          try {
            const state = await api(`${AUTH_ENDPOINTS.qrStatus}?qrId=${encodeURIComponent(result.qrId)}&code=${encodeURIComponent(result.code)}`);
            if (state.status === "approved" && state.user) {
              clearInterval(qrPoll);
              await completeAuth(state, "Đăng nhập từ thiết bị khác thành công");
            } else if (state.status === "expired") {
              clearInterval(qrPoll);
              status.textContent = "Mã đã hết hạn. Hãy tạo lại.";
            }
          } catch (error) { status.textContent = error.message; }
        }, 2500);
      } catch (error) { status.textContent = error.message; }
    };

    const connectSocket = async () => {
      if (!socketUrl || !window.HHRealtime) return;
      window.HHRealtime.configure({
        url: socketUrl,
        auth: () => ({ token: token(), anonymousId, consent: Boolean(consent?.checked), page: location.pathname, referrer: document.referrer })
      });
      socket = await window.HHRealtime.connect();
      window.HHRealtime.unsubscribeScope("auth-platform");
      window.HHRealtime.subscribe("auth-platform", "site:stats", (stats) => {
        if (online) online.textContent = `${Number(stats.online || 0)} đang online`;
      });
    };

    const approveQrFromUrl = async () => {
      const params = new URLSearchParams(location.search);
      const payload = params.get("qrLogin");
      if (!payload || !user || user.guest) return;
      const [qrId, code] = payload.split(".");
      history.replaceState({}, document.title, `${location.pathname}${location.hash || "#/platform"}`);
      try {
        setStatus("Đang xác nhận đăng nhập cho thiết bị khác...");
        await api(AUTH_ENDPOINTS.qrApprove, { method: "POST", body: JSON.stringify({ qrId, code }) });
        setStatus("Đã cấp quyền đăng nhập cho thiết bị kia.", "success");
      } catch (error) { setStatus(error.message, "error"); }
    };

    const exchangeOAuthCode = async () => {
      const current = new URL(location.href);
      const code = current.searchParams.get("authCode");
      if (!code) return false;
      current.searchParams.delete("authCode");
      const returnTo = publicFeatureRoute(sessionStorage.getItem("hh-auth-return-to") || "");
      sessionStorage.removeItem("hh-auth-return-to");
      history.replaceState({}, document.title, `${current.pathname}${current.search}${current.hash || returnTo || "#/platform"}`);
      try {
        setStatus("Đang hoàn tất đăng nhập Google...");
        const result = await api("/api/auth/exchange", { method: "POST", body: JSON.stringify({ code }) });
        await completeAuth(result, "Đăng nhập Google thành công");
        return true;
      } catch (error) {
        setOAuthError(error.message);
        return false;
      }
    };

    gate.querySelectorAll("[data-auth-tab]").forEach((button) => button.addEventListener("click", () => showPanel(button.dataset.authTab)));
    gate.querySelectorAll("[data-password-toggle]").forEach((button) => button.addEventListener("click", () => {
      const input = button.parentElement?.querySelector("input");
      if (!input) return;
      input.type = input.type === "password" ? "text" : "password";
      button.textContent = input.type === "text" ? "Ẩn" : "Hiện";
      button.setAttribute("aria-label", input.type === "text" ? "Ẩn mật khẩu" : "Hiện mật khẩu");
    }));
    gate.querySelectorAll("input[type=password]").forEach((input) => {
      input.addEventListener("keydown", (event) => {
        const warning = input.closest(".auth-field")?.querySelector("[data-caps-warning]");
        if (warning && typeof event.getModifierState === "function") warning.hidden = !event.getModifierState("CapsLock");
      });
    });
    registerForm.querySelectorAll("[data-auth-next-step]").forEach((button) => button.addEventListener("click", () => {
      if (validateStep(signupStep)) setSignupStep(button.dataset.authNextStep);
    }));
    registerForm.querySelectorAll("[data-auth-prev-step]").forEach((button) => button.addEventListener("click", () => setSignupStep(button.dataset.authPrevStep)));
    registerForm.querySelectorAll("[data-signup-step-nav]").forEach((button) => button.addEventListener("click", () => {
      const target = Number(button.dataset.signupStepNav);
      if (target < signupStep || validateStep(signupStep)) setSignupStep(target);
    }));
    registerForm.querySelector("[data-register-password]")?.addEventListener("input", (event) => {
      const value = event.target.value;
      const rules = { length: Array.from(value).length >= 12, case: /[a-zà-ỹ]/.test(value) && /[A-ZÀ-Ỹ]/.test(value), number: /\d/.test(value), symbol: /[^A-Za-zÀ-ỹ\d]/.test(value) };
      Object.entries(rules).forEach(([name, pass]) => registerForm.querySelector(`[data-rule="${name}"]`)?.classList.toggle("pass", pass));
    });
    registerForm.querySelector("[data-register-email]")?.addEventListener("input", (event) => {
      clearTimeout(emailTimer);
      const email = event.target.value.trim();
      const output = registerForm.querySelector("[data-email-availability]");
      if (!/^\S+@\S+\.\S+$/.test(email)) { output.textContent = ""; return; }
      output.textContent = "Đang kiểm tra email...";
      emailTimer = setTimeout(async () => {
        try {
          const result = await api(`/api/auth/email-availability?email=${encodeURIComponent(email)}`);
          output.textContent = result.available ? "Email có thể sử dụng." : "Email đã có tài khoản.";
          output.dataset.available = String(Boolean(result.available));
        } catch { output.textContent = "Sẽ kiểm tra lại khi tạo tài khoản."; }
      }, 450);
    });
    gate.querySelector("[data-avatar-trigger]")?.addEventListener("click", () => gate.querySelector("[data-avatar-input]")?.click());
    gate.querySelector("[data-avatar-input]")?.addEventListener("change", async (event) => {
      try {
        const avatar = await compressAvatar(event.target.files?.[0]);
        gate.querySelector("[data-avatar-value]").value = avatar;
        const preview = gate.querySelector("[data-avatar-preview]");
        preview.style.backgroundImage = `url(${avatar})`;
        preview.textContent = "";
      } catch (error) { setStatus(error.message, "error"); }
    });
    loginForm.addEventListener("submit", login);
    registerForm.addEventListener("submit", register);
    gate.querySelector("[data-passkey-login]")?.addEventListener("click", passkeyLogin);
    gate.querySelector("[data-device-login]")?.addEventListener("click", openQr);
    gate.querySelector("[data-forgot-open]")?.addEventListener("click", () => showPanel("recovery"));
    gate.querySelector("[data-forgot-close]")?.addEventListener("click", () => showPanel("login"));
    gate.querySelector("[data-recovery-action]")?.addEventListener("click", requestRecovery);
    gate.querySelector("[data-recovery-use-code]")?.addEventListener("click", useSavedRecoveryCode);
    gate.querySelector("[data-email-verify-action]")?.addEventListener("click", verifyEmail);
    gate.querySelector("[data-email-verify-resend]")?.addEventListener("click", resendEmailVerification);
    gate.querySelector("[data-qr-close]")?.addEventListener("click", () => { clearInterval(qrPoll); showPanel("login"); });
    gate.querySelector("[data-switch-account]")?.addEventListener("click", () => {
      localStorage.removeItem(LAST_PROFILE_KEY);
      gate.querySelector("[data-returning-user]").hidden = true;
      loginForm.reset();
      loginForm.querySelector('[name="email"]')?.focus();
    });
    gate.querySelector("[data-auth-continue-project]")?.addEventListener("click", () => {
      const profile = readJSON(localStorage, LAST_PROFILE_KEY, {});
      sessionStorage.setItem("hh.auth.pending-route", profile.lastProjectRoute || "#/work/project-center");
      loginForm.querySelector('[name="email"]')?.focus();
      setStatus("Đăng nhập để tiếp tục dự án gần đây.");
    });
    gate.querySelector("[data-guest-login]")?.addEventListener("click", () => {
      authEpoch += 1;
      const guestUser = { id: `guest-${anonymousId}`, name: "Khách HH", email: "", roles: [], guest: true, interests: [] };
      sessionStorage.setItem(GUEST_KEY, "1");
      sessionStorage.setItem("hh.auth.guest-user", JSON.stringify(guestUser));
      user = guestUser;
      const invite = studyInviteRoute();
      const guestDestination = invite || publicFeatureRoute() || "#/platform";
      setStatus(invite ? "Đã mở lời mời phòng học. Nhập tên khách để yêu cầu tham gia." : "Đã mở workspace local. Tính năng đồng bộ cần tài khoản.", "info");
      finishSessionCheck();
      if (location.hash !== guestDestination) history.replaceState({}, document.title, `${location.pathname}${location.search}${guestDestination}`);
      setGateState();
    });
    gate.querySelectorAll("[data-oauth-provider]").forEach((button) => button.addEventListener("click", () => {
      authEpoch += 1;
      finishSessionCheck();
      if (!realtimeUrl || !oauthProviders.google) return setOAuthError("Google OAuth chưa được cấu hình trên máy chủ.");
      sessionStorage.setItem("hh-auth-return-to", location.hash || "#/platform");
      location.assign(`${realtimeUrl}/api/auth/google?returnTo=${encodeURIComponent(location.origin)}`);
    }));
    let logoutPending = false;
    const handleLogout = () => {
      if (logoutPending) return;
      logoutPending = true;
      const revoke = user?.guest
        ? Promise.resolve()
        : api("/api/auth/logout", { method: "POST", body: "{}", timeout: 4500 }).catch(() => {});
      setToken("");
      user = null;
      sessionStorage.removeItem(GUEST_KEY);
      sessionStorage.removeItem("hh.auth.guest-user");
      localStorage.removeItem("hh-auth-user");
      window.HHRealtime?.unsubscribeScope?.("auth-platform");
      window.HHRealtime?.disconnect?.({ clear: true });
      socket = null;
      gate.classList.remove("auth-success", "is-auth-success", "is-gateway-opening");
      setStatus("Đã đăng xuất an toàn.", "info");
      setGateState();
      showPanel("login");
      history.replaceState({}, document.title, `${location.pathname}${location.search}`);
      syncGuideEntry();
      window.dispatchEvent(new CustomEvent("hh:auth-change", { detail: { user: null, token: "", guest: false } }));
      Promise.resolve(revoke).finally(() => { logoutPending = false; });
    };
    logoutButton?.addEventListener("click", handleLogout);
    window.addEventListener("hh:logout-request", handleLogout);
    consent?.addEventListener("change", () => {
      localStorage.setItem("hh-tracking-consent", consent.checked ? "yes" : "no");
      connectSocket();
    });

    const params = new URLSearchParams(location.search);
    const oauthCallbackPending = params.has("authCode");
    if (params.has("authError")) {
      const message = params.get("authError");
      history.replaceState({}, document.title, `${location.pathname}${location.hash || "#/home"}`);
      if (message) setOAuthError(message);
    }

    if (note) note.textContent = realtimeUrl ? "Phiên đăng nhập dùng cookie bảo mật; dữ liệu theo dõi chỉ chạy khi bạn đồng ý." : "Backend chưa cấu hình; chế độ khách vẫn dùng được công cụ local.";
    if (consent) consent.checked = localStorage.getItem("hh-tracking-consent") === "yes";
    renderReturningUser();
    setSignupStep(1);
    setGateState();
    // On a Google callback, prioritize the one-time exchange request. Provider
    // discovery is only useful while the sign-in gate remains visible.
    if (!oauthCallbackPending) Promise.resolve(realtimeUrl ? api("/api/auth/providers", { timeout: 5000 }) : {}).then((providers) => {
      oauthProviders = providers || {};
      const providerNotice = gate.querySelector("[data-register-provider-notice]");
      const registerSubmit = registerForm?.querySelector('button[type="submit"]');
      const emailUnavailable = oauthProviders.email === false;
      const emailMisconfigured = emailUnavailable && ["invalid-key", "invalid-sender"].includes(oauthProviders.emailStatus);
      gate.dataset.authEmailDelivery = emailUnavailable ? "unavailable" : "ready";
      if (providerNotice) {
        providerNotice.hidden = !emailUnavailable;
        providerNotice.textContent = emailUnavailable
          ? emailMisconfigured
            ? "Đăng ký email đang tạm tắt vì cấu hình Resend hiện không hợp lệ. Bạn có thể tiếp tục bằng Google."
            : "Đăng ký email đang tạm tắt vì máy chủ chưa có dịch vụ gửi mã. Bạn có thể tiếp tục bằng Google."
          : "";
      }
      if (registerSubmit) {
        registerSubmit.disabled = emailUnavailable;
        registerSubmit.title = emailUnavailable ? "Hãy đăng nhập hoặc tạo tài khoản bằng Google" : "Tạo tài khoản miễn phí";
      }
      gate.querySelectorAll("[data-oauth-provider]").forEach((button) => {
        button.disabled = !oauthProviders.google;
        button.title = oauthProviders.google ? "Đăng nhập an toàn với Google" : "Google OAuth chưa được cấu hình";
      });
    }).catch(() => {
      oauthProviders = realtimeUrl ? { google: true } : {};
      gate.dataset.authEmailDelivery = "unknown";
      gate.querySelectorAll("[data-oauth-provider]").forEach((button) => {
        button.disabled = !realtimeUrl;
        button.title = realtimeUrl ? "Thử kết nối trực tiếp với Google" : "Backend đăng nhập chưa được cấu hình";
      });
    });
    Promise.resolve()
      .then(exchangeOAuthCode)
      .then((exchanged) => exchanged ? true : loadMe().then(approveQrFromUrl).then(connectSocket))
      .catch((error) => {
        finishSessionCheck();
        setToken("");
        user = null;
        setStatus(error?.message || "Không thể khởi tạo phiên đăng nhập. Bạn vẫn có thể thử lại hoặc dùng chế độ khách.", "error");
        setGateState();
      });
  }

  window.HHAuthSession = Object.freeze({ token, setToken });
  window.HHAuthPlatform = Object.freeze({ init, token, setToken, publicKeyOptions, credentialJSON });

  const start = () => {
    if (initialized) return;
    const fallbackRandomId = () => {
      if (window.crypto?.randomUUID) return window.crypto.randomUUID();
      const bytes = new Uint32Array(4);
      window.crypto?.getRandomValues?.(bytes);
      return `auth-${Date.now()}-${Array.from(bytes).map((value) => value.toString(16)).join("")}`;
    };
    init({
      realtimeUrl: String(window.HH_REALTIME_URL || ""),
      socketUrl: String(window.HH_SOCKET_URL || window.HH_REALTIME_URL || ""),
      randomId: fallbackRandomId
    });
    document.documentElement.dataset.authBootstrap = "ready";
    window.dispatchEvent(new CustomEvent("hh:auth-bootstrap-ready"));
  };

  if (document.querySelector("#authGate")) {
    start();
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
  window.HHAuthBootstrap = Object.freeze({ start, isStarted: () => initialized });
})();
