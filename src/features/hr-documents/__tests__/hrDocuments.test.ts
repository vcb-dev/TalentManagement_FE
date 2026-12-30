import { generateHTML, generateJSON, type JSONContent } from '@tiptap/react'
import { Packer } from 'docx'
import JSZip from 'jszip'
import mammoth from 'mammoth'
import { describe, expect, it } from 'vitest'
import { toHrDocumentFormData } from '../api'
import {
  canEditDocument,
  expiryStatus,
  formatDateVi,
  formatFileSize,
  hrFileKind,
  matchesDocumentSearch,
  safeDownloadName,
  titleFromFileName,
  todayVnIso,
  validateHrDocumentFile,
} from '../documentUtils'
import { DOCUMENT_TEMPLATES } from '../editor/documentTemplates'
import {
  buildDocxDocument,
  decodeDataUrlImage,
  toDocxColor,
  toDocxHalfPoints,
} from '../editor/exportDocx'
import { buildEditorExtensions } from '../editor/extensions'
import {
  BORDERLESS_TABLE_STYLE_ID,
  applyDocxFormattingMarkers,
  convertDocxWith,
  markBorderlessTables,
  prepareDocxForImport,
  type MammothLike,
} from '../editor/importDocx'
import { buildPrintHtml } from '../editor/printDocument'
import type { HrDocument } from '../types'

const extensions = buildEditorExtensions()
const toJson = (html: string) => generateJSON(html, extensions) as JSONContent

function doc(partial: Partial<HrDocument>): HrDocument {
  return {
    id: 'd1',
    categoryId: 'c1',
    userId: null,
    title: 'Hợp đồng lao động',
    kind: 'FILE',
    hasFile: true,
    fileName: 'HĐLĐ.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 1024,
    issuedOn: null,
    expiresOn: null,
    note: null,
    createdAt: '2026-12-22T00:00:00Z',
    updatedAt: '2026-12-22T00:00:00Z',
    createdBy: null,
    updatedBy: null,
    ...partial,
  }
}

async function documentXml(json: JSONContent): Promise<string> {
  const buffer = await Packer.toBuffer(buildDocxDocument(json))
  const zip = await JSZip.loadAsync(buffer)
  return zip.file('word/document.xml')!.async('string')
}

describe('documentUtils', () => {
  it('kiểm tra file trước khi tải lên: loại + dung lượng 20MB', () => {
    const file = (name: string, size: number) => new File([new Uint8Array(size)], name)
    expect(validateHrDocumentFile(file('HĐLĐ.PDF', 10))).toBeNull()
    expect(validateHrDocumentFile(file('bang-luong.xlsx', 10))).toBeNull()
    expect(validateHrDocumentFile(file('setup.exe', 10))).toMatch(/Chỉ nhận file/)
    expect(validateHrDocumentFile(file('scan.pdf', 21 * 1024 * 1024))).toMatch(/tối đa 20MB/)
    expect(validateHrDocumentFile(file('rong.pdf', 0))).toBe('File rỗng')
  })

  it('loại file / mở bằng trình soạn thảo / tên file', () => {
    expect(hrFileKind(doc({}))).toBe('pdf')
    expect(hrFileKind(doc({ fileName: 'a.docx', mimeType: 'application/octet-stream' }))).toBe(
      'word'
    )
    expect(hrFileKind(doc({ fileName: 'a.xlsx', mimeType: null }))).toBe('excel')
    expect(hrFileKind(doc({ fileName: 'a.png', mimeType: 'image/png' }))).toBe('image')
    expect(hrFileKind(doc({ kind: 'EDITOR' }))).toBe('editor')
    expect(canEditDocument(doc({ fileName: 'HĐ.docx', mimeType: null }))).toBe(true)
    expect(canEditDocument(doc({ fileName: 'HĐ.doc', mimeType: 'application/msword' }))).toBe(true)
    expect(canEditDocument(doc({ kind: 'EDITOR', hasFile: false }))).toBe(true)
    expect(canEditDocument(doc({ fileName: 'HĐ.pdf' }))).toBe(false)
    expect(canEditDocument(doc({ fileName: 'luong.xlsx', mimeType: null }))).toBe(false)
    expect(titleFromFileName('Quyết định bổ nhiệm.docx')).toBe('Quyết định bổ nhiệm')
    expect(safeDownloadName('HĐLĐ: Nguyễn/Văn A', 'docx')).toBe('HĐLĐ Nguyễn Văn A.docx')
  })

  it('định dạng hiển thị', () => {
    expect(formatFileSize(500)).toBe('500 B')
    expect(formatFileSize(2048)).toBe('2 KB')
    expect(formatFileSize(1.5 * 1024 * 1024)).toBe('1,5 MB')
    expect(formatFileSize(null)).toBe('')
    expect(formatDateVi('2026-01-05')).toBe('05/01/2026')
    // 20:00 UTC ngày 21 = 03:00 ngày 22 giờ Việt Nam
    expect(todayVnIso(new Date('2026-12-21T20:00:00Z'))).toBe('2026-12-22')
  })

  it('hạn hiệu lực: hết hạn / còn ≤ 30 ngày / còn xa', () => {
    expect(expiryStatus('2026-12-21', '2026-12-22')).toEqual({
      tone: 'expired',
      label: 'Đã hết hạn',
    })
    expect(expiryStatus('2026-12-22', '2026-12-22')).toMatchObject({
      tone: 'soon',
      label: 'Hết hạn hôm nay',
    })
    expect(expiryStatus('2027-01-21', '2026-12-22')).toMatchObject({ tone: 'soon', days: 30 })
    expect(expiryStatus('2027-01-22', '2026-12-22')).toBeNull()
    expect(expiryStatus(null, '2026-12-22')).toBeNull()
  })

  it('tìm kiếm không dấu', () => {
    expect(matchesDocumentSearch(doc({}), 'hop dong')).toBe(true)
    expect(matchesDocumentSearch(doc({ note: 'Bản ký đợt 2' }), 'DOT 2')).toBe(true)
    expect(matchesDocumentSearch(doc({}), 'quyết định')).toBe(false)
  })
})

