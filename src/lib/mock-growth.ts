// Mock growth data: where the seeded requests came from, a plausible analytics history for /admin/growth, and two
// Houses prepared for creators who haven't claimed them yet (/claim/demo-run-club, /claim/demo-sound-bath).
// Deterministic – the same ids always get the same channel – so server and client agree and reloads look the same.
import type { OpenEntry } from "@/config/open-house-entries";
import type { GrowthEvent, ShareChannel, VisitPlatform } from "./growth";
import type { Attribution, JoinRequest, Payment, Stay } from "./mock";

/** Seeded traffic mix; undefined = came direct (no tags). */
const SEED_CHANNELS: Array<ShareChannel | undefined> = ["instagram", "whatsapp", "instagram", "tiktok", "copy", "twitch", undefined, undefined];

/** Small stable hash of a string (FNV-1a). */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** A seeded visitor's attribution: a channel, mostly with the host's ref (they share their own House the most). */
function seedAttribution(key: string, stay: Stay | undefined): Attribution {
  const h = hash(key);
  const channel = SEED_CHANNELS[h % SEED_CHANNELS.length];
  if (!channel) return {};
  const withRef = stay && stay.hostId && h % 3 !== 0;
  return { utmSource: channel, ...(withRef && { refUserId: stay.hostId }) };
}

/** Gives every mock join request a first-touch attribution (before payments are seeded, so they inherit it). */
export function withMockAttribution(requests: JoinRequest[], stays: Stay[]): JoinRequest[] {
  return requests.map((r) => ({ ...r, ...seedAttribution(r.id, stays.find((s) => s.id === r.stayId)) }));
}

const DAY_MS = 24 * 60 * 60 * 1000;
const LISTED = new Set<Stay["status"]>(["published", "booked", "completed"]);

/**
 * The demo's channel mix (utm_source; undefined = direct): share of the visits, visit → request and request → paid. The funnel stays
 * plausible: 8–12 % of visitors ask, 30–50 % of those pay.
 */
const DEMO_CHANNELS: ReadonlyArray<{ source: ShareChannel | "google" | "youtube" | "twitch" | "email" | undefined; share: number; ask: number; pay: number }> = [
  { source: "instagram", share: 0.23, ask: 0.09, pay: 0.36 },
  // The waitlist and lifecycle emails (CLAUDE.md "E-Mail als eigener Kanal") – few, but people who already know Simpulo.
  { source: "email", share: 0.03, ask: 0.14, pay: 0.5 },
  { source: undefined, share: 0.16, ask: 0.11, pay: 0.45 },
  { source: "whatsapp", share: 0.12, ask: 0.12, pay: 0.5 },
  { source: "tiktok", share: 0.12, ask: 0.08, pay: 0.3 },
  { source: "google", share: 0.09, ask: 0.1, pay: 0.4 },
  { source: "copy", share: 0.08, ask: 0.11, pay: 0.46 },
  { source: "story", share: 0.05, ask: 0.09, pay: 0.38 },
  { source: "youtube", share: 0.04, ask: 0.08, pay: 0.33 },
  { source: "invite", share: 0.04, ask: 0.12, pay: 0.5 },
  { source: "twitch", share: 0.04, ask: 0.09, pay: 0.4 },
];

/**
 * The demo's platforms (Wachstum › Plattformen): share of the visits, push allowed – no native iOS app yet. Android web visitors ask less
 * often (a request's platform is drawn with ANDROID_WEB_ASK for Android web; a payment keeps its request's), so its funnel drops more – the signal the Android-app card watches.
 */
const DEMO_PLATFORMS: ReadonlyArray<{ platform: VisitPlatform; share: number; push: number }> = [
  { platform: "iosWeb", share: 0.47, push: 0 },
  { platform: "androidWeb", share: 0.23, push: 0.12 },
  { platform: "androidInstalled", share: 0.06, push: 0.6 },
  { platform: "desktopWeb", share: 0.24, push: 0.08 },
];
/** Android web visitors ask this much as often as the others (a request's platform is drawn with this weight). */
const ANDROID_WEB_ASK = 0.6;
function platformOf(h: number, asking = false): { platform: VisitPlatform; installed: boolean; push: boolean } {
  const weights = DEMO_PLATFORMS.map((x) => x.share * (asking && x.platform === "androidWeb" ? ANDROID_WEB_ASK : 1));
  const sum = weights.reduce((a, b) => a + b, 0);
  let pick = (((h >>> 7) % 1000) / 1000) * sum;
  const p = DEMO_PLATFORMS.find((_, i) => (pick -= weights[i]) < 0) ?? DEMO_PLATFORMS[0];
  return { platform: p.platform, installed: p.platform === "androidInstalled", push: ((h >>> 11) % 100) / 100 < p.push };
}
/** Of the iOS web visits, one in six sees the install hint; one in four of those takes it. */
const IOS_HINT_EVERY = 6;
const IOS_HINT_TAKEN_EVERY = 4;

