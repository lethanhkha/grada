export type DraftQuestionType = "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TRUE_FALSE" | "ESSAY";
export type DraftDifficulty = "EASY" | "MEDIUM" | "HARD";

export interface DraftChoice {
  id: string;
  content: string;
  isCorrect: boolean;
}

export interface DraftQuestion {
  clientId: string;
  questionId?: string;
  type: DraftQuestionType;
  topic: string;
  difficulty: DraftDifficulty;
  contentHtml: string;
  explanation: string;
  points: number;
  choices: DraftChoice[];
  warnings: string[];
}

export interface ParsedExamResult {
  questions: DraftQuestion[];
  globalWarnings: string[];
}

let fallbackCounter = 0;
export function createDraftId(prefix = "draft"): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return `${prefix}_${globalThis.crypto.randomUUID()}`;
  }
  fallbackCounter += 1;
  return `${prefix}_${Date.now()}_${fallbackCounter}`;
}

export function stripHtmlToPlainText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function isBlankChoiceContent(content: string): boolean {
  if (/<img\b[^>]*src=/i.test(content)) return false;
  const cleaned = content
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/?(?:p|div|span)\b[^>]*>/gi, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length === 0;
}

export function validateDraftQuestion(q: Pick<DraftQuestion, "type" | "contentHtml" | "choices" | "points">): string[] {
  const warnings: string[] = [];
  const plainStem = stripHtmlToPlainText(q.contentHtml);
  const hasImg = /<img\b[^>]*src=/i.test(q.contentHtml);

  if (!plainStem && !hasImg) {
    warnings.push("Nội dung câu hỏi đang trống.");
  }
  if (!Number.isFinite(q.points) || q.points <= 0) {
    warnings.push("Điểm câu hỏi phải lớn hơn 0.");
  }

  if (q.type === "ESSAY") {
    return warnings;
  }

  if (q.choices.length < 2) {
    warnings.push("Câu trắc nghiệm cần ít nhất 2 phương án trả lời.");
    return warnings;
  }

  const emptyChoices = q.choices.filter((c) => isBlankChoiceContent(c.content));
  if (emptyChoices.length > 0) {
    warnings.push("Có phương án trả lời đang bị trống.");
  }

  const correctCount = q.choices.filter((c) => c.isCorrect).length;
  if (q.type === "SINGLE_CHOICE" || q.type === "TRUE_FALSE") {
    if (correctCount !== 1) {
      warnings.push("Câu 1 đáp án hoặc Đúng/Sai phải có đúng 1 đáp án đúng.");
    }
  } else if (q.type === "MULTIPLE_CHOICE" && correctCount < 1) {
    warnings.push("Câu nhiều đáp án phải có ít nhất 1 đáp án đúng.");
  }

  return warnings;
}

export function distributePointsEvenly(questions: DraftQuestion[], totalTarget = 10): DraftQuestion[] {
  if (questions.length === 0) return [];
  const count = questions.length;
  const base = Math.floor((totalTarget / count) * 100) / 100;
  let running = 0;

  return questions.map((q, idx) => {
    let pts: number;
    if (idx === count - 1) {
      pts = Math.round((totalTarget - running) * 100) / 100;
      if (pts <= 0) pts = 0.01;
    } else {
      pts = base > 0 ? base : 0.01;
      running = Math.round((running + pts) * 100) / 100;
    }
    const next = { ...q, points: pts };
    return { ...next, warnings: validateDraftQuestion(next) };
  });
}