describe('toHrDocumentFormData', () => {
  it('gửi trường đã đổi; null = chuỗi rỗng (xoá); nội dung soạn thảo = file content.html', async () => {
    const body = toHrDocumentFormData({
      categoryId: 'c1',
      title: 'QĐ',
      expiresOn: null,
      contentHtml: '<p>Điều 1</p>',
    })
    expect(body.get('categoryId')).toBe('c1')
    expect(body.get('expiresOn')).toBe('')
    expect(body.has('issuedOn')).toBe(false)
    const content = body.get('content') as File
    expect(content.name).toBe('content.html')
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.readAsText(content)
    })
    expect(text).toBe('<p>Điều 1</p>')
  })
})

describe('trình soạn thảo — HTML ↔ schema', () => {
  it('giữ thụt lề, thụt đầu dòng, giãn dòng (hệ số Word), căn lề, ngắt trang, bảng không viền', () => {
    const html =
      '<p style="text-align: justify" data-indent="2" data-first-line-indent="" data-line-height="1.5">A</p>' +
      '<div data-page-break=""></div>' +
      '<table data-borderless=""><tbody><tr><td><p>x</p></td></tr></tbody></table>'
    const json = toJson(html)
    const p = json.content![0]!
    expect(p.attrs).toMatchObject({
      textAlign: 'justify',
      indent: 2,
      firstLineIndent: true,
      lineHeight: '1.5',
    })
    expect(json.content![1]!.type).toBe('pageBreak')
    expect(json.content![2]!.attrs?.borderless).toBe(true)
    const out = generateHTML(json, extensions)
    expect(out).toContain('margin-left: 2.54cm')
    expect(out).toContain('line-height: 1.725')
    expect(out).toContain('data-line-height="1.5"')
    expect(out).toContain('data-page-break')
    // Đọc lại HTML vừa xuất vẫn ra đúng giá trị (không trôi giãn dòng sau mỗi lần lưu).
    expect(toJson(out).content![0]!.attrs?.lineHeight).toBe('1.5')
  })

  it('schema lọc bỏ script / thuộc tính sự kiện trong HTML', () => {
    const out = generateHTML(
      toJson('<p onclick="alert(1)">Hi<script>alert(1)</script></p>'),
      extensions
    )
    expect(out).not.toMatch(/script|onclick/i)
  })

  it('mọi mẫu văn bản đọc được bằng schema; mẫu hành chính có quốc hiệu + bảng không viền', () => {
    for (const t of DOCUMENT_TEMPLATES) {
      const json = toJson(t.html)
      expect(json.content?.length, t.id).toBeGreaterThan(0)
    }
    const decision = generateHTML(
      toJson(DOCUMENT_TEMPLATES.find((t) => t.id === 'decision')!.html),
      extensions
    )
    expect(decision).toContain('CỘNG HOÀ XÃ HỘI CHỦ NGHĨA VIỆT NAM')
    expect(decision).toContain('data-borderless')
    expect(decision).toContain('colwidth="236"')
  })
})

