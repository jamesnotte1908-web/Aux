import { useLayoutEffect } from 'react';
import type { ClientState } from '@shared/types';
import { GameHeader } from '../components/GameHeader';
import { Screen } from '../components/Layout';
import { GameOver } from './GameOver';
import { Lobby } from './Lobby';
import { Pick } from './Pick';
import { Prompt } from './Prompt';
import { Rate } from './Rate';
import { Results } from './Results';

export function Game({ state }: { state: ClientState }) {
  const key = `${state.phase}-${state.round?.number ?? 0}`;
  // Every new phase starts at the top of the page.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [key]);
  if (state.phase === 'lobby') return <Lobby state={state} />;
  return (
    <Screen>
      <GameHeader state={state} />
      <div key={key} className="flex flex-1 animate-fade-up flex-col">
        {state.phase === 'prompt' && <Prompt state={state} />}
        {state.phase === 'pick' && <Pick state={state} />}
        {state.phase === 'listen' && <Rate state={state} />}
        {state.phase === 'results' && <Results state={state} />}
        {state.phase === 'gameover' && <GameOver state={state} />}
      </div>
    </Screen>
  );
}