/** The demo's traffic runs from here and grows ~3.5 % a month (visits a day at the start); the end leaves room for the dev clock. */
const DEMO_FROM = "2025-01-01";
const DEMO_TO = "2027-06-30";
const DEMO_VISITS_START = 40;
const DEMO_GROWTH = 1.035;
/** Visitors who create an account (Anmeldungen). */
const DEMO_SIGNUP_RATE = 0.045;

/**
 * Views, requests and payments as they would have been tracked – marked `seed`, never persisted. A steady daily rhythm per channel (no
 * single mock payment makes a week jump): each day's expected numbers accumulate and an event is emitted per whole one, so a week holds
 * its share. Each event belongs to a listed House, mostly with the host's ref (hosts share their own House the most).
 */
export function mockGrowthEvents({ stays }: { stays: Stay[]; joinRequests: JoinRequest[]; payments: Payment[] }): GrowthEvent[] {
  const listed = stays.filter((s) => LISTED.has(s.status) && !s.isExample).toSorted((a, b) => a.id.localeCompare(b.id));
  if (listed.length === 0) return [];
  // About one House in eight is "viewed a lot, asked little" (Wachstum › Houses): three times the visits, and its visitors rarely ask.
  const cold = (id: string) => hash(`cold-${id}`) % 8 === 0;
  const weighted = listed.flatMap((s) => (cold(s.id) ? [s, s, s] : [s]));
  const events: GrowthEvent[] = [];
  type Stage = "visits" | "requests" | "paid";
  const NAMES: Record<Stage, GrowthEvent["name"]> = { visits: "house_viewed", requests: "request_sent", paid: "payment_completed" };
  // One running total per step (so a week's sum stays smooth) and each channel's credit (which channel the next whole event goes to).
  const total: Record<Stage, number> = { visits: 0, requests: 0, paid: 0 };
  const credit: Record<Stage, number[]> = { visits: DEMO_CHANNELS.map(() => 0), requests: DEMO_CHANNELS.map(() => 0), paid: DEMO_CHANNELS.map(() => 0) };
  // Each request comes from an earlier visit of its channel, each payment from an earlier request (same House and ref) – so per House and per
  // referrer, too, paid ≤ requests ≤ visits.
  const pool: Record<"visits" | "requests", Array<Array<{ houseId: string; refUserId?: string; at: number; device: { platform: VisitPlatform; installed: boolean; push: boolean } }>>> = { visits: DEMO_CHANNELS.map(() => []), requests: DEMO_CHANNELS.map(() => []) };
  let n = 0;
  const from = Date.parse(`${DEMO_FROM}T00:00:00Z`);
  const to = Date.parse(`${DEMO_TO}T00:00:00Z`);
  for (let t = from, day = 0; t <= to; t += DAY_MS, day++) {
    const all = DEMO_VISITS_START * DEMO_GROWTH ** (day / 30.4);
    DEMO_CHANNELS.forEach((c, ci) => {
      // A small weekly wave per channel (weekends differ a little), never a jump.
      const visits = all * c.share * (1 + 0.08 * Math.sin((day * 2 * Math.PI) / 7 + ci));
      const add = { visits, requests: visits * c.ask, paid: visits * c.ask * c.pay };
      for (const stage of ["visits", "requests", "paid"] as const) {
        total[stage] += add[stage];
        credit[stage][ci] += add[stage];
      }
    });
    for (const stage of ["visits", "requests", "paid"] as const) {
      for (; total[stage] >= 1; total[stage] -= 1) {
        // The channel with the most credit – for a request or payment among those with a fresh earlier step (the last 24 h), so nothing is
        // dated back into another period.
        const fresh = (i: number) => stage === "visits" || pool[stage === "requests" ? "visits" : "requests"][i].some((e) => e.at >= t - DAY_MS);
        const order = credit[stage].map((v, i) => i).toSorted((a, b) => credit[stage][b] - credit[stage][a]);
        const ci = order.find(fresh) ?? order[0];
        credit[stage][ci] -= 1;
        const c = DEMO_CHANNELS[ci];
        const id = `seed-${stage}-${n++}`;
        const h = hash(id);
        const before = stage === "visits" ? undefined : pool[stage === "requests" ? "visits" : "requests"][ci];
        // The earlier step: one of the latest few (so not every visitor of a House asks); the step follows it within hours – both land in the
        // same period.
        const fresh24 = before ? before.map((e, i) => i).filter((i) => before[i].at >= t - DAY_MS) : [];
        // A request skips the visits of a cold House (3 times in 4); a payment follows its request as it is.
        const warm = stage === "requests" ? fresh24.filter((i) => !cold(before![i].houseId) || h % 4 === 0) : fresh24;
        const recent = warm.length > 0 ? warm : fresh24;
        const prior = before && recent.length > 0 ? before.splice(recent[Math.max(0, recent.length - 1 - (h % Math.min(recent.length, 3)))], 1)[0] : undefined;
        const stay = weighted[h % weighted.length];
        const at = prior ? prior.at + (1 + (h % 4)) * 30 * 60 * 1000 : t + (1 + ((h >>> 4) % 22)) * 60 * 60 * 1000;
        const origin = prior ? { ...prior, at, ...(stage === "requests" && { device: platformOf(h, true) }) } : { houseId: stay.id, at, device: platformOf(h), ...(c.source !== undefined && h % 3 !== 0 && { refUserId: stay.hostId }) };
        if (stage !== "paid") {
          const mine = pool[stage][ci];
          mine.push(origin);
          if (mine.length > 60) mine.shift();
        }
        events.push({
          id,
          name: NAMES[stage],
          at: new Date(at).toISOString(),
          houseId: origin.houseId,
          ...(c.source && { utmSource: c.source }),
          ...(origin.refUserId && { refUserId: origin.refUserId }),
          ...origin.device,
          // Simpulo's part of a paid share: the guest fee, here 26–47 €.
          ...(stage === "paid" && { revenue: 26 + (h % 22), currency: "EUR" }),
          seed: true,
        });
        if (stage === "visits" && origin.device.platform === "iosWeb" && h % IOS_HINT_EVERY === 0) {
          const hint = { at: new Date(at + 5 * 60 * 1000).toISOString(), ...origin.device, seed: true as const };
          events.push({ id: `${id}-hint`, name: "install_hint_shown", ...hint });
          if ((h >>> 3) % IOS_HINT_TAKEN_EVERY === 0) events.push({ id: `${id}-hint-ok`, name: "install_hint_accepted", ...hint });
        }
      }
    }
  }
  // Anmeldungen (auth_completed, Wachstum › Überblick): about 4.5 % of a day's visitors create an account, spread over the channels like the
  // visits; about two in five of them ask about a House afterwards – marked by its houseId (the demo has no user ids; real events link by user).
  let signupTotal = 0;
  let signups = 0;
  for (let t = from, day = 0; t <= to; t += DAY_MS, day++) {
    signupTotal += DEMO_VISITS_START * DEMO_GROWTH ** (day / 30.4) * DEMO_SIGNUP_RATE;
    for (; signupTotal >= 1; signupTotal -= 1) {
      const id = `seed-signup-${signups++}`;
      const h = hash(id);
      let pick = (h % 1000) / 1000;
      const c = DEMO_CHANNELS.find((x) => (pick -= x.share) < 0) ?? DEMO_CHANNELS[0];
      const stay = listed[h % listed.length];
      events.push({
        id,
        name: "auth_completed",
        at: new Date(t + (1 + ((h >>> 3) % 22)) * 60 * 60 * 1000).toISOString(),
        ...(c.source && { utmSource: c.source }),
        ...(h % 5 < 2 && { houseId: stay.id }),
        seed: true,
      });
    }
  }
  events.push(...mockNoResults(from, to), ...mockEntries(from, to), ...mockShareCards(from, to));
  return events.toSorted((a, b) => a.at.localeCompare(b.at));
}

