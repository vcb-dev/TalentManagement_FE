import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { DatePicker } from './date-picker'

function Harness({ initial = '', clearable }: { initial?: string; clearable?: boolean }) {
  const [value, setValue] = useState(initial)
  return (
    <>
      <DatePicker
        value={value}
        onChange={setValue}
        clearable={clearable}
        clearLabel="Xoá ngày nghỉ việc"
        placeholder="Chưa có ngày nghỉ"
      />
      <output data-testid="value">{value}</output>
    </>
  )
}

const clearButton = () => screen.queryByRole('button', { name: 'Xoá ngày nghỉ việc' })

describe('DatePicker — clearable', () => {
  it('xoá ngày đã chọn về rỗng và ẩn nút xoá', async () => {
    render(<Harness initial="2026-02-28" clearable />)
    expect(screen.getByRole('button', { name: /28\/02\/2026/ })).toBeTruthy()

    await userEvent.click(clearButton()!)

    expect(screen.getByTestId('value').textContent).toBe('')
    expect(screen.getByRole('button', { name: /Chưa có ngày nghỉ/ })).toBeTruthy()
    expect(clearButton()).toBeNull()
  })

  it('không hiện nút xoá khi chưa có ngày hoặc không bật clearable', () => {
    const { unmount } = render(<Harness clearable />)
    expect(clearButton()).toBeNull()
    unmount()

    render(<Harness initial="2026-02-28" />)
    expect(clearButton()).toBeNull()
  })
})
