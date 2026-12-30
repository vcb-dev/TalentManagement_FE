import { readFileSync } from 'node:fs'
import path from 'node:path'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { CFB, utils, write } from 'xlsx'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HrDocumentList } from '../components/DocumentParts'
import { useHrDocumentWorkspace } from '../components/useHrDocumentWorkspace'
import { createDocListNumbering, readDocListTable } from '../editor/docListMarkers'
import { wordToEditorHtml } from '../editor/importWord'
import { SHEET_PREVIEW_MAX_ROWS, readSheetPreviews } from '../editor/sheetPreview'
import type { HrDocument, HrDocumentCategoryWithDocs } from '../types'

/** File .doc nhị phân thật (Word 97–2003), nội dung bịa. */
const DOC_BYTES = readFileSync(path.join(__dirname, 'fixtures/hop-dong-mau.doc'))
const toArrayBuffer = (b: Uint8Array) => Uint8Array.from(b).buffer as ArrayBuffer

const api = vi.hoisted(() => ({ get: vi.fn(), fileUrl: vi.fn() }))
vi.mock('../api', () => ({ hrDocumentApi: api }))

describe('mở file .doc đời cũ', () => {
  it('giữ chữ tiếng Việt, đậm / nghiêng / gạch chân, cỡ chữ, màu, căn lề, bảng có viền', async () => {
    const html = await wordToEditorHtml(toArrayBuffer(DOC_BYTES))
    const body = new DOMParser().parseFromString(html, 'text/html').body
    const [title, party] = Array.from(body.querySelectorAll('p'))
    expect(title!.textContent).toBe('HỢP ĐỒNG THỬ NGHIỆM')
    expect(title!.style.textAlign).toBe('center')
    expect(title!.querySelector('strong')).not.toBeNull()
    expect(title!.querySelector('span')!.style.fontSize).toBe('18.5pt')
    expect(party!.style.textAlign).toBe('justify')
    expect(party!.querySelector('em')!.textContent).toBe('Nguyễn Văn A')
    expect(party!.querySelector('u')!.textContent).toBe('Giám đốc')
    expect(Array.from(body.querySelectorAll('td'), (td) => td.textContent)).toEqual([
      'Hạng mục',
      'Mức',
      'Lương',
      '5.310.000',
    ])
    expect(body.querySelector('table')!.hasAttribute('data-borderless')).toBe(false)
    expect(body.querySelectorAll('td')[3]!.innerHTML).toContain('color: #b00004')
  })

  it('không phải file Word → báo lỗi dễ hiểu', async () => {
    const text = toArrayBuffer(new TextEncoder().encode('không phải file Word'))
    await expect(wordToEditorHtml(text)).rejects.toThrow('Không đọc được file Word này')
  })
})

/** Dựng phần tối thiểu của file .doc: chỉ bảng danh sách (PlfLst + PlfLfo). */
function docWithLists(
  levels: Array<{ start: number; format: number; template: string }>,
  overrideStarts: Array<number | null>
): Uint8Array {
  const bytes: number[] = []
  const u8 = (...v: number[]) => bytes.push(...v)
  const u16 = (v: number) => u8(v & 0xff, (v >> 8) & 0xff)
  const u32 = (v: number) => (u16(v & 0xffff), u16((v >>> 16) & 0xffff))
  const zeros = (n: number) => u8(...new Array<number>(n).fill(0))

  u16(1)
  u32(77)
  zeros(24)
  const lstSize = bytes.length
  for (let i = 0; i < 9; i++) {
    const level = levels[i] ?? { start: 1, format: 255, template: '' }
    u32(level.start)
    u8(level.format, 0)
    zeros(22)
    u16(level.template.length)
    for (const ch of level.template) u16(ch.charCodeAt(0))
  }
  const lfoStart = bytes.length
  u32(overrideStarts.length)
  for (const start of overrideStarts) {
    u32(77)
    zeros(8)
    u8(start === null ? 0 : 1, 0, 0, 0)
  }
  for (const start of overrideStarts) {
    u32(0xffffffff)
    if (start !== null) {
      u32(start)
      u32(0x10)
    }
  }

  const word = new DataView(new ArrayBuffer(0x400))
  word.setUint16(0x0a, 0x0200, true)
  word.setUint32(0x2e2, 0, true)
  word.setUint32(0x2e6, lstSize, true)
  word.setUint32(0x2ea, lfoStart, true)
  word.setUint32(0x2ee, bytes.length - lfoStart, true)
  const file = CFB.utils.cfb_new()
  CFB.utils.cfb_add(file, '/WordDocument', new Uint8Array(word.buffer))
  CFB.utils.cfb_add(file, '/1Table', Uint8Array.from(bytes))
  return Uint8Array.from(CFB.write(file, { type: 'array' }) as number[])
}

