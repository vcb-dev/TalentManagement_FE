import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useForm, useWatch } from 'react-hook-form'
import { describe, expect, it } from 'vitest'
import { Form } from './form'
import { RadioGroupController } from './form-controllers'

/** Một câu trắc nghiệm như màn làm bài: mỗi câu một form riêng, cùng name `choice`. */
function Question({ title, options }: { title: string; options: string[] }) {
  const form = useForm<{ choice: string }>({ defaultValues: { choice: '' } })
  const choice = useWatch({ control: form.control, name: 'choice' })
  return (
    <section aria-label={title}>
      <Form {...form}>
        <RadioGroupController
          control={form.control}
          name="choice"
          label={title}
          options={options.map((opt) => ({ value: opt, label: <span>{opt}</span> }))}
        />
      </Form>
      <output data-testid={`${title}-value`}>{choice}</output>
    </section>
  )
}

describe('RadioGroupController', () => {
  it('đáp án trùng chữ ở 2 câu: bấm chữ đáp án câu sau chọn đúng câu sau', async () => {
    const user = userEvent.setup()
    render(
      <>
        <Question title="Câu 1" options={['1', '2', '3', '4']} />
        <Question title="Câu 2" options={['2', '4', '5', '10']} />
      </>
    )

    const [, secondFour] = screen.getAllByText('4')
    if (!secondFour) throw new Error('Thiếu đáp án "4" của câu 2')
    await user.click(secondFour)

    expect(screen.getByTestId('Câu 2-value').textContent).toBe('4')
    expect(screen.getByTestId('Câu 1-value').textContent).toBe('')
  })
})
