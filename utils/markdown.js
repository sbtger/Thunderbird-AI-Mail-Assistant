/**
 * Simple Markdown Parser
 * Supports: headers, bold, italic, code blocks, inline code, lists, links
 */

function parseMarkdown(text) {
  if (!text) return '';

  let html = text;

  // Escape HTML entities first (but preserve existing HTML from previous parsing)
  html = html
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Code blocks (```code```) - must be processed before other rules
  html = html.replace(/```(\w*)\n?([\s\S]*?)```/g, (match, lang, code) => {
    const langClass = lang ? ` class="language-${lang}"` : '';
    return `<pre><code${langClass}>${code.trim()}</code></pre>`;
  });

  // Inline code (`code`)
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Headers (###, ##, #)
  html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');

  // Bold (**text** or __text__)
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/__(.+?)__/g, '<strong>$1</strong>');

  // Italic (*text* or _text_)
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
  html = html.replace(/_(.+?)_/g, '<em>$1</em>');

  // Unordered lists (- item or * item)
  html = html.replace(/^- (.+)$/gm, '<li>$1</li>');
  html = html.replace(/^\* (.+)$/gm, '<li>$1</li>');

  // Ordered lists (1. item)
  html = html.replace(/^\d+\. (.+)$/gm, '<li>$1</li>');

  // Wrap consecutive <li> tags in <ul>
  html = html.replace(/(<li>.*<\/li>\n?)+/g, (match) => {
    return `<ul>${match}</ul>`;
  });

  // Links [text](url)
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank">$1</a>');

  // Horizontal rules (---)
  html = html.replace(/^---$/gm, '<hr>');

  // Line breaks - convert double newline to paragraph
  // First, handle paragraphs (text separated by blank lines)
  const lines = html.split('\n\n');
  html = lines.map(line => {
    // Don't wrap if it already starts with a block element
    if (line.match(/^<(h[1-6]|ul|ol|li|pre|blockquote|hr|p)/)) {
      return line;
    }
    // Don't wrap empty lines
    if (line.trim() === '') {
      return '';
    }
    // Wrap in paragraph
    return `<p>${line.replace(/\n/g, '<br>')}</p>`;
  }).join('\n');

  // Single line breaks within text
  // Already handled above with <br>

  return html;
}

// Export for use
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { parseMarkdown };
}
