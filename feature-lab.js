(function initHHFeatureLab(global) {
  "use strict";

  const GROUPS = Object.freeze({
    Platform: [
      "Global Search", "Command Palette++", "Dark Light Auto Mode", "Theme Color Switcher",
      "Realtime Notification", "Loading Skeleton", "Page Progress Bar", "AI Chat Assistant",
      "Voice Search", "Speech To Text", "Text To Speech", "History Manager", "Favorite Manager",
      "Export Data", "Import Data", "PWA", "Offline Mode", "Install App",
      "Keyboard Shortcut System", "Settings Center"
    ],
    "AI & Workspace": [
      "AI Prompt Library", "AI Prompt Optimizer", "Workspace Tabs", "Drag Drop Dashboard",
      "Widget Marketplace", "Plugin System", "User Preferences Center", "Auto Save",
      "Version History", "File Explorer", "Monaco Code Editor", "AI Image Prompt Generator", "OCR"
    ],
    Developer: [
      "Markdown Editor", "JSON Viewer", "API Tester", "Regex Playground", "Code Viewer",
      "Terminal Simulator", "Git Cheat Sheet", "GitHub Integration", "Console Log Viewer",
      "Error Monitor", "Dev Utilities", "Text Compare", "JSON Formatter", "UUID Generator",
      "Hash Generator", "Base64 Encoder", "Timestamp Converter"
    ],
    Productivity: [
      "Productivity Dashboard", "Notes", "Todo", "Kanban", "Pomodoro", "Stopwatch",
      "Countdown", "Calendar", "Reminder", "Calculator", "Unit Converter", "Lorem Ipsum",
      "Password Toolkit", "Clipboard Manager", "Clipboard History", "Activity Timeline",
      "Recent Files", "Pinned Tools", "Bookmark", "Floating Quick Actions", "Focus Mode"
    ],
    "System & UX": [
      "Multi-language", "Language Switcher", "Weather Widget", "Clock", "System Status",
      "Network Speed", "FPS Monitor", "Memory Usage", "Storage Usage", "Analytics Dashboard",
      "Notification Center", "Smart Search", "Context Menu", "Floating Toolbar", "QR Scanner"
    ]
  });

  const DESCRIPTIONS = Object.freeze({
    "global-search": "Tìm các workspace và liên kết điều hướng đã công bố; không đọc nội dung riêng của tool khác.",
    "command-palette": "Chạy route, thao tác nhanh và workflow bằng bàn phím.",
    "dark-light-auto": "Tự đổi giao diện theo hệ điều hành, lịch giờ hoặc thiết bị.",
    "theme-switcher": "Tạo, xem trước và hoàn tác bảng màu giao diện.",
    "realtime-notifications": "Tạo và quản lý thông báo trên thiết bị; Web Push cần dịch vụ được cấu hình riêng.",
    "loading-skeleton": "Kiểm thử skeleton cho từng vùng giao diện và đo thời gian hiển thị.",
    "page-progress": "Theo dõi sự kiện tiến trình được công bố; không suy đoán tiến độ tác vụ.",
    "fps-monitor": "Đo FPS, frame time, long task và độ ổn định trong 60 giây.",
    "voice-search": "Tìm kiếm bằng micro với transcript tạm thời và bước xác nhận.",
    "speech-to-text": "Chép lời trực tiếp, chép file qua backend có đồng ý chi phí; sửa từng mốc phụ đề và xuất SRT/VTT.",
    "text-to-speech": "Nghe bằng giọng thiết bị; tạo WAV qua backend có đồng ý chi phí, không tự phát âm thanh.",
    "ai-chat": "Hội thoại nhiều phiên qua AI Gateway có quota và khả năng hủy.",
    "prompt-library": "Thư viện prompt có thư mục, tag, phiên bản và xuất dữ liệu.",
    "ai-chat-assistant": "Soạn và lưu cuộc trò chuyện riêng; gửi AI qua backend sau đồng ý chi phí và có thể hủy chờ kết quả.",
    "ai-prompt-library": "Thư viện prompt: sửa, tìm theo nhãn, yêu thích, biến tái sử dụng và nhập/xuất JSON.",
    "prompt-optimizer": "Tối ưu prompt theo mục tiêu và so sánh trước/sau.",
    "image-prompt-generator": "Tạo prompt hình ảnh có phong cách, camera và negative prompt.",
    "workspace-tabs": "Mở nhiều tài liệu, ghim tab và khôi phục phiên làm việc.",
    "drag-drop-dashboard": "Kéo thả, đổi kích thước, hoàn tác và lưu bố cục dashboard.",
    "widget-marketplace": "Bộ widget cục bộ được duyệt: cài, mở, vô hiệu hóa và gỡ trên thiết bị này.",
    "plugin-system": "Kiểm tra manifest và chạy plugin cục bộ trong danh sách được duyệt; không thực thi mã tải lên.",
    "auto-save": "Lưu có debounce, retry và phục hồi bản nháp sau sự cố.",
    "version-history": "Tìm, gắn nhãn, so sánh snapshot và khôi phục có bản sao an toàn; không ghi đè ngầm.",
    "file-explorer": "Tệp lưu riêng trong IndexedDB: thư mục, tìm kiếm, sửa văn bản an toàn và xuất bản nháp.",
    "monaco-editor": "Editor văn bản và mã nguồn; Monaco nâng cao chỉ khả dụng khi runtime đã tải.",
    "monaco-code-editor": "Monaco cục bộ: nhiều tài liệu, định dạng, báo lỗi và so bản lưu; mobile có editor văn bản, không chạy mã.",
    "notes": "Ghi chú cá nhân, tìm kiếm, xem Markdown, lưu theo tài khoản và xuất dữ liệu.",
    "dev-utilities": "CSV Workbench: đọc bảng, lọc, chuyển CSV/JSON, nhập và xuất tệp; tiện ích xử lý văn bản.",
    "regex-playground": "Regex trong Worker: match, capture groups, vị trí và xem thay thế; giới hạn thời gian chạy.",
    "hash-generator": "Băm văn bản UTF-8 hoặc tệp đã chọn bằng SHA-256/384/512; đối chiếu, sao chép và xuất hash trên thiết bị.",
    "password-toolkit": "Tạo mật khẩu bằng Web Crypto, chọn nhóm ký tự và số lượng; không lưu mật khẩu hoặc tự sao chép.",
    "keyboard-shortcuts": "Phím tắt mở tool trong All Tool: ghi tổ hợp, kiểm tra xung đột và nhập/xuất cấu hình theo tài khoản.",
    "favorite-manager": "Quản lý yêu thích và ghim chung với danh mục; lọc nhóm và sắp xếp bằng bàn phím.",
    ocr: "Crop ảnh và nhận dạng chữ cục bộ bằng Tesseract Việt/Anh; sửa và xuất TXT, không tải ảnh lên máy chủ."
  });

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const slug = (value) => String(value || "").toLowerCase().replace(/\+\+/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const STORAGE_KEY = "hh.all-tools.catalog.v1";
  const VIEW_KEY = "hh.all-tools.catalog-view.v1";
  const runtimeLabels = Object.freeze({ browser: "Trình duyệt", server: "Máy chủ", ai: "AI", integration: "Kết nối", legacy: "Cục bộ" });
  let activeMount = null;
  const runtimes = new Map();
  const suiteOwners = new WeakMap();
  const GROUP_META = Object.freeze({
    Platform: { label: "Nền tảng", accent: "#67e8f9", icon: "⌘" },
    "AI & Workspace": { label: "AI & Không gian làm việc", accent: "#c4a3ff", icon: "✦" },
    Developer: { label: "Lập trình & Dữ liệu", accent: "#ffbb75", icon: "{}" },
    Productivity: { label: "Năng suất cá nhân", accent: "#6ee7b7", icon: "✓" },
    "System & UX": { label: "Hệ thống & Trải nghiệm", accent: "#ff8ece", icon: "◫" }
  });

  const SEARCH_ALIASES = Object.freeze({
    "global-search": "tìm toàn trang, tìm trang, tìm chức năng",
    "command-palette": "bảng lệnh, mở nhanh, gọi lệnh",
    "dark-light-auto": "chế độ tối, chủ đề sáng, tự đổi giao diện",
    "theme-switcher": "màu giao diện, đổi màu, bảng màu",
    "realtime-notifications": "thông báo trực tiếp, quyền thông báo",
    "loading-skeleton": "khung tải, giả lập tải trang",
    "page-progress": "tiến trình tải, thanh tiến độ",
    "ai-chat-assistant": "hỏi ai, chat ai, trợ lý",
    "voice-search": "tìm bằng giọng nói, tìm kiếm micro",
    "speech-to-text": "chuyển giọng nói thành văn bản, chép âm thanh, phụ đề srt",
    "text-to-speech": "đọc văn bản, tổng hợp giọng nói, chuyển văn bản thành giọng nói",
    "history-manager": "lịch sử thao tác",
    "favorite-manager": "quản lý yêu thích, sắp xếp ghim",
    "export-data": "xuất dữ liệu, sao lưu, backup",
    "import-data": "nhập dữ liệu, phục hồi bản sao lưu",
    "pwa": "ứng dụng web, service worker",
    "offline-mode": "không có mạng, ngoại tuyến",
    "install-app": "cài ứng dụng, thêm màn hình chính",
    "keyboard-shortcuts": "phím tắt, tổ hợp phím",
    "settings-center": "trung tâm cài đặt, cấu hình công cụ",
    "ai-prompt-library": "thư viện câu lệnh ai, mẫu prompt",
    "ai-prompt-optimizer": "cải thiện câu lệnh ai, viết lại prompt",
    "workspace-tabs": "tab tài liệu, nhiều tài liệu",
    "drag-drop-dashboard": "bảng điều khiển kéo thả, bố cục widget",
    "widget-marketplace": "kho tiện ích, cài widget",
    "plugin-system": "tiện ích mở rộng, kiểm tra plugin",
    "user-preferences-center": "tuỳ chọn người dùng, tuỳ chỉnh workspace",
    "auto-save": "lưu tự động, khôi phục bản nháp",
    "version-history": "so sánh phiên bản, mốc lưu, snapshot",
    "file-explorer": "quản lý tệp, trình duyệt tập tin, thư mục",
    "monaco-code-editor": "trình soạn mã, sửa code, viết mã",
    "ai-image-prompt-generator": "câu lệnh tạo ảnh, prompt hình ảnh",
    "ocr": "ảnh thành chữ, trích xuất chữ trong ảnh, đọc ảnh",
    "markdown-editor": "soạn markdown, xem trước md",
    "json-viewer": "xem cây json, tìm thuộc tính json",
    "api-tester": "gửi http, thử api, đọc phản hồi",
    "regex-playground": "kiểm tra regex, biểu thức chính quy, so khớp",
    "code-viewer": "xem mã nguồn, tô sáng cú pháp",
    "terminal-simulator": "mô phỏng dòng lệnh, console lệnh",
    "git-cheat-sheet": "tra lệnh git, sổ tay git",
    "github-integration": "tra kho github, xem repository",
    "console-log-viewer": "xem nhật ký console",
    "error-monitor": "theo dõi lỗi, bắt lỗi",
    "dev-utilities": "chuyển csv sang json, xử lý bảng",
    "text-compare": "so sánh văn bản, khác biệt, diff",
    "json-formatter": "định dạng json, làm đẹp json, json lỗi, json minify",
    "uuid-generator": "tạo uuid, mã định danh",
    "hash-generator": "tính mã băm, kiểm tra checksum, sha256 sha512",
    "base64-encoder": "mã hoá base64, giải mã base64",
    "timestamp-converter": "đổi unix timestamp, chuyển thời gian, epoch",
    "productivity-dashboard": "tổng quan năng suất, thống kê công việc",
    "notes": "ghi chú, ghi nhớ, sổ tay",
    "todo": "việc cần làm, danh sách nhiệm vụ, checklist",
    "kanban": "bảng công việc, kéo thả nhiệm vụ",
    "pomodoro": "đồng hồ học, hẹn giờ tập trung",
    "stopwatch": "bấm giờ, tính thời gian, đồng hồ thể thao",
    "countdown": "đếm ngược, bộ hẹn giờ",
    "calendar": "lịch sự kiện, xuất ics",
    "reminder": "lời nhắc, nhắc lịch",
    "calculator": "máy tính, tính toán, cộng trừ nhân chia",
    "unit-converter": "đổi đơn vị, đổi độ c sang độ f, đổi km",
    "lorem-ipsum": "tạo văn bản mẫu, nội dung giả",
    "password-toolkit": "tạo mật khẩu, mật khẩu ngẫu nhiên",
    "clipboard-manager": "bộ nhớ tạm, quản lý nội dung sao chép",
    "clipboard-history": "lịch sử nội dung đã sao chép",
    "activity-timeline": "dòng thời gian hoạt động",
    "recent-files": "tệp mới mở, tập tin gần đây",
    "pinned-tools": "công cụ đã ghim",
    "bookmark": "dấu trang, lưu liên kết",
    "floating-quick-actions": "thao tác nhanh, nút nhanh",
    "focus-mode": "chế độ tập trung, tránh xao nhãng",
    "multi-language": "đa ngôn ngữ, kiểm tra bản dịch",
    "language-switcher": "đổi ngôn ngữ, chọn tiếng việt",
    "weather-widget": "thời tiết, nhiệt độ, dự báo",
    "clock": "đồng hồ, giờ thế giới, múi giờ",
    "system-status": "trạng thái hệ thống, thông tin trình duyệt",
    "network-speed": "đo tốc độ mạng, kiểm tra kết nối",
    "fps-monitor": "đo khung hình, frame time",
    "memory-usage": "bộ nhớ trình duyệt, javascript heap",
    "storage-usage": "dung lượng lưu trữ, bộ nhớ web, quota",
    "analytics-dashboard": "thống kê sử dụng công cụ",
    "notification-center": "trung tâm thông báo",
    "smart-search": "tìm kiếm thông minh, tìm trong workspace",
    "context-menu": "menu chuột phải, trình đơn ngữ cảnh",
    "floating-toolbar": "thanh công cụ nổi",
    "qr-scanner": "quét mã qr, đọc qr từ ảnh, qr scanner"
  });

  const COLLECTIONS = Object.freeze({ all: "Tất cả", pinned: "Đã ghim", favorites: "Yêu thích", recent: "Dùng gần đây" });
  let catalogSession = null;
  let focusNextStudio = null;

  function normalizeCatalogView(value) {
    const allowed = { group: ["all", ...Object.keys(GROUPS)], collection: ["all", "favorites", "pinned", "recent"], runtime: ["all", "browser", "server", "ai", "integration"], sort: ["registry", "name", "recent", "pinned"] };
    return Object.fromEntries(Object.entries(allowed).map(([field, values]) => [field, values.includes(value?.[field]) ? value[field] : values[0]]));
  }
  const searchText = value => String(value || "").normalize("NFD").replace(/\p{M}/gu, "").replace(/[đĐ]/g, "d").toLocaleLowerCase("vi");
  function filterCatalog(catalog, view, preferences = {}, query = "") {
    view = normalizeCatalogView(view);
    const words = searchText(String(query).slice(0, 160)).trim().split(/\s+/).filter(Boolean);
    const positions = new Map(catalog.map((tool, index) => [tool.id, index]));
    const rank = (collection, id) => { const index = (Array.isArray(preferences[collection]) ? preferences[collection] : []).indexOf(id); return index < 0 ? Number.MAX_SAFE_INTEGER : index; };
    const tools = catalog.filter(tool => {
      if (view.group !== "all" && view.group !== tool.group) return false;
      if (view.runtime !== "all" && view.runtime !== tool.runtime) return false;
      if (view.collection !== "all" && !preferences[view.collection]?.includes?.(tool.id)) return false;
      const labels = searchText(`${tool.name} ${tool.id.replace(/-/g, " ")} ${tool.description || ""} ${SEARCH_ALIASES[tool.id] || ""} ${GROUP_META[tool.group]?.label || tool.group} ${runtimeLabels[tool.runtime] || tool.runtime}`);
      return words.every(word => labels.includes(word));
    });
    return tools.sort((left, right) => {
      if (view.sort === "name") return left.name.localeCompare(right.name, "vi", { numeric: true, sensitivity: "base" }) || positions.get(left.id) - positions.get(right.id);
      if (["recent", "pinned"].includes(view.sort)) return rank(view.sort, left.id) - rank(view.sort, right.id) || positions.get(left.id) - positions.get(right.id);
      if (view.collection !== "all") return rank(view.collection, left.id) - rank(view.collection, right.id) || positions.get(left.id) - positions.get(right.id);
      return positions.get(left.id) - positions.get(right.id);
    });
  }

  const readState = () => {
    try { return global.HHAllToolState?.readCatalogPreferences?.() || global.HHAllToolState?.readJSON(STORAGE_KEY, {}) || {}; }
    catch { return {}; }
  };
  const writeState = (state, owner) => global.HHAllToolState.updateCatalogPreferences ? global.HHAllToolState.updateCatalogPreferences(state, owner) : global.HHAllToolState.writeJSON(STORAGE_KEY, state, owner);

  function manifestMap() {
    const manifests = [...(global.HHToolManifests?.TOOL_MANIFESTS || []),
      ...(global.HHPlatformTools?.manifests?.() || []),
      ...(global.HHToolWorkspace?.manifests || []),
      ...(global.HHUtilityTools?.manifests?.() || [])];
    return new Map(manifests.flatMap((item) => [[item.id, item], [slug(item.name), item]]));
  }

  function buildCatalog() {
    const manifests = manifestMap();
    return Object.entries(GROUPS).flatMap(([group, names]) => names.map((name) => {
      const found = manifests.get(slug(name));
      const id = found?.id || slug(name);
      return Object.freeze({
        id,
        name,
        group,
        runtime: found?.runtime === "hybrid" ? "browser" : found?.runtime || "browser",
        permissions: found?.permissions || [],
        capabilities: found?.capabilities || [],
        actions: found?.actions || ["run", "copy", "save", "export"],
        offline: found?.offline !== false,
        history: found?.history !== false,
        description: DESCRIPTIONS[id] || found?.description || `Workspace riêng cho ${name}; dữ liệu chỉ lưu trong bộ All Tool trên thiết bị này.`,
        accent: GROUP_META[group].accent,
        icon: GROUP_META[group].icon
      });
    }));
  }

  const getTool = (value) => {
    const key = slug(String(value || "global-search").replace(/^\/?tools\//, "").split("/").pop());
    const manifest = manifestMap().get(key);
    return buildCatalog().find((tool) => tool.id === key || slug(tool.name) === key || tool.id === manifest?.id || slug(tool.name) === slug(manifest?.name)) || null;
  };

  async function getRuntime() {
    if (!global.HHToolRuntime?.createRuntime) return null;
    const owner = global.HHAllToolState?.accountScope() || "guest";
    if (!runtimes.has(owner)) runtimes.set(owner, global.HHToolRuntime.createRuntime({ manifests: global.HHToolManifests?.TOOL_MANIFESTS || [], storageScope: owner }));
    return runtimes.get(owner);
  }

  function capabilityMarkup(tool) {
    const chips = [runtimeLabels[tool.runtime] || tool.runtime, tool.offline ? "Offline" : "Cần mạng", tool.history ? "Có lịch sử" : "Không lưu lịch sử"];
    return chips.map((chip, index) => `<span class="feature-lab__chip ${index === 0 ? "is-runtime" : ""}">${esc(chip)}</span>`).join("");
  }

  function suiteFor(tool) {
    const candidates = [
      global.HHPlatformTools,
      global.HHPlatformToolSuite,
      global.HHAIWorkspaceTools,
      global.HHVoiceAIWorkspaceTools,
      global.HHWorkspaceTools,
      global.HHToolWorkspace,
      global.HHUtilityTools
    ].filter(Boolean);
    return candidates.find((suite) => suite.supports?.(tool.id) || suite.supports?.(tool.name) || suite.has?.(tool.id));
  }

  async function renderWorkspace(work, tool, lifecycle) {
    const revision = ++lifecycle.revision;
    lifecycle.cleanup?.();
    lifecycle.cleanup = null;
    work.setAttribute("aria-busy", "true");
    work.innerHTML = `<section class="feature-tool-loading" role="status"><i aria-hidden="true"></i><strong>Đang mở ${esc(tool.name)}…</strong></section>`;
    const runtime = await getRuntime().catch(() => null);
    if (lifecycle.disposed || revision !== lifecycle.revision) return;
    const suite = suiteFor(tool);
    try {
      if (suite?.mount || suite?.mountById || suite?.render) {
        work.innerHTML = "";
        const ownership = { work, revision };
        suiteOwners.set(suite, ownership);
        const suiteValue = suite.supports?.(tool.id) ? tool.id : tool.name;
        const mounted = suite.mount
          ? await suite.mount(work, { toolId: suiteValue, name: tool.name, manifest: tool, runtime })
          : suite.mountById
            ? await suite.mountById(work, tool.id, { manifest: tool, runtime })
            : await suite.render(work, tool.name, { manifest: tool, runtime });
        const ownedCleanup = typeof mounted === "function" ? mounted : mounted?.cleanup ? () => mounted.cleanup() : null;
        const cleanup = () => {
          if (ownedCleanup) ownedCleanup();
          else if (suiteOwners.get(suite) === ownership) suite.cleanup?.();
          if (suiteOwners.get(suite) === ownership) suiteOwners.delete(suite);
        };
        if (mounted?.ready) { try { await mounted.ready; } catch (error) { cleanup?.(); throw error; } }
        if (lifecycle.disposed || revision !== lifecycle.revision) { cleanup?.(); return; }
        if (!work.firstElementChild) throw new Error("Engine chưa trả về workspace; không có kết quả giả.");
        lifecycle.cleanup = cleanup;
      } else {
        throw new Error("Engine của công cụ chưa tải. Thử lại hoặc chọn công cụ khác.");
      }
    } catch (error) {
      if (lifecycle.disposed || revision !== lifecycle.revision) return;
      work.innerHTML = `<section class="feature-tool-error" role="alert"><strong>Không thể mở ${esc(tool.name)}</strong><p>${esc(error?.message || error)}</p><button type="button" data-lab-retry>Thử lại</button></section>`;
    } finally {
      if (!lifecycle.disposed && revision === lifecycle.revision) work.removeAttribute("aria-busy");
    }
  }

  function catalogMarkup(activeId) {
    const catalog = buildCatalog();
    return Object.keys(GROUPS).map((group) => {
      const items = catalog.filter((tool) => tool.group === group);
      return `<section class="feature-lab__group" data-lab-group="${esc(group)}">
        <h3 style="--lab-group-accent:${GROUP_META[group].accent}"><span>${esc(GROUP_META[group].label)}</span><b data-lab-group-count>${items.length}</b></h3>
        <div class="feature-lab__grid">${items.map((tool) => `<button class="feature-lab__item ${tool.id === activeId ? "active" : ""}" type="button" data-lab-feature="${esc(tool.id)}" aria-current="${tool.id === activeId ? "page" : "false"}">
          <i aria-hidden="true" style="--lab-group-accent:${tool.accent}">${esc(tool.icon)}</i><b>${esc(tool.name)}</b><span>${esc(runtimeLabels[tool.runtime] || "Cục bộ")}</span><span class="feature-lab__flags" data-lab-flags></span>
        </button>`).join("")}</div>
      </section>`;
    }).join("");
  }

  function showAccountChange(host) {
    host.innerHTML = '<section class="feature-tool-error" role="alert"><strong>Tài khoản đã thay đổi ở tab khác</strong><p>All Tool đã dừng tác vụ để tránh trộn dữ liệu. Tải lại trang để xác minh phiên trước khi tiếp tục.</p><button type="button" data-lab-reload>Tải lại và xác minh phiên</button></section>';
    host.querySelector("[data-lab-reload]").addEventListener("click", () => global.location.reload(), { once: true });
  }
  function mount(host, options = {}) {
    if (!host) return null;
    activeMount?.cleanup();
    if (global.HHAllToolState?.isAccountChanging()) { showAccountChange(host); return null; }
    const initialTool = getTool(options.toolId) || getTool("global-search");
    const owner = global.HHAllToolState?.accountScope() || "guest";
    const lifecycle = { revision: 0, disposed: false, cleanup: null, queue: Promise.resolve() };
    const saved = readState();
    const catalog = buildCatalog();
    const validIds = new Set(catalog.map(tool => tool.id));
    const cleanIds = values => Array.isArray(values) ? [...new Set(values.filter(id => validIds.has(id)))].slice(0, 86) : [];
    const preferences = { favorites: cleanIds(saved.favorites), pinned: cleanIds(saved.pinned), recent: cleanIds(saved.recent).slice(0, 12) };
    const savedView = normalizeCatalogView(global.HHAllToolState?.readJSON(VIEW_KEY, {}, owner));
    const restored = catalogSession?.owner === owner ? catalogSession : null;
    host.innerHTML = `<section class="feature-lab feature-lab--route" data-lab-route aria-label="All Tool">
      <div class="feature-lab__panel">
        <header class="feature-lab__head">
          <label class="feature-lab__search"><span aria-hidden="true">⌕</span><input type="search" data-lab-search aria-label="Tìm công cụ" placeholder="Tìm theo tên hoặc việc cần làm…" autocomplete="off" maxlength="160"></label>
          <button type="button" data-lab-toggle aria-controls="all-tool-catalog" aria-expanded="true">Danh mục</button>
          <button type="button" data-app-route="/platform">Trang chủ</button>
        </header>
        <div class="feature-lab__collections" aria-label="Bộ sưu tập công cụ" role="group">
          ${Object.entries(COLLECTIONS).map(([id, label]) => `<button type="button" data-lab-collection-button="${id}" aria-pressed="false">${esc(label)} <span data-lab-collection-count aria-hidden="true"></span></button>`).join("")}
        </div>
        <div class="feature-lab__body">
          <nav class="feature-lab__catalog" id="all-tool-catalog" aria-label="Danh sách công cụ">
            <div class="feature-lab__filters">
              <label>Nhóm chức năng<select data-lab-group-filter><option value="all">Toàn bộ nhóm</option>${Object.entries(GROUP_META).map(([id, meta]) => `<option value="${esc(id)}">${esc(meta.label)}</option>`).join("")}</select></label>
              <details class="feature-lab__advanced">
                <summary>Lọc và sắp xếp</summary>
                <label>Bộ sưu tập<select data-lab-collection>${Object.entries(COLLECTIONS).map(([id, label]) => `<option value="${id}">${esc(label)}</option>`).join("")}</select></label>
                <label>Cách chạy<select data-lab-runtime-filter><option value="all">Mọi công cụ</option>${Object.entries(runtimeLabels).filter(([id]) => id !== "legacy").map(([id, label]) => `<option value="${esc(id)}">${esc(label)}</option>`).join("")}</select></label>
                <label>Sắp xếp trong nhóm<select data-lab-sort><option value="registry">Thứ tự mặc định</option><option value="name">Tên A–Z</option><option value="recent">Dùng gần đây trước</option><option value="pinned">Đã ghim trước</option></select></label>
              </details>
            </div>
            <div class="feature-lab__results-head"><p class="feature-lab__count" data-lab-count role="status"></p><button type="button" data-lab-reset-filters hidden>Xóa bộ lọc</button></div>
            <div data-lab-results class="feature-lab__results">
              ${catalogMarkup(initialTool.id)}
              <p class="feature-lab__empty" data-lab-empty hidden></p>
            </div>
          </nav>
          <section class="feature-lab__studio"><div class="feature-lab__context"><div><span data-lab-context></span><p data-lab-description></p></div><div><button type="button" data-lab-favorite aria-pressed="false">☆ Yêu thích</button><button type="button" data-lab-pin aria-pressed="false">◇ Ghim</button></div></div><p class="feature-lab__notice" data-lab-notice role="status" hidden></p><div class="feature-lab__work" data-lab-work tabindex="-1" aria-label="Workspace công cụ"></div></section>
        </div>
      </div>
    </section>`;

    const root = host.querySelector("[data-lab-route]");
    for (const [field, selector] of Object.entries({ group: "[data-lab-group-filter]", collection: "[data-lab-collection]", runtime: "[data-lab-runtime-filter]", sort: "[data-lab-sort]" })) root.querySelector(selector).value = savedView[field];
    const work = root.querySelector("[data-lab-work]");
    const search = root.querySelector("[data-lab-search]");
    const results = root.querySelector("[data-lab-results]");
    const notice = root.querySelector("[data-lab-notice]");
    search.value = restored?.query || "";
    const setNotice = text => { notice.textContent = text; notice.hidden = !text; };
    let currentTool = initialTool;
    let appearanceTimer = 0;
    const colorMedia = global.matchMedia?.("(prefers-color-scheme: dark)");
    function refreshAppearance() {
      if (lifecycle.disposed || owner !== (global.HHAllToolState?.accountScope() || "guest")) return;
      const savedTheme = global.HHAllToolState?.readJSON("hh.all-tools.appearance.v1", null, owner);
      const config = savedTheme && typeof savedTheme === "object" && !Array.isArray(savedTheme) ? savedTheme : {};
      let mode = config.mode || "system";
      if (mode === "system") mode = colorMedia?.matches ? "dark" : "light";
      if (mode === "schedule") {
        const minutes = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value || "") ? Number(value.slice(0, 2)) * 60 + Number(value.slice(3)) : null;
        const light = minutes(config.lightStart) ?? 360, dark = minutes(config.darkStart) ?? 1080;
        const now = new Date(), clock = now.getHours() * 60 + now.getMinutes();
        mode = (light < dark ? clock >= light && clock < dark : clock >= light || clock < dark) ? "light" : "dark";
      }
      if (!["dark", "light"].includes(mode)) mode = "dark";
      root.dataset.colorMode = mode;
      root.dataset.contrast = config.contrast === "high" ? "high" : "normal";
      root.style.colorScheme = mode;
      root.style.setProperty("--lab-accent", /^#[\da-f]{6}$/i.test(config.accent || "") ? config.accent : currentTool.accent);
      for (const studio of work.querySelectorAll(".pt-workspace,.ut-workspace,.hh-tool")) {
        studio.dataset.colorMode = mode; studio.dataset.contrast = root.dataset.contrast;
        if (/^#[\da-f]{6}$/i.test(config.accent || "")) {
          for (const key of ["--pt-cyan", "--ut-cyan", "--tw-accent"]) studio.style.setProperty(key, config.accent);
        } else for (const key of ["--pt-cyan", "--ut-cyan", "--tw-accent"]) studio.style.removeProperty(key);
        if (/^#[\da-f]{6}$/i.test(config.highlight || "")) for (const key of ["--pt-pink", "--ut-pink", "--tw-pink"]) studio.style.setProperty(key, config.highlight);
        else for (const key of ["--pt-pink", "--ut-pink", "--tw-pink"]) studio.style.removeProperty(key);
        const scale = Number(config.fontScale);
        studio.style.fontSize = Number.isFinite(scale) && scale >= 85 && scale <= 125 ? `${scale / 100}rem` : "";
      }
    }
    function syncAppearanceTimer() {
      clearInterval(appearanceTimer); appearanceTimer = 0;
      refreshAppearance();
      const config = global.HHAllToolState?.readJSON("hh.all-tools.appearance.v1", null, owner);
      if (!document.hidden && config?.mode === "schedule" && !lifecycle.disposed) appearanceTimer = setInterval(refreshAppearance, 30000);
    }
    const persist = () => {
      try { writeState(preferences, owner); }
      catch (error) { setNotice(`Chưa lưu được tùy chọn: ${error.message}`); }
    };
    const viewFromControls = () => normalizeCatalogView({ group: root.querySelector("[data-lab-group-filter]").value, collection: root.querySelector("[data-lab-collection]").value, runtime: root.querySelector("[data-lab-runtime-filter]").value, sort: root.querySelector("[data-lab-sort]").value });
    const persistView = () => {
      try { global.HHAllToolState?.writeJSON(VIEW_KEY, viewFromControls(), owner); }
      catch (error) { setNotice(`Bộ lọc đang dùng nhưng chưa lưu được: ${error.message}`); }
    };
    const filter = () => {
      const view = viewFromControls(), query = search.value;
      const matches = filterCatalog(catalog, view, preferences, query), visible = new Set(matches.map(tool => tool.id));
      const focused = document.activeElement?.matches?.("[data-lab-feature]") ? document.activeElement : null;
      const buttons = new Map();
      root.querySelectorAll("[data-lab-feature]").forEach(button => {
        buttons.set(button.dataset.labFeature, button);
        button.hidden = !visible.has(button.dataset.labFeature);
        const flags = [];
        if (preferences.pinned.includes(button.dataset.labFeature)) flags.push("Đã ghim");
        if (preferences.favorites.includes(button.dataset.labFeature)) flags.push("Yêu thích");
        button.querySelector("[data-lab-flags]").textContent = flags.join(" · ");
      });
      const ordered = filterCatalog(catalog, { ...view, group: "all", runtime: "all" }, preferences);
      for (const group of Object.keys(GROUPS)) {
        const rows = ordered.filter(tool => tool.group === group).map(tool => buttons.get(tool.id));
        const parent = rows[0]?.parentElement;
        if (parent && !rows.every((button, index) => parent.children[index] === button)) rows.forEach(button => parent.appendChild(button));
      }
      if (focused && !focused.hidden && document.activeElement !== focused) focused.focus({ preventScroll: true });
      root.querySelectorAll("[data-lab-group]").forEach(groupNode => {
        const count = groupNode.querySelectorAll("[data-lab-feature]:not([hidden])").length;
        groupNode.hidden = count === 0;
        groupNode.querySelector("[data-lab-group-count]").textContent = count;
      });
      root.querySelector("[data-lab-count]").textContent = `${matches.length} / ${catalog.length} công cụ`;
      const empty = root.querySelector("[data-lab-empty]");
      empty.hidden = matches.length !== 0;
      if (!matches.length) {
        const emptyCollections = { pinned: "Chưa có công cụ được ghim.", favorites: "Chưa có công cụ yêu thích.", recent: "Chưa có công cụ dùng gần đây." };
        empty.textContent = view.collection !== "all" && !preferences[view.collection].length ? emptyCollections[view.collection] : "Không tìm thấy công cụ. Thử từ khác hoặc xóa bộ lọc.";
      }
      root.querySelector("[data-lab-reset-filters]").hidden = !query.trim() && Object.entries(normalizeCatalogView()).every(([key, value]) => view[key] === value);
      root.querySelectorAll("[data-lab-collection-button]").forEach(button => {
        const collection = button.dataset.labCollectionButton;
        button.setAttribute("aria-pressed", String(collection === view.collection));
        button.querySelector("[data-lab-collection-count]").textContent = collection === "all" ? catalog.length : preferences[collection].length;
      });
      root.querySelector("[data-lab-favorite]").setAttribute("aria-pressed", String(preferences.favorites.includes(currentTool.id)));
      root.querySelector("[data-lab-pin]").setAttribute("aria-pressed", String(preferences.pinned.includes(currentTool.id)));
    };
    const rememberCatalog = () => {
      if (owner !== (global.HHAllToolState?.accountScope() || "guest")) return;
      const scrollTop = root.dataset.catalogCollapsed === "true" ? catalogSession?.scrollTop || 0 : results.scrollTop;
      catalogSession = { owner, query: search.value, scrollTop };
    };
    const toggleCatalog = expanded => {
      if (!expanded && root.dataset.catalogCollapsed !== "true") rememberCatalog();
      root.dataset.catalogCollapsed = String(!expanded);
      root.querySelector("[data-lab-toggle]").setAttribute("aria-expanded", String(expanded));
      if (expanded && catalogSession?.owner === owner) results.scrollTop = catalogSession.scrollTop;
    };
    const syncCatalog = () => {
      if (lifecycle.disposed || owner !== (global.HHAllToolState?.accountScope() || "guest")) return;
      const state = readState();
      for (const collection of ["favorites", "pinned", "recent"]) preferences[collection] = cleanIds(state[collection]).slice(0, collection === "recent" ? 12 : 86);
      filter();
    };
    const render = () => {
      const tool = currentTool;
      lifecycle.revision++;
      lifecycle.queue = lifecycle.queue.catch(() => {}).then(() => {
        if (!lifecycle.disposed && currentTool.id === tool.id) return renderWorkspace(work, tool, lifecycle).then(refreshAppearance);
      });
      return lifecycle.queue;
    };
    const select = (value, navigate = false) => {
      const next = getTool(value);
      if (!next) { setNotice("Đường dẫn công cụ không hợp lệ. Hãy chọn từ danh mục."); return; }
      setNotice("");
      if (navigate && typeof options.onNavigate === "function" && (next.id !== currentTool.id || options.catalogue)) {
        options.onNavigate(next.id);
        return;
      }
      currentTool = next;
      root.dataset.activeTool = next.id;
      root.style.setProperty("--lab-accent", next.accent);
      root.querySelector("[data-lab-context]").textContent = GROUP_META[next.group].label;
      work.setAttribute("aria-label", next.name);
      root.querySelector("[data-lab-description]").textContent = next.description.startsWith("Workspace riêng cho") ? "" : next.description;
      preferences.recent = [next.id, ...preferences.recent.filter(id => id !== next.id)].slice(0, 12);
      persist(); filter();
      root.querySelectorAll("[data-lab-feature]").forEach((button) => {
        const selected = button.dataset.labFeature === next.id;
        button.classList.toggle("active", selected);
        button.setAttribute("aria-current", selected ? "page" : "false");
      });
      render();
      if (global.matchMedia?.("(max-width: 760px)").matches && !(options.catalogue && !navigate)) toggleCatalog(false);
      if (focusNextStudio === next.id) {
        focusNextStudio = null;
        work.focus({ preventScroll: true });
      }
    };

    const onClick = (event) => {
      const feature = event.target.closest("[data-lab-feature]");
      if (feature) {
        if (event.detail === 0) focusNextStudio = feature.dataset.labFeature;
        select(feature.dataset.labFeature, true);
        return;
      }
      const collectionButton = event.target.closest("[data-lab-collection-button]");
      if (collectionButton) {
        root.querySelector("[data-lab-collection]").value = collectionButton.dataset.labCollectionButton;
        persistView(); toggleCatalog(true); filter(); results.scrollTop = 0; return;
      }
      if (event.target.closest("[data-lab-retry]")) { render(); return; }
      if (event.target.closest("[data-lab-reset-filters]")) {
        search.value = "";
        for (const selector of ["[data-lab-group-filter]", "[data-lab-collection]", "[data-lab-runtime-filter]"]) root.querySelector(selector).value = "all";
        root.querySelector("[data-lab-sort]").value = "registry";
        persistView(); filter(); results.scrollTop = 0; search.focus(); return;
      }
      if (event.target.closest("[data-lab-toggle]")) { toggleCatalog(root.dataset.catalogCollapsed === "true"); return; }
      for (const [selector, collection] of [["[data-lab-favorite]", "favorites"], ["[data-lab-pin]", "pinned"]]) {
        if (!event.target.closest(selector)) continue;
        const ids = preferences[collection];
        preferences[collection] = ids.includes(currentTool.id) ? ids.filter(id => id !== currentTool.id) : [...ids, currentTool.id];
        persist(); filter();
      }
    };
    const onInput = (event) => {
      if (!event.target.matches("[data-lab-search]")) return;
      toggleCatalog(true); filter(); results.scrollTop = 0;
    };
    const onChange = event => { if (event.target.matches("[data-lab-group-filter],[data-lab-collection],[data-lab-runtime-filter],[data-lab-sort]")) { persistView(); filter(); } };
    const onKey = event => {
      if (event.target === search && !event.isComposing && ["Enter", "ArrowDown"].includes(event.key)) {
        toggleCatalog(true);
        const first = results.querySelector("[data-lab-feature]:not([hidden])");
        if (first) { event.preventDefault(); if (event.key === "Enter") first.click(); else first.focus(); }
        return;
      }
      if (!event.target.matches("[data-lab-feature]")) return;
      const buttons = [...root.querySelectorAll("[data-lab-feature]:not([hidden])")];
      const index = buttons.indexOf(event.target);
      const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : ["ArrowDown", "ArrowRight"].includes(event.key) ? (index + 1) % buttons.length : ["ArrowUp", "ArrowLeft"].includes(event.key) ? (index - 1 + buttons.length) % buttons.length : -1;
      if (next >= 0) { event.preventDefault(); buttons[next]?.focus(); }
    };
    root.addEventListener("click", onClick); root.addEventListener("input", onInput); root.addEventListener("change", onChange); root.addEventListener("keydown", onKey);
    global.addEventListener("hh:alltools-appearance-change", syncAppearanceTimer);
    global.addEventListener("hh:alltools-catalog-change", syncCatalog);
    document.addEventListener("visibilitychange", syncAppearanceTimer);
    colorMedia?.addEventListener?.("change", refreshAppearance);
    syncAppearanceTimer();
    select(initialTool.id);
    if (restored) results.scrollTop = restored.scrollTop;
    if (options.toolId && !getTool(options.toolId)) setNotice("Công cụ trong đường dẫn không tồn tại. Bạn vẫn có thể dùng danh mục.");
    const observer = typeof MutationObserver === "function" ? new MutationObserver(() => { if (!host.isConnected) instance.cleanup(); }) : null;
    const onAuth = () => { catalogSession = null; instance.cleanup(); if (host.isConnected) mount(host, { ...options, toolId: currentTool.id }); };
    const onExternalAccount = () => {
      instance.cleanup();
      if (!host.isConnected) return;
      showAccountChange(host);
    };
    const instance = { root, select, ready: () => lifecycle.queue, cleanup: () => {
      if (lifecycle.disposed) return;
      rememberCatalog();
      lifecycle.disposed = true; lifecycle.revision++; lifecycle.cleanup?.(); lifecycle.cleanup = null;
      clearInterval(appearanceTimer); global.removeEventListener("hh:alltools-appearance-change", syncAppearanceTimer); document.removeEventListener("visibilitychange", syncAppearanceTimer); colorMedia?.removeEventListener?.("change", refreshAppearance);
      global.removeEventListener("hh:alltools-catalog-change", syncCatalog);
      observer?.disconnect(); global.removeEventListener("hh:auth-change", onAuth);
      global.removeEventListener("hh:alltools-account-change", onExternalAccount);
      root.removeEventListener("click", onClick); root.removeEventListener("input", onInput); root.removeEventListener("change", onChange); root.removeEventListener("keydown", onKey);
      root.remove(); if (activeMount === instance) activeMount = null;
    } };
    observer?.observe(document.body, { childList: true, subtree: true });
    global.addEventListener("hh:auth-change", onAuth);
    global.addEventListener("hh:alltools-account-change", onExternalAccount);
    activeMount = instance;
    return instance;
  }

  function open(value) {
    const tool = getTool(value) || getTool("global-search");
    global.location.hash = `#/tools/${tool.id}`;
  }

  if (!document.querySelector(".feature-lab-open")) {
    const button = document.createElement("button");
    button.className = "feature-lab-open";
    button.type = "button";
    button.title = "Mở toàn bộ công cụ";
    button.textContent = "ALL TOOLS";
    button.addEventListener("click", () => open("global-search"));
    document.body.append(button);
  }

  global.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.repeat || event.isComposing || event.getModifierState?.("AltGraph") || event.target?.closest?.("input,textarea,select,[contenteditable],[role=textbox]")) return;
    if (event.ctrlKey && event.altKey && !event.shiftKey && !event.metaKey && event.key.toLowerCase() === "k") {
      event.preventDefault();
      open("global-search");
    }
  });

  global.HHFeatureLab = Object.freeze({
    groups: GROUPS,
    catalog: buildCatalog,
    getTool,
    normalizeCatalogView,
    filterCatalog,
    mount,
    select: (value, navigate = true) => activeMount?.select(value, navigate),
    ready: () => activeMount?.ready() || Promise.resolve(),
    activeHost: () => activeMount?.root || null,
    open,
    cleanup: () => activeMount?.cleanup(),
    close: () => { activeMount?.cleanup(); if (location.hash.startsWith("#/tools")) location.hash = "#/platform"; }
  });
})(window);
