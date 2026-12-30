import { read, utils, type WorkBook } from 'xlsx'

/** Chỉ hiện phần đầu của bảng quá lớn để trang không bị treo; cần đủ thì tải file. */
export const SHEET_PREVIEW_MAX_ROWS = 1000
export const SHEET_PREVIEW_MAX_COLS = 60

export type SheetPreviewCell = { text: string; colSpan: number; rowSpan: number; numeric: boolean }
export type SheetPreview = {
  name: string
  /** `null` = ô nằm trong vùng đã gộp vào ô khác. */
  rows: Array<Array<SheetPreviewCell | null>>
  truncated: boolean
}

function toPreview(book: WorkBook, name: string): SheetPreview {
  const sheet = book.Sheets[name]
  const ref = sheet?.['!ref']
  if (!sheet || !ref) return { name, rows: [], truncated: false }
  const full = utils.decode_range((sheet['!fullref'] as string | undefined) ?? ref)
  const range = utils.decode_range(ref)
  const lastRow = Math.min(range.e.r, SHEET_PREVIEW_MAX_ROWS - 1)
  const lastCol = Math.min(range.e.c, SHEET_PREVIEW_MAX_COLS - 1)

  const rows: SheetPreview['rows'] = []
  for (let r = 0; r <= lastRow; r++) {
    const row: Array<SheetPreviewCell | null> = []
    for (let c = 0; c <= lastCol; c++) {
      const cell = sheet[utils.encode_cell({ r, c })]
      row.push({
        text: cell ? utils.format_cell(cell) : '',
        colSpan: 1,
        rowSpan: 1,
        numeric: cell?.t === 'n',
      })
    }
    rows.push(row)
  }
  for (const { s, e } of sheet['!merges'] ?? []) {
    const lead = rows[s.r]?.[s.c]
    if (!lead) continue
    const endRow = Math.min(e.r, lastRow)
    const endCol = Math.min(e.c, lastCol)
    lead.rowSpan = endRow - s.r + 1
    lead.colSpan = endCol - s.c + 1
    for (let r = s.r; r <= endRow; r++) {
      for (let c = s.c; c <= endCol; c++) if (r !== s.r || c !== s.c) rows[r]![c] = null
    }
  }
  return { name, rows, truncated: full.e.r > lastRow || full.e.c > lastCol }
}

/** File Excel (.xlsx, .xls) → các trang tính để hiện dạng bảng; bỏ trang tính đang ẩn. */
export function readSheetPreviews(data: ArrayBuffer): SheetPreview[] {
  const book = read(data, { type: 'array', sheetRows: SHEET_PREVIEW_MAX_ROWS })
  return book.SheetNames.filter((_, i) => !book.Workbook?.Sheets?.[i]?.Hidden).map((name) =>
    toPreview(book, name)
  )
}
