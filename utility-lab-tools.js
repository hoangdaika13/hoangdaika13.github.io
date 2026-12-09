(function initHHUtilityLabTools(global) {
  "use strict";

  const GROUPS = Object.freeze({
    developer: ["Markdown Editor", "JSON Viewer", "API Tester", "Regex Playground", "Code Viewer", "Terminal Simulator", "Git Cheat Sheet", "GitHub Integration", "Console Log Viewer", "Error Monitor", "Dev Utilities", "Text Compare", "JSON Formatter", "UUID Generator", "Hash Generator", "Base64 Encoder", "Timestamp Converter"],
    productivity: ["Productivity Dashboard", "Notes", "Todo", "Kanban", "Pomodoro", "Stopwatch", "Countdown", "Calendar", "Reminder", "Calculator", "Unit Converter", "Lorem Ipsum", "Password Toolkit", "Clipboard Manager", "Clipboard History", "Activity Timeline", "Recent Files", "Pinned Tools", "Bookmark", "Floating Quick Actions", "Focus Mode", "User Preferences Center"],
    system: ["Multi-language", "Language Switcher", "Weather Widget", "Clock", "System Status", "Network Speed", "Memory Usage", "Storage Usage", "Analytics Dashboard", "Notification Center", "Smart Search", "Context Menu", "Floating Toolbar", "QR Scanner"]
  });
  const slug = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const searchText = (text) => String(text || "").normalize("NFD").replace(/\p{M}/gu, "").replace(/[đĐ]/g, "d").toLocaleLowerCase("vi");
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const manifests = Object.entries(GROUPS).flatMap(([group, names]) => names.map((name) => Object.freeze({ id: slug(name), name, group, runtime: "browser", offline: !["API Tester", "GitHub Integration", "Weather Widget"].includes(name) })));
  const byId = new Map(manifests.map((item) => [item.id, item]));
  const byName = new Map(manifests.map((item) => [item.name, item]));
  const STORE_KEY = "hh.utility-tools.v2";
  const SENSITIVE = /password|secret|token|authorization|cookie|api[-_]?key/i;
  const runtime = { controller: null, timer: null, clock: null, cleanup: [], logs: [], scope: null, root: null, editId: null, editStamp: null, jsonData: undefined, apiResponse: null, calendarCursor: null, csvData: null, csvPage: 0, csvRevision: 0, regexResult: null, regexPage: 0, hashResult: null, hashOperation: null, hashRevision: 0, passwords: [], passwordsVisible: false, generation: 0 };
  const sessionDrafts = new Map();
  const privateFormTools = new Set(["api-tester", "password-toolkit", "hash-generator", "clipboard-manager", "clipboard-history", "console-log-viewer", "dev-utilities", "regex-playground"]);
  const accountScope = () => {
    if (global.HHAllToolState?.accountScope) return global.HHAllToolState.accountScope();
    try { const user = global.HHAuthz?.currentUser?.() || JSON.parse(localStorage.getItem("hh-auth-user") || "null"); const identity = user?.id || user?._id || user?.sub; return identity ? `account:${encodeURIComponent(String(identity))}` : "guest"; } catch { return "guest"; }
  };
  const storeKey = () => `${STORE_KEY}.${runtime.scope || accountScope()}`;
  const guardScope = () => { if (runtime.scope && runtime.scope !== accountScope()) throw new Error("Tài khoản đã thay đổi. Mở lại công cụ để dùng dữ liệu của tài khoản hiện tại."); };
  // The old unscoped v1 store is intentionally retained but never attributed to a user.
  function parseStore(raw) {
    const data = JSON.parse(raw ?? "{}");
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Kho dữ liệu phải là một object JSON.");
    return data;
  }
  const readStore = () => { guardScope(); try { return parseStore(localStorage.getItem(storeKey())); } catch { return {}; } };
  function writeStore(data) {
    guardScope();
    try { parseStore(localStorage.getItem(storeKey())); }
    catch { throw new Error("Không lưu được vì kho dữ liệu hiện tại không đọc được. Bản gốc được giữ nguyên. Dùng Xuất dữ liệu ở Bảng năng suất để lưu bản sao."); }
    try { localStorage.setItem(storeKey(), JSON.stringify(data)); }
    catch { throw new Error("Không lưu được trên thiết bị. Dữ liệu đang nhập vẫn còn; hãy xuất bản sao hoặc giải phóng dung lượng."); }
  }
  function exportUtilityStore(root) {
    const raw = localStorage.getItem(storeKey());
    let data;
    try { data = parseStore(raw); }
    catch { download("hh-productivity.raw.txt", raw); setOutput(root, "Đã xuất bản sao thô của kho dữ liệu đang lỗi."); return; }
    download("hh-productivity.json", JSON.stringify(data, null, 2), "application/json");
  }
  const rows = (key) => Array.isArray(readStore()[key]) ? readStore()[key] : [];
  const saveRows = (key, value) => { const store = readStore(); store[key] = value.slice(0, 250); writeStore(store); };
  const uid = () => global.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const download = (name, content, type = "text/plain;charset=utf-8") => { const a = document.createElement("a"); a.href = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  const value = (root, name) => root.querySelector(`[name="${name}"]`)?.value || "";
  const setOutput = (root, content, state = "success") => { const output = root.querySelector("[data-ut-output]"); if (output) output.textContent = String(content ?? ""); const status = root.querySelector("[data-ut-status]"); if (status) { status.textContent = state === "error" ? String(content || "Có lỗi").split("\n")[0].slice(0, 220) : state === "running" ? "Đang chạy" : "Hoàn thành"; status.dataset.state = state; } };
  // Activity stores only action metadata, never generated passwords, source text or API responses.
  function record(tool, action) {
    guardScope();
    try { saveRows("activity", [{ id: uid(), tool, action, at: new Date().toISOString() }, ...rows("activity")]); }
    catch { /* A full or inaccessible history cannot invalidate a completed action. */ }
  }
  const selected = (a, b) => a === b ? "selected" : "";
  const COLUMNS = Object.freeze({ backlog: "Cần làm", doing: "Đang làm", done: "Hoàn thành" });
  const taskOptions = (column) => Object.entries(COLUMNS).map(([id, label]) => `<option value="${id}" ${selected(column, id)}>${label}</option>`).join("");
  const localHint = "Công cụ độc lập · lưu trên thiết bị theo tài khoản · không đồng bộ với workspace khác.";

  function shell(tool, body, hint = "Dữ liệu được xử lý trên thiết bị khi trình duyệt hỗ trợ.") {
    return `<section class="ut-workspace ut-workspace--${esc(tool.group)}" data-ut-tool="${esc(tool.id)}" data-ut-kind="${esc(tool.id)}">
      <header class="ut-head"><div><small>${esc(tool.group.toUpperCase())} · BROWSER TOOL</small><h3>${esc(tool.name)}</h3><p>${esc(hint)}</p></div><div class="ut-badges"><span>Sẵn sàng</span><span>${tool.offline ? "Offline" : "Cần mạng"}</span></div></header>
      <div class="ut-status" data-ut-status role="status" aria-live="polite">Sẵn sàng.</div>${body}
    </section>`;
  }
  const field = (label, control, help = "") => `<label class="ut-field"><span>${esc(label)}</span>${control}${help ? `<small>${esc(help)}</small>` : ""}</label>`;
  const actions = (...items) => `<div class="ut-actions">${items.map(([id, label, primary]) => `<button type="button" class="ut-button ${primary ? "is-primary" : ""}" data-ut-action="${id}">${esc(label)}</button>`).join("")}</div>`;
  const result = (label = "Kết quả") => `<section class="ut-result"><header><strong>${esc(label)}</strong><button type="button" data-ut-action="copy-output">Sao chép</button></header><pre data-ut-output>Chưa có kết quả.</pre></section>`;
  const two = (main, side) => `<div class="ut-layout"><main>${main}</main><aside>${side}</aside></div>`;

  function devUtilitiesMarkup(tool) {
    const csvControls = `<section class="ut-card"><h4>CSV Workbench · xử lý trên thiết bị</h4><p class="ut-muted">Dữ liệu CSV/JSON chỉ ở phiên công cụ, không lưu lịch sử hoặc gửi mạng. Tối đa 1 MiB UTF-8, 5.000 hàng, 100 cột, 100.000 ô; bỏ qua dòng hoàn toàn trống.</p>${field("CSV / TSV nguồn", '<textarea name="csv-source" spellcheck="false" maxlength="1048576">Tên,Nhóm,Điểm\nHoàng,Học tập,9\nDung,Công nghệ,10</textarea>')}<div class="ut-inline">${field("Dấu phân cách", '<select name="csv-delimiter"><option value="auto">Tự nhận dạng</option><option value=",">Dấu phẩy ,</option><option value=";">Chấm phẩy ;</option><option value="tab">Tab / TSV</option><option value="|">Dấu |</option></select>')}${field("Tên file xuất", '<input name="csv-filename" value="data" maxlength="80">')}</div><label class="ut-check"><input name="csv-header" type="checkbox" checked>Hàng đầu là tên cột</label>${actions(["csv-preview", "Đọc bảng CSV", true], ["csv-format", "Định dạng nguồn"], ["csv-clear", "Xóa dữ liệu phiên"])}<div class="ut-inline">${field("Tệp CSV/TSV/JSON", '<input name="csv-file" type="file" accept=".csv,.tsv,.txt,.json,text/csv,text/plain,application/json">')}${field("Encoding tệp nhập", '<select name="csv-encoding"><option value="utf-8">UTF-8 · mặc định</option><option value="utf-16le">UTF-16 LE</option><option value="windows-1252">Windows-1252</option></select>')}</div>${actions(["csv-import", "Đọc tệp đã chọn"])}<hr>${field("JSON đầu vào · mảng object hoặc mảng hàng", '<textarea name="csv-json" spellcheck="false" class="ut-short-text" maxlength="1048576" placeholder="[{&quot;Tên&quot;:&quot;Hoàng&quot;,&quot;Điểm&quot;:9}]"></textarea>')}<div class="ut-inline">${field("CSV → JSON", '<select name="csv-json-shape"><option value="records">Object · cần tên cột duy nhất</option><option value="arrays">Mảng hàng · gồm cả hàng đầu</option></select>')}</div>${actions(["csv-to-json", "Chuyển sang JSON"], ["csv-from-json", "JSON → CSV"])}<hr><label class="ut-check"><input name="csv-safe-formulas" type="checkbox" checked>Xuất CSV dạng text để giảm nguy cơ công thức spreadsheet</label><label class="ut-check ut-security-note"><input name="csv-unsafe-consent" type="checkbox">Tôi hiểu rủi ro nếu bỏ bảo vệ công thức và mở tệp trong Excel/Sheets</label><label class="ut-check"><input name="csv-bom" type="checkbox" checked>Thêm UTF-8 BOM để mở tiếng Việt trong Excel</label><p class="ut-muted">Bảo vệ công thức thêm dấu ' trước ô bắt đầu =, +, -, @ hoặc tab/xuống dòng. Chỉ bản CSV tải xuống thay đổi, nguồn/JSON không đổi; không đảm bảo mọi ứng dụng spreadsheet xử lý giống nhau.</p>${actions(["csv-export", "Tải CSV", true], ["csv-export-json", "Tải JSON"] )}</section>`;
    const csvPreview = `<section class="ut-card ut-data-preview"><header><strong>Bảng dữ liệu thật</strong><span data-ut-csv-summary>Chưa đọc bảng</span></header>${field("Tìm trong các hàng", '<input name="csv-search" type="search" placeholder="Tên, nhóm hoặc giá trị">')}<div class="ut-table-wrap" data-ut-csv-table><p class="ut-empty">Bấm Đọc bảng CSV để xem trước.</p></div><div class="ut-data-pager">${actions(["csv-page-prev", "← Trang trước"], ["csv-page-next", "Trang sau →"])}<span data-ut-csv-page>50 hàng / trang</span></div></section>`;
    return shell(tool, `<nav class="ut-workbench-tabs" aria-label="Chọn engine Dev Utilities"><button type="button" class="ut-button" data-ut-dev-mode="csv" aria-pressed="true">Bảng CSV / JSON</button><button type="button" class="ut-button" data-ut-dev-mode="text" aria-pressed="false">Tiện ích văn bản</button></nav><div data-ut-dev-panel="csv">${two(csvControls, csvPreview)}</div><div data-ut-dev-panel="text" hidden><section class="ut-card">${field("Văn bản", '<textarea name="source" spellcheck="false">HH Platform Developer Tools</textarea>')}${actions(["text-stats", "Thống kê", true], ["slugify", "Tạo slug"], ["url-encode", "URL encode"], ["url-decode", "URL decode"], ["html-escape", "Escape HTML"])}<p class="ut-muted">Kết quả nằm trong vùng JSON / kết quả chuyển đổi. Dữ liệu không lưu vào nhật ký.</p></section></div>${result("JSON / kết quả chuyển đổi")}`, "Workbench riêng cho dữ liệu bảng và tiện ích văn bản; không đọc dữ liệu workspace khác.");
  }

  function editorMarkup(tool) {
    if (tool.id === "dev-utilities") return devUtilitiesMarkup(tool);
    if (tool.id === "json-viewer") return shell(tool, two(`<section class="ut-card">${field("JSON nguồn", '<textarea name="source" spellcheck="false">{\n  "name": "HH Platform",\n  "tools": ["JSON Viewer", "Calendar"],\n  "ready": true\n}</textarea>')}${actions(["json-tree", "Đọc cây JSON", true], ["validate-json", "Kiểm tra"], ["format-json", "Định dạng"])}${field("Tìm key, giá trị hoặc JSON Pointer", '<input name="json-search" type="search" placeholder="tools, true, /tools/0">')}${actions(["json-expand", "Mở các nhánh"], ["json-collapse", "Thu các nhánh"], ["export-json", "Xuất JSON"])}<p class="ut-muted">Mỗi nhánh có kiểu dữ liệu, đường dẫn RFC 6901 và nút sao chép giá trị. Cây tối đa 2.000 nút, sâu 16 cấp; xuất giữ toàn bộ JSON.</p></section>`, '<section class="ut-result"><header><strong>Cây dữ liệu tương tác</strong><span data-ut-json-count></span></header><div class="ut-json-tree" data-ut-output>Chưa có kết quả.</div></section>'));
    if (tool.id === "markdown-editor") return shell(tool, two(`<section class="ut-card">${field("Tên tài liệu", '<input name="filename" value="document" maxlength="80">')}<div class="ut-md-toolbar" aria-label="Chèn cú pháp Markdown">${[["heading", "Tiêu đề"], ["bold", "Đậm"], ["italic", "Nghiêng"], ["link", "Liên kết"], ["list", "Danh sách"], ["checklist", "Checklist"], ["code", "Code"]].map(([id, label]) => `<button type="button" class="ut-button" data-ut-md-insert="${id}">${label}</button>`).join("")}</div>${field("Markdown", '<textarea name="source" spellcheck="false"># Tài liệu của bạn\n\nViết **nội dung** và cùng khám phá.\n\n- [ ] Việc cần làm\n- [x] Việc hoàn thành</textarea>')}<label class="ut-check"><input name="md-live" type="checkbox" checked>Xem trước khi nhập</label><span data-ut-md-count></span>${actions(["render-markdown", "Xem trước", true], ["export-markdown", "Xuất .md"], ["export-markdown-html", "Xuất HTML"])}<p class="ut-muted">Hỗ trợ tiêu đề, danh sách/checklist, bảng, trích dẫn, code fence và liên kết HTTP/HTTPS. HTML thô được hiển thị như văn bản; ảnh từ xa không tự tải. Không phải trình biên dịch CommonMark đầy đủ.</p></section>`, '<section class="ut-result"><header><strong>Xem trước an toàn</strong><button type="button" data-ut-action="copy-output">Sao chép chữ</button></header><div class="ut-markdown-preview" data-ut-output>Chưa có kết quả.</div></section>'));
    const configs = {
      "markdown-editor": ["Markdown", "# Tiêu đề\n\nViết **nội dung** ở đây...", [["render-markdown", "Xem trước", true], ["export-markdown", "Xuất .md"]]],
      "json-viewer": ["JSON", '{\n  "name": "HH Platform"\n}', [["json-tree", "Cây dữ liệu", true], ["format-json", "Định dạng"], ["validate-json", "Kiểm tra"]]],
      "json-formatter": ["JSON", '{"status":"ready"}', [["format-json", "Định dạng", true], ["minify-json", "Thu gọn"]]],
      "code-viewer": ["Mã nguồn", "function hello() {\n  return 'HH';\n}", [["number-code", "Đánh số dòng", true], ["export-code", "Xuất file"]]],
      "base64-encoder": ["Văn bản / Base64", "HH Platform", [["base64-encode", "Mã hóa", true], ["base64-decode", "Giải mã"]]],
      "dev-utilities": ["Văn bản", "HH Platform Developer Tools", [["text-stats", "Thống kê", true], ["slugify", "Tạo slug"], ["url-encode", "URL encode"], ["url-decode", "URL decode"], ["html-escape", "Escape HTML"]]]
    };
    const [label, placeholder, buttons] = configs[tool.id];
    const extra = tool.id === "base64-encoder" ? '<label class="ut-check"><input name="base64-url" type="checkbox">Base64 URL-safe</label>' : tool.id === "code-viewer" ? field("Tên file xuất", '<input name="filename" value="code.txt" maxlength="120">') : '';
    return shell(tool, two(`<section class="ut-card">${field(label, `<textarea name="source" spellcheck="false">${esc(placeholder)}</textarea>`)}${extra}${actions(...buttons)}</section>`, result(tool.id === "markdown-editor" ? "Xem trước an toàn" : "Kết quả")));
  }

  function developerMarkup(tool) {
    if (["markdown-editor", "json-viewer", "json-formatter", "code-viewer", "base64-encoder", "dev-utilities"].includes(tool.id)) return editorMarkup(tool);
    if (tool.id === "api-tester") return shell(tool, two(`<section class="ut-card"><div class="ut-inline">${field("Method", '<select name="method"><option>GET</option><option>POST</option><option>PUT</option><option>PATCH</option><option>DELETE</option><option>HEAD</option><option>OPTIONS</option></select>')}${field("URL", '<input name="url" type="url" placeholder="https://api.example.com/data">')}</div>${field("Tham số query · JSON object", '<textarea name="query-params" class="ut-short-text">{}</textarea>', "Chỉ thêm vào URL sau khi bạn bấm gửi.")}${field("Headers JSON", '<textarea name="headers" class="ut-short-text">{}</textarea>')}${field("Body", '<textarea name="body" maxlength="1048576"></textarea>')}${field("Timeout · giây", '<input name="api-timeout" type="number" min="1" max="60" value="20">')}${actions(["api-run", "Gửi yêu cầu", true], ["cancel", "Hủy"])}<p class="ut-muted">CORS được giữ nguyên. Không gửi cookie của website, không theo redirect, không tự retry. Body/request và response giới hạn 1 MB; không lưu token hoặc response.</p></section>`, `<section class="ut-result"><header><strong>HTTP response</strong><span data-ut-api-summary>Chưa gửi</span></header><div class="ut-response-tabs" role="group" aria-label="Xem response">${[["body", "Body"], ["headers", "Headers"], ["raw", "Raw"]].map(([id, label]) => `<button type="button" class="ut-button" data-ut-api-tab="${id}" aria-pressed="${id === "body"}">${label}</button>`).join("")}<button type="button" class="ut-button" data-ut-action="copy-output">Sao chép</button></div><pre data-ut-output>Chưa có kết quả.</pre></section>`), "Gửi request thật theo thao tác của bạn; không đồng bộ secret hoặc lịch sử với công cụ khác.");
    if (tool.id === "regex-playground") return shell(tool, two(`<section class="ut-card"><div class="ut-inline">${field("Pattern", '<input name="pattern" value="(?&lt;word&gt;[A-Za-z]+)" placeholder="(?&lt;word&gt;[A-Za-z]+)" maxlength="1000">')}${field("Flags", '<input name="flags" value="gimu" maxlength="8">')}</div><div class="ut-regex-flags" aria-label="Cờ JavaScript RegExp">${[["g", "Tất cả"], ["i", "Hoa/thường"], ["m", "Nhiều dòng"], ["s", "Dot all"], ["u", "Unicode"], ["d", "Vị trí nhóm"]].map(([flag, label]) => `<button type="button" class="ut-button" data-ut-regex-flag="${flag}" aria-pressed="${"gimu".includes(flag)}">${flag} · ${label}</button>`).join("")}</div>${field("Văn bản kiểm thử", '<textarea name="source" maxlength="100000">HH Platform\nDeveloper Tools</textarea>')}${field("Mẫu thay thế", '<input name="replacement" value="$&lt;word&gt;" maxlength="1000" placeholder="$1, $&amp;, $&lt;word&gt;, $$">', "Thay thế theo cú pháp JavaScript. Không có g: chỉ match đầu tiên; có g: mọi match trong giới hạn.")}${actions(["regex-run", "Tìm match & nhóm", true], ["regex-replace", "Xem bản thay thế"], ["regex-copy-replacement", "Sao chép bản thay thế"], ["regex-export", "Xuất kết quả JSON"], ["cancel", "Hủy"])}<p class="ut-muted">Regex do bạn nhập chỉ chạy trong Worker, timeout 1 giây, tối đa 1.000 match và 2 triệu ký tự đầu ra. Vị trí tính theo UTF-16; cờ d/u/v tùy trình duyệt. Nếu vượt giới hạn không xuất bản thay thế thiếu.</p></section>`, `<section class="ut-card ut-regex-results"><header><strong>Match / capture groups</strong><span data-ut-regex-summary>Chưa chạy</span></header><div data-ut-regex-match-list><p class="ut-empty">Bấm tìm để xem match, vị trí và named groups.</p></div><div class="ut-data-pager">${actions(["regex-page-prev", "← Trang trước"], ["regex-page-next", "Trang sau →"])}<span data-ut-regex-page>25 match / trang</span></div></section>${result("Preview thay thế / thông tin chạy")}`), "Regex được cách ly khỏi UI; capture groups và named groups thật, không chạy mã người dùng hoặc gửi văn bản đi.");
    if (tool.id === "text-compare") return shell(tool, `<section class="ut-card ut-compare">${field("Bản A", '<textarea name="left"></textarea>')}${field("Bản B", '<textarea name="right"></textarea>')}${actions(["compare", "So sánh theo dòng", true])}</section>${result("Khác biệt")}`);
    if (tool.id === "terminal-simulator") return shell(tool, two(`<section class="ut-card">${field("Lệnh sandbox", '<input name="command" value="help" autocomplete="off">', "Chỉ hỗ trợ help, clear, echo, date, whoami, pwd, ls tools và history.")}${actions(["terminal-run", "Chạy lệnh", true], ["terminal-clear", "Xóa màn hình"])}</section>`, result("HH Local Sandbox")), "Sandbox cục bộ; không truy cập PowerShell, CMD hoặc file hệ điều hành.");
    if (tool.id === "git-cheat-sheet") return shell(tool, two(`<section class="ut-card">${field("Tìm tình huống Git", '<input name="query" placeholder="branch, rebase, undo, stash...">')}${actions(["git-search", "Tìm lệnh", true])}</section>`, result("Lệnh và giải thích")));
    if (tool.id === "github-integration") return shell(tool, two(`<section class="ut-card"><div class="ut-inline"><input name="owner" placeholder="owner" value="hoangdaika13"><input name="repo" placeholder="repository" value="hoangdaika13.github.io"></div>${actions(["github-load", "Đọc repository công khai", true], ["cancel", "Hủy"])}</section>`, result("GitHub repository")), "Chỉ đọc metadata repository công khai từ api.github.com; không lưu token.");
    if (["console-log-viewer", "error-monitor"].includes(tool.id)) return shell(tool, two(`<section class="ut-card"><p>Chỉ đọc sự kiện lỗi khi công cụ này đang mở; không chặn hoặc thay đổi console của website.</p>${tool.id === "console-log-viewer" ? `${field("Log do bạn nhập", '<input name="log-message" maxlength="500" placeholder="Nội dung log thử nghiệm">')}${actions(["runtime-add", "Ghi log cục bộ", true])}` : ""}${actions(["runtime-refresh", "Làm mới", true], ["runtime-clear", "Xóa bản phiên"], ["export-output", "Xuất log"])}</section>`, result(tool.id === "error-monitor" ? "Lỗi bắt được trong phiên công cụ" : "Log phiên công cụ")));
    if (tool.id === "uuid-generator") return shell(tool, two(`<section class="ut-card">${field("Số lượng", '<input name="count" type="number" min="1" max="100" value="5">')}${actions(["uuid-generate", "Tạo UUID", true], ["export-output", "Xuất"] )}</section>`, result("UUID v4")));
    if (tool.id === "hash-generator") return shell(tool, two(`<section class="ut-card"><div class="ut-inline">${field("Thuật toán", '<select name="algorithm"><option>SHA-256</option><option>SHA-384</option><option>SHA-512</option></select>')}${field("Định dạng digest", '<select name="encoding"><option value="hex">Hex</option><option value="base64">Base64</option><option value="base64url">Base64 URL-safe · không padding</option></select>')}</div>${field("Nguồn dữ liệu", '<select name="hash-source"><option value="text">Văn bản UTF-8</option><option value="file">Tệp đã chọn trên thiết bị</option></select>')}${field("Văn bản · tối đa 2 MiB UTF-8", '<textarea name="source" maxlength="2097152" spellcheck="false"></textarea>', "Không chuẩn hóa Unicode, BOM hoặc xuống dòng. Hash đúng byte UTF-8 đã nhập; chuỗi rỗng cũng là đầu vào hợp lệ.")}${field("Tệp cục bộ · tối đa 8 MiB", '<input name="hash-file" type="file">', "Chọn nguồn Tệp để băm chính xác byte tệp. Không tải tệp lên. Web Crypto cần buffer đầy đủ, không phải streaming hash.")}${actions(["hash-run", "Tạo digest thật", true], ["hash-cancel", "Hủy chờ kết quả"], ["hash-clear", "Xóa dữ liệu phiên"])}<p class="ut-muted">Digest không phải mã hóa hay lưu mật khẩu. SubtleCrypto không có API abort: hủy sẽ bỏ kết quả, một tác vụ đang chạy phải kết thúc trước khi tạo tiếp.</p><hr>${field("Digest mong đợi · cùng thuật toán/encoding", '<input name="hash-expected" maxlength="180" spellcheck="false" autocomplete="off" placeholder="Dán checksum cần đối chiếu">')}${actions(["hash-compare", "Đối chiếu checksum"])}<p data-ut-hash-compare role="status">Chưa đối chiếu. So khớp không xác minh nguồn gốc/chữ ký của tệp.</p></section>`, `<section class="ut-result ut-sensitive-result"><header><strong>Digest · không lưu lịch sử</strong></header><p data-ut-hash-summary class="ut-muted">Chưa tạo digest.</p><pre data-ut-output>Chưa có kết quả.</pre>${actions(["hash-copy", "Sao chép digest"], ["hash-export", "Xuất digest JSON"] )}<p class="ut-muted">Xuất chỉ có digest, thuật toán, encoding và số byte; không chứa tên hoặc nội dung tệp/văn bản.</p></section>`), "Băm dữ liệu thật bằng Web Crypto trên thiết bị; không có request mạng, tên tệp hoặc digest lưu vào nhật ký.");
    if (tool.id === "timestamp-converter") return shell(tool, two(`<section class="ut-card">${field("Ngày giờ", '<input name="source" placeholder="2026-07-23T10:00:00Z hoặc 1784800800">')}${field("Định dạng đầu vào", '<select name="time-format"><option value="auto">Tự nhận dạng</option><option value="seconds">Unix giây</option><option value="milliseconds">Unix mili giây</option><option value="date">ISO / ngày giờ</option></select>')}${actions(["timestamp-run", "Chuyển đổi", true], ["timestamp-now", "Dùng hiện tại"])}</section>`, result("Các định dạng thời gian")));
    return shell(tool, `<section class="ut-card"><p>Công cụ đã được đăng ký nhưng chưa có renderer.</p></section>`);
  }

  const recordTools = new Set(["notes", "todo", "kanban", "calendar", "reminder", "activity-timeline", "recent-files", "pinned-tools", "bookmark"]);
  function recordMarkup(tool) {
    const presets = {
      notes: ["Tiêu đề ghi chú", "Nội dung"], todo: ["Công việc", "Mô tả"], kanban: ["Thẻ Kanban", "Mô tả"], calendar: ["Sự kiện", "Ghi chú"], reminder: ["Nhắc việc", "Nội dung"],
      "activity-timeline": ["Hoạt động", "Chi tiết"], "recent-files": ["Tên file", "Đường dẫn/ghi chú"], "pinned-tools": ["Tên công cụ", "Route"], bookmark: ["Tên bookmark", "URL"]
    };
    const labels = presets[tool.id];
    if (tool.id === "activity-timeline") return shell(tool, `${actions(["record-refresh", "Làm mới", true], ["activity-clear", "Xóa nhật ký của Tool"], ["record-export", "Xuất JSON"])}<section class="ut-list ut-timeline" data-ut-list></section>`, "Nhật ký thao tác thực trong các công cụ All Tools của tài khoản này. Không ghi nội dung văn bản, mật khẩu, token hoặc response API.");
    if (tool.id === "recent-files") return shell(tool, `<section class="ut-card">${field("Thêm file vào danh sách gần đây", '<input name="recent-file" type="file" multiple>', "Chỉ lưu tên, kích thước và ngày sửa; không tải lên hoặc lưu nội dung file.")}${actions(["files-add", "Ghi nhận file đã chọn", true], ["record-export", "Xuất danh sách"])}</section><section class="ut-list" data-ut-list></section>`, localHint);
    const isNote = tool.id === "notes", isTask = ["todo", "kanban"].includes(tool.id), isDate = ["calendar", "reminder"].includes(tool.id);
    const title = tool.id === "pinned-tools" ? field(labels[0], `<select name="title">${availableTools().map((item) => `<option value="${esc(item.name)}">${esc(item.name)}</option>`).join("")}</select>`) : field(labels[0], `<input name="title" maxlength="180" placeholder="${esc(labels[0])}">`);
    const content = tool.id === "pinned-tools" ? "" : field(labels[1], isNote ? '<textarea name="meta" placeholder="Ghi chú của riêng công cụ Notes" maxlength="40000"></textarea>' : `<input name="meta" maxlength="2000" ${tool.id === "bookmark" ? 'type="url" placeholder="https://…"' : `placeholder="${esc(labels[1])}"`}>`);
    const additional = isTask ? field("Trạng thái", `<select name="column">${taskOptions("backlog")}</select>`) : isDate ? field("Thời gian trên thiết bị", '<input name="date" type="datetime-local">') : "";
    const taskFields = isTask ? `<div class="ut-inline">${field("Ưu tiên", '<select name="priority"><option value="normal">Bình thường</option><option value="high">Cao</option><option value="low">Thấp</option></select>')}${field("Hạn hoàn thành · tùy chọn", '<input name="date" type="datetime-local">')}</div>${field("Nhãn · phân cách bằng dấu phẩy", '<input name="tags" maxlength="200" placeholder="học tập, dự án">')}` : isNote ? `${field("Nhãn", '<input name="tags" maxlength="200" placeholder="ý tưởng, học tập">')}${actions(["note-preview", "Xem Markdown"], ["note-export", "Xuất ghi chú .md"])}<div class="ut-markdown-preview ut-note-preview" data-ut-note-preview hidden></div>` : tool.id === "calendar" ? `<div class="ut-inline">${field("Thời lượng · phút", '<input name="duration" type="number" min="5" max="1440" value="60">')}${field("Địa điểm", '<input name="location" maxlength="200" placeholder="Tùy chọn">')}</div>` : tool.id === "reminder" ? `${actions(["reminder-notifications", "Cho phép thông báo trên thiết bị"])}<p data-ut-reminder-permission class="ut-muted">Không có nhắc nền khi đóng trang. Không phát âm thanh tự động.</p>` : "";
    const filters = isTask || tool.id === "reminder" ? `<div class="ut-inline">${field("Lọc trạng thái", '<select name="record-state"><option value="all">Tất cả</option><option value="open">Chưa xong</option><option value="done">Hoàn thành</option><option value="overdue">Quá hạn</option></select>')}${field("Sắp xếp", '<select name="record-sort"><option value="manual">Thứ tự cá nhân</option><option value="date">Hạn sớm nhất</option><option value="priority">Ưu tiên cao</option><option value="updated">Mới cập nhật</option></select>')}</div>` : "";
    const calendarControls = tool.id === "calendar" ? `<div class="ut-calendar-nav"><div class="ut-actions"><button class="ut-button" data-ut-action="calendar-prev" aria-label="Kỳ trước">←</button><button class="ut-button" data-ut-action="calendar-today">Hôm nay</button><button class="ut-button" data-ut-action="calendar-next" aria-label="Kỳ sau">→</button></div><strong data-ut-calendar-period></strong>${field("Chế độ lịch", '<select name="calendar-view"><option value="month">Tháng</option><option value="week">Tuần</option><option value="list">Danh sách</option></select>')}</div><p class="ut-muted">Theo múi giờ thiết bị. Chọn ngày để thêm sự kiện; chọn sự kiện để sửa. Lịch chỉ lưu trên thiết bị, không đồng bộ Google Calendar.</p>` : "";
    return shell(tool, `<section class="ut-card ut-record-editor"><div class="ut-inline">${title}${additional}</div>${content}${taskFields}${actions(["record-add", "Lưu mục", true], ["record-cancel", "Hủy sửa"], ["record-export", "Xuất JSON"], ...(tool.id === "calendar" ? [["calendar-export", "Xuất lịch .ics"]] : []))}<span data-ut-edit-status>Thêm mục mới</span></section>${field("Lọc danh sách", '<input name="record-search" type="search" placeholder="Tìm nội dung hoặc nhãn">')}${filters}${calendarControls}<section class="ut-list ${tool.id === "kanban" ? "ut-kanban" : isNote ? "ut-notes" : isDate ? "ut-schedule" : ""}" data-ut-list></section>`, tool.id === "reminder" ? `${localHint} Nhắc việc chỉ cập nhật khi công cụ đang mở; không có dịch vụ nhắc nền.` : localHint);
  }

  function productivityMarkup(tool) {
    if (recordTools.has(tool.id)) return recordMarkup(tool);
    if (tool.id === "productivity-dashboard") return shell(tool, `<section class="ut-metrics" data-ut-dashboard></section>${actions(["dashboard-refresh", "Làm mới", true], ["record-export-all", "Xuất dữ liệu"])}`);
    if (["pomodoro", "stopwatch", "countdown"].includes(tool.id)) return shell(tool, `<section class="ut-timer"><small data-ut-phase role="status">${esc(tool.name)}</small><strong data-ut-timer>00:00</strong>${tool.id === "stopwatch" ? "" : field("Số phút tập trung", `<input name="minutes" type="number" min="1" max="720" value="${tool.id === "pomodoro" ? 25 : 5}">`)}${tool.id === "pomodoro" ? `${field("Phút nghỉ", '<input name="break-minutes" type="number" min="1" max="180" value="5">')}<div class="ut-presets">${[25, 45, 50, 90].map((minutes) => `<button type="button" data-ut-preset="${minutes}">${minutes}/${minutes === 25 ? 5 : minutes === 45 ? 15 : minutes === 50 ? 10 : 20}</button>`).join("")}</div>${actions(["timer-break", "Chuyển học / nghỉ"] )}` : ""}${actions(["timer-start", "Bắt đầu / tiếp tục", true], ["timer-pause", "Tạm dừng"], ["timer-reset", "Đặt lại"], ...(tool.id === "stopwatch" ? [["timer-lap", "Ghi vòng"]] : []))}<div data-ut-laps></div><p class="ut-muted">Mốc thời gian lưu theo tài khoản; chuyển công cụ và reload không làm chạy sai đồng hồ. Không tự phát âm thanh.</p></section>`, localHint);
    if (tool.id === "calculator") return shell(tool, two(`<section class="ut-card">${field("Biểu thức", '<input name="expression" inputmode="decimal" value="(25 + 5) * 2">', "Hỗ trợ + − × ÷ % và ngoặc; không dùng eval/Function.")}${actions(["calculate", "Tính", true])}</section>`, result("Kết quả")));
    if (tool.id === "unit-converter") { const units = ["m", "km", "cm", "mm", "in", "ft", "mi", "kg", "g", "lb", "oz", "l", "ml", "s", "min", "h", "c", "f", "k", "kmh", "ms", "mph"]; return shell(tool, two(`<section class="ut-card">${field("Giá trị", '<input name="amount" type="number" value="1" step="any">')}<div class="ut-inline">${field("Từ", `<select name="from">${units.map((unit) => `<option value="${unit}" ${selected(unit, "km")}>${unit}</option>`).join("")}</select>`)}${field("Đến", `<select name="to">${units.map((unit) => `<option value="${unit}">${unit}</option>`).join("")}</select>`)}</div>${actions(["convert-unit", "Chuyển đổi", true], ["unit-swap", "Đảo chiều"])}</section>`, result("Độ dài · khối lượng · nhiệt độ · thể tích · thời gian · vận tốc"))); }
    if (tool.id === "lorem-ipsum") return shell(tool, two(`<section class="ut-card">${field("Số đoạn", '<input name="count" type="number" min="1" max="30" value="3">')}${actions(["lorem-generate", "Tạo nội dung", true])}</section>`, result("Lorem Ipsum")));
    if (tool.id === "password-toolkit") return shell(tool, two(`<section class="ut-card"><div class="ut-inline">${field("Độ dài mỗi mật khẩu", '<input name="length" type="number" min="12" max="128" value="24">')}${field("Số mật khẩu", '<input name="password-count" type="number" min="1" max="20" value="1">')}</div><fieldset class="ut-password-classes"><legend>Nhóm ký tự · mọi nhóm đã chọn đều xuất hiện</legend><div class="ut-checks"><label><input name="uppercase" type="checkbox" checked>Chữ hoa A–Z</label><label><input name="lowercase" type="checkbox" checked>Chữ thường a–z</label><label><input name="numbers" type="checkbox" checked>Số 0–9</label><label><input name="symbols" type="checkbox" checked>Ký hiệu !@#$%&amp;*+-_</label></div></fieldset><label class="ut-check"><input name="exclude-ambiguous" type="checkbox" checked>Loại ký tự dễ nhầm 0/O, 1/I/l</label>${actions(["password-generate", "Tạo bằng crypto", true], ["password-clear", "Xóa kết quả phiên"])}<section class="ut-password-explanation"><strong>Ngẫu nhiên có kiểm soát</strong><p>Dùng crypto.getRandomValues và rejection sampling cho từng ký tự; chỉ nhận chuỗi có đủ mọi nhóm đã chọn. Không Math.random, không kiểm tra rò rỉ, không chứng nhận độ mạnh thực tế.</p><p>Entropy là ước tính toán học cho phân bố ký tự, giả định nguồn crypto hoạt động đúng. Dùng mật khẩu duy nhất cho mỗi dịch vụ và trình quản lý mật khẩu.</p></section></section>`, `<section class="ut-result ut-sensitive-result"><header><strong>Mật khẩu chỉ trong phiên</strong><button type="button" data-ut-action="password-toggle" aria-pressed="false" aria-controls="ut-password-output">Hiện mật khẩu</button></header><p data-ut-password-summary class="ut-muted">Chưa tạo mật khẩu.</p><pre id="ut-password-output" data-ut-output aria-live="off">Chưa có kết quả.</pre><div class="ut-password-copy-list" data-ut-password-copy-list></div>${actions(["password-copy", "Sao chép toàn bộ"], ["password-export", "Xuất TXT · văn bản rõ"] )}<p class="ut-muted">Mật khẩu mới được ẩn đến khi bạn bấm Hiện. Không tự sao chép hoặc lưu. Tệp TXT chứa mật khẩu rõ; chỉ xuất khi cần và giữ tệp an toàn. Đóng công cụ hoặc đổi tài khoản sẽ bỏ kết quả trong giao diện.</p></section>`), "Tạo mật khẩu crypto có cấu hình riêng; nội dung không được gửi mạng hoặc lưu vào tài khoản/lịch sử.");
    if (["clipboard-manager", "clipboard-history"].includes(tool.id)) return shell(tool, two(`<section class="ut-card">${field("Nội dung", '<textarea name="source"></textarea>')}<label class="ut-check"><input name="clipboard-remember" type="checkbox">Lưu bản sao cục bộ (không nên dùng với mật khẩu/token)</label>${actions(["clipboard-write", "Ghi clipboard", true], ["clipboard-read", "Đọc clipboard"], ["clipboard-clear", "Xóa lịch sử"])}</section>`, `${tool.id === "clipboard-history" ? '<section class="ut-list" data-ut-clipboard-list></section>' : ""}${result("Clipboard theo thao tác chủ động")}`), "Chỉ xin quyền sau thao tác. Lịch sử chỉ lưu khi bạn bật tùy chọn và được tách theo tài khoản.");
    if (tool.id === "floating-quick-actions") return shell(tool, `<section class="ut-card"><p>Thanh thao tác chỉ thuộc công cụ này, không thay đổi sidebar hoặc khung HH Platform.</p>${actions(["quick-toggle", "Bật/tắt thanh nhanh", true])}</section><div class="ut-floating" data-ut-floating hidden><button data-ut-action="quick-copy">Sao chép thời gian</button><button data-ut-action="quick-export">Xuất nhật ký</button><button data-ut-action="quick-toggle">Đóng</button></div>${result("Thao tác nhanh cục bộ")}`);
    if (tool.id === "focus-mode") return shell(tool, `<section class="ut-card"><p>Thu gọn điều khiển của công cụ này, giữ nguyên giao diện và điều hướng website.</p>${field("Số phút", '<input name="minutes" type="number" min="1" max="180" value="25">')}${actions(["focus-toggle", "Bật / tắt Focus Mode", true], ["timer-start", "Chạy / tiếp tục"], ["timer-pause", "Tạm dừng"], ["focus-stop", "Kết thúc"])}</section><section class="ut-timer"><small data-ut-phase role="status">Focus Mode</small><strong data-ut-timer>25:00</strong></section>`, localHint);
    if (tool.id === "user-preferences-center") {
      const prefs = readStore().preferences || {};
      return shell(tool, two(`<section class="ut-card">
        ${field("Chế độ màu", `<select name="pref-theme"><option value="system" ${prefs.theme === "system" ? "selected" : ""}>Theo hệ thống</option><option value="dark" ${prefs.theme === "dark" ? "selected" : ""}>Tối</option><option value="light" ${prefs.theme === "light" ? "selected" : ""}>Sáng</option></select>`)}
        ${field("Mật độ giao diện", `<select name="pref-density"><option value="comfortable" ${prefs.density !== "compact" ? "selected" : ""}>Thoải mái</option><option value="compact" ${prefs.density === "compact" ? "selected" : ""}>Gọn</option></select>`)}
        ${field("Ngôn ngữ", `<select name="pref-language"><option value="vi" ${prefs.language !== "en" ? "selected" : ""}>Tiếng Việt</option><option value="en" ${prefs.language === "en" ? "selected" : ""}>English</option></select>`)}
        <div class="ut-checks"><label><input name="pref-motion" type="checkbox" ${prefs.reducedMotion ? "checked" : ""}>Giảm chuyển động</label><label><input name="pref-contrast" type="checkbox" ${prefs.highContrast ? "checked" : ""}>Tương phản cao</label></div>
        ${actions(["preferences-save", "Lưu tùy chọn", true])}<small>Để về mặc định, chọn “Theo hệ thống” và “Thoải mái”, rồi lưu.</small>
      </section>`, result("Tùy chọn riêng của All Tools")), "Chỉ thay đổi workspace công cụ. Không thay đổi theme, ngôn ngữ hoặc bố cục chính của website.");
    }
    return shell(tool, `<section class="ut-card"><p>Workspace năng suất đang sẵn sàng.</p></section>`);
  }

  function systemMarkup(tool) {
    if (tool.id === "multi-language") return shell(tool, two(`<section class="ut-card">${field("Ngôn ngữ xem trước", '<select name="language"><option value="vi">Tiếng Việt</option><option value="en">English</option></select>')}${field("Mẫu văn bản có bản dịch", '<select name="phrase"><option value="welcome">Chào mừng</option><option value="save">Lưu dữ liệu</option><option value="empty">Chưa có dữ liệu</option><option value="error">Không thể hoàn thành</option><option value="ready">Sẵn sàng</option></select>')}${actions(["language-preview", "Xem bản dịch", true])}</section>`, result("Bộ mẫu giao diện Việt / Anh")), "Bản dịch được biên soạn sẵn cho mẫu giao diện, không phải dịch AI hoặc dịch văn bản tự do.");
    if (tool.id === "language-switcher") return shell(tool, two(`<section class="ut-card">${field("Ngôn ngữ trạng thái công cụ", '<select name="language"><option value="vi">Tiếng Việt</option><option value="en">English</option></select>')}${actions(["language-apply", "Lưu ngôn ngữ", true])}</section>`, result("Ngôn ngữ và định dạng ngày giờ")), "Ngôn ngữ được lưu riêng cho All Tools. Không thay đổi nội dung, route hoặc giao diện chính của website.");
    if (tool.id === "weather-widget") return shell(tool, two(`<section class="ut-card"><div class="ut-inline"><input name="lat" value="21.0285" aria-label="Vĩ độ"><input name="lon" value="105.8542" aria-label="Kinh độ"></div>${actions(["weather-load", "Lấy thời tiết", true], ["cancel", "Hủy"])}</section>`, result("Open-Meteo hiện tại")));
    if (tool.id === "clock") return shell(tool, `<section class="ut-card">${field("Múi giờ", `<select name="timezone">${["Asia/Ho_Chi_Minh", "Asia/Bangkok", "Asia/Tokyo", "Europe/London", "America/New_York", "UTC"].map((zone) => `<option>${zone}</option>`).join("")}</select>`)}</section><section class="ut-clock"><strong data-ut-clock></strong><span data-ut-date></span></section>`);
    if (["system-status", "memory-usage", "storage-usage"].includes(tool.id)) return shell(tool, two(`<section class="ut-card"><p>Đọc khả năng trình duyệt hiện tại; không giả lập RAM/CPU của hệ điều hành.</p>${actions(["system-inspect", "Đo lại", true], ["export-output", "Xuất"] )}</section>`, result("Báo cáo thiết bị")));
    if (tool.id === "network-speed") return shell(tool, two(`<section class="ut-card"><p>Tải một tài nguyên tĩnh của HH để đo thời gian và throughput thực tế trong phiên.</p>${actions(["network-measure", "Bắt đầu đo", true], ["cancel", "Hủy"])}</section>`, result("Kết quả mạng")));
    if (tool.id === "analytics-dashboard") return shell(tool, `<section class="ut-metrics" data-ut-analytics></section><p class="ut-privacy">Chỉ tổng hợp thao tác của tài khoản trong bộ công cụ này; không đọc nội dung biểu mẫu, mật khẩu hoặc token.</p>${actions(["analytics-refresh", "Làm mới", true], ["export-output", "Xuất báo cáo"])}${result("Báo cáo All Tools cục bộ")}`);
    if (tool.id === "notification-center") return shell(tool, `<section class="ut-card">${field("Thông báo mới", '<input name="title" placeholder="Nội dung thông báo">')}${actions(["notification-add", "Thêm", true], ["notification-read", "Đánh dấu đã đọc"], ["notification-clear", "Xóa tất cả"])}</section><section class="ut-list" data-ut-list></section>`);
    if (tool.id === "smart-search") return shell(tool, two(`<section class="ut-card">${field("Tìm trong HH Platform", '<input name="query" type="search" placeholder="Tên module hoặc route">')}${actions(["smart-search", "Tìm", true])}</section>`, result("Kết quả có thể mở")));
    if (tool.id === "context-menu") return shell(tool, `<section class="ut-card"><p>Bật menu chuột phải trong workspace này. Shift+F10 mở menu; Escape đóng. Không thay menu của vùng khác.</p>${actions(["context-toggle", "Bật/tắt menu", true])}</section><div class="ut-context" data-ut-context hidden aria-label="Menu công cụ"><button data-ut-action="copy-output">Sao chép kết quả</button><button data-ut-action="export-output">Xuất kết quả</button><button data-ut-action="system-inspect">Đọc khả năng trình duyệt</button></div>${result("Kết quả thao tác")}`);
    if (tool.id === "floating-toolbar") return shell(tool, `<section class="ut-card"><p>Kéo tay cầm hoặc dùng các phím mũi tên khi tay cầm có focus. Toolbar không vượt ra ngoài workspace.</p>${actions(["toolbar-toggle", "Bật/tắt toolbar", true])}</section><div class="ut-toolbar" data-ut-toolbar hidden><button data-ut-handle aria-label="Kéo toolbar; dùng phím mũi tên để di chuyển">⠿ Kéo</button><button data-ut-action="system-inspect">Thiết bị</button><button data-ut-action="copy-output">Sao chép</button><button data-ut-action="toolbar-toggle" aria-label="Đóng toolbar">×</button></div>${result("Toolbar của riêng công cụ này")}`);
    if (tool.id === "qr-scanner") return shell(tool, two(`<section class="ut-card ut-qr-controls"><section aria-label="Quét QR bằng camera">${actions(["qr-camera-start", "Mở camera", true])}<div data-ut-qr-camera hidden><video data-ut-qr-video autoplay muted playsinline aria-label="Khung xem trước camera"></video>${actions(["qr-camera-capture", "Đọc mã trong khung", true], ["qr-camera-stop", "Đóng camera"])}</div><p class="ut-muted" data-ut-qr-hint>Đưa mã vào giữa khung rồi bấm Đọc mã trong khung.</p></section><section aria-label="Quét QR từ ảnh"><label class="ut-drop">Chọn ảnh QR<input name="qr-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"></label>${actions(["qr-scan", "Quét ảnh", true])}</section></section>`, result("Nội dung QR")), "Đọc mã trên thiết bị. Công cụ không tự bật camera hoặc mở liên kết trong mã QR.");
    return shell(tool, `<section class="ut-card"><p>System Tool đã sẵn sàng.</p></section>`);
  }

  function renderList(root, tool) {
    const list = root.querySelector("[data-ut-list]"); if (!list) return;
    const key = recordKey(tool), query = searchText(value(root, "record-search")).trim();
    let data = rows(key).filter((item) => !query || searchText(`${item.title || ""} ${item.meta || ""} ${(item.tags || []).join(", ")}`).includes(query));
    const state = value(root, "record-state"), sort = value(root, "record-sort");
    if (state && state !== "all") data = data.filter((item) => state === "done" ? item.done : state === "open" ? !item.done : !item.done && item.date && new Date(item.date).getTime() < Date.now());
    if (sort === "date") data.sort((a, b) => (new Date(a.date).getTime() || Infinity) - (new Date(b.date).getTime() || Infinity));
    if (sort === "priority") data.sort((a, b) => ({ high: 0, normal: 1, low: 2 }[a.priority || "normal"]) - ({ high: 0, normal: 1, low: 2 }[b.priority || "normal"]));
    if (sort === "updated") data.sort((a, b) => String(b.updatedAt || b.at).localeCompare(String(a.updatedAt || a.at)));
    if (["calendar", "reminder"].includes(tool.id)) data = data.slice().sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
    const card = (item) => {
      const id = esc(item.id), activity = tool.id === "activity-timeline", isFile = tool.id === "recent-files";
      const title = activity ? byId.get(item.tool)?.name || item.tool : item.title;
      const route = tool.id === "pinned-tools" ? toolRoute(availableTools().find((tool) => tool.name === item.title)) : tool.id === "bookmark" ? validPublicURL(item.meta, false) : null;
      const detail = activity ? `Thao tác: ${item.action}` : isFile ? `${item.size || 0} byte · ${item.type || "Không rõ loại"}` : item.meta || "";
      const late = ["reminder", "todo", "kanban"].includes(tool.id) && !item.done && item.date && new Date(item.date).getTime() <= Date.now();
      const extra = `${item.priority ? `<span class="ut-priority" data-priority="${esc(item.priority)}">${{ high: "Ưu tiên cao", normal: "Bình thường", low: "Ưu tiên thấp" }[item.priority] || ""}</span>` : ""}${(item.tags || []).map((tag) => `<span class="ut-tag">${esc(tag)}</span>`).join("")}`;
      return `<article class="${item.done || item.read ? "is-done" : ""} ${late ? "is-due" : ""}" ${tool.id === "kanban" ? `draggable="true" data-ut-drag="${id}"` : ""}><div><strong>${esc(title)}</strong>${detail ? `<p>${esc(detail)}</p>` : ""}<small>${esc(item.date ? new Date(item.date).toLocaleString("vi-VN") : item.at ? new Date(item.at).toLocaleString("vi-VN") : "")}${late ? " · Đến hạn" : ""}${item.location ? ` · ${esc(item.location)}` : ""}</small><div class="ut-tags">${extra}</div>${route ? `<a href="${esc(route)}" ${tool.id === "bookmark" ? 'target="_blank" rel="noopener noreferrer"' : ""}>Mở ${tool.id === "bookmark" ? "liên kết" : "công cụ"} ↗</a>` : ""}${tool.id === "kanban" ? `<label class="ut-field"><span>Chuyển cột</span><select data-ut-record-column="${id}">${taskOptions(item.column)}</select></label>` : ""}</div><div class="ut-record-actions">${!activity && !isFile ? `<button data-ut-record-edit="${id}" aria-label="Sửa ${esc(title)}">Sửa</button>` : ""}${["todo", "reminder", "notification-center"].includes(tool.id) ? `<button data-ut-record-toggle="${id}" aria-label="${item.done || item.read ? "Đánh dấu chưa xong" : "Đánh dấu hoàn thành"}">${item.done || item.read ? "↶" : "✓"}</button>` : ""}${tool.id === "reminder" && !item.done ? `<button data-ut-reminder-snooze="${id}" aria-label="Nhắc lại sau 10 phút">+10′</button>` : ""}${!activity ? `<button data-ut-record-move="${id}" data-ut-direction="up" aria-label="Đưa lên">↑</button><button data-ut-record-move="${id}" data-ut-direction="down" aria-label="Đưa xuống">↓</button>` : ""}<button data-ut-record-delete="${id}" aria-label="Xóa ${esc(title)}">×</button></div></article>`;
    };
    if (tool.id === "calendar") { renderCalendar(root, data, card); return; }
    list.innerHTML = tool.id === "kanban" ? Object.entries(COLUMNS).map(([column, label]) => `<section class="ut-board-column" data-ut-drop="${column}"><h4>${label} <span>${data.filter((item) => (item.column || "backlog") === column).length}</span></h4>${data.filter((item) => (item.column || "backlog") === column).map(card).join("") || '<p class="ut-empty">Chưa có thẻ.</p>'}</section>`).join("") : data.length ? data.map(card).join("") : '<p class="ut-empty">Chưa có dữ liệu trong công cụ này.</p>';
  }
  const recordKey = (tool) => tool.id === "notification-center" ? "notifications" : tool.id === "activity-timeline" ? "activity" : tool.id;
  const localDateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const localDatetime = (date) => `${localDateKey(date)}T${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  function calendarDays(cursor, mode = "month") {
    const date = new Date(cursor); if (!Number.isFinite(date.getTime())) throw new Error("Ngày lịch không hợp lệ.");
    const first = mode === "week" ? new Date(date.getFullYear(), date.getMonth(), date.getDate()) : new Date(date.getFullYear(), date.getMonth(), 1);
    first.setDate(first.getDate() - (first.getDay() + 6) % 7); const count = mode === "week" ? 7 : 42;
    return Array.from({ length: count }, (_, index) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + index));
  }
  function renderCalendar(root, events, card) {
    const list = root.querySelector("[data-ut-list]"), view = value(root, "calendar-view") || "month", cursor = runtime.calendarCursor || new Date();
    const label = root.querySelector("[data-ut-calendar-period]"); if (label) label.textContent = view === "week" ? `Tuần ${calendarDays(cursor, "week")[0].toLocaleDateString("vi-VN")}` : cursor.toLocaleDateString("vi-VN", { month: "long", year: "numeric" });
    if (view === "list") { list.innerHTML = events.map(card).join("") || '<p class="ut-empty">Chưa có sự kiện. Thêm ngày giờ ở trên để bắt đầu.</p>'; return; }
    const today = localDateKey(new Date()), days = calendarDays(cursor, view), weekday = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
    list.innerHTML = `<div class="ut-calendar-grid ut-calendar-grid--${view}" role="group" aria-label="Lịch ${view === "week" ? "tuần" : "tháng"}">${weekday.map((day) => `<strong class="ut-calendar-weekday">${day}</strong>`).join("")}${days.map((day) => {
      const key = localDateKey(day), items = events.filter((event) => event.date && Number.isFinite(new Date(event.date).getTime()) && localDateKey(new Date(event.date)) === key);
      return `<section class="ut-calendar-day ${day.getMonth() !== cursor.getMonth() ? "is-outside" : ""} ${today === key ? "is-today" : ""}"><button type="button" data-ut-calendar-day="${key}" aria-label="Thêm sự kiện ${day.toLocaleDateString("vi-VN")}">${day.getDate()}</button>${items.map((event) => `<button type="button" class="ut-calendar-event" data-ut-record-edit="${esc(event.id)}" title="${esc(event.title)}"><time>${new Date(event.date).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</time><span>${esc(event.title)}</span></button>`).join("")}</section>`;
    }).join("")}</div>`;
  }
  function checkReminders(root) {
    if (document.hidden || runtime.root !== root || runtime.scope !== accountScope()) return;
    renderList(root, byId.get("reminder")); const store = readStore();
    if (!store.reminderNotifications || global.Notification?.permission !== "granted") return;
    const due = rows("reminder").filter((item) => !item.done && item.date && new Date(item.date).getTime() <= Date.now() && item.notifiedFor !== item.date);
    if (!due.length) return;
    // Mark before notifying so another visible tab can observe the acknowledgement.
    saveRows("reminder", rows("reminder").map((item) => due.some((next) => next.id === item.id) ? { ...item, notifiedFor: item.date } : item));
    try { const notification = new global.Notification("All Tool · Nhắc việc", { body: `${due.length} mục đến giờ. Mở Reminder để xem chi tiết.`, tag: `hh-utility-reminder-${runtime.scope}` }); const timeout = setTimeout(() => notification.close?.(), 15000); runtime.cleanup.push(() => { clearTimeout(timeout); notification.close?.(); }); } catch { const target = root.querySelector("[data-ut-reminder-permission]"); if (target) target.textContent = "Thiết bị không hiển thị thông báo. Danh sách vẫn đánh dấu mục đến hạn; không có nhắc nền."; }
  }
  const availableTools = () => global.HHToolManifests?.TOOL_MANIFESTS || manifests;
  function toolRoute(tool) { return tool ? `#/tools/${tool.id}` : null; }
  function validPublicURL(source, strict = true) { try { const url = new URL(source); if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw new Error(); return url.href; } catch { if (strict) throw new Error("Dùng URL HTTP/HTTPS hợp lệ, không chứa thông tin đăng nhập."); return null; } }

  function safeCalculate(expression) {
    const source = String(expression).replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").trim();
    if (!source || source.length > 4096 || !/^[\d\s.+\-*/()%]+$/.test(source)) throw new Error("Biểu thức trống, quá dài hoặc chứa ký tự không hỗ trợ.");
    const tokens = source.match(/\d+(?:\.\d*)?|\.\d+|[()+\-*/%]|\S/g) || []; let position = 0, depth = 0;
    if (tokens.length > 1024) throw new Error("Biểu thức quá dài.");
    const atom = () => {
      if (++depth > 64) throw new Error("Biểu thức lồng quá sâu.");
      const token = tokens[position++]; let result;
      if (token === "+" || token === "-") result = (token === "-" ? -1 : 1) * atom();
      else if (token === "(") { result = expressionValue(); if (tokens[position++] !== ")") throw new Error("Ngoặc không hợp lệ."); }
      else if (/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(token || "")) result = Number(token);
      else throw new Error("Biểu thức không hợp lệ.");
      depth--; return result;
    };
    const product = () => { let result = atom(); while (["*", "/", "%"].includes(tokens[position])) { const op = tokens[position++], next = atom(); if (op !== "*" && next === 0) throw new Error("Không thể chia cho 0."); result = op === "*" ? result * next : op === "/" ? result / next : result % next; } return result; };
    const expressionValue = () => { let result = product(); while (["+", "-"].includes(tokens[position])) { const op = tokens[position++], next = product(); result = op === "+" ? result + next : result - next; } return result; };
    const result = expressionValue(); if (position !== tokens.length || !Number.isFinite(result)) throw new Error("Biểu thức không hợp lệ."); return result;
  }

  const gitCommands = Object.freeze([
    ["branch", "git switch -c ten-nhanh", "Tạo và chuyển sang nhánh mới."], ["rebase", "git rebase main", "Đặt commit hiện tại lên trên main."], ["undo", "git revert <commit>", "Hoàn tác an toàn bằng commit mới."], ["stash", "git stash push -u -m \"wip\"", "Cất cả file tracked và untracked."], ["history", "git log --oneline --graph --decorate -20", "Xem lịch sử rút gọn."], ["diff", "git diff --check", "Kiểm tra whitespace và xung đột định dạng."]
  ]);

  // A NUL cannot appear literally in a valid JSON string. Escaping a second NUL
  // distinguishes real strings and keys from numeric lexemes in older browsers.
  const jsonTokens = /"(?:\\[\s\S]|[^"\\])*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
  const jsonEscapedNul = /^"\\u0000/i;
  class JSONNumber {
    constructor(text) { this.text = text; }
  }
  const jsonNumericSource = JSON.parse("1", (key, item, context) => context?.source) === "1";
  function parseToolJSON(source) {
    if (source.length > 2000000) throw new Error("JSON vượt giới hạn 2 triệu ký tự.");
    if (jsonNumericSource) return JSON.parse(source, (key, item, context) => typeof item === "number" ? new JSONNumber(context.source) : item);
    JSON.parse(source);
    const tokens = source.replace(jsonTokens, (token) => token[0] === '"' ? token.replace(jsonEscapedNul, '"\\u0000\\u0000') : `"\\u0000${token}"`);
    return JSON.parse(tokens, (key, item) => {
      if (typeof item === "string" && item.startsWith("\u0000")) return item.startsWith("\u0000\u0000") ? item.slice(1) : new JSONNumber(item.slice(1));
      if (item && typeof item === "object" && !Array.isArray(item)) {
        return Object.fromEntries(Object.entries(item).map(([name, entry]) => [name.startsWith("\u0000\u0000") ? name.slice(1) : name, entry]));
      }
      return item;
    });
  }
  function stringifyToolJSON(data, indent) {
    if (JSON.rawJSON) return JSON.stringify(data, (key, item) => item instanceof JSONNumber ? JSON.rawJSON(item.text) : item, indent);
    const encoded = JSON.stringify(data, (key, item) => item instanceof JSONNumber ? `\u0000${item.text}` : typeof item === "string" && item.startsWith("\u0000") ? `\u0000${item}` : item, indent);
    return encoded.replace(/"(?:\\[\s\S]|[^"\\])*"/g, (token, position) => {
      if (!jsonEscapedNul.test(token) || /^\s*:/.test(encoded.slice(position + token.length, position + token.length + 4))) return token;
      const text = token.slice(7, -1);
      return text.startsWith("\\u0000") ? `"${text}"` : text;
    });
  }
  const jsonType = (data) => data instanceof JSONNumber ? "number" : data === null ? "null" : Array.isArray(data) ? "array" : typeof data;
  const pointerToken = (key) => String(key).replace(/~/g, "~0").replace(/\//g, "~1");
  function jsonPointerValue(data, pointer) {
    if (pointer === "") return data;
    if (!String(pointer).startsWith("/")) throw new Error("JSON Pointer không hợp lệ.");
    return pointer.slice(1).split("/").reduce((current, token) => { const key = token.replace(/~1/g, "/").replace(/~0/g, "~"); if (!["array", "object"].includes(jsonType(current)) || !Object.prototype.hasOwnProperty.call(current, key)) throw new Error("Nhánh JSON không tồn tại."); return current[key]; }, data);
  }
  function jsonTree(data, options = {}) {
    const query = String(options.query || "").toLocaleLowerCase("vi"), budget = { left: 2000, visited: 0, truncated: false };
    const branch = (item, key, path, depth) => {
      if (!budget.left-- || depth > 16) { budget.truncated = true; return { html: '<p class="ut-muted">Nhánh lớn hoặc sâu: xuất JSON để xem toàn bộ.</p>', match: false }; }
      budget.visited++; const type = jsonType(item), complex = type === "array" || type === "object";
      const preview = complex ? "" : stringifyToolJSON(item);
      const ownMatch = !query || `${key} ${path} ${complex ? type : preview}`.toLocaleLowerCase("vi").includes(query);
      const children = [];
      if (complex) for (const child of Object.keys(item)) { if (budget.left <= 0) { budget.truncated = true; break; } children.push(branch(item[child], child, `${path}/${pointerToken(child)}`, depth + 1)); }
      const match = ownMatch || children.some((child) => child.match); if (query && !match) return { html: "", match: false };
      const controls = path.length <= 4096 ? `<span class="ut-json-node-actions"><button type="button" data-ut-json-path="${esc(path)}" aria-label="Sao chép đường dẫn ${esc(path.slice(0, 150) || "gốc")}">Path</button><button type="button" data-ut-json-value="${esc(path)}" aria-label="Sao chép giá trị ${esc(path.slice(0, 150) || "gốc")}">Value</button></span>` : '<small class="ut-muted">Đường dẫn quá dài: xuất JSON để xem toàn bộ.</small>';
      const label = `<b>${esc(String(key || "$root").slice(0, 300))}${String(key).length > 300 ? "…" : ""}</b> <span class="ut-json-type" data-type="${type}">${type}</span>`;
      if (!complex) { return { html: `<div class="ut-json-node">${label}<code>${esc(preview.slice(0, 4000))}${preview.length > 4000 ? "… (rút gọn; Value sao chép đầy đủ)" : ""}</code>${controls}</div>`, match }; }
      return { html: `<details class="ut-json-node" ${depth < 1 || query ? "open" : ""}><summary>${label} · ${Object.keys(item).length} mục</summary>${controls}<div class="ut-json-branch">${children.map((child) => child.html).join("")}${budget.truncated ? '<small class="ut-muted">Cây đã giới hạn. JSON gốc không thay đổi.</small>' : ""}</div></details>`, match };
    };
    const output = branch(data, "$root", "", 0); return { html: output.html || '<p class="ut-empty">Không có nhánh khớp trong phần cây được đọc.</p>', visited: budget.visited, truncated: budget.truncated };
  }
  function paintJSON(root, parse = true) {
    if (parse || runtime.jsonData === undefined) runtime.jsonData = parseToolJSON(value(root, "source"));
    const tree = jsonTree(runtime.jsonData, { query: value(root, "json-search") }); root.querySelector("[data-ut-output]").innerHTML = tree.html;
    const count = root.querySelector("[data-ut-json-count]"); if (count) count.textContent = `${tree.visited} nút${tree.truncated ? " · đã giới hạn" : ""}`;
  }
  // An original, deliberately bounded Markdown subset. Raw HTML is always escaped;
  // external images stay text so a preview cannot silently leak content through GETs.
  function markdownHTML(source) {
    const text = String(source); if (text.length > 100000 || text.split("\n").length > 5000) throw new Error("Markdown tối đa 100.000 ký tự và 5.000 dòng.");
    const inline = (input) => {
      const segments = [], token = () => `\u0000${segments.length - 1}\u0000`;
      let rendered = String(input).replace(/\u0000/g, "").replace(/`([^`\n]+)`/g, (_, code) => { segments.push(`<code>${esc(code)}</code>`); return token(); });
      rendered = rendered.replace(/(?<!!)\[([^\]\n]+)\]\(([^\s)]+)\)/g, (_, label, rawURL) => { const url = validPublicURL(rawURL, false); segments.push(url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>` : `${esc(label)} (${esc(rawURL)})`); return token(); });
      rendered = esc(rendered).replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>").replace(/__([^_\n]+)__/g, "<strong>$1</strong>").replace(/\*([^*\n]+)\*/g, "<em>$1</em>").replace(/~~([^~\n]+)~~/g, "<del>$1</del>");
      return rendered.replace(/\u0000(\d+)\u0000/g, (_, index) => segments[Number(index)] || "");
    };
    const lines = text.replace(/\r\n?/g, "\n").split("\n"), output = []; let i = 0;
    while (i < lines.length) {
      const line = lines[i]; if (!line.trim()) { i++; continue; }
      const fence = /^\s*(```+|~~~+)\s*([\w+-]*)/.exec(line);
      if (fence) { const code = [], marker = fence[1][0]; i++; while (i < lines.length && !new RegExp(`^\\s*${marker}{${fence[1].length},}\\s*$`).test(lines[i])) code.push(lines[i++]); if (i < lines.length) i++; output.push(`<pre><code>${esc(code.join("\n"))}</code></pre>`); continue; }
      const heading = /^(#{1,6})\s+(.+)$/.exec(line); if (heading) { output.push(`<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`); i++; continue; }
      if (/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line)) { output.push("<hr>"); i++; continue; }
      if (/^>\s?/.test(line)) { const quote = []; while (i < lines.length && /^>\s?/.test(lines[i])) quote.push(inline(lines[i++].replace(/^>\s?/, ""))); output.push(`<blockquote>${quote.join("<br>")}</blockquote>`); continue; }
      if (line.includes("|") && /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[i + 1] || "")) {
        const cells = (row) => row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => inline(cell.trim())); const header = cells(line), body = []; i += 2;
        while (i < lines.length && lines[i].includes("|") && lines[i].trim()) { const row = cells(lines[i++]); body.push(`<tr>${header.map((_, n) => `<td>${row[n] || ""}</td>`).join("")}</tr>`); }
        output.push(`<div class="ut-table-wrap"><table><thead><tr>${header.map((cell) => `<th>${cell}</th>`).join("")}</tr></thead><tbody>${body.join("")}</tbody></table></div>`); continue;
      }
      const matchList = /^\s*(?:([-+*])|\d+\.)\s+(.+)$/.exec(line);
      if (matchList) { const ordered = !matchList[1], items = []; while (i < lines.length) { const item = /^\s*(?:([-+*])|\d+\.)\s+(.+)$/.exec(lines[i]); if (!item || !item[1] !== ordered) break; const check = /^\[([ xX])\]\s+(.+)$/.exec(item[2]); items.push(`<li${check ? ' class="ut-checklist-item"' : ""}>${check ? `<input type="checkbox" disabled ${check[1].trim() ? "checked" : ""} aria-label="${check[1].trim() ? "Hoàn thành" : "Chưa hoàn thành"}">${inline(check[2])}` : inline(item[2])}</li>`); i++; } output.push(`<${ordered ? "ol" : "ul"}>${items.join("")}</${ordered ? "ol" : "ul"}>`); continue; }
      const paragraph = [inline(line)]; i++; while (i < lines.length && lines[i].trim() && !/^(?:#{1,6}\s|>|\s*(?:[-+*]|\d+\.)\s|\s*(?:```|~~~))/.test(lines[i])) paragraph.push(inline(lines[i++])); output.push(`<p>${paragraph.join("<br>")}</p>`);
    }
    return output.join("\n");
  }
  function paintMarkdown(root) { const source = value(root, "source"); root.querySelector("[data-ut-output]").innerHTML = markdownHTML(source); const count = root.querySelector("[data-ut-md-count]"); if (count) count.textContent = `${source.length.toLocaleString("vi-VN")} ký tự · ${source.trim() ? source.trim().split(/\s+/).length : 0} từ · bản nháp trong phiên`; }
  function paintAPI(root, tab = "body") {
    const response = runtime.apiResponse; if (!response) throw new Error("Gửi request trước để xem response.");
    const output = root.querySelector("[data-ut-output]"); output.textContent = tab === "headers" ? response.headers || "Không có header được CORS cho phép đọc." : tab === "raw" ? response.raw : `HTTP ${response.status} · ${response.ms} ms\n\n${response.body}`;
    root.querySelectorAll("[data-ut-api-tab]").forEach((button) => button.setAttribute?.("aria-pressed", String(button.dataset.utApiTab === tab)));
  }
  function parseTimestamp(source, format = "auto") {
    const text = String(source).trim(); if (!text) throw new Error("Nhập ngày giờ hoặc timestamp.");
    const numeric = /^[+-]?\d+(?:\.\d+)?$/.test(text);
    if (["seconds", "milliseconds"].includes(format) && !numeric) throw new Error("Timestamp phải là số.");
    const date = numeric && format !== "date" ? new Date(Number(text) * (format === "seconds" || format === "auto" && Math.abs(Number(text)) < 1e11 ? 1000 : 1)) : new Date(text);
    if (!Number.isFinite(date.getTime())) throw new Error("Thời gian không hợp lệ."); return date;
  }
  function compareLines(leftSource, rightSource) {
    const left = String(leftSource).split("\n"), right = String(rightSource).split("\n");
    if (left.length * right.length > 250000 || left.length + right.length > 2000) throw new Error("Bản so sánh quá lớn. Giới hạn 2.000 dòng và 250.000 cặp dòng.");
    const grid = Array.from({ length: left.length + 1 }, () => new Uint16Array(right.length + 1));
    for (let i = left.length - 1; i >= 0; i--) for (let j = right.length - 1; j >= 0; j--) grid[i][j] = left[i] === right[j] ? grid[i + 1][j + 1] + 1 : Math.max(grid[i + 1][j], grid[i][j + 1]);
    const output = []; let i = 0, j = 0;
    while (i < left.length || j < right.length) { if (i < left.length && j < right.length && left[i] === right[j]) { output.push(`  ${left[i++]}`); j++; } else if (j < right.length && (i === left.length || grid[i][j + 1] > grid[i + 1][j])) output.push(`+ ${right[j++]}`); else output.push(`- ${left[i++]}`); }
    return output.join("\n");
  }
  async function readBoundedResponse(response, limit = 1024 * 1024) {
    const declared = Number(response.headers?.get?.("content-length") || 0); if (declared > limit) throw new Error("Response vượt giới hạn 1 MB.");
    if (!response.body?.getReader) { const body = await response.text(); if (new TextEncoder().encode(body).length > limit) throw new Error("Response vượt giới hạn 1 MB."); return body; }
    const reader = response.body.getReader(), chunks = []; let length = 0;
    try { while (true) { const next = await reader.read(); if (next.done) break; length += next.value.byteLength; if (length > limit) { await reader.cancel(); throw new Error("Response vượt giới hạn 1 MB."); } chunks.push(next.value); } } finally { reader.releaseLock(); }
    const bytes = new Uint8Array(length); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; } return new TextDecoder().decode(bytes);
  }
  const CSV_LIMITS = Object.freeze({ bytes: 1048576, rows: 5000, columns: 100, cells: 100000, cellLength: 32768 });
  const CSV_DELIMITERS = new Set([",", ";", "\t", "|"]);
  function csvDelimiter(text, requested = "auto") {
    if (requested === "tab") return "\t";
    if (requested !== "auto") { if (!CSV_DELIMITERS.has(requested)) throw new Error("Dấu phân cách CSV không hỗ trợ."); return requested; }
    const counts = new Map([...CSV_DELIMITERS].map((delimiter) => [delimiter, []])); let quoted = false, line = new Map([...CSV_DELIMITERS].map((delimiter) => [delimiter, 0])), scannedRows = 0;
    for (let i = 0; i < Math.min(text.length, 65536); i++) {
      const char = text[i]; if (char === '"') { if (quoted && text[i + 1] === '"') i++; else quoted = !quoted; continue; }
      if (quoted) continue;
      if (counts.has(char)) line.set(char, line.get(char) + 1);
      if (char === "\n" || char === "\r" || i === text.length - 1) { for (const [delimiter, count] of line) counts.get(delimiter).push(count); line = new Map([...CSV_DELIMITERS].map((delimiter) => [delimiter, 0])); if (char === "\r" && text[i + 1] === "\n") i++; if (++scannedRows >= 10) break; }
    }
    if (scannedRows < 10 && [...line.values()].some((count) => count > 0)) for (const [delimiter, count] of line) counts.get(delimiter).push(count);
    let choice = ",", best = 0;
    for (const [delimiter, rows] of counts) { const positive = rows.filter((count) => count > 0); if (!positive.length) continue; const modes = new Map(); positive.forEach((count) => modes.set(count, (modes.get(count) || 0) + 1)); const [count, frequency] = [...modes].sort((a, b) => b[1] - a[1])[0]; const score = frequency * 100 + count - (rows.length - positive.length) * 10; if (score > best) { choice = delimiter; best = score; } }
    return choice;
  }
  function validateCSVRows(rows) {
    if (!Array.isArray(rows) || rows.length > CSV_LIMITS.rows) throw new Error("CSV tối đa 5.000 hàng."); let cells = 0;
    for (const row of rows) { if (!Array.isArray(row) || row.length > CSV_LIMITS.columns) throw new Error("CSV tối đa 100 cột mỗi hàng."); cells += row.length; if (cells > CSV_LIMITS.cells) throw new Error("CSV tối đa 100.000 ô."); for (const cell of row) if (typeof cell !== "string" || cell.length > CSV_LIMITS.cellLength || cell.includes("\u0000")) throw new Error("Ô CSV phải là văn bản, không có byte NUL và tối đa 32.768 ký tự."); }
  }
  function parseCSV(input, requested = "auto") {
    if (typeof input !== "string" || new TextEncoder().encode(input).length > CSV_LIMITS.bytes) throw new Error("CSV tối đa 1 MiB UTF-8.");
    const text = input.replace(/^\uFEFF/, ""), delimiter = csvDelimiter(text, requested), records = []; let row = [], cell = "", quoted = false, afterQuote = false, significant = false, count = 0;
    const error = (index, message) => { throw new Error(`CSV dòng ${text.slice(0, index).split(/\r\n|\r|\n/).length}: ${message}`); };
    const pushCell = () => { if (cell.length > CSV_LIMITS.cellLength || cell.includes("\u0000")) throw new Error("Ô CSV không hợp lệ hoặc vượt 32.768 ký tự."); row.push(cell); cell = ""; afterQuote = false; if (row.length > CSV_LIMITS.columns || ++count > CSV_LIMITS.cells) throw new Error("CSV vượt 100 cột hoặc 100.000 ô."); };
    const pushRow = () => { pushCell(); if (significant || row.length > 1 || row[0] !== "") { records.push(row); if (records.length > CSV_LIMITS.rows) throw new Error("CSV vượt 5.000 hàng."); } row = []; significant = false; };
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (quoted) { if (char === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else { quoted = false; afterQuote = true; } } else cell += char; if (cell.length > CSV_LIMITS.cellLength) throw new Error("Ô CSV vượt 32.768 ký tự."); continue; }
      if (char === delimiter) { significant = true; pushCell(); continue; }
      if (char === "\r" || char === "\n") { pushRow(); if (char === "\r" && text[i + 1] === "\n") i++; continue; }
      if (afterQuote) error(i, "Sau dấu đóng quote chỉ được là delimiter hoặc xuống dòng.");
      if (char === '"') { if (cell.length) error(i, "Quote phải nằm đầu ô; dùng hai quote để escape bên trong ô."); quoted = true; significant = true; }
      else { cell += char; significant = true; if (cell.length > CSV_LIMITS.cellLength) throw new Error("Ô CSV vượt 32.768 ký tự."); }
    }
    if (quoted) error(text.length, "Quote chưa đóng."); if (significant || row.length || cell.length || afterQuote) pushRow();
    validateCSVRows(records); return { rows: records, delimiter };
  }
  function csvToJSON(rows, shape = "records") {
    validateCSVRows(rows); if (shape === "arrays") return rows.map((row) => row.slice()); if (shape !== "records") throw new Error("Định dạng JSON không hỗ trợ."); if (!rows.length) return [];
    const headers = rows[0]; if (headers.some((header) => !header.trim()) || new Set(headers).size !== headers.length) throw new Error("Tên cột phải không trống và duy nhất để chuyển thành object. Chọn mảng hàng nếu cần giữ tên trùng.");
    return rows.slice(1).map((row, index) => { if (row.length !== headers.length) throw new Error(`Hàng ${index + 2} có ${row.length}/${headers.length} cột. Sửa CSV hoặc chọn mảng hàng; chưa chuyển đổi thiếu dữ liệu.`); const object = Object.create(null); headers.forEach((header, column) => { object[header] = row[column]; }); return object; });
  }
  function jsonToCSV(input) {
    if (typeof input !== "string" || new TextEncoder().encode(input).length > CSV_LIMITS.bytes) throw new Error("JSON tối đa 1 MiB UTF-8."); const data = JSON.parse(input);
    if (!Array.isArray(data) || data.length > CSV_LIMITS.rows) throw new Error("JSON cần là mảng object hoặc mảng hàng, tối đa 5.000 hàng.");
    const cell = (entry) => { if (entry === null) return ""; if (!["string", "number", "boolean"].includes(typeof entry) || typeof entry === "number" && !Number.isFinite(entry)) throw new Error("Chỉ chuyển giá trị chuỗi/số/boolean/null; object lồng nhau phải xử lý trước."); return String(entry); };
    if (!data.length) return { rows: [], hasHeader: false };
    let rows, hasHeader;
    if (Array.isArray(data[0])) { if (!data.every(Array.isArray)) throw new Error("Không trộn mảng hàng và object."); rows = data.map((row) => row.map(cell)); hasHeader = false; }
    else { if (!data.every((row) => row && typeof row === "object" && !Array.isArray(row))) throw new Error("Mỗi mục phải là object hoặc cùng dạng mảng hàng."); const keys = []; for (const record of data) { for (const key of Object.keys(record)) if (!keys.includes(key)) { keys.push(key); if (keys.length > CSV_LIMITS.columns) throw new Error("JSON vượt 100 cột."); } } if (!keys.length) throw new Error("Object không có tên cột."); rows = [keys, ...data.map((record) => keys.map((key) => Object.prototype.hasOwnProperty.call(record, key) ? cell(record[key]) : ""))]; hasHeader = true; }
    validateCSVRows(rows); return { rows, hasHeader };
  }
  function serializeCSV(rows, options = {}) {
    validateCSVRows(rows); const delimiter = options.delimiter === "tab" ? "\t" : options.delimiter || ","; if (!CSV_DELIMITERS.has(delimiter)) throw new Error("Dấu phân cách xuất không hỗ trợ.");
    const csv = rows.map((row) => row.map((original) => { let cell = original; const guarded = options.protectFormulas !== false && (/^\s*[=+\-@＝＋－＠]/u.test(cell) || /^[\t\r\n]/.test(cell)); if (guarded) cell = `'${cell}`; return guarded || cell.includes(delimiter) || /["\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell; }).join(delimiter)).join("\r\n");
    const output = `${options.bom ? "\uFEFF" : ""}${csv}`; if (new TextEncoder().encode(output).length > 2 * CSV_LIMITS.bytes) throw new Error("CSV xuất vượt 2 MiB; hãy chia nhỏ."); return output;
  }
  function readCSV(root) { const parsed = parseCSV(value(root, "csv-source"), value(root, "csv-delimiter") || "auto"); runtime.csvData = parsed; runtime.csvPage = 0; paintCSV(root); return parsed; }
  function paintCSV(root) {
    const parsed = runtime.csvData, target = root.querySelector("[data-ut-csv-table]"); if (!target || !parsed) return;
    const header = Boolean(root.querySelector('[name="csv-header"]')?.checked), columns = Math.max(0, ...parsed.rows.map((row) => row.length)), headings = header ? parsed.rows[0] || [] : Array.from({ length: columns }, (_, column) => `Cột ${column + 1}`), query = value(root, "csv-search").toLocaleLowerCase("vi");
    const entries = parsed.rows.slice(header ? 1 : 0).map((row, index) => ({ row, number: index + (header ? 2 : 1) })).filter((entry) => !query || entry.row.some((cell) => cell.toLocaleLowerCase("vi").includes(query)));
    const pages = Math.max(1, Math.ceil(entries.length / 50)); runtime.csvPage = Math.max(0, Math.min(runtime.csvPage, pages - 1)); const view = entries.slice(runtime.csvPage * 50, runtime.csvPage * 50 + 50), irregular = parsed.rows.some((row) => row.length !== (parsed.rows[0]?.length || 0));
    target.innerHTML = view.length ? `<table class="ut-data-table"><caption>CSV · ${entries.length} hàng khớp; vị trí hàng gồm cả header</caption><thead><tr><th scope="col">#</th>${Array.from({ length: columns }, (_, column) => `<th scope="col">${esc(headings[column] ?? `Cột ${column + 1}`)}</th>`).join("")}</tr></thead><tbody>${view.map((entry) => `<tr><th scope="row">${entry.number}</th>${Array.from({ length: columns }, (_, column) => `<td>${esc((entry.row[column] ?? "").slice(0, 1000))}${(entry.row[column]?.length || 0) > 1000 ? '<span class="ut-muted">… (ô rút gọn; xuất giữ đủ)</span>' : ""}</td>`).join("")}</tr>`).join("")}</tbody></table>` : '<p class="ut-empty">Không có hàng dữ liệu khớp. Nguồn giữ nguyên.</p>';
    const summary = root.querySelector("[data-ut-csv-summary]"); if (summary) summary.textContent = `${parsed.rows.length} hàng nguồn · ${columns} cột · ${parsed.delimiter === "\t" ? "Tab" : parsed.delimiter}${irregular ? " · có hàng khác số cột" : ""}`;
    const page = root.querySelector("[data-ut-csv-page]"); if (page) page.textContent = `Trang ${runtime.csvPage + 1}/${pages} · ${entries.length} hàng khớp · 50 hàng/trang`;
  }
  function csvJSONFromRoot(root, parsed) { const shape = value(root, "csv-json-shape") || "records"; if (shape === "records" && !root.querySelector('[name="csv-header"]')?.checked) throw new Error("Bật Hàng đầu là tên cột hoặc chọn mảng hàng."); return csvToJSON(parsed.rows, shape); }
  function regexWorkerTask(event) {
    const { pattern, flags, source, replacement, replace } = event.data;
    try {
      const expression = new RegExp(pattern, flags), matches = [], chunks = []; let count = 0, captured = 0, outputLength = 0, lastEnd = 0, limited = false, captureLimited = false;
      const append = (text) => { outputLength += text.length; if (outputLength > 2000000) throw new Error("Bản thay thế vượt 2 triệu ký tự; không trả kết quả thiếu."); chunks.push(text); };
      const snapshot = (value) => { if (value === undefined) return null; const remaining = Math.max(0, 200000 - captured), clipped = value.slice(0, Math.min(4000, remaining)); captured += clipped.length; if (clipped.length !== value.length) captureLimited = true; return clipped; };
      const substitute = (match) => {
        const tokens = /\$(\$|&|`|'|<[^>]+>|\d{1,2})/g; let position = 0, token;
        while ((token = tokens.exec(replacement))) {
          append(replacement.slice(position, token.index)); const code = token[1]; let text;
          if (code === "$" || code === "&" || code === "`" || code === "'") text = code === "$" ? "$" : code === "&" ? match[0] : code === "`" ? source.slice(0, match.index) : source.slice(match.index + match[0].length);
          else if (code.startsWith("<")) text = match.groups === undefined ? token[0] : match.groups[code.slice(1, -1)] ?? "";
          else { const group = Number(code); text = group > 0 && group < match.length ? match[group] ?? "" : code.length === 2 && Number(code[0]) > 0 && Number(code[0]) < match.length ? `${match[Number(code[0])] ?? ""}${code[1]}` : token[0]; }
          append(text); position = token.index + token[0].length;
        }
        append(replacement.slice(position));
      };
      let match;
      while ((match = expression.exec(source))) {
        if (++count > 1000) { limited = true; if (replace) throw new Error("Vượt 1.000 match; không tạo bản thay thế chưa đầy đủ. Thu hẹp pattern hoặc văn bản."); break; }
        const captures = Array.from(match).slice(1, 31).map(snapshot), groups = Object.create(null); for (const name of Object.keys(match.groups || {}).slice(0, 30)) groups[name] = snapshot(match.groups[name]);
        const indices = match.indices ? Array.from(match.indices).slice(0, 31).map((range) => range ? [...range] : null) : null;
        if (match.length - 1 > 30 || Object.keys(match.groups || {}).length > 30) captureLimited = true;
        matches.push({ value: snapshot(match[0]), index: match.index, end: match.index + match[0].length, captures, groupCount: match.length - 1, groups, indices });
        if (replace) { append(source.slice(lastEnd, match.index)); substitute(match); lastEnd = match.index + match[0].length; }
        if (!expression.global) break;
        if (match[0] === "") { const index = expression.lastIndex; expression.lastIndex = index + ((expression.unicode || expression.unicodeSets) && source.codePointAt(index) > 65535 ? 2 : 1); }
      }
      if (replace) append(source.slice(lastEnd));
      const result = { matches, count: matches.length, limited, captureLimited, output: replace ? chunks.join("") : null, replaced: Boolean(replace) };
      if (new TextEncoder().encode(JSON.stringify(result)).length > 4 * 1048576) throw new Error("Kết quả Regex vượt 4 MiB; thu hẹp nguồn hoặc pattern. Không trả dữ liệu thiếu.");
      postMessage({ result });
    } catch (error) { postMessage({ error: error.message }); }
  }
  const REGEX_WORKER_SOURCE = `onmessage = (${regexWorkerTask.toString()});`;
  function evaluateRegex(pattern, flags, source, replacement, replace) {
    if (!global.Worker) return Promise.reject(new Error("Trình duyệt không hỗ trợ Worker an toàn cho Regex."));
    if (pattern.length > 1000 || source.length > 100000 || replacement.length > 1000) return Promise.reject(new Error("Regex/thay thế tối đa 1.000 ký tự; văn bản tối đa 100.000 ký tự."));
    if (!/^[dgimsuvy]*$/.test(flags) || new Set(flags).size !== flags.length) return Promise.reject(new Error("Flags phải là d/g/i/m/s/u/v/y, không lặp. u và v không dùng đồng thời."));
    if (runtime.cancelWorker) return Promise.reject(new Error("Regex đang chạy. Hủy hoặc chờ trước khi chạy tác vụ mới."));
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(new Blob([REGEX_WORKER_SOURCE], { type: "text/javascript" })); let worker, timeout, ended = false;
      const done = (error, result) => { if (ended) return; ended = true; clearTimeout(timeout); worker?.terminate(); URL.revokeObjectURL(url); runtime.cancelWorker = null; error ? reject(error) : resolve(result); };
      try { worker = new global.Worker(url); } catch { done(new Error("Không tạo được Regex worker. Chính sách trình duyệt có thể đã chặn worker.")); return; }
      runtime.cancelWorker = () => done(new Error("Đã hủy Regex."));
      timeout = setTimeout(() => done(new Error("Regex quá chậm và đã tự dừng sau 1 giây.")), 1000);
      worker.onmessage = ({ data }) => done(data.error ? new Error(data.error) : null, data.result); worker.onerror = () => done(new Error("Regex worker không chạy được."));
      worker.postMessage({ pattern, flags, source, replacement, replace });
    });
  }
  function paintRegex(root) {
    const result = runtime.regexResult; if (!result) return;
    const pages = Math.max(1, Math.ceil(result.matches.length / 25)); runtime.regexPage = Math.max(0, Math.min(runtime.regexPage, pages - 1));
    const view = result.matches.slice(runtime.regexPage * 25, runtime.regexPage * 25 + 25), target = root.querySelector("[data-ut-regex-match-list]");
    if (target) target.innerHTML = view.length ? view.map((match, index) => `<details class="ut-regex-match" ${index === 0 ? "open" : ""}><summary>Match ${runtime.regexPage * 25 + index + 1} · [${match.index}, ${match.end}) · ${match.groupCount} nhóm</summary><pre>${esc(match.end === match.index ? "(match rỗng)" : match.value || "(giá trị rút gọn theo giới hạn)")}</pre><dl><dt>Capture groups</dt>${match.captures.map((capture, group) => `<dd><b>$${group + 1}</b> <code>${capture === null ? "(không tham gia)" : esc(capture)}</code>${match.indices?.[group + 1] ? ` <small>[${match.indices[group + 1].join(", ")})</small>` : ""}</dd>`).join("") || "<dd>Không có nhóm capture.</dd>"}<dt>Named groups</dt>${Object.entries(match.groups).map(([name, capture]) => `<dd><b>${esc(name)}</b> <code>${capture === null ? "(không tham gia)" : esc(capture)}</code></dd>`).join("") || "<dd>Không có named group.</dd>"}</dl></details>`).join("") : '<p class="ut-empty">Không có match.</p>';
    const summary = root.querySelector("[data-ut-regex-summary]"); if (summary) summary.textContent = `${result.count} match${result.limited ? " · giới hạn 1.000" : ""}${result.captureLimited ? " · nội dung nhóm rút gọn" : ""}`;
    const page = root.querySelector("[data-ut-regex-page]"); if (page) page.textContent = `Trang ${runtime.regexPage + 1}/${pages} · 25 match/trang · vị trí UTF-16`;
  }
  function clearRegexResult(root) { runtime.regexResult = null; runtime.regexPage = 0; const list = root.querySelector("[data-ut-regex-match-list]"), summary = root.querySelector("[data-ut-regex-summary]"), output = root.querySelector("[data-ut-output]"); if (list) list.innerHTML = '<p class="ut-empty">Đầu vào đã thay đổi. Chạy lại để xem đúng kết quả.</p>'; if (summary) summary.textContent = "Chưa chạy bản hiện tại"; if (output) output.textContent = "Đầu vào đã thay đổi. Chạy lại để tạo preview hoặc xuất đúng bản hiện tại."; }
  function paintRegexFlags(root) { const flags = value(root, "flags"); root.querySelectorAll("[data-ut-regex-flag]").forEach((button) => button.setAttribute?.("aria-pressed", String(flags.includes(button.dataset.utRegexFlag)))); }
  const HASH_LIMITS = Object.freeze({ textBytes: 2 * 1048576, fileBytes: 8 * 1048576 });
  const HASH_BYTES = Object.freeze({ "SHA-256": 32, "SHA-384": 48, "SHA-512": 64 });
  function digestEncoding(bytes, encoding) { if (!["hex", "base64", "base64url"].includes(encoding)) throw new Error("Encoding digest không hỗ trợ."); if (encoding === "hex") return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join(""); const base64 = btoa(String.fromCharCode(...bytes)); return encoding === "base64" ? base64 : base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  async function computeDigest(bytes, algorithm = "SHA-256", encoding = "hex", cryptoSource = global.crypto) {
    if (typeof cryptoSource?.subtle?.digest !== "function") throw new Error("Hash cần Web Crypto trong trình duyệt HTTPS hỗ trợ.");
    if (!Object.prototype.hasOwnProperty.call(HASH_BYTES, algorithm) || !["hex", "base64", "base64url"].includes(encoding)) throw new Error("Thuật toán/encoding digest không hỗ trợ.");
    if (!ArrayBuffer.isView(bytes) || !Number.isInteger(bytes.byteLength) || bytes.byteLength > HASH_LIMITS.fileBytes) throw new Error("Buffer hash không hợp lệ hoặc vượt 8 MiB.");
    const result = new Uint8Array(await cryptoSource.subtle.digest(algorithm, bytes)); if (result.byteLength !== HASH_BYTES[algorithm]) throw new Error("Web Crypto trả về độ dài digest không hợp lệ."); return digestEncoding(result, encoding);
  }
  function clearHashResult(root, message = "Đầu vào đã thay đổi. Tạo digest lại để xem bản hiện tại.") { runtime.hashResult = null; runtime.hashRevision++; const output = root.querySelector("[data-ut-output]"), summary = root.querySelector("[data-ut-hash-summary]"), compare = root.querySelector("[data-ut-hash-compare]"), status = root.querySelector("[data-ut-status]"); if (output) output.textContent = message; if (summary) summary.textContent = "Chưa tạo digest cho bản hiện tại."; if (compare) { compare.textContent = "Chưa đối chiếu."; delete compare.dataset.state; } if (status) { status.textContent = message; status.dataset.state = "idle"; } }
  function passwordConfig(input = {}) {
    const length = Number(input.length ?? 24), count = Number(input.count ?? 1); if (!Number.isInteger(length) || length < 12 || length > 128 || !Number.isInteger(count) || count < 1 || count > 20) throw new Error("Độ dài phải là số nguyên 12–128; số mật khẩu 1–20.");
    if (["uppercase", "lowercase", "numbers", "symbols", "excludeAmbiguous"].some((name) => input[name] !== undefined && typeof input[name] !== "boolean")) throw new Error("Tùy chọn nhóm ký tự phải là bật/tắt hợp lệ.");
    const classes = [["uppercase", "ABCDEFGHIJKLMNOPQRSTUVWXYZ"], ["lowercase", "abcdefghijklmnopqrstuvwxyz"], ["numbers", "0123456789"], ["symbols", "!@#$%&*+-_"]];
    const exclude = input.excludeAmbiguous !== false, groups = classes.filter(([name]) => input[name] !== false).map(([name, chars]) => ({ name, chars: exclude ? chars.replace(/[0OIl1]/g, "") : chars })); if (!groups.length) throw new Error("Chọn ít nhất một nhóm ký tự.");
    return { length, count, excludeAmbiguous: exclude, groups, alphabet: groups.map((group) => group.chars).join("") };
  }
  function secureRandomIndex(size, cryptoSource = global.crypto) {
    if (typeof cryptoSource?.getRandomValues !== "function") throw new Error("Trình duyệt chưa hỗ trợ nguồn ngẫu nhiên crypto. Không dùng Math.random thay thế.");
    if (!Number.isInteger(size) || size < 1 || size > 256) throw new Error("Alphabet mật khẩu không hợp lệ."); const maximum = Math.floor(256 / size) * size, draw = new Uint8Array(1);
    for (let attempt = 0; attempt < 1024; attempt++) { cryptoSource.getRandomValues(draw); if (draw[0] < maximum) return draw[0] % size; }
    throw new Error("Không nhận được giá trị crypto phù hợp sau giới hạn thử. Chưa tạo mật khẩu.");
  }
  function passwordEntropy(config) {
    const { length, alphabet, groups } = config; let combinations = 0;
    for (let mask = 0; mask < 2 ** groups.length; mask++) { let omitted = 0, parity = 0; groups.forEach((group, index) => { if (mask & (1 << index)) { omitted += group.chars.length; parity++; } }); combinations += (parity % 2 ? -1 : 1) * (alphabet.length - omitted) ** length; }
    return Math.log2(combinations);
  }
  function generatePasswordBatch(input = {}, cryptoSource = global.crypto) {
    const config = passwordConfig(input); if (typeof cryptoSource?.getRandomValues !== "function") throw new Error("Cần trình duyệt hỗ trợ crypto.getRandomValues để tạo mật khẩu."); const passwords = [];
    // Whole-string rejection keeps a uniform distribution over accepted strings,
    // unlike forcing one character per class before shuffling.
    for (let index = 0; index < config.count; index++) { let accepted = false; for (let attempt = 0; attempt < 4096; attempt++) { let password = ""; for (let i = 0; i < config.length; i++) password += config.alphabet[secureRandomIndex(config.alphabet.length, cryptoSource)]; if (config.groups.every((group) => [...password].some((char) => group.chars.includes(char)))) { passwords.push(password); accepted = true; break; } } if (!accepted) throw new Error("Không tạo được chuỗi có đủ nhóm trong giới hạn thử. Kết quả batch chưa được áp dụng."); }
    return { passwords, length: config.length, count: config.count, alphabetSize: config.alphabet.length, classNames: config.groups.map((group) => group.name), excludeAmbiguous: config.excludeAmbiguous, entropyBits: passwordEntropy(config) };
  }
  function paintPasswordVisibility(root) { const output = root.querySelector("[data-ut-output]"), toggle = root.querySelector('[data-ut-action="password-toggle"]'); if (output) output.textContent = runtime.passwords.length ? runtime.passwordsVisible ? runtime.passwords.join("\n") : "Mật khẩu đang ẩn. Bấm Hiện mật khẩu để xem; sao chép/xuất chỉ khi bạn yêu cầu." : "Chưa có kết quả."; if (toggle) { toggle.textContent = runtime.passwordsVisible ? "Ẩn mật khẩu" : "Hiện mật khẩu"; toggle.setAttribute?.("aria-pressed", String(runtime.passwordsVisible)); } }
  function clearPasswords(root) { runtime.passwords = []; runtime.passwordsVisible = false; paintPasswordVisibility(root); const summary = root.querySelector("[data-ut-password-summary]"), list = root.querySelector("[data-ut-password-copy-list]"), status = root.querySelector("[data-ut-status]"); if (summary) summary.textContent = "Chưa tạo mật khẩu cho cấu hình hiện tại."; if (list) list.innerHTML = ""; if (status) { status.textContent = "Chưa có mật khẩu cho cấu hình hiện tại."; status.dataset.state = "idle"; } }
  const PHRASES = { welcome: { vi: "Chào mừng", en: "Welcome" }, save: { vi: "Lưu dữ liệu", en: "Save data" }, empty: { vi: "Chưa có dữ liệu", en: "No data yet" }, error: { vi: "Không thể hoàn thành", en: "Unable to complete" }, ready: { vi: "Sẵn sàng", en: "Ready" } };
  let qrLibrary = null;
  function loadQRDecoder() {
    if (typeof global.jsQR === "function") return Promise.resolve(global.jsQR);
    if (!qrLibrary) qrLibrary = new Promise((resolve, reject) => {
      const url = new URL("/vendor/jsqr.js?v=1", location.href).href;
      let script;
      const fail = message => {
        clearTimeout(timeout);
        script?.remove();
        reject(new Error(message));
      };
      const ready = decode => {
        if (typeof decode !== "function") { fail("Thư viện QR không khởi tạo được."); return; }
        clearTimeout(timeout);
        resolve(decode);
      };
      const unavailable = () => fail("Không tải được thư viện QR cục bộ. Kiểm tra kết nối rồi thử lại.");
      const timeout = setTimeout(unavailable, 12000);
      // Monaco's AMD loader takes precedence over the global jsQR export.
      if (global.define?.amd && typeof global.require === "function") {
        global.require([url], ready, unavailable);
      } else {
        script = document.createElement("script");
        script.src = url;
        script.async = true;
        script.onload = () => ready(global.jsQR);
        script.onerror = unavailable;
        document.head.append(script);
      }
    }).catch(error => { qrLibrary = null; throw error; });
    return qrLibrary;
  }
  async function decodeQRFrame(image, width, height) {
    if (width > 8192 || height > 8192 || width * height > 16000000) throw new Error("Ảnh quá lớn. Giới hạn 16 megapixel và 8.192 pixel mỗi cạnh.");
    if (typeof global.BarcodeDetector === "function") {
      try {
        const codes = await new global.BarcodeDetector({ formats: ["qr_code"] }).detect(image);
        if (codes.length) return codes.map((code) => code.rawValue).join("\n");
      } catch { /* Some browsers expose the constructor without QR support. */ }
    }
    const decode = await loadQRDecoder();
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    try {
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Canvas đọc ảnh không khả dụng.");
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, width, height);
      return decode(pixels.data, width, height, { inversionAttempts: "attemptBoth" })?.data ?? null;
    } finally { canvas.width = 0; canvas.height = 0; }
  }
  async function scanQR(file) {
    if (!file || file.size > 10 * 1024 * 1024 || !/^image\/(png|jpeg|webp|gif|bmp)$/.test(file.type)) throw new Error("Chọn ảnh PNG/JPEG/WebP/GIF/BMP tối đa 10 MB.");
    if (typeof global.createImageBitmap !== "function") throw new Error("Trình duyệt hiện tại chưa hỗ trợ đọc ảnh.");
    const bitmap = await global.createImageBitmap(file).catch(() => { throw new Error("Không mở được ảnh này. Hãy chọn tệp ảnh khác."); });
    try { return await decodeQRFrame(bitmap, bitmap.width, bitmap.height); }
    finally { bitmap.close(); }
  }
  let qrSession = null;
  function stopQR(root) {
    const session = qrSession;
    if (session?.root !== root) return;
    qrSession = null;
    for (const track of session.stream?.getTracks() || []) track.stop();
    session.video.srcObject = null;
    root.querySelector("[data-ut-qr-camera]").hidden = true;
    const open = root.querySelector('[data-ut-action="qr-camera-start"]');
    open.hidden = false;
    open.disabled = false;
  }
  async function startQR(root) {
    if (qrSession?.root === root) return;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera không khả dụng trên trình duyệt này. Hãy chọn ảnh QR ở bên dưới.");
    const video = root.querySelector("[data-ut-qr-video]");
    const panel = root.querySelector("[data-ut-qr-camera]");
    const open = root.querySelector('[data-ut-action="qr-camera-start"]');
    const capture = root.querySelector('[data-ut-action="qr-camera-capture"]');
    const session = { root, video, stream: null };
    qrSession = session;
    open.hidden = true;
    panel.hidden = false;
    capture.disabled = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      if (qrSession !== session || document.hidden || accountScope() !== runtime.scope) {
        for (const track of stream.getTracks()) track.stop();
        if (qrSession === session) stopQR(root);
        return;
      }
      session.stream = stream;
      video.srcObject = stream;
      await video.play();
      if (qrSession === session) capture.disabled = false;
    } catch (error) {
      if (qrSession !== session) return;
      stopQR(root);
      const hint = error?.name === "NotAllowedError" || error?.name === "SecurityError" ? "Quyền truy cập camera chưa được cấp." : error?.name === "NotFoundError" ? "Không tìm thấy camera." : "Không mở được camera.";
      throw new Error(`${hint} Hãy chọn ảnh QR ở bên dưới.`);
    }
  }

  function activeGuard(root, generation) { guardScope(); if (runtime.root !== root || runtime.generation !== generation) throw new Error("Công cụ đã đóng; không lưu kết quả tác vụ cũ."); }

  async function runAction(root, tool, action) {
    guardScope(); const generation = runtime.generation;
    if (action?.startsWith("csv-") && !["csv-page-prev", "csv-page-next"].includes(action)) runtime.csvRevision++;
    if (action === "copy-output") { if (!navigator.clipboard?.writeText) throw new Error("Clipboard cần HTTPS và hỗ trợ trình duyệt."); const output = root.querySelector("[data-ut-output]"); if (!output || output.textContent === "Chưa có kết quả.") throw new Error("Chưa có kết quả để sao chép."); await navigator.clipboard.writeText(output.textContent || ""); return; }
    if (action === "export-output") { download(`${tool.id}.txt`, root.querySelector("[data-ut-output]")?.textContent || ""); return; }
    if (action === "cancel") { runtime.controller?.abort(); runtime.cancelWorker?.(); setOutput(root, "Đã hủy tác vụ.", "error"); return; }
    if (["format-json", "minify-json", "validate-json", "json-tree", "export-json"].includes(action)) {
      if (action === "json-tree") paintJSON(root);
      else {
        const parsed = parseToolJSON(value(root, "source"));
        const type = jsonType(parsed);
        if (action === "export-json") download("data.json", stringifyToolJSON(parsed, 2), "application/json");
        else if (action === "validate-json") setOutput(root, `JSON hợp lệ · ${["object", "array"].includes(type) ? `${Object.keys(parsed).length} mục cấp đầu` : `giá trị ${type}`}`);
        else setOutput(root, stringifyToolJSON(parsed, action === "minify-json" ? undefined : 2));
      }
    }
    else if (action === "json-expand" || action === "json-collapse") { paintJSON(root); root.querySelectorAll(".ut-json-tree details").forEach((node) => { node.open = action === "json-expand"; }); }
    else if (action === "render-markdown") paintMarkdown(root);
    else if (action === "export-markdown" || action === "export-markdown-html") { const filename = (value(root, "filename") || "document").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").replace(/\.(?:md|html)$/i, ""); if (action === "export-markdown") download(`${filename}.md`, value(root, "source"), "text/markdown;charset=utf-8"); else download(`${filename}.html`, `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'none'; base-uri 'none'; form-action 'none'"><title>${esc(filename)}</title><style>body{max-width:850px;margin:32px auto;padding:20px;font:17px/1.7 system-ui;overflow-wrap:anywhere}pre,code{background:#edf0f5;padding:4px;border-radius:5px}pre{padding:16px;white-space:pre-wrap}table{border-collapse:collapse}td,th{border:1px solid #bcc6d5;padding:8px}blockquote{border-left:4px solid #7284bb;padding-left:15px}a{color:#2453aa}</style></head><body>${markdownHTML(value(root, "source"))}</body></html>`, "text/html;charset=utf-8"); }
    else if (action === "note-preview") { const target = root.querySelector("[data-ut-note-preview]"); target.innerHTML = markdownHTML(value(root, "meta")); target.hidden = false; }
    else if (action === "note-export") download(`${(value(root, "title") || "note").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")}.md`, value(root, "meta"), "text/markdown;charset=utf-8");
    else if (action === "number-code") setOutput(root, value(root, "source").split("\n").map((line, i) => `${String(i + 1).padStart(4)} │ ${line}`).join("\n"));
    else if (action === "export-code") download((value(root, "filename") || "code.txt").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_"), value(root, "source"));
    else if (action === "base64-encode") { const encoded = btoa(unescape(encodeURIComponent(value(root, "source")))); setOutput(root, root.querySelector('[name="base64-url"]')?.checked ? encoded.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : encoded); }
    else if (action === "base64-decode") setOutput(root, decodeURIComponent(escape(atob(value(root, "source").replace(/-/g, "+").replace(/_/g, "/")))));
    else if (action === "text-stats") { const text = value(root, "source"); setOutput(root, `Ký tự: ${text.length}\nTừ: ${text.trim() ? text.trim().split(/\s+/).length : 0}\nDòng: ${text.split("\n").length}`); }
    else if (action === "slugify") setOutput(root, value(root, "source").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
    else if (action === "url-encode") setOutput(root, encodeURIComponent(value(root, "source")));
    else if (action === "url-decode") setOutput(root, decodeURIComponent(value(root, "source")));
    else if (action === "html-escape") setOutput(root, esc(value(root, "source")));
    else if (action === "csv-preview") { const parsed = readCSV(root); setOutput(root, `Đã đọc ${parsed.rows.length} hàng thật. Không lưu nội dung hoặc gửi mạng. Dùng tìm kiếm để lọc bảng; xuất giữ tất cả hàng.`); }
    else if (action === "csv-format") { const parsed = readCSV(root), formatted = serializeCSV(parsed.rows, { delimiter: parsed.delimiter, protectFormulas: false }); parseCSV(formatted, parsed.delimiter); root.querySelector('[name="csv-source"]').value = formatted; root.querySelector('[name="csv-delimiter"]').value = parsed.delimiter === "\t" ? "tab" : parsed.delimiter; readCSV(root); setOutput(root, "Đã chuẩn hóa delimiter/quote và xuống dòng CRLF giữa các hàng nguồn. Không đổi giá trị ô; bảo vệ công thức chỉ áp dụng lúc xuất CSV."); }
    else if (action === "csv-to-json" || action === "csv-export-json") { const parsed = readCSV(root), data = JSON.stringify(csvJSONFromRoot(root, parsed), null, 2); if (new TextEncoder().encode(data).length > 2 * CSV_LIMITS.bytes) throw new Error("JSON xuất vượt 2 MiB; chia nhỏ dữ liệu."); if (action === "csv-to-json") { root.querySelector('[name="csv-json"]').value = data; setOutput(root, data); } else download(`${(value(root, "csv-filename") || "data").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")}.json`, data, "application/json;charset=utf-8"); }
    else if (action === "csv-from-json") { const parsed = jsonToCSV(value(root, "csv-json")), delimiter = value(root, "csv-delimiter") === "auto" ? "," : csvDelimiter("", value(root, "csv-delimiter")); const csv = serializeCSV(parsed.rows, { delimiter, protectFormulas: false }); parseCSV(csv, delimiter); root.querySelector('[name="csv-source"]').value = csv; root.querySelector('[name="csv-delimiter"]').value = delimiter === "\t" ? "tab" : delimiter; root.querySelector('[name="csv-header"]').checked = parsed.hasHeader; readCSV(root); setOutput(root, "Đã chuyển JSON thành CSV nguồn. Số/boolean/null được biểu diễn dạng text; null và key vắng thành ô trống. Nguồn không bị bảo vệ công thức trước khi bạn xuất."); }
    else if (action === "csv-export") { const parsed = readCSV(root), protectedExport = root.querySelector('[name="csv-safe-formulas"]')?.checked !== false; if (!protectedExport && !root.querySelector('[name="csv-unsafe-consent"]')?.checked) throw new Error("Xác nhận rủi ro trước khi xuất CSV không bảo vệ công thức."); const csv = serializeCSV(parsed.rows, { delimiter: parsed.delimiter, protectFormulas: protectedExport, bom: Boolean(root.querySelector('[name="csv-bom"]')?.checked) }); download(`${(value(root, "csv-filename") || "data").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")}.${parsed.delimiter === "\t" ? "tsv" : "csv"}`, csv, parsed.delimiter === "\t" ? "text/tab-separated-values;charset=utf-8" : "text/csv;charset=utf-8"); if (!protectedExport) root.querySelector('[name="csv-unsafe-consent"]').checked = false; setOutput(root, `Đã tạo tệp gồm ${parsed.rows.length} hàng ${protectedExport ? "có bảo vệ công thức dạng text" : "không bảo vệ công thức"}. Bộ lọc bảng không làm mất hàng xuất.`); }
    else if (action === "csv-import") {
      const file = root.querySelector('[name="csv-file"]')?.files?.[0], encoding = value(root, "csv-encoding") || "utf-8", revision = runtime.csvRevision, names = ["csv-source", "csv-json", "csv-delimiter", "csv-encoding"], snapshot = names.map((name) => value(root, name)), header = root.querySelector('[name="csv-header"]')?.checked;
      if (!file) throw new Error("Chọn tệp trước khi đọc.");
      if (!Number.isInteger(file.size) || file.size < 0 || file.size > CSV_LIMITS.bytes || !/\.(?:csv|tsv|txt|json)$/i.test(file.name)) throw new Error("Chỉ đọc CSV/TSV/TXT/JSON tối đa 1 MiB.");
      if (typeof file.arrayBuffer !== "function" || typeof TextDecoder !== "function") throw new Error("Trình duyệt chưa hỗ trợ đọc/giải mã tệp cục bộ. Bạn có thể dán CSV/JSON trực tiếp.");
      if (!["utf-8", "utf-16le", "windows-1252"].includes(encoding)) throw new Error("Encoding không hỗ trợ.");
      const buffer = await file.arrayBuffer(); activeGuard(root, generation);
      if (runtime.csvRevision !== revision || root.querySelector('[name="csv-file"]')?.files?.[0] !== file || root.querySelector('[name="csv-header"]')?.checked !== header || names.some((name, index) => value(root, name) !== snapshot[index])) throw new Error("Đã hủy áp dụng tệp vì nguồn/thao tác đã thay đổi. Bản hiện tại giữ nguyên.");
      if (Object.prototype.toString.call(buffer) !== "[object ArrayBuffer]" || buffer.byteLength > CSV_LIMITS.bytes || buffer.byteLength !== file.size) throw new Error("Buffer tệp không hợp lệ hoặc vượt 1 MiB.");
      let text; try { text = new TextDecoder(encoding, { fatal: true }).decode(buffer); } catch { throw new Error("Không giải mã được tệp bằng encoding đã chọn. Nguồn hiện tại giữ nguyên."); }
      if (/\.json$/i.test(file.name)) { const json = text, parsed = jsonToCSV(json); text = serializeCSV(parsed.rows, { protectFormulas: false }); parseCSV(text, ","); root.querySelector('[name="csv-delimiter"]').value = ","; root.querySelector('[name="csv-header"]').checked = parsed.hasHeader; root.querySelector('[name="csv-json"]').value = json; }
      else parseCSV(text, /\.tsv$/i.test(file.name) ? "tab" : snapshot[2] || "auto");
      root.querySelector('[name="csv-source"]').value = text; if (/\.tsv$/i.test(file.name)) root.querySelector('[name="csv-delimiter"]').value = "tab"; readCSV(root); setOutput(root, `Đã đọc ${file.name} bằng ${encoding}. Tệp không được tải lên hoặc lưu vào lịch sử.`);
    }
    else if (action === "csv-clear") { for (const name of ["csv-source", "csv-json", "csv-search", "csv-file"]) { const input = root.querySelector(`[name="${name}"]`); if (input) input.value = ""; } runtime.csvData = null; runtime.csvPage = 0; root.querySelector("[data-ut-csv-table]").innerHTML = '<p class="ut-empty">Đã xóa dữ liệu phiên.</p>'; root.querySelector("[data-ut-csv-summary]").textContent = "Chưa đọc bảng"; root.querySelector("[data-ut-csv-page]").textContent = "50 hàng / trang"; setOutput(root, "Đã xóa nguồn và kết quả CSV/JSON của phiên này."); }
    else if (action === "csv-page-prev" || action === "csv-page-next") { if (!runtime.csvData) readCSV(root); runtime.csvPage += action === "csv-page-prev" ? -1 : 1; paintCSV(root); }
    else if (action === "regex-run" || action === "regex-replace") { const fields = ["pattern", "flags", "source", "replacement"], snapshot = fields.map((name) => value(root, name)); const output = await evaluateRegex(...snapshot, action === "regex-replace"); activeGuard(root, generation); if (fields.some((name, index) => value(root, name) !== snapshot[index])) throw new Error("Đầu vào đã thay đổi trong lúc chạy. Chạy lại để xem đúng bản hiện tại."); runtime.regexResult = output; runtime.regexPage = 0; paintRegex(root); setOutput(root, output.replaced ? output.output : `${output.count} match${output.limited ? " · Đã giới hạn 1.000 match; đây không phải toàn bộ kết quả." : ""}\nXem match và capture groups phía trên. Vị trí [bắt đầu, kết thúc) tính theo UTF-16.${output.captureLimited ? "\nGiá trị/nhóm quá lớn được rút gọn chỉ trong bảng/export match; bản thay thế vẫn dùng dữ liệu gốc đầy đủ." : ""}`); }
    else if (action === "regex-page-prev" || action === "regex-page-next") { if (!runtime.regexResult) throw new Error("Chạy Regex trước khi chuyển trang."); runtime.regexPage += action === "regex-page-prev" ? -1 : 1; paintRegex(root); }
    else if (action === "regex-copy-replacement") { if (!runtime.regexResult?.replaced) throw new Error("Chạy Xem bản thay thế trước khi sao chép."); if (!navigator.clipboard?.writeText) throw new Error("Clipboard cần HTTPS và hỗ trợ trình duyệt."); await navigator.clipboard.writeText(runtime.regexResult.output); }
    else if (action === "regex-export") { if (!runtime.regexResult) throw new Error("Chạy Regex trước khi xuất kết quả."); download("regex-results.json", JSON.stringify({ version: 1, positions: "UTF-16", ...runtime.regexResult }, null, 2), "application/json;charset=utf-8"); }
    else if (action === "compare") setOutput(root, compareLines(value(root, "left"), value(root, "right")));
    else if (action === "terminal-clear") setOutput(root, "");
    else if (action === "terminal-run") { const command = value(root, "command").trim(), [name, ...args] = command.split(/\s+/); const history = rows("terminal"); if (name === "clear") { setOutput(root, ""); return; } saveRows("terminal", [{ id: uid(), command: name === "echo" ? "echo [nội dung không lưu]" : command.slice(0, 300), at: new Date().toISOString() }, ...history]); const result = name === "help" ? "help · clear · echo · date · whoami · pwd · ls tools · history" : name === "echo" ? args.join(" ") : name === "date" ? new Date().toString() : name === "whoami" ? "HH browser user" : name === "pwd" ? "/hh-platform/local-sandbox" : name === "ls" && args[0] === "tools" ? manifests.map((item) => item.id).join("\n") : name === "history" ? rows("terminal").map((item) => item.command).join("\n") : `Lệnh “${name}” không nằm trong sandbox. Gõ help.`; setOutput(root, `$ ${command}\n${result}`); }
    else if (action === "git-search") { const query = value(root, "query").toLowerCase(); setOutput(root, gitCommands.filter((row) => !query || row.join(" ").toLowerCase().includes(query)).map(([tag, command, description]) => `${tag.toUpperCase()}\n${command}\n${description}`).join("\n\n") || "Không tìm thấy tình huống."); }
    else if (action === "api-run") {
      runtime.controller?.abort(); runtime.controller = new AbortController(); const url = validPublicURL(value(root, "url"));
      const controller = runtime.controller, paramsText = value(root, "query-params") || "{}"; if (paramsText.length > 10000 || value(root, "headers").length > 16000) throw new Error("Query tối đa 10.000 ký tự; headers tối đa 16.000 ký tự.");
      const params = JSON.parse(paramsText); if (!params || Array.isArray(params) || typeof params !== "object" || Object.keys(params).length > 100 || Object.values(params).some((entry) => !["string", "number", "boolean"].includes(typeof entry))) throw new Error("Query phải là object JSON, tối đa 100 giá trị chuỗi/số/boolean.");
      const requestURL = new URL(url); Object.entries(params).forEach(([name, entry]) => requestURL.searchParams.set(name, String(entry)));
      const headers = JSON.parse(value(root, "headers") || "{}"); if (!headers || Array.isArray(headers) || typeof headers !== "object" || Object.values(headers).some((entry) => typeof entry !== "string")) throw new Error("Headers phải là object JSON với giá trị chuỗi.");
      if (Object.keys(headers).some((name) => /^(cookie|host|origin|referer|content-length|set-cookie)$/i.test(name))) throw new Error("Header này do trình duyệt quản lý và không thể đặt thủ công.");
      const method = value(root, "method"); if (!["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"].includes(method)) throw new Error("HTTP method không hợp lệ.");
      const body = value(root, "body"); if (new TextEncoder().encode(body).length > 1048576) throw new Error("Request body vượt giới hạn 1 MB.");
      const seconds = Number(value(root, "api-timeout") || 20); if (!Number.isFinite(seconds) || seconds < 1 || seconds > 60) throw new Error("Timeout từ 1 đến 60 giây.");
      const started = performance.now(); let response, timedOut = false; const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, seconds * 1000);
      try {
        try { response = await fetch(requestURL.href, { method, headers, credentials: "omit", redirect: "error", body: method === "GET" || method === "HEAD" ? undefined : body, signal: controller.signal }); } catch (error) { if (error.name === "AbortError") throw new Error(timedOut ? `Request quá ${seconds} giây và đã dừng.` : "Đã hủy tác vụ."); throw new Error("Không kết nối được: kiểm tra mạng, CORS, HTTPS và redirect. Công cụ không sử dụng proxy để vượt CORS."); }
        const text = await readBoundedResponse(response); activeGuard(root, generation); if (controller.signal.aborted || runtime.controller !== controller) throw new Error("Request đã dừng hoặc được thay thế."); let content = text; try { content = JSON.stringify(JSON.parse(text), null, 2); } catch {}
        runtime.apiResponse = { status: response.status, ms: Math.round(performance.now() - started), bytes: new TextEncoder().encode(text).length, headers: [...response.headers].map(([k, v]) => `${k}: ${SENSITIVE.test(k) ? "[đã ẩn]" : v}`).join("\n"), raw: text, body: content };
        paintAPI(root); const summary = root.querySelector("[data-ut-api-summary]"); if (summary) summary.textContent = `HTTP ${response.status} · ${runtime.apiResponse.ms} ms · ${runtime.apiResponse.bytes.toLocaleString("vi-VN")} byte`; const status = root.querySelector("[data-ut-status]"); status.dataset.state = response.ok ? "success" : "error"; status.textContent = response.ok ? "Đã nhận response thật." : `Server trả HTTP ${response.status}.`;
      } finally { clearTimeout(timeout); }
    }
    else if (action === "github-load") { const owner = value(root, "owner"), repo = value(root, "repo"); if (!/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(repo)) throw new Error("Owner/repository không hợp lệ."); runtime.controller?.abort(); runtime.controller = new AbortController(); const response = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, { signal: runtime.controller.signal, credentials: "omit", headers: { Accept: "application/vnd.github+json" } }); const data = JSON.parse(await readBoundedResponse(response)); activeGuard(root, generation); if (!response.ok) throw new Error(data.message || `HTTP ${response.status}`); setOutput(root, `${data.full_name}\n${data.description || "Không có mô tả"}\nStars: ${data.stargazers_count}\nForks: ${data.forks_count}\nIssues: ${data.open_issues_count}\nLanguage: ${data.language || "N/A"}\nUpdated: ${data.updated_at}\nLicense: ${data.license?.spdx_id || "Chưa xác định"}\nArchived: ${data.archived ? "Có" : "Không"}\n${data.html_url || ""}`); }
    else if (action === "runtime-add") { const message = value(root, "log-message").trim(); if (!message) throw new Error("Nhập nội dung log."); runtime.logs.unshift({ at: new Date().toISOString(), message: message.slice(0, 500), kind: "manual" }); runtime.logs = runtime.logs.slice(0, 100); await runAction(root, tool, "runtime-refresh"); }
    else if (action === "runtime-refresh") { const logs = tool.id === "error-monitor" ? runtime.logs.filter((item) => item.kind !== "manual") : runtime.logs; setOutput(root, logs.length ? logs.map((item) => `${item.at} [${item.kind}] ${item.message}`).join("\n") : "Chưa có log/lỗi trong phiên công cụ này."); }
    else if (action === "runtime-clear") { runtime.logs = []; setOutput(root, "Đã xóa log của phiên công cụ; log website không thay đổi."); }
    else if (action === "uuid-generate") { if (!global.crypto?.randomUUID) throw new Error("UUID cần crypto.randomUUID trên HTTPS."); const count = Math.max(1, Math.min(100, Math.floor(Number(value(root, "count"))) || 1)); setOutput(root, Array.from({ length: count }, () => crypto.randomUUID()).join("\n")); }
    else if (action === "hash-run") {
      if (typeof global.crypto?.subtle?.digest !== "function") throw new Error("Hash cần Web Crypto trong trình duyệt HTTPS hỗ trợ."); if (runtime.hashOperation) throw new Error("Một tác vụ hash chưa kết thúc. Chờ tác vụ trước giải phóng buffer; không tạo nhiều tác vụ chồng nhau.");
      const algorithm = value(root, "algorithm"), encoding = value(root, "encoding"), kind = value(root, "hash-source") || "text", sourceText = value(root, "source"), file = root.querySelector('[name="hash-file"]')?.files?.[0];
      if (!["text", "file"].includes(kind) || !Object.prototype.hasOwnProperty.call(HASH_BYTES, algorithm) || !["hex", "base64", "base64url"].includes(encoding)) throw new Error("Nguồn/thuật toán/encoding hash không hợp lệ.");
      clearHashResult(root, "Đang xử lý dữ liệu cục bộ. Không có tiến độ phần trăm mô phỏng."); root.querySelector("[data-ut-status]").dataset.state = "running"; const operation = { revision: runtime.hashRevision }; runtime.hashOperation = operation; let bytes;
      try {
        if (kind === "file") { if (!file || typeof file.arrayBuffer !== "function") throw new Error("Chọn tệp trong trình duyệt hỗ trợ File.arrayBuffer trước khi băm."); if (!Number.isInteger(file.size) || file.size < 0 || file.size > HASH_LIMITS.fileBytes) throw new Error("Tệp hash tối đa 8 MiB; không đọc tệp vượt giới hạn."); const buffer = await file.arrayBuffer(); activeGuard(root, generation); if (runtime.hashRevision !== operation.revision) return; if (Object.prototype.toString.call(buffer) !== "[object ArrayBuffer]" || buffer.byteLength > HASH_LIMITS.fileBytes || buffer.byteLength !== file.size) throw new Error("Buffer tệp không hợp lệ hoặc vượt giới hạn."); bytes = new Uint8Array(buffer); }
        else { if (sourceText.length > HASH_LIMITS.textBytes) throw new Error("Văn bản hash tối đa 2 MiB UTF-8."); bytes = new TextEncoder().encode(sourceText); if (bytes.byteLength > HASH_LIMITS.textBytes) throw new Error("Văn bản hash vượt 2 MiB UTF-8. Ký tự Unicode có thể dùng nhiều byte."); }
        const digest = await computeDigest(bytes, algorithm, encoding); activeGuard(root, generation); if (runtime.hashRevision !== operation.revision) return;
        if (value(root, "algorithm") !== algorithm || value(root, "encoding") !== encoding || (value(root, "hash-source") || "text") !== kind || (kind === "text" ? value(root, "source") !== sourceText : root.querySelector('[name="hash-file"]')?.files?.[0] !== file)) throw new Error("Nguồn hash đã thay đổi. Tạo digest lại cho bản hiện tại.");
        runtime.hashResult = { digest, algorithm, encoding, bytes: bytes.byteLength, inputKind: kind }; setOutput(root, digest); const summary = root.querySelector("[data-ut-hash-summary]"); if (summary) summary.textContent = `${algorithm} · ${encoding} · ${bytes.byteLength.toLocaleString("vi-VN")} byte ${kind === "file" ? "tệp" : "UTF-8"} · xử lý trên thiết bị`;
      } finally { bytes?.fill(0); if (runtime.hashOperation === operation) runtime.hashOperation = null; }
    }
    else if (action === "hash-cancel") { if (!runtime.hashOperation) throw new Error("Không có tác vụ hash đang chờ."); clearHashResult(root, "Đã hủy áp dụng kết quả hash. Web Crypto có thể vẫn hoàn tất tác vụ bên trong; chờ trước khi băm tiếp."); const status = root.querySelector("[data-ut-status]"); status.dataset.state = "idle"; status.textContent = "Đã hủy chờ kết quả · chưa thể abort SubtleCrypto."; }
    else if (action === "hash-clear") { clearHashResult(root, "Đã xóa nguồn và digest khỏi phiên công cụ."); for (const name of ["source", "hash-file", "hash-expected"]) { const input = root.querySelector(`[name="${name}"]`); if (input) input.value = ""; } }
    else if (action === "hash-copy" || action === "hash-export") { if (!runtime.hashResult) throw new Error("Tạo digest cho nguồn hiện tại trước."); if (action === "hash-copy") { if (!navigator.clipboard?.writeText) throw new Error("Clipboard cần HTTPS và hỗ trợ trình duyệt."); await navigator.clipboard.writeText(runtime.hashResult.digest); } else download("hh-hash-result.json", JSON.stringify({ version: 1, ...runtime.hashResult }, null, 2), "application/json;charset=utf-8"); }
    else if (action === "hash-compare") {
      const result = runtime.hashResult; if (!result) throw new Error("Tạo digest cho nguồn hiện tại trước khi đối chiếu.");
      const expected = value(root, "hash-expected").trim(), compare = root.querySelector("[data-ut-hash-compare]"), status = root.querySelector("[data-ut-status]");
      if (!expected || expected.length !== result.digest.length || !(result.encoding === "hex" ? /^[a-f0-9]+$/i : result.encoding === "base64" ? /^[A-Za-z0-9+/]+={0,2}$/ : /^[A-Za-z0-9_-]+$/).test(expected)) {
        compare.textContent = "Digest mong đợi không đúng độ dài/encoding của kết quả hiện tại."; compare.dataset.state = "error"; status.textContent = compare.textContent; status.dataset.state = "error"; return;
      }
      const matches = result.encoding === "hex" ? expected.toLowerCase() === result.digest : expected === result.digest;
      compare.textContent = matches ? "Checksum khớp chính xác. Đây không phải xác minh nguồn gốc hoặc chữ ký tệp." : "Checksum không khớp. Kiểm tra lại tệp, encoding và thuật toán."; compare.dataset.state = matches ? "success" : "error"; status.textContent = matches ? "Checksum khớp." : "Checksum không khớp."; status.dataset.state = matches ? "success" : "error";
    }
    else if (action === "timestamp-now") { root.querySelector('[name="source"]').value = String(Math.floor(Date.now() / 1000)); if (root.querySelector('[name="time-format"]')) root.querySelector('[name="time-format"]').value = "seconds"; await runAction(root, tool, "timestamp-run"); }
    else if (action === "timestamp-run") { const date = parseTimestamp(value(root, "source"), value(root, "time-format") || "auto"); setOutput(root, `ISO: ${date.toISOString()}\nUTC: ${date.toUTCString()}\nUnix seconds: ${Math.floor(date.getTime() / 1000)}\nUnix ms: ${date.getTime()}\nLocal: ${date.toLocaleString("vi-VN")}`); }
    else if (action === "record-add") {
      const title = value(root, "title").trim(); if (!title) throw new Error("Nhập tiêu đề trước khi lưu."); const meta = tool.id === "bookmark" ? validPublicURL(value(root, "meta")) : value(root, "meta"); const date = value(root, "date");
      if (["calendar", "reminder"].includes(tool.id) && (!date || !Number.isFinite(new Date(date).getTime()))) throw new Error("Chọn ngày giờ hợp lệ.");
      const existing = rows(tool.id), previous = existing.find((item) => item.id === runtime.editId);
      if (runtime.editId && (!previous || String(previous.revision || previous.updatedAt || previous.at || "") !== runtime.editStamp)) throw new Error("Mục đã được sửa hoặc xóa ở tab khác. Bản đang nhập vẫn còn; hãy xuất bản sao rồi mở lại mục mới nhất.");
      if (!previous && existing.length >= 250) throw new Error("Công cụ giới hạn 250 mục. Xuất và xóa mục không cần trước khi thêm; dữ liệu cũ không bị bỏ tự động.");
      const column = value(root, "column") || previous?.column || "backlog"; if (!COLUMNS[column]) throw new Error("Trạng thái không hợp lệ.");
      const priority = value(root, "priority") || previous?.priority || "normal"; if (!["normal", "high", "low"].includes(priority)) throw new Error("Ưu tiên không hợp lệ.");
      const duration = Number(value(root, "duration") || previous?.duration || 60); if (tool.id === "calendar" && (!Number.isFinite(duration) || duration < 5 || duration > 1440)) throw new Error("Thời lượng sự kiện từ 5 đến 1.440 phút.");
      const item = { ...previous, id: previous?.id || uid(), title: title.slice(0, 180), meta: meta.slice(0, tool.id === "notes" ? 40000 : 2000), date, column, done: ["todo", "kanban"].includes(tool.id) ? column === "done" : previous?.done || false, priority, tags: value(root, "tags").split(",").map((tag) => tag.trim()).filter(Boolean).slice(0, 12), ...(tool.id === "calendar" ? { duration, location: value(root, "location").slice(0, 200) } : {}), ...(tool.id === "reminder" && previous?.date !== date ? { notifiedFor: null } : {}), revision: Math.max(0, Number(previous?.revision) || 0) + 1, at: previous?.at || new Date().toISOString(), updatedAt: new Date().toISOString() };
      saveRows(tool.id, previous ? existing.map((entry) => entry.id === previous.id ? item : entry) : [item, ...existing]); resetRecordEditor(root); renderList(root, tool);
    }
    else if (action === "record-cancel") resetRecordEditor(root);
    else if (action === "record-refresh") renderList(root, tool);
    else if (action === "activity-clear") { saveRows("activity", []); renderList(root, tool); return; }
    else if (action === "files-add") { const files = [...(root.querySelector('[name="recent-file"]')?.files || [])]; if (!files.length) throw new Error("Chọn ít nhất một file."); const entries = files.map((file) => ({ id: uid(), title: file.name, size: file.size, type: file.type, lastModified: file.lastModified, at: new Date().toISOString() })); saveRows("recent-files", [...entries, ...rows("recent-files")]); renderList(root, tool); }
    else if (action === "record-export") download(`${tool.id}.json`, JSON.stringify({ version: 2, tool: tool.id, records: rows(recordKey(tool)) }, null, 2), "application/json");
    else if (action === "calendar-export") download("calendar.ics", calendarICS(rows("calendar")), "text/calendar;charset=utf-8");
    else if (action === "calendar-prev" || action === "calendar-next" || action === "calendar-today") { const cursor = runtime.calendarCursor || new Date(), direction = action === "calendar-prev" ? -1 : 1; runtime.calendarCursor = action === "calendar-today" ? new Date() : value(root, "calendar-view") === "week" ? new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + direction * 7) : new Date(cursor.getFullYear(), cursor.getMonth() + direction, 1); renderList(root, tool); }
    else if (action === "reminder-notifications") { const previous = readStore(); if (previous.reminderNotifications) { previous.reminderNotifications = false; writeStore(previous); const target = root.querySelector("[data-ut-reminder-permission]"); if (target) target.textContent = "Đã tắt thông báo. Mục đến hạn vẫn được đánh dấu trong danh sách."; } else { if (!global.Notification?.requestPermission) throw new Error("Thông báo không được hỗ trợ trên trình duyệt này; xem mục đến hạn khi công cụ mở."); const permission = await global.Notification.requestPermission(); activeGuard(root, generation); const store = readStore(); store.reminderNotifications = permission === "granted"; writeStore(store); const target = root.querySelector("[data-ut-reminder-permission]"); if (target) target.textContent = permission === "granted" ? "Đã bật thông báo khi Reminder đang mở. Bấm lần nữa để tắt. Đóng trang sẽ không nhắc nền." : "Chưa được cấp quyền; danh sách vẫn đánh dấu mục đến hạn."; checkReminders(root); } }
    else if (action === "record-export-all") exportUtilityStore(root);
    else if (action === "dashboard-refresh") renderDashboard(root);
    else if (action.startsWith("timer-") || action.startsWith("focus-")) runTimer(root, tool, action);
    else if (action === "calculate") setOutput(root, safeCalculate(value(root, "expression")));
    else if (action === "convert-unit") { if (!value(root, "amount").trim()) throw new Error("Nhập giá trị cần chuyển đổi."); setOutput(root, convertUnit(Number(value(root, "amount")), value(root, "from"), value(root, "to"))); }
    else if (action === "unit-swap") { const from = root.querySelector('[name="from"]'), to = root.querySelector('[name="to"]'); [from.value, to.value] = [to.value, from.value]; await runAction(root, tool, "convert-unit"); }
    else if (action === "lorem-generate") { const count = Math.max(1, Math.min(30, Number(value(root, "count")) || 3)); setOutput(root, Array(count).fill("Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.").join("\n\n")); }
    else if (action === "password-generate") { clearPasswords(root); const result = generatePasswordBatch({ length: Number(value(root, "length")), count: Number(value(root, "password-count") || 1), uppercase: Boolean(root.querySelector('[name="uppercase"]')?.checked), lowercase: Boolean(root.querySelector('[name="lowercase"]')?.checked), numbers: Boolean(root.querySelector('[name="numbers"]')?.checked), symbols: Boolean(root.querySelector('[name="symbols"]')?.checked), excludeAmbiguous: Boolean(root.querySelector('[name="exclude-ambiguous"]')?.checked) }); runtime.passwords = result.passwords; paintPasswordVisibility(root); const status = root.querySelector("[data-ut-status]"); status.textContent = "Đã tạo mật khẩu · đang ẩn."; status.dataset.state = "success"; const summary = root.querySelector("[data-ut-password-summary]"); if (summary) summary.textContent = `${result.count} mật khẩu × ${result.length} ký tự · ${result.alphabetSize} ký tự khả dụng · ≈${result.entropyBits.toFixed(1)} bit lý thuyết / mật khẩu`; const list = root.querySelector("[data-ut-password-copy-list]"); if (list) list.innerHTML = result.passwords.map((_, index) => `<button type="button" class="ut-button" data-ut-password-copy="${index}">Sao chép mục ${index + 1}</button>`).join(""); }
    else if (action === "password-toggle") { if (!runtime.passwords.length) throw new Error("Tạo mật khẩu cho cấu hình hiện tại trước."); runtime.passwordsVisible = !runtime.passwordsVisible; paintPasswordVisibility(root); }
    else if (action === "password-clear") clearPasswords(root);
    else if (action === "password-copy" || action === "password-export") { if (!runtime.passwords.length) throw new Error("Tạo mật khẩu cho cấu hình hiện tại trước."); if (action === "password-copy") { if (!navigator.clipboard?.writeText) throw new Error("Clipboard cần HTTPS và hỗ trợ trình duyệt."); await navigator.clipboard.writeText(runtime.passwords.join("\n")); } else download("hh-generated-passwords.txt", runtime.passwords.join("\n"), "text/plain;charset=utf-8"); }
    else if (action === "clipboard-write") { if (!navigator.clipboard?.writeText) throw new Error("Clipboard cần HTTPS và quyền trình duyệt."); const text = value(root, "source"); await navigator.clipboard.writeText(text); activeGuard(root, generation); if (root.querySelector('[name="clipboard-remember"]')?.checked) { saveRows("clipboard", [{ id: uid(), text: text.slice(0, 10000), at: new Date().toISOString() }, ...rows("clipboard")].slice(0, 30)); renderClipboard(root); } setOutput(root, "Đã ghi clipboard. Lịch sử chỉ lưu nếu bạn bật tùy chọn."); }
    else if (action === "clipboard-read") { if (!navigator.clipboard?.readText) throw new Error("Trình duyệt không hỗ trợ đọc clipboard. Bạn có thể dán trực tiếp vào ô nội dung."); const text = await navigator.clipboard.readText(); activeGuard(root, generation); root.querySelector('[name="source"]').value = text; setOutput(root, text || "Clipboard đang trống."); }
    else if (action === "clipboard-clear") { saveRows("clipboard", []); renderClipboard(root); setOutput(root, "Đã xóa lịch sử clipboard của Tool."); }
    else if (action === "quick-toggle") root.querySelector("[data-ut-floating]").hidden = !root.querySelector("[data-ut-floating]").hidden;
    else if (action === "quick-copy") { if (!navigator.clipboard?.writeText) throw new Error("Clipboard chưa khả dụng."); const text = new Date().toISOString(); await navigator.clipboard.writeText(text); activeGuard(root, generation); setOutput(root, text); }
    else if (action === "quick-export") download("all-tools-activity.json", JSON.stringify(rows("activity"), null, 2), "application/json");
    else if (action === "preferences-save") {
      const preferences = { theme: value(root, "pref-theme"), density: value(root, "pref-density"), language: value(root, "pref-language"), reducedMotion: Boolean(root.querySelector('[name="pref-motion"]')?.checked), highContrast: Boolean(root.querySelector('[name="pref-contrast"]')?.checked) };
      const store = readStore(); store.preferences = preferences; writeStore(store);
      applyPreferences(root);
      setOutput(root, `Đã lưu riêng cho công cụ: ${preferences.theme} · ${preferences.density} · ${preferences.language}. Giao diện chính không thay đổi.`);
    }
    else if (action === "language-apply") { const language = value(root, "language"); if (!["vi", "en"].includes(language)) throw new Error("Ngôn ngữ chưa hỗ trợ."); const store = readStore(); store.preferences = { ...store.preferences, language }; writeStore(store); applyPreferences(root); setOutput(root, `${language === "en" ? "Tool language saved" : "Đã lưu ngôn ngữ công cụ"}: ${language}\n${new Date().toLocaleString(language === "en" ? "en-US" : "vi-VN")}`); }
    else if (action === "language-preview") { const text = PHRASES[value(root, "phrase")]?.[value(root, "language")]; if (!text) throw new Error("Mẫu/ngôn ngữ chưa hỗ trợ."); setOutput(root, text); }
    else if (action === "weather-load") { const lat = Number(value(root, "lat")), lon = Number(value(root, "lon")); if (!value(root, "lat").trim() || !value(root, "lon").trim() || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error("Vĩ độ −90…90 và kinh độ −180…180."); runtime.controller?.abort(); runtime.controller = new AbortController(); const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code`, { signal: runtime.controller.signal, credentials: "omit" }); const data = JSON.parse(await readBoundedResponse(response)); activeGuard(root, generation); if (!response.ok || !data.current) throw new Error(data.reason || "Không tải được thời tiết."); setOutput(root, `Nhiệt độ: ${data.current.temperature_2m} °C\nĐộ ẩm: ${data.current.relative_humidity_2m}%\nGió: ${data.current.wind_speed_10m} km/h\nWeather code: ${data.current.weather_code}\nCập nhật: ${data.current.time}\nNguồn: Open-Meteo · tọa độ do bạn nhập`); }
    else if (action === "system-inspect") { const output = await systemReport(tool.id); activeGuard(root, generation); setOutput(root, output); }
    else if (action === "network-measure") { runtime.controller?.abort(); runtime.controller = new AbortController(); const start = performance.now(), response = await fetch(`assets/brand/pwa-512.png?v=1&speed=${Date.now()}`, { cache: "no-store", signal: runtime.controller.signal, credentials: "omit" }); if (!response.ok) throw new Error(`Tệp đo không tải được · HTTP ${response.status}`); const blob = await response.blob(); activeGuard(root, generation); if (!blob.size || !/^image\//.test(blob.type)) throw new Error("Response không phải tài nguyên ảnh đo hợp lệ."); const elapsed = Math.max(1, performance.now() - start), mbps = blob.size * 8 / elapsed / 1000; setOutput(root, `Tệp thử: ${(blob.size / 1024).toFixed(1)} KB\nThời gian: ${elapsed.toFixed(0)} ms\nThroughput tải nhỏ: ${mbps.toFixed(2)} Mbps\nKhông phải kết quả speedtest đường truyền tổng thể; cache/proxy có thể ảnh hưởng.\nNetwork Information: ${navigator.connection?.effectiveType || "không hỗ trợ"}`); }
    else if (action === "analytics-refresh") renderAnalytics(root);
    else if (action === "notification-add") { const title = value(root, "title").trim(); if (!title) throw new Error("Nhập nội dung thông báo."); const current = rows("notifications"), previous = current.find((item) => item.id === runtime.editId), item = { ...previous, id: previous?.id || uid(), title: title.slice(0, 500), at: previous?.at || new Date().toISOString(), read: previous?.read || false }; saveRows("notifications", previous ? current.map((entry) => entry.id === item.id ? item : entry) : [item, ...current]); resetRecordEditor(root); renderList(root, tool); }
    else if (action === "notification-read") { saveRows("notifications", rows("notifications").map((item) => ({ ...item, read: true }))); renderList(root, tool); }
    else if (action === "notification-clear") { saveRows("notifications", []); renderList(root, tool); }
    else if (action === "smart-search") {
      const query = value(root, "query").trim(), catalog = global.HHFeatureLab;
      const matches = catalog?.filterCatalog && catalog?.catalog
        ? catalog.filterCatalog(catalog.catalog(), {}, {}, query)
        : availableTools().filter((item) => searchText(`${item.name} ${toolRoute(item)}`).includes(searchText(query)));
      const output = root.querySelector("[data-ut-output]");
      output.innerHTML = matches.length ? `<div class="ut-search-results">${matches.slice(0, 40).map((item) => {
        const href = toolRoute(item);
        return `<a href="${esc(href)}"><strong>${esc(item.name)}</strong><small>${esc(href.slice(1))}</small></a>`;
      }).join("")}</div>` : "Không tìm thấy công cụ.";
    }
    else if (action === "context-toggle") { const menu = root.querySelector("[data-ut-context]"); root.dataset.contextEnabled = root.dataset.contextEnabled === "true" ? "false" : "true"; menu.hidden = true; setOutput(root, root.dataset.contextEnabled === "true" ? "Menu đã bật: chuột phải hoặc Shift+F10 trong công cụ." : "Menu đã tắt."); }
    else if (action === "toolbar-toggle") { const toolbar = root.querySelector("[data-ut-toolbar]"); toolbar.hidden = !toolbar.hidden; }
    else if (action === "qr-camera-start") await startQR(root);
    else if (action === "qr-camera-stop") { stopQR(root); root.querySelector('[data-ut-action="qr-camera-start"]')?.focus(); }
    else if (action === "qr-camera-capture") {
      const session = qrSession, video = session?.video;
      if (session?.root !== root || !video.videoWidth || !video.videoHeight) throw new Error("Camera đang chờ khung hình. Thử lại khi hình ảnh xuất hiện.");
      const output = await decodeQRFrame(video, video.videoWidth, video.videoHeight);
      activeGuard(root, generation);
      if (qrSession !== session) return;
      if (output === null) throw new Error("Chưa thấy mã QR. Đưa mã đến gần hơn và giữ yên trong khung.");
      setOutput(root, output);
      stopQR(root);
      root.querySelector('[data-ut-action="qr-camera-start"]')?.focus();
    }
    else if (action === "qr-scan") {
      const input = root.querySelector('[name="qr-file"]');
      const file = input?.files?.[0];
      if (!file) throw new Error("Chọn ảnh QR trước.");
      stopQR(root);
      const output = await scanQR(file);
      activeGuard(root, generation);
      if (file !== input.files?.[0]) throw new Error("Ảnh đã thay đổi. Bấm Quét ảnh để đọc ảnh đang chọn.");
      if (output === null) throw new Error("Chưa thấy mã QR trong ảnh. Chọn ảnh rõ hơn và giữ đủ bốn góc của mã.");
      setOutput(root, output);
    }
    activeGuard(root, generation); record(tool.id, action);
  }

  function convertUnit(amount, from, to) {
    if (!Number.isFinite(amount)) throw new Error("Giá trị phải là số hữu hạn.");
    if ([from, to].every((unit) => ["c", "f", "k"].includes(unit))) { const kelvin = from === "k" ? amount : from === "c" ? amount + 273.15 : (amount - 32) * 5 / 9 + 273.15; if (kelvin < -1e-8) throw new Error("Nhiệt độ thấp hơn độ không tuyệt đối."); const result = to === "k" ? kelvin : to === "c" ? kelvin - 273.15 : (kelvin - 273.15) * 9 / 5 + 32; return `${amount} ${from.toUpperCase()} = ${Number(result.toFixed(8))} ${to.toUpperCase()}`; }
    const dimensions = { length: { km: 1000, m: 1, cm: .01, mm: .001, in: .0254, ft: .3048, mi: 1609.344 }, mass: { kg: 1, g: .001, lb: .45359237, oz: .028349523125 }, volume: { l: 1, ml: .001 }, time: { s: 1, min: 60, h: 3600 }, speed: { ms: 1, kmh: 1 / 3.6, mph: .44704 } };
    const dimension = Object.values(dimensions).find((units) => units[from] && units[to]); if (!dimension) throw new Error("Hai đơn vị không cùng loại.");
    return `${amount} ${from} = ${(amount * dimension[from] / dimension[to]).toLocaleString("vi-VN", { maximumFractionDigits: 8 })} ${to}`;
  }

  function resetRecordEditor(root) { runtime.editId = null; runtime.editStamp = null; for (const name of ["title", "meta", "date", "tags", "location"]) { const input = root.querySelector(`[name="${name}"]`); if (input && input.tagName !== "SELECT") input.value = ""; } for (const [name, defaultValue] of [["column", "backlog"], ["priority", "normal"], ["duration", "60"]]) { const input = root.querySelector(`[name="${name}"]`); if (input) input.value = defaultValue; } const preview = root.querySelector("[data-ut-note-preview]"); if (preview) preview.hidden = true; const status = root.querySelector("[data-ut-edit-status]"); if (status) status.textContent = "Thêm mục mới"; }
  function calendarICS(events) {
    const escapeICS = (text) => String(text || "").replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;").replace(/\r/g, "");
    const stamp = (date) => new Date(date).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//HH All Tools//Calendar//VI", "CALSCALE:GREGORIAN"];
    for (const event of events) { if (!event.date || !Number.isFinite(new Date(event.date).getTime())) continue; const duration = Math.max(5, Math.min(1440, Number(event.duration) || 60)); lines.push("BEGIN:VEVENT", `UID:${escapeICS(event.id)}@hh-all-tools`, `DTSTAMP:${stamp(event.at || Date.now())}`, `DTSTART:${stamp(event.date)}`, `DTEND:${stamp(new Date(event.date).getTime() + duration * 60000)}`, `SUMMARY:${escapeICS(event.title)}`, `DESCRIPTION:${escapeICS(event.meta)}`, ...(event.location ? [`LOCATION:${escapeICS(event.location)}`] : []), "END:VEVENT"); }
    lines.push("END:VCALENDAR");
    const fold = (line) => { const parts = []; let current = "", bytes = 0; for (const char of line) { const cp = char.codePointAt(0), length = cp < 128 ? 1 : cp < 2048 ? 2 : cp < 65536 ? 3 : 4; if (bytes + length > 75) { parts.push(current); current = " "; bytes = 1; } current += char; bytes += length; } parts.push(current); return parts.join("\r\n"); };
    return lines.map(fold).join("\r\n") + "\r\n";
  }
  function renderClipboard(root) { const target = root.querySelector("[data-ut-clipboard-list]"); if (target) target.innerHTML = rows("clipboard").map((item) => `<article><div><strong>${esc(item.at)}</strong><p>${esc(item.text.slice(0, 120))}</p></div><div><button data-ut-clipboard-restore="${esc(item.id)}" aria-label="Mở bản sao trong ô nội dung">Mở</button><button data-ut-clipboard-delete="${esc(item.id)}" aria-label="Xóa bản sao">×</button></div></article>`).join("") || '<p class="ut-empty">Chưa có bản sao đã được bạn cho phép lưu.</p>'; }
  function applyPreferences(root) { const prefs = readStore().preferences || {}; root.lang = prefs.language === "en" ? "en" : "vi"; root.dataset.theme = prefs.theme || "system"; root.dataset.density = prefs.density || "comfortable"; root.classList.toggle("ut-reduce-motion", Boolean(prefs.reducedMotion)); root.classList.toggle("ut-high-contrast", Boolean(prefs.highContrast)); }

  const timerState = (tool) => readStore().timers?.[tool.id] || null;
  const saveTimer = (tool, timer) => { const store = readStore(); store.timers = { ...store.timers, [tool.id]: timer }; writeStore(store); };
  function freshTimer(root, tool, phase = "focus") { const focusMinutes = Math.max(1, Math.min(720, Number(value(root, "minutes")) || 25)), breakMinutes = Math.max(1, Math.min(180, Number(value(root, "break-minutes")) || 5)), durationMs = tool.id === "stopwatch" ? 0 : (phase === "break" ? breakMinutes : focusMinutes) * 60000; return { version: 1, status: "idle", phase, focusMinutes, breakMinutes, durationMs, remainingMs: durationMs, elapsedMs: 0, anchor: null, laps: [] }; }
  function timerSnapshot(timer, isStopwatch, now = Date.now()) {
    const sinceAnchor = timer.status === "running" ? Math.max(0, now - timer.anchor) : 0;
    const passed = isStopwatch ? sinceAnchor : Math.min(sinceAnchor, timer.remainingMs);
    const remainingMs = Math.max(0, timer.remainingMs - passed);
    const status = !isStopwatch && remainingMs === 0 && timer.status === "running" ? "complete" : timer.status;
    return { ...timer, elapsedMs: timer.elapsedMs + passed, remainingMs, anchor: status === "running" ? now : null, status };
  }
  const formatDuration = (ms) => { const seconds = Math.floor(Math.max(0, ms) / 1000), hours = Math.floor(seconds / 3600), minutes = hours ? Math.floor(seconds / 60) % 60 : Math.floor(seconds / 60); return `${hours ? `${String(hours).padStart(2, "0")}:` : ""}${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`; };
  function paintTimer(root, tool) {
    const display = root.querySelector("[data-ut-timer]"); if (!display) return; const timer = timerState(tool) || freshTimer(root, tool), snapshot = timerSnapshot(timer, tool.id === "stopwatch");
    display.textContent = formatDuration(tool.id === "stopwatch" ? snapshot.elapsedMs : Math.ceil(snapshot.remainingMs / 1000) * 1000);
    const phase = root.querySelector("[data-ut-phase]");
    if (phase) {
      const label = `${tool.id === "pomodoro" ? snapshot.phase === "break" ? "Nghỉ ngơi" : "Tập trung" : tool.name} · ${{ idle: "Sẵn sàng", running: "Đang chạy", paused: "Tạm dừng", complete: "Hoàn thành" }[snapshot.status]}`;
      if (phase.textContent !== label) phase.textContent = label;
    }
    const laps = root.querySelector("[data-ut-laps]");
    if (laps && laps.childElementCount !== (timer.laps || []).length) laps.innerHTML = (timer.laps || []).map((ms, index) => `<div>Vòng ${index + 1}: ${formatDuration(ms)}.${String(Math.floor(ms % 1000)).padStart(3, "0")}</div>`).join("");
    if (snapshot.status === "complete") {
      clearInterval(runtime.timer);
      runtime.timer = null;
      if (timer.status === "running") {
        try { saveTimer(tool, snapshot); }
        catch { setOutput(root, "Đã hết giờ. Trình duyệt chưa lưu được trạng thái hoàn thành.", "error"); }
      }
    }
    return snapshot.status;
  }
  function startTimerPaint(root, tool) { clearInterval(runtime.timer); runtime.timer = null; if (paintTimer(root, tool) === "running" && !document.hidden) runtime.timer = setInterval(() => { try { guardScope(); paintTimer(root, tool); } catch { clearInterval(runtime.timer); runtime.timer = null; } }, 1000); }
  function runTimer(root, tool, action) {
    if (action === "focus-toggle") { root.classList.toggle("ut-focus-active"); return; }
    let timer = timerSnapshot(timerState(tool) || freshTimer(root, tool), tool.id === "stopwatch");
    if (action === "timer-reset") timer = freshTimer(root, tool, timer.phase);
    else if (action === "timer-pause" || action === "focus-stop") { if (timer.status === "running") timer.status = "paused"; timer.anchor = null; if (action === "focus-stop") root.classList.remove("ut-focus-active"); }
    else if (action === "timer-start") { if (["idle", "complete"].includes(timer.status)) timer = freshTimer(root, tool, timer.phase); timer.status = "running"; timer.anchor = Date.now(); }
    else if (action === "timer-break") timer = freshTimer(root, tool, timer.phase === "break" ? "focus" : "break");
    else if (action === "timer-lap") { if (tool.id !== "stopwatch" || timer.elapsedMs <= 0) throw new Error("Chạy stopwatch trước khi ghi vòng."); timer.laps = [...(timer.laps || []), timer.elapsedMs].slice(-100); }
    saveTimer(tool, timer); startTimerPaint(root, tool);
  }

  function renderDashboard(root) {
    const target = root.querySelector("[data-ut-dashboard]"); if (!target) return;
    const store = readStore(), metrics = [{ label: "Ghi chú", value: (store.notes || []).length }, { label: "Todo chưa xong", value: (store.todo || []).filter((item) => !item.done).length }, { label: "Kanban đang làm", value: (store.kanban || []).filter((item) => item.column === "doing").length }, { label: "Nhắc việc", value: (store.reminder || []).length }, { label: "Bookmark", value: (store.bookmark || []).length }, { label: "Hoạt động", value: (store.activity || []).length }];
    target.innerHTML = metrics.map((item) => `<article><span>${esc(item.label)}</span><strong>${item.value}</strong></article>`).join("");
  }
  function renderAnalytics(root) {
    const target = root.querySelector("[data-ut-analytics]"); if (!target) return;
    const activity = rows("activity"), groups = new Map(); for (const event of activity) groups.set(event.tool, (groups.get(event.tool) || 0) + 1);
    const metrics = [{ label: "Thao tác lưu", value: activity.length }, { label: "Công cụ đã dùng", value: groups.size }, { label: "Nhật ký giữ tối đa", value: 250 }, { label: "Trình duyệt online", value: navigator.onLine ? "Có" : "Không" }];
    target.innerHTML = metrics.map((item) => `<article><span>${esc(item.label)}</span><strong>${esc(item.value)}</strong></article>`).join("");
    setOutput(root, [...metrics.map((item) => `${item.label}: ${item.value}`), ...[...groups].sort((a, b) => b[1] - a[1]).map(([tool, count]) => `${byId.get(tool)?.name || tool}: ${count} thao tác`)].join("\n"));
  }
  async function systemReport(id) {
    const report = [`Online: ${navigator.onLine}`, `CPU logic: ${navigator.hardwareConcurrency || "không hỗ trợ"}`, `Device memory: ${navigator.deviceMemory ? `${navigator.deviceMemory} GB (ước tính)` : "không hỗ trợ"}`, `Viewport: ${innerWidth}×${innerHeight}`, `Language: ${navigator.language}`, `Platform: ${navigator.userAgentData?.platform || navigator.platform || "N/A"}`];
    if (navigator.storage?.estimate) { const estimate = await navigator.storage.estimate(); report.push(`Storage: ${((estimate.usage || 0) / 1048576).toFixed(1)} MB / ${((estimate.quota || 0) / 1073741824).toFixed(1)} GB`); }
    if (id === "memory-usage") report.push(`JS heap: ${performance.memory ? `${(performance.memory.usedJSHeapSize / 1048576).toFixed(1)} MB / ${(performance.memory.jsHeapSizeLimit / 1048576).toFixed(1)} MB giới hạn` : "không được trình duyệt cung cấp"}`);
    if (id === "storage-usage") { const ownBytes = new TextEncoder().encode(JSON.stringify(readStore())).length; report.push(`Dữ liệu JSON All Tools của tài khoản: ${ownBytes} byte (ước lượng UTF-8)`, "Storage estimate là toàn origin, không phải ổ đĩa hoặc dung lượng riêng của tài khoản."); }
    return report.join("\n");
  }

  function captureSessionDraft() { const toolId = runtime.root?.dataset?.utTool; if (!toolId || !runtime.scope || privateFormTools.has(toolId)) return; const fields = {}; for (const field of runtime.root.querySelectorAll("input[name], textarea[name], select[name]")) { if (field.type === "file" || field.type === "password") continue; fields[field.name] = field.type === "checkbox" ? field.checked : String(field.value || "").slice(0, toolId === "json-viewer" ? 2000000 : 100000); } sessionDrafts.set(`${runtime.scope}:${toolId}`, { fields, editId: runtime.editId, editStamp: runtime.editStamp, calendarCursor: runtime.calendarCursor?.getTime() || null }); }
  function restoreSessionDraft(root, tool) { if (privateFormTools.has(tool.id)) return; const saved = sessionDrafts.get(`${runtime.scope}:${tool.id}`); if (!saved) return; for (const [name, value] of Object.entries(saved.fields)) { const field = root.querySelector(`[name="${name}"]`); if (!field) continue; if (field.type === "checkbox") field.checked = value; else field.value = value; } runtime.editId = saved.editId; runtime.editStamp = saved.editStamp || null; if (saved.calendarCursor) runtime.calendarCursor = new Date(saved.calendarCursor); const status = root.querySelector("[data-ut-edit-status]"); if (status && saved.editId) status.textContent = "Tiếp tục sửa bản nháp trong phiên này"; }
  function cleanup() { if (qrSession) stopQR(qrSession.root); captureSessionDraft(); if (["hash-generator", "password-toolkit"].includes(runtime.root?.dataset.utTool)) { const root = runtime.root; for (const name of ["source", "hash-file", "hash-expected"]) { const input = root.querySelector(`[name="${name}"]`); if (input) input.value = ""; } if (root.dataset.utTool === "hash-generator") clearHashResult(root, "Đã đóng phiên hash và bỏ dữ liệu trong giao diện."); else clearPasswords(root); } runtime.controller?.abort(); runtime.cancelWorker?.(); clearInterval(runtime.timer); clearInterval(runtime.clock); clearTimeout(runtime.previewTimer); runtime.cleanup.splice(0).forEach((fn) => fn()); runtime.timer = null; runtime.clock = null; runtime.controller = null; runtime.root = null; runtime.scope = null; runtime.editId = null; runtime.editStamp = null; runtime.jsonData = undefined; runtime.apiResponse = null; runtime.calendarCursor = null; runtime.csvData = null; runtime.csvPage = 0; runtime.regexResult = null; runtime.regexPage = 0; runtime.hashResult = null; runtime.hashRevision++; runtime.passwords = []; runtime.passwordsVisible = false; runtime.logs = []; runtime.generation++; }
  function mount(host, options = {}) {
    cleanup();
    const tool = byId.get(options.toolId) || byName.get(options.name) || byId.get(slug(options.toolId || options.name));
    if (!host || !tool) return null;
    runtime.scope = accountScope();
    host.innerHTML = tool.group === "developer" ? developerMarkup(tool) : tool.group === "productivity" ? productivityMarkup(tool) : systemMarkup(tool);
    const root = host.firstElementChild;
    runtime.root = root; applyPreferences(root); renderList(root, tool); renderClipboard(root); renderDashboard(root); renderAnalytics(root);
    for (const [selector, label] of [["[data-ut-csv-table]", "Bảng CSV cuộn ngang và dọc bằng bàn phím"], ["[data-ut-regex-match-list]", "Danh sách Regex match và capture groups"]]) { const region = root.querySelector(selector); region?.setAttribute?.("tabindex", "0"); region?.setAttribute?.("role", "region"); region?.setAttribute?.("aria-label", label); }
    if (["hash-generator", "password-toolkit"].includes(tool.id)) { const output = root.querySelector("[data-ut-output]"); output?.setAttribute?.("tabindex", "0"); output?.setAttribute?.("role", "region"); output?.setAttribute?.("aria-label", tool.id === "hash-generator" ? "Digest của nguồn dữ liệu hiện tại" : "Mật khẩu trong phiên; chỉ hiện sau khi bấm Hiện mật khẩu"); }
    if (["pomodoro", "stopwatch", "countdown", "focus-mode"].includes(tool.id)) { const timer = timerState(tool); if (timer) { if (root.querySelector('[name="minutes"]')) root.querySelector('[name="minutes"]').value = timer.focusMinutes || 25; if (root.querySelector('[name="break-minutes"]')) root.querySelector('[name="break-minutes"]').value = timer.breakMinutes || 5; } startTimerPaint(root, tool); }
    restoreSessionDraft(root, tool); if (recordTools.has(tool.id)) renderList(root, tool);
    if (tool.id === "json-viewer") { try { paintJSON(root); } catch (error) { setOutput(root, error.message, "error"); } }
    if (tool.id === "markdown-editor") { try { paintMarkdown(root); } catch (error) { setOutput(root, error.message, "error"); } }
    const paintClock = () => { if (tool.id !== "clock") return; const zone = value(root, "timezone") || "Asia/Ho_Chi_Minh"; root.querySelector("[data-ut-clock]").textContent = new Date().toLocaleTimeString(root.lang === "en" ? "en-US" : "vi-VN", { timeZone: zone }); root.querySelector("[data-ut-date]").textContent = `${new Date().toLocaleDateString(root.lang === "en" ? "en-US" : "vi-VN", { dateStyle: "full", timeZone: zone })} · ${zone}`; };
    const tickVisible = () => { if (tool.id === "qr-scanner" && document.hidden && qrSession?.root === root) { stopQR(root); const status = root.querySelector("[data-ut-status]"); status.textContent = "Camera đã tắt khi tab bị ẩn. Bạn có thể mở lại hoặc chọn ảnh QR."; status.dataset.state = "idle"; } clearInterval(runtime.clock); runtime.clock = null; if (tool.id === "clock") { paintClock(); if (!document.hidden) runtime.clock = setInterval(paintClock, 1000); } if (tool.id === "reminder" && !document.hidden) { checkReminders(root); runtime.clock = setInterval(() => checkReminders(root), 30000); } if (["pomodoro", "stopwatch", "countdown", "focus-mode"].includes(tool.id)) startTimerPaint(root, tool); };
    tickVisible();
    const onClick = async (event) => {
      const node = event.target.closest("button"); if (!node) return;
      const action = node.dataset.utAction; const managed = action || node.dataset.utRecordToggle || node.dataset.utRecordDelete || node.dataset.utRecordEdit || node.dataset.utRecordMove || node.dataset.utClipboardRestore || node.dataset.utClipboardDelete || node.dataset.utPreset || node.dataset.utJsonPath !== undefined || node.dataset.utJsonValue !== undefined || node.dataset.utApiTab || node.dataset.utMdInsert || node.dataset.utCalendarDay || node.dataset.utReminderSnooze || node.dataset.utDevMode || node.dataset.utRegexFlag || node.dataset.utPasswordCopy !== undefined; if (!managed) return;
      event.preventDefault(); event.stopPropagation(); if (node.disabled) return; const clickGeneration = runtime.generation, status = root.querySelector("[data-ut-status]"); status.textContent = root.lang === "en" ? "Working…" : "Đang xử lý..."; status.dataset.state = "running"; const restoreFocus = document.activeElement === node; node.disabled = true;
      try {
        guardScope(); const key = recordKey(tool), current = rows(key), id = node.dataset.utRecordToggle || node.dataset.utRecordDelete || node.dataset.utRecordEdit || node.dataset.utRecordMove;
        if (id) {
          const item = current.find((entry) => entry.id === id); if (!item) throw new Error("Mục không còn tồn tại.");
          if (node.dataset.utRecordEdit) { runtime.editId = id; runtime.editStamp = String(item.revision || item.updatedAt || item.at || ""); for (const name of ["title", "meta", "date", "column", "priority", "tags", "duration", "location"]) { const input = root.querySelector(`[name="${name}"]`); if (input) input.value = name === "tags" ? (item.tags || []).join(", ") : name === "date" && item.date && Number.isFinite(new Date(item.date).getTime()) ? localDatetime(new Date(item.date)) : item[name] || ({ column: "backlog", priority: "normal", duration: "60" }[name] || ""); } const editStatus = root.querySelector("[data-ut-edit-status]"); if (editStatus) editStatus.textContent = `Đang sửa: ${item.title}`; root.querySelector('[name="title"]')?.focus(); }
          else { let updated = current; if (node.dataset.utRecordDelete) updated = current.filter((entry) => entry.id !== id); else if (node.dataset.utRecordMove) { const index = current.findIndex((entry) => entry.id === id), next = index + (node.dataset.utDirection === "up" ? -1 : 1); if (next >= 0 && next < current.length) { updated = current.slice(); [updated[index], updated[next]] = [updated[next], updated[index]]; } } else updated = current.map((entry) => entry.id === id ? { ...entry, done: !entry.done, read: !entry.read, column: entry.done ? "backlog" : "done", revision: (Number(entry.revision) || 0) + 1, updatedAt: new Date().toISOString() } : entry); saveRows(key, updated); renderList(root, tool); record(tool.id, node.dataset.utRecordDelete ? "delete" : node.dataset.utRecordMove ? "reorder" : "toggle"); }
        } else if (node.dataset.utJsonPath !== undefined || node.dataset.utJsonValue !== undefined) { if (!navigator.clipboard?.writeText) throw new Error("Clipboard cần HTTPS và hỗ trợ trình duyệt."); const path = node.dataset.utJsonPath ?? node.dataset.utJsonValue; const parsed = parseToolJSON(value(root, "source")); const resolved = jsonPointerValue(parsed, path); await navigator.clipboard.writeText(node.dataset.utJsonPath !== undefined ? path : stringifyToolJSON(resolved, 2)); }
        else if (node.dataset.utPasswordCopy !== undefined) { const index = Number(node.dataset.utPasswordCopy); if (!Number.isInteger(index) || index < 0 || index >= runtime.passwords.length) throw new Error("Mật khẩu không còn trong phiên hiện tại."); if (!navigator.clipboard?.writeText) throw new Error("Clipboard cần HTTPS và hỗ trợ trình duyệt."); await navigator.clipboard.writeText(runtime.passwords[index]); }
        else if (node.dataset.utDevMode) { const mode = node.dataset.utDevMode; if (!["csv", "text"].includes(mode)) throw new Error("Engine không hỗ trợ."); root.dataset.devMode = mode; root.querySelectorAll("[data-ut-dev-panel]").forEach((panel) => { panel.hidden = panel.dataset.utDevPanel !== mode; }); root.querySelectorAll("[data-ut-dev-mode]").forEach((button) => button.setAttribute?.("aria-pressed", String(button.dataset.utDevMode === mode))); }
        else if (node.dataset.utRegexFlag) { const flag = node.dataset.utRegexFlag; if (!"gimsud".includes(flag) || flag.length !== 1) throw new Error("Cờ không hỗ trợ."); const input = root.querySelector('[name="flags"]'); input.value = input.value.includes(flag) ? input.value.replace(flag, "") : `${input.value}${flag}`; clearRegexResult(root); paintRegexFlags(root); }
        else if (node.dataset.utApiTab) paintAPI(root, node.dataset.utApiTab);
        else if (node.dataset.utMdInsert) { const textarea = root.querySelector('[name="source"]'), start = textarea.selectionStart ?? textarea.value.length, end = textarea.selectionEnd ?? start, selectedText = textarea.value.slice(start, end) || "nội dung", snippets = { heading: `\n## ${selectedText}\n`, bold: `**${selectedText}**`, italic: `*${selectedText}*`, link: `[${selectedText}](https://example.com)`, list: `\n- ${selectedText}\n`, checklist: `\n- [ ] ${selectedText}\n`, code: `\n\`\`\`\n${selectedText}\n\`\`\`\n` }; textarea.value = textarea.value.slice(0, start) + (snippets[node.dataset.utMdInsert] || "") + textarea.value.slice(end); textarea.focus(); textarea.setSelectionRange?.(start, start + (snippets[node.dataset.utMdInsert] || "").length); paintMarkdown(root); }
        else if (node.dataset.utCalendarDay) { resetRecordEditor(root); root.querySelector('[name="date"]').value = `${node.dataset.utCalendarDay}T09:00`; root.querySelector('[name="title"]')?.focus(); }
        else if (node.dataset.utReminderSnooze) { const current = rows("reminder"); if (!current.some((item) => item.id === node.dataset.utReminderSnooze)) throw new Error("Mục không còn tồn tại."); saveRows("reminder", current.map((item) => item.id === node.dataset.utReminderSnooze ? { ...item, date: localDatetime(new Date(Date.now() + 600000)), notifiedFor: null, revision: (Number(item.revision) || 0) + 1, updatedAt: new Date().toISOString() } : item)); renderList(root, tool); record(tool.id, "snooze"); }
        else if (node.dataset.utClipboardRestore) { const item = rows("clipboard").find((entry) => entry.id === node.dataset.utClipboardRestore); if (!item) throw new Error("Bản sao không tồn tại."); root.querySelector('[name="source"]').value = item.text; }
        else if (node.dataset.utClipboardDelete) { saveRows("clipboard", rows("clipboard").filter((entry) => entry.id !== node.dataset.utClipboardDelete)); renderClipboard(root); }
        else if (node.dataset.utPreset) { root.querySelector('[name="minutes"]').value = node.dataset.utPreset; root.querySelector('[name="break-minutes"]').value = { 25: 5, 45: 15, 50: 10, 90: 20 }[node.dataset.utPreset]; runTimer(root, tool, "timer-reset"); }
        else await runAction(root, tool, action);
        if (runtime.root === root && runtime.generation === clickGeneration && status.dataset.state === "running") { status.textContent = root.lang === "en" ? "Done" : "Hoàn thành"; status.dataset.state = "success"; }
      } catch (error) { if (runtime.root === root && runtime.generation === clickGeneration) setOutput(root, error?.name === "AbortError" ? "Đã hủy tác vụ." : error?.message || "Không thể hoàn thành.", "error"); } finally { node.disabled = false; if (restoreFocus && runtime.root === root && runtime.generation === clickGeneration && node.isConnected && !node.closest("[hidden]") && document.activeElement === document.body) node.focus(); }
    };
    const onChange = (event) => { try { guardScope(); if (tool.id === "hash-generator" && event.target.name === "hash-expected") { const compare = root.querySelector("[data-ut-hash-compare]"), status = root.querySelector("[data-ut-status]"); compare.textContent = "Digest mong đợi đã thay đổi. Bấm Đối chiếu checksum để kiểm tra lại."; delete compare.dataset.state; status.textContent = "Chưa đối chiếu digest mong đợi hiện tại."; status.dataset.state = "idle"; } if (tool.id === "hash-generator" && ["source", "hash-file", "hash-source", "algorithm", "encoding"].includes(event.target.name)) clearHashResult(root); if (tool.id === "password-toolkit" && ["length", "password-count", "uppercase", "lowercase", "numbers", "symbols", "exclude-ambiguous"].includes(event.target.name)) clearPasswords(root); if (["record-search", "record-state", "record-sort", "calendar-view"].includes(event.target.name)) renderList(root, tool); if (tool.id === "dev-utilities" && ["csv-search", "csv-header"].includes(event.target.name)) { runtime.csvPage = 0; paintCSV(root); } if (tool.id === "dev-utilities" && ["csv-source", "csv-delimiter", "csv-file", "csv-encoding", "csv-json", "csv-header"].includes(event.target.name)) { runtime.csvRevision++; if (["csv-source", "csv-delimiter"].includes(event.target.name)) { runtime.csvData = null; runtime.csvPage = 0; const summary = root.querySelector("[data-ut-csv-summary]"); if (summary) summary.textContent = "Nguồn đã thay đổi · đọc lại để cập nhật"; const table = root.querySelector("[data-ut-csv-table]"); if (table) table.innerHTML = '<p class="ut-empty">Bấm Đọc bảng CSV để xem bản hiện tại.</p>'; } } if (tool.id === "regex-playground" && ["pattern", "flags", "source", "replacement"].includes(event.target.name)) { clearRegexResult(root); paintRegexFlags(root); } if (event.target.name === "timezone") paintClock(); if (tool.id === "json-viewer" && event.target.name === "json-search") paintJSON(root); if (tool.id === "json-viewer" && event.target.name === "source") runtime.jsonData = undefined; if (tool.id === "markdown-editor" && ["source", "md-live"].includes(event.target.name) && root.querySelector('[name="md-live"]')?.checked) { clearTimeout(runtime.previewTimer); runtime.previewTimer = setTimeout(() => { if (runtime.root !== root || document.hidden) return; try { guardScope(); paintMarkdown(root); } catch (error) { setOutput(root, error.message, "error"); } }, 180); } if (event.target.dataset.utRecordColumn) { const column = event.target.value; if (!COLUMNS[column]) throw new Error("Cột không hợp lệ."); saveRows(tool.id, rows(tool.id).map((item) => item.id === event.target.dataset.utRecordColumn ? { ...item, column, done: column === "done", revision: (Number(item.revision) || 0) + 1, updatedAt: new Date().toISOString() } : item)); renderList(root, tool); record(tool.id, "move-column"); } } catch (error) { setOutput(root, error.message, "error"); } };
    const onContext = (event) => { if (tool.id !== "context-menu" || root.dataset.contextEnabled !== "true") return; event.preventDefault(); const menu = root.querySelector("[data-ut-context]"), bounds = root.getBoundingClientRect(); menu.hidden = false; menu.style.left = `${Math.max(0, Math.min((event.clientX || bounds.left) - bounds.left, root.clientWidth - 190))}px`; menu.style.top = `${Math.max(0, (event.clientY || bounds.top) - bounds.top)}px`; };
    const onKey = (event) => { if (event.key === "Escape") { const menu = root.querySelector("[data-ut-context]"); const returnFocus = menu && !menu.hidden; for (const selector of ["[data-ut-context]", "[data-ut-toolbar]", "[data-ut-floating]"]) { const element = root.querySelector(selector); if (element) element.hidden = true; } root.classList.remove("ut-focus-active"); if (returnFocus) root.querySelector('[data-ut-action="context-toggle"]')?.focus(); } if (event.key === "F10" && event.shiftKey) { onContext(event); root.querySelector("[data-ut-context] button")?.focus(); } const handle = event.target.closest("[data-ut-handle]"); if (handle && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) { event.preventDefault(); const toolbar = root.querySelector("[data-ut-toolbar]"); moveToolbar(toolbar.offsetLeft + (event.key === "ArrowRight" ? 15 : event.key === "ArrowLeft" ? -15 : 0), toolbar.offsetTop + (event.key === "ArrowDown" ? 15 : event.key === "ArrowUp" ? -15 : 0)); } };
    const moveToolbar = (x, y) => { const toolbar = root.querySelector("[data-ut-toolbar]"); if (toolbar) { toolbar.style.right = "auto"; toolbar.style.left = `${Math.max(0, Math.min(x, root.clientWidth - toolbar.offsetWidth))}px`; toolbar.style.top = `${Math.max(0, Math.min(y, root.clientHeight - toolbar.offsetHeight))}px`; } };
    let drag = null;
    const onPointer = (event) => { const handle = event.target.closest("[data-ut-handle]"); if (!handle) return; const toolbar = root.querySelector("[data-ut-toolbar]"); drag = { x: event.clientX - toolbar.offsetLeft, y: event.clientY - toolbar.offsetTop, pointer: event.pointerId }; handle.setPointerCapture?.(event.pointerId); event.preventDefault(); };
    const onMove = (event) => { if (drag && drag.pointer === event.pointerId) moveToolbar(event.clientX - drag.x, event.clientY - drag.y); };
    const onPointerEnd = () => { drag = null; };
    const onDrag = (event) => { const card = event.target.closest("[data-ut-drag]"); if (card) event.dataTransfer?.setData("text/plain", card.dataset.utDrag); };
    const onDragOver = (event) => { if (event.target.closest("[data-ut-drop]")) event.preventDefault(); };
    const onDrop = (event) => { const target = event.target.closest("[data-ut-drop]"); if (!target) return; event.preventDefault(); try { guardScope(); const id = event.dataTransfer.getData("text/plain"), column = target.dataset.utDrop; if (!COLUMNS[column] || !rows(tool.id).some((item) => item.id === id)) return; saveRows(tool.id, rows(tool.id).map((item) => item.id === id ? { ...item, column, done: column === "done", revision: (Number(item.revision) || 0) + 1, updatedAt: new Date().toISOString() } : item)); renderList(root, tool); record(tool.id, "move-column"); } catch (error) { setOutput(root, error.message, "error"); } };
    const onRuntimeError = (event) => { if (SENSITIVE.test(String(event.message || event.reason?.message || ""))) return; runtime.logs.unshift({ at: new Date().toISOString(), kind: event.type, message: String(event.message || event.reason?.message || "Lỗi không có thông điệp").slice(0, 500) }); runtime.logs = runtime.logs.slice(0, 100); };
    const onAuth = () => { if (runtime.scope !== accountScope()) { cleanup(); root.innerHTML = '<p class="ut-empty">Tài khoản đã thay đổi. Mở lại công cụ để tiếp tục.</p>'; } };
    const onStorage = (event) => { if (event.key !== storeKey() || runtime.root !== root || runtime.scope !== accountScope()) return; try { renderList(root, tool); renderDashboard(root); renderClipboard(root); if (root.querySelector("[data-ut-timer]")) startTimerPaint(root, tool); const current = rows(recordKey(tool)).find((item) => item.id === runtime.editId); if (runtime.editId && (!current || String(current.revision || current.updatedAt || current.at || "") !== runtime.editStamp)) { const status = root.querySelector("[data-ut-status]"); status.dataset.state = "error"; status.textContent = "Mục đang sửa thay đổi ở tab khác. Bản nháp được giữ; xuất bản sao trước khi mở lại."; } } catch (error) { setOutput(root, error.message, "error"); } };
    const bindings = [["click", onClick], ["input", onChange], ["change", onChange], ["contextmenu", onContext], ["keydown", onKey], ["pointerdown", onPointer], ["pointermove", onMove], ["pointerup", onPointerEnd], ["pointercancel", onPointerEnd], ["dragstart", onDrag], ["dragover", onDragOver], ["drop", onDrop]];
    bindings.forEach(([name, fn]) => root.addEventListener(name, fn)); document.addEventListener("visibilitychange", tickVisible); global.addEventListener?.("hh:auth-change", onAuth); global.addEventListener?.("storage", onStorage);
    if (["console-log-viewer", "error-monitor"].includes(tool.id)) { global.addEventListener?.("error", onRuntimeError); global.addEventListener?.("unhandledrejection", onRuntimeError); runtime.cleanup.push(() => global.removeEventListener?.("error", onRuntimeError), () => global.removeEventListener?.("unhandledrejection", onRuntimeError)); }
    runtime.cleanup.push(() => bindings.forEach(([name, fn]) => root.removeEventListener(name, fn)), () => document.removeEventListener("visibilitychange", tickVisible), () => global.removeEventListener?.("hh:auth-change", onAuth), () => global.removeEventListener?.("storage", onStorage));
    return { root, cleanup };
  }

  const BACKUP_ROWS = Object.freeze(["notes", "todo", "kanban", "calendar", "reminder", "bookmark", "pinned-tools", "recent-files", "notifications"]);
  const BACKUP_KEYS = new Set([...BACKUP_ROWS, "preferences", "timers"]);
  const ownObject = (object, keys) => { const prototype = object && typeof object === "object" ? Object.getPrototypeOf(object) : null; if (!object || Array.isArray(object) || typeof object !== "object" || prototype && Object.getPrototypeOf(prototype) !== null || Object.keys(object).some((key) => !keys.has(key) || ["__proto__", "constructor", "prototype"].includes(key))) throw new Error("Dữ liệu backup có object hoặc key không hợp lệ."); };
  function backupOwner(owner) { const current = accountScope(); if (owner !== undefined && owner !== current) throw new Error("Backup không thuộc tài khoản hiện tại."); return current; }
  function backupRead(owner) { const scope = backupOwner(owner); let data; try { data = JSON.parse(localStorage.getItem(`${STORE_KEY}.${scope}`) || "{}"); } catch { throw new Error("Dữ liệu công cụ bị lỗi JSON. Xuất bản sao thô trước khi phục hồi."); } return data; }
  function normalizeBackup(payload, options = {}) {
    backupOwner(options.owner); ownObject(payload, new Set(["version", "data"])); if (payload.version !== 1) throw new Error("Phiên bản backup Utility không hỗ trợ."); ownObject(payload.data, BACKUP_KEYS);
    if (new TextEncoder().encode(JSON.stringify(payload)).length > 4 * 1024 * 1024) throw new Error("Backup Utility vượt 4 MB.");
    const output = {};
    const strings = { id: 150, title: 500, meta: 40000, date: 60, column: 20, priority: 20, location: 200, notifiedFor: 60, at: 60, updatedAt: 60, type: 150 };
    const numbers = new Set(["revision", "duration", "size", "lastModified"]), flags = new Set(["done", "read"]), fields = new Set([...Object.keys(strings), ...numbers, ...flags, "tags"]);
    for (const key of BACKUP_ROWS) {
      if (!(key in payload.data)) continue; const entries = payload.data[key]; if (!Array.isArray(entries) || entries.length > 250) throw new Error(`${key}: tối đa 250 mục.`); const ids = new Set();
      output[key] = entries.map((entry) => {
        ownObject(entry, fields); const copy = {};
        for (const [name, field] of Object.entries(entry)) {
          if (name in strings) { if (field === null && name === "notifiedFor") { copy[name] = null; continue; } if (typeof field !== "string" || field.length > strings[name] || name === "meta" && key !== "notes" && field.length > 2000) throw new Error(`${key}.${name}: chuỗi không hợp lệ.`); copy[name] = field; }
          else if (numbers.has(name)) { if (!Number.isFinite(field) || field < 0 || field > Number.MAX_SAFE_INTEGER) throw new Error(`${key}.${name}: số không hợp lệ.`); copy[name] = field; }
          else if (flags.has(name)) { if (typeof field !== "boolean") throw new Error(`${key}.${name}: boolean không hợp lệ.`); copy[name] = field; }
          else if (name === "tags") { if (!Array.isArray(field) || field.length > 12 || field.some((tag) => typeof tag !== "string" || tag.length > 200)) throw new Error("Nhãn backup không hợp lệ."); copy.tags = field.slice(); }
        }
        if (!copy.id || /[\u0000-\u001f]/.test(copy.id) || ids.has(copy.id) || typeof copy.title !== "string" || !copy.title.trim()) throw new Error(`${key}: thiếu hoặc trùng id/tiêu đề.`); ids.add(copy.id);
        if (copy.column && !Object.prototype.hasOwnProperty.call(COLUMNS, copy.column) || copy.priority && !["high", "normal", "low"].includes(copy.priority)) throw new Error("Trạng thái/ưu tiên backup không hợp lệ.");
        for (const name of ["date", "at", "updatedAt", "notifiedFor"]) if (copy[name] && !Number.isFinite(new Date(copy[name]).getTime())) throw new Error("Ngày backup không hợp lệ.");
        if (key === "calendar" && copy.duration !== undefined && (copy.duration < 5 || copy.duration > 1440)) throw new Error("Thời lượng backup không hợp lệ.");
        if (key === "bookmark") validPublicURL(copy.meta); if (key === "pinned-tools" && !availableTools().some((tool) => tool.name === copy.title)) throw new Error("Công cụ ghim trong backup không tồn tại.");
        return copy;
      });
    }
    if (payload.data.preferences) {
      const pref = payload.data.preferences; ownObject(pref, new Set(["theme", "density", "language", "reducedMotion", "highContrast"]));
      if (pref.theme !== undefined && !["system", "light", "dark"].includes(pref.theme) || pref.density !== undefined && !["comfortable", "compact"].includes(pref.density) || pref.language !== undefined && !["vi", "en"].includes(pref.language) || ["reducedMotion", "highContrast"].some((key) => pref[key] !== undefined && typeof pref[key] !== "boolean")) throw new Error("Preferences backup không hợp lệ."); output.preferences = { ...pref };
    }
    if (payload.data.timers) {
      ownObject(payload.data.timers, new Set(["pomodoro", "stopwatch", "countdown", "focus-mode"])); output.timers = {};
      for (const [key, timer] of Object.entries(payload.data.timers)) {
        ownObject(timer, new Set(["version", "status", "phase", "focusMinutes", "breakMinutes", "durationMs", "remainingMs", "elapsedMs", "anchor", "laps"]));
        if (timer.version !== 1 || !["idle", "running", "paused", "complete"].includes(timer.status) || !["focus", "break"].includes(timer.phase) || ["focusMinutes", "breakMinutes", "durationMs", "remainingMs", "elapsedMs"].some((name) => !Number.isFinite(timer[name]) || timer[name] < 0 || timer[name] > 31536000000) || timer.focusMinutes < 1 || timer.focusMinutes > 720 || timer.breakMinutes < 1 || timer.breakMinutes > 180 || timer.durationMs > 43200000 || timer.remainingMs > 43200000 || timer.anchor !== null && (!Number.isFinite(timer.anchor) || timer.anchor < 0 || timer.anchor > Date.now() + 86400000) || timer.status === "running" && timer.anchor === null || !Array.isArray(timer.laps) || timer.laps.length > 100 || timer.laps.some((lap) => !Number.isFinite(lap) || lap < 0 || lap > 31536000000)) throw new Error("Timer backup không hợp lệ.");
        output.timers[key] = { ...timer, laps: timer.laps.slice() };
      }
    }
    return { version: 1, data: output };
  }
  const backupAdapter = Object.freeze({
    export(options = {}) { const store = backupRead(options.owner), data = {}; for (const key of BACKUP_KEYS) if (store[key] !== undefined) data[key] = store[key]; const payload = normalizeBackup({ version: 1, data }, options); if (new TextEncoder().encode(JSON.stringify(payload)).length > Math.min(4 * 1024 * 1024, options.maxBytes || Infinity)) throw new Error("Backup vượt dung lượng đã chọn."); return payload; },
    normalize: normalizeBackup,
    import(payload, options = {}) { const normalized = normalizeBackup(payload, options), owner = backupOwner(options.owner), strategy = options.strategy || "merge"; if (!["merge", "skip", "replace"].includes(strategy)) throw new Error("Chiến lược nhập Utility không hợp lệ."); const store = backupRead(owner);
      if (strategy === "replace") for (const key of BACKUP_KEYS) delete store[key];
      for (const [key, incoming] of Object.entries(normalized.data)) {
        if (BACKUP_ROWS.includes(key) && strategy !== "replace") { const existing = Array.isArray(store[key]) ? store[key] : [], map = new Map(existing.map((item) => [item.id, item])); for (const item of incoming) if (strategy === "merge" || !map.has(item.id)) map.set(item.id, item); if (map.size > 250) throw new Error(`${key}: kết quả nhập vượt 250 mục; chưa ghi dữ liệu.`); store[key] = [...map.values()]; }
        else if (strategy !== "skip" || store[key] === undefined) store[key] = incoming;
      }
      backupOwner(owner); try { localStorage.setItem(`${STORE_KEY}.${owner}`, JSON.stringify(store)); } catch { throw new Error("Không lưu được backup Utility; dữ liệu cũ chưa bị thay thế."); }
      if (runtime.root && runtime.scope === owner) { const tool = byId.get(runtime.root.dataset.utTool); if (tool) renderList(runtime.root, tool); applyPreferences(runtime.root); renderDashboard(runtime.root); }
      return { records: BACKUP_ROWS.reduce((count, key) => count + (normalized.data[key]?.length || 0), 0) };
    },
    history(options = {}) { const store = backupRead(options.owner); return (Array.isArray(store.activity) ? store.activity : []).slice(0, Math.max(1, Math.min(250, options.limit || 100))).filter((item) => byId.has(item.tool) && typeof item.action === "string" && /^[a-z0-9-]{1,100}$/.test(item.action) && Number.isFinite(new Date(item.at).getTime())).map((item) => ({ id: String(item.id).slice(0, 150), source: "utility", tool: item.tool, action: item.action, at: item.at })); }
  });
  global.HHAllToolState?.registerBackupScope?.("utility", backupAdapter);
  global.HHUtilityTools = Object.freeze({ manifests: () => manifests.map((item) => ({ ...item })), supports: (value) => byId.has(value) || byName.has(value) || byId.has(slug(value)), mount, cleanup, safeCalculate, convertUnit, parseTimestamp, compareLines, calendarICS, calendarDays, markdownHTML, jsonTree, jsonPointerValue, CSV_LIMITS, parseCSV, serializeCSV, csvToJSON, jsonToCSV, evaluateRegex, HASH_LIMITS, computeDigest, secureRandomIndex, passwordConfig, generatePasswordBatch, timerSnapshot, formatDuration, backupAdapter, accountScope });
})(window);
