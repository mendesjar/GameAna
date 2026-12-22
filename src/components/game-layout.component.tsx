import type { ReactNode } from 'react';

interface GameLayoutProps {
  background: string;
  hud: ReactNode;
  progress: ReactNode;
  children: ReactNode;
  overlays?: ReactNode;
}

export const GameLayout = ({ background, hud, progress, children, overlays }: GameLayoutProps) => (
  <div className="game-root">
    <div className="game-bg" style={{ backgroundImage: `url(${background})` }} aria-hidden="true" />
    <main className="game-layout">
      <header className="hud glass">{hud}</header>
      {progress}
      {children}
    </main>
    {overlays}
  </div>
);
