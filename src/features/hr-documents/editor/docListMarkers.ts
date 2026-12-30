import { CFB } from 'xlsx'

/**
 * Ký hiệu danh sách tự động ("1.", "a)", "-") trong file .doc đời cũ. Word không lưu ký hiệu trong
 * chữ của đoạn mà để ở bảng danh sách (PlfLst / PlfLfo — MS-DOC 2.9.150), và `@file-viewer/doc`
 * không đọc bảng này → tự đọc và đánh số lại, nếu không điều khoản hợp đồng sẽ mất số thứ tự.
 */

type ListLevel = {
  start: number
  /** Kiểu số (MS-OSHARED `MSONFC`). */
  format: number
  /** Chữ mẫu; ký tự có mã < 9 là chỗ điền số của cấp tương ứng. */
  template: string
  /** Cấp này viết mọi số dạng 1, 2, 3 (vd. "1.1" dù cấp trên là "I"). */
  legal: boolean
  /** Theo sau ký hiệu: 0 = tab, 1 = dấu cách, 2 = không có gì. */
  follow: number
}
type ListOverride = { listId: number; starts: Map<number, number>; levels: Map<number, ListLevel> }
export type DocListTable = { lists: Map<number, ListLevel[]>; overrides: ListOverride[] }

const NFC_BULLET = 23
const NFC_NONE = 255
const LEVELS = 9
/** Vị trí cặp fc/lcb trong FIB (0x9A + 8 × chỉ số). */
const FIB_PLF_LST = 0x9a + 8 * 73
const FIB_PLF_LFO = 0x9a + 8 * 74

/** Dấu đầu dòng thuộc phông Symbol / Wingdings (vùng mã riêng) → ký tự Unicode tương đương. */
const SYMBOL_BULLETS: Record<number, string> = {
  0x6f: '○',
  0xf0b7: '•',
  0xf0a7: '▪',
  0xf0a8: '□',
  0xf0d8: '➢',
  0xf0fc: '✓',
  0xf076: '❖',
  0xf02d: '-',
  0xf0e0: '→',
}

function readLevel(view: DataView, offset: number): { level: ListLevel; end: number } {
  const flags = view.getUint8(offset + 5)
  const chpx = view.getUint8(offset + 24)
  const papx = view.getUint8(offset + 25)
  const textAt = offset + 28 + papx + chpx
  const length = view.getUint16(textAt, true)
  let template = ''
  for (let i = 0; i < length; i++) {
    template += String.fromCharCode(view.getUint16(textAt + 2 + i * 2, true))
  }
  return {
    level: {
      start: view.getInt32(offset, true),
      format: view.getUint8(offset + 4),
      legal: Boolean(flags & 0x04),
      follow: view.getUint8(offset + 15),
      template,
    },
    end: textAt + 2 + length * 2,
  }
}

function readLists(view: DataView, start: number, size: number): Map<number, ListLevel[]> {
  const lists = new Map<number, ListLevel[]>()
  const count = view.getInt16(start, true)
  // Phần chi tiết từng cấp nằm ngay sau PlfLst (không tính trong `size`).
  let offset = start + size
  for (let i = 0; i < count; i++) {
    const header = start + 2 + i * 28
    const levelCount = view.getUint8(header + 26) & 0x01 ? 1 : LEVELS
    const levels: ListLevel[] = []
    for (let l = 0; l < levelCount; l++) {
      const { level, end } = readLevel(view, offset)
      levels.push(level)
      offset = end
    }
    lists.set(view.getInt32(header, true), levels)
  }
  return lists
}

function readOverrides(view: DataView, start: number): ListOverride[] {
  const count = view.getUint32(start, true)
  const overrides: ListOverride[] = []
  let offset = start + 4 + count * 16
  for (let i = 0; i < count; i++) {
    const header = start + 4 + i * 16
    const override: ListOverride = {
      listId: view.getInt32(header, true),
      starts: new Map(),
      levels: new Map(),
    }
    overrides.push(override)
    const levelCount = view.getUint8(header + 12)
    offset += 4
    for (let l = 0; l < levelCount; l++) {
      const flags = view.getUint32(offset + 4, true)
      const index = flags & 0x0f
      if (flags & 0x10) override.starts.set(index, view.getInt32(offset, true))
      offset += 8
      if (flags & 0x20) {
        const { level, end } = readLevel(view, offset)
        override.levels.set(index, level)
        offset = end
      }
    }
  }
  return overrides
}

