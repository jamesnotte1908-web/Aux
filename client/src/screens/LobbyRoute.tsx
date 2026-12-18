import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { isValidRoomCode, normalizeRoomCode } from '@shared/engine/roomCode';
import { randomName } from '@shared/engine/names';
import { Button } from '../components/Button';
import { Screen } from '../components/Layout';
import { Logo } from '../components/Logo';
import { useBackdrop } from '../components/Backdrop';

function WallBackdrop() {
  useBackdrop(null);
  return null;
}
import { useRoom } from '../hooks/useRoom';
import { useSocket } from '../hooks/useSocket';
import { storedName, storedRoom } from '../lib/storage';
import { Game } from './Game';
import { NameField } from './Host';

type Status = { kind: 'checking' } | { kind: 'need-name' } | { kind: 'error'; message: string };

export function LobbyRoute() {
  const params = useParams();
  const code = normalizeRoomCode(params.code ?? '');
  const navigate = useNavigate();
  const { state, join, notice } = useRoom();
  const { connected } = useSocket();
  const [status, setStatus] = useState<Status>({ kind: 'checking' });
  const [name, setName] = useState(() => storedName.get() || randomName());
  const [busy, setBusy] = useState(false);
  const attempted = useRef<string | null>(null);

  const inRoom = state?.code === code;

  // Try to (re)join silently first: works for refreshes and returning players.
  useEffect(() => {
    if (!connected || inRoom) return;
    if (!isValidRoomCode(code)) {
      setStatus({ kind: 'error', message: `"${params.code}" isn't a valid room code.` });
      return;
    }
    if (attempted.current === code) return;
    attempted.current = code;
    // Coming back to our own room (closed tab, reload): rejoin with our name even if the seat expired.
    const ours = storedRoom.get() === code;
    void join(code, ours ? storedName.get() || undefined : undefined).then((res) => {
      if (res.ok) return;
      // Our old room is gone (game over, server restarted): quietly go home instead of an error page.
      if (ours && res.reason !== 'name_required') navigate('/', { replace: true });
      else if (res.reason === 'name_required') setStatus({ kind: 'need-name' });
      else setStatus({ kind: 'error', message: res.error });
    });
  }, [connected, inRoom, code, join, params.code, navigate]);

  // Kicked or room closed while inside.
  useEffect(() => {
    if (notice && !inRoom && attempted.current === code) navigate('/');
  }, [notice, inRoom, code, navigate]);

  if (inRoom && state) return <Game state={state} />;

  const submitName = async () => {
    setBusy(true);
    const res = await join(code, name.trim() || randomName());
    setBusy(false);
    if (!res.ok) setStatus({ kind: 'error', message: res.error });
  };

  return (
    <Screen>
      <WallBackdrop />
      <div className="flex flex-1 flex-col pt-10">
        <Link to="/" className="self-center" aria-label="Home">
          <Logo />
        </Link>
        <div className="mt-12 flex flex-1 animate-fade-up flex-col">
          {status.kind === 'checking' && (
            <div className="flex flex-col items-center gap-3 pt-10 text-muted" role="status">
              <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-white/15 border-t-accent" />
              {connected ? `Finding room ${code}…` : 'Connecting…'}
            </div>
          )}
          {status.kind === 'need-name' && (
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                void submitName();
              }}
            >
              <div className="text-center">
                <p className="text-sm font-semibold uppercase tracking-[0.1em] text-muted">Joining room</p>
                <p className="tabular mt-1 text-5xl font-extrabold tracking-[0.2em]">{code}</p>
              </div>
              <p className="mt-4 text-sm font-semibold text-white/90">What should we call you?</p>
              <NameField value={name} onChange={setName} />
              <Button type="submit" disabled={busy}>
                {busy ? 'Joining…' : 'Join game'}
              </Button>
            </form>
          )}
          {status.kind === 'error' && (
            <div className="flex flex-col items-center gap-5 pt-6 text-center" role="alert">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-danger/15 text-2xl font-black text-danger">!</div>
              <p className="max-w-[300px] text-lg font-semibold">{status.message}</p>
              <Button variant="secondary" onClick={() => navigate('/')}>
                Back to start
              </Button>
            </div>
          )}
        </div>
      </div>
    </Screen>
  );
}
