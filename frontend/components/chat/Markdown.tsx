"use client";

import { memo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { normalizeCitations } from "@/lib/utils";

/** Turns [1] into a link we render as a clickable citation chip. Skips Markdown links like [text](url). */
function linkCitations(text: string) {
  return normalizeCitations(text).replace(/\[(\d{1,2})\](?!\()/g, "[$1](#cite-$1)");
}

export const Markdown = memo(function Markdown({
  content,
  onCite,
}: {
  content: string;
  onCite?: (n: number) => void;
}) {
  return (
    <div className="prose-chat text-[0.95rem]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a({ href, children }) {
            if (href?.startsWith("#cite-")) {
              const n = Number(href.slice(6));
              return (
                <button
                  type="button"
                  onClick={() => onCite?.(n)}
                  className="cite mx-0.5 inline-flex h-5 min-w-5 -translate-y-px items-center justify-center rounded-md bg-primary-soft px-1 align-middle text-[11px] font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-fg"
                  aria-label={`Show source ${n}`}
                >
                  {n}
                </button>
              );
            }
            return (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            );
          },
        }}
      >
        {linkCitations(content)}
      </ReactMarkdown>
    </div>
  );
});
