"use client";

import { ArrowUp, Square } from "lucide-react";
import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface ComposerHandle {
  focus: () => void;
  setValue: (v: string) => void;
}

export const Composer = forwardRef<
  ComposerHandle,
  { onSend: (text: string) => void; onStop: () => void; streaming: boolean; placeholder?: string }
>(function Composer({ onSend, onStop, streaming, placeholder }, ref) {
  const [value, setValue] = useState("");
  const taRef = useRef<HTMLTextAreaElement>(null);

  useImperativeHandle(ref, () => ({
    focus: () => taRef.current?.focus(),
    setValue: (v: string) => {
      setValue(v);
      taRef.current?.focus();
    },
  }));

  useLayoutEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 200)}px`;
  }, [value]);

  function submit() {
    const text = value.trim();
    if (!text || streaming) return;
    onSend(text);
    setValue("");
  }

  return (
    <div className="rounded-2xl border border-border bg-surface shadow-sm transition-shadow focus-within:border-primary/50 focus-within:ring-4 focus-within:ring-primary/10">
      <div className="flex items-end gap-2 p-2.5">
        <textarea
          ref={taRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          rows={1}
          maxLength={4000}
          placeholder={placeholder ?? "Ask anything about your documents…"}
          aria-label="Message"
          className="max-h-[200px] min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-[0.95rem] placeholder:text-muted/70 focus:outline-none"
        />
        {streaming ? (
          <button
            onClick={onStop}
            className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-fg text-bg transition-opacity hover:opacity-80"
            aria-label="Stop generating"
            title="Stop generating"
          >
            <Square className="size-3.5 fill-current" />
          </button>
        ) : (
          <button
            onClick={submit}
            disabled={!value.trim()}
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-fg transition-all hover:bg-primary-hover",
              "disabled:bg-surface-2 disabled:text-muted",
            )}
            aria-label="Send message"
            title="Send (Enter)"
          >
            <ArrowUp className="size-5" />
          </button>
        )}
      </div>
    </div>
  );
});
