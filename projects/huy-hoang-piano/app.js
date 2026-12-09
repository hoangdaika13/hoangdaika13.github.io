    const $ = (id) => document.getElementById(id);
    let currentImage = null;
    let thumbnailImage = null;
    let lastVideoBlob = null;
    let activeRecorder = null;
    let activeAudio = null;
    let renderCancelled = false;

    const openaiBody = `{
  "model": "gpt-image-1",
  "prompt": "{{prompt}}",
  "size": "1536x1024"
}`;
    const geminiBody = `{
  "contents": [
    {
      "parts": [
        {
          "text": "{{prompt}}"
        }
      ]
    }
  ],
  "generationConfig": {
    "responseModalities": ["TEXT", "IMAGE"]
  }
}`;
    const stabilityBody = `{
  "text_prompts": [
    {
      "text": "{{prompt}}",
      "weight": 1
    },
    {
      "text": "{{negative}}",
      "weight": -1
    }
  ],
  "cfg_scale": 7,
  "height": 768,
  "width": 1344,
  "samples": 1,
  "steps": 30
}`;
    const replicateBody = `{
  "version": "black-forest-labs/flux-schnell",
  "input": {
    "prompt": "{{prompt}}",
    "aspect_ratio": "16:9",
    "output_format": "png"
  }
}`;
    const huggingFaceBody = `{
  "inputs": "{{prompt}}",
  "parameters": {
    "negative_prompt": "{{negative}}"
  }
}`;
    const sdBody = `{
  "prompt": "{{prompt}}",
  "negative_prompt": "{{negative}}",
  "width": 1280,
  "height": 720,
  "steps": 24,
  "cfg_scale": 6
}`;

    function brief() {
      return {
        concept: $("concept").value.trim(),
        channelPreset: $("channelPreset").value,
        videoGoal: $("videoGoal").value,
        finalLength: $("finalLength").value,
        duration: Number($("duration").value),
        resolution: $("resolution").value,
        pianoStyle: $("pianoStyle").value,
        tempo: $("tempo").value,
        keySig: $("keySig").value,
        rainMood: $("rainMood").value,
        visualStyle: $("visualStyle").value.trim(),
        thumbA: $("thumbA").value.trim(),
        thumbB: $("thumbB").value.trim(),
        thumbStyle: $("thumbStyle").value,
        thumbPos: $("thumbPos").value,
        motionPreset: $("motionPreset").value,
        loopSafety: $("loopSafety").value,
        longHours: $("longHours") ? $("longHours").value : "3",
        exportResolution: $("exportResolution") ? $("exportResolution").value : "1920x1080",
        exportFps: $("exportFps") ? $("exportFps").value : "30",
        exportContainer: $("exportContainer") ? $("exportContainer").value : "mp4",
        gpuCodec: $("gpuCodec") ? $("gpuCodec").value : "hevc_nvenc",
        encoderPreset: $("encoderPreset") ? $("encoderPreset").value : "p4",
        renderQuality: $("renderQuality") ? $("renderQuality").value : "21",
        bitrateMode: $("bitrateMode") ? $("bitrateMode").value : "cq",
        videoMbps: $("videoMbps") ? $("videoMbps").value : "8",
        videoProfile: $("videoProfile") ? $("videoProfile").value : "auto",
        audioBitrate: $("audioBitrate") ? $("audioBitrate").value : "192k",
        longMotionMode: $("longMotionMode") ? $("longMotionMode").value : "still",
        musicProvider: $("musicProvider") ? $("musicProvider").value : "elevenlabs",
        musicClipLength: $("musicClipLength") ? $("musicClipLength").value : "120",
        musicOutputMode: $("musicOutputMode") ? $("musicOutputMode").value : "instrumental",
        sleepSafety: $("sleepSafety") ? $("sleepSafety").value : "maximum",
        publishCadence: $("publishCadence") ? $("publishCadence").value : "3 video / tuần",
        productFormat: $("productFormat") ? $("productFormat").value : "Video thường 3 giờ",
        brandVoice: $("brandVoice") ? $("brandVoice").value : "Êm dịu, chữa lành, cao cấp",
        simplicityLevel: $("simplicityLevel") ? $("simplicityLevel").value : "Tối giản nhất để ra video nhanh"
      };
    }

    const presetData = {
      alex: {
        concept: "Fall into sleep instantly with rain sounds and soft piano",
        visual: "cozy dark bedroom, rainy window, moonlight, forest lake view, soft bedside lamp, neon pink-blue glow",
        rain: "Mưa nhẹ bên cửa sổ",
        piano: "Piano mưa đêm rất chậm",
        tempo: "Rất chậm 45-55 BPM",
        key: "F trưởng / D thứ",
        motion: "rain",
        thumbA: "FALL ASLEEP FAST",
        thumbB: "RAIN + PIANO"
      },
      soul: {
        concept: "Soft rain and nostalgic piano for stress relief and deep focus",
        visual: "rainy old window, quiet desk, warm lamp, nostalgic night, soft blue-pink glow, peaceful reading room",
        rain: "Mưa rừng mềm",
        piano: "Piano nostalgic hoài niệm",
        tempo: "Chậm 56-68 BPM",
        key: "C trưởng / A thứ",
        motion: "fog",
        thumbA: "STRESS RELIEF",
        thumbB: "SOFT RAIN"
      },
      soothing: {
        concept: "Beautiful relaxing piano music with flowing water sounds for sleep and meditation",
        visual: "peaceful waterfall, green forest, soft sunrise mist, calm river, gentle pink sunlight, premium nature relaxation",
        rain: "Mưa đêm trên mặt hồ",
        piano: "Piano thiên nhiên nước chảy",
        tempo: "Chậm 56-68 BPM",
        key: "Ngũ cung êm dịu",
        motion: "waterfall",
        thumbA: "RELAXING PIANO",
        thumbB: "WATER SOUNDS"
      },
      kno: {
        concept: "Long calm piano collection for deep sleep and study",
        visual: "anime-inspired cozy night room, piano near window, soft stars, dreamy moonlight, premium calm collection cover",
        rain: "Không mưa, room tone nhẹ",
        piano: "Piano deep sleep 8 giờ",
        tempo: "Rubato tự do",
        key: "F trưởng / D thứ",
        motion: "stars",
        thumbA: "DEEP SLEEP",
        thumbB: "PIANO COLLECTION"
      },
      morning: {
        concept: "Fresh morning piano with birds, water and soft nature ambience for study",
        visual: "fresh morning window, soft sunlight, garden, piano room, flowers, calm bright pastel pink-cyan glow",
        rain: "Không mưa, room tone nhẹ",
        piano: "Piano morning fresh",
        tempo: "Chậm 56-68 BPM",
        key: "C trưởng / A thứ",
        motion: "clouds",
        thumbA: "MORNING PIANO",
        thumbB: "STUDY MUSIC"
      },
      bgm: {
        concept: "Cozy cafe piano music for work, study and calm evening focus",
        visual: "warm coffee shop corner, rainy street window, piano jazz ambience, wooden table, soft lamp, cozy pink-cyan neon reflections",
        rain: "Mưa nhẹ bên cửa sổ",
        piano: "Piano cafe ấm áp",
        tempo: "Chậm 56-68 BPM",
        key: "C trưởng / A thứ",
        motion: "candle",
        thumbA: "COZY PIANO",
        thumbB: "WORK + STUDY"
      }
    };

    function applyChannelPreset() {
      const p = presetData[$("channelPreset").value];
      if (!p) return;
      $("concept").value = p.concept;
      $("visualStyle").value = p.visual;
      $("rainMood").value = p.rain;
      $("pianoStyle").value = p.piano;
      $("tempo").value = p.tempo;
      $("keySig").value = p.key;
      $("motionPreset").value = p.motion;
      $("thumbA").value = p.thumbA;
      $("thumbB").value = p.thumbB;
      generatePack();
    }

    function slug(text) {
      return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 80) || "huy_hoang_piano";
    }

    function imagePromptText() {
      const b = brief();
      return `YouTube relaxing piano video background, ${b.concept}, goal: ${b.videoGoal}, inspired by large sleep/relaxing piano channels, ${b.visualStyle}, ${b.rainMood}, ${b.pianoStyle}, calm long-form ${b.finalLength} ambience, soft moonlight, peaceful room or nature, subtle neon pink and blue glow, cinematic 16:9, premium relaxing piano channel aesthetic, no text, no watermark, no logo, no people staring at camera, safe for overnight sleep video.`;
    }

    function thumbnailPromptText() {
      const b = brief();
      return `YouTube thumbnail background for a relaxing piano video. Goal: ${b.videoGoal}. Main promise: ${b.thumbA}. Secondary idea: ${b.thumbB}. Visual: ${b.visualStyle}, ${b.rainMood}, ${b.pianoStyle}, premium sleep/relaxing piano channel style, high contrast, very readable on mobile, simple composition, one calm focal point, leave safe empty space for large text overlay, 16:9, 1280x720 style, no generated text, no watermark, no logo, no scary mood, no clutter.`;
    }

    function seoText() {
      const b = brief();
      return `GỢI Ý TIÊU ĐỀ
1. FALL INTO SLEEP INSTANTLY - Relaxing Sleep Music with Rain Sounds & Soft Piano
2. Deep Sleep Piano Music + Rain Sounds | Insomnia Relief, Fall Asleep Fast
3. ${b.concept} | Sleep Piano, Rain Sounds, Stress Relief Music
4. Relaxing Sleep Piano for Insomnia | Gentle Rain Sounds for Deep Sleep
5. Soft Piano Sleep Music + Rain | Calm Your Mind and Fall Asleep Fast

MÔ TẢ
Relax with ${b.pianoStyle.toLowerCase()}, gentle ambience, and a calm visual designed for ${b.videoGoal.toLowerCase()}, deep rest, stress relief, and long-form relaxation.

Audio direction:
- Piano: ${b.pianoStyle}, ${b.tempo}, ${b.keySig}
- Ambience: ${b.rainMood}
- Target length: ${b.finalLength}
- Mood: soft, repetitive, low distraction, safe for sleep

Best for:
- Falling asleep fast
- Deep sleep and insomnia relief
- Relaxation, stress relief, bedtime routine
- Calm background music while resting

This video is for relaxation and sleep support only. It is not medical advice.

HASHTAG
#SleepPiano #RainSounds #DeepSleepMusic #InsomniaRelief #RelaxingPiano #SleepMusic

TAG
sleep piano, relaxing sleep music, rain sounds, insomnia relief, deep sleep music, fall asleep fast, soft piano music, piano rain sounds, stress relief music, sleep instantly, relaxing piano, night rain, ${b.pianoStyle}, ${b.tempo}, ${b.keySig}

BÌNH LUẬN GHIM
What are you using this session for tonight: sleep, stress relief, insomnia, relaxation, or focus?`;
    }

    function pianoStyleGuide(style) {
      const guides = {
        "Piano ngủ": "very soft sleep piano, sparse right-hand motif, warm felt tone, long pedal, no bright attack",
        "Piano solo mềm": "gentle solo piano, simple emotional melody, soft dynamics, rounded high notes, no virtuoso runs",
        "Piano felt lofi": "felt piano lofi texture, muted hammer noise, intimate close-mic tone, subtle tape warmth",
        "Piano tối giản nền drone": "minimal piano over a soft drone bed, few notes, long silence, low distraction",
        "Piano mưa đêm rất chậm": "ultra slow rainy night piano, 2-4 note motif, very long decay, dark warm room mood",
        "Piano deep sleep 8 giờ": "deep sleep piano bed, nearly static harmony, seamless loop, no melodic surprise",
        "Piano chữa lành / healing": "healing piano, warm major/minor colors, gentle resolving chords, reassuring cadence",
        "Piano thiền spa": "spa meditation piano, slow open chords, airy reverb, calm breath-like phrasing",
        "Piano thiên nhiên nước chảy": "nature piano with flowing water feeling, gentle arpeggios, clear but soft upper register",
        "Piano cinematic êm dịu": "soft cinematic piano, emotional but restrained, wide reverb, no trailer intensity",
        "Piano emotional buồn nhẹ": "light melancholic piano, tender minor color, simple sad melody, comforting ending",
        "Piano nostalgic hoài niệm": "nostalgic piano, warm old-room feeling, slow rubato, memory-like motif",
        "Piano study focus": "focus piano, steady calm pulse, low repetition, no sudden dynamic changes",
        "Piano cafe ấm áp": "cozy cafe piano, warm voicings, gentle jazzy color, relaxed evening mood",
        "Piano morning fresh": "fresh morning piano, brighter soft chords, optimistic calm, clean airy tone",
        "Piano winter fireplace": "winter fireplace piano, warm low-mid register, gentle crackle-friendly space, cozy slow chords",
        "Piano fantasy dream": "dreamy fantasy piano, soft modal harmony, shimmering high notes, magical but calm",
        "Piano neoclassical mềm": "soft neoclassical piano, simple ostinato, elegant chord movement, restrained emotion",
        "Piano ambient pad": "piano blended with ambient pad, slow chord swells, no lead melody dominance",
        "Piano lullaby ru ngủ": "lullaby sleep piano, rocking 3/4 or 6/8 feel, childlike gentle motif, no bright bells",
        "Piano dark sleep tối giản": "dark minimal sleep piano, low register, very few notes, safe calm darkness, no horror",
        "Piano no melody sleep bed": "no-melody sleep bed, soft repeated chords, almost texture-only, maximum sleep safety",
        "Piano sad rain": "sad rain piano, tender minor chords, slow falling motif, emotional but not dramatic",
        "Piano midnight insomnia": "midnight insomnia piano, very low dynamics, dark blue room tone, comforting repeated harmony",
        "Piano warm room ambience": "warm room piano ambience, close felt piano, soft lamp mood, cozy low-mid voicings",
        "Piano crystal soft": "crystal soft piano, delicate high notes, glassy but gentle tone, long smooth reverb",
        "Piano ambient cinematic pad": "ambient cinematic piano with soft pad, wide space, slow harmonic movement, no climax",
        "Piano forest meditation": "forest meditation piano, natural breathing pace, open intervals, calm green soundscape",
        "Piano ocean sleep waves": "ocean sleep piano, wave-like arpeggio motion, slow swell and release, relaxed low end",
        "Piano prayer healing": "prayer-like healing piano, simple sacred cadence, warm sustained chords, peaceful resolution",
        "Piano binaural sleep bed": "sleep piano designed for binaural/low ambience layering, ultra-stable dynamics, minimal melody",
        "Piano no-drama focus": "focus piano with no drama, steady low-energy pulse, clear repetition, no emotional peaks",
        "Piano soft romantic sleep": "soft romantic sleep piano, tender chords, gentle longing, no big chorus or dramatic swell",
        "Piano lonely cabin night": "lonely cabin night piano, warm fireplace mood, sparse low notes, intimate winter silence",
        "Piano moonlight lake": "moonlight lake piano, reflective arpeggios, calm water-like timing, silver-blue ambience",
        "Piano Japanese garden calm": "Japanese garden calm piano, pentatonic touches, open space, respectful non-cliche serenity",
        "Piano soft anime night": "soft anime night piano, dreamy nostalgic harmony, gentle high-register motif, calm bedroom mood",
        "Piano library study rain": "library study rain piano, quiet steady voicings, unobtrusive focus texture, no hooky melody",
        "Piano fireplace Christmas calm": "fireplace Christmas calm piano, warm seasonal chords, soft nostalgic comfort, no jingle energy",
        "Piano angelic soft pad": "angelic piano with soft pad, airy major colors, slow glowing chords, peaceful spiritual tone",
        "Piano ultra sparse meditation": "ultra sparse meditation piano, single notes and long silence, deep breath pacing, maximum calm",
        "Piano brown noise layer": "piano composed to sit above brown noise, low-mid warmth, simple chords, very stable dynamics"
      };
      return guides[style] || "soft relaxing piano, sparse notes, warm tone, long reverb, safe for sleep";
    }

    function compositionText() {
      const b = brief();
      const styleGuide = pianoStyleGuide(b.pianoStyle);
      return `GÓI SÁNG TÁC PIANO
Phong cách: ${b.pianoStyle}
Mô tả âm sắc: ${styleGuide}
Tempo: ${b.tempo}
Tông: ${b.keySig}

LUẬT SÁNG TÁC
1. Motif 3-5 nốt, rất chậm, dễ loop.
2. Tay trái thưa: quãng năm mở hoặc hợp âm rải thật mềm.
3. Không chạy nốt nhanh, không piano trailer kịch tính, không beat pop.
4. Biến thể rất nhỏ sau mỗi 16 ô nhịp.
5. Chừa khoảng lặng và đuôi pedal dài.
6. Mưa phải đều, nhẹ, không sấm.

LUẬT THUMBNAIL TỪ CÁC KÊNH LỚN
1. Lời hứa phải đọc rõ trên điện thoại: 2-4 từ, tương phản cao.
2. Chỉ một ý chính: giường/cửa sổ/mưa/piano/trăng. Không nhồi chi tiết.
3. Nền tối + glow hồng xanh ấm thường hợp video ngủ hơn cảnh sáng ban ngày.
4. Chữ nằm trong vùng an toàn, tránh chữ phụ quá nhỏ.
5. Chuẩn bị 2 bản A/B: bản chữ mạnh và bản tối giản cao cấp.

LUẬT MOTION
1. Chuyển động gần như vô hình cho giấc ngủ: mưa, glow, sương, phản chiếu hoặc zoom rất chậm.
2. Loop không được lộ điểm cắt, tránh reset hạt đột ngột.
3. Không nhấp nháy, không camera nhanh, không strobe tương phản mạnh.
4. Xuất 16:9. Test loop 60 giây trước, ổn rồi mới render dài.

PROMPT TẠO NHẠC AI
Create a long-form ${b.pianoStyle} track for ${b.videoGoal}. Style details: ${styleGuide}. Target final video length: ${b.finalLength}. ${b.tempo}, ${b.keySig}, warm felt piano, sparse notes, long pedal decay, gentle ambience (${b.rainMood}), no drums, no sudden changes, no dramatic melody, seamless loop, peaceful overnight mood.`;
    }

    function pianoStylePackText() {
      const b = brief();
      const styleGuide = pianoStyleGuide(b.pianoStyle);
      return `PHONG CÁCH ĐANG CHỌN
${b.pianoStyle}

ÂM SẮC / CÁCH CHƠI
${styleGuide}

PROMPT NHẠC NGẮN
Create ${b.pianoStyle} for ${b.videoGoal}. ${styleGuide}. ${b.tempo}, ${b.keySig}, ${b.rainMood}, seamless long loop, no drums, no sudden changes, no vocals, peaceful overnight mood.

KIỂM TRA TRƯỚC KHI XUẤT
1. Melody không quá nổi bật.
2. Không có đoạn cao trào.
3. Âm lượng mưa/ambience không che piano.
4. Loop 60 giây không lộ điểm cắt.
5. Nghe nhỏ vẫn êm, không gắt tai.`;
    }

    function musicPromptText() {
      const b = brief();
      const styleGuide = pianoStyleGuide(b.pianoStyle);
      const modeText = {
        instrumental: "instrumental piano only, no vocals, no lyrics",
        "piano-rain": "instrumental piano with gentle rain ambience, no vocals, no lyrics",
        "piano-pad": "instrumental piano with soft ambient pad or drone, no vocals, no lyrics",
        "piano-only": "clean solo piano, no ambience, no vocals, no lyrics"
      }[b.musicOutputMode] || "instrumental piano, no vocals";
      const safetyText = {
        maximum: "maximum sleep safety: no climax, no sudden notes, no percussion, no bright attack, no dramatic melody",
        balanced: "balanced sleep-safe arrangement: gentle motif, soft dynamics, no sudden changes",
        emotional: "slightly more emotional but still calm, no big chorus, no cinematic trailer build"
      }[b.sleepSafety] || "safe for sleep";
      return `Create a ${b.musicClipLength}-second seamless loop for a long YouTube sleep/relaxing piano video.

Main style: ${b.pianoStyle}
Style details: ${styleGuide}
Mode: ${modeText}
Goal: ${b.videoGoal}
Tempo: ${b.tempo}
Key / scale: ${b.keySig}
Ambience: ${b.rainMood}
Safety: ${safetyText}

Composition rules:
- Sparse piano notes, long pedal decay, soft felt tone.
- Keep the dynamic range stable and low.
- Make the final 8 seconds compatible with the first 8 seconds for seamless looping.
- Avoid vocals, lyrics, drums, bass drops, risers, stingers, scary tones, sharp high notes, and dramatic chord changes.
- Leave space for rain/water/room ambience.
- Suitable for repeating into a ${b.finalLength} video without listener fatigue.

Output target: high-quality MP3 or WAV, 48 kHz preferred, stereo.`;
    }

    function musicApiJsonText() {
      const b = brief();
      const prompt = musicPromptText();
      if (b.musicProvider === "elevenlabs") {
        return `ELEVENLABS MUSIC API - JSON MẪU
{
  "prompt": ${JSON.stringify(prompt)},
  "duration_seconds": ${Number(b.musicClipLength)},
  "output_format": "mp3_44100_192",
  "music_type": "instrumental"
}

GỢI Ý LUỒNG DÙNG
1. Lấy API key từ tài khoản ElevenLabs.
2. Gửi prompt tới endpoint Music API theo tài liệu hiện tại của ElevenLabs.
3. Lưu audio trả về thành music_loop.mp3.
4. Nghe test loop 2-3 lần.
5. Dùng music_loop.mp3 làm audio.mp3 trong file render CUDA/NVENC.`;
      }
      if (b.musicProvider === "suno") {
        return `SUNO / UDIO - QUY TRÌNH THỦ CÔNG HOẶC API BÊN THỨ BA
1. Copy prompt nhạc.
2. Chọn instrumental / no vocal nếu dịch vụ có tùy chọn.
3. Tạo 2-4 biến thể, chọn bản ít cao trào nhất.
4. Tải MP3/WAV.
5. Cắt đoạn loop tốt nhất 2-10 phút.
6. Đổi tên thành audio.mp3 để render video dài.

LƯU Ý
- API chính thức/khả dụng có thể thay đổi theo gói và từng thời điểm.
- Luôn kiểm tra quyền thương mại trước khi upload YouTube.`;
      }
      if (b.musicProvider === "stableaudio") {
        return `STABLE AUDIO / AUDIO MODEL KHÁC - JSON MẪU CHUNG
{
  "prompt": ${JSON.stringify(prompt)},
  "duration": ${Number(b.musicClipLength)},
  "format": "mp3",
  "sample_rate": 48000,
  "channels": 2
}

Mục tiêu: tạo clip piano không vocal, loop được, sau đó đổi tên thành audio.mp3.`;
      }
      return `PROMPT THỦ CÔNG
Copy prompt ở khung bên trái vào công cụ AI music bạn dùng.

Sau khi có file:
1. Tải MP3/WAV.
2. Nghe kiểm tra cao trào, tiếng gắt, vocal ẩn.
3. Đổi tên thành audio.mp3.
4. Dùng RENDER_DAI_CUDA_NVIDIA.bat để render video dài.`;
    }

    function musicPlanText() {
      return `KẾ HOẠCH TẠO NHẠC MP3

${musicPromptText()}

------------------------------

${musicApiJsonText()}`;
    }

    function readinessScore() {
      const checks = [
        $("concept").value.trim().length >= 18,
        $("imagePrompt").value.trim().length >= 80,
        $("thumbnailPrompt").value.trim().length >= 80,
        $("thumbA").value.trim().length >= 4 && $("thumbA").value.trim().length <= 24,
        $("thumbB").value.trim().length >= 4 && $("thumbB").value.trim().length <= 24,
        Number($("duration").value) >= 30,
        Number($("zoom").value) <= 8,
        Number($("rainFx").value) >= 25,
        $("seoPack").textContent.trim().length >= 500,
        $("resolution").value.includes("x")
      ];
      const passed = checks.filter(Boolean).length;
      return Math.round((passed / checks.length) * 100);
    }

    function checklistText() {
      const b = brief();
      const score = readinessScore();
      return `CHECKLIST XUẤT BẢN NHANH
[${score >= 80 ? "x" : " "}] Điểm sẵn sàng tối thiểu 80%.
[${b.concept.length >= 18 ? "x" : " "}] Ý tưởng rõ: ${b.concept}
[${$("imagePrompt").value.length >= 80 ? "x" : " "}] Prompt ảnh nền đủ chi tiết.
[${$("thumbnailPrompt").value.length >= 80 ? "x" : " "}] Prompt thumbnail có vùng trống để phủ chữ.
[${b.thumbA.length <= 24 ? "x" : " "}] Chữ thumbnail 1 ngắn, dễ đọc: ${b.thumbA}
[${b.thumbB.length <= 24 ? "x" : " "}] Chữ thumbnail 2 ngắn, dễ đọc: ${b.thumbB}
[ ] Đã render thử 30-60 giây và xem loop không giật.
[ ] Đã nghe audio bằng tai nghe: không có tiếng gắt, click, sấm, cao tần khó ngủ.
[ ] Đã xuất thumbnail 1280x720 và kiểm tra trên màn hình điện thoại.
[ ] Đã copy title, mô tả, tag, bình luận ghim.
[ ] Đã đặt tên file đúng để dễ quản lý.

ƯU TIÊN NHANH
1. Nếu cần ra sản phẩm ngay: dùng ảnh có sẵn + render 60 giây loop + xuất WebM.
2. Nếu muốn đẹp hơn: tạo 2 thumbnail A/B, đổi chữ chính và màu glow.
3. Nếu làm video dài: render ngắn trước, sau đó nhân loop trong editor hoặc render bản dài khi máy rảnh.`;
    }

    function descriptionText() {
      const b = brief();
      return `${b.concept}

Relax with ${b.pianoStyle.toLowerCase()}, ${b.rainMood.toLowerCase()}, and a calm long-form visual designed for ${b.videoGoal.toLowerCase()}.

This session is made for:
- Falling asleep faster
- Deep sleep and bedtime relaxation
- Stress relief after a long day
- Gentle study, reading, meditation, or calm background music

Music direction:
- Piano: ${b.pianoStyle}
- Tempo: ${b.tempo}
- Key / scale: ${b.keySig}
- Ambience: ${b.rainMood}
- Final format: ${b.productFormat}
- Brand voice: ${b.brandVoice}

For the best experience, keep the volume low and let the music stay in the background.

This video is for relaxation and sleep support only. It is not medical advice.

#SleepPiano #RainSounds #DeepSleepMusic #RelaxingPiano #InsomniaRelief #HuyHoangPiano`;
    }

    function chaptersText() {
      const b = brief();
      const base = slug(b.concept);
      return `TIMESTAMP GỢI Ý
00:00 Soft piano and rain begins
10:00 Calm mind, slow breathing
30:00 Deep sleep piano ambience
01:00:00 Gentle rain for insomnia relief
02:00:00 Long peaceful sleep loop
03:00:00 End of main session

TÊN FILE NÊN DÙNG
Video: ${base}_${b.motionPreset}_${b.resolution}_${b.duration}s.webm
Thumbnail A: ${base}_thumb_big_text.png
Thumbnail B: ${base}_thumb_minimal.png
SEO: ${base}_seo_pack.txt
Project: ${base}_project.json

QUY ƯỚC THƯ MỤC
01_assets
02_audio
03_render_test
04_final_video
05_thumbnail
06_seo`;
    }

    function scheduleText() {
      const b = brief();
      const ideas = [
        "Rainy bedroom sleep piano",
        "Forest lake night piano",
        "Cozy window rain piano",
        "Waterfall meditation piano",
        "Moonlight deep sleep piano",
        "Cafe study soft piano",
        "No talking insomnia piano"
      ];
      return ideas.map((idea, index) => {
        const day = index + 1;
        return `Ngày ${day}: ${idea}
- Format: ${b.productFormat}
- Motion: ${b.motionPreset}
- Thumbnail: ${index % 2 ? "tối giản cao cấp" : "chữ lớn promise rõ"}
- Việc chính: prompt ảnh -> render test -> thumbnail -> SEO -> upload`;
      }).join("\n\n") + `\n\nTần suất đang chọn: ${b.publishCadence}
Mức tối giản: ${b.simplicityLevel}`;
    }

    function studioPackText() {
      return [
        checklistText(),
        "------------------------------",
        "MÔ TẢ YOUTUBE",
        descriptionText(),
        "------------------------------",
        chaptersText(),
        "------------------------------",
        "LỊCH SẢN XUẤT",
        scheduleText()
      ].join("\n\n");
    }

    function longDurationSeconds() {
      return Number($("longHours").value) * 3600;
    }

    function exportSize() {
      const parts = $("exportResolution").value.split("x").map(Number);
      return { w: parts[0], h: parts[1] };
    }

    function youtubeMbps() {
      const { h } = exportSize();
      const fps = Number($("exportFps").value);
      const highFps = fps > 30;
      if (h >= 2160) return highFps ? 68 : 45;
      if (h >= 1440) return highFps ? 24 : 16;
      if (h >= 1080) return highFps ? 12 : 8;
      return highFps ? 7 : 5;
    }

    function bitrateSettings() {
      const b = brief();
      const mode = b.bitrateMode;
      const mbps = mode === "manual" ? Number(b.videoMbps || 8) : youtubeMbps();
      if (mode === "cq") {
        return {
          bitrate: b.gpuCodec === "hevc_nvenc" || b.gpuCodec === "av1_nvenc" ? "3500k" : "5500k",
          maxrate: b.gpuCodec === "hevc_nvenc" || b.gpuCodec === "av1_nvenc" ? "6500k" : "9000k",
          bufsize: b.gpuCodec === "hevc_nvenc" || b.gpuCodec === "av1_nvenc" ? "13000k" : "18000k"
        };
      }
      return {
        bitrate: `${mbps * 1000}k`,
        maxrate: `${Math.round(mbps * 1.6) * 1000}k`,
        bufsize: `${Math.round(mbps * 3.2) * 1000}k`
      };
    }

    function ffmpegVideoFilter() {
      const mode = $("longMotionMode").value;
      const { w, h } = exportSize();
      const fps = $("exportFps").value;
      if (mode === "zoom") {
        const workW = Math.max(w, 2560);
        const workH = Math.max(h, 1440);
        return `scale=${workW}:${workH}:force_original_aspect_ratio=increase,crop=${workW}:${workH},zoompan=z='min(zoom+0.000015,1.06)':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=${w}x${h}:fps=${fps},format=yuv420p`;
      }
      return `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},fps=${fps},format=yuv420p`;
    }

    function videoCodecArgs() {
      const b = brief();
      const rate = bitrateSettings();
      const profile = b.videoProfile !== "auto" && b.gpuCodec !== "av1_nvenc" ? ` -profile:v ${b.videoProfile}` : "";
      if (b.gpuCodec === "libx264") {
        const crf = b.renderQuality;
        const preset = b.encoderPreset === "p1" ? "veryfast" : b.encoderPreset === "p7" ? "slow" : "medium";
        if (b.bitrateMode === "manual" || b.bitrateMode === "youtube") {
          return `-c:v libx264 -preset ${preset}${profile} -b:v ${rate.bitrate} -maxrate ${rate.maxrate} -bufsize ${rate.bufsize}`;
        }
        return `-c:v libx264 -preset ${preset}${profile} -crf ${crf}`;
      }
      if (b.bitrateMode === "manual" || b.bitrateMode === "youtube") {
        return `-c:v ${b.gpuCodec} -preset ${b.encoderPreset} -tune hq${profile} -rc vbr -b:v ${rate.bitrate} -maxrate ${rate.maxrate} -bufsize ${rate.bufsize}`;
      }
      return `-c:v ${b.gpuCodec} -preset ${b.encoderPreset} -tune hq${profile} -rc vbr -cq ${b.renderQuality} -b:v ${rate.bitrate} -maxrate ${rate.maxrate} -bufsize ${rate.bufsize}`;
    }

    function ffmpegCommandText() {
      const b = brief();
      const seconds = longDurationSeconds();
      const out = `${slug(b.concept)}_${b.longHours}h_${b.exportResolution}_${b.gpuCodec}.${b.exportContainer}`;
      const movflags = b.exportContainer === "mp4" || b.exportContainer === "mov" ? " -movflags +faststart" : "";
      return `ffmpeg -y -loop 1 -framerate ${b.exportFps} -i "background.png" -stream_loop -1 -i "audio.mp3" -t ${seconds} -vf "${ffmpegVideoFilter()}" ${videoCodecArgs()} -c:a aac -b:a ${b.audioBitrate} -ar 48000 -shortest${movflags} "${out}"`;
    }

    function longRenderGuideText() {
      const b = brief();
      return `QUY TRÌNH RENDER DÀI ỔN ĐỊNH
1. Cài FFmpeg bản có NVIDIA NVENC, hoặc đặt ffmpeg.exe vào thư mục tool.
2. Đổi tên ảnh nền cuối thành: background.png
3. Đổi tên file nhạc/mưa cuối thành: audio.mp3
4. Bấm "Tải file render .bat", đặt file .bat cùng thư mục với background.png và audio.mp3.
5. Chạy file .bat, chọn thời lượng ${b.longHours} tiếng.
6. Trong lúc render dài, không render bằng trình duyệt nữa.

THIẾT LẬP ĐANG CHỌN
- Thời lượng: ${b.longHours} tiếng
- Resolution/FPS: ${b.exportResolution} / ${b.exportFps} fps
- Container: ${b.exportContainer.toUpperCase()}
- Codec: ${b.gpuCodec}
- Preset: ${b.encoderPreset}
- Bitrate mode: ${b.bitrateMode}
- Chất lượng: CQ/CRF ${b.renderQuality}
- Audio: AAC ${b.audioBitrate}
- Motion dài: ${b.longMotionMode === "zoom" ? "zoom rất chậm, đẹp hơn nhưng nặng CPU hơn" : "ảnh tĩnh ổn định nhất"}
- Video test trong tool: ${b.duration} giây

LƯU Ý
- Tốc độ render có thể gần DaVinci nếu cùng dùng NVENC và motion nhẹ.
- Nếu chọn zoompan, FFmpeg phải tính hiệu ứng bằng CPU nhiều hơn nên sẽ chậm hơn ảnh tĩnh.
- 3-10 tiếng nên ưu tiên chế độ ảnh tĩnh + audio để máy chạy ổn định.
- Nếu muốn motion rõ, render nhiều đoạn 30-60 phút rồi ghép lại sẽ an toàn hơn render 10 tiếng một lần.
- Nếu máy không có NVIDIA/NVENC, đổi codec trong .bat sang libx264 nhưng render sẽ chậm hơn nhiều.`;
    }

    function longRenderBatText() {
      const b = brief();
      const seconds = longDurationSeconds();
      const out = `${slug(b.concept)}_${b.longHours}h_${b.exportResolution}_${b.gpuCodec}.${b.exportContainer}`;
      const rate = bitrateSettings();
      const args = videoCodecArgs();
      const movflags = b.exportContainer === "mp4" || b.exportContainer === "mov" ? "-movflags +faststart" : "";
      return `@echo off
setlocal
cd /d "%~dp0"
title Huy Hoang Piano - Render dai kieu DaVinci/NVENC

set "FFMPEG=ffmpeg"
if exist "%~dp0ffmpeg.exe" set "FFMPEG=%~dp0ffmpeg.exe"
if exist "%~dp0ffmpeg\\bin\\ffmpeg.exe" set "FFMPEG=%~dp0ffmpeg\\bin\\ffmpeg.exe"

echo.
echo HUY HOANG PIANO - RENDER VIDEO DAI KIEU DAVINCI BANG FFMPEG
echo.
echo Can co:
echo - background.png hoac sua bien IMG ben duoi
echo - audio.mp3 hoac sua bien AUD ben duoi
echo - FFmpeg co ho tro codec da chon
echo.

set "IMG=background.png"
set "AUD=audio.mp3"
set "OUT=${out}"
set "DURATION=${seconds}"
set "CODEC=${b.gpuCodec}"
set "FPS=${b.exportFps}"
set "RES=${b.exportResolution}"
set "PRESET=${b.encoderPreset}"
set "BITRATE=${rate.bitrate}"
set "MAXRATE=${rate.maxrate}"
set "BUFSIZE=${rate.bufsize}"
set "VF=${ffmpegVideoFilter()}"
set "VIDEO_ARGS=${args}"
set "AUDIO_BITRATE=${b.audioBitrate}"
set "MOVFLAGS=${movflags}"

if not exist "%IMG%" (
  echo Khong thay %IMG%
  set /p IMG=Nhap duong dan anh nen:
)

if not exist "%AUD%" (
  echo Khong thay %AUD%
  set /p AUD=Nhap duong dan audio mp3/wav:
)

if /i not "%CODEC%"=="libx264" (
"%FFMPEG%" -hide_banner -encoders | findstr /i "%CODEC%" >nul
if errorlevel 1 (
  echo.
  echo Khong thay encoder %CODEC%. Hay cai FFmpeg co NVIDIA NVENC/AV1 hoac doi CODEC thanh libx264.
  echo.
  pause
  exit /b 1
)
)

echo.
echo Bat dau render %DURATION% giay...
echo Resolution/FPS: %RES% / %FPS%
echo Codec: %CODEC%
echo Bitrate: %BITRATE%
echo Output: %OUT%
echo.

"%FFMPEG%" -y -loop 1 -framerate %FPS% -i "%IMG%" -stream_loop -1 -i "%AUD%" -t %DURATION% -vf "%VF%" %VIDEO_ARGS% -c:a aac -b:a %AUDIO_BITRATE% -ar 48000 -shortest %MOVFLAGS% "%OUT%"

echo.
if errorlevel 1 (
  echo Render bi loi. Kiem tra lai FFmpeg, codec NVENC, duong dan anh/audio.
) else (
  echo Render xong: %OUT%
)
pause`;
    }

    function updateLongRenderPack() {
      $("longRenderGuide").textContent = longRenderGuideText();
      $("longRenderCommand").textContent = ffmpegCommandText();
    }

    function updateDashboard() {
      const score = readinessScore();
      $("readyScore").textContent = score + "%";
      $("readyNote").textContent = score >= 85 ? "Có thể render/upload thử." : score >= 65 ? "Ổn, nên kiểm tra thumbnail và loop." : "Cần tạo prompt/SEO trước.";
      $("formatNote").textContent = $("resolution").value;
      $("loopNote").textContent = $("duration").value + "s";
      $("thumbNote").textContent = $("thumbStyle").value === "minimal" ? "Minimal" : "A/B";
      $("checklistPack").textContent = checklistText();
      $("schedulePack").textContent = scheduleText();
      $("descriptionPack").textContent = descriptionText();
      $("chaptersPack").textContent = chaptersText();
      updateLongRenderPack();
    }

    function generatePack() {
      $("imagePrompt").value = imagePromptText();
      $("thumbnailPrompt").value = thumbnailPromptText();
      $("seoPack").textContent = seoText() + "\n\n" + compositionText();
      $("pianoStylePack").textContent = pianoStylePackText();
      $("musicPromptPack").textContent = musicPromptText();
      $("musicApiPack").textContent = musicApiJsonText();
      makeProviderTemplate();
      drawPlaceholder();
      makeThumb();
      updateDashboard();
    }

    function makeProviderTemplate() {
      const provider = $("provider").value;
      if (provider === "openai") {
        $("endpoint").value = "https://api.openai.com/v1/images/generations";
        $("bodyTemplate").value = openaiBody;
      } else if (provider === "gemini") {
        $("endpoint").value = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent";
        $("bodyTemplate").value = geminiBody;
      } else if (provider === "stability") {
        $("endpoint").value = "https://api.stability.ai/v1/generation/stable-diffusion-xl-1024-v1-0/text-to-image";
        $("bodyTemplate").value = stabilityBody;
      } else if (provider === "replicate") {
        $("endpoint").value = "https://api.replicate.com/v1/predictions";
        $("bodyTemplate").value = replicateBody;
      } else if (provider === "huggingface") {
        $("endpoint").value = "https://api-inference.huggingface.co/models/black-forest-labs/FLUX.1-schnell";
        $("bodyTemplate").value = huggingFaceBody;
      } else if (provider === "sd") {
        $("endpoint").value = "http://127.0.0.1:7860/sdapi/v1/txt2img";
        $("bodyTemplate").value = sdBody;
      }
    }

    function fillTemplate(tpl) {
      return tpl
        .replaceAll("{{prompt}}", $("imagePrompt").value.replaceAll("\\", "\\\\").replaceAll('"', '\\"'))
        .replaceAll("{{thumbnail_prompt}}", $("thumbnailPrompt").value.replaceAll("\\", "\\\\").replaceAll('"', '\\"'))
        .replaceAll("{{negative}}", $("negativePrompt").value.replaceAll("\\", "\\\\").replaceAll('"', '\\"'));
    }

    function apiPayload(promptText) {
      const bodyText = $("bodyTemplate").value
        .replaceAll("{{prompt}}", promptText.replaceAll("\\", "\\\\").replaceAll('"', '\\"'))
        .replaceAll("{{thumbnail_prompt}}", promptText.replaceAll("\\", "\\\\").replaceAll('"', '\\"'))
        .replaceAll("{{negative}}", $("negativePrompt").value.replaceAll("\\", "\\\\").replaceAll('"', '\\"'));
      return {
        endpoint: $("endpoint").value.trim(),
        apiKey: $("apiKey").value.trim(),
        body: JSON.parse(bodyText),
        provider: $("provider").value
      };
    }

    async function generateImage() {
      $("imageStatus").textContent = "Đang tạo ảnh...";
      $("imageStatus").className = "status";
      try {
        const payload = apiPayload($("imagePrompt").value);
        const res = await fetch("/api/generate-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok || !data.image) throw new Error(data.error || "Khong lay duoc anh.");
        await loadImageUrl(data.image);
        $("imageStatus").textContent = "Đã tạo ảnh AI.";
        $("imageStatus").className = "status ok";
      } catch (err) {
        $("imageStatus").textContent = "Lỗi: " + err.message + ". Nếu mở file trực tiếp, hãy chạy start.bat để bật local proxy.";
        $("imageStatus").className = "status bad";
      }
    }

    async function generateThumbImage() {
      $("thumbStatus").textContent = "Đang tạo ảnh thumbnail AI...";
      $("thumbStatus").className = "status";
      try {
        const payload = apiPayload($("thumbnailPrompt").value);
        const res = await fetch("/api/generate-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok || !data.image) throw new Error(data.error || "Không lấy được ảnh thumbnail.");
        await loadThumbnailUrl(data.image);
        $("thumbStatus").textContent = "Đã tạo ảnh thumbnail AI.";
        $("thumbStatus").className = "status ok";
      } catch (err) {
        $("thumbStatus").textContent = "Lỗi: " + err.message + ". Nếu mở file trực tiếp, hãy chạy start.bat để bật local proxy.";
        $("thumbStatus").className = "status bad";
      }
    }

    function loadImageUrl(url) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => { currentImage = img; drawFrame(0); makeThumb(); resolve(); };
        img.onerror = reject;
        img.src = url;
      });
    }

    function loadThumbnailUrl(url) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => { thumbnailImage = img; makeThumb(); resolve(); };
        img.onerror = reject;
        img.src = url;
      });
    }

    function loadImageFile(file) {
      const url = URL.createObjectURL(file);
      loadImageUrl(url).then(() => $("renderStatus").textContent = "Đã tải ảnh nền.");
    }

    function canvasSize() {
      const [w, h] = $("resolution").value.split("x").map(Number);
      return { w, h };
    }

    function setupCanvas(canvas) {
      const { w, h } = canvasSize();
      canvas.width = w;
      canvas.height = h;
      return canvas.getContext("2d");
    }

    function drawCover(ctx, img, x, y, w, h) {
      const scale = Math.max(w / img.width, h / img.height);
      const sw = w / scale;
      const sh = h / scale;
      ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
    }

    function drawFrame(t) {
      const canvas = $("stage");
      const ctx = setupCanvas(canvas);
      const w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      if (currentImage) {
        const zoom = 1 + (Number($("zoom").value) / 100) * (0.5 + 0.5 * Math.sin(t * Math.PI * 2));
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.scale(zoom, zoom);
        ctx.translate(-w / 2, -h / 2);
        drawCover(ctx, currentImage, 0, 0, w, h);
        ctx.restore();
      } else {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, "#18081b");
        g.addColorStop(1, "#05030a");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#ff84d8";
        ctx.font = `${Math.round(w / 24)}px sans-serif`;
        ctx.fillText("Sleep Piano Rain", w * .08, h * .48);
      }
      const amount = Number($("rainFx").value);
      const preset = $("motionPreset").value;
      if (preset === "rain") drawRain(ctx, w, h, t, amount);
      if (preset === "candle") drawGlow(ctx, w, h, t, amount);
      if (preset === "lake") drawLake(ctx, w, h, t, amount);
      if (preset === "fog") drawFog(ctx, w, h, t, amount);
      if (preset === "leaves") drawLeaves(ctx, w, h, t, amount);
      if (preset === "piano") drawPianoPulse(ctx, w, h, t, amount);
      if (preset === "stars") drawStars(ctx, w, h, t, amount);
      if (preset === "aurora") drawAurora(ctx, w, h, t, amount);
      if (preset === "waterfall") drawWaterfall(ctx, w, h, t, amount);
      if (preset === "fireflies") drawFireflies(ctx, w, h, t, amount);
      if (preset === "clouds") drawClouds(ctx, w, h, t, amount);
      if (preset === "dust") drawDust(ctx, w, h, t, amount);
      ctx.fillStyle = "rgba(255,46,166,.10)";
      ctx.fillRect(0, 0, w, h);
    }

    function motionSpeed() {
      const mode = $("loopSafety").value;
      if (mode === "very") return 0.55;
      if (mode === "visible") return 1.35;
      return 1;
    }

    function drawRain(ctx, w, h, t, amount) {
      const count = Math.floor(amount * 3);
      ctx.strokeStyle = "rgba(190,225,255,.34)";
      ctx.lineWidth = Math.max(1, w / 900);
      const speed = motionSpeed();
      for (let i = 0; i < count; i++) {
        const x = (i * 97 + t * 420 * speed + Math.sin(i) * 80) % (w + 80) - 40;
        const y = (i * 53 + t * 900 * speed) % (h + 120) - 60;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - w * .012, y + h * .07);
        ctx.stroke();
      }
    }

    function drawGlow(ctx, w, h, t, amount) {
      const count = Math.floor(amount * 1.5);
      const speed = motionSpeed();
      for (let i = 0; i < count; i++) {
        const x = (i * 83 + Math.sin(t * 6.28 * speed + i) * w * .03) % w;
        const y = h * .58 + Math.sin(i * 2 + t * 6.28 * speed) * h * .25;
        const r = w * (.008 + (i % 5) * .002);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r * 5);
        g.addColorStop(0, "rgba(255,180,95,.22)");
        g.addColorStop(1, "rgba(255,46,166,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r * 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawLake(ctx, w, h, t, amount) {
      const lines = Math.floor(amount * 1.4);
      ctx.strokeStyle = "rgba(120,220,255,.18)";
      ctx.lineWidth = Math.max(1, w / 1000);
      const speed = motionSpeed();
      for (let i = 0; i < lines; i++) {
        const y = h * .52 + (i / lines) * h * .42;
        const shift = Math.sin(t * 6.28 * speed + i * .7) * w * .035;
        ctx.beginPath();
        ctx.moveTo(w * .08 + shift, y);
        ctx.bezierCurveTo(w * .28, y + Math.sin(i) * 8, w * .62, y - Math.cos(i) * 8, w * .92 + shift, y);
        ctx.stroke();
      }
    }

    function drawFog(ctx, w, h, t, amount) {
      const count = Math.floor(amount * .8);
      const speed = motionSpeed();
      for (let i = 0; i < count; i++) {
        const x = ((i * 211 + t * w * .20 * speed) % (w * 1.3)) - w * .15;
        const y = h * (.25 + ((i * 37) % 55) / 100);
        const r = w * (.07 + (i % 4) * .025);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, "rgba(220,220,255,.055)");
        g.addColorStop(1, "rgba(220,220,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawLeaves(ctx, w, h, t, amount) {
      const count = Math.floor(amount * .9);
      const speed = motionSpeed();
      ctx.fillStyle = "rgba(180,255,190,.18)";
      for (let i = 0; i < count; i++) {
        const x = (i * 127 + t * w * .18 * speed) % (w + 120) - 60;
        const y = (i * 71 + Math.sin(t * 6.28 * speed + i) * h * .08) % h;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.sin(t * 6.28 + i) * .7);
        ctx.beginPath();
        ctx.ellipse(0, 0, w * .006, h * .014, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      drawGlow(ctx, w, h, t, amount * .35);
    }

    function drawPianoPulse(ctx, w, h, t, amount) {
      const alpha = .08 + .06 * Math.sin(t * Math.PI * 2 * motionSpeed());
      const g = ctx.createLinearGradient(0, h * .65, w, h);
      g.addColorStop(0, `rgba(255,46,166,${alpha})`);
      g.addColorStop(.5, `rgba(95,247,255,${alpha * .8})`);
      g.addColorStop(1, `rgba(255,132,216,${alpha})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, h * .62, w, h * .38);
      drawGlow(ctx, w, h, t, amount * .45);
    }

    function drawStars(ctx, w, h, t, amount) {
      const count = Math.floor(amount * 1.2);
      for (let i = 0; i < count; i++) {
        const x = (i * 173) % w;
        const y = (i * 89) % (h * .72);
        const a = .08 + .22 * Math.max(0, Math.sin(t * Math.PI * 2 * motionSpeed() + i));
        ctx.fillStyle = `rgba(230,240,255,${a})`;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1, w / 900), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawAurora(ctx, w, h, t, amount) {
      const speed = motionSpeed();
      for (let band = 0; band < 3; band++) {
        const yBase = h * (.20 + band * .11);
        const g = ctx.createLinearGradient(0, yBase - h * .1, 0, yBase + h * .18);
        g.addColorStop(0, "rgba(95,247,255,0)");
        g.addColorStop(.5, band % 2 ? "rgba(255,46,166,.12)" : "rgba(95,247,255,.12)");
        g.addColorStop(1, "rgba(95,247,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, yBase);
        for (let x = 0; x <= w; x += w / 18) {
          const y = yBase + Math.sin(x / w * Math.PI * 4 + t * Math.PI * 2 * speed + band) * h * .05;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, yBase + h * .20);
        ctx.lineTo(0, yBase + h * .20);
        ctx.closePath();
        ctx.fill();
      }
    }

    function drawWaterfall(ctx, w, h, t, amount) {
      const count = Math.floor(amount * 1.5);
      const speed = motionSpeed();
      ctx.strokeStyle = "rgba(190,235,255,.16)";
      ctx.lineWidth = Math.max(1, w / 850);
      for (let i = 0; i < count; i++) {
        const x = w * .35 + ((i * 31) % Math.floor(w * .3));
        const y = (i * 47 + t * h * 1.2 * speed) % h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.sin(i) * 8, y + h * .12);
        ctx.stroke();
      }
      drawFog(ctx, w, h, t, amount * .25);
    }

    function drawFireflies(ctx, w, h, t, amount) {
      const count = Math.floor(amount * .7);
      const speed = motionSpeed();
      for (let i = 0; i < count; i++) {
        const x = (i * 149 + Math.sin(t * 6.28 * speed + i) * w * .06) % w;
        const y = h * .25 + ((i * 91) % Math.floor(h * .58)) + Math.cos(t * 5 * speed + i) * h * .025;
        const r = w * .008;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r * 6);
        g.addColorStop(0, "rgba(255,230,120,.35)");
        g.addColorStop(1, "rgba(255,230,120,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r * 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawClouds(ctx, w, h, t, amount) {
      const count = Math.floor(amount * .35);
      const speed = motionSpeed();
      for (let i = 0; i < count; i++) {
        const x = ((i * 277 + t * w * .11 * speed) % (w * 1.4)) - w * .2;
        const y = h * (.10 + ((i * 17) % 35) / 100);
        const r = w * (.09 + (i % 3) * .025);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, "rgba(210,220,255,.07)");
        g.addColorStop(1, "rgba(210,220,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(x, y, r * 1.6, r * .48, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawDust(ctx, w, h, t, amount) {
      const count = Math.floor(amount * 1.8);
      const speed = motionSpeed();
      for (let i = 0; i < count; i++) {
        const x = (i * 67 + Math.sin(i) * 45 + t * w * .04 * speed) % w;
        const y = (i * 113 + Math.sin(t * 6.28 * speed + i) * h * .05) % h;
        ctx.fillStyle = "rgba(255,210,235,.11)";
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1, w / 1200), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawPlaceholder() {
      drawFrame(0);
    }

    function drawFittedText(ctx, text, x, y, maxWidth, startSize, weight, align) {
      let size = startSize;
      ctx.textAlign = align;
      do {
        ctx.font = `${weight} ${size}px sans-serif`;
        if (ctx.measureText(text).width <= maxWidth || size <= 28) break;
        size -= 3;
      } while (size > 28);
      ctx.fillText(text, x, y);
      return size;
    }

    function makeThumb() {
      const canvas = $("thumbCanvas");
      const ctx = setupCanvas(canvas);
      const w = canvas.width, h = canvas.height;
      const baseImage = thumbnailImage || currentImage;
      if (baseImage) drawCover(ctx, baseImage, 0, 0, w, h);
      else {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, "#130718");
        g.addColorStop(1, "#020104");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
      const style = $("thumbStyle").value;
      const pos = $("thumbPos").value;
      ctx.fillStyle = style === "minimal" ? "rgba(0,0,0,.30)" : "rgba(0,0,0,.50)";
      ctx.fillRect(0, 0, w, h);
      if (style === "split") {
        const g = ctx.createLinearGradient(0, 0, w * .56, 0);
        g.addColorStop(0, "rgba(0,0,0,.72)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.fillStyle = "#fff7fd";
      ctx.textAlign = pos === "center" ? "center" : "left";
      const x = pos === "center" ? w * .5 : w * .06;
      const maxTextWidth = pos === "center" ? w * .86 : w * .58;
      const y1 = pos === "bottom" ? h * .72 : pos === "center" ? h * .46 : h * .42;
      const y2 = pos === "bottom" ? h * .84 : pos === "center" ? h * .58 : h * .55;
      const mainSize = style === "minimal" ? Math.round(w / 18) : Math.round(w / 14);
      const subSize = style === "minimal" ? Math.round(w / 30) : Math.round(w / 24);
      ctx.shadowColor = "rgba(255,46,166,.75)";
      ctx.shadowBlur = style === "minimal" ? 10 : 18;
      if (style !== "minimal") drawFittedText(ctx, $("thumbA").value, x, y1, maxTextWidth, mainSize, 900, ctx.textAlign);
      else drawFittedText(ctx, $("thumbB").value, x, y1, maxTextWidth, mainSize, 900, ctx.textAlign);
      ctx.fillStyle = "#ff84d8";
      if (style !== "minimal") drawFittedText(ctx, $("thumbB").value, x, y2, maxTextWidth, subSize, 800, ctx.textAlign);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#ff2ea6";
      ctx.lineWidth = Math.max(4, w / 220);
      ctx.strokeRect(w * .035, h * .055, w * .93, h * .89);
    }

    function supportedMime() {
      const types = [
        'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm"
      ];
      return types.find(t => MediaRecorder.isTypeSupported(t)) || "";
    }

    async function renderVideo() {
      if (!currentImage) drawPlaceholder();
      lastVideoBlob = null;
      $("downloadVideo").disabled = true;
      const canvas = $("stage");
      setupCanvas(canvas);
      const fps = 30;
      const duration = Number($("duration").value);
      const chunks = [];
      const canvasStream = canvas.captureStream(fps);
      const tracks = [...canvasStream.getVideoTracks()];

      let audioEl = null;
      let audioUrl = null;
      let audioCtx = null;
      if ($("audioFile").files[0]) {
        audioUrl = URL.createObjectURL($("audioFile").files[0]);
        audioEl = new Audio(audioUrl);
        audioEl.loop = true;
        audioEl.volume = 1;
        audioCtx = new AudioContext();
        const source = audioCtx.createMediaElementSource(audioEl);
        const dest = audioCtx.createMediaStreamDestination();
        source.connect(dest);
        source.connect(audioCtx.destination);
        tracks.push(...dest.stream.getAudioTracks());
      }

      const stream = new MediaStream(tracks);
      const mimeType = supportedMime();
      const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      activeRecorder = rec;
      activeAudio = audioEl;
      renderCancelled = false;
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        lastVideoBlob = new Blob(chunks, { type: mimeType || "video/webm" });
        const url = URL.createObjectURL(lastVideoBlob);
        $("videoOut").src = url;
        $("downloadVideo").disabled = false;
        $("stopRender").disabled = true;
        $("renderVideo").disabled = false;
        $("renderStatus").textContent = renderCancelled ? "Đã dừng render, file nháp vẫn có thể tải nếu cần." : "Render xong.";
        $("renderStatus").className = renderCancelled ? "status" : "status ok";
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        if (audioCtx) audioCtx.close();
        activeRecorder = null;
        activeAudio = null;
      };

      $("renderStatus").textContent = "Đang render... hãy giữ tab này mở.";
      $("renderStatus").className = "status";
      $("renderVideo").disabled = true;
      $("stopRender").disabled = false;
      rec.start(1000);
      if (audioEl) await audioEl.play();

      const start = performance.now();
      function tick(now) {
        const elapsed = (now - start) / 1000;
        const p = Math.min(1, elapsed / duration);
        drawFrame(p);
        $("renderBar").style.width = Math.round(p * 100) + "%";
        if (renderCancelled) return;
        if (elapsed < duration) requestAnimationFrame(tick);
        else {
          if (audioEl) audioEl.pause();
          rec.stop();
        }
      }
      requestAnimationFrame(tick);
    }

    function stopRender() {
      renderCancelled = true;
      if (activeAudio) activeAudio.pause();
      if (activeRecorder && activeRecorder.state !== "inactive") activeRecorder.stop();
      $("stopRender").disabled = true;
    }

    function downloadBlob(blob, name) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }

    function exportProject() {
      const data = {};
      document.querySelectorAll("input, textarea, select").forEach(el => {
        if (el.type !== "file") data[el.id] = el.value;
      });
      downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), "huy_hoang_piano_project.json");
    }

    async function importProject(file) {
      const data = JSON.parse(await file.text());
      Object.entries(data).forEach(([id, value]) => { if ($(id)) $(id).value = value; });
      generatePack();
    }

    $("provider").addEventListener("change", makeProviderTemplate);
    $("channelPreset").addEventListener("change", applyChannelPreset);
    $("makePack").addEventListener("click", generatePack);
    $("refreshStudio").addEventListener("click", () => { generatePack(); updateDashboard(); });
    $("runAll").addEventListener("click", () => { generatePack(); makeThumb(); updateDashboard(); window.scrollTo({ top: 0, behavior: "smooth" }); });
    $("copyPack").addEventListener("click", () => navigator.clipboard.writeText($("imagePrompt").value + "\n\n" + $("seoPack").textContent + "\n\n" + studioPackText()));
    $("copySeo").addEventListener("click", () => navigator.clipboard.writeText($("seoPack").textContent));
    $("copyPianoStyle").addEventListener("click", () => navigator.clipboard.writeText($("pianoStylePack").textContent));
    $("copyDescription").addEventListener("click", () => navigator.clipboard.writeText($("descriptionPack").textContent));
    $("copyChapters").addEventListener("click", () => navigator.clipboard.writeText($("chaptersPack").textContent));
    $("copyChecklist").addEventListener("click", () => navigator.clipboard.writeText($("checklistPack").textContent));
    $("downloadStudio").addEventListener("click", () => downloadBlob(new Blob([studioPackText()], { type: "text/plain" }), `${slug($("concept").value)}_studio_pack.txt`));
    $("makeLongRenderPack").addEventListener("click", updateLongRenderPack);
    $("copyLongCommand").addEventListener("click", () => navigator.clipboard.writeText($("longRenderCommand").textContent));
    $("downloadLongBat").addEventListener("click", () => downloadBlob(new Blob([longRenderBatText()], { type: "application/x-bat" }), `${slug($("concept").value)}_render_cuda_nvenc.bat`));
    $("makeMusicPrompt").addEventListener("click", () => {
      $("musicPromptPack").textContent = musicPromptText();
      $("musicApiPack").textContent = musicApiJsonText();
    });
    $("copyMusicPrompt").addEventListener("click", () => navigator.clipboard.writeText($("musicPromptPack").textContent));
    $("copyMusicJson").addEventListener("click", () => navigator.clipboard.writeText($("musicApiPack").textContent));
    $("downloadMusicPlan").addEventListener("click", () => downloadBlob(new Blob([musicPlanText()], { type: "text/plain" }), `${slug($("concept").value)}_ai_music_mp3_plan.txt`));
    $("generateImage").addEventListener("click", generateImage);
    $("generateThumbImage").addEventListener("click", generateThumbImage);
    $("copyThumbPrompt").addEventListener("click", () => navigator.clipboard.writeText($("thumbnailPrompt").value));
    $("imageFile").addEventListener("change", e => e.target.files[0] && loadImageFile(e.target.files[0]));
    $("renderVideo").addEventListener("click", renderVideo);
    $("stopRender").addEventListener("click", stopRender);
    $("downloadVideo").addEventListener("click", () => {
      if (!lastVideoBlob) return;
      const ext = lastVideoBlob.type.includes("mp4") ? "mp4" : "webm";
      downloadBlob(lastVideoBlob, `${slug($("concept").value)}.${ext}`);
    });
    $("makeThumb").addEventListener("click", makeThumb);
    $("downloadThumb").addEventListener("click", () => $("thumbCanvas").toBlob(b => downloadBlob(b, `${slug($("concept").value)}_thumbnail.png`), "image/png"));
    $("downloadSeo").addEventListener("click", () => downloadBlob(new Blob([$("seoPack").textContent], { type: "text/plain" }), `${slug($("concept").value)}_seo_pack.txt`));
    $("saveProject").addEventListener("click", exportProject);
    $("loadProjectBtn").addEventListener("click", () => $("loadProject").click());
    $("loadProject").addEventListener("change", e => e.target.files[0] && importProject(e.target.files[0]));
    ["concept","videoGoal","finalLength","duration","resolution","pianoStyle","tempo","keySig","rainMood","visualStyle","thumbA","thumbB","thumbStyle","thumbPos","motionPreset","loopSafety","zoom","rainFx","longHours","exportResolution","exportFps","exportContainer","gpuCodec","encoderPreset","renderQuality","bitrateMode","videoMbps","videoProfile","audioBitrate","longMotionMode","musicProvider","musicClipLength","musicOutputMode","sleepSafety","publishCadence","productFormat","brandVoice","simplicityLevel"].forEach(id => $(id).addEventListener("input", generatePack));

    makeProviderTemplate();
    applyChannelPreset();
