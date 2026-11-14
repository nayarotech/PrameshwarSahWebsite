'use client';
import { useEffect } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Youtube from '@tiptap/extension-youtube';
import { Bold, Italic, List, ListOrdered, Quote, Link2, Undo2, Redo2 } from 'lucide-react';
type Media = { id: string; altNe: string; altEn: string; filename: string };
export function RichEditor({
  value,
  onChange,
  locale,
  media,
  editorKey,
}: {
  value: string;
  onChange: (html: string) => void;
  locale: string;
  media: Media[];
  editorKey: string;
}) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        link: { openOnClick: false, HTMLAttributes: { rel: 'noopener noreferrer' } },
      }),
      Image,
      Youtube.configure({ nocookie: true, HTMLAttributes: { title: 'Embedded video' } }),
    ],
    content: value,
    immediatelyRender: false,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    editorProps: {
      attributes: {
        'aria-label': locale === 'ne' ? 'मुख्य सामग्री' : 'Article body',
        role: 'textbox',
        'aria-multiline': 'true',
        lang: locale,
      },
    },
  });
  useEffect(() => {
    if (editor && editor.getHTML() !== value)
      editor.commands.setContent(value, { emitUpdate: false });
  }, [editorKey, editor, value]);
  if (!editor)
    return (
      <div className="tiptap" aria-busy="true">
        सम्पादक खोल्दै…
      </div>
    );
  const buttons = [
    {
      label: 'Bold',
      icon: Bold,
      active: editor.isActive('bold'),
      run: () => editor.chain().focus().toggleBold().run(),
    },
    {
      label: 'Italic',
      icon: Italic,
      active: editor.isActive('italic'),
      run: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      label: 'Bullet list',
      icon: List,
      active: editor.isActive('bulletList'),
      run: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      label: 'Numbered list',
      icon: ListOrdered,
      active: editor.isActive('orderedList'),
      run: () => editor.chain().focus().toggleOrderedList().run(),
    },
    {
      label: 'Block quote',
      icon: Quote,
      active: editor.isActive('blockquote'),
      run: () => editor.chain().focus().toggleBlockquote().run(),
    },
  ];
  return (
    <>
      <div className="editor-toolbar" role="toolbar" aria-label="Text formatting">
        <select
          aria-label="Heading style"
          value={
            editor.isActive('heading', { level: 2 })
              ? '2'
              : editor.isActive('heading', { level: 3 })
                ? '3'
                : 'p'
          }
          onChange={(e) =>
            e.target.value === 'p'
              ? editor.chain().focus().setParagraph().run()
              : editor
                  .chain()
                  .focus()
                  .toggleHeading({ level: Number(e.target.value) as 2 | 3 })
                  .run()
          }
        >
          <option value="p">Paragraph</option>
          <option value="2">Heading 2</option>
          <option value="3">Heading 3</option>
        </select>
        {buttons.map((b) => (
          <button
            key={b.label}
            type="button"
            title={b.label}
            aria-label={b.label}
            aria-pressed={b.active}
            onClick={b.run}
          >
            <b.icon size={16} />
          </button>
        ))}
        <button
          type="button"
          aria-label="Add or edit link"
          title="Add link"
          onClick={() => {
            const url = window.prompt(
              'Link URL (https://…) ',
              editor.getAttributes('link').href || 'https://',
            );
            if (url === null) return;
            if (!url) {
              editor.chain().focus().unsetLink().run();
              return;
            }
            if (/^https?:\/\//.test(url)) editor.chain().focus().setLink({ href: url }).run();
          }}
        >
          <Link2 size={16} />
        </button>
        <select
          aria-label="Insert image from media library"
          value=""
          onChange={(e) => {
            const m = media.find((m) => m.id === e.target.value);
            if (m)
              editor
                .chain()
                .focus()
                .setImage({ src: `/api/media/${m.id}`, alt: locale === 'ne' ? m.altNe : m.altEn })
                .run();
          }}
        >
          <option value="">+ Image</option>
          {media.map((m) => (
            <option key={m.id} value={m.id}>
              {m.filename}
            </option>
          ))}
        </select>
        <button
          type="button"
          aria-label="Insert YouTube video"
          onClick={() => {
            const url = window.prompt('YouTube video URL');
            if (url && /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(url))
              editor.commands.setYoutubeVideo({ src: url });
          }}
        >
          + Video
        </button>
        <button type="button" aria-label="Undo" onClick={() => editor.chain().focus().undo().run()}>
          <Undo2 size={16} />
        </button>
        <button type="button" aria-label="Redo" onClick={() => editor.chain().focus().redo().run()}>
          <Redo2 size={16} />
        </button>
      </div>
      <EditorContent editor={editor} />
    </>
  );
}