describe('ký hiệu danh sách tự động trong file .doc', () => {
  it('đánh số nhiều cấp, về đầu khi sang mục mới, đoạn ngoài danh sách để trống', () => {
    const table = readDocListTable(
      docWithLists(
        [
          { start: 1, format: 0, template: 'Điều \u0000.' },
          { start: 1, format: 0, template: '\u0000.\u0001.' },
          { start: 1, format: 4, template: '\u0002)' },
        ],
        [null]
      )
    )
    const mark = createDocListNumbering(table)
    const levels = [0, 1, 1, 2, 2, 0, 1, 2]
    expect(levels.map((l) => mark(1, l))).toEqual(
      ['Điều 1.', '1.1.', '1.2.', 'a)', 'b)', 'Điều 2.', '2.1.', 'a)'].map((m) =>
        // Theo sau là tab / dấu cách.
        expect.stringMatching(new RegExp(`^${m.replace(/[.)]/g, '\\$&')}\\s$`))
      )
    )
    expect(mark(undefined, 0)).toBe('')
    expect(mark(0, 0)).toBe('')
  })

  it('gạch đầu dòng, dấu chấm phông Symbol, danh sách tự đặt số bắt đầu', () => {
    const dash = createDocListNumbering(
      readDocListTable(docWithLists([{ start: 1, format: 23, template: '-' }], [null]))
    )
    expect(dash(1, 0).trim()).toBe('-')
    const symbol = createDocListNumbering(
      readDocListTable(docWithLists([{ start: 1, format: 23, template: '\uf0b7' }], [null]))
    )
    expect(symbol(1, 0).trim()).toBe('•')
    const restart = createDocListNumbering(
      readDocListTable(docWithLists([{ start: 1, format: 2, template: '\u0000.' }], [null, 4]))
    )
    expect(
      [restart(1, 0), restart(1, 0), restart(2, 0), restart(2, 0)].map((m) => m.trim())
    ).toEqual(['i.', 'ii.', 'iv.', 'v.'])
  })

  it('file không có danh sách / bảng hỏng → bỏ qua, không lỗi', () => {
    expect(createDocListNumbering(readDocListTable(new Uint8Array([1, 2, 3])))(1, 0)).toBe('')
  })
})

