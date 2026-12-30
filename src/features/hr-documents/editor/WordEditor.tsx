import { useEffect, useRef, useState, type ReactNode } from 'react'
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Baseline,
  Bold,
  Highlighter,
  ImagePlus,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Redo2,
  RemoveFormatting,
  SeparatorHorizontal,
  Strikethrough,
  Table2,
  TextQuote,
  Underline as UnderlineIcon,
  Undo2,
  WrapText,
} from 'lucide-react'
import { toast } from 'sonner'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import {
  DOCUMENT_FONT_FAMILIES,
  DOCUMENT_FONT_SIZES,
  DOCUMENT_LINE_HEIGHTS,
  DOCUMENT_PAGE,
  documentContentCss,
} from './documentPage'
import {
  buildEditorExtensions,
  changeIndent,
  insertPageBreak,
  isFirstLineIndent,
  setLineHeight,
  toggleFirstLineIndent,
  toggleTableBorders,
} from './extensions'
import { fileToEditorImage } from './editorImage'

const PAGE_CLASS = 'hr-doc-page'

/** CSS trang soạn thảo: nội dung văn bản + phần riêng của trình soạn thảo (placeholder, bảng, ngắt trang). */
const EDITOR_CSS = `
${documentContentCss(`.${PAGE_CLASS} .ProseMirror`)}
.${PAGE_CLASS} .ProseMirror { outline: none; min-height: 100%; }
.${PAGE_CLASS} .ProseMirror p.is-editor-empty:first-child::before {
  content: attr(data-placeholder); color: #94a3b8; float: left; height: 0; pointer-events: none;
}
.${PAGE_CLASS} .ProseMirror .hr-page-break {
  margin: 14pt -1cm; border-top: 1px dashed #94a3b8; position: relative; height: 0;
}
.${PAGE_CLASS} .ProseMirror .hr-page-break::after {
  content: 'Ngắt trang'; position: absolute; left: 50%; top: -8px; transform: translateX(-50%);
  background: #fff; padding: 0 8px; font: 500 11px/16px system-ui, sans-serif; color: #64748b;
}
.${PAGE_CLASS} .ProseMirror .hr-page-break.ProseMirror-selectednode { border-top-color: #006c49; }
/* Kẻ đứt chỗ bảng không viền để biết mà sửa — chỉ khi đang soạn. */
.${PAGE_CLASS} .ProseMirror[contenteditable='true'] table[data-borderless] :is(td, th) {
  outline: 1px dashed #cbd5e1; outline-offset: -1px;
}
.${PAGE_CLASS} .ProseMirror .selectedCell::after {
  content: ''; position: absolute; inset: 0; background: rgba(0, 108, 73, 0.12); pointer-events: none;
}
.${PAGE_CLASS} .ProseMirror .column-resize-handle {
  position: absolute; right: -2px; top: 0; bottom: -2px; width: 4px; background: #006c49; pointer-events: none;
}
.${PAGE_CLASS} .ProseMirror.resize-cursor { cursor: col-resize; }
.${PAGE_CLASS} .ProseMirror .tableWrapper { overflow-x: auto; }
.${PAGE_CLASS} .ProseMirror img.ProseMirror-selectednode,
.${PAGE_CLASS} .ProseMirror [data-resize-container].ProseMirror-selectednode { outline: 2px solid #006c49; }
`

export type DocumentEditorHandle = Editor

/**
 * Trình soạn thảo kiểu Word: nội dung HTML (đã được schema TipTap lọc — không chạy script).
 * Nội dung chỉ nạp một lần lúc tạo; đổi `contentKey` để nạp lại (vd. sau khi chuyển file .docx).
 */
export function useDocumentEditor({
  content,
  editable,
  contentKey,
  onDirty,
}: {
  content: string
  editable: boolean
  contentKey?: string
  onDirty?: () => void
}) {
  const onDirtyRef = useRef(onDirty)
  useEffect(() => {
    onDirtyRef.current = onDirty
  }, [onDirty])
  const editor = useEditor(
    {
      extensions: buildEditorExtensions(),
      content,
      editable,
      immediatelyRender: true,
      onUpdate: ({ transaction }) => {
        if (transaction.docChanged) onDirtyRef.current?.()
      },
    },
    [contentKey]
  )
  useEffect(() => {
    editor?.setEditable(editable)
  }, [editor, editable])
  return editor
}

