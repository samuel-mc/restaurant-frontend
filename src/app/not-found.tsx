import Link from "next/link";
import { SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <div
        aria-hidden
        className="flex size-16 items-center justify-center rounded-2xl bg-secondary text-muted-foreground"
      >
        <SearchX className="size-8 stroke-[1.5]" />
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-xs font-medium uppercase tracking-widest text-foreground/50">
          Error 404
        </p>
        <h1 className="text-2xl font-bold tracking-tight">
          No encontramos esta página
        </h1>
        <p className="max-w-sm text-sm leading-relaxed text-foreground/65">
          Verifica el enlace. Si llegaste por un código QR, pide al personal que
          te comparta uno vigente.
        </p>
      </div>
      <Link
        href="/"
        className="inline-flex min-h-11 items-center rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
      >
        Ir al inicio
      </Link>
    </main>
  );
}
