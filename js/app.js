(function initApp() {
  const PROGRESS_STORAGE_KEY = "toeic_island_progress_v1";
  const CUSTOM_CHAPTERS_KEY = "toeic_island_custom_chapters_v1";

  const { BUILT_IN_CHAPTERS, SECTIONS, AudioEngine, IslandController, parseMarkdownVocab } = window.VocabIsland;

  const MODE_TYPES = ["word_to_meaning", "fill_blank", "listen_to_word"];
  const OPTION_LETTERS = ["A", "B", "C", "D"];

  // ---------- Application State ----------
  const state = {
    view: "map", // "map" | "quiz"
    activeSectionFilter: "all",
    customChapters: loadCustomChapters(),
    progressByChapter: loadProgress(),
    activeChapterId: null,
    currentQuestion: null,
    answered: false,
    streak: 0,
    lastWordId: null,
    pendingImportResult: null
  };

  // ---------- DOM Cache ----------
  const dom = {
    viewMap: document.getElementById("view-map"),
    viewQuiz: document.getElementById("view-quiz"),
    mapIslandSlot: document.getElementById("map-island-slot"),
    quizIslandSlot: document.getElementById("quiz-island-slot"),
    headerMasteryText: document.getElementById("header-mastery-text"),
    btnBrandHome: document.getElementById("btn-brand-home"),
    btnToggleRate: document.getElementById("btn-toggle-rate"),
    rateLabel: document.getElementById("rate-label"),
    btnToggleAutospeak: document.getElementById("btn-toggle-autospeak"),
    autospeakLabel: document.getElementById("autospeak-label"),
    btnToggleSfx: document.getElementById("btn-toggle-sfx"),
    sfxIconWrap: document.getElementById("sfx-icon-wrap"),
    btnOpenImport: document.getElementById("btn-open-import"),
    btnHeroImport: document.getElementById("btn-hero-import"),
    btnQuickContinue: document.getElementById("btn-quick-continue"),
    mapOverallPercent: document.getElementById("map-overall-percent"),
    mapOverallBar: document.getElementById("map-overall-bar"),
    mapOverallWords: document.getElementById("map-overall-words"),
    mapCompletedChapters: document.getElementById("map-completed-chapters"),
    sectionTabs: document.getElementById("section-tabs"),
    chaptersContainer: document.getElementById("chapters-container"),

    // Quiz DOM
    btnBackMap: document.getElementById("btn-back-map"),
    quizSectionLabel: document.getElementById("quiz-section-label"),
    quizChapterTitle: document.getElementById("quiz-chapter-title"),
    quizStreakCount: document.getElementById("quiz-streak-count"),
    quizProgressCount: document.getElementById("quiz-progress-count"),
    quizProgressBar: document.getElementById("quiz-progress-bar"),
    btnResetChapterInline: document.getElementById("btn-reset-chapter-inline"),
    islandFloraStatus: document.getElementById("island-flora-status"),
    islandPortalStatus: document.getElementById("island-portal-status"),
    quizQuestionCard: document.getElementById("quiz-question-card"),
    quizModeBadge: document.getElementById("quiz-mode-badge"),
    quizRetryBadge: document.getElementById("quiz-retry-badge"),
    quizQueueRemaining: document.getElementById("quiz-queue-remaining"),
    quizPromptStage: document.getElementById("quiz-prompt-stage"),
    quizOptionsGrid: document.getElementById("quiz-options-grid"),
    quizFeedbackPanel: document.getElementById("quiz-feedback-panel"),

    // Complete Card DOM
    quizCompleteCard: document.getElementById("quiz-complete-card"),
    completeChapterName: document.getElementById("complete-chapter-name"),
    statMastered: document.getElementById("stat-mastered"),
    statAccuracy: document.getElementById("stat-accuracy"),
    statRetries: document.getElementById("stat-retries"),
    btnCompleteReset: document.getElementById("btn-complete-reset"),
    btnCompleteNext: document.getElementById("btn-complete-next"),
    btnCompleteMap: document.getElementById("btn-complete-map"),

    // Import Modal DOM
    importModal: document.getElementById("import-modal"),
    btnCloseImport: document.getElementById("btn-close-import"),
    btnCancelImport: document.getElementById("btn-cancel-import"),
    importDropzone: document.getElementById("import-dropzone"),
    importFileInput: document.getElementById("import-file-input"),
    importPreview: document.getElementById("import-preview"),
    importPreviewTitle: document.getElementById("import-preview-title"),
    importPreviewCount: document.getElementById("import-preview-count"),
    importPreviewList: document.getElementById("import-preview-list"),
    importError: document.getElementById("import-error"),
    btnConfirmImport: document.getElementById("btn-confirm-import")
  };

  // ---------- Storage Helpers ----------
  function loadProgress() {
    try {
      const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(state.progressByChapter));
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  function loadCustomChapters() {
    try {
      const raw = localStorage.getItem(CUSTOM_CHAPTERS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveCustomChapters() {
    try {
      localStorage.setItem(CUSTOM_CHAPTERS_KEY, JSON.stringify(state.customChapters));
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  // ---------- Chapter & Word Accessors ----------
  function getAllChapters() {
    return [...BUILT_IN_CHAPTERS, ...state.customChapters];
  }

  function getChapterById(chapterId) {
    return getAllChapters().find((ch) => ch.id === chapterId) || null;
  }

  function getAllWordsPool() {
    return getAllChapters().flatMap((ch) => ch.words);
  }

  function shuffleArray(items) {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function makeTaskKey(wordId, mode) {
    return `${wordId}::${mode}`;
  }

  function buildAllTasksForWords(words) {
    const tasks = [];
    words.forEach((w) => {
      MODE_TYPES.forEach((mode) => {
        tasks.push({ wordId: w.id, mode });
      });
    });
    return tasks;
  }

  function buildShuffledTaskQueue(tasks) {
    const shuffled = shuffleArray(tasks);
    // Separate adjacent tasks that share the same wordId when possible
    for (let i = 1; i < shuffled.length; i += 1) {
      if (shuffled[i].wordId === shuffled[i - 1].wordId) {
        const swapIdx = shuffled.findIndex(
          (t, idx) => idx > i && t.wordId !== shuffled[i - 1].wordId
        );
        if (swapIdx !== -1) {
          [shuffled[i], shuffled[swapIdx]] = [shuffled[swapIdx], shuffled[i]];
        }
      }
    }
    return shuffled;
  }

  function computeMasteredWordIds(chapter, completedTaskSet) {
    return chapter.words
      .filter((w) => MODE_TYPES.every((mode) => completedTaskSet.has(makeTaskKey(w.id, mode))))
      .map((w) => w.id);
  }

  function getOrInitChapterProgress(chapter) {
    const validIds = new Set(chapter.words.map((w) => w.id));
    const validModes = new Set(MODE_TYPES);
    let prog = state.progressByChapter[chapter.id];

    // Fresh initialization
    if (!prog) {
      prog = {
        completedTasks: [],
        queueTasks: buildShuffledTaskQueue(buildAllTasksForWords(chapter.words)),
        retryTasks: [],
        masteredIds: [],
        correctCount: 0,
        wrongCount: 0,
        completed: false,
        lastStudiedAt: null
      };
      state.progressByChapter[chapter.id] = prog;
      saveProgress();
      return prog;
    }

    // Seamless migration from legacy word-only progress format
    if (!Array.isArray(prog.completedTasks) || !Array.isArray(prog.queueTasks)) {
      const legacyMastered = new Set(Array.isArray(prog.masteredIds) ? prog.masteredIds : []);
      const migratedCompleted = [];
      const migratedPending = [];

      chapter.words.forEach((w) => {
        if (prog.completed || legacyMastered.has(w.id)) {
          MODE_TYPES.forEach((mode) => migratedCompleted.push(makeTaskKey(w.id, mode)));
        } else {
          MODE_TYPES.forEach((mode) => migratedPending.push({ wordId: w.id, mode }));
        }
      });

      prog = {
        completedTasks: migratedCompleted,
        queueTasks: buildShuffledTaskQueue(migratedPending),
        retryTasks: [],
        masteredIds: computeMasteredWordIds(chapter, new Set(migratedCompleted)),
        correctCount: Number(prog.correctCount) || 0,
        wrongCount: Number(prog.wrongCount) || 0,
        completed: migratedPending.length === 0 && chapter.words.length > 0,
        lastStudiedAt: prog.lastStudiedAt || null
      };
      state.progressByChapter[chapter.id] = prog;
      saveProgress();
      return prog;
    }

    // Reconcile existing task-based progress against chapter words
    const completedSet = new Set();
    prog.completedTasks.forEach((key) => {
      const [wordId, mode] = String(key).split("::");
      if (validIds.has(wordId) && validModes.has(mode)) {
        completedSet.add(makeTaskKey(wordId, mode));
      }
    });

    const queuedSet = new Set();
    const cleanedQueue = [];
    prog.queueTasks.forEach((task) => {
      if (!task || !validIds.has(task.wordId) || !validModes.has(task.mode)) return;
      const key = makeTaskKey(task.wordId, task.mode);
      if (completedSet.has(key) || queuedSet.has(key)) return;
      queuedSet.add(key);
      cleanedQueue.push({ wordId: task.wordId, mode: task.mode });
    });

    const missingTasks = [];
    chapter.words.forEach((w) => {
      MODE_TYPES.forEach((mode) => {
        const key = makeTaskKey(w.id, mode);
        if (!completedSet.has(key) && !queuedSet.has(key)) {
          missingTasks.push({ wordId: w.id, mode });
        }
      });
    });

    if (missingTasks.length > 0) {
      cleanedQueue.push(...buildShuffledTaskQueue(missingTasks));
    }

    prog.completedTasks = Array.from(completedSet);
    prog.queueTasks = cleanedQueue;
    prog.retryTasks = Array.isArray(prog.retryTasks)
      ? prog.retryTasks.filter((key) => {
          const [wordId, mode] = String(key).split("::");
          return validIds.has(wordId) && validModes.has(mode) && !completedSet.has(key);
        })
      : [];
    prog.masteredIds = computeMasteredWordIds(chapter, completedSet);
    prog.completed = cleanedQueue.length === 0 && prog.completedTasks.length >= chapter.words.length * MODE_TYPES.length && chapter.words.length > 0;

    return prog;
  }

  function resetChapterProgress(chapterId) {
    const chapter = getChapterById(chapterId);
    if (!chapter) return;

    state.progressByChapter[chapterId] = {
      completedTasks: [],
      queueTasks: buildShuffledTaskQueue(buildAllTasksForWords(chapter.words)),
      retryTasks: [],
      masteredIds: [],
      correctCount: 0,
      wrongCount: 0,
      completed: false,
      lastStudiedAt: Date.now()
    };
    state.streak = 0;
    state.lastWordId = null;
    saveProgress();
  }

  // ---------- Header Controls UI ----------
  function renderHeaderControls() {
    const chapters = getAllChapters();
    let totalWords = 0;
    let totalMastered = 0;

    chapters.forEach((ch) => {
      totalWords += ch.words.length;
      const prog = state.progressByChapter[ch.id];
      if (prog && Array.isArray(prog.masteredIds)) {
        totalMastered += Math.min(prog.masteredIds.length, ch.words.length);
      }
    });

    dom.headerMasteryText.textContent = `${totalMastered} / ${totalWords} từ`;

    const muted = AudioEngine.isMuted();
    dom.sfxIconWrap.innerHTML = muted
      ? `<svg class="w-4 h-4 text-rose-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`
      : `<svg class="w-4 h-4 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;

    const autoSpeak = AudioEngine.isAutoSpeakSentence();
    dom.autospeakLabel.textContent = autoSpeak ? "Đọc câu: Bật" : "Đọc câu: Tắt";
    dom.btnToggleAutospeak.classList.toggle("opacity-60", !autoSpeak);

    const rate = AudioEngine.getSpeechRate();
    dom.rateLabel.textContent = rate < 0.9 ? "0.8x" : "1.0x";
  }

  // ---------- View 1: Chapter Map Rendering ----------
  function renderChapterMap() {
    state.view = "map";
    AudioEngine.stopSpeaking();

    dom.viewQuiz.classList.add("hidden");
    dom.viewMap.classList.remove("hidden");

    const chapters = getAllChapters();
    let totalWords = 0;
    let totalMastered = 0;
    let completedCount = 0;

    chapters.forEach((ch) => {
      totalWords += ch.words.length;
      const prog = state.progressByChapter[ch.id];
      if (prog) {
        totalMastered += Math.min((prog.masteredIds || []).length, ch.words.length);
        if (prog.completed) completedCount += 1;
      }
    });

    const overallRatio = totalWords > 0 ? totalMastered / totalWords : 0;
    const overallPct = Math.round(overallRatio * 100);

    dom.mapOverallPercent.textContent = `${overallPct}%`;
    dom.mapOverallBar.style.width = `${overallPct}%`;
    dom.mapOverallWords.textContent = `${totalMastered} / ${totalWords} từ đã thuộc`;
    dom.mapCompletedChapters.textContent = `${completedCount} / ${chapters.length} cổng đã mở`;

    // Mount Island on Map Hero showing global progress (or celebratory glow if all completed!)
    IslandController.render(dom.mapIslandSlot);
    IslandController.setProgress(overallRatio, completedCount > 0 && completedCount === chapters.length);

    // Determine suggested chapter for Quick Continue button
    const inProgressChapter = chapters.find((ch) => {
      const p = state.progressByChapter[ch.id];
      return p && !p.completed && ((p.completedTasks || []).length > 0 || (p.masteredIds || []).length > 0);
    });
    const nextUnfinished = chapters.find((ch) => {
      const p = state.progressByChapter[ch.id];
      return !p || !p.completed;
    });
    const suggested = inProgressChapter || nextUnfinished || chapters[0];
    dom.btnQuickContinue.textContent = inProgressChapter
      ? `Tiếp tục: ${inProgressChapter.title.replace(/^Chủ đề \d+:\s*/, "")} →`
      : "Bắt đầu học ngay →";
    dom.btnQuickContinue.onclick = () => {
      if (suggested) startChapter(suggested.id);
    };

    renderSectionTabs();
    renderChapterGroups();
    renderHeaderControls();
  }

  function renderSectionTabs() {
    const tabs = [...SECTIONS];
    if (state.customChapters.length > 0) {
      tabs.push({ id: "__custom__", label: `File .md (${state.customChapters.length})`, short: "File .md" });
    } else if (state.activeSectionFilter === "__custom__") {
      state.activeSectionFilter = "all";
    }

    dom.sectionTabs.innerHTML = tabs
      .map((tab) => {
        const active = state.activeSectionFilter === tab.id;
        return `
          <button
            type="button"
            data-section-tab="${escapeHtml(tab.id)}"
            class="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition ${
              active
                ? "bg-sky-600 text-white shadow-md shadow-sky-500/25"
                : "bg-white/80 hover:bg-white text-slate-700 border border-white/90 shadow-sm"
            }">
            ${escapeHtml(tab.short)}
          </button>
        `;
      })
      .join("");

    dom.sectionTabs.querySelectorAll("[data-section-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeSectionFilter = btn.getAttribute("data-section-tab");
        renderSectionTabs();
        renderChapterGroups();
      });
    });
  }

  function renderChapterGroups() {
    const allChapters = getAllChapters();
    const filtered = allChapters.filter((ch) => {
      if (state.activeSectionFilter === "all") return true;
      if (state.activeSectionFilter === "__custom__") return Boolean(ch.isCustom);
      return ch.section === state.activeSectionFilter;
    });

    // Group by section preserving insertion order
    const groupsMap = new Map();
    filtered.forEach((ch) => {
      const key = ch.section;
      if (!groupsMap.has(key)) groupsMap.set(key, []);
      groupsMap.get(key).push(ch);
    });

    if (groupsMap.size === 0) {
      dom.chaptersContainer.innerHTML = `
        <div class="glass-card p-8 text-center text-slate-600 font-semibold">
          Chưa có chương học nào trong mục này.
        </div>
      `;
      return;
    }

    let html = "";
    groupsMap.forEach((chapters, sectionName) => {
      html += `
        <div class="space-y-3.5">
          <div class="flex items-center justify-between gap-2 px-1">
            <h3 class="text-base sm:text-lg font-extrabold text-slate-800 flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full bg-sky-500 shadow-sm shadow-sky-400"></span>
              <span>${escapeHtml(sectionName)}</span>
            </h3>
            <span class="text-xs font-bold text-slate-500">${chapters.length} chủ đề</span>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            ${chapters.map(renderChapterCard).join("")}
          </div>
        </div>
      `;
    });

    dom.chaptersContainer.innerHTML = html;

    // Bind card buttons
    dom.chaptersContainer.querySelectorAll("[data-start-chapter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        startChapter(btn.getAttribute("data-start-chapter"));
      });
    });

    dom.chaptersContainer.querySelectorAll("[data-reset-chapter]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const chId = btn.getAttribute("data-reset-chapter");
        resetChapterProgress(chId);
        renderChapterMap();
      });
    });

    dom.chaptersContainer.querySelectorAll("[data-delete-chapter]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const chId = btn.getAttribute("data-delete-chapter");
        state.customChapters = state.customChapters.filter((c) => c.id !== chId);
        delete state.progressByChapter[chId];
        saveCustomChapters();
        saveProgress();
        renderChapterMap();
      });
    });
  }

  function renderChapterCard(ch) {
    const prog = state.progressByChapter[ch.id];
    const total = ch.words.length;
    const totalTasks = total * MODE_TYPES.length;
    const mastered = prog ? Math.min((prog.masteredIds || []).length, total) : 0;
    const doneTasks = prog
      ? Math.min(
          Array.isArray(prog.completedTasks) ? prog.completedTasks.length : mastered * MODE_TYPES.length,
          totalTasks
        )
      : 0;
    const pct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
    const isCompleted = Boolean(prog && prog.completed);
    const hasProgress = doneTasks > 0 || (prog && (prog.wrongCount || 0) > 0);

    const statusBadge = isCompleted
      ? `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-700 border border-emerald-200">✦ Cổng đã mở</span>`
      : doneTasks > 0
      ? `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-sky-100 text-sky-700 border border-sky-200">Đang học</span>`
      : `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600">${total} từ · ${totalTasks} câu</span>`;

    const customBadge = ch.isCustom
      ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-indigo-100 text-indigo-700">File .md</span>`
      : "";

    const actionLabel = isCompleted ? "Xem tổng kết" : doneTasks > 0 ? "Tiếp tục học" : "Khám phá đảo";

    return `
      <div class="chapter-card rounded-3xl p-5 flex flex-col justify-between gap-4 cursor-pointer" data-start-chapter="${escapeHtml(ch.id)}">
        <div class="space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5 flex-wrap">
              ${statusBadge}
              ${customBadge}
            </div>
            <div class="flex items-center gap-1">
              ${
                hasProgress
                  ? `<button type="button" data-reset-chapter="${escapeHtml(ch.id)}" title="Đặt lại tiến độ chương" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition text-xs font-bold">↻</button>`
                  : ""
              }
              ${
                ch.isCustom
                  ? `<button type="button" data-delete-chapter="${escapeHtml(ch.id)}" title="Xóa bộ từ đã nhập" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition text-xs font-bold">✕</button>`
                  : ""
              }
            </div>
          </div>

          <h4 class="text-base font-extrabold text-slate-800 leading-snug">${escapeHtml(ch.title)}</h4>
        </div>

        <div class="space-y-3">
          <div class="space-y-1.5">
            <div class="flex items-center justify-between text-xs font-bold">
              <span class="text-slate-500">${mastered}/${total} từ · ${doneTasks}/${totalTasks} câu</span>
              <span class="${isCompleted ? "text-emerald-600" : "text-sky-700"}">${pct}%</span>
            </div>
            <div class="h-2.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
              <div class="h-full rounded-full transition-all duration-500 ${
                isCompleted
                  ? "bg-gradient-to-r from-emerald-400 to-teal-500"
                  : "bg-gradient-to-r from-sky-400 to-indigo-500"
              }" style="width: ${pct}%"></div>
            </div>
          </div>

          <button type="button" class="w-full py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold transition ${
            isCompleted
              ? "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200"
              : "bg-sky-500/10 hover:bg-sky-500 hover:text-white text-sky-700 border border-sky-200/70"
          }">
            ${actionLabel} →
          </button>
        </div>
      </div>
    `;
  }

  // ---------- View 2: Quiz Engine & Repeat Queue ----------
  function startChapter(chapterId) {
    const chapter = getChapterById(chapterId);
    if (!chapter || chapter.words.length === 0) return;

    state.view = "quiz";
    state.activeChapterId = chapterId;
    state.answered = false;
    state.lastWordId = null;

    dom.viewMap.classList.add("hidden");
    dom.viewQuiz.classList.remove("hidden");

    dom.quizSectionLabel.textContent = chapter.section;
    dom.quizChapterTitle.textContent = chapter.title;

    // Render Live Island inside Quiz slot
    IslandController.render(dom.quizIslandSlot);

    const prog = getOrInitChapterProgress(chapter);
    prog.lastStudiedAt = Date.now();
    saveProgress();

    syncQuizProgressUI(chapter, prog);

    if (prog.completed || prog.queueTasks.length === 0) {
      showChapterComplete(chapter, prog, false);
    } else {
      loadNextQuestion();
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function syncQuizProgressUI(chapter, prog) {
    const totalWords = chapter.words.length;
    const totalTasks = totalWords * MODE_TYPES.length;
    const doneTasks = Math.min(prog.completedTasks.length, totalTasks);
    const ratio = totalTasks > 0 ? doneTasks / totalTasks : 0;
    const pct = Math.round(ratio * 100);
    const isComplete = prog.completed || (totalTasks > 0 && doneTasks >= totalTasks);

    dom.quizProgressCount.textContent = `${doneTasks} / ${totalTasks} câu`;
    dom.quizProgressBar.style.width = `${pct}%`;
    dom.quizStreakCount.textContent = String(state.streak);

    IslandController.setProgress(ratio, isComplete);

    const sprouts = IslandController.getLastSproutCount();
    if (isComplete) {
      dom.islandFloraStatus.textContent = "🌳 Hòn đảo đã nở rộ hoàn toàn!";
      dom.islandPortalStatus.textContent = "✦ Cổng đã kích hoạt (100%)";
      dom.islandPortalStatus.className = "text-emerald-600 font-extrabold";
    } else if (sprouts > 0) {
      dom.islandFloraStatus.textContent = `🌱 Đã nảy mầm ${sprouts}/20 cây & hoa`;
      dom.islandPortalStatus.textContent = `Năng lượng cổng: ${pct}%`;
      dom.islandPortalStatus.className = "text-sky-700 font-bold";
    } else {
      dom.islandFloraStatus.textContent = "🌱 Trả lời đúng để gieo mầm trên đảo";
      dom.islandPortalStatus.textContent = "Năng lượng cổng: 0%";
      dom.islandPortalStatus.className = "text-sky-700 font-bold";
    }

    renderHeaderControls();
  }

  function buildDistractors(targetWord, chapter, field) {
    const targetVal = String(targetWord[field] || "").trim().toLowerCase();
    const sameChapter = shuffleArray(chapter.words.filter((w) => w.id !== targetWord.id));
    const globalPool = shuffleArray(getAllWordsPool().filter((w) => w.id !== targetWord.id));

    const chosen = [];
    const usedVals = new Set([targetVal]);

    for (const candidate of [...sameChapter, ...globalPool]) {
      const val = String(candidate[field] || "").trim();
      const norm = val.toLowerCase();
      if (!val || usedVals.has(norm)) continue;
      usedVals.add(norm);
      chosen.push(val);
      if (chosen.length === 3) break;
    }

    return chosen;
  }

  function loadNextQuestion() {
    const chapter = getChapterById(state.activeChapterId);
    if (!chapter) return;
    const prog = getOrInitChapterProgress(chapter);

    if (prog.queueTasks.length === 0) {
      prog.completed = true;
      saveProgress();
      showChapterComplete(chapter, prog, true);
      return;
    }

    // Avoid serving two modes of the exact same word back-to-back when another word is available
    if (prog.queueTasks.length > 1 && prog.queueTasks[0].wordId === state.lastWordId) {
      const swapIdx = prog.queueTasks.findIndex((t, idx) => idx > 0 && t.wordId !== state.lastWordId);
      if (swapIdx > 0) {
        [prog.queueTasks[0], prog.queueTasks[swapIdx]] = [prog.queueTasks[swapIdx], prog.queueTasks[0]];
      }
    }

    dom.quizCompleteCard.classList.add("hidden");
    dom.quizQuestionCard.classList.remove("hidden");
    dom.quizFeedbackPanel.classList.add("hidden");
    dom.quizFeedbackPanel.innerHTML = "";
    state.answered = false;

    const currentTask = prog.queueTasks[0];
    const targetWord = chapter.words.find((w) => w.id === currentTask.wordId) || chapter.words[0];
    const mode = currentTask.mode;
    const taskKey = makeTaskKey(targetWord.id, mode);
    const isRetry = Array.isArray(prog.retryTasks) && prog.retryTasks.includes(taskKey);

    const answerField = mode === "word_to_meaning" ? "meaning" : "word";
    const correctLabel = targetWord[answerField];
    const distractors = buildDistractors(targetWord, chapter, answerField);
    const options = shuffleArray([
      { label: correctLabel, isCorrect: true },
      ...distractors.map((label) => ({ label, isCorrect: false }))
    ]);

    state.currentQuestion = {
      wordObj: targetWord,
      mode,
      taskKey,
      options,
      isRetry
    };

    renderQuestion(chapter, prog, state.currentQuestion);
  }

  function renderWordModeStrip(wordId, currentMode, completedTasks) {
    const completedSet = new Set(completedTasks || []);
    const labels = {
      word_to_meaning: "1. Nghĩa",
      fill_blank: "2. Điền từ",
      listen_to_word: "3. Nghe"
    };

    const pills = MODE_TYPES.map((m) => {
      const isDone = completedSet.has(makeTaskKey(wordId, m));
      const isCurrent = m === currentMode;
      let cls = "bg-slate-100/80 text-slate-400 border-slate-200/70";
      let prefix = "○";
      if (isDone) {
        cls = "bg-emerald-100/90 text-emerald-700 border-emerald-200";
        prefix = "✓";
      } else if (isCurrent) {
        cls = "bg-sky-100 text-sky-800 border-sky-300 ring-1 ring-sky-300/60";
        prefix = "●";
      }
      return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-bold ${cls}">${prefix} ${labels[m]}</span>`;
    }).join("");

    return `<div class="flex flex-wrap items-center justify-center gap-1.5 mb-2">${pills}</div>`;
  }

  function renderQuestion(chapter, prog, question) {
    const { wordObj, mode, options, isRetry } = question;

    const modeMeta = {
      word_to_meaning: {
        badge: "Dạng 1 · Nhìn từ chọn nghĩa",
        badgeClass: "bg-sky-100 text-sky-800 border-sky-200"
      },
      fill_blank: {
        badge: "Dạng 2 · Điền từ vào câu",
        badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200"
      },
      listen_to_word: {
        badge: "Dạng 3 · Nghe phát âm chọn từ",
        badgeClass: "bg-indigo-100 text-indigo-800 border-indigo-200"
      }
    }[mode];

    dom.quizModeBadge.textContent = modeMeta.badge;
    dom.quizModeBadge.className = `px-3 py-1 rounded-full text-xs font-extrabold border ${modeMeta.badgeClass}`;
    dom.quizRetryBadge.classList.toggle("hidden", !isRetry);
    dom.quizQueueRemaining.textContent = `Còn ${prog.queueTasks.length} câu · Thuộc ${prog.masteredIds.length}/${chapter.words.length} từ`;

    const modeStripHtml = renderWordModeStrip(wordObj.id, mode, prog.completedTasks);

    // Render Prompt Stage
    if (mode === "word_to_meaning") {
      dom.quizPromptStage.innerHTML = `
        <div class="text-center space-y-2 sm:space-y-3 py-1 sm:py-2">
          ${modeStripHtml}
          <div class="inline-flex items-center gap-2">
            <span class="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-extrabold">${escapeHtml(wordObj.pos)}</span>
          </div>
          <div class="flex items-center justify-center gap-2.5 sm:gap-3 flex-wrap">
            <h3 class="text-2xl sm:text-4xl font-extrabold text-slate-800 tracking-tight">${escapeHtml(wordObj.word)}</h3>
            <button id="btn-prompt-speak" type="button" title="Nghe phát âm (Space)" class="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-sky-100 hover:bg-sky-200 text-sky-700 flex items-center justify-center shadow-sm transition hover:scale-105">
              <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>
            </button>
          </div>
          <p class="text-xs sm:text-sm text-slate-500 font-semibold">Chọn nghĩa tiếng Việt đúng nhất</p>
        </div>
      `;
      document.getElementById("btn-prompt-speak").addEventListener("click", () => {
        AudioEngine.speakWord(wordObj.word);
      });
    } else if (mode === "fill_blank") {
      const sentenceHtml = escapeHtml(wordObj.example).replace(
        /___/g,
        `<span id="fill-blank-slot" class="inline-block min-w-[78px] sm:min-w-[90px] px-2.5 sm:px-3 py-0.5 mx-1 rounded-xl bg-sky-100/90 border-2 border-dashed border-sky-400 text-sky-700 font-extrabold text-center align-middle">___</span>`
      );
      dom.quizPromptStage.innerHTML = `
        <div class="space-y-2.5 sm:space-y-3 py-0.5 sm:py-1">
          ${modeStripHtml}
          <div class="p-3 sm:p-5 rounded-2xl bg-white/80 border border-sky-100 shadow-inner">
            <p class="text-[15px] sm:text-xl font-bold text-slate-800 leading-relaxed">${sentenceHtml}</p>
          </div>
          <div class="flex items-start gap-2 text-xs sm:text-sm text-slate-600 bg-amber-50/80 border border-amber-200/70 rounded-xl px-3 py-2 sm:px-3.5 sm:py-2.5">
            <span class="font-extrabold text-amber-700 shrink-0">Gợi ý:</span>
            <span class="font-medium">${escapeHtml(wordObj.sentenceMeaning)}</span>
          </div>
        </div>
      `;
    } else {
      // Mode 3: listen_to_word
      dom.quizPromptStage.innerHTML = `
        <div class="flex flex-col items-center justify-center py-1 sm:py-2 space-y-2 sm:space-y-3">
          ${modeStripHtml}
          <div class="flex items-center gap-3.5 sm:gap-4">
            <button id="btn-listen-replay" type="button" class="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-br from-sky-500 to-indigo-500 hover:from-sky-600 hover:to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-sky-500/30 hover:scale-105 active:scale-95 transition" title="Nghe lại (Space)">
              <svg class="w-6 h-6 sm:w-7 sm:h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>
            </button>
            <div id="listen-wave" class="sound-wave flex items-center gap-1.5 h-9 sm:h-10" aria-hidden="true">
              <span class="sound-wave-bar"></span>
              <span class="sound-wave-bar"></span>
              <span class="sound-wave-bar"></span>
              <span class="sound-wave-bar"></span>
              <span class="sound-wave-bar"></span>
            </div>
          </div>
          <div class="text-center space-y-0.5 sm:space-y-1">
            <p class="text-xs sm:text-sm font-extrabold text-slate-700">Nghe phát âm và chọn từ tiếng Anh đúng</p>
            <p class="text-[11px] sm:text-xs text-slate-500 font-semibold">Từ loại: <span class="text-indigo-600 font-bold">${escapeHtml(wordObj.pos)}</span><span class="hidden sm:inline"> · Bấm <kbd class="kbd-chip">Space</kbd> để nghe lại</span></p>
          </div>
        </div>
      `;
      const replayBtn = document.getElementById("btn-listen-replay");
      const waveEl = document.getElementById("listen-wave");
      const playListenAudio = () => {
        AudioEngine.speakWord(wordObj.word, {
          onStart: () => waveEl && waveEl.classList.add("is-playing"),
          onEnd: () => waveEl && waveEl.classList.remove("is-playing")
        });
      };
      replayBtn.addEventListener("click", playListenAudio);
      // Auto-speak immediately when Mode 3 appears
      setTimeout(playListenAudio, 80);
    }

    // Render 4 Options
    dom.quizOptionsGrid.innerHTML = options
      .map((opt, idx) => {
        const letter = OPTION_LETTERS[idx];
        return `
          <button
            type="button"
            data-option-index="${idx}"
            class="quiz-option-btn rounded-xl sm:rounded-2xl p-3 sm:p-4 text-left flex items-center gap-2.5 sm:gap-3 focus:outline-none focus:ring-2 focus:ring-sky-400">
            <span class="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-sky-50 border border-sky-200/80 text-sky-700 font-extrabold text-xs flex items-center justify-center shrink-0">
              ${letter}
            </span>
            <span class="text-sm sm:text-base font-bold text-slate-800 leading-snug flex-1">${escapeHtml(opt.label)}</span>
            <span class="hidden sm:inline-block text-[10px] font-bold text-slate-400">${idx + 1}</span>
          </button>
        `;
      })
      .join("");

    dom.quizOptionsGrid.querySelectorAll("[data-option-index]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-option-index"));
        handleAnswer(idx);
      });
    });
  }

  function handleAnswer(selectedIndex) {
    if (state.answered || !state.currentQuestion) return;
    const chapter = getChapterById(state.activeChapterId);
    if (!chapter) return;
    const prog = getOrInitChapterProgress(chapter);

    const { wordObj, mode, taskKey, options } = state.currentQuestion;
    const chosen = options[selectedIndex];
    if (!chosen) return;

    state.answered = true;
    state.lastWordId = wordObj.id;
    const isCorrect = chosen.isCorrect;

    // Update option buttons visually
    const optionButtons = dom.quizOptionsGrid.querySelectorAll("[data-option-index]");
    optionButtons.forEach((btn, idx) => {
      btn.disabled = true;
      const opt = options[idx];
      if (opt.isCorrect) {
        btn.classList.add("is-correct");
      } else if (idx === selectedIndex && !isCorrect) {
        btn.classList.add("is-wrong");
      } else {
        btn.classList.add("opacity-60");
      }
    });

    // If Mode 2, reveal the answer inside the blank slot
    if (mode === "fill_blank") {
      const blankSlot = document.getElementById("fill-blank-slot");
      if (blankSlot) {
        blankSlot.textContent = wordObj.word;
        blankSlot.className = isCorrect
          ? "inline-block px-2.5 py-0.5 mx-1 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-800 font-extrabold"
          : "inline-block px-2.5 py-0.5 mx-1 rounded-xl bg-amber-100 border border-amber-300 text-amber-800 font-extrabold";
      }
    }

    // Core Per-Mode Task Repeat-Queue Algorithm
    const currentTask = prog.queueTasks.shift();
    if (isCorrect) {
      if (!prog.completedTasks.includes(taskKey)) {
        prog.completedTasks.push(taskKey);
      }
      prog.retryTasks = (prog.retryTasks || []).filter((k) => k !== taskKey);
      prog.masteredIds = computeMasteredWordIds(chapter, new Set(prog.completedTasks));
      prog.correctCount += 1;
      state.streak += 1;

      AudioEngine.playCorrect();
      IslandController.triggerCorrectBurst();
    } else {
      // Push ONLY this specific (wordId, mode) task to the END of queueTasks
      const retryTask = currentTask || { wordId: wordObj.id, mode };
      prog.queueTasks.push(retryTask);
      prog.retryTasks = Array.isArray(prog.retryTasks) ? prog.retryTasks : [];
      if (!prog.retryTasks.includes(taskKey)) {
        prog.retryTasks.push(taskKey);
      }
      prog.wrongCount += 1;
      state.streak = 0;

      AudioEngine.playWrong();
    }

    if (
      prog.queueTasks.length === 0 &&
      prog.completedTasks.length >= chapter.words.length * MODE_TYPES.length
    ) {
      prog.completed = true;
    }
    prog.lastStudiedAt = Date.now();
    saveProgress();

    syncQuizProgressUI(chapter, prog);
    renderFeedbackPanel(wordObj, mode, isCorrect, prog);

    if (AudioEngine.isAutoSpeakSentence()) {
      setTimeout(() => {
        AudioEngine.speakSentence(wordObj.fullSentence);
      }, 240);
    }
  }

  function renderFeedbackPanel(wordObj, mode, isCorrect, prog) {
    const panelClass = isCorrect
      ? "bg-emerald-50/95 border-emerald-200 text-emerald-950"
      : "bg-rose-50/95 border-rose-200 text-rose-950";

    const completedSet = new Set(prog.completedTasks || []);
    const remainingModesForWord = MODE_TYPES.filter(
      (m) => !completedSet.has(makeTaskKey(wordObj.id, m))
    ).length;

    let headerText = "";
    if (isCorrect) {
      headerText =
        remainingModesForWord === 0
          ? "★ Xuất sắc! Bạn đã hoàn thành cả 3 dạng của từ này"
          : `✓ Chính xác! Đã qua dạng này — còn ${remainingModesForWord} dạng khác của từ này`;
    } else {
      headerText = "✕ Chưa đúng — Dạng câu hỏi này đã được đưa xuống cuối hàng đợi để ôn lại";
    }

    const headerBadge = isCorrect
      ? `<span class="inline-flex items-center gap-1.5 text-sm font-extrabold text-emerald-700">${headerText}</span>`
      : `<span class="inline-flex items-center gap-1.5 text-sm font-extrabold text-rose-700">${headerText}</span>`;

    const isLastTask = prog.queueTasks.length === 0;
    const primaryWord = wordObj.word.split("/")[0].trim();
    const escapedTarget = primaryWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const highlightedSentence = escapeHtml(wordObj.fullSentence).replace(
      new RegExp(`(${escapedTarget})`, "i"),
      `<strong class="text-sky-700 underline decoration-sky-300 decoration-2 underline-offset-2">$1</strong>`
    );

    dom.quizFeedbackPanel.className = `rounded-2xl p-3 sm:p-5 border transition-all space-y-2.5 sm:space-y-3 ${panelClass}`;
    dom.quizFeedbackPanel.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        ${headerBadge}
        <button id="btn-feedback-speak" type="button" class="inline-flex items-center gap-1.5 px-2.5 py-1 sm:px-3 rounded-xl bg-white/90 hover:bg-white border border-slate-200/80 text-xs font-bold text-slate-700 shadow-sm transition">
          🔊 Đọc cả câu
        </button>
      </div>

      <div class="bg-white/85 rounded-xl p-3 sm:p-3.5 border border-white space-y-1">
        <div class="flex flex-wrap items-baseline gap-2">
          <span class="text-base sm:text-lg font-extrabold text-slate-800">${escapeHtml(wordObj.word)}</span>
          <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-bold">${escapeHtml(wordObj.pos)}</span>
          <span class="text-sm sm:text-base font-bold text-emerald-700">— ${escapeHtml(wordObj.meaning)}</span>
        </div>
        <p class="text-[13px] sm:text-sm text-slate-700 font-semibold leading-relaxed">${highlightedSentence}</p>
        <p class="text-xs text-slate-500 font-medium">${escapeHtml(wordObj.sentenceMeaning)}</p>
      </div>

      <div class="flex justify-end">
        <button id="btn-next-question" type="button" class="w-full sm:w-auto justify-center px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 hover:from-sky-600 hover:to-indigo-600 text-white text-sm font-extrabold shadow-md shadow-sky-500/20 transition flex items-center gap-2">
          <span>${isLastTask ? "Mở Cổng Dịch Chuyển ✦" : "Câu tiếp theo"}</span>
          <span class="hidden sm:inline text-[11px] opacity-85">(Enter)</span>
          <span>→</span>
        </button>
      </div>
    `;
    dom.quizFeedbackPanel.classList.remove("hidden");
    if (typeof dom.quizFeedbackPanel.scrollIntoView === "function") {
      dom.quizFeedbackPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    document.getElementById("btn-feedback-speak").addEventListener("click", () => {
      AudioEngine.speakSentence(wordObj.fullSentence);
    });
    document.getElementById("btn-next-question").addEventListener("click", () => {
      loadNextQuestion();
    });
  }

  function showChapterComplete(chapter, prog, playCelebrationAudio) {
    dom.quizQuestionCard.classList.add("hidden");
    dom.quizCompleteCard.classList.remove("hidden");

    dom.completeChapterName.textContent = `${chapter.section} · ${chapter.title}`;
    const totalAttempts = (prog.correctCount || 0) + (prog.wrongCount || 0);
    const accuracy = totalAttempts > 0 ? Math.round((prog.correctCount / totalAttempts) * 100) : 100;

    dom.statMastered.textContent = String(chapter.words.length);
    dom.statAccuracy.textContent = `${accuracy}%`;
    dom.statRetries.textContent = String(prog.wrongCount || 0);

    IslandController.triggerPortalCelebration();
    if (playCelebrationAudio) {
      AudioEngine.playVictory();
    }

    const allChapters = getAllChapters();
    const currentIndex = allChapters.findIndex((c) => c.id === chapter.id);
    const nextChapter = currentIndex >= 0 && currentIndex < allChapters.length - 1 ? allChapters[currentIndex + 1] : null;

    if (nextChapter) {
      dom.btnCompleteNext.classList.remove("hidden");
      dom.btnCompleteNext.onclick = () => startChapter(nextChapter.id);
    } else {
      dom.btnCompleteNext.classList.add("hidden");
    }
  }

  // ---------- Import .md Modal Logic ----------
  function openImportModal() {
    state.pendingImportResult = null;
    dom.importFileInput.value = "";
    dom.importPreview.classList.add("hidden");
    dom.importError.classList.add("hidden");
    dom.btnConfirmImport.disabled = true;
    dom.importModal.classList.remove("hidden");
    dom.importModal.classList.add("flex");
  }

  function closeImportModal() {
    dom.importModal.classList.add("hidden");
    dom.importModal.classList.remove("flex");
  }

  function handleMarkdownFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      const parsed = parseMarkdownVocab(text, file.name);
      if (parsed.totalWords === 0) {
        state.pendingImportResult = null;
        dom.importPreview.classList.add("hidden");
        dom.importError.textContent =
          parsed.warnings[0] || "Không đọc được từ vựng nào từ file này. Vui lòng kiểm tra lại định dạng bảng Markdown.";
        dom.importError.classList.remove("hidden");
        dom.btnConfirmImport.disabled = true;
        return;
      }

      state.pendingImportResult = parsed;
      dom.importError.classList.add("hidden");
      dom.importPreviewTitle.textContent = `Sẵn sàng nhập từ "${file.name}"`;
      dom.importPreviewCount.textContent = `${parsed.chapters.length} chương · ${parsed.totalWords} từ`;
      dom.importPreviewList.innerHTML = parsed.chapters
        .map(
          (ch) =>
            `<li class="flex items-center justify-between gap-2">
              <span class="truncate font-semibold">${escapeHtml(ch.title)}</span>
              <span class="shrink-0 font-bold text-emerald-700">${ch.words.length} từ</span>
            </li>`
        )
        .join("");
      dom.importPreview.classList.remove("hidden");
      dom.btnConfirmImport.disabled = false;
    };
    reader.readAsText(file, "UTF-8");
  }

  // ---------- Global Events & Keyboard Shortcuts ----------
  function bindEvents() {
    dom.btnBrandHome.addEventListener("click", () => renderChapterMap());
    dom.btnBackMap.addEventListener("click", () => renderChapterMap());
    dom.btnCompleteMap.addEventListener("click", () => renderChapterMap());

    dom.btnToggleSfx.addEventListener("click", () => {
      AudioEngine.toggleMute();
      renderHeaderControls();
    });

    dom.btnToggleAutospeak.addEventListener("click", () => {
      AudioEngine.toggleAutoSpeakSentence();
      renderHeaderControls();
    });

    dom.btnToggleRate.addEventListener("click", () => {
      AudioEngine.toggleSpeechRate();
      renderHeaderControls();
    });

    dom.btnResetChapterInline.addEventListener("click", () => {
      if (!state.activeChapterId) return;
      resetChapterProgress(state.activeChapterId);
      startChapter(state.activeChapterId);
    });

    dom.btnCompleteReset.addEventListener("click", () => {
      if (!state.activeChapterId) return;
      resetChapterProgress(state.activeChapterId);
      startChapter(state.activeChapterId);
    });

    // Import Modal Events
    dom.btnOpenImport.addEventListener("click", openImportModal);
    dom.btnHeroImport.addEventListener("click", openImportModal);
    dom.btnCloseImport.addEventListener("click", closeImportModal);
    dom.btnCancelImport.addEventListener("click", closeImportModal);
    dom.importModal.addEventListener("click", (e) => {
      if (e.target === dom.importModal) closeImportModal();
    });

    dom.importFileInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      handleMarkdownFile(file);
    });

    dom.importDropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dom.importDropzone.classList.add("bg-sky-100", "border-sky-500");
    });

    dom.importDropzone.addEventListener("dragleave", () => {
      dom.importDropzone.classList.remove("bg-sky-100", "border-sky-500");
    });

    dom.importDropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dom.importDropzone.classList.remove("bg-sky-100", "border-sky-500");
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      handleMarkdownFile(file);
    });

    dom.btnConfirmImport.addEventListener("click", () => {
      if (!state.pendingImportResult || !state.pendingImportResult.chapters.length) return;
      state.customChapters.push(...state.pendingImportResult.chapters);
      saveCustomChapters();
      state.activeSectionFilter = "__custom__";
      closeImportModal();
      renderChapterMap();
    });

    // Keyboard Shortcuts during Quiz
    document.addEventListener("keydown", (e) => {
      if (!dom.importModal.classList.contains("hidden")) {
        if (e.key === "Escape") closeImportModal();
        return;
      }

      if (state.view !== "quiz" || !state.currentQuestion) return;
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      // Completion screen shortcut
      if (!dom.quizCompleteCard.classList.contains("hidden")) {
        if (e.key === "Enter" && !dom.btnCompleteNext.classList.contains("hidden")) {
          e.preventDefault();
          dom.btnCompleteNext.click();
        }
        return;
      }

      const key = e.key.toLowerCase();

      // 1-4 or A-D select option
      if (!state.answered) {
        const keyMap = {
          "1": 0,
          "2": 1,
          "3": 2,
          "4": 3,
          a: 0,
          b: 1,
          c: 2,
          d: 3
        };
        if (key in keyMap) {
          e.preventDefault();
          handleAnswer(keyMap[key]);
          return;
        }
      }

      // Spacebar replays audio
      if (e.code === "Space") {
        e.preventDefault();
        if (state.answered) {
          AudioEngine.speakSentence(state.currentQuestion.wordObj.fullSentence);
        } else {
          AudioEngine.speakWord(state.currentQuestion.wordObj.word);
        }
        return;
      }

      // Enter advances to next question after answering
      if (e.key === "Enter" && state.answered) {
        e.preventDefault();
        loadNextQuestion();
      }
    });
  }

  // ---------- Boot ----------
  bindEvents();
  renderChapterMap();
})();
