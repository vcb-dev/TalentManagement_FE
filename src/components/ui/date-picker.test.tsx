import { useState, type ComponentProps } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { DatePicker } from './date-picker'

type HarnessProps = Partial<ComponentProps<typeof DatePicker>> & { initial?: string }

function Harness({ initial = '', ...props }: HarnessProps) {
  const [value, setValue] = useState(initial)
  return (
    <>
      <DatePicker
        value={value}
        onChange={setValue}
        clearLabel="Xoá ngày nghỉ việc"
        placeholder="Chưa có ngày nghỉ"
        {...props}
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

const button = (name: string | RegExp) => screen.getByRole('button', { name })

describe('DatePicker — chọn tháng / năm', () => {
  it('không có min/max thì chọn được ngày của nhiều năm sau', async () => {
    render(<Harness initial="2026-12-24" />)
    await userEvent.click(button(/24\/12\/2026/))
    await userEvent.click(button('Tháng 12, 2026'))
    await userEvent.click(button('Năm 2026'))
    await userEvent.click(button('12 năm sau'))
    await userEvent.click(button('2030'))
    await userEvent.click(button('Tháng 2'))
    await userEvent.click(button('15/02/2030'))

    expect(screen.getByTestId('value').textContent).toBe('2030-02-15')
  })

  it('mũi tên đi qua được mốc cuối năm', async () => {
    render(<Harness initial="2026-12-24" />)
    await userEvent.click(button(/24\/12\/2026/))
    await userEvent.click(button('Tháng sau'))
    expect(button('Tháng 1, 2027')).toBeTruthy()
  })

  it('bấm lại đúng ngày đang chọn không làm mất ngày', async () => {
    render(<Harness initial="2026-12-24" />)
    await userEvent.click(button(/24\/12\/2026/))
    await userEvent.click(button(/24\/12\/2026.*đang chọn/))
    expect(screen.getByTestId('value').textContent).toBe('2026-12-24')
  })

  it('có min/max thì khoá mũi tên và ngày ngoài khoảng', async () => {
    render(<Harness initial="2026-12-24" min="2026-12-10" max="2027-01-05" />)
    await userEvent.click(button(/24\/12\/2026/))
    expect(button('Tháng trước')).toHaveProperty('disabled', true)
    expect(button('09/12/2026')).toHaveProperty('disabled', true)

    await userEvent.click(button('Tháng sau'))
    expect(button('Tháng sau')).toHaveProperty('disabled', true)
  })

  it('khoá theo tháng thì không có nút đổi tháng', async () => {
    render(<Harness lockToMonth={{ year: 2026, month: 5 }} />)
    await userEvent.click(button(/Chưa có ngày nghỉ/))
    expect(screen.getByText('Tháng 5, 2026')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Tháng sau' })).toBeNull()
  })
})