/** Khung giấy A4 + thanh công cụ (khi được sửa). */
export function WordEditorView({
  editor,
  editable,
  className,
}: {
  editor: Editor | null
  editable: boolean
  className?: string
}) {
  const p = DOCUMENT_PAGE
  return (
    <div className={cn('flex min-h-0 flex-1 flex-col', className)}>
      <style>{EDITOR_CSS}</style>
      {editor && editable ? <WordToolbar editor={editor} /> : null}
      <div className="min-h-0 flex-1 overflow-auto bg-slate-100 px-3 py-6 dark:bg-slate-950 sm:px-6">
        <div
          className={cn(
            PAGE_CLASS,
            'mx-auto bg-white shadow-[0_1px_3px_rgba(15,23,42,0.12),0_8px_24px_rgba(15,23,42,0.06)]'
          )}
          style={{
            width: `${p.widthCm}cm`,
            maxWidth: '100%',
            minHeight: `${p.heightCm}cm`,
            padding: `${p.marginTopCm}cm ${p.marginRightCm}cm ${p.marginBottomCm}cm ${p.marginLeftCm}cm`,
          }}
          onClick={() => {
            if (editable && editor && !editor.isFocused) editor.commands.focus()
          }}
        >
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  )
}

// ─── Thanh công cụ ───────────────────────────────────────────────────────────

const TEXT_COLORS = [
  '#000000',
  '#434343',
  '#666666',
  '#999999',
  '#c00000',
  '#ff0000',
  '#e36c09',
  '#ffc000',
  '#00b050',
  '#006c49',
  '#0070c0',
  '#002060',
  '#7030a0',
  '#1d4ed8',
  '#be185d',
  '#ffffff',
]
const HIGHLIGHT_COLORS = [
  '#ffff00',
  '#fde68a',
  '#bbf7d0',
  '#a7f3d0',
  '#bfdbfe',
  '#c7d2fe',
  '#fbcfe8',
  '#fecaca',
  '#e2e8f0',
  '#d9d9d9',
]

function ToolButton({
  onClick,
  active,
  disabled,
  title,
  children,
}: {
  onClick: () => void
  active?: boolean
  disabled?: boolean
  title: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-md text-slate-700 transition-colors dark:text-slate-200',
        active
          ? 'bg-[#006C49]/12 text-[#006C49] dark:bg-emerald-500/20 dark:text-emerald-300'
          : 'hover:bg-slate-100 dark:hover:bg-slate-800',
        disabled && 'pointer-events-none opacity-40'
      )}
    >
      {children}
    </button>
  )
}

function Sep() {
  return <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />
}

const selectClass =
  'h-8 shrink-0 rounded-md border border-slate-200 bg-white px-1.5 text-sm text-slate-800 outline-none hover:border-slate-300 focus:border-[#006C49] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'

function ColorPicker({
  title,
  icon,
  colors,
  current,
  onPick,
  onReset,
  resetLabel,
}: {
  title: string
  icon: ReactNode
  colors: string[]
  current: string | null
  onPick: (color: string) => void
  onReset: () => void
  resetLabel: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          title={title}
          aria-label={title}
          onMouseDown={(e) => e.preventDefault()}
          className="inline-flex h-8 shrink-0 flex-col items-center justify-center rounded-md px-1.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {icon}
          <span
            className="mt-0.5 h-1 w-4 rounded-sm border border-slate-300"
            style={{ background: current ?? 'transparent' }}
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-auto p-2"
        align="start"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <div className="grid grid-cols-8 gap-1">
          {colors.map((c) => (
            <button
              key={c}
              type="button"
              title={c}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onPick(c)
                setOpen(false)
              }}
              className={cn(
                'size-6 rounded border border-slate-300 transition-transform hover:scale-110',
                current?.toLowerCase() === c && 'ring-2 ring-[#006C49] ring-offset-1'
              )}
              style={{ background: c }}
            />
          ))}
        </div>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onReset()
            setOpen(false)
          }}
          className="mt-2 w-full rounded-md px-2 py-1 text-left text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {resetLabel}
        </button>
      </PopoverContent>
    </Popover>
  )
}

