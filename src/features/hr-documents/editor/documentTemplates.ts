/**
 * Mẫu văn bản khởi tạo — bố cục theo thể thức văn bản hành chính (Nghị định 30/2020/NĐ-CP):
 * tên cơ quan | quốc hiệu, số / ký hiệu, địa danh ngày tháng, tên loại, trích yếu, nội dung,
 * nơi nhận | chữ ký. Phần trong [ ] và dấu … là chỗ cần điền.
 */

export type DocumentTemplate = {
  id: string
  label: string
  description: string
  /** Tên tài liệu gợi ý khi chọn mẫu. */
  title: string
  html: string
}

const c = (inner: string, extra = '') => `<p style="text-align: center${extra}">${inner}</p>`
const j = (inner: string) => `<p style="text-align: justify" data-first-line-indent="">${inner}</p>`

// Tổng độ rộng cột 600px < vùng chữ A4 (16 cm ≈ 604,7px) để viền ngoài bảng không bị cắt.
/** Bảng không viền 2 cột: tên đơn vị (trái) | quốc hiệu, tiêu ngữ (phải). */
function documentHeader(symbol: string): string {
  return `<table data-borderless=""><tbody><tr>
<td colwidth="236">${c('<strong>[TÊN CÔNG TY]</strong>')}${c(`Số: …/${symbol}`)}</td>
<td colwidth="364">${c('<strong>CỘNG HOÀ XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong>')}${c('<strong><u>Độc lập - Tự do - Hạnh phúc</u></strong>')}${c('<em>…, ngày … tháng … năm 20…</em>')}</td>
</tr></tbody></table>`
}

/** Quốc hiệu căn giữa (hợp đồng, cam kết — không có tên cơ quan ban hành bên trái). */
const NATIONAL_HEADER = `${c('<strong>CỘNG HOÀ XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong>')}${c('<strong><u>Độc lập - Tự do - Hạnh phúc</u></strong>')}<p></p>`

function titleBlock(kind: string, subject = 'Về việc …'): string {
  return `<p></p>${c(`<strong><span style="font-size: 14pt">${kind}</span></strong>`)}${c(`<strong>${subject}</strong>`)}<p></p>`
}

/** Bảng không viền 2 cột ở cuối văn bản. */
function signatureTable(left: string, right: string): string {
  return `<p></p><table data-borderless=""><tbody><tr>
<td colwidth="298">${left}</td>
<td colwidth="302">${right}</td>
</tr></tbody></table>`
}

function signer(role: string, note = '(Ký, ghi rõ họ tên)'): string {
  return `${c(`<strong>${role}</strong>`)}${c(`<em>${note}</em>`)}<p></p><p></p><p></p>`
}

const RECIPIENTS = `<p><strong><em>Nơi nhận:</em></strong></p><p><span style="font-size: 11pt">- Như Điều 3;</span></p><p><span style="font-size: 11pt">- Lưu: HCNS.</span></p>`