export function distributePointsByType(
  questions: DraftQuestion[],
  targetsByType: Partial<Record<DraftQuestionType, number>>
): DraftQuestion[] {
  if (questions.length === 0) return [];
  const nextPoints = new Map<number, number>();

  const types: DraftQuestionType[] = [
    "SINGLE_CHOICE",
    "MULTIPLE_CHOICE",
    "TRUE_FALSE",
    "ESSAY",
  ];

  for (const type of types) {
    const target = targetsByType[type];
    if (typeof target !== "number" || !Number.isFinite(target) || target <= 0) {
      continue;
    }
    const indices = questions
      .map((q, idx) => (q.type === type ? idx : -1))
      .filter((idx) => idx >= 0);
    if (indices.length === 0) continue;

    const base = Math.floor((target / indices.length) * 100) / 100;
    let running = 0;

    indices.forEach((qIdx, pos) => {
      let pts: number;
      if (pos === indices.length - 1) {
        pts = Math.round((target - running) * 100) / 100;
        if (pts <= 0) pts = 0.01;
      } else {
        pts = base > 0 ? base : 0.01;
        running = Math.round((running + pts) * 100) / 100;
      }
      nextPoints.set(qIdx, pts);
    });
  }

  return questions.map((q, idx) => {
    const pts = nextPoints.get(idx);
    if (pts === undefined) return q;
    const next = { ...q, points: pts };
    return { ...next, warnings: validateDraftQuestion(next) };
  });
}

function escapeHtmlBasic(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function convertMarkdownImagesToHtml(line: string): string {
  return line.replace(
    /!\[([^\]]*)\]\(((?:\/api\/v1\/uploads\/|https?:\/\/)[^)\s]+)\)/gi,
    (_m, alt: string, src: string) => {
      const safeAlt = alt.replace(/"/g, "&quot;") || "Hình minh họa";
      return `<img src="${src}" alt="${safeAlt}" />`;
    }
  );
}

function linesToHtml(lines: string[]): string {
  const cleaned = lines.map((l) => l.trim()).filter(Boolean);
  if (cleaned.length === 0) return "";
  return cleaned
    .map((line) => {
      const withImgs = convertMarkdownImagesToHtml(line);
      // Preserve safe inline <img> tags while escaping plain text around them
      const parts = withImgs.split(/(<img\b[^>]*>)/gi);
      const rendered = parts
        .map((part) => {
          if (/^<img\b/i.test(part)) return part;
          return escapeHtmlBasic(part);
        })
        .join("");
      return `<p>${rendered}</p>`;
    })
    .join("");
}

function parseAnswerKeyBlock(lines: string[]): Map<number, Set<string>> {
  const keyMap = new Map<number, Set<string>>();
  const joined = lines.join(" ");
  const pairRegex = /(\d+)\s*[.:-]\s*([A-Fa-f](?:\s*[,;/]\s*[A-Fa-f])*)/g;
  let match: RegExpExecArray | null;
  while ((match = pairRegex.exec(joined)) !== null) {
    const qNum = Number.parseInt(match[1], 10);
    const letters = match[2]
      .toUpperCase()
      .split(/[,;/\s]+/)
      .filter((ch) => /^[A-F]$/.test(ch));
    if (qNum > 0 && letters.length > 0) {
      keyMap.set(qNum, new Set(letters));
    }
  }
  return keyMap;
}

function splitInlineChoices(line: string): string[] {
  // Split multiple choices on a single line like: "A. 1   B. 2   C. 3   D. 4" or "A. 1\t*B. 2"
  const parts = line.split(/(?:\s{2,}|\t)(?=\*?[A-F][.)]\s+)/);
  if (parts.length > 1) {
    return parts.map((p) => p.trim()).filter(Boolean);
  }
  return [line];
}

function extractPointsFromText(text: string): { cleaned: string; points?: number } {
  const regex = /\((\d+(?:[.,]\d+)?)\s*(?:đ|điểm|diem|pts?)\)/i;
  const match = regex.exec(text);
  if (!match) return { cleaned: text };
  const val = Number.parseFloat(match[1].replace(",", "."));
  const cleaned = text.replace(regex, "").replace(/\s{2,}/g, " ").trim();
  return {
    cleaned,
    points: Number.isFinite(val) && val > 0 && val <= 100 ? val : undefined,
  };
}