/** `null` = file không có danh sách tự động (hoặc bảng danh sách hỏng → bỏ qua, vẫn hiện chữ). */
export function readDocListTable(bytes: Uint8Array): DocListTable | null {
  try {
    const container = CFB.read(bytes, { type: 'array' })
    const stream = (name: string): DataView | null => {
      const content = CFB.find(container, name)?.content
      if (!content) return null
      const data = Uint8Array.from(content as ArrayLike<number>)
      return new DataView(data.buffer)
    }
    const word = stream('/WordDocument')
    if (!word) return null
    const table = stream(word.getUint16(0x0a, true) & 0x0200 ? '/1Table' : '/0Table')
    const lstSize = word.getUint32(FIB_PLF_LST + 4, true)
    const lfoSize = word.getUint32(FIB_PLF_LFO + 4, true)
    if (!table || !lstSize || !lfoSize) return null
    return {
      lists: readLists(table, word.getUint32(FIB_PLF_LST, true), lstSize),
      overrides: readOverrides(table, word.getUint32(FIB_PLF_LFO, true)),
    }
  } catch {
    return null
  }
}

function roman(n: number): string {
  const steps: Array<[number, string]> = [
    [1000, 'm'],
    [900, 'cm'],
    [500, 'd'],
    [400, 'cd'],
    [100, 'c'],
    [90, 'xc'],
    [50, 'l'],
    [40, 'xl'],
    [10, 'x'],
    [9, 'ix'],
    [5, 'v'],
    [4, 'iv'],
    [1, 'i'],
  ]
  let rest = n
  let out = ''
  for (const [value, text] of steps) {
    while (rest >= value) {
      out += text
      rest -= value
    }
  }
  return out
}

/** Word đánh chữ: a…z, rồi aa, bb… */
function letter(n: number): string {
  return String.fromCharCode(97 + ((n - 1) % 26)).repeat(Math.ceil(n / 26))
}

function formatNumber(n: number, format: number): string {
  if (n > 0 && n < 4000) {
    if (format === 1) return roman(n).toUpperCase()
    if (format === 2) return roman(n)
    if (format === 3) return letter(n).toUpperCase()
    if (format === 4) return letter(n)
  }
  if (format === 22) return String(n).padStart(2, '0')
  return String(n)
}

function bulletText(template: string): string {
  return Array.from(template, (ch) => {
    const code = ch.charCodeAt(0)
    return SYMBOL_BULLETS[code] ?? (code >= 0xe000 && code <= 0xf8ff ? '•' : ch)
  }).join('')
}

/**
 * Bộ đánh số chạy theo thứ tự đoạn trong văn bản: gọi lần lượt cho từng đoạn, trả về ký hiệu kèm
 * khoảng cách phía sau ("1. "), hoặc chuỗi rỗng nếu đoạn không thuộc danh sách.
 */
export function createDocListNumbering(table: DocListTable | null) {
  const counters = new Map<number, Array<number | undefined>>()
  const startedOverrides = new Set<string>()

  return (listIndex: number | undefined, levelIndex: number | undefined): string => {
    if (!table || !listIndex) return ''
    // 0xF802–0xFFFF: số âm của chỉ số (đoạn tự đặt thụt lề riêng, vẫn thuộc danh sách).
    const index = listIndex > 0xf801 ? 0x10000 - listIndex : listIndex
    const override = table.overrides[index - 1]
    const levels = override && table.lists.get(override.listId)
    const depth = Math.min(levelIndex ?? 0, LEVELS - 1)
    const levelAt = (l: number) => override?.levels.get(l) ?? levels?.[l]
    const level = levelAt(depth)
    if (!override || !level) return ''

    const counter = counters.get(override.listId) ?? []
    counters.set(override.listId, counter)
    const key = `${index}:${depth}`
    const overrideStart = startedOverrides.has(key) ? undefined : override.starts.get(depth)
    startedOverrides.add(key)
    const current = counter[depth]
    counter[depth] = overrideStart ?? (current === undefined ? level.start : current + 1)
    counter.length = depth + 1

    if (level.format === NFC_NONE && !level.template) return ''
    const text =
      level.format === NFC_BULLET
        ? bulletText(level.template)
        : Array.from(level.template, (ch) => {
            const l = ch.charCodeAt(0)
            if (l >= LEVELS) return ch
            const source = levelAt(l)
            if (!source || source.format === NFC_NONE) return ''
            counter[l] ??= source.start
            return formatNumber(counter[l], level.legal ? 0 : source.format)
          }).join('')
    if (!text.trim()) return ''
    return level.follow === 2 ? text : `${text} `
  }
}
