import { useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Link from '@tiptap/extension-link'
import Image from '@tiptap/extension-image'
import Table from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableHeader from '@tiptap/extension-table-header'
import TableCell from '@tiptap/extension-table-cell'
import { Bold, Code2, Heading2, Heading3, ImagePlus, Italic, Link2, List, ListOrdered, Minus, Quote, Redo2, Table2, Undo2, Unlink } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { errorMessage } from '@/lib/supabase'
import { uploadMedia } from '@/services/admin'

interface Props {
  initialHtml: string
  onChange: (html: string) => void
}

function Tool({ label, active, disabled, onClick, children }: { label: string; active?: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()} // keep the editor selection
      onClick={onClick}
      className={`grid h-8 w-8 place-items-center rounded transition-colors disabled:opacity-35 ${active ? 'bg-accent-deep text-accent' : 'text-fg-dim hover:bg-ink-700 hover:text-fg'}`}
    >
      {children}
    </button>
  )
}

export function RichTextEditor({ initialHtml, onChange }: Props) {
  const toast = useToast()
  const fileInput = useRef<HTMLInputElement>(null)
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')
  const [uploading, setUploading] = useState(false)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] } }),
      Link.configure({ openOnClick: false, autolink: true, protocols: ['http', 'https', 'mailto'], HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } }),
      Image,
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: initialHtml,
    editorProps: { attributes: { class: 'article focus:outline-none', 'aria-label': 'Article content' } },
    onUpdate: ({ editor: e }) => onChange(e.getHTML()),
  })

  if (!editor) return null

  function applyLink() {
    const url = linkUrl.trim()
    if (!url) return
    if (!/^(https?:\/\/|mailto:)/i.test(url)) return toast.error('Links must start with https://, http:// or mailto:')
    editor!.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
    setLinkOpen(false)
    setLinkUrl('')
  }

  async function onImage(file: File | undefined) {
    if (!file) return
    setUploading(true)
    try {
      const src = await uploadMedia(file)
      editor!.chain().focus().setImage({ src, alt: file.name.replace(/\.[^.]+$/, '') }).run()
    } catch (e) {
      toast.error(`Image upload failed: ${errorMessage(e)}`)
    } finally {
      setUploading(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const c = () => editor.chain().focus()
  const inTable = editor.isActive('table')

  return (
    <div className="rounded-md border border-line-strong bg-ink-950 focus-within:border-accent">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-line-strong bg-ink-900 p-1.5" role="toolbar" aria-label="Formatting">
        <Tool label="Heading" active={editor.isActive('heading', { level: 2 })} onClick={() => c().toggleHeading({ level: 2 }).run()}><Heading2 className="h-4 w-4" /></Tool>
        <Tool label="Subheading" active={editor.isActive('heading', { level: 3 })} onClick={() => c().toggleHeading({ level: 3 }).run()}><Heading3 className="h-4 w-4" /></Tool>
        <span className="mx-1 h-5 w-px bg-line-strong" />
        <Tool label="Bold" active={editor.isActive('bold')} onClick={() => c().toggleBold().run()}><Bold className="h-4 w-4" /></Tool>
        <Tool label="Italic" active={editor.isActive('italic')} onClick={() => c().toggleItalic().run()}><Italic className="h-4 w-4" /></Tool>
        <span className="mx-1 h-5 w-px bg-line-strong" />
        <Tool label="Bulleted list" active={editor.isActive('bulletList')} onClick={() => c().toggleBulletList().run()}><List className="h-4 w-4" /></Tool>
        <Tool label="Numbered list" active={editor.isActive('orderedList')} onClick={() => c().toggleOrderedList().run()}><ListOrdered className="h-4 w-4" /></Tool>
        <Tool label="Quote" active={editor.isActive('blockquote')} onClick={() => c().toggleBlockquote().run()}><Quote className="h-4 w-4" /></Tool>
        <Tool label="Code block" active={editor.isActive('codeBlock')} onClick={() => c().toggleCodeBlock().run()}><Code2 className="h-4 w-4" /></Tool>
        <Tool label="Divider" onClick={() => c().setHorizontalRule().run()}><Minus className="h-4 w-4" /></Tool>
        <span className="mx-1 h-5 w-px bg-line-strong" />
        <Tool label="Add link" active={editor.isActive('link')} onClick={() => { setLinkUrl(editor.getAttributes('link').href ?? ''); setLinkOpen((v) => !v) }}><Link2 className="h-4 w-4" /></Tool>
        <Tool label="Remove link" disabled={!editor.isActive('link')} onClick={() => c().extendMarkRange('link').unsetLink().run()}><Unlink className="h-4 w-4" /></Tool>
        <Tool label={uploading ? 'Uploading image' : 'Insert image'} disabled={uploading} onClick={() => fileInput.current?.click()}><ImagePlus className="h-4 w-4" /></Tool>
        <Tool label="Insert table" onClick={() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><Table2 className="h-4 w-4" /></Tool>
        <span className="mx-1 h-5 w-px bg-line-strong" />
        <Tool label="Undo" disabled={!editor.can().undo()} onClick={() => c().undo().run()}><Undo2 className="h-4 w-4" /></Tool>
        <Tool label="Redo" disabled={!editor.can().redo()} onClick={() => c().redo().run()}><Redo2 className="h-4 w-4" /></Tool>
        <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" tabIndex={-1} onChange={(e) => void onImage(e.target.files?.[0])} />
      </div>

      {linkOpen && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line-strong bg-ink-900 px-3 py-2">
          <label htmlFor="rte-link" className="text-[13px] text-fg-dim">Link address</label>
          <input
            id="rte-link"
            className="input max-w-sm flex-1 py-1.5"
            placeholder="https://..."
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyLink() } }}
            autoFocus
          />
          <Button small variant="primary" onClick={applyLink}>Apply</Button>
          <Button small variant="ghost" onClick={() => setLinkOpen(false)}>Cancel</Button>
        </div>
      )}

      {inTable && (
        <div className="flex flex-wrap items-center gap-1 border-b border-line-strong bg-ink-900 px-3 py-1.5 text-[13px]">
          <span className="mr-1 text-fg-faint">Table</span>
          <Button small variant="ghost" onClick={() => c().addRowAfter().run()}>Add row</Button>
          <Button small variant="ghost" onClick={() => c().deleteRow().run()}>Delete row</Button>
          <Button small variant="ghost" onClick={() => c().addColumnAfter().run()}>Add column</Button>
          <Button small variant="ghost" onClick={() => c().deleteColumn().run()}>Delete column</Button>
          <Button small variant="ghost" onClick={() => c().deleteTable().run()}>Delete table</Button>
        </div>
      )}

      <EditorContent editor={editor} />
    </div>
  )
}
