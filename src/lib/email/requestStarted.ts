// "Request not finished" (config/email.ts requestUnfinished): a request sheet closed without sending. Mock only – kept in this browser; the
// backend records it later (and the 24-hour email comes from its clock).
const KEY = "simpulo:mock:requestStarted";

export interface StartedRequest {
  userId: string;
  stayId: string;
  at: string;
}

export function markRequestStarted(entry: StartedRequest | null) {
  try {
    if (entry) localStorage.setItem(KEY, JSON.stringify(entry));
    else localStorage.removeItem(KEY);
  } catch {
    // blocked storage: no reminder
  }
}

export function startedRequest(): StartedRequest | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as StartedRequest) : null;
  } catch {
    return null;
  }
}
