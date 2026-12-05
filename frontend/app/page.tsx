import type { Metadata } from "next";
import {
  ArrowRight,
  FileSpreadsheet,
  FileText,
  Lock,
  MessageSquareText,
  Quote,
  Search,
  ShieldCheck,
  Upload,
  Users,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/ui/misc";
import { APP_NAME } from "@/lib/config";

const PAGE_TITLE = "Team Knowledge Base from Documents | KnowledgeBase";
const PAGE_DESCRIPTION =
  "Build a team knowledge base from documents. Upload PDF, Word and Excel files, ask in plain language and get answers with citations to the source.";

export const metadata: Metadata = {
  title: { absolute: PAGE_TITLE },
  description: PAGE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: "/",
    type: "website",
    siteName: APP_NAME,
  },
  twitter: {
    card: "summary",
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
  },
};

const FEATURES = [
  { icon: FileSpreadsheet, title: "PDF, Word & Excel", text: "Drop in policies, contracts, handbooks and spreadsheets. Every row and page becomes searchable." },
  { icon: Quote, title: "Cited answers", text: "Every answer links to the exact file, page or sheet it came from, so you can verify in one click." },
  { icon: Search, title: "Hybrid search", text: "Meaning-based and keyword search combined, so it finds both concepts and exact IDs or codes." },
  { icon: Users, title: "Built for teams", text: "Workspaces, roles and invites. Share policies with everyone, keep personal files private." },
  { icon: Lock, title: "Private by design", text: "Documents are indexed on our servers. Only the few relevant passages reach the AI, with personal data masked." },
  { icon: Zap, title: "Answers in seconds", text: "Streaming responses that understand follow-up questions and remember the conversation." },
];

const STEPS = [
  { icon: Upload, title: "Upload", text: "Add your PDFs, Word documents and Excel sheets to a workspace." },
  { icon: Search, title: "We index", text: "Files are split into passages and indexed for meaning and keywords." },
  { icon: MessageSquareText, title: "Ask", text: "Ask in plain language and get a concise answer with citations." },
];

const FAQ = [
  {
    question: "Which files can I upload?",
    answer:
      "You can upload PDF, Word and Excel files, such as policies, contracts, handbooks and spreadsheets. Every row and page becomes searchable.",
  },
  {
    question: "How do I know where an answer came from?",
    answer:
      "Every answer links to the exact file, page or sheet it came from, so you can verify it in one click.",
  },
  {
    question: "Are my documents kept private?",
    answer:
      "Documents are indexed on our servers and only the few relevant passages reach the AI, with personal data masked. Private files are visible only to their uploader.",
  },
];

const PAGE_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": "https://knowledgebase-six-sepia.vercel.app/#webpage",
      url: "https://knowledgebase-six-sepia.vercel.app/",
      name: PAGE_TITLE,
      description: PAGE_DESCRIPTION,
      inLanguage: "en",
    },
    {
      "@type": "FAQPage",
      "@id": "https://knowledgebase-six-sepia.vercel.app/#faq",
      mainEntityOfPage: { "@id": "https://knowledgebase-six-sepia.vercel.app/#webpage" },
      mainEntity: FAQ.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    },
  ],
};

