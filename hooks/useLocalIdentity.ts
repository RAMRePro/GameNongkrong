"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import { newClientToken } from "../lib/ids";
import type { Avatar } from "../lib/state";

const TOKEN_KEY = "nongkrong_token";
const ID_KEY = "nongkrong_identity";

export interface Identity {
  name: string;
  avatar: Avatar;
}

// useSyncExternalStore gives a hydration-safe "are we on the client yet" flag
// without a setState-in-effect cascade.
const emptySubscribe = () => () => {};

function loadToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    let t = localStorage.getItem(TOKEN_KEY);
    if (!t) {
      t = newClientToken();
      localStorage.setItem(TOKEN_KEY, t);
    }
    return t;
  } catch {
    return newClientToken();
  }
}

function loadIdentity(): Identity | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(ID_KEY);
    return raw ? (JSON.parse(raw) as Identity) : null;
  } catch {
    return null;
  }
}

/** Persists a stable per-browser token + the chosen name/avatar in localStorage. */
export function useLocalIdentity() {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const [token] = useState<string | null>(() => loadToken());
  const [identity, setIdentity] = useState<Identity | null>(() => loadIdentity());

  const saveIdentity = useCallback((name: string, avatar: Avatar) => {
    const id: Identity = { name, avatar };
    setIdentity(id);
    try {
      localStorage.setItem(ID_KEY, JSON.stringify(id));
    } catch {
      // ignore storage failures (private mode etc.)
    }
  }, []);

  return { token, identity, saveIdentity, ready: isClient };
}