/** Prepared from a creator's post, waiting to be claimed. No host until then (hostId ""). */
export const mockClaimableStays: Stay[] = [
  {
    id: "s-claim-1",
    slug: "lisbon-run-club-house",
    title: "Lisbon Run Club House",
    hostId: "",
    vibe: "fitness",
    language: "en",
    city: "Santos",
    region: "Lisbon, Portugal",
    location: { city: "Lisbon", country: "Portugal", area: "Santos" },
    lat: 0,
    lng: 0,
    mapPreviewUrl: "",
    startDate: "2027-03-08",
    endDate: "2027-03-22",
    spotsTotal: 6,
    spotsFilled: 1,
    budgetPerPerson: { min: 550, max: 750 },
    currency: "EUR",
    accommodationStatus: "open",
    description: "Two weeks of morning runs along the Tejo, track sessions twice a week and long Sunday runs to Cascais.",
    whyText: "Two weeks of morning runs along the Tejo, track sessions twice a week and long Sunday runs to Cascais.",
    dayText: "",
    lookingForText: "",
    houseRules: [],
    interests: [],
    status: "draft_unclaimed",
    acceptingRequests: false,
    featured: false,
    createdAt: "2026-10-20T09:00:00.000Z",
    photos: ["/mock/houses/s35/1.webp", "/mock/houses/s35/3.webp"],
    claim: {
      token: "demo-run-club",
      name: "Bea Santos",
      photoUrl: "/mock/houses/s35/1.webp",
      sourceLink: "https://www.instagram.com/p/mock-run-club-lisbon/",
      createdAt: "2026-10-20T09:00:00.000Z",
    },
  },
  {
    id: "s-claim-2",
    slug: "ubud-sound-bath-retreat",
    title: "Ubud Sound Bath Retreat",
    hostId: "",
    vibe: "wellness",
    language: "en",
    city: "Ubud",
    region: "Bali, Indonesia",
    location: { city: "Bali", country: "Indonesia", area: "Ubud" },
    lat: 0,
    lng: 0,
    mapPreviewUrl: "",
    startDate: "2027-04-12",
    endDate: "2027-04-26",
    spotsTotal: 5,
    spotsFilled: 1,
    currency: "EUR",
    accommodationStatus: "open",
    description: "Sound healing every evening, slow mornings in the rice fields and a shared villa in Ubud.",
    whyText: "Sound healing every evening, slow mornings in the rice fields and a shared villa in Ubud.",
    dayText: "",
    lookingForText: "",
    houseRules: [],
    interests: [],
    status: "draft_unclaimed",
    acceptingRequests: false,
    featured: false,
    createdAt: "2026-10-24T15:30:00.000Z",
    photos: ["/mock/houses/s30/1.webp", "/mock/houses/s30/3.webp"],
    claim: {
      token: "demo-sound-bath",
      name: "Kadek Ayu",
      photoUrl: "/mock/houses/s30/3.webp",
      sourceLink: "https://www.tiktok.com/@mock.soundbath/video/1",
      createdAt: "2026-10-24T15:30:00.000Z",
    },
  },
];

