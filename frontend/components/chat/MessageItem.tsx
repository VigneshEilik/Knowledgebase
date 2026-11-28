"use client";

import { Check, CircleAlert, Copy, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Logo } from "@/components/ui/misc";
import type { Message, Source } from "@/lib/api";
import { normalizeCitations } from "@/lib/utils";
import { FileIcon } from "./FileIcon";
import { Markdown } from "./Markdown";

export interface UIMessage extends Message {
  streaming?: boolean;
  error?: string;
}

export function MessageItem({
  message,
  onOpenSources,
  onRetry,
}: {
  message: UIMessage;
  onOpenSources: (sources: Source[], active?: number) => void;
  onRetry?: () => void;
}) {
  const [copied, setCopied] = useState(false);

  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-[0.95rem] whitespace-pre-wrap text-primary-fg shadow-sm">
          {message.content}
        </div>
      </div>
    );
  }

  const waiting = message.streaming && !message.content;

  return (
    <div className="group flex gap-3">
      <div className="mt-0.5 hidden sm:block">
        <Logo showName={false} className="[&>span]:size-7" />
      </div>
      <div className="min-w-0 flex-1">
        {waiting ? (
          <div className="flex h-7 items-center gap-1 text-muted" aria-label="Thinking">
            <span className="typing-dot size-2 rounded-full bg-current" />
            <span className="typing-dot size-2 rounded-full bg-current" />
            <span className="typing-dot size-2 rounded-full bg-current" />
            <span className="ml-2 text-sm">Searching your documents…</span>
          </div>
        ) : (
          message.content && (
            <Markdown content={message.content} onCite={(n) => onOpenSources(message.sources, n)} />
          )
        )}

        {message.error && (
          <div className="mt-2 flex flex-wrap items-center gap-3 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger">
            <CircleAlert className="size-4 shrink-0" />
            <span className="flex-1">{message.error}</span>
            {onRetry && (
              <button onClick={onRetry} className="inline-flex items-center gap-1 font-medium hover:underline">
                <RotateCcw className="size-3.5" /> Retry
              </button>
            )}
          </div>
        )}

        {!message.streaming && message.sources.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {message.sources.map((s) => (
              <button
                key={s.n}
                onClick={() => onOpenSources(message.sources, s.n)}
                className="inline-flex max-w-full items-center gap-2 rounded-lg border border-border bg-surface py-1 pr-2.5 pl-1 text-xs transition-colors hover:border-primary/40 hover:bg-primary-soft/40"
                title={`${s.filename} — ${s.location}`}
              >
                <FileIcon filename={s.filename} className="size-6 rounded-md [&>svg]:size-3.5" />
                <span className="font-semibold text-primary">{s.n}</span>
                <span className="max-w-[180px] truncate">{s.filename}</span>
                {s.location && s.location !== "document" && <span className="text-muted">· {s.location}</span>}
              </button>
            ))}
          </div>
        )}

        {!message.streaming && message.content && (
          <div className="mt-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 max-sm:opacity-100">
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(normalizeCitations(message.content));
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                } catch {
                  /* clipboard unavailable */
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted hover:bg-surface-2 hover:text-fg"
            >
              {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
