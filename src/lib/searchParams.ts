import { z } from 'zod'

/** Các kiểu search param dùng chung cho trang danh sách: thiếu hoặc sai giá trị → bỏ lọc, không lỗi trang. */

/** UUID, hoặc `none` = chưa có / chưa cập nhật. */
export const uuidOrNoneParam = z
  .union([z.literal('none'), z.string().uuid()])
  .optional()
  .catch(undefined)

export const textParam = z.string().trim().min(1).optional().catch(undefined)

export const intParam = (min: number, max: number) =>
  z.coerce.number().int().min(min).max(max).optional().catch(undefined)
