window.VocabIsland = window.VocabIsland || {};

(function initAudioEngine() {
  const SETTINGS_KEY = "toeic_island_settings_v1";

  let audioCtx = null;
  let preferredVoice = null;
  let settings = loadSettings();

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          sfxMuted: Boolean(parsed.sfxMuted),
          autoSpeakSentence: parsed.autoSpeakSentence !== false,
          speechRate: typeof parsed.speechRate === "number" ? parsed.speechRate : 0.95
        };
      }
    } catch (_) {
      // Ignore storage errors in restricted contexts
    }
    return { sfxMuted: false, autoSpeakSentence: true, speechRate: 0.95 };
  }

  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (_) {
      // Ignore storage errors
    }
  }

  function ensureAudioContext() {
    if (typeof window === "undefined") return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtx) {
      audioCtx = new AudioCtx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function pickEnglishVoice() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;

    const priorities = [
      (v) => v.lang === "en-US" && /natural|aria|jenny|guy|google us/i.test(v.name),
      (v) => v.lang === "en-US" && /google|microsoft|samantha|alex|daniel/i.test(v.name),
      (v) => v.lang === "en-US",
      (v) => /^en[-_]/i.test(v.lang)
    ];

    for (const check of priorities) {
      const found = voices.find(check);
      if (found) return found;
    }
    return voices[0] || null;
  }

  function refreshVoices() {
    preferredVoice = pickEnglishVoice();
  }

  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    refreshVoices();
    if (typeof window.speechSynthesis.addEventListener === "function") {
      window.speechSynthesis.addEventListener("voiceschanged", refreshVoices);
    } else if ("onvoiceschanged" in window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = refreshVoices;
    }
  }

  function sanitizeForSpeech(text) {
    return String(text || "")
      .replace(/\s*\/\s*/g, ", ")
      .replace(/_{2,}/g, "blank")
      .replace(/\s+/g, " ")
      .trim();
  }

  function speak(text, options = {}) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return false;
    }
    const clean = sanitizeForSpeech(text);
    if (!clean) return false;

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = "en-US";
      if (!preferredVoice) refreshVoices();
      if (preferredVoice) utterance.voice = preferredVoice;
      utterance.rate = options.rate || settings.speechRate || 0.95;
      utterance.pitch = options.pitch || 1.0;

      if (typeof options.onStart === "function") {
        utterance.onstart = options.onStart;
      }
      if (typeof options.onEnd === "function") {
        utterance.onend = options.onEnd;
        utterance.onerror = options.onEnd;
      }

      window.speechSynthesis.speak(utterance);
      return true;
    } catch (_) {
      return false;
    }
  }

  function speakWord(word, options = {}) {
    return speak(word, { ...options, rate: options.rate || settings.speechRate });
  }

  function speakSentence(sentence, options = {}) {
    return speak(sentence, { ...options, rate: options.rate || Math.min(settings.speechRate, 0.95) });
  }

  function stopSpeaking() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch (_) {
        // Ignore
      }
    }
  }

  function playTone(ctx, freq, startTime, duration, type, peakGain, endFreq) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + duration);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  function playCorrect() {
    if (settings.sfxMuted) return;
    const ctx = ensureAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Gentle crystalline "ting": C6 -> G6
    playTone(ctx, 1046.5, now, 0.22, "sine", 0.14, 1046.5);
    playTone(ctx, 1567.98, now + 0.07, 0.34, "sine", 0.12, 1567.98);
    playTone(ctx, 2093.0, now + 0.09, 0.26, "triangle", 0.04, 2093.0);
  }

  function playWrong() {
    if (settings.sfxMuted) return;
    const ctx = ensureAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Soft low muted drop: E3 -> C3
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(164.81, now);
    osc.frequency.exponentialRampToValueAtTime(130.81, now + 0.24);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(420, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.3);
  }

  function playVictory() {
    if (settings.sfxMuted) return;
    const ctx = ensureAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Uplifting major-9th arpeggio shimmer: C5 E5 G5 B5 D6
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.09;
      const dur = idx === notes.length - 1 ? 0.65 : 0.32;
      playTone(ctx, freq, t, dur, "sine", 0.12, freq);
      playTone(ctx, freq * 2, t + 0.01, dur * 0.7, "triangle", 0.03, freq * 2);
    });
  }

  function isMuted() {
    return settings.sfxMuted;
  }

  function toggleMute() {
    settings.sfxMuted = !settings.sfxMuted;
    saveSettings();
    return settings.sfxMuted;
  }

  function isAutoSpeakSentence() {
    return settings.autoSpeakSentence;
  }

  function toggleAutoSpeakSentence() {
    settings.autoSpeakSentence = !settings.autoSpeakSentence;
    saveSettings();
    return settings.autoSpeakSentence;
  }

  function getSpeechRate() {
    return settings.speechRate;
  }

  function toggleSpeechRate() {
    settings.speechRate = settings.speechRate < 0.9 ? 0.95 : 0.78;
    saveSettings();
    return settings.speechRate;
  }

  window.VocabIsland.AudioEngine = {
    speakWord,
    speakSentence,
    stopSpeaking,
    playCorrect,
    playWrong,
    playVictory,
    isMuted,
    toggleMute,
    isAutoSpeakSentence,
    toggleAutoSpeakSentence,
    getSpeechRate,
    toggleSpeechRate
  };
})();
