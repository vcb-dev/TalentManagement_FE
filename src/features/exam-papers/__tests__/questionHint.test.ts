import { describe, expect, it } from 'vitest'
import {
  composeQuestionStem,
  extractHintFromQuestion,
  hintToEditorText,
  splitQuestionHint,
} from '../questionHint'

describe('composeQuestionStem', () => {
  it('không có gợi ý → chỉ câu hỏi', () => {
    expect(composeQuestionStem('  Câu hỏi?  ', ' \n  \n')).toBe('Câu hỏi?')
  })

  it('nhiều dòng → danh sách gạch đầu dòng, bỏ ký hiệu đầu dòng người dùng tự gõ', () => {
    expect(composeQuestionStem('Câu hỏi?', 'Ý một\n\n• Ý hai\n- Ý ba ')).toBe(
      'Câu hỏi?\n\nGợi ý:\n• Ý một\n• Ý hai\n• Ý ba'
    )
  })

  it('một dòng → đoạn văn', () => {
    expect(composeQuestionStem('Câu hỏi?', 'Nghĩ về một ví dụ cụ thể.')).toBe(
      'Câu hỏi?\n\nGợi ý: Nghĩ về một ví dụ cụ thể.'
    )
  })

  it('tách rồi ghép lại giữ nguyên câu hỏi và các ý', () => {
    for (const stem of [
      'Kể về một lần…?\n\nGợi ý:\n• A.\n• B.',
      'Kể về…?\nGợi ý:\n• A.\n• B.\n• C.',
      '📌 Chủ đề 1\n\na) x\nb) y\n💡 Gợi ý: Nghĩ đến tính 2 chiều.',
    ]) {
      const first = splitQuestionHint(stem)
      const again = splitQuestionHint(
        composeQuestionStem(first.question, hintToEditorText(first.hint))
      )
      expect(again).toEqual(first)
    }
  })
})

describe('extractHintFromQuestion', () => {
  it('chuyển phần "Gợi ý:" dán lẫn trong ô câu hỏi sang ô gợi ý', () => {
    expect(extractHintFromQuestion('Câu hỏi?\nGợi ý:\n• A\n• B', '')).toEqual({
      question: 'Câu hỏi?',
      hintText: 'A\nB',
    })
    expect(extractHintFromQuestion('Câu hỏi? Gợi ý: • C', 'A\nB\n')).toEqual({
      question: 'Câu hỏi?',
      hintText: 'A\nB\nC',
    })
  })

  it('không có gợi ý → giữ nguyên cả hai ô (kể cả khoảng trắng đang gõ)', () => {
    expect(extractHintFromQuestion('Câu hỏi đang gõ ', 'A')).toEqual({
      question: 'Câu hỏi đang gõ ',
      hintText: 'A',
    })
  })
})

describe('splitQuestionHint', () => {
  it('tách gợi ý dạng danh sách xuống dòng (đề Văn hóa)', () => {
    const stem =
      'Kể về một lần anh/chị tự tìm hiểu kỹ một sản phẩm. Anh/chị biết thêm điều gì?\n\nGợi ý:\n• Sản phẩm nào, vì sao.\n• Anh/chị đã tự làm gì để hiểu.\n• Cách tư vấn thay đổi ra sao.'
    expect(splitQuestionHint(stem)).toEqual({
      question: 'Kể về một lần anh/chị tự tìm hiểu kỹ một sản phẩm. Anh/chị biết thêm điều gì?',
      hint: {
        intro: [],
        items: [
          'Sản phẩm nào, vì sao.',
          'Anh/chị đã tự làm gì để hiểu.',
          'Cách tư vấn thay đổi ra sao.',
        ],
      },
    })
  })

  it('tách gợi ý dạng đoạn văn có 💡 và giữ xuống dòng của câu hỏi (đề Editor)', () => {
    const stem =
      '📌 Chủ đề 8 – Nhóm người ảnh hưởng\n\na) Giá trị là gì?\nb) Cách phối hợp?\n💡 Gợi ý: Nghĩ về một chiến dịch cụ thể.'
    expect(splitQuestionHint(stem)).toEqual({
      question: '📌 Chủ đề 8 – Nhóm người ảnh hưởng\n\na) Giá trị là gì?\nb) Cách phối hợp?',
      hint: { intro: ['Nghĩ về một chiến dịch cụ thể.'], items: [] },
    })
  })

  it('tách gợi ý gõ liền một dòng với các ý cách nhau bằng •', () => {
    expect(splitQuestionHint('Kết quả ra sao? Gợi ý: • Khách cần gì • Vì sao chọn vậy')).toEqual({
      question: 'Kết quả ra sao?',
      hint: { intro: [], items: ['Khách cần gì', 'Vì sao chọn vậy'] },
    })
  })

  it('nối dòng tiếp theo vào ý phía trên và giữ đoạn mở đầu', () => {
    expect(
      splitQuestionHint('Câu hỏi?\nGợi ý: Trả lời theo ý sau\n- Ý một\n  tiếp ý một\n- Ý hai')
    ).toEqual({
      question: 'Câu hỏi?',
      hint: { intro: ['Trả lời theo ý sau'], items: ['Ý một tiếp ý một', 'Ý hai'] },
    })
  })

  it('không cắt khi "gợi ý:" nằm giữa câu hoặc không có dấu hai chấm', () => {
    const mid = 'Hãy trả lời theo gợi ý: nêu ví dụ cụ thể.'
    expect(splitQuestionHint(mid)).toEqual({ question: mid, hint: null })
    const noColon = 'Gợi ý của bạn cho đồng nghiệp là gì?'
    expect(splitQuestionHint(noColon)).toEqual({ question: noColon, hint: null })
  })

  it('giữ nguyên câu hỏi khi không có gợi ý, gợi ý rỗng, hoặc stem chỉ có gợi ý', () => {
    expect(splitQuestionHint('Câu hỏi bình thường?')).toEqual({
      question: 'Câu hỏi bình thường?',
      hint: null,
    })
    expect(splitQuestionHint('Câu hỏi?\n\nGợi ý:   \n')).toEqual({
      question: 'Câu hỏi?',
      hint: null,
    })
    expect(splitQuestionHint('Gợi ý: • a')).toEqual({ question: 'Gợi ý: • a', hint: null })
    expect(splitQuestionHint(undefined)).toEqual({ question: '', hint: null })
  })

  it('nhận cả chữ hoa và văn bản Unicode dạng tổ hợp (NFD)', () => {
    expect(splitQuestionHint('Câu hỏi?\nGỢI Ý:\n• a').hint).toEqual({ intro: [], items: ['a'] })
    expect(splitQuestionHint('Câu hỏi?\nGợi ý:\n• a'.normalize('NFD')).hint).toEqual({
      intro: [],
      items: ['a'],
    })
  })
})
