"use client";

// The contacts' mock state (Admin › Marketing › Kontakte): the seed in the first render (server and hydration – CLAUDE.md
// "Browser-only-Werte"), this browser's list (localStorage) after the mount. Only dev/demo keep it; later Firestore (admins only).
import { useSyncExternalStore } from "react";
import { USES_MOCK_DATA } from "@/lib/appMode";
import { MOCK_CONTACTS, type CrmContact } from "@/lib/data/contacts";
import { useHydrated } from "@/lib/useHydrated";

const KEY = "simpulo:mock:crm-contacts:v1";
const SEED: readonly CrmContact[] = USES_MOCK_DATA ? MOCK_CONTACTS : [];

let state: readonly CrmContact[] | null = null;
const listeners = new Set<() => void>();

function load(): readonly CrmContact[] {
  if (state) return state;
  try {
    const raw = USES_MOCK_DATA ? localStorage.getItem(KEY) : null;
    state = raw ? (JSON.parse(raw) as CrmContact[]) : SEED;
  } catch {
    state = SEED;
  }
  return state;
}

function save(next: readonly CrmContact[]) {
  state = next;
  if (USES_MOCK_DATA) {
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Private mode or full: the list lives for this visit.
    }
  }
  for (const l of listeners) l();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useContacts(): readonly CrmContact[] {
  const hydrated = useHydrated();
  const live = useSyncExternalStore(subscribe, load, () => SEED);
  return hydrated ? live : SEED;
}

/** Add or replace (by id). */
export function saveContact(contact: CrmContact) {
  const list = load();
  save(list.some((c) => c.id === contact.id) ? list.map((c) => (c.id === contact.id ? contact : c)) : [contact, ...list]);
}

/** Gone for good (a privacy request). */
export function removeContact(id: string) {
  save(load().filter((c) => c.id !== id));
}

export const newContactId = () => `c${Date.now().toString(36)}`;