describe('xem file Excel', () => {
  it('giá trị theo định dạng hiển thị, ô gộp, bỏ trang tính ẩn, cắt bảng quá dài', () => {
    const book = utils.book_new()
    const sheet = utils.aoa_to_sheet([
      ['Bảng lương', null],
      ['Mức', 5310000],
    ])
    sheet['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 1 } }]
    sheet['B2'].z = '#,##0'
    utils.book_append_sheet(book, sheet, 'Lương')
    utils.book_append_sheet(book, utils.aoa_to_sheet([['bí mật']]), 'Ẩn')
    const long = Array.from({ length: SHEET_PREVIEW_MAX_ROWS + 5 }, (_, i) => [i])
    utils.book_append_sheet(book, utils.aoa_to_sheet(long), 'Dài')
    book.Workbook = { Sheets: [{ Hidden: 0 }, { Hidden: 1 }, { Hidden: 0 }] }
    const [salary, big, ...rest] = readSheetPreviews(write(book, { type: 'array' }) as ArrayBuffer)
    expect(rest).toEqual([])
    expect(salary).toMatchObject({ name: 'Lương', truncated: false })
    expect(salary!.rows[0]).toEqual([
      { text: 'Bảng lương', colSpan: 2, rowSpan: 1, numeric: false },
      null,
    ])
    expect(salary!.rows[1]![1]).toMatchObject({ text: '5,310,000', numeric: true })
    expect(big).toMatchObject({ name: 'Dài', truncated: true })
    expect(big!.rows).toHaveLength(SHEET_PREVIEW_MAX_ROWS)
  })
})

describe('nút Xem / Chỉnh sửa trong danh sách tài liệu', () => {
  const wordDoc: HrDocument = {
    id: 'd1',
    categoryId: 'c1',
    userId: null,
    title: 'Hợp đồng mẫu',
    kind: 'FILE',
    hasFile: true,
    fileName: 'hop-dong-mau.doc',
    mimeType: 'application/msword',
    sizeBytes: DOC_BYTES.length,
    issuedOn: null,
    expiresOn: null,
    note: null,
    createdAt: '2026-12-28T00:00:00Z',
    updatedAt: '2026-12-28T00:00:00Z',
    createdBy: null,
    updatedBy: null,
  }
  const pdfDoc: HrDocument = {
    ...wordDoc,
    id: 'd2',
    title: 'Bản scan',
    fileName: 'scan.pdf',
    mimeType: 'application/pdf',
  }
  const categories: HrDocumentCategoryWithDocs[] = [
    {
      id: 'c1',
      scope: 'LIBRARY',
      name: 'Mẫu hợp đồng',
      description: null,
      sortOrder: 10,
      documents: [wordDoc, pdfDoc],
    },
  ]

  function Library({ canManage }: { canManage: boolean }) {
    const workspace = useHrDocumentWorkspace({ owner: { kind: 'library' }, categories, canManage })
    return (
      <>
        <HrDocumentList
          documents={categories[0]!.documents}
          actions={workspace.actions}
          todayIso="2026-12-30"
          canManage={canManage}
          empty=""
        />
        {workspace.dialogs}
      </>
    )
  }
  const renderLibrary = (canManage: boolean) =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Library canManage={canManage} />
      </QueryClientProvider>
    )
  const page = () => document.querySelector('.ProseMirror')

  beforeEach(() => {
    api.get.mockResolvedValue({ ...wordDoc, contentHtml: null })
    api.fileUrl.mockResolvedValue({ url: 'https://be.example/storage/private/a.doc' })
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(toArrayBuffer(DOC_BYTES)))
    )
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('Xem file Word: hiện nội dung chỉ đọc, không tải xuống; bấm Chỉnh sửa mới bật soạn thảo', async () => {
    renderLibrary(true)
    fireEvent.click(screen.getByRole('button', { name: 'Xem Hợp đồng mẫu' }))
    await screen.findByText('HỢP ĐỒNG THỬ NGHIỆM')
    expect(api.fileUrl).toHaveBeenCalledTimes(1)
    expect(api.fileUrl).toHaveBeenCalledWith({ kind: 'library' }, 'd1', false)
    expect(page()!.getAttribute('contenteditable')).toBe('false')
    expect(screen.queryByRole('button', { name: 'Lưu' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Chỉnh sửa' }))
    await waitFor(() => expect(page()!.getAttribute('contenteditable')).toBe('true'))
    expect(page()!.textContent).toContain('HỢP ĐỒNG THỬ NGHIỆM')
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeTruthy()
  })

  it('nút Chỉnh sửa ở dòng tài liệu mở thẳng trình soạn thảo; PDF không có nút này', async () => {
    renderLibrary(true)
    expect(screen.queryByRole('button', { name: 'Chỉnh sửa Bản scan' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Chỉnh sửa Hợp đồng mẫu' }))
    await screen.findByText('HỢP ĐỒNG THỬ NGHIỆM')
    expect(page()!.getAttribute('contenteditable')).toBe('true')
  })

  it('người chỉ được xem: xem được, không có nút Chỉnh sửa', async () => {
    renderLibrary(false)
    expect(screen.queryByRole('button', { name: 'Chỉnh sửa Hợp đồng mẫu' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Xem Hợp đồng mẫu' }))
    await screen.findByText('HỢP ĐỒNG THỬ NGHIỆM')
    expect(page()!.getAttribute('contenteditable')).toBe('false')
    expect(screen.queryByRole('button', { name: 'Chỉnh sửa' })).toBeNull()
  })
})
