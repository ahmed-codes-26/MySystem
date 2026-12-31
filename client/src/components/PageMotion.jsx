import { useEffect, useRef } from 'react';

export default function PageMotion({ children, ready }) {
  const root = useRef(null);

  useEffect(() => {
    if (!ready || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const page = root.current;
    const observer = new IntersectionObserver(items => {
      for (const item of items) {
        if (!item.isIntersecting) continue;
        item.target.classList.add('scroll-visible');
        observer.unobserve(item.target);
      }
    });
    const scan = () => {
      for (const card of page.querySelectorAll('.card:not(.scroll-ready):not(.scroll-visible)')) {
        if (card.closest('.dashboard-skeleton')) continue;
        const bounds = card.getBoundingClientRect();
        if (bounds.top < window.innerHeight && bounds.bottom > 0) card.classList.add('scroll-visible');
        else {
          card.classList.add('scroll-ready');
          observer.observe(card);
        }
      }
    };
    scan();
    const mutation = new MutationObserver(scan);
    mutation.observe(page, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      mutation.disconnect();
    };
  }, [ready]);

  return <div ref={root} className={`page-motion${ready ? ' page-enter' : ''}`}>{children}</div>;
}