export function parseExamText(
  rawText: string,
  options?: { defaultTopic?: string }
): ParsedExamResult {
  const defaultTopic = options?.defaultTopic?.trim() || "Tổng hợp";
  const globalWarnings: string[] = [];

  const normalized = rawText.replace(/\r\n?/g, "\n");
  const allLines = normalized.split("\n");

  // Detect optional footer answer key block ("ĐÁP ÁN" or "BẢNG ĐÁP ÁN")
  let answerKeyStart = -1;
  for (let i = 0; i < allLines.length; i += 1) {
    const trimmed = allLines[i].trim();
    if (/^(?:BẢNG\s+)?ĐÁP\s+ÁN(?:\s+CHI\s+TIẾT)?\s*:?\s*$/i.test(trimmed)) {
      answerKeyStart = i;
      break;
    }
  }

  const bodyLines = answerKeyStart >= 0 ? allLines.slice(0, answerKeyStart) : allLines;
  const answerKeyMap =
    answerKeyStart >= 0 ? parseAnswerKeyBlock(allLines.slice(answerKeyStart + 1)) : new Map<number, Set<string>>();

  const questionStartRegex = /^(?:Câu|Bài)\s*(\d+)\s*[:.)]\s*(.*)$/i;

  type RawBlock = {
    questionNumber: number;
    lines: string[];
  };

  const blocks: RawBlock[] = [];
  let current: RawBlock | null = null;

  for (const rawLine of bodyLines) {
    const line = rawLine.trim();
    if (!line) {
      if (current) current.lines.push("");
      continue;
    }
    const qMatch = questionStartRegex.exec(line);
    if (qMatch) {
      if (current) blocks.push(current);
      current = {
        questionNumber: Number.parseInt(qMatch[1], 10),
        lines: qMatch[2] ? [qMatch[2]] : [],
      };
    } else if (current) {
      current.lines.push(line);
    }
  }
  if (current) blocks.push(current);

  if (blocks.length === 0) {
    globalWarnings.push(
      'Chưa nhận diện được câu hỏi nào. Hãy bắt đầu mỗi câu bằng "Câu 1:", "Câu 2:"...'
    );
    return { questions: [], globalWarnings };
  }

  const questions: DraftQuestion[] = blocks.map((block, idx) => {
    const stemLines: string[] = [];
    const choiceEntries: Array<{ letter: string; text: string; isCorrect: boolean }> = [];
    const explanationLines: string[] = [];
    const inlineCorrectLetters = new Set<string>();
    let mode: "stem" | "choices" | "explanation" = "stem";

    for (const rawLine of block.lines) {
      if (!rawLine) continue;

      const expMatch = /^(?:Lời giải|Giải thích|Hướng dẫn giải)\s*[:.]\s*(.*)$/i.exec(rawLine);
      if (expMatch) {
        mode = "explanation";
        if (expMatch[1]?.trim()) explanationLines.push(expMatch[1].trim());
        continue;
      }

      const ansLineMatch = /^Đáp\s*án(?:\s*đúng)?\s*[:.]\s*([A-Fa-f](?:\s*[,;/]\s*[A-Fa-f])*)\s*$/i.exec(
        rawLine
      );
      if (ansLineMatch) {
        ansLineMatch[1]
          .toUpperCase()
          .split(/[,;/\s]+/)
          .filter((ch) => /^[A-F]$/.test(ch))
          .forEach((ch) => inlineCorrectLetters.add(ch));
        continue;
      }

      if (mode === "explanation") {
        explanationLines.push(rawLine);
        continue;
      }

      const segments = splitInlineChoices(rawLine);
      let matchedAnyChoice = false;

      for (const seg of segments) {
        const cMatch = /^(\*?)\s*([A-F])[.)]\s+(.*)$/.exec(seg);
        if (cMatch) {
          matchedAnyChoice = true;
          mode = "choices";
          choiceEntries.push({
            letter: cMatch[2].toUpperCase(),
            text: cMatch[3].trim(),
            isCorrect: cMatch[1] === "*",
          });
        } else if (mode === "choices" && choiceEntries.length > 0 && segments.length === 1) {
          choiceEntries[choiceEntries.length - 1].text += ` ${seg}`;
        } else {
          stemLines.push(seg);
        }
      }

      if (matchedAnyChoice) {
        mode = "choices";
      }
    }

    // Apply inline "Đáp án: ..." or footer answer key
    const footerSet = answerKeyMap.get(block.questionNumber) ?? answerKeyMap.get(idx + 1);
    const mergedCorrect = new Set<string>([
      ...Array.from(inlineCorrectLetters),
      ...(footerSet ? Array.from(footerSet) : []),
    ]);

    for (const entry of choiceEntries) {
      if (mergedCorrect.has(entry.letter)) {
        entry.isCorrect = true;
      }
    }

    let rawStemJoined = stemLines.join("\n");
    let explicitType: DraftQuestionType | null = null;
    if (/\[Tự\s*luận\]/i.test(rawStemJoined)) {
      explicitType = "ESSAY";
      rawStemJoined = rawStemJoined.replace(/\[Tự\s*luận\]/gi, "").trim();
    } else if (/\[Nhiều\s*đáp\s*án\]/i.test(rawStemJoined)) {
      explicitType = "MULTIPLE_CHOICE";
      rawStemJoined = rawStemJoined.replace(/\[Nhiều\s*đáp\s*án\]/gi, "").trim();
    } else if (/\[Đúng\s*\/?\s*Sai\]/i.test(rawStemJoined)) {
      explicitType = "TRUE_FALSE";
      rawStemJoined = rawStemJoined.replace(/\[Đúng\s*\/?\s*Sai\]/gi, "").trim();
    }

    const { cleaned: stemWithOutPts, points } = extractPointsFromText(rawStemJoined);
    const finalStemLines = stemWithOutPts.split("\n");
    const contentHtml = linesToHtml(finalStemLines);
    const explanation = linesToHtml(explanationLines);

    const choices: DraftChoice[] = choiceEntries.map((c) => ({
      id: createDraftId("choice"),
      content: c.text,
      isCorrect: c.isCorrect,
    }));

    const correctCount = choices.filter((c) => c.isCorrect).length;
    let detectedType: DraftQuestionType;
    if (explicitType) {
      detectedType = explicitType;
    } else if (choices.length === 0) {
      detectedType = "ESSAY";
    } else if (
      choices.length === 2 &&
      choices.every((c) => /^(đúng|sai|true|false)$/i.test(stripHtmlToPlainText(c.content)))
    ) {
      detectedType = "TRUE_FALSE";
    } else if (correctCount >= 2) {
      detectedType = "MULTIPLE_CHOICE";
    } else {
      detectedType = "SINGLE_CHOICE";
    }

    const draft: DraftQuestion = {
      clientId: createDraftId("q"),
      type: detectedType,
      topic: defaultTopic,
      difficulty: "MEDIUM",
      contentHtml,
      explanation,
      points: points ?? 1,
      choices: detectedType === "ESSAY" ? [] : choices,
      warnings: [],
    };

    draft.warnings = validateDraftQuestion(draft);
    return draft;
  });

  return { questions, globalWarnings };
}