export default function LandingPage() {
  return (
    <div className="min-h-dvh overflow-x-hidden">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(PAGE_JSON_LD) }} />
      {/* Nav */}
      <header className="sticky top-0 z-30 border-b border-border/60 bg-bg/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
          <Link href="/" aria-label={`${APP_NAME} home`}>
            <Logo />
          </Link>
          <nav className="hidden items-center gap-6 text-sm text-muted md:flex">
            <a href="#features" className="hover:text-fg">Features</a>
            <a href="#how" className="hover:text-fg">How it works</a>
            <a href="#security" className="hover:text-fg">Security</a>
            <a href="#faq" className="hover:text-fg">FAQ</a>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-muted hover:text-fg">
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg shadow-sm hover:bg-primary-hover"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative">
        <div className="pointer-events-none absolute inset-x-0 -top-24 -z-10 mx-auto h-[480px] max-w-4xl rounded-full bg-gradient-to-br from-indigo-500/20 via-violet-500/15 to-sky-400/10 blur-3xl" />
        <div className="mx-auto max-w-6xl px-4 pt-16 pb-12 text-center sm:px-6 sm:pt-24">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted shadow-sm">
            <ShieldCheck className="size-3.5 text-primary" /> Private AI knowledge base for teams
          </span>
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
            Answers from your team&apos;s documents,{" "}
            <span className="bg-gradient-to-r from-indigo-500 to-violet-500 bg-clip-text text-transparent">in seconds</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-muted text-balance sm:text-lg">
            Create a team knowledge base from documents you already have. Upload policies, handbooks and spreadsheets. Ask questions in plain language and get accurate answers with
            citations to the exact page or sheet.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/signup"
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 font-medium text-primary-fg shadow-sm hover:bg-primary-hover sm:w-auto"
            >
              Start for free <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex h-12 w-full items-center justify-center rounded-xl border border-border bg-surface px-6 font-medium hover:bg-surface-2 sm:w-auto"
            >
              Sign in
            </Link>
          </div>
        </div>

        {/* Product preview */}
        <div className="mx-auto max-w-5xl px-4 pb-20 sm:px-6">
          <div className="rounded-2xl border border-border bg-surface p-2 shadow-2xl shadow-indigo-500/10">
            <div className="flex overflow-hidden rounded-xl border border-border">
              <aside className="hidden w-56 shrink-0 border-r border-border bg-surface-2/60 p-3 sm:block">
                <Logo className="text-sm" />
                <div className="mt-4 rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-fg">+ New chat</div>
                <p className="mt-4 mb-2 text-[11px] font-medium text-muted">Recent</p>
                {["Leave policy for interns", "Travel reimbursement limits", "Q3 payroll summary"].map((t, i) => (
                  <div key={t} className={`truncate rounded-md px-2 py-1.5 text-xs ${i === 0 ? "bg-surface font-medium" : "text-muted"}`}>
                    {t}
                  </div>
                ))}
              </aside>
              <div className="flex-1 space-y-4 bg-bg p-4 text-left text-sm sm:p-6">
                <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-primary-fg">
                  How many paid leave days do interns get?
                </div>
                <div className="max-w-[90%] rounded-2xl rounded-bl-md border border-border bg-surface px-4 py-3">
                  <p>
                    Interns receive <strong>12 days of paid leave</strong> per year
                    <span className="mx-1 inline-flex size-5 items-center justify-center rounded-md bg-primary-soft text-[11px] font-semibold text-primary">1</span>
                    , accrued monthly. Unused leave does not carry forward
                    <span className="mx-1 inline-flex size-5 items-center justify-center rounded-md bg-primary-soft text-[11px] font-semibold text-primary">2</span>.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {["Leave Policy.pdf · page 3", "HR Handbook.docx"].map((s) => (
                      <span key={s} className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-2 py-1 text-xs text-muted">
                        <FileText className="size-3.5" /> {s}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-t border-border bg-surface/50 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-semibold tracking-tight">Everything your team needs to find answers</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-muted">
            Stop searching through folders and long PDFs. Ask once, get the answer and the source.
          </p>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
                <span className="flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <f.icon className="size-5" />
                </span>
                <h3 className="mt-4 font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-semibold tracking-tight">How it works</h2>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={s.title} className="text-center">
                <span className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-border bg-surface shadow-sm">
                  <s.icon className="size-5 text-primary" />
                </span>
                <p className="mt-4 text-xs font-semibold tracking-wider text-primary uppercase">Step {i + 1}</p>
                <h3 className="mt-1 text-lg font-semibold">{s.title}</h3>
                <p className="mx-auto mt-1.5 max-w-xs text-sm text-muted">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security */}
      <section id="security" className="border-t border-border bg-surface/50 py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 md:grid-cols-2">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight">Your data stays yours</h2>
            <p className="mt-3 text-muted">
              Built so that sensitive documents are never exposed to people who shouldn&apos;t see them, or to the AI
              more than necessary.
            </p>
          </div>
          <ul className="space-y-4">
            {[
              "Access checks run in the database before anything reaches the AI",
              "Private files are visible only to their uploader",
              "Emails, phone numbers and ID numbers are masked before generation",
              "Documents are indexed on our servers, never sent to an embedding API",
            ].map((t) => (
              <li key={t} className="flex gap-3 rounded-xl border border-border bg-surface p-4 text-sm shadow-sm">
                <ShieldCheck className="size-5 shrink-0 text-success" /> {t}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-semibold tracking-tight">Team knowledge base from documents: common questions</h2>
          <div className="mt-12 space-y-4">
            {FAQ.map((item) => (
              <div key={item.question} className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
                <h3 className="font-semibold">{item.question}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.answer}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-700 px-6 py-14 text-center text-white shadow-xl sm:px-12">
            <h2 className="text-3xl font-semibold tracking-tight">Give your team instant answers</h2>
            <p className="mx-auto mt-3 max-w-xl text-indigo-100">Create a workspace, upload a few documents and ask your first question in under two minutes.</p>
            <Link
              href="/signup"
              className="mt-8 inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 font-medium text-indigo-700 shadow-sm hover:bg-indigo-50"
            >
              Get started free <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-border py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-sm text-muted sm:flex-row sm:px-6">
          <Logo className="text-fg" />
          <p>© {new Date().getFullYear()} {APP_NAME}. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
