import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';

import './global.css';
import GameView from './pages/Game/game.view';
import HomeView from './pages/Home/home.view';
import OnlineView from './pages/Online/online.view';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomeView />} />
        <Route path="/jogar" element={<GameView />} />
        <Route path="/online" element={<OnlineView />} />
        <Route path="/online/:roomId" element={<OnlineView />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