export function parseExamHtml(
  rawHtml: string,
  options?: { defaultTopic?: string }
): ParsedExamResult {
  // Strip any script/style blocks defensively before parsing
  let html = rawHtml
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "");

  // Normalize safe <img> tags to clean <img src="..." alt="..." />
  html = html.replace(/<img\b([^>]*)>/gi, (_full, attrs: string) => {
    const srcMatch = /\bsrc=["']([^"']+)["']/i.exec(attrs);
    if (!srcMatch) return "";
    const src = srcMatch[1];
    if (!src.startsWith("/api/v1/uploads/") && !/^https?:\/\//i.test(src)) {
      return "";
    }
    const altMatch = /\balt=["']([^"']*)["']/i.exec(attrs);
    const alt = altMatch ? altMatch[1].replace(/"/g, "&quot;") : "Hình minh họa";
    return `<img src="${src}" alt="${alt}" />`;
  });

  // Detect Word underline / bold markers around choice letters like <u>A.</u> or <strong>A.</strong>
  html = html.replace(
    /<(u|strong|b)\b[^>]*>\s*(\*?[A-F])\s*([.)]?)\s*<\/\1>\s*([.)]?)/gi,
    (_m, _tag, letter: string, dot1: string, dot2: string) => {
      const cleanLetter = letter.replace("*", "").toUpperCase();
      const sep = dot1 || dot2 || ".";
      if (!dot1 && !dot2) return `${cleanLetter}`;
      return `*${cleanLetter}${sep} `;
    }
  );

  // Convert block boundaries into newlines while keeping safe <img> tags
  const textWithImg = html
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<(?!img\b)[^>]+>/gi, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");

  return parseExamText(textWithImg, options);
}

