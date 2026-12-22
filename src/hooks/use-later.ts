import { useCallback, useEffect, useRef } from 'react';

/** setTimeout que é cancelado ao desmontar ou ao chamar `clearAll`. */
export const useLater = () => {
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  const clearAll = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current.clear();
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
    return id;
  }, []);

  useEffect(() => clearAll, [clearAll]);

  return { later, clearAll };
};
