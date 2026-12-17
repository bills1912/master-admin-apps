import { useEffect } from 'react';

let lapis = 0;
let simpan: { y: number; gaya: string; htmlOverflow: string } | null = null;

export function useKunciGulir(aktif: boolean) {
  useEffect(() => {
    if (!aktif || typeof document === 'undefined') return;
    const html = document.documentElement, body = document.body;
    if (lapis++ === 0) {
      const y = window.scrollY;
      simpan = { y, gaya: body.getAttribute('style') ?? '', htmlOverflow: html.style.overflow };
      const lebarScrollbar = window.innerWidth - html.clientWidth;
      html.style.overflow = 'hidden';
      Object.assign(body.style, { position: 'fixed', top: `-${y}px`, left: '0', right: '0', width: '100%', overflow: 'hidden', paddingRight: lebarScrollbar > 0 ? `${lebarScrollbar}px` : body.style.paddingRight });
    }
    return () => {
      if (--lapis === 0 && simpan) {
        const { y, gaya, htmlOverflow } = simpan;
        simpan = null;
        if (gaya) body.setAttribute('style', gaya); else body.removeAttribute('style');
        html.style.overflow = htmlOverflow;
        window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
      }
    };
  }, [aktif]);
}