export function choiceToEditableText(content: string): string {
  const withMdImgs = content.replace(/<img\b([^>]*)>/gi, (_full, attrs: string) => {
    const srcMatch = /\bsrc=["']([^"']+)["']/i.exec(attrs);
    if (!srcMatch) return "";
    const altMatch = /\balt=["']([^"']*)["']/i.exec(attrs);
    const alt = altMatch?.[1]?.trim() || "Hình minh họa";
    return `![${alt}](${srcMatch[1]})`;
  });

  return withMdImgs
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .trim();
}

function htmlToEditableText(html: string): string {
  const withMdImgs = html.replace(/<img\b([^>]*)>/gi, (_full, attrs: string) => {
    const srcMatch = /\bsrc=["']([^"']+)["']/i.exec(attrs);
    if (!srcMatch) return "";
    const altMatch = /\balt=["']([^"']*)["']/i.exec(attrs);
    const alt = altMatch?.[1]?.trim() || "Hình minh họa";
    return `\n![${alt}](${srcMatch[1]})\n`;
  });

  return withMdImgs
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(
      /<\/?(?:p|div|span|strong|b|em|i|u|sub|sup|ul|ol|li|blockquote|code|pre|h[1-6]|tr|td|th|table|thead|tbody|br|hr)\b[^>]*>/gi,
      " "
    )
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n");
}

export function serializeDraftToText(questions: DraftQuestion[]): string {
  const letters = ["A", "B", "C", "D", "E", "F"];
  return questions
    .map((q, idx) => {
      const typeTag =
        q.type === "ESSAY"
          ? "[Tự luận] "
          : q.type === "MULTIPLE_CHOICE"
            ? "[Nhiều đáp án] "
            : q.type === "TRUE_FALSE"
              ? "[Đúng/Sai] "
              : "";
      const ptsTag = q.points !== 1 ? ` (${q.points}đ)` : "";
      const stem = htmlToEditableText(q.contentHtml);
      const stemLines = stem.split("\n");
      const firstLine = stemLines[0] ?? "";
      const restStemLines = stemLines.slice(1);
      const lines = [`Câu ${idx + 1}: ${typeTag}${firstLine}${ptsTag}`, ...restStemLines];

      if (q.type !== "ESSAY") {
        q.choices.forEach((c, cIdx) => {
          const letter = letters[cIdx] ?? String(cIdx + 1);
          const prefix = c.isCorrect ? `*${letter}.` : `${letter}.`;
          lines.push(`${prefix} ${choiceToEditableText(c.content)}`);
        });
      }

      const exp = htmlToEditableText(q.explanation);
      if (exp) {
        lines.push(`Lời giải: ${exp}`);
      }
      return lines.join("\n");
    })
    .join("\n\n");
}
