/**
 * Tách phần "Gợi ý" khỏi nội dung câu hỏi (stem) để hiển thị riêng.
 * DB vẫn lưu nguyên một trường `stem` — việc tách chỉ diễn ra ở giao diện.
 *
 * Các định dạng đang có trong đề:
 *   "Câu hỏi…\n\nGợi ý:\n• ý 1\n• ý 2"   (đề tự luận Văn hóa)
 *   "Câu hỏi…\n💡 Gợi ý: một đoạn văn"   (đề Editor)
 *   "Câu hỏi…? Gợi ý: • ý 1 • ý 2"       (gõ liền một dòng)
 */

export type QuestionHint = {
  /** Các đoạn văn không có gạch đầu dòng (đứng trước danh sách nếu có). */
  intro: string[]
  /** Các ý gạch đầu dòng, đã bỏ ký hiệu đầu dòng. */
  items: string[]
}

export type SplitQuestion = {
  question: string
  hint: QuestionHint | null
}

// "Gợi ý:" chỉ được tính khi đứng đầu dòng hoặc ngay sau dấu kết câu,
// để không cắt nhầm câu hỏi kiểu "…theo gợi ý: …" ở giữa câu.
const HINT_MARKER_RE = /(^|\n|[.?!…][ \t]+)[ \t]*(?:💡[ \t]*)?gợi ý[ \t]*:/iu

// Ký hiệu đầu dòng; "-", "–", "—", "*", "+" phải có khoảng trắng phía sau
// để không ăn mất số âm hay chữ bắt đầu bằng dấu gạch.
const BULLET_RE = /^(?:[•●▪◦‣]|[-–—*+](?=\s))\s*/u

function parseHintBody(body: string): QuestionHint | null {
  // "• a • b" nằm cùng một dòng → mỗi ý một dòng
  const text = body.replace(/[ \t]+•[ \t]*/gu, '\n• ').trim()
  if (!text) return null

  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

  const intro: string[] = []
  const items: string[] = []
  for (const line of lines) {
    if (BULLET_RE.test(line)) {
      const item = line.replace(BULLET_RE, '').trim()
      if (item) items.push(item)
    } else if (items.length > 0) {
      // dòng nối tiếp của ý trước đó
      items[items.length - 1] += ` ${line}`
    } else {
      intro.push(line)
    }
  }
  if (intro.length === 0 && items.length === 0) return null
  return { intro, items }
}

export function splitQuestionHint(stem: string | null | undefined): SplitQuestion {
  const text = (stem ?? '').normalize('NFC').replace(/\r\n?/g, '\n')
  const match = HINT_MARKER_RE.exec(text)
  if (!match) return { question: text.trim(), hint: null }

  // Giữ lại dấu kết câu nếu "Gợi ý:" nằm cùng dòng với câu hỏi
  const question = (text.slice(0, match.index) + (match[1] ?? '').trim()).trim()
  if (!question) return { question: text.trim(), hint: null }

  const hint = parseHintBody(text.slice(match.index + match[0].length))
  return { question, hint }
}

/** Gợi ý đã tách → nội dung ô nhập trong form soạn đề (mỗi dòng một ý). */
export function hintToEditorText(hint: QuestionHint | null): string {
  if (!hint) return ''
  return [...hint.intro, ...hint.items].join('\n')
}

/**
 * Ghép câu hỏi + ô gợi ý (mỗi dòng một ý) thành `stem` lưu DB:
 * 1 dòng → "Gợi ý: …" (đoạn văn), nhiều dòng → danh sách "• …".
 */
export function composeQuestionStem(question: string, hintText: string): string {
  const q = question.trim()
  const lines = hintText
    .normalize('NFC')
    .split(/\r?\n/)
    .map((l) => l.trim().replace(BULLET_RE, '').trim())
    .filter(Boolean)
  if (lines.length === 0) return q
  if (lines.length === 1) return `${q}\n\nGợi ý: ${lines[0]}`
  return `${q}\n\nGợi ý:\n${lines.map((l) => `• ${l}`).join('\n')}`
}

/**
 * Ô câu hỏi lẫn cả "Gợi ý: …" (thường do dán nguyên đoạn) → chuyển phần gợi ý
 * sang ô gợi ý (nối sau nội dung đang có) để stem chỉ có một phần "Gợi ý:".
 */
export function extractHintFromQuestion(
  question: string,
  hintText: string
): { question: string; hintText: string } {
  const split = splitQuestionHint(question)
  if (!split.hint) return { question, hintText }
  const moved = hintToEditorText(split.hint)
  return {
    question: split.question,
    hintText: hintText.trim() ? `${hintText.trimEnd()}\n${moved}` : moved,
  }
}
