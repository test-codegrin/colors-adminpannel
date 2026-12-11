import { useEffect } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import DOMPurify from "dompurify";
import { Icon } from "@iconify/react";

const richTextClass =
  "[&_p]:my-1 [&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-1 [&_ol]:list-decimal [&_ol]:pl-6";

function asHtml(value: string) {
  if (
    /<\/?(?:p|div|br|strong|b|em|i|u|s|ul|ol|li|span|h[1-6])(?:\s|>|\/)/i.test(
      value,
    )
  )
    return DOMPurify.sanitize(value);
  const element = document.createElement("div");
  element.textContent = value;
  return element.innerHTML.replace(/\n/g, "<br>");
}

export function richTextPlain(value: string) {
  const element = document.createElement("div");
  element.innerHTML = asHtml(value);
  element
    .querySelectorAll("p, div, li, br, h1, h2, h3, h4, h5, h6")
    .forEach((node) => node.append(" "));
  return (element.textContent || "").replace(/\s+/g, " ").trim();
}

export function RichTextDisplay({
  value,
  className = "",
}: {
  value: string;
  className?: string;
}) {
  return (
    <div
      className={`${richTextClass} ${className}`}
      dangerouslySetInnerHTML={{ __html: asHtml(value || "-") }}
    />
  );
}

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

export default function RichTextEditor({
  label,
  value,
  onChange,
  error,
}: Props) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      TextStyle,
      Color,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
    ],
    content: asHtml(value),
    editorProps: {
      attributes: {
        "aria-label": label,
        "aria-required": "true",
        class: `min-h-24 px-3 py-2 outline-none text-sm ${richTextClass}`,
      },
    },
    onUpdate: ({ editor: current }) =>
      onChange(current.isEmpty ? "" : current.getHTML()),
  });

  useEffect(() => {
    if (editor && value !== editor.getHTML() && !(editor.isEmpty && !value)) {
      editor.commands.setContent(asHtml(value), { emitUpdate: false });
    }
  }, [editor, value]);

  if (!editor) return null;
  const controls = [
    {
      label: "Bold",
      icon: "mdi:format-bold",
      active: editor.isActive("bold"),
      action: () => editor.chain().focus().toggleBold().run(),
    },
    {
      label: "Italic",
      icon: "mdi:format-italic",
      active: editor.isActive("italic"),
      action: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      label: "Underline",
      icon: "mdi:format-underline",
      active: editor.isActive("underline"),
      action: () => editor.chain().focus().toggleUnderline().run(),
    },
    {
      label: "Bullet list",
      icon: "mdi:format-list-bulleted",
      active: editor.isActive("bulletList"),
      action: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      label: "Numbered list",
      icon: "mdi:format-list-numbered",
      active: editor.isActive("orderedList"),
      action: () => editor.chain().focus().toggleOrderedList().run(),
    },
    ...(["left", "center", "right"] as const).map((alignment) => ({
      label: `Align ${alignment}`,
      icon: `mdi:format-align-${alignment}`,
      active: editor.isActive({ textAlign: alignment }),
      action: () => editor.chain().focus().setTextAlign(alignment).run(),
    })),
  ];
  return (
    <div>
      <div className="mb-1 text-sm">
        {label} <span className="text-danger">*</span>
      </div>
      <div
        className={`max-h-[50vh] overflow-y-auto rounded-xl border ${error ? "border-danger" : "border-default-200"}`}
      >
        <div
          aria-label={`${label} formatting`}
          className="sticky top-0 z-10 flex flex-wrap items-center gap-1 border-b border-default-200 bg-default-100 p-1"
          role="toolbar"
        >
          {controls.map((control) => (
            <button
              key={control.label}
              aria-label={control.label}
              aria-pressed={control.active}
              className={`rounded p-2 hover:bg-default-200 ${control.active ? "bg-default-300" : ""}`}
              title={control.label}
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={control.action}
            >
              <Icon icon={control.icon} width={18} />
            </button>
          ))}
          <label
            className="flex cursor-pointer items-center gap-1 rounded px-2 text-xs hover:bg-default-200"
            title="Text color"
          >
            <Icon icon="mdi:format-color-text" width={18} />
            <input
              aria-label="Text color"
              className="h-7 w-7 cursor-pointer border-0 bg-transparent"
              type="color"
              value={editor.getAttributes("textStyle").color || "#000000"}
              onChange={(event) =>
                editor.chain().focus().setColor(event.target.value).run()
              }
            />
          </label>
          <button
            aria-label="Clear formatting"
            className="rounded p-2 hover:bg-default-200"
            title="Clear formatting"
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() =>
              editor.chain().focus().unsetAllMarks().clearNodes().run()
            }
          >
            <Icon icon="mdi:format-clear" width={18} />
          </button>
        </div>
        <EditorContent editor={editor} />
      </div>
      {error && (
        <p className="mt-1 text-xs text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
