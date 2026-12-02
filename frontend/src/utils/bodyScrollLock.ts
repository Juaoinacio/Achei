let activeLocks = 0;

/**
 * Bloqueia o scroll da página de fundo enquanto houver qualquer modal/sheet aberto.
 * Usa contador de referências para suportar modais empilhados (ex: PIN sobre Detalhes).
 */
export function lockBodyScroll(): void {
  if (typeof document === 'undefined') return;
  activeLocks += 1;
  if (activeLocks === 1) {
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
  }
}

export function unlockBodyScroll(): void {
  if (typeof document === 'undefined') return;
  activeLocks = Math.max(0, activeLocks - 1);
  if (activeLocks === 0) {
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
  }
}
