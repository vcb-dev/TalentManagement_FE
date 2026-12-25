import { describe, expect, it } from 'vitest'
import { isUploadedFileRef } from '../publicAssetUrl'
import {
  evidenceImageUrlsFromText,
  evidenceTextWithoutUploadPaths,
  removeEvidenceImageByPreviewUrl,
} from '@/features/kpi-okr/components/KpiEvidenceInput'

const STORED = 'https://be.example/storage/files/kpi-evidence/u1/1766600000000-ab12cd34.jpg'

describe('isUploadedFileRef', () => {
  it('nhận link kho file và đường dẫn /uploads cũ đúng folder', () => {
    expect(isUploadedFileRef(STORED, 'kpi-evidence')).toBe(true)
    expect(
      isUploadedFileRef('http://localhost:3003/storage/files/kpi-evidence/a.jpg', 'kpi-evidence')
    ).toBe(true)
    expect(isUploadedFileRef('/uploads/kpi-evidence/a.jpg', 'kpi-evidence')).toBe(true)
  })

  it('loại folder khác, link ngoài, dòng có thêm chữ', () => {
    expect(isUploadedFileRef(STORED, 'company-landing')).toBe(false)
    expect(isUploadedFileRef('https://drive.google.com/a.jpg', 'kpi-evidence')).toBe(false)
    expect(isUploadedFileRef('https://x.example/uploads/kpi-evidence/a.jpg', 'kpi-evidence')).toBe(
      false
    )
    expect(isUploadedFileRef('/uploads/kpi-evidence/', 'kpi-evidence')).toBe(false)
    expect(isUploadedFileRef(`Ảnh: ${STORED}`, 'kpi-evidence')).toBe(false)
  })
})

describe('minh chứng KPI với link kho file', () => {
  const evidence = `Đã đăng 5 bài\n${STORED}\nhttps://drive.google.com/doc`

  it('ẩn dòng link ảnh đã upload, vẫn xem trước được ảnh', () => {
    expect(evidenceTextWithoutUploadPaths(evidence)).toBe(
      'Đã đăng 5 bài\nhttps://drive.google.com/doc'
    )
    expect(evidenceImageUrlsFromText(evidence)).toEqual([STORED])
  })

  it('gỡ ảnh chỉ bỏ đúng dòng của ảnh đó', () => {
    expect(removeEvidenceImageByPreviewUrl(evidence, STORED)).toBe(
      'Đã đăng 5 bài\nhttps://drive.google.com/doc'
    )
  })
})
