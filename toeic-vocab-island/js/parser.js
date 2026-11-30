window.VocabIsland = window.VocabIsland || {};

(function initMarkdownParser() {
  const SECTION_COLORS = ["#0EA5E9", "#F59E0B", "#10B981", "#8B5CF6", "#EC4899", "#14B8A6"];

  function cleanCell(str) {
    return String(str || "")
      .replace(/^\s*`+|`+\s*$/g, "")
      .replace(/\*\*(.*?)\*\*/g, "$1")
      .replace(/__(.*?)__/g, "$1")
      .trim();
  }

  function splitTableRow(line) {
    const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
    return trimmed.split("|").map(cleanCell);
  }

  function isSeparatorRow(cells) {
    if (!cells.length) return false;
    return cells.every((cell) => /^:?-{2,}:?$/.test(cell.replace(/\s+/g, "")));
  }

  function primaryWordForm(word) {
    const first = String(word || "").split("/")[0].trim();
    return first || String(word || "").trim();
  }

  function generateFallbackSentence(word, pos, meaning) {
    const cleanWord = primaryWordForm(word);
    const normalizedPos = String(pos || "").toLowerCase();

    if (normalizedPos.includes("prep")) {
      return {
        example: `All requests must be submitted ___ company guidelines.`,
        fullSentence: `All requests must be submitted ${cleanWord} company guidelines.`,
        sentenceMeaning: `Tất cả yêu cầu phải được nộp (${meaning}) quy định của công ty.`
      };
    }
    if (normalizedPos.includes("adv")) {
      return {
        example: `Please complete the attached paperwork ___.`,
        fullSentence: `Please complete the attached paperwork ${cleanWord}.`,
        sentenceMeaning: `Vui lòng hoàn thành giấy tờ đính kèm (${meaning}).`
      };
    }
    if (normalizedPos.includes("adj")) {
      return {
        example: `The new office procedure is considered ___ for all teams.`,
        fullSentence: `The new office procedure is considered ${cleanWord} for all teams.`,
        sentenceMeaning: `Quy trình văn phòng mới được xem là ${meaning} đối với tất cả các nhóm.`
      };
    }
    if (normalizedPos.startsWith("v") || normalizedPos.includes("v phr")) {
      return {
        example: `Team members will ___ the updated schedule tomorrow morning.`,
        fullSentence: `Team members will ${cleanWord} the updated schedule tomorrow morning.`,
        sentenceMeaning: `Các thành viên trong nhóm sẽ ${meaning} lịch trình cập nhật vào sáng mai.`
      };
    }
    if (normalizedPos.includes("phr")) {
      return {
        example: `In business communication, you may encounter the phrase "___".`,
        fullSentence: `In business communication, you may encounter the phrase "${cleanWord}".`,
        sentenceMeaning: `Trong giao tiếp công việc, bạn có thể gặp cụm từ "${cleanWord}" (${meaning}).`
      };
    }
    return {
      example: `Please check the ___ mentioned in the recent notice.`,
      fullSentence: `Please check the ${cleanWord} mentioned in the recent notice.`,
      sentenceMeaning: `Vui lòng kiểm tra ${meaning} được đề cập trong thông báo gần đây.`
    };
  }

  function buildWordRecord(chapterId, index, raw) {
    const word = cleanCell(raw.word);
    const meaning = cleanCell(raw.meaning);
    if (!word || !meaning) return null;

    const pos = cleanCell(raw.pos) || "vocab";
    let example = cleanCell(raw.example);
    let fullSentence = cleanCell(raw.fullSentence);
    let sentenceMeaning = cleanCell(raw.sentenceMeaning);

    if (example && !example.includes("___")) {
      const target = primaryWordForm(word);
      const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(`\\b${escaped}\\b`, "i");
      if (regex.test(example)) {
        fullSentence = fullSentence || example;
        example = example.replace(regex, "___");
      } else {
        fullSentence = fullSentence || example;
        example = `${example} (___)`;
      }
    }

    if (!example && fullSentence) {
      const target = primaryWordForm(word);
      const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(`\\b${escaped}\\b`, "i");
      example = regex.test(fullSentence)
        ? fullSentence.replace(regex, "___")
        : `${fullSentence} (___)`;
    }

    if (!example && !fullSentence) {
      const generated = generateFallbackSentence(word, pos, meaning);
      example = generated.example;
      fullSentence = generated.fullSentence;
      sentenceMeaning = sentenceMeaning || generated.sentenceMeaning;
    } else if (!fullSentence) {
      fullSentence = example.replace(/___/g, primaryWordForm(word));
    }

    if (!sentenceMeaning) {
      sentenceMeaning = `Nghĩa từ khóa: ${meaning}`;
    }

    return {
      id: `${chapterId}-${index}`,
      word,
      pos,
      meaning,
      example,
      fullSentence,
      sentenceMeaning
    };
  }

  function detectColumns(headers) {
    const map = {
      index: -1,
      word: -1,
      pos: -1,
      meaning: -1,
      example: -1,
      fullSentence: -1,
      sentenceMeaning: -1
    };

    headers.forEach((h, i) => {
      const key = h.toLowerCase();
      if (key === "#" || key === "stt" || key === "no" || key === "no.") {
        map.index = i;
      } else if (key.includes("từ loại") || key === "pos" || key === "type" || key.includes("part of speech")) {
        map.pos = i;
      } else if (key.includes("câu hoàn chỉnh") || key.includes("fullsentence") || key.includes("full sentence")) {
        map.fullSentence = i;
      } else if (key.includes("nghĩa câu") || key.includes("sentencemeaning")) {
        map.sentenceMeaning = i;
      } else if (key.includes("ví dụ") || key.includes("example") || key.includes("sentence")) {
        map.example = i;
      } else if (key.includes("nghĩa") || key.includes("meaning") || key.includes("definition") || key.includes("vietnamese")) {
        map.meaning = i;
      } else if (key.includes("từ") || key.includes("word") || key.includes("vocab") || key.includes("term") || key.includes("phrase")) {
        if (map.word === -1) map.word = i;
      }
    });

    // Heuristic fallback if headers weren't explicit
    if (map.word === -1 || map.meaning === -1) {
      const dataCols = headers.map((_, i) => i).filter((i) => i !== map.index);
      if (dataCols.length >= 3) {
        if (map.word === -1) map.word = dataCols[0];
        if (map.pos === -1) map.pos = dataCols[1];
        if (map.meaning === -1) map.meaning = dataCols[2];
        if (dataCols[3] !== undefined && map.example === -1) map.example = dataCols[3];
        if (dataCols[4] !== undefined && map.fullSentence === -1) map.fullSentence = dataCols[4];
      } else if (dataCols.length === 2) {
        if (map.word === -1) map.word = dataCols[0];
        if (map.meaning === -1) map.meaning = dataCols[1];
      }
    }

    return map;
  }

  function parseBulletLine(line) {
    // Supports:
    // - **word** (pos): meaning | example
    // - word (pos) - meaning
    // - word: meaning
    const stripped = line.replace(/^\s*(?:[-*+]|\d+\.)\s+/, "").trim();
    if (!stripped) return null;

    const parts = stripped.split("|").map((p) => p.trim());
    const main = parts[0];
    const example = parts[1] || "";
    const fullSentence = parts[2] || "";

    const richMatch = main.match(/^\*\*(.+?)\*\*\s*(?:\(([^)]+)\))?\s*[:\-–—]\s*(.+)$/);
    if (richMatch) {
      return {
        word: richMatch[1],
        pos: richMatch[2] || "",
        meaning: richMatch[3],
        example,
        fullSentence
      };
    }

    const plainMatch = main.match(/^(.+?)\s*(?:\(([^)]+)\))?\s*[:\-–—]\s*(.+)$/);
    if (plainMatch) {
      return {
        word: plainMatch[1],
        pos: plainMatch[2] || "",
        meaning: plainMatch[3],
        example,
        fullSentence
      };
    }

    return null;
  }

  function parseMarkdownVocab(mdText, fileName = "Imported.md") {
    const text = String(mdText || "").replace(/\r\n/g, "\n");
    const lines = text.split("\n");
    const baseName = String(fileName || "Imported.md").replace(/\.md$/i, "").trim() || "Tài liệu mới";

    const chapters = [];
    const warnings = [];
    const stamp = Date.now().toString(36);

    let currentSection = `Đã nhập: ${baseName}`;
    let currentChapter = null;
    let tableHeaders = null;
    let columnMap = null;
    let seenSeparator = false;

    function ensureChapter(title) {
      const finalTitle = cleanCell(title) || baseName;
      if (currentChapter && currentChapter.title === finalTitle) return currentChapter;
      const id = `custom-${stamp}-${chapters.length + 1}`;
      currentChapter = {
        id,
        section: currentSection,
        sectionShort: "File .md",
        title: finalTitle,
        icon: "upload",
        color: SECTION_COLORS[chapters.length % SECTION_COLORS.length],
        isCustom: true,
        sourceFile: fileName,
        words: []
      };
      chapters.push(currentChapter);
      return currentChapter;
    }

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i].trim();

      if (!line) {
        tableHeaders = null;
        columnMap = null;
        seenSeparator = false;
        continue;
      }

      const h1 = line.match(/^#\s+(.+)$/);
      const h2 = line.match(/^##\s+(.+)$/);
      const h3 = line.match(/^###+\s+(.+)$/);

      if (h3) {
        tableHeaders = null;
        columnMap = null;
        seenSeparator = false;
        ensureChapter(h3[1]);
        continue;
      }

      if (h2) {
        tableHeaders = null;
        columnMap = null;
        seenSeparator = false;
        currentSection = cleanCell(h2[1]);
        currentChapter = null;
        continue;
      }

      if (h1) {
        tableHeaders = null;
        columnMap = null;
        seenSeparator = false;
        currentSection = cleanCell(h1[1]);
        continue;
      }

      // Markdown table row
      if (line.startsWith("|") && line.includes("|")) {
        const cells = splitTableRow(line);
        if (!tableHeaders) {
          tableHeaders = cells;
          columnMap = detectColumns(cells);
          seenSeparator = false;
          continue;
        }
        if (!seenSeparator && isSeparatorRow(cells)) {
          seenSeparator = true;
          continue;
        }
        if (isSeparatorRow(cells)) continue;

        if (!currentChapter) {
          ensureChapter(currentSection !== `Đã nhập: ${baseName}` ? currentSection : baseName);
        }

        const raw = {
          word: columnMap.word >= 0 ? cells[columnMap.word] : "",
          pos: columnMap.pos >= 0 ? cells[columnMap.pos] : "",
          meaning: columnMap.meaning >= 0 ? cells[columnMap.meaning] : "",
          example: columnMap.example >= 0 ? cells[columnMap.example] : "",
          fullSentence: columnMap.fullSentence >= 0 ? cells[columnMap.fullSentence] : "",
          sentenceMeaning: columnMap.sentenceMeaning >= 0 ? cells[columnMap.sentenceMeaning] : ""
        };

        const record = buildWordRecord(currentChapter.id, currentChapter.words.length + 1, raw);
        if (record) {
          currentChapter.words.push(record);
        }
        continue;
      } else {
        tableHeaders = null;
        columnMap = null;
        seenSeparator = false;
      }

      // Bullet list entry
      if (/^(?:[-*+]|\d+\.)\s+/.test(line)) {
        const parsedBullet = parseBulletLine(line);
        if (parsedBullet) {
          if (!currentChapter) {
            ensureChapter(currentSection !== `Đã nhập: ${baseName}` ? currentSection : baseName);
          }
          const record = buildWordRecord(currentChapter.id, currentChapter.words.length + 1, parsedBullet);
          if (record) {
            currentChapter.words.push(record);
          }
        }
      }
    }

    const nonEmptyChapters = chapters.filter((ch) => ch.words.length > 0);
    const totalWords = nonEmptyChapters.reduce((sum, ch) => sum + ch.words.length, 0);

    if (totalWords === 0) {
      warnings.push("Không tìm thấy bảng hoặc danh sách từ vựng hợp lệ trong file .md.");
    }

    return {
      chapters: nonEmptyChapters,
      totalWords,
      warnings
    };
  }

  window.VocabIsland.parseMarkdownVocab = parseMarkdownVocab;
})();
