import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { BackdropProvider } from './components/Backdrop';
import { ConnectionBanner, Toasts } from './components/Toasts';
import { RoomProvider } from './hooks/useRoom';
import { SocketProvider } from './hooks/useSocket';
import { YouTubeProvider } from './hooks/useYouTubePlayer';
import { Host } from './screens/Host';
import { Landing } from './screens/Landing';
import { LobbyRoute } from './screens/LobbyRoute';

export function App() {
  return (
    <BrowserRouter>
      <SocketProvider>
        <RoomProvider>
          <YouTubeProvider>
            <BackdropProvider>
              <ConnectionBanner />
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/host" element={<Host />} />
                <Route path="/lobby/:code" element={<LobbyRoute />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              <Toasts />
            </BackdropProvider>
          </YouTubeProvider>
        </RoomProvider>
      </SocketProvider>
    </BrowserRouter>
  );
}
