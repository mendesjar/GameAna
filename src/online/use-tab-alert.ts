import { useEffect, useState } from 'react';

const BLINK_MS = 1000;

const useDocumentHidden = () => {
  const [hidden, setHidden] = useState(() => document.hidden);
  useEffect(() => {
    const onChange = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
  return hidden;
};

const badgeIcon = (src: string) =>
  new Promise<string>((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const size = 64;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('canvas'));
      ctx.drawImage(image, 0, 0, size, size);
      ctx.beginPath();
      ctx.arc(size - 15, 15, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#f04673';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      resolve(canvas.toDataURL('image/png'));
    };
    image.onerror = reject;
    image.src = src;
  });

const useTitleAlert = (message: string | null) => {
  useEffect(() => {
    if (!message) return;
    const originalTitle = document.title;
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    const originalIcon = icon?.getAttribute('href') ?? null;
    let active = true;

    if (icon && originalIcon)
      badgeIcon(originalIcon)
        .then((url) => active && (icon.href = url))
        .catch(() => {});

    let showMessage = true;
    document.title = message;
    const timer = setInterval(() => {
      showMessage = !showMessage;
      document.title = showMessage ? message : originalTitle;
    }, BLINK_MS);

    return () => {
      active = false;
      clearInterval(timer);
      document.title = originalTitle;
      if (icon && originalIcon) icon.setAttribute('href', originalIcon);
    };
  }, [message]);
};

/** Pisca o título da aba quando algo novo acontece com a aba em segundo plano. */
export const useTabAlert = (eventKey: string, message: string | null) => {
  const hidden = useDocumentHidden();
  const [seenKey, setSeenKey] = useState(eventKey);

  if (!hidden && seenKey !== eventKey) setSeenKey(eventKey);

  useTitleAlert(hidden && seenKey !== eventKey ? message : null);
};