function TableInsertPicker({ editor }: { editor: Editor }) {
  const [open, setOpen] = useState(false)
  const [hover, setHover] = useState<{ r: number; c: number }>({ r: 0, c: 0 })
  const ROWS = 8
  const COLS = 8
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          title="Chèn bảng"
          aria-label="Chèn bảng"
          onMouseDown={(e) => e.preventDefault()}
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Table2 className="size-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-auto p-2"
        align="start"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <p className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
          {hover.r && hover.c ? `Bảng ${hover.c} cột × ${hover.r} hàng` : 'Chọn số cột × hàng'}
        </p>
        <div
          className="grid gap-0.5"
          style={{ gridTemplateColumns: `repeat(${COLS}, 1rem)` }}
          onMouseLeave={() => setHover({ r: 0, c: 0 })}
        >
          {Array.from({ length: ROWS * COLS }, (_, i) => {
            const r = Math.floor(i / COLS) + 1
            const c = (i % COLS) + 1
            const on = r <= hover.r && c <= hover.c
            return (
              <button
                key={i}
                type="button"
                aria-label={`${c} cột × ${r} hàng`}
                onMouseEnter={() => setHover({ r, c })}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  editor
                    .chain()
                    .focus()
                    .insertTable({ rows: r, cols: c, withHeaderRow: false })
                    .run()
                  setOpen(false)
                }}
                className={cn(
                  'size-4 rounded-[2px] border',
                  on
                    ? 'border-[#006C49] bg-[#006C49]/25'
                    : 'border-slate-300 bg-white dark:bg-slate-800'
                )}
              />
            )
          })}
        </div>
      </PopoverContent>
    </Popover>
  )
}