/**
 * Searches without a result (Admin › Analyse › Orte, "Gesucht, nicht gefunden"): 15 places people looked for, with how often (weight per
 * month) and where the searchers come from – only the country, nothing else (CLAUDE.md "Analyse › Orte"). Spread over the demo's days.
 */
const NO_RESULTS: readonly (readonly [string, number, readonly string[]])[] = [
  ["Da Nang", 34, ["Germany", "Australia", "United Kingdom"]],
  ["Medellín", 29, ["United States", "Canada", "Germany"]],
  ["Bodrum", 21, ["Germany", "Netherlands", "Türkiye"]],
  ["Austin", 18, ["United States", "Canada"]],
  ["Cape Town", 17, ["United Kingdom", "Germany", "South Africa"]],
  ["Tulum", 16, ["United States", "Canada", "Mexico"]],
  ["Madeira", 14, ["Germany", "Portugal", "Netherlands"]],
  ["Hoi An", 12, ["Australia", "Germany"]],
  ["Oaxaca", 11, ["United States", "Germany"]],
  ["Tbilisi", 10, ["Germany", "Poland", "Israel"]],
  ["Siargao", 9, ["Australia", "Philippines"]],
  ["Taghazout", 8, ["France", "United Kingdom", "Germany"]],
  ["Kyoto", 7, ["United States", "Germany"]],
  ["Buenos Aires", 6, ["Spain", "Germany"]],
  ["Sri Lanka", 5, ["United Kingdom", "Australia"]],
];
/**
 * The entries into Open a House (CLAUDE.md "Einstiege in Open a House"): per month how many open the flow from each entry and the share that
 * publishes a House – demo values, so Admin › Analyse › Einstiege has something to compare.
 */
const ENTRY_RATES: readonly [OpenEntry, number, number][] = [
  ["emptySearch", 22, 0.12],
  ["fullHouse", 14, 0.18],
  ["declined", 9, 0.14],
  ["chatNext", 7, 0.35],
  ["doItAgain", 10, 0.42],
  ["hostAnother", 6, 0.5],
  ["profileNext", 5, 0.2],
  ["planWith", 4, 0.3],
];
export function mockEntries(from: number, to: number): GrowthEvent[] {
  const out: GrowthEvent[] = [];
  const days = Math.max(1, Math.round((to - from) / DAY_MS));
  for (const [entry, perMonth, rate] of ENTRY_RATES) {
    const count = Math.round((perMonth * days) / 30.4);
    for (let i = 0; i < count; i++) {
      const h = hash(`oe-${entry}-${i}`);
      const at = from + (h % days) * DAY_MS + ((h >>> 5) % 86_400_000);
      out.push({ id: `ev-oe-${entry}-${i}`, name: "open_house_entry", at: new Date(at).toISOString(), entry, seed: true });
      if ((h >>> 9) % 1000 < rate * 1000) out.push({ id: `ev-oe-${entry}-${i}-p`, name: "house_published", at: new Date(at + 3_600_000).toISOString(), entry, seed: true });
    }
  }
  return out;
}

