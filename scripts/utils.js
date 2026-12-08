/**
 * Utils Module
 * Shared utility functions across the app
 */

/**
 * DOM Helper - Get element by selector type
 * @param {string} selectorName - The ID, class name, or tag name
 * @param {string} type - "id", "class", or "tag"
 * @returns {HTMLElement|HTMLCollection|null}
 */
export function getDocument(selectorName, type) {
  switch (type) {
    case "id":
      return document.getElementById(selectorName);
    case "class":
      return document.getElementsByClassName(selectorName);
    case "tag":
      return document.getElementsByTagName(selectorName);
    case "query":
      return document.querySelector(selectorName);
    case "queryAll":
      return document.querySelectorAll(selectorName);
    default:
      return null;
  }
}

const HTML_ESCAPES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/**
 * Escape a value for safe use in HTML text or quoted attributes
 * @param {*} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

const FALLBACK_ALLOWED_TAGS = new Set([
  "B", "STRONG", "I", "EM", "U", "BR", "P", "DIV", "SPAN", "UL", "OL", "LI",
]);

const FALLBACK_DROPPED_TAGS = new Set(["SCRIPT", "STYLE", "TEMPLATE", "NOSCRIPT"]);

function copyAllowedNodes(source, target) {
  source.childNodes.forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      target.appendChild(document.createTextNode(node.textContent));
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      if (FALLBACK_ALLOWED_TAGS.has(node.tagName)) {
        const el = document.createElement(node.tagName.toLowerCase());
        copyAllowedNodes(node, el);
        target.appendChild(el);
      } else if (!FALLBACK_DROPPED_TAGS.has(node.tagName)) {
        copyAllowedNodes(node, target);
      }
    }
  });
}

/**
 * Keep only basic formatting tags (no attributes) from an inert parse.
 * Used when DOMPurify failed to load, so formatting is not lost on save.
 * @param {string} html
 * @returns {string}
 */
function fallbackSanitizeHtml(html) {
  const parsed = new DOMParser().parseFromString(String(html ?? ""), "text/html");
  const container = document.createElement("div");
  copyAllowedNodes(parsed.body, container);
  return container.innerHTML;
}

/**
 * Sanitize rich-text HTML with DOMPurify before inserting it into the DOM.
 * @param {string} html
 * @returns {string}
 */
export function sanitizeHtml(html) {
  const purify = window.DOMPurify;
  if (!purify || typeof purify.sanitize !== "function") {
    return fallbackSanitizeHtml(html);
  }
  return purify.sanitize(String(html ?? ""));
}

/**
 * Escape a value for use inside a CSS attribute selector
 * @param {*} value
 * @returns {string}
 */
export function cssEscape(value) {
  return window.CSS?.escape
    ? window.CSS.escape(String(value ?? ""))
    : String(value ?? "").replace(/["\\]/g, "\\$&");
}
