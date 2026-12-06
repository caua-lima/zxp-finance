"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useModulos } from "@/lib/useModulos";
import { ORGANIZAR } from "./Nav";

/**
 * Atalho entre as páginas irmãs de "Organizar" (Ganhos, Contas, Parcelas,
 * Assinaturas, Cartões, Comissões): troca de uma pra outra sem voltar ao
 * menu. No celular rola de lado; a página atual fica marcada e visível.
 */
export function SubnavOrganizar() {
  const pathname = usePathname();
  const modulos = useModulos();
  const itens = ORGANIZAR.filter((i) => i.so !== "comissoes" || modulos.comissoes);
  if (!itens.some((i) => i.href === pathname)) return null;

  return (
    <nav aria-label="Organizar" className="relative -mx-4 mb-4 md:mx-0">
      <div className="flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:px-0 [&::-webkit-scrollbar]:hidden">
        <span className="sobretitulo shrink-0 pr-1 text-text-faint">Organizar</span>
        {itens.map(({ href, label, Icon }) => {
          const ativo = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={ativo ? "page" : undefined}
              ref={
                ativo
                  ? (el) => {
                      // centraliza a atual só na horizontal (sem mexer na rolagem da página)
                      const trilho = el?.parentElement;
                      if (el && trilho) trilho.scrollLeft = el.offsetLeft - trilho.clientWidth / 2 + el.clientWidth / 2;
                    }
                  : undefined
              }
              className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${
                ativo
                  ? "border-brand/60 bg-brand/15 text-text [&>svg]:text-brand"
                  : "border-line bg-white/[0.03] text-text-muted hover:border-white/20 hover:text-text"
              }`}
            >
              <Icon width={15} height={15} />
              {label}
            </Link>
          );
        })}
      </div>
      {/* sombra na borda direita: sinal de que dá pra rolar */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-bg to-transparent md:hidden" />
    </nav>
  );
}
