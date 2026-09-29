import React, { createContext, useContext, useRef, useCallback } from 'react';

type Listener = (offset: number) => void;

interface ScrollBus {
  subscribe: (fn: Listener) => () => void;
  publish: (offset: number) => void;
}

const ScrollContext = createContext<ScrollBus | null>(null);

/** Wrap the root layout with this once so any screen can publish and any
 *  component can subscribe to the home scroll offset. */
export function ScrollBusProvider({ children }: { children: React.ReactNode }) {
  const listeners = useRef<Set<Listener>>(new Set());

  const subscribe = useCallback((fn: Listener) => {
    listeners.current.add(fn);
    return () => listeners.current.delete(fn);
  }, []);

  const publish = useCallback((offset: number) => {
    listeners.current.forEach((fn) => fn(offset));
  }, []);

  return (
    <ScrollContext.Provider value={{ subscribe, publish }}>
      {children}
    </ScrollContext.Provider>
  );
}

export function useScrollBus(): ScrollBus {
  const ctx = useContext(ScrollContext);
  if (!ctx) throw new Error('useScrollBus must be used inside ScrollBusProvider');
  return ctx;
}
