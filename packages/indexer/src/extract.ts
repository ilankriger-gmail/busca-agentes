import { parse } from "node-html-parser";

export interface ExtractedPage {
  url: string;
  title: string;
  description: string;
  text: string;
  markdown: string;
}

const DROP_TAGS = new Set([
  "script",
  "style",
  "noscript",
  "svg",
  "canvas",
  "iframe",
  "nav",
  "footer",
  "header",
  "form",
  "button",
]);

export function extractPage(url: string, html: string): ExtractedPage {
  const root = parse(html, { comment: false });

  for (const node of root.querySelectorAll("*")) {
    if (DROP_TAGS.has(node.tagName.toLowerCase())) {
      node.remove();
    }
  }

  const title =
    root.querySelector("title")?.text.trim() ||
    root.querySelector("h1")?.text.trim() ||
    url;

  const description =
    root
      .querySelector('meta[name="description"]')
      ?.getAttribute("content")
      ?.trim() ?? "";

  const main =
    root.querySelector("main") ||
    root.querySelector("article") ||
    root.querySelector("body") ||
    root;

  const markdown = htmlToMarkdown(main, title, description)
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  const text = markdown.replace(/[#*_`]/g, " ").replace(/\s+/g, " ").trim();

  return { url, title, description, text, markdown };
}

function htmlToMarkdown(
  node: { childNodes: Array<unknown>; text: string; tagName?: string },
  title: string,
  description: string,
): string {
  const body = walk(node as never).trim();
  const lines: string[] = [];
  if (!body.startsWith(`# ${title}`)) {
    lines.push(`# ${title}`);
  }
  if (description && !body.includes(description)) {
    lines.push("", description);
  }
  if (body) lines.push("", body);
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function walk(node: {
  nodeType?: number;
  rawTagName?: string;
  tagName?: string;
  text?: string;
  childNodes?: Array<unknown>;
  getAttribute?: (name: string) => string | undefined;
}): string {
  if (!node) return "";
  if (node.nodeType === 3) {
    return (node.text ?? "").replace(/\s+/g, " ");
  }
  const tag = (node.rawTagName || node.tagName || "").toLowerCase();
  const children = (node.childNodes ?? [])
    .map((child) => walk(child as never))
    .join("");

  switch (tag) {
    case "h1":
      return `\n# ${children.trim()}\n`;
    case "h2":
      return `\n## ${children.trim()}\n`;
    case "h3":
      return `\n### ${children.trim()}\n`;
    case "p":
    case "div":
    case "section":
      return `\n\n${children.trim()}\n`;
    case "li":
      return `\n- ${children.trim()}`;
    case "br":
      return "\n";
    case "a": {
      const href = node.getAttribute?.("href");
      return href ? `[${children.trim()}](${href})` : children;
    }
    case "strong":
    case "b":
      return `**${children.trim()}**`;
    case "em":
    case "i":
      return `*${children.trim()}*`;
    case "code":
      return `\`${children.trim()}\``;
    default:
      return children;
  }
}
