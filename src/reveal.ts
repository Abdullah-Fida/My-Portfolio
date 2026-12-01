import { useEffect } from 'react';
import type { RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);
export const reducedMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Page-level reveal animations, created once the page has booted:
 * [data-intro] fades in immediately, [data-split] headings rise line by line,
 * [data-reveal] fades up on scroll, [data-count] counts up.
 */
export function useReveals(root: RefObject<HTMLElement | null>, booted: boolean, key: string) {
  useEffect(() => {
    if (!booted || !root.current) return;
    const m = !reducedMotion;
    const ctx = gsap.context(() => {
      const intro = root.current!.querySelectorAll('[data-intro]');
      const introSplit = root.current!.querySelectorAll<HTMLElement>('[data-intro-split]');
      const tl = gsap.timeline({ defaults: { ease: 'power4.out' }, delay: 0.1 });
      introSplit.forEach(el => {
        const s = SplitText.create(el, { type: 'lines', mask: 'lines', linesClass: 'line' });
        tl.from(s.lines, { yPercent: m ? 105 : 0, opacity: m ? 1 : 0, duration: 1.2, stagger: 0.08 }, 0);
      });
      if (intro.length) tl.from(intro, { y: m ? 18 : 0, opacity: 0, duration: 1, stagger: 0.06 }, 0.15);

      gsap.utils.toArray<HTMLElement>('[data-split]', root.current!).forEach(el => {
        const s = SplitText.create(el, { type: 'lines', mask: 'lines', linesClass: 'line' });
        gsap.from(s.lines, { yPercent: m ? 105 : 0, opacity: m ? 1 : 0, duration: 1.1, stagger: 0.07, ease: 'power4.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
      });
      gsap.utils.toArray<HTMLElement>('[data-reveal]', root.current!).forEach(el => {
        gsap.from(el, { y: m ? 28 : 0, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%' } });
      });
      gsap.utils.toArray<HTMLElement>('[data-count]', root.current!).forEach(el => {
        const end = Number(el.dataset.count); const o = { v: 0 };
        gsap.to(o, { v: end, duration: 1.6, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 92%' }, onUpdate: () => { el.textContent = Math.round(o.v).toLocaleString(); } });
      });
    }, root);
    requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => ctx.revert();
  }, [booted, root, key]);
}
