import sanitizeHtml from "sanitize-html";

const ALLOWED_TAGS = [
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "sub",
  "sup",
  "ul",
  "ol",
  "li",
  "blockquote",
  "code",
  "pre",
  "img",
  "span",
];

export function sanitizeQuestionHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      img: ["src", "alt", "width", "height"],
      span: ["class"],
      code: ["class"],
    },
    allowedSchemes: ["http", "https"],
    allowedSchemesByTag: {
      img: ["http", "https", "data"],
    },
    disallowedTagsMode: "recursiveEscape",
  });
}

/**
 * Sanitize choice content while preserving literal HTML/code snippets like `<script>`, `<a>`, `<b>`, `<h1>`
 * by escaping `<` and `>` outside of safe `<img ...>` tags.
 */
export function sanitizeChoiceContent(raw: string): string {
  const parts = raw.split(/(<img\b[^>]*>)/gi);
  return parts
    .map((part) => {
      if (/^<img\b/i.test(part)) {
        return sanitizeQuestionHtml(part);
      }
      return part.replace(/</g, "&lt;").replace(/>/g, "&gt;");
    })
    .join("");
}
