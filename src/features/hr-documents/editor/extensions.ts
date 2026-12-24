// Chỉ import gói khai báo trực tiếp trong package.json: Vercel cài bằng pnpm (không hoist),
// nên `@tiptap/core` / `@tiptap/extensions` (phụ thuộc gián tiếp) không resolve được — lấy qua `@tiptap/react`.
import Image from '@tiptap/extension-image'
import Placeholder from '@tiptap/extension-placeholder'
import { Table, TableCell, TableHeader, TableRow, TableView } from '@tiptap/extension-table'
import TextAlign from '@tiptap/extension-text-align'
import {
  BackgroundColor,
  Color,
  FontFamily,
  FontSize,
  TextStyle,
} from '@tiptap/extension-text-style'
import { Extension, Node, mergeAttributes, type AnyExtension, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { cssLineHeight } from './documentPage'

/** 1 bậc thụt lề = 1,27 cm (0,5 inch) như Word. */
export const INDENT_STEP_CM = 1.27
export const MAX_INDENT = 8

const PARAGRAPH_TYPES = ['paragraph', 'heading'] as const

function clampIndent(n: number): number {
  return Math.max(0, Math.min(MAX_INDENT, Math.round(n)))
}

/** Tăng / giảm thụt lề đoạn đang chọn; trong danh sách thì lùi / đẩy mục một cấp. */
export function changeIndent(editor: Editor, delta: 1 | -1): boolean {
  if (editor.isActive('listItem')) {
    return delta > 0
      ? editor.chain().focus().sinkListItem('listItem').run()
      : editor.chain().focus().liftListItem('listItem').run()
  }
  return editor
    .chain()
    .focus()
    .command(({ tr, state, dispatch }) => {
      let changed = false
      state.doc.nodesBetween(state.selection.from, state.selection.to, (node, pos) => {
        if (!(PARAGRAPH_TYPES as readonly string[]).includes(node.type.name)) return
        const next = clampIndent((node.attrs.indent ?? 0) + delta)
        if (next === node.attrs.indent) return
        tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: next })
        changed = true
      })
      if (changed) dispatch?.(tr)
      return changed
    })
    .run()
}

export function isFirstLineIndent(editor: Editor): boolean {
  return Boolean(
    editor.getAttributes('paragraph').firstLineIndent ||
    editor.getAttributes('heading').firstLineIndent
  )
}

/** Thụt đầu dòng 1,27 cm (văn bản hành chính). */
export function toggleFirstLineIndent(editor: Editor): boolean {
  const on = !isFirstLineIndent(editor)
  return editor
    .chain()
    .focus()
    .updateAttributes('paragraph', { firstLineIndent: on })
    .updateAttributes('heading', { firstLineIndent: on })
    .run()
}

/** `null` = giãn dòng mặc định. */
export function setLineHeight(editor: Editor, value: string | null): boolean {
  return editor
    .chain()
    .focus()
    .updateAttributes('paragraph', { lineHeight: value })
    .updateAttributes('heading', { lineHeight: value })
    .run()
}

export function insertPageBreak(editor: Editor): boolean {
  return editor
    .chain()
    .focus()
    .insertContent([{ type: 'pageBreak' }, { type: 'paragraph' }])
    .run()
}

export function toggleTableBorders(editor: Editor): boolean {
  return editor
    .chain()
    .focus()
    .updateAttributes('table', { borderless: !editor.getAttributes('table').borderless })
    .run()
}

/**
 * Định dạng đoạn kiểu Word cho paragraph + heading: thụt lề trái theo bậc, thụt đầu dòng,
 * giãn dòng. Lưu vào HTML bằng `data-*` + style để mở lại / xuất Word / in đều giữ nguyên.
 */
