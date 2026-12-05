import katex from "katex";
import type { ReactNode } from "react";

/** Renders NEXORA content markup: paragraphs, "- " lists, **bold**, $maths$ (KaTeX), \\$ for a literal dollar. */
export function RichText({ body, className = "" }: { body: string; className?: string }) {
  const blocks = body.trim().split(/\n\s*\n/);
  return (
    <div className={`prose-nexora ${className}`}>
      {blocks.map((block, i) => {
        const lines = block.split("\n");
        if (lines.every((l) => l.trim().startsWith("- "))) {
          return (
            <ul key={i}>
              {lines.map((l, j) => (
                <li key={j}>{inline(l.trim().slice(2))}</li>
              ))}
            </ul>
          );
        }
        return <p key={i}>{inline(lines.join(" "))}</p>;
      })}
    </div>
  );
}

export function InlineText({ text }: { text: string }) {
  return <>{inline(text)}</>;
}

const DOLLAR = "\u0001";
/** "\\$" in content is a literal dollar sign (currency), not the start of maths. */
const restore = (s: string) => s.replaceAll(DOLLAR, "$");

function inline(raw: string): ReactNode[] {
  const text = raw.replace(/\\\$/g, DOLLAR);
  const out: ReactNode[] = [];
  const re = /\$([^$]+)\$|\*\*([^*]+)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(restore(text.slice(last, m.index)));
    if (m[1] !== undefined) {
      const html = katex.renderToString(m[1], { throwOnError: false, output: "html" });
      out.push(<span key={k++} dangerouslySetInnerHTML={{ __html: html }} />);
    } else {
      out.push(<strong key={k++}>{inline(m[2])}</strong>);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(restore(text.slice(last)));
  return out;
}