function TableMenu({ editor }: { editor: Editor }) {
  const run = (fn: () => boolean) => () => {
    fn()
  }
  const chain = () => editor.chain().focus()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md bg-[#006C49]/10 px-2 text-sm font-medium text-[#006C49] hover:bg-[#006C49]/15 dark:text-emerald-300"
        >
          <Table2 className="size-4" /> Bảng
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-56"
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        <DropdownMenuItem onSelect={run(() => chain().addRowBefore().run())}>
          Thêm hàng phía trên
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={run(() => chain().addRowAfter().run())}>
          Thêm hàng phía dưới
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={run(() => chain().addColumnBefore().run())}>
          Thêm cột bên trái
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={run(() => chain().addColumnAfter().run())}>
          Thêm cột bên phải
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={run(() => chain().mergeCells().run())}>
          Gộp ô đã chọn
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={run(() => chain().splitCell().run())}>Tách ô</DropdownMenuItem>
        <DropdownMenuItem onSelect={run(() => chain().toggleHeaderRow().run())}>
          Bật / tắt hàng tiêu đề
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={run(() => toggleTableBorders(editor))}>
          {editor.getAttributes('table').borderless ? 'Hiện viền bảng' : 'Ẩn viền bảng'}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={run(() => chain().deleteRow().run())}>
          Xoá hàng
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={run(() => chain().deleteColumn().run())}>
          Xoá cột
        </DropdownMenuItem>
        <DropdownMenuItem
          className="text-red-600 focus:text-red-700"
          onSelect={run(() => chain().deleteTable().run())}
        >
          Xoá bảng
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function stripPt(size: string | null | undefined): string {
  const m = /^([\d.]+)pt$/.exec(size ?? '')
  return m?.[1] ?? ''
}

export function WordToolbar({ editor }: { editor: Editor }) {
  const imageInput = useRef<HTMLInputElement>(null)
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
      block: e.isActive('heading', { level: 1 })
        ? 'h1'
        : e.isActive('heading', { level: 2 })
          ? 'h2'
          : e.isActive('heading', { level: 3 })
            ? 'h3'
            : 'p',
      fontFamily: (e.getAttributes('textStyle').fontFamily as string | undefined) ?? '',
      fontSize: stripPt(e.getAttributes('textStyle').fontSize as string | undefined),
      color: (e.getAttributes('textStyle').color as string | undefined) ?? null,
      highlight: (e.getAttributes('textStyle').backgroundColor as string | undefined) ?? null,
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      align:
        (['center', 'right', 'justify'] as const).find((a) => e.isActive({ textAlign: a })) ??
        'left',
      bulletList: e.isActive('bulletList'),
      orderedList: e.isActive('orderedList'),
      blockquote: e.isActive('blockquote'),
      firstLine: isFirstLineIndent(e),
      lineHeight:
        ((e.getAttributes('paragraph').lineHeight ?? e.getAttributes('heading').lineHeight) as
          | string
          | null) ?? '',
      link: e.isActive('link'),
      inTable: e.isActive('table'),
    }),
  })
  if (!state) return null
  const chain = () => editor.chain().focus()

  const setLink = () => {
    const prev = editor.getAttributes('link').href as string | undefined
    const url = window.prompt(
      'Nhập địa chỉ liên kết (để trống để bỏ liên kết):',
      prev ?? 'https://'
    )
    if (url === null) return
    if (!url.trim()) chain().extendMarkRange('link').unsetLink().run()
    else chain().extendMarkRange('link').setLink({ href: url.trim() }).run()
  }

  return (
    <div
      role="toolbar"
      aria-label="Định dạng văn bản"
      className="flex shrink-0 flex-wrap items-center gap-0.5 border-b border-slate-200 bg-white px-2 py-1.5 dark:border-slate-800 dark:bg-slate-900"
    >
      <ToolButton
        title="Hoàn tác (Ctrl+Z)"
        disabled={!state.canUndo}
        onClick={() => chain().undo().run()}
      >
        <Undo2 className="size-4" />
      </ToolButton>
      <ToolButton
        title="Làm lại (Ctrl+Y)"
        disabled={!state.canRedo}
        onClick={() => chain().redo().run()}
      >
        <Redo2 className="size-4" />
      </ToolButton>
      <Sep />
      <select
        aria-label="Kiểu đoạn"
        title="Kiểu đoạn"
        className={cn(selectClass, 'w-[8.75rem]')}
        value={state.block}
        onChange={(e) => {
          const v = e.target.value
          if (v === 'p') chain().setParagraph().run()
          else
            chain()
              .setHeading({ level: Number(v.slice(1)) as 1 | 2 | 3 })
              .run()
        }}
      >
        <option value="p">Văn bản thường</option>
        <option value="h1">Tiêu đề 1</option>
        <option value="h2">Tiêu đề 2</option>
        <option value="h3">Tiêu đề 3</option>
      </select>
      <select
        aria-label="Phông chữ"
        title="Phông chữ"
        className={cn(selectClass, 'ml-1 w-[10rem]')}
        value={state.fontFamily}
        onChange={(e) => {
          const v = e.target.value
          if (v) chain().setFontFamily(v).run()
          else chain().unsetFontFamily().run()
        }}
      >
        <option value="">{DOCUMENT_PAGE.fontFamily} (mặc định)</option>
        {DOCUMENT_FONT_FAMILIES.map((f) => (
          <option key={f} value={f} style={{ fontFamily: f }}>
            {f}
          </option>
        ))}
      </select>
      <select
        aria-label="Cỡ chữ"
        title="Cỡ chữ"
        className={cn(selectClass, 'ml-1 w-[4.25rem]')}
        value={state.fontSize}
        onChange={(e) => {
          const v = e.target.value
          if (v) chain().setFontSize(`${v}pt`).run()
          else chain().unsetFontSize().run()
        }}
      >
        <option value="">{DOCUMENT_PAGE.fontSizePt}</option>
        {DOCUMENT_FONT_SIZES.map((s) => (
          <option key={s} value={String(s)}>
            {s}
          </option>
        ))}
      </select>
      <Sep />
      <ToolButton
        title="Đậm (Ctrl+B)"
        active={state.bold}
        onClick={() => chain().toggleBold().run()}
      >
        <Bold className="size-4" />
      </ToolButton>
      <ToolButton
        title="Nghiêng (Ctrl+I)"
        active={state.italic}
        onClick={() => chain().toggleItalic().run()}
      >
        <Italic className="size-4" />
      </ToolButton>
      <ToolButton
        title="Gạch chân (Ctrl+U)"
        active={state.underline}
        onClick={() => chain().toggleUnderline().run()}
      >
        <UnderlineIcon className="size-4" />
      </ToolButton>
      <ToolButton
        title="Gạch ngang"
        active={state.strike}
        onClick={() => chain().toggleStrike().run()}
      >
        <Strikethrough className="size-4" />
      </ToolButton>
      <ColorPicker
        title="Màu chữ"
        icon={<Baseline className="size-4" />}
        colors={TEXT_COLORS}
        current={state.color}
        onPick={(c) => chain().setColor(c).run()}
        onReset={() => chain().unsetColor().run()}
        resetLabel="Màu mặc định (đen)"
      />
      <ColorPicker
        title="Tô nền chữ"
        icon={<Highlighter className="size-4" />}
        colors={HIGHLIGHT_COLORS}
        current={state.highlight}
        onPick={(c) => chain().setBackgroundColor(c).run()}
        onReset={() => chain().unsetBackgroundColor().run()}
        resetLabel="Không tô nền"
      />
      <ToolButton title="Xoá định dạng" onClick={() => chain().unsetAllMarks().clearNodes().run()}>
        <RemoveFormatting className="size-4" />
      </ToolButton>
      <Sep />
      <ToolButton
        title="Căn trái"
        active={state.align === 'left'}
        onClick={() => chain().setTextAlign('left').run()}
      >
        <AlignLeft className="size-4" />
      </ToolButton>
      <ToolButton
        title="Căn giữa"
        active={state.align === 'center'}
        onClick={() => chain().setTextAlign('center').run()}
      >
        <AlignCenter className="size-4" />
      </ToolButton>
      <ToolButton
        title="Căn phải"
        active={state.align === 'right'}
        onClick={() => chain().setTextAlign('right').run()}
      >
        <AlignRight className="size-4" />
      </ToolButton>
      <ToolButton
        title="Căn đều hai bên"
        active={state.align === 'justify'}
        onClick={() => chain().setTextAlign('justify').run()}
      >
        <AlignJustify className="size-4" />
      </ToolButton>
      <Sep />
      <ToolButton
        title="Danh sách dấu chấm"
        active={state.bulletList}
        onClick={() => chain().toggleBulletList().run()}
      >
        <List className="size-4" />
      </ToolButton>
      <ToolButton
        title="Danh sách đánh số"
        active={state.orderedList}
        onClick={() => chain().toggleOrderedList().run()}
      >
        <ListOrdered className="size-4" />
      </ToolButton>
      <ToolButton title="Giảm thụt lề (Shift+Tab)" onClick={() => changeIndent(editor, -1)}>
        <IndentDecrease className="size-4" />
      </ToolButton>
      <ToolButton title="Tăng thụt lề (Tab)" onClick={() => changeIndent(editor, 1)}>
        <IndentIncrease className="size-4" />
      </ToolButton>
      <ToolButton
        title="Thụt đầu dòng"
        active={state.firstLine}
        onClick={() => toggleFirstLineIndent(editor)}
      >
        <WrapText className="size-4" />
      </ToolButton>
      <select
        aria-label="Giãn dòng"
        title="Giãn dòng"
        className={cn(selectClass, 'ml-1 w-[6.25rem]')}
        value={state.lineHeight}
        onChange={(e) => setLineHeight(editor, e.target.value || null)}
      >
        <option value="">Giãn dòng</option>
        {DOCUMENT_LINE_HEIGHTS.map((v) => (
          <option key={v} value={v}>
            {v.replace('.', ',')}
          </option>
        ))}
      </select>
      <Sep />
      <TableInsertPicker editor={editor} />
      {state.inTable ? <TableMenu editor={editor} /> : null}
      <ToolButton title="Chèn ảnh" onClick={() => imageInput.current?.click()}>
        <ImagePlus className="size-4" />
      </ToolButton>
      <input
        ref={imageInput}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          void fileToEditorImage(file)
            .then((img) => chain().setImage(img).run())
            .catch((err: unknown) =>
              toast.error(err instanceof Error ? err.message : 'Không chèn được ảnh')
            )
        }}
      />
      <ToolButton title="Chèn liên kết" active={state.link} onClick={setLink}>
        <Link2 className="size-4" />
      </ToolButton>
      <ToolButton
        title="Trích dẫn"
        active={state.blockquote}
        onClick={() => chain().toggleBlockquote().run()}
      >
        <TextQuote className="size-4" />
      </ToolButton>
      <ToolButton title="Đường kẻ ngang" onClick={() => chain().setHorizontalRule().run()}>
        <Minus className="size-4" />
      </ToolButton>
      <ToolButton title="Ngắt trang" onClick={() => insertPageBreak(editor)}>
        <SeparatorHorizontal className="size-4" />
      </ToolButton>
    </div>
  )
}
