    const $ = (id) => document.getElementById(id);
    let currentParts = [];
    let batchRows = [];
    function setStatus(text) { $("status").textContent = text; }
    function words(text) { return (text.match(/[\\p{L}\\p{N}]+/gu) || []); }
    function clean(text) {
      return text.replace(/\\d{1,2}:\\d{2}:\\d{2}[,.]\\d{3}\\s*-->\\s*\\d{1,2}:\\d{2}:\\d{2}[,.]\\d{3}/g, "")
        .replace(/^\\d+$/gm, "").replace(/[ \\t]+/g, " ").replace(/\\n{3,}/g, "\\n\\n").trim();
    }
    function splitParts(text) {
      const size = Number($("partSize").value) || 1800;
      const chunks = [];
      let rest = text.trim();
      while (rest.length) {
        let cut = Math.min(size, rest.length);
        const dot = rest.lastIndexOf(".", cut);
        if (dot > size * .55) cut = dot + 1;
        chunks.push(rest.slice(0, cut).trim());
        rest = rest.slice(cut).trim();
      }
      return chunks;
    }
    function updateMeta() {
      const text = $("inputText").value;
      $("inputMeta").textContent = `${text.length} ký tự`;
      $("chars").textContent = text.length;
      $("words").textContent = words(text).length;
      $("mins").textContent = `${Math.max(0, words(text).length / 145).toFixed(1)}m`;
      $("partsCount").textContent = currentParts.length;
      $("outputMeta").textContent = `${currentParts.length} part`;
    }
    function download(name, text, type = "text/plain;charset=utf-8") {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([text], { type }));
      a.download = name;
      a.click();
      URL.revokeObjectURL(a.href);
    }
    function loadVoices() {
      const voices = speechSynthesis.getVoices();
      $("voiceSelect").innerHTML = voices.map((v, i) => `<option value="${i}">${v.name} - ${v.lang}</option>`).join("");
    }
    document.querySelectorAll(".tab").forEach((tab) => tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("active", x === tab));
      document.querySelectorAll(".tab-panel").forEach((x) => x.classList.toggle("active", x.id === tab.dataset.tab));
    }));
    $("inputText").addEventListener("input", updateMeta);
    $("textFile").addEventListener("change", async (e) => { const f = e.target.files[0]; if (!f) return; $("inputText").value = await f.text(); updateMeta(); setStatus(`Đã nạp ${f.name}`); });
    $("pasteText").addEventListener("click", async () => { $("inputText").value = await navigator.clipboard.readText(); updateMeta(); setStatus("Đã dán clipboard."); });
    $("cleanText").addEventListener("click", () => { $("inputText").value = clean($("inputText").value); updateMeta(); setStatus("Đã dọn text/SRT."); });
    $("loadDemo").addEventListener("click", () => { $("inputText").value = "Đêm xuống rất chậm. Bên ngoài cửa sổ, tiếng mưa rơi đều như một bản nhạc cũ. Người kể chuyện hạ giọng, để từng câu chữ đi qua thật nhẹ."; updateMeta(); setStatus("Đã nạp mẫu thử."); });
    $("makeParts").addEventListener("click", () => { currentParts = splitParts(clean($("inputText").value)); $("outputText").value = currentParts.map((p, i) => `--- PART ${i + 1} ---\\n${p}`).join("\\n\\n"); updateMeta(); setStatus("Đã chia part."); });
    $("makeSsml").addEventListener("click", () => { const text = clean($("inputText").value); $("outputText").value = `<speak>\\n  <prosody rate="${$("rate").value}" pitch="${$("pitch").value}">\\n${text}\\n  </prosody>\\n</speak>`; setStatus("Đã tạo SSML/prompt voice."); });
    $("speakPreview").addEventListener("click", () => { const u = new SpeechSynthesisUtterance($("inputText").value.slice(0, 1200)); const voices = speechSynthesis.getVoices(); u.voice = voices[Number($("voiceSelect").value)] || null; u.rate = Number($("rate").value); u.pitch = Number($("pitch").value); u.volume = Number($("volume").value); speechSynthesis.cancel(); speechSynthesis.speak(u); setStatus("Đang đọc thử bằng trình duyệt."); });
    $("stopSpeak").addEventListener("click", () => { speechSynthesis.cancel(); setStatus("Đã dừng đọc."); });
    $("downloadTxt").addEventListener("click", () => download("voice-clean-text.txt", clean($("inputText").value)));
    $("downloadParts").addEventListener("click", () => download("voice-parts.json", JSON.stringify(currentParts, null, 2), "application/json;charset=utf-8"));
    $("saveProject").addEventListener("click", () => { const data = { projectName: $("projectName").value, text: $("inputText").value, settings: { engine: $("engine").value, voice: $("voiceSelect").value, rate: $("rate").value, pitch: $("pitch").value, volume: $("volume").value }, parts: currentParts }; localStorage.setItem("hh-voice-studio-project", JSON.stringify(data)); $("projectReport").textContent = JSON.stringify(data, null, 2); setStatus("Đã lưu dự án local."); });
    $("exportProject").addEventListener("click", () => download("hh-voice-studio-project.json", localStorage.getItem("hh-voice-studio-project") || "{}", "application/json;charset=utf-8"));
    $("batchFiles").addEventListener("change", async (e) => { batchRows = []; for (const file of e.target.files) { const text = clean(await file.text()); batchRows.push({ name: file.name, chars: text.length, words: words(text).length, parts: splitParts(text).length }); } $("batchReport").textContent = JSON.stringify(batchRows, null, 2); setStatus(`Đã nạp ${batchRows.length} file batch.`); });
    $("runBatch").addEventListener("click", () => { $("batchReport").textContent = JSON.stringify(batchRows, null, 2); setStatus("Đã phân tích batch."); });
    $("downloadBatch").addEventListener("click", () => download("voice-batch-manifest.json", JSON.stringify(batchRows, null, 2), "application/json;charset=utf-8"));
    speechSynthesis.onvoiceschanged = loadVoices;
    loadVoices();
    updateMeta();