export const ParagraphFormat = Extension.create({
  name: 'paragraphFormat',

  addGlobalAttributes() {
    return [
      {
        types: [...PARAGRAPH_TYPES],
        attributes: {
          indent: {
            default: 0,
            parseHTML: (el) => clampIndent(Number(el.getAttribute('data-indent') ?? 0) || 0),
            renderHTML: (attrs) =>
              attrs.indent
                ? {
                    'data-indent': attrs.indent,
                    style: `margin-left: ${(attrs.indent * INDENT_STEP_CM).toFixed(2)}cm`,
                  }
                : {},
          },
          firstLineIndent: {
            default: false,
            parseHTML: (el) => el.hasAttribute('data-first-line-indent'),
            renderHTML: (attrs) =>
              attrs.firstLineIndent
                ? { 'data-first-line-indent': '', style: `text-indent: ${INDENT_STEP_CM}cm` }
                : {},
          },
          // Hệ số giãn dòng kiểu Word ('1.5') lưu ở data-*, style chỉ để hiển thị (đã quy ra CSS).
          lineHeight: {
            default: null,
            parseHTML: (el) => el.getAttribute('data-line-height') || null,
            renderHTML: (attrs) =>
              attrs.lineHeight && cssLineHeight(attrs.lineHeight)
                ? {
                    'data-line-height': attrs.lineHeight,
                    style: `line-height: ${cssLineHeight(attrs.lineHeight)}`,
                  }
                : {},
          },
        },
      },
    ]
  },

  addKeyboardShortcuts() {
    return {
      // Trong danh sách để StarterKit (ListKeymap) xử lý Tab; ngoài danh sách = thụt lề.
      Tab: () => (this.editor.isActive('listItem') ? false : changeIndent(this.editor, 1)),
      'Shift-Tab': () => (this.editor.isActive('listItem') ? false : changeIndent(this.editor, -1)),
    }
  },
})

/** Ngắt trang: xuống trang mới khi in / xuất Word. */
export const PageBreak = Node.create({
  name: 'pageBreak',
  group: 'block',
  atom: true,
  selectable: true,

  parseHTML() {
    return [{ tag: 'div[data-page-break]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, { 'data-page-break': '', class: 'hr-page-break' }),
    ]
  },
})

/** Bảng có thể ẩn viền — dùng cho phần đầu văn bản (tên cơ quan | quốc hiệu) như Word. */
/**
 * Bảng kéo giãn cột được vẽ bằng `TableView` (không qua `renderHTML`) → tự gắn `data-borderless`
 * để CSS ẩn viền cũng áp dụng khi đang soạn.
 */
type TableNode = ConstructorParameters<typeof TableView>[0]

class DocumentTableView extends TableView {
  constructor(node: TableNode, cellMinWidth: number) {
    super(node, cellMinWidth)
    this.syncBorderless(node)
  }

  override update(node: TableNode): boolean {
    if (!super.update(node)) return false
    this.syncBorderless(node)
    return true
  }

  private syncBorderless(node: TableNode) {
    if (node.attrs.borderless) this.table.setAttribute('data-borderless', '')
    else this.table.removeAttribute('data-borderless')
  }
}

export const DocumentTable = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      borderless: {
        default: false,
        parseHTML: (el: HTMLElement) => el.hasAttribute('data-borderless'),
        renderHTML: (attrs: Record<string, unknown>) =>
          attrs.borderless ? { 'data-borderless': '' } : {},
      },
    }
  },
})

export function buildEditorExtensions(options: { placeholder?: string } = {}): AnyExtension[] {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
      codeBlock: false,
      code: false,
    }),
    TextStyle,
    Color,
    BackgroundColor,
    FontFamily,
    FontSize,
    TextAlign.configure({
      types: [...PARAGRAPH_TYPES],
      alignments: ['left', 'center', 'right', 'justify'],
    }),
    ParagraphFormat,
    PageBreak,
    DocumentTable.configure({ resizable: true, cellMinWidth: 40, View: DocumentTableView }),
    TableRow,
    TableHeader,
    TableCell,
    Image.configure({
      inline: true,
      allowBase64: true,
      resize: { enabled: true, minWidth: 24, alwaysPreserveAspectRatio: true },
    }),
    Placeholder.configure({ placeholder: options.placeholder ?? 'Bắt đầu soạn văn bản…' }),
  ]
}
