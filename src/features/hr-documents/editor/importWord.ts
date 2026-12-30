const UNREADABLE = 'Không đọc được file Word này — hãy tải về và mở bằng Word trên máy.'
const PROTECTED = 'File Word có đặt mật khẩu nên không mở được ở đây — hãy tải về và mở bằng Word.'

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  return signature.every((byte, i) => bytes[i] === byte)
}

/**
 * File Word (.docx hoặc .doc đời cũ) → HTML cho trình soạn thảo. Nhận dạng theo nội dung file, không
 * theo đuôi tên: file .docx bị đổi đuôi thành .doc (hay ngược lại) vẫn mở được. Hai bộ đọc đều nạp động.
 */
export async function wordToEditorHtml(data: ArrayBuffer): Promise<string> {
  const head = new Uint8Array(data, 0, Math.min(8, data.byteLength))
  try {
    if (startsWith(head, [0x50, 0x4b])) {
      const { docxToEditorHtml } = await import('./importDocx')
      return await docxToEditorHtml(data)
    }
    if (startsWith(head, [0xd0, 0xcf, 0x11, 0xe0])) {
      const { docToEditorHtml } = await import('./importDoc')
      return docToEditorHtml(data)
    }
  } catch (err) {
    // .doc có mật khẩu báo "Encrypted"; .docx có mật khẩu là hộp nhị phân không có phần WordDocument.
    const reason = err instanceof Error ? err.message : ''
    throw new Error(/encrypted|Missing WordDocument/i.test(reason) ? PROTECTED : UNREADABLE)
  }
  throw new Error(UNREADABLE)
}
