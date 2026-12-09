// A deliberately small Markdown renderer.
//
// The rest of this site has no dependencies, and post bodies only ever need
// headings, emphasis, links, lists, quotes, code and rules. Pulling in a
// library for that would be the largest thing on the page.
//
// Everything is escaped before any markup is added, so post text can never
// inject HTML.

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inline(text) {
  let out = escapeHtml(text);

  // Pull code spans out first, so their contents are not treated as emphasis.
  const codes = [];
  out = out.replace(/`([^`]+)`/g, (_, code) => {
    codes.push(code);
    return `@@CODE${codes.length - 1}@@`;
  });

  out = out
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
    .replace(/(^|\s)_([^_]+)_/g, '$1<em>$2</em>');

  // [label](url). Only http, https, mailto and in-site addresses are allowed.
  // A leading "//" is excluded on purpose: it looks internal but browsers
  // resolve it to another host.
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label, href) => {
    if (!/^(https?:\/\/|mailto:|#|\/(?!\/))/i.test(href)) return label;
    const external = /^https?:/i.test(href);
    const attrs = external ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${href}"${attrs}>${label}</a>`;
  });

  return out.replace(/@@CODE(\d+)@@/g,
    (_, index) => `<code>${escapeHtml(codes[Number(index)])}</code>`);
}

export function render(markdown) {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const html = [];
  let listType = null;
  let paragraph = [];
  let quote = [];

  const flushParagraph = () => {
    if (paragraph.length) {
      html.push(`<p>${inline(paragraph.join(' '))}</p>`);
      paragraph = [];
    }
  };
  const flushList = () => {
    if (listType) {
      html.push(`</${listType}>`);
      listType = null;
    }
  };
  const flushQuote = () => {
    if (quote.length) {
      html.push(`<blockquote>${inline(quote.join(' '))}</blockquote>`);
      quote = [];
    }
  };
  const flushAll = () => { flushParagraph(); flushList(); flushQuote(); };

  for (const raw of lines) {
    const line = raw.trimEnd();

    if (!line.trim()) { flushAll(); continue; }

    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      flushAll();
      // The post title is the page's h1, so a body "#" starts at h2.
      const level = Math.min(6, heading[1].length + 1);
      html.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }

    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      flushAll();
      html.push('<hr>');
      continue;
    }

    const quoted = line.match(/^>\s?(.*)$/);
    if (quoted) {
      flushParagraph();
      flushList();
      quote.push(quoted[1]);
      continue;
    }
    flushQuote();

    const bullet = line.match(/^\s*[-*+]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (bullet || numbered) {
      flushParagraph();
      const wanted = bullet ? 'ul' : 'ol';
      if (listType !== wanted) {
        flushList();
        html.push(`<${wanted}>`);
        listType = wanted;
      }
      html.push(`<li>${inline((bullet || numbered)[1])}</li>`);
      continue;
    }
    flushList();

    paragraph.push(line.trim());
  }

  flushAll();
  return html.join('\n');
}

/**
 * Whether a body is verse: several lines, nearly all of them short, and none
 * that runs on the way a paragraph does.
 */
export function isVerse(markdown) {
  const lines = String(markdown || '').split('\n')
    .map((line) => line.trim()).filter(Boolean);
  if (lines.length < 4) return false;
  const total = lines.reduce((sum, line) => sum + line.length, 0);
  const short = lines.filter((line) => line.length <= 60).length;
  return total / lines.length <= 48 && short / lines.length >= 0.8
    && lines.every((line) => line.length <= 120);
}

/**
 * The opening of a body as plain text, for a preview: the markup is dropped
 * and it is cut at a word once it passes `limit` characters. Prose is joined
 * into one run; verse keeps its line breaks, since they are the poem. Set as
 * text, never as HTML.
 */
export function plain(markdown, limit = 480) {
  const source = String(markdown || '').replace(/\r\n/g, '\n');
  const text = source
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !/^(-{3,}|\*{3,})$/.test(line))
    .map((line) => line
      .replace(/^#{1,4}\s+/, '')
      .replace(/^>\s?/, '')
      .replace(/^[-*+]\s+/, '')
      .replace(/\s+/g, ' '))
    .join(isVerse(source) ? '\n' : ' ')
    .replace(/!?\[([^\]]*)\]\([^)\s]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1$2')
    .replace(/(^|\s)_([^_]+)_/g, '$1$2')
    .trim();
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit);
  const space = Math.max(cut.lastIndexOf(' '), cut.lastIndexOf('\n'));
  return `${space > 0 ? cut.slice(0, space) : cut}…`;
}
