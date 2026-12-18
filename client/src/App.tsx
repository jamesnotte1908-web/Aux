import { useLayoutEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { BackdropProvider } from './components/Backdrop';
import { ConnectionBanner, Toasts } from './components/Toasts';
import { RoomProvider } from './hooks/useRoom';
import { SocketProvider } from './hooks/useSocket';
import { YouTubeProvider } from './hooks/useYouTubePlayer';
import { Host } from './screens/Host';
import { Landing } from './screens/Landing';
import { LobbyRoute } from './screens/LobbyRoute';
import { noteLocation } from './lib/session';

function ScrollToTop() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    noteLocation(pathname);
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <BrowserRouter>
      <SocketProvider>
        <RoomProvider>
          <YouTubeProvider>
            <BackdropProvider>
              <ScrollToTop />
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/host" element={<Host />} />
                <Route path="/lobby/:code" element={<LobbyRoute />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              <Toasts />
              <ConnectionBanner />
            </BackdropProvider>
          </YouTubeProvider>
        </RoomProvider>
      </SocketProvider>
    </BrowserRouter>
  );
}
