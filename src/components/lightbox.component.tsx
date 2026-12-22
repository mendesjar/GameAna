import { CaretLeftIcon, CaretRightIcon, XIcon } from '@phosphor-icons/react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';

import { photoUrl } from '../game/config';

interface LightboxProps {
  photos: string[];
  /** Foto inicial; null fecha. */
  start: string | null;
  onClose: () => void;
}

export const Lightbox = ({ photos, start, onClose }: LightboxProps) => {
  const open = start !== null && photos.length > 0;
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(0);
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    if (start !== null) {
      setIndex(Math.max(0, photos.indexOf(start)));
      setDirection(0);
    }
  }, [start, photos]);

  const move = (step: number) => {
    setDirection(step);
    setIndex((i) => (i + step + photos.length) % photos.length);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') move(-1);
      if (e.key === 'ArrowRight') move(1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const multiple = photos.length > 1;
  const photo = photos[index];

  return (
    <div
      className={`modal lightbox ${open ? 'show' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Foto"
      aria-hidden={!open}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null || !multiple) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 50) move(dx < 0 ? 1 : -1);
        touchX.current = null;
      }}
    >
      {multiple && (
        <button className="lightbox-nav left-4" onClick={() => move(-1)} aria-label="Anterior">
          <CaretLeftIcon weight="bold" />
        </button>
      )}
      <figure className="lightbox-figure">
        {photo && (
          <img
            key={`${photo}-${index}`}
            className="lightbox-img"
            src={photoUrl(photo)}
            alt="Nossa foto"
            style={{ '--swap-from': `${direction * 40}px` } as CSSProperties}
          />
        )}
        <figcaption className="font-extrabold text-white">
          {index + 1} / {photos.length}
        </figcaption>
      </figure>
      {multiple && (
        <button className="lightbox-nav right-4" onClick={() => move(1)} aria-label="Próxima">
          <CaretRightIcon weight="bold" />
        </button>
      )}
      <button className="btn btn-icon btn-soft absolute top-4 right-4" onClick={onClose} aria-label="Fechar">
        <XIcon weight="bold" />
      </button>
    </div>
  );
};
