import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MAX_NAME_LENGTH, MAX_PLAYERS } from '@shared/constants';
import { randomName } from '@shared/engine/names';
import { DEFAULT_SETTINGS, type Settings } from '@shared/types';
import { BotStepper } from '../components/BotStepper';
import { Button } from '../components/Button';
import { useBackdrop } from '../components/Backdrop';
import { IconBack, IconDice, IconGlobe } from '../components/icons';
import { cx } from '../lib/format';
import { Screen } from '../components/Layout';
import { SectionTitle, SettingsForm } from '../components/SettingsForm';
import { useRoom } from '../hooks/useRoom';
import { useSocket } from '../hooks/useSocket';
import { storedName } from '../lib/storage';

export function NameField({ value, onChange, id = 'name' }: { value: string; onChange: (v: string) => void; id?: string }) {
  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        Your name
      </label>
      <input
        id={id}
        value={value}
        maxLength={MAX_NAME_LENGTH}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="nickname"
        className="h-14 w-full rounded-2xl border border-line-strong bg-surface pl-4 pr-14 text-[17px] font-semibold focus:border-accent focus:outline-none"
      />
      <button
        type="button"
        onClick={() => onChange(randomName())}
        aria-label="Random name"
        className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full text-muted transition-transform hover:bg-white/[0.06] hover:text-white active:rotate-90"
      >
        <IconDice />
      </button>
    </div>
  );
}

export function Host() {
  const navigate = useNavigate();
  const { create, toast } = useRoom();
  const { connected } = useSocket();
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [name, setName] = useState(() => storedName.get() || randomName());
  const [bots, setBots] = useState(0);
  const [isPublic, setIsPublic] = useState(false);
  useBackdrop(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    const res = await create(settings, name.trim() || randomName(), bots, isPublic);
    setBusy(false);
    if (res.ok) navigate(`/lobby/${res.code}`);
    else toast(res.error);
  };

  return (
    <Screen>
      <header className="flex items-center gap-2 py-3">
        <button
          type="button"
          onClick={() => navigate('/')}
          aria-label="Back"
          className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/[0.06]"
        >
          <IconBack />
        </button>
        <h1 className="text-xl font-extrabold tracking-tight">Host a game</h1>
      </header>

      <div className="animate-fade-up pb-32 pt-2">
        <SettingsForm value={settings} onChange={setSettings} />
        <section className="mt-7">
          <SectionTitle title="Your name" />
          <NameField value={name} onChange={setName} />
        </section>
        <section className="mt-7">
          <BotStepper
            count={bots}
            canAdd={bots < MAX_PLAYERS - 1}
            onAdd={() => setBots((b) => Math.min(MAX_PLAYERS - 1, b + 1))}
            onRemove={() => setBots((b) => Math.max(0, b - 1))}
          />
          <button
            type="button"
            role="switch"
            aria-checked={isPublic}
            onClick={() => setIsPublic((v) => !v)}
            className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-line bg-surface/75 px-4 py-3 text-left backdrop-blur-xl"
          >
            <span className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', isPublic ? 'bg-accent/15 text-accent' : 'bg-white/[0.06] text-muted')}>
              <IconGlobe width={20} height={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">Open to randoms</span>
              <span className="block text-[13px] leading-snug text-muted">Quick play can drop strangers into your lobby. It starts on its own once 2 people are in.</span>
            </span>
            <span className={cx('relative h-7 w-12 shrink-0 rounded-full transition-colors', isPublic ? 'bg-accent' : 'bg-white/15')}>
              <span className={cx('absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-[left]', isPublic ? 'left-6' : 'left-1')} />
            </span>
          </button>
        </section>
      </div>

      <div className="pb-safe fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-bg via-bg/95 to-transparent pt-8">
        <div className="px-safe mx-auto max-w-md">
          <Button onClick={submit} disabled={busy || !connected}>
            {busy ? 'Creating…' : connected ? 'Create lobby' : 'Connecting…'}
          </Button>
        </div>
      </div>
    </Screen>
  );
}