describe('xuất Word (.docx)', () => {
  it('chuẩn hoá màu / cỡ chữ / ảnh base64', () => {
    expect(toDocxColor('#f00')).toBe('FF0000')
    expect(toDocxColor('rgb(0, 108, 73)')).toBe('006C49')
    expect(toDocxColor('red')).toBeUndefined()
    expect(toDocxHalfPoints('14pt')).toBe(28)
    expect(toDocxHalfPoints('16px')).toBe(24)
    expect(decodeDataUrlImage('data:image/jpeg;base64,AAEC')).toEqual({
      type: 'jpg',
      data: new Uint8Array([0, 1, 2]),
    })
    expect(decodeDataUrlImage('https://x/y.png')).toBeNull()
  })

  it('A4, lề 3/2/2/2 cm, Times New Roman 13; giữ căn lề, đậm, màu, cỡ chữ, thụt lề, bảng, danh sách, ngắt trang', async () => {
    const json = toJson(
      '<p style="text-align: center"><strong>QUYẾT ĐỊNH</strong></p>' +
        '<p data-indent="1" data-first-line-indent=""><span style="color: #c00000; font-size: 14pt; font-family: Arial">Điều 1.</span> <em>nội dung</em></p>' +
        '<ol><li><p>Một</p></li><li><p>Hai</p></li></ol>' +
        '<table><tbody><tr><th><p>Cột A</p></th><th><p>Cột B</p></th></tr><tr><td colspan="2"><p>Gộp</p></td></tr></tbody></table>' +
        '<div data-page-break=""></div><p>Trang 2</p>'
    )
    const xml = await documentXml(json)
    expect(xml).toContain('<w:pgSz w:w="11907" w:h="16840"')
    expect(xml).toMatch(/<w:pgMar[^>]*w:left="1701"/)
    expect(xml).toMatch(/<w:pgMar[^>]*w:right="1134"/)
    expect(xml).toContain('<w:jc w:val="center"/>')
    expect(xml).toContain('<w:b/>')
    expect(xml).toContain('<w:color w:val="C00000"/>')
    expect(xml).toContain('<w:sz w:val="28"/>')
    expect(xml).toMatch(/<w:rFonts w:ascii="Arial"/)
    expect(xml).toMatch(/<w:ind w:left="720" w:firstLine="720"\/>/)
    expect(xml).toContain('<w:numPr>')
    expect(xml).toContain('<w:gridSpan w:val="2"/>')
    expect(xml).toContain('<w:tblHeader/>')
    expect(xml).toContain('<w:br w:type="page"/>')
    expect(xml).toContain('Trang 2')
  })

  it('bảng không viền xuất viền "none"', async () => {
    const xml = await documentXml(
      toJson('<table data-borderless=""><tbody><tr><td><p>x</p></td></tr></tbody></table>')
    )
    expect(xml).toMatch(/<w:tblBorders>[\s\S]*w:val="none"/)
  })

  it('mọi mẫu văn bản xuất Word được', async () => {
    for (const t of DOCUMENT_TEMPLATES) {
      const xml = await documentXml(toJson(t.html))
      expect(xml, t.id).toContain('<w:body>')
    }
  })
})

