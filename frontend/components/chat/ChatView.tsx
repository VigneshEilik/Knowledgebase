"use client";

import { FileUp, Sparkles } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Spinner } from "@/components/ui/misc";
import { api, streamChat, type Source } from "@/lib/api";
import { useToast } from "@/lib/toast";
import { useWorkspace } from "@/lib/workspace";
import { Composer, type ComposerHandle } from "./Composer";
import { MessageItem, type UIMessage } from "./MessageItem";
import { SourcesPanel } from "./SourcesPanel";

const SUGGESTIONS = [
  "Summarize the key points of our leave policy",
  "What are the rules for travel reimbursement?",
  "List the important deadlines mentioned in the documents",
  "What does the handbook say about working from home?",
];

let tempId = 0;
const nextTempId = () => `tmp-${++tempId}`;

export default function ChatView({ conversationId }: { conversationId?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const { workspace, reloadConversations } = useWorkspace();

  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [convId, setConvId] = useState<string | null>(conversationId ?? null);
  const [loadingHistory, setLoadingHistory] = useState(!!conversationId);
  const [streaming, setStreaming] = useState(false);
  const [panel, setPanel] = useState<{ sources: Source[]; active?: number } | null>(null);
  const [docCount, setDocCount] = useState<number | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<ComposerHandle>(null);
  const stickToBottom = useRef(true);

  // Load an existing conversation
  useEffect(() => {
    if (!conversationId) return;
    let cancelled = false;
    api
      .conversation(conversationId)
      .then((d) => !cancelled && setMessages(d.messages))
      .catch((e) => {
        if (cancelled) return;
        toast.error(e.status === 404 ? "That conversation no longer exists." : e.message);
        router.replace("/chat");
      })
      .finally(() => !cancelled && setLoadingHistory(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  // "New chat" clicked while this view created a conversation in place -> reset
  useEffect(() => {
    if (!conversationId && pathname === "/chat" && convId) {
      abortRef.current?.abort();
      setMessages([]);
      setConvId(null);
      setStreaming(false);
      composerRef.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Document count for the empty state
  useEffect(() => {
    if (conversationId) return;
    api
      .documents()
      .then((docs) => setDocCount(docs.filter((d) => d.status === "ready").length))
      .catch(() => setDocCount(null));
  }, [conversationId, workspace?.id]);

  // Auto-scroll while the user is at the bottom
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const updateLast = (patch: (m: UIMessage) => UIMessage) =>
    setMessages((ms) => (ms.length ? [...ms.slice(0, -1), patch(ms[ms.length - 1])] : ms));

  const send = useCallback(
    async (question: string) => {
      stickToBottom.current = true;
      setMessages((ms) => [
        ...ms,
        { id: nextTempId(), role: "user", content: question, sources: [] },
        { id: nextTempId(), role: "assistant", content: "", sources: [], streaming: true },
      ]);
      setStreaming(true);
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      let createdId: string | null = null;

      await streamChat(
        { question, conversation_id: convId },
        {
          onMeta: (d) => {
            if (!convId) {
              createdId = d.conversation_id;
              setConvId(d.conversation_id);
              window.history.replaceState(null, "", `/chat/${d.conversation_id}`);
              reloadConversations();
            }
          },
          onDelta: (text) => updateLast((m) => ({ ...m, content: m.content + text })),
          onDone: (d) =>
            updateLast((m) => ({ ...m, id: d.message_id, content: d.answer, sources: d.sources, streaming: false })),
          onError: (msg) => updateLast((m) => ({ ...m, streaming: false, error: msg })),
        },
        ctrl.signal,
      );

      updateLast((m) => (m.streaming ? { ...m, streaming: false, content: m.content || "_Stopped._" } : m));
      setStreaming(false);
      if (!createdId) reloadConversations();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [convId, reloadConversations],
  );

  const retry = useCallback(() => {
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    setMessages((ms) => ms.slice(0, -2));
    send(lastUser.content);
  }, [messages, send]);

  const empty = !loadingHistory && messages.length === 0;

  return (
    <div className="flex h-full flex-col">
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto"
        onScroll={(e) => {
          const el = e.currentTarget;
          stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
      >
        {loadingHistory ? (
          <div className="flex h-full items-center justify-center">
            <Spinner className="size-6" />
          </div>
        ) : empty ? (
          <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center px-4 py-10 sm:px-6">
            <div className="text-center">
              <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/20">
                <Sparkles className="size-6" />
              </span>
              <h1 className="mt-5 text-2xl font-semibold tracking-tight sm:text-3xl">How can I help you today?</h1>
              <p className="mt-2 text-sm text-muted">
                Ask about the documents in <span className="font-medium text-fg">{workspace?.name}</span>. Every answer
                comes with its sources.
              </p>
            </div>

            {docCount === 0 && (
              <Link
                href="/documents"
                className="mx-auto mt-8 flex w-full max-w-lg items-center gap-4 rounded-2xl border border-dashed border-primary/40 bg-primary-soft/40 p-4 transition-colors hover:bg-primary-soft"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-fg">
                  <FileUp className="size-5" />
                </span>
                <span>
                  <span className="block text-sm font-medium">Upload your first documents</span>
                  <span className="block text-xs text-muted">PDF, Word or Excel — then come back and ask away.</span>
                </span>
              </Link>
            )}

            <div className="mt-8 grid gap-2.5 sm:grid-cols-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="rounded-xl border border-border bg-surface px-4 py-3 text-left text-sm text-muted shadow-sm transition-colors hover:border-primary/40 hover:text-fg"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-7 px-4 py-8 sm:px-6">
            {messages.map((m, i) => (
              <MessageItem
                key={m.id}
                message={m}
                onOpenSources={(sources, active) => setPanel({ sources, active })}
                onRetry={i === messages.length - 1 && m.error ? retry : undefined}
              />
            ))}
          </div>
        )}
      </div>

      <div className="shrink-0 bg-gradient-to-t from-bg via-bg to-bg/0 px-4 pt-2 pb-4 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <Composer ref={composerRef} onSend={send} onStop={() => abortRef.current?.abort()} streaming={streaming} />
          <p className="mt-2 text-center text-[11px] text-muted">
            Answers are generated from your workspace documents and can be wrong. Check the sources for important
            decisions.
          </p>
        </div>
      </div>

      {panel && <SourcesPanel sources={panel.sources} active={panel.active} onClose={() => setPanel(null)} />}
    </div>
  );
}
