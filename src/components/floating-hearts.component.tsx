import { useState } from 'react';

export const FloatingHearts = ({ count = 18 }: { count?: number }) => {
  const [hearts] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      char: i % 3 === 2 ? '✦' : '♥',
      left: Math.random() * 100,
      size: 0.8 + Math.random() * 1.6,
      duration: 9 + Math.random() * 10,
      delay: -Math.random() * 18,
    })),
  );

  return (
    <div className="floating-hearts" aria-hidden="true">
      {hearts.map((h, i) => (
        <span
          key={i}
          style={{
            left: `${h.left}%`,
            fontSize: `${h.size}rem`,
            animationDuration: `${h.duration}s`,
            animationDelay: `${h.delay}s`,
          }}
        >
          {h.char}
        </span>
      ))}
    </div>
  );
};