describe('mở file .docx để sửa (mammoth)', () => {
  it('dấu định dạng đổi thành style / data-* (kể cả mục danh sách)', () => {
    const html = applyDocxFormattingMarkers(
      '<p>\u27E6p:a=center;i=2;f=1\u27E7Tiêu đề</p><ul><li>\u27E6p:a=right\u27E7Mục</li></ul>' +
        '<p><strong>\u27E6r:s=14;f=Arial;b=#ffff00\u27E7Đậm\u27E6/r\u27E7</strong></p>'
    )
    expect(html).toContain(
      '<p style="text-align: center;" data-indent="2" data-first-line-indent="">Tiêu đề</p>'
    )
    expect(html).toContain('<li><p style="text-align: right;">Mục</p></li>')
    expect(html).toContain(
      '<strong><span style="font-size: 14pt; font-family: Arial; background-color: #ffff00">Đậm</span></strong>'
    )
    expect(html).not.toContain('\u27E6')
  })

  it('xuất Word rồi mở lại: giữ chữ, căn giữa, đậm, cỡ chữ, thụt đầu dòng, bảng, danh sách', async () => {
    const source = toJson(
      '<p style="text-align: center"><strong>QUYẾT ĐỊNH</strong></p>' +
        '<p data-first-line-indent=""><span style="font-size: 14pt">Căn cứ Bộ luật Lao động</span></p>' +
        '<ul><li><p>Mục một</p></li></ul>' +
        '<table><tbody><tr><td><p>Ô 1</p></td><td><p>Ô 2</p></td></tr></tbody></table>'
    )
    const buffer = await Packer.toBuffer(buildDocxDocument(source))
    // Bản Node của mammoth đọc `{ buffer }` (kiểu khai báo là Buffer).
    const html = await convertDocxWith(mammoth as unknown as MammothLike, {
      buffer: new Uint8Array(buffer),
    })
    const back = toJson(html)
    const blocks = back.content ?? []
    const title = blocks.find((b) => JSON.stringify(b).includes('QUYẾT ĐỊNH'))!
    expect(title.attrs?.textAlign).toBe('center')
    expect(JSON.stringify(title)).toContain('"bold"')
    const legal = blocks.find((b) => JSON.stringify(b).includes('Căn cứ'))!
    expect(legal.attrs?.firstLineIndent).toBe(true)
    expect(JSON.stringify(legal)).toContain('"fontSize":"14pt"')
    expect(blocks.some((b) => b.type === 'bulletList')).toBe(true)
    expect(blocks.some((b) => b.type === 'table')).toBe(true)
  })

  it('xuất Word rồi mở lại: bảng không viền vẫn không viền, ô thường không thành ô tiêu đề', async () => {
    const source = toJson(
      '<table data-borderless=""><tbody><tr><td><p>[TÊN CÔNG TY]</p></td><td><p>Quốc hiệu</p></td></tr></tbody></table>' +
        '<p>Giữa</p>' +
        '<table><tbody><tr><td><p>Có viền</p></td></tr></tbody></table>'
    )
    const buffer = await Packer.toBuffer(buildDocxDocument(source))
    const xml = await (await JSZip.loadAsync(buffer)).file('word/document.xml')!.async('string')
    expect(xml).not.toContain('w:tblHeader')
    const prepared = await prepareDocxForImport(new Uint8Array(buffer).buffer)
    const html = await convertDocxWith(mammoth as unknown as MammothLike, {
      buffer: new Uint8Array(prepared),
    })
    expect(html).not.toContain('<th')
    expect(html).not.toContain('\u27E6')
    const tables = toJson(html).content?.filter((b) => b.type === 'table') ?? []
    expect(tables.map((t) => Boolean(t.attrs?.borderless))).toEqual([true, false])
  })
})

describe('nhận diện bảng không viền trong file Word', () => {
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
  const none = (sides: string[]) =>
    `<w:tblBorders>${sides.map((s) => `<w:${s} w:val="nil"/>`).join('')}</w:tblBorders>`
  const ALL = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
  const cell = (inner = '') => `<w:tc>${inner}<w:p><w:r><w:t>x</w:t></w:r></w:p></w:tc>`
  const tbl = (tblPr: string, cellPr = '') =>
    `<w:tbl><w:tblPr>${tblPr}</w:tblPr><w:tr>${cell(cellPr)}</w:tr></w:tbl>`
  const styles = `<w:styles ${W}>
    <w:style w:type="table" w:default="1" w:styleId="TableNormal"/>
    <w:style w:type="table" w:styleId="TableGrid"><w:basedOn w:val="TableNormal"/>
      <w:tblPr><w:tblBorders><w:top w:val="single"/><w:insideH w:val="single"/></w:tblBorders></w:tblPr></w:style>
  </w:styles>`
  const marks = (body: string) => {
    const out = markBorderlessTables(
      `<w:document ${W}><w:body>${body}</w:body></w:document>`,
      styles
    )
    return out ? Array.from(out.matchAll(/<w:tblStyle w:val="([^"]+)"/g)).map((m) => m[1]) : null
  }

  it('Table Grid nhưng tắt hết viền → không viền', () => {
    expect(marks(tbl(`<w:tblStyle w:val="TableGrid"/>${none(ALL)}`))).toEqual([
      BORDERLESS_TABLE_STYLE_ID,
    ])
  })
  it('Table Grid giữ viền của kiểu → có viền', () => {
    expect(marks(tbl('<w:tblStyle w:val="TableGrid"/>'))).toBeNull()
  })
  it('không kiểu, không viền (Normal Table) → không viền', () => {
    expect(marks(tbl(''))).toEqual([BORDERLESS_TABLE_STYLE_ID])
  })
  it('tắt viền bảng nhưng có ô kẻ viền riêng → có viền', () => {
    expect(
      marks(
        tbl(none(ALL), '<w:tcPr><w:tcBorders><w:bottom w:val="single"/></w:tcBorders></w:tcPr>')
      )
    ).toBeNull()
  })
})

describe('bản in / PDF', () => {
  it('khổ A4 + lề văn bản hành chính, tiêu đề được escape', () => {
    const html = buildPrintHtml('<p>Nội dung</p>', 'HĐLĐ <Nguyễn>')
    expect(html).toContain('@page { size: A4; margin: 2cm 2cm 2cm 3cm; }')
    expect(html).toContain('<title>HĐLĐ &#60;Nguyễn&#62;</title>')
    expect(html).toContain('<body><p>Nội dung</p></body>')
  })
})