/**
 * Share cards (CLAUDE.md "Teilen aus der App", Admin › Marketing › Teilen), the last 90 days: per card the prompts shown a month (friend has no
 * prompt – its shares come from the invite sheet), the share rate, the visitors per shared link and the signups per visitor. Each visit and
 * signup carries the card (shareCard) and the channel the link went out on.
 */
const SHARE_CARD_RATES: ReadonlyArray<[card: string, prompts: number, rate: number, visits: number, signup: number]> = [
  ["house", 60, 0.42, 6, 0.08],
  ["going", 90, 0.18, 3, 0.1],
  ["memory", 30, 0.35, 7, 0.07],
  ["friend", 0, 0, 2, 0.3],
];
const FRIEND_SHARES_PER_MONTH = 24;
const SHARE_CARD_CHANNELS: ShareChannel[] = ["whatsapp", "story", "copy", "whatsapp", "messages"];
function mockShareCards(from: number, to: number): GrowthEvent[] {
  const out: GrowthEvent[] = [];
  const start = Math.max(from, to - 90 * DAY_MS);
  const days = Math.max(1, Math.round((to - start) / DAY_MS));
  for (const [card, prompts, rate, visits, signup] of SHARE_CARD_RATES) {
    const shown = Math.round((prompts * days) / 30.4);
    for (let i = 0; i < shown; i++) {
      const h = hash(`sp-${card}-${i}`);
      out.push({ id: `ev-sp-${card}-${i}`, name: "share_prompt_shown", at: new Date(start + (h % days) * DAY_MS + ((h >>> 5) % 86_400_000)).toISOString(), card, seed: true });
    }
    const shares = card === "friend" ? Math.round((FRIEND_SHARES_PER_MONTH * days) / 30.4) : Math.round(shown * rate);
    for (let i = 0; i < shares; i++) {
      const h = hash(`ss-${card}-${i}`);
      const at = start + (h % days) * DAY_MS + ((h >>> 5) % 86_400_000);
      const channel = SHARE_CARD_CHANNELS[(h >>> 3) % SHARE_CARD_CHANNELS.length];
      out.push({ id: `ev-ss-${card}-${i}`, name: "link_shared", at: new Date(at).toISOString(), card, channel, seed: true });
      const n = Math.max(0, visits - 2 + ((h >>> 7) % 5));
      for (let v = 0; v < n; v++) {
        const hv = hash(`sv-${card}-${i}-${v}`);
        const vat = at + (1 + (hv % 72)) * 3_600_000;
        if (vat > to) continue;
        out.push({ id: `ev-sv-${card}-${i}-${v}`, name: "share_visit", at: new Date(vat).toISOString(), card, shareCard: card, utmSource: channel, seed: true });
        if ((hv >>> 9) % 1000 < signup * 1000) out.push({ id: `ev-su-${card}-${i}-${v}`, name: "auth_completed", at: new Date(vat + 600_000).toISOString(), shareCard: card, utmSource: channel, seed: true });
      }
    }
  }
  return out;
}

/** The way taken (CLAUDE.md "Explore-Suche ohne Treffer"): about 20 % "Tell me", 10 % open a House, 20 % close by, 10 % same vibe, 40 % none. */
const WAYS = ["notify", "notify", "open", "close_by", "close_by", "same_vibe", "none", "none", "none", "none"] as const;
function mockNoResults(from: number, to: number): GrowthEvent[] {
  const out: GrowthEvent[] = [];
  const days = Math.max(1, Math.round((to - from) / DAY_MS));
  for (const [query, perMonth, countries] of NO_RESULTS) {
    const count = Math.round((perMonth * days) / 30.4);
    for (let i = 0; i < count; i++) {
      const h = hash(`nr-${query}-${i}`);
      out.push({ id: `ev-nr-${hash(query)}-${i}`, name: "search_no_results", at: new Date(from + (h % days) * DAY_MS + ((h >>> 5) % 86_400_000)).toISOString(), query, country: countries[(h >>> 3) % countries.length], way: WAYS[(h >>> 7) % WAYS.length], seed: true });
    }
  }
  return out;
}
