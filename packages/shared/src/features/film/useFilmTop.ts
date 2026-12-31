import type { RefObject } from 'react';
import { useEffect, useState } from 'react';

/** How far down the page the film starts, so it can take the rest of it. */
export const useFilmTop = (
  ref: RefObject<HTMLElement | null>,
): number | undefined => {
  const [top, setTop] = useState<number>();

  useEffect(() => {
    const film = ref.current;

    if (!film) {
      return undefined;
    }
    const measure = () =>
      setTop(Math.round(film.getBoundingClientRect().top + window.scrollY));
    const observer = new ResizeObserver(measure);
    measure();
    observer.observe(document.body);
    window.addEventListener('resize', measure);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [ref]);

  return top;
};
