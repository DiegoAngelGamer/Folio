import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { JimboScript } from '../utils/jimboLogic';
import { preloadJimboAssets } from '../utils/jimboPreload';
import { JimboDialogueOverlay } from '../components/JimboDialogueOverlay';

interface ActiveJimboSession {
  script: JimboScript;
  onComplete?: () => void;
  onDismiss?: () => void;
  onChoice?: (choiceId: string) => void;
}

interface JimboContextValue {
  isOpen: boolean;
  summonJimbo: (
    script: JimboScript,
    callbacks?: {
      onComplete?: () => void;
      onDismiss?: () => void;
      onChoice?: (choiceId: string) => void;
    }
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

  useEffect(() => {
    preloadJimboAssets();
  }, []);

  const summonJimbo = useCallback(
    (
      script: JimboScript,
      callbacks?: {
        onComplete?: () => void;
        onDismiss?: () => void;
        onChoice?: (choiceId: string) => void;
      }
    ) => {
      preloadJimboAssets();
      setSession({
        script,
        onComplete: callbacks?.onComplete,
        onDismiss: callbacks?.onDismiss,
        onChoice: callbacks?.onChoice,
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

  const handleChoice = useCallback(
    (choiceId: string) => {
      session?.onChoice?.(choiceId);
    },
    [session]
  );

  return (
    <JimboContext.Provider value={{ isOpen: Boolean(session), summonJimbo, closeJimbo }}>
      {children}
      <JimboDialogueOverlay
        open={Boolean(session)}
        script={session?.script ?? null}
        onComplete={handleComplete}
        onDismiss={handleDismiss}
        onChoice={handleChoice}
      />
    </JimboContext.Provider>
  );
}
