import { parseTags, type DetailView, type MarkdownDocument, type NoteItem } from "@x21labs/beam-plugin-sdk";

export interface Draft {
  id?: string;
  revision?: string;
  title: string;
  extension: string;
  body: string;
  header: string;
  folder: string;
  tags: string;
  modified?: number;
}
const filename = (path: string) => path.split(/[\\/]/).pop()!;
export const folder = (path: string) => path.slice(0, Math.max(0, path.length - filename(path).length - 1));
export const stem = (path: string) => filename(path).replace(/\.(md|markdown)$/i, "");
export const groupName = (path: string) => path.replaceAll("\\", "/") || "Ungrouped";
export const tagValue = (tags: string[]) => tags.length ? tags.join(",") + "," : "";
export const invalid = (name: string) => !name.trim() || /^\.|\.$|[\\/:*?"<>|\x00-\x1f]/.test(name.trim());

export function fromFile(item: NoteItem, doc: MarkdownDocument): Draft {
  const title = stem(item.path);
  return {
    id: item.id, title, extension: filename(item.path).slice(title.length), folder: folder(item.path),
    modified: item.modified, ...doc, tags: tagValue(doc.tags),
  };
}
export function detail(d: Draft): DetailView {
  const tags = parseTags(d.tags);
  return {
    kind: "detail", title: d.title || "Preview", body: d.body, bodyFormat: "markdown",
    metadataStyle: "inline",
    metadata: [
      { label: "Group", value: groupName(d.folder) },
      ...(d.modified ? [{ label: "Modified", value: new Date(d.modified).toLocaleDateString() }] : []),
      ...(tags.length ? [{ label: "Tags", value: tags.map(tag => "#" + tag).join("  "), color: "blue" as const }] : []),
    ],
    status: d.body ? undefined : { kind: "empty", message: "Empty note" },
  };
}
