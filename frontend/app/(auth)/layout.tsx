import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/ui/misc";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-800 p-12 text-white lg:flex lg:flex-col">
        <div className="absolute -top-32 -right-32 size-96 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-40 -left-20 size-96 rounded-full bg-violet-400/20 blur-3xl" />
        <Link href="/" className="relative">
          <Logo className="text-white [&>span:first-child]:bg-white/15 [&>span:first-child]:from-transparent [&>span:first-child]:to-transparent" />
        </Link>
        <div className="relative mt-auto max-w-md">
          <h2 className="text-3xl leading-tight font-semibold tracking-tight">
            Your team&apos;s knowledge, one question away.
          </h2>
          <ul className="mt-8 space-y-3 text-indigo-100">
            {[
              "Cited answers from PDFs, Word and Excel",
              "Workspaces with roles and private files",
              "Personal data masked before it reaches the AI",
            ].map((t) => (
              <li key={t} className="flex items-center gap-3">
                <CircleCheck className="size-5 shrink-0 text-indigo-200" /> {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative mt-16 text-sm text-indigo-200">Trusted answers, with the source every time.</p>
      </aside>

      <main className="flex flex-col px-4 py-8 sm:px-8">
        <Link href="/" className="lg:hidden">
          <Logo />
        </Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">{children}</div>
      </main>
    </div>
  );
}
