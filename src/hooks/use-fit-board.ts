import { useLayoutEffect, useState, type RefObject } from 'react';

export interface BoardFit {
  cols: number;
  cardW: number;
  gap: number;
}

/** Calcula colunas e tamanho das cartas para caberem na área disponível. */
const computeFit = (count: number, W: number, H: number): BoardFit => {
  const gap = W < 500 ? 6 : 10;
  let best = { score: 0, cols: 2, w: 0 };
  for (let cols = 2; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    const byWidth = (W - gap * (cols - 1)) / cols;
    const byHeight = ((H - gap * (rows - 1)) / rows) * (3 / 4);
    const w = Math.min(byWidth, byHeight);
    // Prefere grades sem buracos quando o tamanho é parecido.
    const score = w * (count % cols === 0 ? 1 : 0.94);
    if (score > best.score) best = { score, cols, w };
  }
  return { cols: best.cols, cardW: Math.max(40, Math.floor(Math.min(best.w, 190))), gap };
};

export const useFitBoard = (wrapperRef: RefObject<HTMLElement | null>, count: number) => {
  const [fit, setFit] = useState<BoardFit>({ cols: 4, cardW: 100, gap: 10 });

  useLayoutEffect(() => {
    const el = wrapperRef.current;
    if (!el || !count) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setFit(computeFit(count, el.clientWidth, el.clientHeight - 8)));
    };
    setFit(computeFit(count, el.clientWidth, el.clientHeight - 8));
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [wrapperRef, count]);

  return fit;
};
