import Link from "next/link";
import { LinkButton } from "../ui/Button";
import { Logo } from "../ui/Logo";
import { ThemeToggle } from "../ui/ThemeToggle";

export function PublicNav() {
  return (
    <header className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 border-b border-borda px-5 py-4 sm:px-10">
      <Link href="/" aria-label="Cycle Club, início" className="shrink-0">
        <Logo width={140} height={64} className="h-12 w-auto sm:h-16" />
      </Link>
      <nav className="flex items-center gap-3 text-sm sm:gap-7">
        <Link href="/aluno/login" className="hidden text-texto hover:text-destaque sm:inline">
          Aluno
        </Link>
        <Link href="/professor/login" className="hidden text-texto hover:text-destaque sm:inline">
          Professor
        </Link>
        <Link href="/gestao/login" className="hidden text-texto hover:text-destaque sm:inline">
          Gestão
        </Link>
        <LinkButton href="/experimental" size="sm" className="shrink-0">
          Agendar aula experimental
        </LinkButton>
        <ThemeToggle />
      </nav>
    </header>
  );
}
