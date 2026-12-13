import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import type { JimboScript } from '../utils/jimboLogic';
import { JimboDialogueOverlay } from '../components/JimboDialogueOverlay';

interface ActiveJimboSession {
  script: JimboScript;
  onComplete?: () => void;
  onDismiss?: () => void;
}

interface JimboContextValue {
  isOpen: boolean;
  summonJimbo: (
    script: JimboScript,
    callbacks?: { onComplete?: () => void; onDismiss?: () => void }
  ) => void;
  closeJimbo: () => void;
}

const JimboContext = createContext<JimboContextValue>({
  isOpen: false,
  summonJimbo: () => {},
  closeJimbo: () => {},
});

export function useJimbo(): JimboContextValue {
  return useContext(JimboContext);
}

export function JimboProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<ActiveJimboSession | null>(null);

  const summonJimbo = useCallback(
    (
      script: JimboScript,
      callbacks?: { onComplete?: () => void; onDismiss?: () => void }
    ) => {
      setSession({
        script,
        onComplete: callbacks?.onComplete,
        onDismiss: callbacks?.onDismiss,
      });
    },
    []
  );

  const closeJimbo = useCallback(() => {
    setSession(null);
  }, []);

  const handleComplete = useCallback(() => {
    const cb = session?.onComplete;
    setSession(null);
    cb?.();
  }, [session]);

  const handleDismiss = useCallback(() => {
    const cb = session?.onDismiss ?? session?.onComplete;
    setSession(null);
    cb?.();
  }, [session]);

  return (
    <JimboContext.Provider value={{ isOpen: Boolean(session), summonJimbo, closeJimbo }}>
      {children}
      <JimboDialogueOverlay
        open={Boolean(session)}
        script={session?.script ?? null}
        onComplete={handleComplete}
        onDismiss={handleDismiss}
      />
    </JimboContext.Provider>
  );
}
