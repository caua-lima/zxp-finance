/**
 * Índice de uma página longa: atalhos pros blocos dela (ex.: Perfil,
 * Notificações). Só links de âncora — não muda nada na página.
 */
export function IndicePagina({ itens, rotulo }: { itens: { id: string; titulo: string }[]; rotulo: string }) {
  return (
    <nav aria-label={rotulo} className="-mx-4 mb-5 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
      <ul className="flex gap-2">
        {itens.map((i) => (
          <li key={i.id} className="shrink-0">
            <a
              href={`#${i.id}`}
              className="inline-flex min-h-[38px] items-center rounded-full border border-line bg-white/[0.03] px-3 text-xs font-semibold text-text-muted transition-colors hover:border-white/20 hover:text-text"
            >
              {i.titulo}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
