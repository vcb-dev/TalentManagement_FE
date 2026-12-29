import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Document, ExternalHyperlink, Packer, Paragraph, TextRun } from 'docx'
import mammoth from 'mammoth'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { convertDocxWith, type MammothLike } from '@/features/hr-documents/editor/importDocx'
import { isStoredDocxUrl } from '@/lib/utils'
import { buildDocxPreviewDocument } from '../docxPreviewDocument'
import { SubmittedFileLink } from '../SubmittedFileLink'

const DOCX = 'https://be.example/storage/files/exam-files/u1/1798434421247-48ef0451.docx'
const PDF = 'https://be.example/storage/files/exam-files/u1/1798434421247-48ef0451.pdf'

const loadDocxPreview = vi.fn()
vi.mock('../loadDocxPreview', () => ({
  loadDocxPreview: (url: string) => loadDocxPreview(url),
}))

function renderLink(url: string | null, fileName?: string) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <SubmittedFileLink url={url} fileName={fileName}>
        Xem bài
      </SubmittedFileLink>
    </QueryClientProvider>
  )
}

describe('isStoredDocxUrl', () => {
  it('chỉ nhận file .docx trong kho của hệ thống', () => {
    expect(isStoredDocxUrl(DOCX)).toBe(true)
    expect(isStoredDocxUrl('/uploads/exam-files/a.DOCX')).toBe(true)
    expect(
      isStoredDocxUrl('https://x.supabase.co/storage/v1/object/public/exam-files/u1/1.docx')
    ).toBe(true)
    expect(isStoredDocxUrl(PDF)).toBe(false)
    expect(isStoredDocxUrl('https://be.example/storage/files/exam-files/a.doc')).toBe(false)
    expect(isStoredDocxUrl('https://docs.google.com/document/d/abc/edit')).toBe(false)
    expect(isStoredDocxUrl('https://la.example/bai.docx')).toBe(false)
    expect(isStoredDocxUrl(null)).toBe(false)
  })
})

describe('SubmittedFileLink', () => {
  beforeEach(() => loadDocxPreview.mockReset())

  it('PDF mở thẳng trong tab mới, không đi qua trình xem của Microsoft', () => {
    renderLink(PDF)
    const link = screen.getByRole('link', { name: 'Xem bài' })
    expect(link.getAttribute('href')).toBe(PDF)
    expect(link.getAttribute('target')).toBe('_blank')
  })

  it('không có file thì không hiện gì', () => {
    renderLink(null)
    expect(screen.queryByText('Xem bài')).toBeNull()
  })

  it('.docx: bấm mới tải, hiện trong khung không cho chạy mã', async () => {
    loadDocxPreview.mockResolvedValue({ html: '<p>Nội dung phản tư</p>', file: new Blob(['x']) })
    renderLink(DOCX, 'Phản tư VH10.docx')
    expect(loadDocxPreview).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Xem bài' }))
    const frame = await screen.findByTitle('Nội dung file Phản tư VH10.docx')
    expect(loadDocxPreview).toHaveBeenCalledWith(DOCX)
    expect(frame.getAttribute('srcdoc')).toBe('<p>Nội dung phản tư</p>')
    const sandbox = frame.getAttribute('sandbox') ?? ''
    expect(sandbox).not.toContain('allow-scripts')
    expect(sandbox).not.toContain('allow-same-origin')
  })

  it('lỗi tải thì báo và cho thử lại', async () => {
    loadDocxPreview.mockRejectedValue(new Error('404'))
    renderLink(DOCX, 'a.docx')
    fireEvent.click(screen.getByRole('button', { name: 'Xem bài' }))
    await screen.findByText('Không mở được file Word này', undefined, { timeout: 4000 })

    loadDocxPreview.mockResolvedValue({ html: '<p>ok</p>', file: new Blob(['x']) })
    fireEvent.click(screen.getByRole('button', { name: /Thử lại/ }))
    await waitFor(() => expect(screen.getByTitle('Nội dung file a.docx')).toBeTruthy())
  })
})

describe('buildDocxPreviewDocument', () => {
  it('bỏ mã chạy, thuộc tính on*, link javascript: và ảnh ngoài; giữ nội dung', () => {
    const html = buildDocxPreviewDocument(
      `<p onclick="x()">Chào</p><script>alert(1)</script><a href="javascript:alert(1)">xấu</a>` +
        `<a href="https://docs.google.com/d/1">tốt</a><img src="https://la.example/a.png">` +
        `<img src="data:image/png;base64,AAAA">`
    )
    const doc = new DOMParser().parseFromString(html, 'text/html')
    expect(doc.body.textContent).toContain('Chào')
    expect(doc.querySelector('script')).toBeNull()
    expect(doc.querySelector('p')?.hasAttribute('onclick')).toBe(false)
    const [bad, good] = Array.from(doc.querySelectorAll('a'))
    expect(bad?.hasAttribute('href')).toBe(false)
    expect(good?.getAttribute('href')).toBe('https://docs.google.com/d/1')
    expect(good?.getAttribute('target')).toBe('_blank')
    expect(doc.querySelectorAll('img')).toHaveLength(1)
    expect(html).toContain("default-src 'none'")
  })
})

describe('file Word thật → trang xem', () => {
  it('giữ nội dung, link javascript: trong file bị vô hiệu', async () => {
    const buffer = await Packer.toBuffer(
      new Document({
        sections: [
          {
            children: [
              new Paragraph({ children: [new TextRun({ text: 'Bài phản tư', bold: true })] }),
              new Paragraph({
                children: [
                  new ExternalHyperlink({
                    link: 'javascript:alert(1)',
                    children: [new TextRun('bấm vào đây')],
                  }),
                ],
              }),
            ],
          },
        ],
      })
    )
    // Bản Node của mammoth đọc `{ buffer }`, bản trình duyệt đọc `{ arrayBuffer }`.
    const raw = await convertDocxWith(mammoth as unknown as MammothLike, { buffer })
    expect(raw).toContain('javascript:')
    const html = buildDocxPreviewDocument(raw)
    expect(html).toContain('<strong>Bài phản tư</strong>')
    expect(html).toContain('bấm vào đây')
    expect(html).not.toContain('javascript:')
  })
})
