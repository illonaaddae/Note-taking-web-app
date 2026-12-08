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

/**
 * Sanitize rich-text HTML with DOMPurify before inserting it into the DOM.
 * Falls back to escaping if DOMPurify failed to load.
 * @param {string} html
 * @returns {string}
 */
export function sanitizeHtml(html) {
  const purify = window.DOMPurify;
  if (!purify || typeof purify.sanitize !== "function") {
    return escapeHtml(html);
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