export const DOCUMENT_TEMPLATES: DocumentTemplate[] = [
  {
    id: 'blank',
    label: 'Trang trắng',
    description: 'Văn bản trống, khổ A4, Times New Roman 13.',
    title: '',
    html: '<p></p>',
  },
  {
    id: 'decision',
    label: 'Quyết định',
    description: 'Tiếp nhận, bổ nhiệm, điều chuyển, khen thưởng, kỷ luật…',
    title: 'Quyết định về việc …',
    html: [
      documentHeader('QĐ-…'),
      titleBlock('QUYẾT ĐỊNH'),
      c('<strong>GIÁM ĐỐC [TÊN CÔNG TY]</strong>'),
      j('<em>Căn cứ Bộ luật Lao động số 45/2019/QH14 ngày 20 tháng 11 năm 2019;</em>'),
      j('<em>Căn cứ Điều lệ tổ chức và hoạt động của [Tên công ty];</em>'),
      j('<em>Căn cứ …;</em>'),
      j('<em>Xét đề nghị của …,</em>'),
      c('<strong>QUYẾT ĐỊNH:</strong>'),
      j('<strong>Điều 1.</strong> …'),
      j('<strong>Điều 2.</strong> …'),
      j(
        '<strong>Điều 3.</strong> Quyết định có hiệu lực kể từ ngày ký. Phòng Hành chính - Nhân sự, các bộ phận liên quan và Ông/Bà … chịu trách nhiệm thi hành Quyết định này./.'
      ),
      signatureTable(RECIPIENTS, signer('GIÁM ĐỐC', '(Ký, ghi rõ họ tên, đóng dấu)')),
    ].join(''),
  },
  {
    id: 'notice',
    label: 'Thông báo',
    description: 'Thông báo nội bộ gửi toàn công ty hoặc một bộ phận.',
    title: 'Thông báo về việc …',
    html: [
      documentHeader('TB-…'),
      titleBlock('THÔNG BÁO'),
      j('[Tên công ty] thông báo đến toàn thể cán bộ, nhân viên nội dung như sau:'),
      j('1. …'),
      j('2. …'),
      j('Đề nghị các bộ phận và cá nhân liên quan nghiêm túc thực hiện./.'),
      signatureTable(
        '<p><strong><em>Nơi nhận:</em></strong></p><p><span style="font-size: 11pt">- Toàn thể nhân viên;</span></p><p><span style="font-size: 11pt">- Lưu: HCNS.</span></p>',
        signer('GIÁM ĐỐC', '(Ký, ghi rõ họ tên, đóng dấu)')
      ),
    ].join(''),
  },
  {
    id: 'minutes',
    label: 'Biên bản họp',
    description: 'Thời gian, thành phần, nội dung và kết luận cuộc họp.',
    title: 'Biên bản họp …',
    html: [
      documentHeader('BB-…'),
      titleBlock('BIÊN BẢN HỌP'),
      '<p><strong>I. THỜI GIAN, ĐỊA ĐIỂM, THÀNH PHẦN</strong></p>',
      '<ul><li><p>Thời gian: … giờ …, ngày … tháng … năm 20…</p></li><li><p>Địa điểm: …</p></li><li><p>Chủ trì: …</p></li><li><p>Thư ký: …</p></li><li><p>Thành phần tham dự: …</p></li></ul>',
      '<p><strong>II. NỘI DUNG CUỘC HỌP</strong></p>',
      j('…'),
      '<p><strong>III. KẾT LUẬN</strong></p>',
      j('…'),
      j(
        'Cuộc họp kết thúc vào lúc … giờ … cùng ngày. Biên bản đã được đọc lại cho các thành viên dự họp cùng nghe và thống nhất./.'
      ),
      signatureTable(signer('THƯ KÝ'), signer('CHỦ TRÌ')),
    ].join(''),
  },
  {
    id: 'labor-contract',
    label: 'Hợp đồng lao động',
    description:
      'Khung hợp đồng: thông tin hai bên, thời hạn, công việc, lương, quyền và nghĩa vụ.',
    title: 'Hợp đồng lao động – …',
    html: [
      NATIONAL_HEADER,
      c('<strong><span style="font-size: 14pt">HỢP ĐỒNG LAO ĐỘNG</span></strong>'),
      c('Số: …/HĐLĐ-…'),
      '<p></p>',
      j('<em>Căn cứ Bộ luật Lao động số 45/2019/QH14 ngày 20 tháng 11 năm 2019;</em>'),
      j('<em>Căn cứ nhu cầu và năng lực của hai bên,</em>'),
      j('Hôm nay, ngày … tháng … năm 20…, tại …, chúng tôi gồm:'),
      '<p><strong>BÊN A (NGƯỜI SỬ DỤNG LAO ĐỘNG): [TÊN CÔNG TY]</strong></p>',
      '<ul><li><p>Đại diện: Ông/Bà …………… Chức vụ: ……………</p></li><li><p>Địa chỉ: ……………</p></li><li><p>Mã số thuế: ……………</p></li></ul>',
      '<p><strong>BÊN B (NGƯỜI LAO ĐỘNG): Ông/Bà ……………</strong></p>',
      '<ul><li><p>Ngày sinh: …/…/…… Giới tính: ……</p></li><li><p>Số CCCD: …………… cấp ngày …/…/…… tại ……………</p></li><li><p>Địa chỉ thường trú: ……………</p></li><li><p>Số điện thoại: ……………</p></li></ul>',
      j('Thoả thuận ký kết hợp đồng lao động và cam kết làm đúng những điều khoản sau đây:'),
      '<p><strong>Điều 1. Thời hạn và công việc hợp đồng</strong></p>',
      '<ul><li><p>Loại hợp đồng: ……………</p></li><li><p>Thời hạn: từ ngày …/…/…… đến ngày …/…/……</p></li><li><p>Địa điểm làm việc: ……………</p></li><li><p>Chức danh chuyên môn: ……………</p></li><li><p>Công việc phải làm: ……………</p></li></ul>',
      '<p><strong>Điều 2. Chế độ làm việc</strong></p>',
      '<ul><li><p>Thời giờ làm việc: ……………</p></li><li><p>Được cấp phát những dụng cụ làm việc gồm: ……………</p></li></ul>',
      '<p><strong>Điều 3. Quyền lợi và nghĩa vụ của người lao động</strong></p>',
      '<ol><li><p>Quyền lợi: mức lương …………… đồng/tháng; hình thức trả lương: ……………; phụ cấp: ……………; được tham gia bảo hiểm xã hội, bảo hiểm y tế, bảo hiểm thất nghiệp theo quy định; nghỉ phép năm: ……………</p></li><li><p>Nghĩa vụ: hoàn thành công việc đã cam kết; chấp hành nội quy, quy chế của công ty; bảo mật thông tin theo cam kết đã ký.</p></li></ol>',
      '<p><strong>Điều 4. Quyền và nghĩa vụ của người sử dụng lao động</strong></p>',
      j(
        'Bảo đảm việc làm và thực hiện đầy đủ những điều đã cam kết trong hợp đồng; thanh toán đầy đủ, đúng thời hạn các chế độ và quyền lợi cho người lao động; có quyền điều hành người lao động hoàn thành công việc theo hợp đồng.'
      ),
      '<p><strong>Điều 5. Điều khoản thi hành</strong></p>',
      j(
        'Những vấn đề về lao động không ghi trong hợp đồng này thì áp dụng theo nội quy lao động và quy định của pháp luật. Hợp đồng được lập thành 02 bản có giá trị như nhau, mỗi bên giữ 01 bản./.'
      ),
      signatureTable(
        signer('NGƯỜI LAO ĐỘNG'),
        signer('NGƯỜI SỬ DỤNG LAO ĐỘNG', '(Ký, ghi rõ họ tên, đóng dấu)')
      ),
    ].join(''),
  },
  {
    id: 'confidentiality',
    label: 'Cam kết bảo mật thông tin',
    description: 'Cam kết của nhân sự về bảo mật thông tin, tài liệu của công ty.',
    title: 'Cam kết bảo mật thông tin – …',
    html: [
      NATIONAL_HEADER,
      c('<strong><span style="font-size: 14pt">BẢN CAM KẾT BẢO MẬT THÔNG TIN</span></strong>'),
      '<p></p>',
      '<p>Tôi tên là: ……………</p>',
      '<p>Số CCCD: …………… cấp ngày …/…/…… tại ……………</p>',
      '<p>Bộ phận: …………… Chức danh: ……………</p>',
      j(
        'Trong thời gian làm việc tại [Tên công ty] và sau khi chấm dứt hợp đồng lao động, tôi cam kết:'
      ),
      '<ol><li><p>Không tiết lộ, sao chép, cung cấp cho bất kỳ bên thứ ba nào các thông tin, tài liệu, dữ liệu khách hàng, bí mật kinh doanh của công ty khi chưa được cho phép bằng văn bản.</p></li><li><p>Chỉ sử dụng thông tin, tài liệu của công ty cho mục đích công việc được giao.</p></li><li><p>Bàn giao, hoàn trả toàn bộ tài liệu, thiết bị, tài khoản của công ty khi nghỉ việc hoặc khi được yêu cầu.</p></li><li><p>Chịu hoàn toàn trách nhiệm và bồi thường thiệt hại (nếu có) theo quy định của công ty và pháp luật nếu vi phạm cam kết này.</p></li></ol>',
      j('Bản cam kết có hiệu lực kể từ ngày ký./.'),
      signatureTable(
        '<p></p>',
        `${c('<em>…, ngày … tháng … năm 20…</em>')}${signer('NGƯỜI CAM KẾT')}`
      ),
    ].join(''),
  },
]

export function findTemplate(id: string): DocumentTemplate {
  return DOCUMENT_TEMPLATES.find((t) => t.id === id) ?? DOCUMENT_TEMPLATES[0]!
}
