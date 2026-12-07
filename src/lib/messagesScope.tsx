"use client";

// Which Messages (CLAUDE.md "Owner view – Messages"): the travel view's /messages lists every chat but the owner chats; the Owner view's
// /owner/messages only the owner chats (owner ↔ crew per request) and Simpulo Support. One InboxList / ThreadView for both – the scope says
// which rows, and where a row links.
import { createContext, useContext, type ReactNode } from "react";

export type MessagesScope = "travel" | "owner";
const ScopeContext = createContext<MessagesScope>("travel");

export function MessagesScopeProvider({ scope, children }: { scope: MessagesScope; children: ReactNode }) {
  return <ScopeContext.Provider value={scope}>{children}</ScopeContext.Provider>;
}
export const useMessagesScope = () => useContext(ScopeContext);
/** Where a chat of this scope opens. */
export const messagesBase = (scope: MessagesScope) => (scope === "owner" ? "/owner/messages" : "/messages");
