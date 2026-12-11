import React from 'react';

interface OraMarkdownProps {
  content: string;
}

function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  );
}

/**
 * Renders inline Markdown tokens (**bold**, *italic*, `code`, [label](url)) safely
 * using React elements only — never uses dangerouslySetInnerHTML.
 */
function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex =
    /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|\*[^*\s][^*]*\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key} className="font-semibold text-[#172B3A]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="rounded bg-[#F5F4EF] px-1.5 py-0.5 font-mono text-[12px] text-[#172B3A]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch && isSafeUrl(linkMatch[2])) {
        const external = linkMatch[2].startsWith('http');
        nodes.push(
          <a
            key={key}
            href={linkMatch[2]}
            target={external ? '_blank' : undefined}
            rel={external ? 'noopener noreferrer' : undefined}
            className="font-medium text-[#55796F] underline decoration-[#55796F]/40 underline-offset-2 hover:text-[#172B3A]"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

export function OraMarkdown({ content }: OraMarkdownProps) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trimEnd();

    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Headings
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(line.trim());
    if (headingMatch) {
      blocks.push(
        <p
          key={`h-${i}`}
          className="mt-2 first:mt-0 text-[13px] font-semibold tracking-tight text-[#172B3A]"
        >
          {renderInline(headingMatch[2], `h-${i}`)}
        </p>
      );
      i += 1;
      continue;
    }

    // Unordered list
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      const start = i;
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, '').trim());
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${start}`} className="my-1.5 space-y-1 pl-4 list-disc marker:text-[#55796F]">
          {items.map((item, idx) => (
            <li key={`uli-${start}-${idx}`} className="text-[13px] leading-relaxed text-[#262B2D]">
              {renderInline(item, `uli-${start}-${idx}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      const start = i;
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, '').trim());
        i += 1;
      }
      blocks.push(
        <ol
          key={`ol-${start}`}
          className="my-1.5 space-y-1 pl-4 list-decimal marker:font-medium marker:text-[#55796F]"
        >
          {items.map((item, idx) => (
            <li key={`oli-${start}-${idx}`} className="text-[13px] leading-relaxed text-[#262B2D]">
              {renderInline(item, `oli-${start}-${idx}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Regular paragraph (group contiguous non-list lines)
    const paraLines: string[] = [];
    const start = i;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,3})\s+/.test(lines[i].trim()) &&
      !/^\s*[-*•]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push(
      <p key={`p-${start}`} className="my-1.5 first:mt-0 last:mb-0 text-[13px] leading-relaxed text-[#262B2D]">
        {renderInline(paraLines.join(' '), `p-${start}`)}
      </p>
    );
  }

  return <div className="ora-markdown space-y-1">{blocks}</div>;
}
