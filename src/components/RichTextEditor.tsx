import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Image from "@tiptap/extension-image";
import { Table, TableRow, TableHeader, TableCell } from "@tiptap/extension-table";
import DOMPurify from "dompurify";
import { Icon } from "@iconify/react";
import { uploadCaseStudyImage } from "@/api/caseStudies.api";

const richTextClass =
  "[&_p]:my-3 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_a]:text-primary [&_a]:underline [&_img]:max-w-full [&_table]:my-3 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-default-300 [&_td]:p-2 [&_th]:border [&_th]:border-default-300 [&_th]:bg-default-100 [&_th]:p-2";

export function asHtml(value: string) {
  if (
    /<\/?(?:p|div|br|strong|b|em|i|u|s|ul|ol|li|span|h[1-6]|a|img|table|thead|tbody|tr|th|td)(?:\s|>|\/)/i.test(
      value,
    )
  )
    return DOMPurify.sanitize(value);
  const element = document.createElement("div");
  element.textContent = value;
  return element.innerHTML.split(/\r?\n/).map((line) => `<p>${line || "<br>"}</p>`).join("");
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
  onUploadingChange?: (uploading: boolean) => void;
}

export default function RichTextEditor({
  label,
  value,
  onChange,
  error,
  onUploadingChange,
}: Props) {
  const [imagePanelOpen, setImagePanelOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewError, setPreviewError] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState("");
  const localPreviewRef = useRef<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [sourceMode, setSourceMode] = useState(false);
  const [source, setSource] = useState("");
  const editor = useEditor({
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({ link: { openOnClick: false } }),
      Image,
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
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
    if (editor && !sourceMode && value !== editor.getHTML() && !(editor.isEmpty && !value)) {
      editor.commands.setContent(asHtml(value), { emitUpdate: false });
    }
  }, [editor, value, sourceMode]);

  useEffect(() => () => {
    if (localPreviewRef.current) URL.revokeObjectURL(localPreviewRef.current);
  }, []);

  if (!editor) return null;

  const showPreview = (url: string, local = false) => {
    if (localPreviewRef.current) URL.revokeObjectURL(localPreviewRef.current);
    localPreviewRef.current = local ? url : null;
    setPreviewError(false);
    setPreviewUrl(url);
  };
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
    {
      label: "Insert or edit link",
      icon: "mdi:link-variant",
      active: editor.isActive("link"),
      action: () => {
        const url = window.prompt("Link URL (https://, http:// or mailto:)", editor.getAttributes("link").href || "https://");
        if (url === null) return;
        if (!url.trim()) {
          editor.chain().focus().extendMarkRange("link").unsetLink().run();
        } else if (/^(https?:\/\/|mailto:)/i.test(url.trim())) {
          if (editor.state.selection.empty && !editor.isActive("link")) {
            editor.chain().focus().insertContent({ type: "text", text: url.trim(), marks: [{ type: "link", attrs: { href: url.trim() } }] }).run();
          } else {
            editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
          }
        } else window.alert("Enter a valid http, https, or mailto URL.");
      },
    },
    {
      label: "Insert image",
      icon: "mdi:image-plus",
      active: imagePanelOpen,
      action: () => {
        setUploadError("");
        setImagePanelOpen((open) => !open);
      },
    },
    {
      label: "Insert table",
      icon: "mdi:table-plus",
      active: false,
      action: () => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
    },
    ...(editor.isActive("table") ? [
      { label: "Add row", icon: "mdi:table-row-plus-after", active: false, action: () => editor.chain().focus().addRowAfter().run() },
      { label: "Delete row", icon: "mdi:table-row-remove", active: false, action: () => editor.chain().focus().deleteRow().run() },
      { label: "Add column", icon: "mdi:table-column-plus-after", active: false, action: () => editor.chain().focus().addColumnAfter().run() },
      { label: "Delete column", icon: "mdi:table-column-remove", active: false, action: () => editor.chain().focus().deleteColumn().run() },
      { label: "Delete table", icon: "mdi:table-remove", active: false, action: () => editor.chain().focus().deleteTable().run() },
    ] : []),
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
          {!sourceMode && controls.map((control) => (
            <button
              key={control.label}
              aria-label={control.label}
              aria-pressed={control.active}
              disabled={uploading}
              className={`rounded p-2 hover:bg-default-200 ${control.active ? "bg-default-300" : ""}`}
              title={control.label}
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={control.action}
            >
              <Icon icon={control.icon} width={18} />
            </button>
          ))}
          {!sourceMode && <label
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
          </label>}
          {!sourceMode && <button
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
          </button>}
          <button
            aria-label={sourceMode ? "Show visual editor" : "Edit HTML source"}
            aria-pressed={sourceMode}
            disabled={uploading}
            className={`rounded p-2 hover:bg-default-200 ${sourceMode ? "bg-default-300" : ""}`}
            title={sourceMode ? "Show visual editor" : "Edit HTML source"}
            type="button"
            onClick={() => {
              if (sourceMode) {
                const html = DOMPurify.sanitize(source);
                editor.commands.setContent(html, { emitUpdate: false });
                onChange(editor.isEmpty ? "" : editor.getHTML());
                setSourceMode(false);
              } else {
                setSource(editor.getHTML());
                setSourceMode(true);
              }
            }}
          >
            <Icon icon="mdi:code-tags" width={18} />
          </button>
        </div>
        {imagePanelOpen && !sourceMode && (
          <div className="flex flex-wrap items-start gap-4 border-b border-default-200 bg-default-100 p-3" role="group" aria-label="Insert image">
            <div className="min-w-0 flex-1 text-sm">
              <label className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border border-default-300 bg-default-50 px-3 py-2 font-medium text-foreground hover:bg-default-200 ${uploading ? "pointer-events-none opacity-50" : ""}`}>
                <Icon icon="mdi:upload" width={18} />
                Choose from gallery
                <input
                aria-label="Choose an image from gallery"
                className="sr-only"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                disabled={uploading}
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (!file) return;
                  setSelectedFileName(file.name);
                  if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type) || file.size > 5 * 1024 * 1024) {
                    setUploadError("Choose a JPEG, PNG, WebP or GIF image up to 5 MB.");
                    return;
                  }
                  setUploadError("");
                  showPreview(URL.createObjectURL(file), true);
                  setUploading(true);
                  onUploadingChange?.(true);
                  try {
                    const url = await uploadCaseStudyImage(file);
                    if (!editor.isDestroyed) editor.commands.setImage({ src: url, alt: file.name });
                    showPreview(url);
                  } catch {
                    setUploadError("Image upload failed. Please try again.");
                  } finally {
                    setUploading(false);
                    onUploadingChange?.(false);
                  }
                }}
                />
              </label>
              {selectedFileName && <span className="ml-2 break-all text-default-600">{selectedFileName}</span>}
              <span className="mt-1 block text-xs text-default-500">JPEG, PNG, WebP or GIF, up to 5 MB. Upload starts when you choose a file.</span>
              {uploading && <p className="mt-1 text-xs text-default-500" role="status">Uploading image...</p>}
              {uploadError && <p className="mt-1 text-xs text-danger" role="alert">{uploadError}</p>}
            </div>
            {previewUrl && (
              <div className="w-20 shrink-0">
                <p className="mb-1 text-xs text-default-500">Preview</p>
                {previewError ? <p className="text-xs text-danger">Unable to load image preview.</p> : (
                  <img src={previewUrl} alt="Selected image preview" className="h-16 w-20 rounded-lg border border-default-200 object-contain" onError={() => setPreviewError(true)} />
                )}
              </div>
            )}
          </div>
        )}
        {sourceMode ? (
          <textarea
            aria-label={`${label} HTML source`}
            className="min-h-40 w-full bg-transparent p-3 font-mono text-sm outline-none"
            value={source}
            onChange={(event) => {
              setSource(event.target.value);
              onChange(DOMPurify.sanitize(event.target.value));
            }}
          />
        ) : <EditorContent editor={editor} />}
      </div>
      {error && (
        <p className="mt-1 text-xs text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
