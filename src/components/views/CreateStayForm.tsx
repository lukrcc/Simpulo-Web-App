"use client";


import { newSeriesId, nextSeasonNumber, seasonBaseTitle, seriesOf } from "@/lib/data/series";
import { formatsOf, ideasOf } from "@/lib/formats";
import { MOCK_IDEAS } from "@/lib/data/provenIdeas";
import { USES_MOCK_DATA } from "@/lib/appMode";
import { TemplatePublished } from "@/components/create/TemplatePublished";
import { setFlowBack, useStepHistory } from "@/lib/flowSteps";
import { FlowShell } from "@/components/flow/FlowShell";
import { SimpuloPlacesStep } from "@/components/create/SimpuloPlacesStep";
import { CreatorFilmingStep, CreatorFormatsStep, CreatorSizeStep } from "@/components/creator/CreatorSteps";
import { hasCreatorTheme, sizeKey } from "@/lib/creator";
import { type ReviewRow, BedroomsStep, HousePrefsStep, FindPlaceLinks, DateModeStep, FinishJoinStep, FinishOfferStep, FinishPhotoStep, FinishTitleStep, HouseVibeStep, PlaceLinkStep, PlacePickStep, LengthStep, MonthStep, PlaceChoiceStep, PriceRoomsStep, ReviewStep, SourceLogo, StartStep, useAutoTitle, WherePickStep, YourCrewStep } from "@/components/create/NewFlowSteps";
import { confirmContact, patchOnboarding } from "@/lib/admin/store";
import { cleanSpace } from "@/config/space";
import { useDepthChoice } from "@/config/platform";
import { depthLocked } from "@/lib/depth";
import { suggestedDepth } from "@/config/depth";
import Link from "next/link";
import { Eye, UserPlus } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMessages, useTranslations } from "next-intl";
import { Suspense, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import {
  AccommodationDetail,
  CoverStep,
  CrewGroupDetail,
  CrewStep,
  DatesDetail,
  DetailsList,
  ExtrasStep,
  SpaceStep,
  HostDetail,
  LanguagesDetail,
  LookingForDetail,
  PhotosDetail,
  HouseTypeStep,
  PlaceSaveStep,
  PriceStep,
  DepthStep,
  ProfileNote,
  RulesDetail,
  SourceStep,
  TemplatePicker,
  extrasAdded,
  TitleDetail,
  VibeStep,
  WhereStep,
  WhyDetail,
  useTitleSuggestions,
  type StepProps,
} from "@/components/create/HouseSteps";
import { hasCoverPhoto,
  AGAIN_PARAM,
  answeredSteps,
  WITH_PARAM,
  SEASON_PARAM,
  runAgainForm,
  formatForm,
  ideaForm,
  EDIT_REQUIRED_STEPS,
  EXTRAS,
  EXTRAS_STEP,
  INVITE_STEP,
  INVITE_PARAM,
  REQUIRED_STEPS,
  SOURCE_STEP,
  WINDOW_PARAM,
  placeForm,
  placeRent,
  rentSourceOf,
  monthBounds,
  flowRequired,
  againForm,
  clearDraft,
  currencyOf,
  detailsFor,
  fieldId,
  firstOpenStep,
  formFromStay,
  hasContent,
  initialForm,
  templateForm,
  invitesOf,
  isDetail,
  kindBudget,
  prefillOf,
  simpuloRent,
  readDrafts,
  draftById,
  newDraftId,
  hostAgainForm,
  stepsLeftOf,
  type Draft,
  readTemplates,
  removeTemplate,
  saveTemplate,
  stepErrors,
  titleMaxFor,
  toInput,
  todayString,
  writeDraft,
  findPlaceDraft,
  type FieldError,
  type FieldErrors,
  type FieldKey,
  type FormState,
  type HouseTemplate,
  type StepKey,
  isLink,
  mainThemeOf,
  withLayers,
} from "@/components/create/model";
import { InterestsStep, PeopleStep, useTaxonName } from "@/components/creator/TaxonomySteps";
import { availableMonthsOf } from "@/lib/simpuloPlaces";
import { ENTRY_PARAM, isOpenEntry, type OpenEntry } from "@/config/open-house-entries";
import { copyText } from "@/lib/clipboard";
import { useSearchDemand } from "@/components/create/SearchDemandHint";
import { OpenedInvite } from "@/components/InviteSheet";

import { useHostShare } from "@/components/share/HostShareTools";
import { checkPlaceLink } from "@/lib/data/placeSearchSources";
import { BAR_PARTS, OPEN_HOUSE_STEPS, openHouseSteps } from "@/config/open-house-steps";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { HouseCard } from "@/components/HouseCard";
import { PayoutSetupSheet } from "@/components/payouts/PayoutSetup";
import { usePayoutAccount } from "@/lib/payments/hooks";
import { Button } from "@/components/ui/ActionButton";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { useFeatureFlag } from "@/lib/featureFlags";
import { useFormat } from "@/i18n/format";
import { accommodationOf } from "@/config/accommodation";
import { findUser, getCrew, getCurrentUser, houseInviteUrl, isCrewMember, useStore, type PersonEntry } from "@/lib/store";
import { friendsOf, livedWithPeople, yourPeople } from "@/lib/yourPeople";
import { maxCrewOf, placeById, placesOf, windowsOf } from "@/lib/ownPlaces";
import { nightsBetween } from "@/lib/utils";
import { locationOf } from "@/lib/catalog";
import type { Vibe } from "@/lib/mock";
import { DURATION_STEPS } from "@/config/durations";
import { coversFromHouses } from "@/lib/coverSuggestions";
import type { Stay, User } from "@/lib/types";
import { cn } from "@/lib/utils";
import { usePreferredCurrency } from "@/lib/usePreferredCurrency";
import { useMonthName } from "@/components/explore/SearchFields";
import { useVisualViewport } from "@/lib/useVisualViewport";
import { useCodeGate } from "@/components/consent/Agreements";
import { useRequireVerified } from "@/lib/verification";

const noSubscribe = () => () => {};

/**
 * `claimFor` (Admin › Launch › Onboarding, paths B/C): an admin builds the House for an Akquise contact – on "Open" it becomes a private
 * prepared House (no host, never on Explore) with a claim link, and the admin goes back to the onboarding list. `founding` (path A, their
 * Founding-Link): the House is theirs; opening it makes them a Founding Host and confirms the contact in Akquise.
 */
export function CreateStayForm({ claimFor, founding }: { claimFor?: { contactId: string; name: string }; founding?: { contactId: string } } = {}) {
  // The page is prerendered with an empty form. After hydration the flow remounts once and reads the saved draft
  // and templates – reading them during hydration itself would mismatch the server HTML.
  const hydrated = useSyncExternalStore(noSubscribe, () => true, () => false);
  return <CreateWizard key={hydrated ? "restored" : "initial"} restore={hydrated} claimFor={claimFor} founding={founding} />;
}

/** The same flow, filled with an existing House; it opens on the list of details and "Save" updates it. Host only. */
export function EditStayForm({ stay }: { stay: Stay }) {
  return <CreateWizard restore={false} editing={stay} />;
}


/** Scrolls a field into view and focuses its first control. */
function focusField(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  const control = el.matches("input, textarea, select, button") ? el : el.querySelector<HTMLElement>("input:not([type=hidden]), textarea, select, button");
  control?.focus({ preventScroll: true });
}

function CreateWizard({ restore, editing, claimFor, founding }: { restore: boolean; editing?: Stay; claimFor?: { contactId: string; name: string }; founding?: { contactId: string } }) {
  const store = useStore();
  const requireAuth = useRequireAuth();
  const router = useRouter();
  const showToast = useToast();
  const t = useTranslations("create");
  const tErrors = useTranslations("create.errors");
  const tDraft = useTranslations("growth.draft");
  const tDetails = useTranslations("create.details");
  const tModel = useTranslations("house.model");
  const tDepth = useTranslations("create.depth");
  const tHome = useTranslations("create.home");
  const format = useFormat();
  const monthName = useMonthName();
  const hostPremium = useFeatureFlag("hostPremium");
  const offerOn = useFeatureFlag("offerSomething");
  const details = detailsFor(hostPremium);
  // Social depth (config/platform.ts): its step only while the choice is on; fixed after the first booking (lib/depth.ts).
  const depthOn = useDepthChoice();
  // A new House: one step, one question (config/open-house-steps.ts) – which steps apply follows the answers ("I have a place", one's own place).
  const newFlowOf = (f: FormState) => openHouseSteps({ placeMode: f.placeMode, ownPlace: Boolean(f.placeId), simpuloPlace: Boolean(f.simpuloPlaceId), depthOn, hasPlace: f.placeSource === "link" || f.placeSource === "simpulo", linkPlace: f.placeSource === "link", flexible: f.datesMode !== "exact", offer: offerOn, creator: (editing ? hasCreatorTheme([f.vibe, ...f.moreVibes]) : f.people.includes("creators")) }).map((s) => s.id as StepKey);
  const depthIsLocked = editing ? depthLocked(editing, store) : false;
  /** Where an optional detail leads back to: the list when editing, "Ready to open?" for a new House. */
  const home: StepKey = editing ? "details" : "ready";
  const preferredCurrency = usePreferredCurrency();

  const minSpots = editing ? Math.max(2, editing.spotsFilled) : 2;
  const messages = useMessages();
  const [starters] = useState(() => Object.values(messages.create.starters).flatMap((s) => s.lookingFor));
  const me = getCurrentUser(store);
  /** A link's answers count as done: the flow starts at the first step that isn't. */
  const startFor = (filled: FormState) => firstOpenStep({ form: filled, me, minSpots, today: todayString(), starters, place: store.places.find((p) => p.id === filled.placeId) }, newFlowOf(filled).filter((k) => k !== "ready"));

  // No resuming by itself (CLAUDE.md "Start a House – mehrere Drafts"): /create always opens at step 0, where the last edited draft waits as
  // "Continue". Only a draft's own link (/create?draft=<id>, from Manage › Hosting) goes straight back to its step.
  const [draft] = useState<Draft | null>(() => {
    if (!restore || editing) return null;
    const id = new URLSearchParams(window.location.search).get("draft");
    return id ? draftById(id) : null;
  });
  // Which draft this flow writes to – a new one unless a draft was opened; "From scratch", a template and the top bar start another.
  const [draftId, setDraftId] = useState(() => draft?.id ?? (restore ? newDraftId() : ""));
  // A draft is saved only once a question was answered by hand (CLAUDE.md "Start a House – Schritt 0 in zwei Reihen"): opening /create, a
  // link's prefill (?place=…), a template or "Host again" alone write nothing – an opened draft is answered already.
  const [answered, setAnswered] = useState(() => Boolean(draft));
  // The vibe is optional (CLAUDE.md "Karten radikal vereinfacht"): until a card is tapped, Next reads "Skip" (Balanced stays).
  const [vibePicked, setVibePicked] = useState(false);
  // Step 0's "Continue" card: the last edited draft (not the one open now).
  // Step 0's draft cards: every draft of this person, the newest first (CLAUDE.md "Start a House – Schritt 0").
  const [drafts, setDrafts] = useState<Draft[]>(() => (restore && !editing && !draft ? readDrafts() : []));
  // A jump from the review (CLAUDE.md "Sprünge aus dem Review"): the steps of the row it opened; confirmed there, straight back to the review.
  const [jump, setJump] = useState<readonly StepKey[] | null>(null);
  // Read here on a full page load; after a client-side navigation the URL only arrives through LinkParams below.
  const [prefill] = useState(() => (restore && !editing ? prefillOf(window.location.search, todayString(), store.places, store.stays) : null));
  const [prefillApplied, setPrefillApplied] = useState(prefill !== null);
  // The steps a start (a link, a copy, Do it again, a window) already answered: the flow skips them and doesn't count them – the progress
  // shows the steps really left (CLAUDE.md "Einstiege in Open a House").
  const answeredBy = (filled: FormState): StepKey[] => {
    const ctx = { me, minSpots, today: todayString(), starters, place: store.places.find((p) => p.id === filled.placeId) };
    return answeredSteps({ ...ctx, form: filled }, { ...ctx, form: initialForm, place: undefined }, newFlowOf(filled).filter((k) => k !== "ready"));
  };
  // A Suggested House's steps all count (they stay reachable and show in the progress – the review is the last of them).
  const [skip, setSkip] = useState<ReadonlySet<StepKey>>(() => new Set(prefill && !editing && !prefill.templateId ? answeredBy({ ...initialForm, ...prefill }) : []));
  // Which entry opened the flow (?entry=, the event open_house_entry) – it goes with the published House.
  const [entry, setEntry] = useState<OpenEntry | null>(null);
  const [continuing, setContinuing] = useState<string | null>(draft ? draft.savedAt : null);
  // A draft comes back by itself (CLAUDE.md "Start a House – Draft automatisch"); a link's own answers (place, month, theme) go over it.
  const [form, setForm] = useState<FormState>(() => (editing ? formFromStay(editing) : draft ? { ...draft.form, ...(prefill && !prefill.templateId ? prefill : {}) } : { ...initialForm, ...prefill }));
  // Editing from Manage's "Your House page" list (?detail=space | extras): straight to that part, its button back to the list.
  const [detailParam] = useState<StepKey | null>(() => {
    if (!editing || typeof window === "undefined") return null;
    const detail = new URLSearchParams(window.location.search).get("detail");
    // From the House area's Manage (CLAUDE.md "House-Bereich mit Reitern"): price, rooms, rules, dates – each straight to its part.
    const from: Record<string, StepKey> = { space: "space", extras: EXTRAS_STEP, price: "crew", rooms: "kind", rules: "rules", dates: "where" };
    return detail ? (from[detail] ?? null) : null;
  });
  // ?step=review with a template: straight to the last step; the steps before stay reachable through Back (filled in).
  const reviewOf = (filled: Partial<FormState>, params: URLSearchParams) => Boolean(filled.templateId) && params.get("step") === "review";
  const [step, setStep] = useState<StepKey>(() =>
    // A draft goes on at the step it was left at (if that step is still in its flow).
    editing ? (detailParam ?? "details") : draft ? (newFlowOf(draft.form).includes(draft.step) ? draft.step : startFor(draft.form)) : prefill ? (reviewOf(prefill, new URLSearchParams(window.location.search)) ? "ready" : startFor({ ...initialForm, ...prefill })) : "start",
  );
  // The steps of this form (a new House: the flow; editing: its own list), and the optional details behind them.
  const flowAll = newFlowOf(form);
  const flowSteps0: StepKey[] = flowAll.filter((k) => k !== "ready");
  const requiredSteps: readonly StepKey[] = editing ? flowRequired(EDIT_REQUIRED_STEPS, depthOn) : flowSteps0;
  const steps: StepKey[] = [...requiredSteps, ...details];
  const [templates, setTemplates] = useState<HouseTemplate[]>(() => (restore && !editing ? readTemplates() : []));
  // Opened: the success screen, and how many heard first.
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [notified, setNotified] = useState(0);
  // "Invite by link": the token of the link made with the House – copied from the success screen.
  const [linkToken, setLinkToken] = useState<string | null>(null);
  // A required answer opened from the list (editing): its button leads back to the list.
  const [fromList, setFromList] = useState(detailParam !== null);
  // "Open again" (/create?again=<House>): applied once the user and that House are known (the user is restored
  // after hydration), over any draft.
  const [againId, setAgainId] = useState<string | null>(null);
  const [againApplied, setAgainApplied] = useState(false);
  const [runSeason, setRunSeason] = useState(false);
  const [formatId, setFormatId] = useState<string | null>(null);
  const [formatApplied, setFormatApplied] = useState(false);
  // …with ?with=a,b: only those of the old crew picked (the mutual choices).
  const [againWith, setAgainWith] = useState<string[] | null>(null);
  // "Invite to a House" from People (/create?invite=<user>): that person is invited on publish, once they're known.
  const [inviteIds, setInviteIds] = useState<string[]>([]);
  const [inviteApplied, setInviteApplied] = useState(false);
  // "Open a window" (/create?window=<place>): applied once the user and their place are known, over any draft.
  const [windowId, setWindowId] = useState<string | null>(null);
  const [windowApplied, setWindowApplied] = useState(false);
  // "Host from your place": a new flow of a host with saved places starts with the choice (once, before step 1).
  const [sourceAsked, setSourceAsked] = useState(false);
  // A field to focus once the step it is on has rendered (set from event handlers).
  const pendingFocus = useRef<string | null>(null);
  const priceLinkRead = useRef(false);
  function readLinkParams(params: URLSearchParams) {
    // A draft's link after a client-side navigation (the URL only arrives here): that draft, at its step.
    const linkedDraft = params.get("draft");
    if (linkedDraft && linkedDraft !== draftId) {
      const found = draftById(linkedDraft);
      if (found) return continueDraft(found);
    }
    setAgainId(params.get(AGAIN_PARAM));
    setAgainWith(params.get(WITH_PARAM)?.split(",").filter(Boolean) ?? null);
    setRunSeason(params.get(SEASON_PARAM) === "1");
    setFormatId(params.get("format"));
    setInviteIds(params.get(INVITE_PARAM)?.split(",").filter(Boolean) ?? []);
    const from = params.get(ENTRY_PARAM);
    if (isOpenEntry(from) && from !== entry && !editing) {
      setEntry(from);
      store.track("open_house_entry", { entry: from });
    }
    setWindowId(params.get(WINDOW_PARAM));
    // "Add a host fee" (Payouts, share hosts): straight to "Crew and price", the host fee field focused.
    // Once – the address changes with every step now (?at=), and this runs again on each change.
    if (params.get("step") === "price" && !editing && !priceLinkRead.current) {
      priceLinkRead.current = true;
      pendingFocus.current = fieldId("hostFee");
      setStep("price");
    }
    const linked = prefillOf(params.toString(), todayString(), store.places, store.stays);
    if (linked && !prefillApplied) {
      setPrefillApplied(true);
      // A draft is on: the link's answers go over it, the step stays where the draft was.
      if (continuing !== null && !linked.templateId) return setForm((f) => ({ ...f, ...linked }));
      const filled = linked.templateId ? { ...initialForm, ...linked } : { ...form, city: "", ...linked };
      setForm(filled);
      setContinuing(null);
      setSkip(new Set(linked.templateId ? [] : answeredBy(filled)));
      setStep(reviewOf(linked, params) ? "ready" : startFor(filled));
    }
  }
  // Errors show once a field was left (touched) or moving on was tried on its step.
  const [touched, setTouched] = useState<ReadonlySet<FieldKey>>(() => new Set());
  const [attempted, setAttempted] = useState<ReadonlySet<StepKey>>(() => new Set());
  const bodyRef = useRef<HTMLDivElement>(null);
  const shownStep = useRef(step);
  const [previewOpen, setPreviewOpen] = useState(false);
  // Read on the client only: the page is prerendered, and a clock value must not be baked into it.
  // "" (server / hydration) simply means "no earliest date yet".
  const today = useSyncExternalStore(noSubscribe, todayString, () => "");
  // The House being repeated: from the link, or from a restored draft that started as one.
  const againSourceId = againId ?? (form.againFrom || null);
  const againSource = againSourceId && me ? store.stays.find((s) => s.id === againSourceId && isCrewMember(store, s, me.id)) : undefined;
  // Who can be invited on publish: the host's people (lived together, both confirmed; not removed or blocked – lib/yourPeople.ts).
  const yours = useMemo(() => (!me || editing ? [] : yourPeople(store, me.id)), [store, me, editing]);
  // …and the crew of the House a "Keep the crew together" / Do it again starts from (they lived – or live – with the host).
  const crewOfSource: PersonEntry[] = !me || !againSource ? [] : getCrew(store, againSource).filter((u) => u.id !== me.id && !yours.some((p) => p.user.id === u.id)).map((u) => ({ user: u, houses: [againSource] }));
  // …and whoever a link asks for (?invite=a,b, "Plan a House with {name}") among the host's connections: friends, the people lived with.
  const linkedPeople: PersonEntry[] = !me
    ? []
    : inviteIds.flatMap((id) => {
        if (id === me.id || yours.some((p) => p.user.id === id) || crewOfSource.some((p) => p.user.id === id)) return [];
        const user = findUser(store, id);
        return user && [...friendsOf(store, me.id), ...livedWithPeople(store, me.id)].some((f) => f.id === id) ? [{ user, houses: [] }] : [];
      });
  const invitePeople: PersonEntry[] = [...yours.map((p) => ({ user: p.user, houses: [p.house] })), ...crewOfSource, ...linkedPeople];
  // "Host from your place": the host's saved places, and how many windows each has had.
  const placeRecords = { places: store.places, stays: store.stays };
  // Built for someone else (admin mode): never the admin's own places.
  const myPlaces = editing || claimFor ? [] : placesOf(placeRecords, me?.id);
  const windowCounts = Object.fromEntries(myPlaces.map((p) => [p.id, windowsOf(placeRecords, p.id).length]));
  /** The newest window of a place – "Open a window" starts from its theme, title and texts. */
  const lastWindowOf = (placeId: string) => windowsOf(placeRecords, placeId).at(-1);
  // Inviting happens after publishing, in "Fill your House" (components/InviteSheet: Your people, Saved, who's in for it, search, the link);
  // the old crew of "Do it again" and a ?invite= person are picked there already. No invite step inside the flow any more.
  const hasInviteStep = false;
  if (againId && againSource && !againApplied) {
    setAgainApplied(true);
    const crewIds = getCrew(store, againSource)
      .map((u) => u.id)
      .filter((id) => id !== me?.id && (!againWith || againWith.includes(id)) && invitePeople.some((p) => p.user.id === id));
    // Everything of the old House but the dates – the flow starts at "Where and when".
    // "Run it again" (CLAUDE.md "Houses als Serien"): the next season – its series (a new one when the House had none), "<Series> · Season N".
    const series = runSeason ? seriesOf(store.stays, againSource.seriesId) : null;
    const filled = runSeason
      ? runAgainForm(againSource, crewIds, series?.title ?? seasonBaseTitle(againSource.title), againSource.seriesId ?? newSeriesId(againSource), nextSeasonNumber(store.stays, againSource.seriesId))
      : againForm(againSource, crewIds);
    setForm(filled);
    setContinuing(null);
    setSkip(new Set(answeredBy(filled)));
    setStep(startFor(filled));
  }
  // "Run this" (CLAUDE.md "Community-Formate"): ?format=<id> – theme, rules, flow and kind of place from the format; place and dates new.
  if (formatId && !formatApplied && today) {
    const format = ideasOf(formatsOf(store, today, Date.parse(`${today}T12:00:00Z`)), USES_MOCK_DATA ? MOCK_IDEAS : []).find((f) => f.id === formatId);
    const source = format && store.stays.find((s) => s.id === format.sourceId);
    if (format) {
      setFormatApplied(true);
      // An idea without a House behind it (mock ideas) is read from the idea itself.
      const filled = source ? formatForm(source, format) : ideaForm(format);
      setForm(filled);
      setContinuing(null);
      setSkip(new Set(answeredBy(filled)));
      setStep(startFor(filled));
    }
  }
  const windowPlace = windowId && me ? myPlaces.find((p) => p.id === windowId) : undefined;
  if (windowPlace && !windowApplied) {
    setWindowApplied(true);
    const filled = placeForm(windowPlace, lastWindowOf(windowPlace.id));
    setForm(filled);
    setSkip(new Set(answeredBy(filled)));
    setContinuing(null);
    setSourceAsked(true);
    setStep(startFor(filled));
  }
  // No start page "Host from your place?" any more (CLAUDE.md "Open-a-House-Flow neu"): saved places are a choice in "The place".
  void sourceAsked;
  // ?invite=a,b ("Plan a House with {name}", the crew kept together): picked in "Fill your House".
  const linkedInvites = inviteIds.filter((id) => invitePeople.some((p) => p.user.id === id));
  if (linkedInvites.length > 0 && !inviteApplied) {
    setInviteApplied(true);
    setForm((f) => ({ ...f, inviteIds: [...linkedInvites.filter((id) => !f.inviteIds.includes(id)), ...f.inviteIds] }));
  }
  // Who "Fill your House" starts with picked: the old crew (Do it again) or the ?invite= person.
  const preselect = invitesOf(form, invitePeople);
  // The saved place this House is a window of (form.placeId) – its rental period, rent and free rooms.
  const ownPlace = placeById(placeRecords, form.placeId);
  const errorsOf = (key: StepKey): FieldErrors => stepErrors(key, { form, me, minSpots, today, editing, starters, place: ownPlace });
  const titleMax = titleMaxFor(editing);
  const titleIdeas = useTitleSuggestions(form, titleMax);
  // A new House's title makes itself (theme + place + how long, CLAUDE.md "Start a House – vier Schritte") until it's typed over.
  const autoTitle = useAutoTitle(form);
  const input = () => toInput(form, { me, editing, today, fallbackTitle: (editing ? "" : autoTitle) || titleIdeas[0] || "", preferredCurrency, depthOn, place: placeById(store, form.simpuloPlaceId) });
  const suggestions = useMemo(() => coversFromHouses(store.stays, { vibe: form.vibe, city: form.city, region: form.region }), [store.stays, form.vibe, form.city, form.region]);

  // Autosave: every change is the draft (not while it's still open which one it'll be, not once opened, and never when editing).
  const ownerId = me?.id ?? null;
  useEffect(() => {
    if (!restore || editing || openedId || !draftId || !answered || !hasContent(form)) return;
    // A new draft with a place an open one already has (CLAUDE.md "Start a House – Einstieg-Fixes"): this one takes its place –
    // the same place is never two drafts, and it doesn't count against the limit.
    const known = readDrafts().some((d) => d.id === draftId);
    const same = known ? null : findPlaceDraft(form, ownerId);
    if (same && same.id !== draftId) clearDraft(same.id);
    writeDraft({ id: draftId, form, step, savedAt: new Date().toISOString(), ownerId });
  }, [form, step, restore, editing, openedId, ownerId, draftId, answered]);
  // At most ONE draft (CLAUDE.md "Start a House – Einstiegsseite wie Explore"): starting something new while a draft exists opens a small
  // sheet "Continue your draft?" – Continue, or Start new (replaces the draft). Never silent.
  const [pendingStart, setPendingStart] = useState<null | (() => void)>(null);
  const myDrafts = () => readDrafts().filter((d) => !d.ownerId || d.ownerId === ownerId);
  const fullNow = () => myDrafts().length >= 1;
  const guarded = (action: () => void) => (fullNow() ? setPendingStart(() => action) : action());

  /** A fresh form under a new draft id (the open draft stays saved as it is). */
  function freshDraft(filled: FormState) {
    setDraftId(newDraftId());
    setAnswered(false);
    setForm(filled);
    setSkip(new Set());
    setContinuing(null);
    setTouched(new Set());
    setAttempted(new Set());
    setJump(null);
  }

  /** Step 0 again, with nothing filled in – the top bar's "Start a House" from anywhere in the flow. */
  function restart() {
    if (step === "start" && !hasContent(form)) return setDrafts(readDrafts());
    freshDraft(initialForm);
    setDrafts(readDrafts());
    open("start");
  }

  /** "Continue" (step 0) or a draft's link: that draft, at the step it was left at (if that step is still in its flow). */
  function continueDraft(d: Draft) {
    setDraftId(d.id);
    setAnswered(true);
    setForm(d.form);
    setSkip(new Set());
    setContinuing(d.savedAt);
    setTouched(new Set());
    setAttempted(new Set());
    setJump(null);
    setDrafts([]);
    open(newFlowOf(d.form).includes(d.step) ? d.step : startFor(d.form));
  }

  function startOver(filled: Partial<FormState> = {}) {
    clearDraft(draftId);
    setDraftId(newDraftId());
    setAnswered(false);
    setJump(null);
    const fresh = { ...initialForm, ...filled };
    setForm(fresh);
    setStep(startFor(fresh));
    setContinuing(null);
    setTouched(new Set());
    setAttempted(new Set());
  }

  useEffect(() => {
    // A field to focus waits until its step has rendered (a link can ask for one before the step changed).
    if (pendingFocus.current && document.getElementById(pendingFocus.current)) {
      focusField(pendingFocus.current);
      pendingFocus.current = null;
    } else if (pendingFocus.current) {
      // Not there yet: the next render.
    } else if (shownStep.current !== step) {
      // A new question: its first text field is ready to type into.
      bodyRef.current?.querySelector<HTMLElement>("input:not([type=checkbox]):not([type=date]), textarea")?.focus({ preventScroll: true });
    }
    shownStep.current = step;
  });

  // A Simpulo Place picked (CLAUDE.md "Places für Nutzer"): its rooms set the price – the rent follows the dates, never typed.
  // A Simpulo Place's free months – the only ones "When?" offers.
  const simpuloPlace = form.simpuloPlaceId ? store.places.find((p) => p.id === form.simpuloPlaceId) : undefined;
  const simpuloMonths = simpuloPlace ? availableMonthsOf(simpuloPlace) : undefined;
  const patch = (changes: Partial<FormState>) => {
    // A question answered (by hand): from now on the draft saves itself.
    setAnswered(true);
    if ("houseVibe" in changes) setVibePicked(true);
    setForm((f) => {
      let next = { ...f, ...changes };
      // The three layers (CLAUDE.md "Themes in drei Ebenen"): the old theme follows people + activities (a new House only).
      if (!editing && ("people" in changes || "activities" in changes)) next = withLayers(next);
      const placeMoved = ("city" in changes || "region" in changes) && (next.city !== f.city || next.region !== f.region);
      // Another place: a Simpulo Place picked for the old one goes (its photo too, unless picked by hand) – the card's picture and place follow.
      if (placeMoved && f.simpuloPlaceId && !("simpuloPlaceId" in changes)) {
        next = { ...next, simpuloPlaceId: "", placeSource: "link", placeMode: "together", totalPrice: "", autoTotal: "", budgetTbd: true, ...(!next.photoPicked && { photos: [] }) };
      }
      // Another place: a picture from the library ("Change photo") belongs to the old place – the card takes the new place's again. An own
      // uploaded photo (data:/blob:) stays.
      if (placeMoved && next.photoPicked && (next.photos[0] ?? "").startsWith("/") && !next.simpuloPlaceId && !next.placeId && !hasCoverPhoto(next)) next = { ...next, photoPicked: false, photos: [] };
      // The cover (an upload or the idea's picture) stays first, whatever a place pick does to the photos (CLAUDE.md "Start a House – eigenes Cover").
      if (!editing && hasCoverPhoto(f) && next.coverImage?.src === f.coverImage?.src && next.photos[0] !== f.photos[0]) next = { ...next, photoPicked: true, photos: [f.photos[0], ...next.photos.filter((p) => p !== f.photos[0])] };
      // The title made by itself (a template's too) follows place, theme and length until it's typed (CLAUDE.md "Start a House – Review").
      const shapes: (keyof FormState)[] = ["city", "region", "people", "activities", "vibe", "customVibe", "ownThemeFirst", "durationStep", "datesMode", "startDate", "endDate"];
      if (!editing && !next.titleEdited && next.title && shapes.some((k) => k in changes && changes[k] !== f[k])) next = { ...next, title: "" };
      // Creator taken off the themes: its answers go too (CLAUDE.md "Creator-Unterschritte").
      if (!hasCreatorTheme([next.vibe, ...next.moreVibes]) && (next.creator || next.filming)) next = { ...next, creator: null, filming: null };
      const simpulo = next.simpuloPlaceId ? store.places.find((p) => p.id === next.simpuloPlaceId) : undefined;
      return simpulo ? { ...next, totalPrice: simpuloRent(simpulo, next, todayString()) } : next;
    });
  };

  function touch(key: FieldKey) {
    setTouched((prev) => (prev.has(key) ? prev : new Set(prev).add(key)));
  }

  function errorText(error: FieldError): string {
    if (error.key === "spots") return tErrors("spots", { min: error.min });
    if (error.key === "spotsRooms") return tErrors("spotsRooms", { max: error.max });
    if (error.key === "tooLong") return tErrors("tooLong", { max: error.max });
    if (error.key === "titleLength") return tErrors("titleLength", { min: error.min, max: error.max });
    if (error.key === "hostFeeTooHigh") return tErrors("hostFeeTooHigh", { max: format.price(error.max, previewStay.currency) });
    if (error.key === "userText") return tErrors(`userText.${error.problem}`, { max: error.max });
    if (error.key === "roomsSum") return tErrors("roomsSum", { total: format.price(error.total, previewStay.currency) });
    return tErrors(error.key);
  }

  const currentErrors = errorsOf(step);
  const errorOf = (key: FieldKey): string | null => {
    const error = currentErrors[key];
    return error && (touched.has(key) || attempted.has(step)) ? errorText(error) : null;
  };

  /** Stops at a step with its errors shown and the first one focused. */
  function showProblems(key: StepKey, errors: FieldErrors) {
    setAttempted((prev) => new Set(prev).add(key));
    setStep(key);
    const first = Object.keys(errors)[0];
    if (first) pendingFocus.current = fieldId(first);
  }

  function open(target: StepKey) {
    // Back on step 0: "Continue" shows the last edited draft as it's saved now.
    if (target === "start" && !editing) setDrafts(readDrafts());
    setStep(target);
    if (target !== step) window.scrollTo({ top: 0, behavior: "smooth" });
  }
  // Each step its own address (?at=) and history entry – the browser's back goes step by step (CLAUDE.md "Obere Leiste Feinschliff").
  // Only the flow, not editing an open House.
  const stepBack = useStepHistory(step, (raw) => open(raw as StepKey), !editing);

  /** First invalid step jumps into view with its errors; true when everything is valid. */
  function validateAll(): boolean {
    for (const key of editing ? steps : [...steps, "ready" as StepKey]) {
      const errors = errorsOf(key);
      if (Object.keys(errors).length > 0) {
        showProblems(key, errors);
        return false;
      }
    }
    return true;
  }

  /** Claimed and duplicated Houses start as drafts: saved as they are, or published from here. */
  const isDraft = editing?.status === "draft";

  function save() {
    // A draft may be saved half-finished – it's only checked when it goes live.
    if (!editing || (!isDraft && !validateAll())) return;
    store.updateStay(editing.id, input());
    showToast(isDraft ? tDraft("savedToast") : t("saved"));
    router.push(`/h/${editing.id}?tab=manage`);
  }

  // The hosts' community guidelines before the first House goes live (and after a new version).
  const hostCode = useCodeGate("hostCode");
  // "Verified" step 1 before a House goes live (CLAUDE.md "Verifizierung in zwei Stufen").
  const requireVerified = useRequireVerified();

  function publishDraft() {
    if (!editing || !profileReady || !validateAll()) return;
    if (store.currentUserId) return hostCode.gate(store.currentUserId, () => requireVerified(publishDraftNow));
  }

  function publishDraftNow() {
    if (!editing) return;
    store.updateStay(editing.id, input());
    store.publishStay(editing.id);
    showToast(tDraft("publishedToast"));
    router.push(`/house/${editing.slug}`);
  }

  function publish() {
    // No own photo (and no idea picture): the draft is kept, the House doesn't open (CLAUDE.md "Start a House – eigenes Cover statt Stock").
    // A House built for someone else (admin mode) is a draft for them – it may go without a photo; they add theirs after claiming.
    if (!profileReady || (!coverReady && !claimFor) || !validateAll()) return;
    // Logged out: log in first, then publish – the draft is still in state, nothing is lost.
    // Built for someone else (admin mode): a prepared House with a claim link, assigned to the contact – not the admin's.
    if (claimFor) {
      const { id } = store.createStay(input(), [], { invite: [], claimFor: { name: claimFor.name, photoUrl: "", contactId: claimFor.contactId } });
      patchOnboarding(claimFor.contactId, { status: "draftBuilt", stayId: id });
      clearDraft(draftId);
      showToast(t("builtFor", { name: claimFor.name }));
      router.push("/admin/launch?topic=onboarding&tab=onboarding");
      return;
    }
    requireAuth((userId) => hostCode.gate(userId, () => requireVerified(() => {
      // "I live here": the place is saved to Your places first (only with the host's statement), and this House is its first window.
      const savedPlaceId = form.placeMode === "set" && form.savePlace && !form.placeId && form.allowedToHost ? savePlace() : null;
      const { id, linkToken } = store.createStay({ ...input(), ...(savedPlaceId && { placeId: savedPlaceId }) }, [], { invite: [], againFrom: form.againFrom || undefined, link: false, ...(entry && { entry }) });
      // Their Founding-Link (path A): the badge, and the contact „Bestätigt“ in Akquise.
      if (founding) {
        store.setFoundingHost(userId, true);
        confirmContact(founding.contactId, todayString());
      }
      setLinkToken(linkToken ?? null);
      clearDraft(draftId);
      setNotified(demand.count);
      setOpenedId(id);
      window.scrollTo({ top: 0 });
    }, userId)), { reason: "open" });
  }

  /** The place found for this House, saved as the host's own: kind, photos, rooms (free spots + the host's), rules, city, rental, rent. */
  function savePlace(): string | null {
    const kind = accommodationOf(form.accommodationType);
    const where = form.city.trim() || form.region.split(",")[0].trim();
    const label = kind ? kind.type.label.charAt(0).toUpperCase() + kind.type.label.slice(1) : tHome("placeFallback");
    return store.addPlace({
      name: tHome("placeName", { kind: label, city: where }),
      accommodationType: kind?.type.id ?? "",
      photos: [...form.photos, ...(form.accommodationPhoto ? [form.accommodationPhoto] : [])].filter((photo) => !photo.startsWith("blob:")),
      rooms: form.spotsTotal,
      freeSpots: Math.max(1, form.spotsTotal - 1),
      rules: form.rulesText.split("\n").map((rule) => rule.trim()).filter(Boolean),
      address: { city: form.city.trim(), region: form.region.trim() },
      rentFrom: form.rentFrom,
      rentTo: form.rentTo,
      monthlyRent: Math.round(Number(form.monthlyRent)),
      currency: previewStay.currency,
      allowedToHost: form.allowedToHost,
      // "About the space" goes with the place – the next House from it starts with it.
      space: cleanSpace(form.space),
    });
  }

  // A single choice (Flexible or exact, the vibe, the place) moves on by itself after ~300ms – Next stays (CLAUDE.md "eine Frage pro Bildschirm").
  const nextRef = useRef<() => void>(() => {});
  const [advanceTick, setAdvanceTick] = useState(0);
  useEffect(() => {
    if (!advanceTick) return;
    const id = window.setTimeout(() => nextRef.current(), 300);
    return () => window.clearTimeout(id);
  }, [advanceTick]);
  const advanceSoon = () => setAdvanceTick((n) => n + 1);

  function next() {
    if (Object.keys(currentErrors).length > 0) return showProblems(step, currentErrors);
    // "Host from your place": a saved place fills in what it knows – the flow goes on at the first step still open.
    if (step === SOURCE_STEP) {
      const place = form.source === "own" ? placeById(placeRecords, form.placeId) : undefined;
      if (!place) return open("where");
      const filled = placeForm(place, lastWindowOf(place.id));
      const target = startFor(filled);
      setForm(target === "price" ? { ...filled, ...placeRent(filled, today, place) } : filled);
      return open(target);
    }
    if (isDetail(step) || fromList || step === EXTRAS_STEP) {
      setFromList(false);
      return open(home);
    }
    // Opened from the review: on only through the row's own steps (and a step the change made necessary), then straight back.
    if (jump && !editing) {
      let at = flowSteps0.indexOf(step) + 1;
      while (at < flowSteps0.length && !jump.includes(flowSteps0[at]) && Object.keys(errorsOf(flowSteps0[at])).length === 0) at++;
      const target = flowSteps0[at] ?? "ready";
      if (target === "ready") setJump(null);
      return open(target);
    }
    goOn(step);
  }

  /** A template from step 0 (a Suggested House): place, month, how long, theme, vibe, crew, picture filled in – straight to the Review; Back goes
   *  through every step before it (all answered, all changeable). */
  function applyTemplate(template: Stay) {
    guarded(() => {
      // Always a new draft (the template brings everything).
      freshDraft({ ...initialForm, ...templateForm(template, todayString()) });
      open("ready");
    });
  }

  /** "From scratch": always a new draft, no question – the one left behind stays as it was. */
  function fromScratch() {
    guarded(() => {
      if (hasContent(form)) freshDraft(initialForm);
      goOn("start");
    });
  }

  /** On to the step after `from` in the flow (with what entering "Price" fills in). */
  function goOn(from: StepKey) {
    // Past the steps a start answered (and still answered) – straight to the next open one.
    let at = flowSteps0.indexOf(from) + 1;
    while (at < flowSteps0.length && skip.has(flowSteps0[at]) && Object.keys(errorsOf(flowSteps0[at])).length === 0) at++;
    const following = flowSteps0[at] ?? "ready";
    // Into "Price" with a kind of place and no budget yet: the budget starts from its price level (changeable).
    // A place with a rent behind it ("Host from your place"): the price from the rent, pro rata by nights (lib/price.ts).
    if (following === "price") patch({ ...kindBudget(form, previewStay.currency), ...placeRent(form, today, ownPlace) });
    open(following);
  }

  /** Back one step – every answer stays. In the flow through the history (CLAUDE.md "Obere Leiste Feinschliff": each step its own address). */
  function back() {
    // Opened from the review: Back at the row's first step goes back to the review.
    if (jump && !editing && step === jump[0]) {
      setJump(null);
      return stepBack("ready");
    }
    if (isDetail(step) || fromList || step === EXTRAS_STEP) {
      setFromList(false);
      return stepBack(home);
    }
    if (step === "ready") return stepBack(editing ? "cover" : (flowSteps0.at(-1) ?? "vibe"));
    const i = flowSteps0.indexOf(step);
    if (i <= 0) return undefined;
    stepBack(flowSteps0[i - 1]);
  }

  /** The card needs a face photo and a name – publishing waits for them (logged out: checked after login). */
  const profileReady = !me || (Boolean(me.photos[0]) && me.name.trim() !== "");

  /** Enter moves on – not from a textarea, a button, or an open suggestion list. */
  function onKeyDown(e: { key: string; defaultPrevented: boolean; shiftKey: boolean; target: EventTarget | null; preventDefault: () => void }) {
    if (e.key !== "Enter" || e.defaultPrevented || e.shiftKey || step === "details" || step === "ready") return;
    const target = e.target as HTMLElement;
    // Not from a sheet or dialog over the page (the place search's list, "More places").
    if (target.closest?.("[role=dialog]")) return;
    // A picked choice (a capsule, an option card, a tile) is an answer: Enter goes on. Other buttons and links keep their own Enter.
    const choice = target.closest("button[aria-pressed], button[role=radio]");
    if (!choice && target.closest("textarea, button, a, [role=switch]")) return;
    e.preventDefault();
    next();
  }

  // "Start a House" (top bar, tab bar – any link to plain /create) while in the flow: always step 0, the open draft is saved already
  // (CLAUDE.md "Neustart über die Top-Bar"). Caught on the click: Next doesn't always re-read the address of the page it's already on.
  const onRestartClick = useEffectEvent((e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = (e.target as Element | null)?.closest?.("a[href]");
    if (!link) return;
    const url = new URL((link as HTMLAnchorElement).href, window.location.href);
    if (url.origin === window.location.origin && url.pathname === "/create" && url.search === "") restart();
  });
  useEffect(() => {
    if (editing || !restore) return;
    const listener = (e: MouseEvent) => onRestartClick(e);
    document.addEventListener("click", listener, true);
    return () => document.removeEventListener("click", listener, true);
  }, [editing, restore]);

  // Enter = Next from anywhere on the page – Safari doesn't focus a clicked button, so the key lands on the body, not in the question.
  const onWindowKey = useEffectEvent((e: globalThis.KeyboardEvent) => {
    if (openedId) return;
    onKeyDown(e);
  });
  useEffect(() => {
    const listener = (e: globalThis.KeyboardEvent) => onWindowKey(e);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const previewStay: Stay = {
    ...input(),
    location: locationOf(form.city.trim(), form.region.trim()),
    id: "preview",
    slug: "preview",
    hostId: me?.id ?? "preview",
    lat: 0,
    lng: 0,
    mapPreviewUrl: "",
    spotsFilled: editing?.spotsFilled ?? 1,
    // Invites come after publishing ("Fill your House").
    spotsInvited: editing ? editing.spotsInvited : 0,
    currency: editing?.accommodationStatus === "locked" ? editing.currency : currencyOf(form, me, preferredCurrency),
    status: "draft",
    acceptingRequests: true,
    featured: false,
    createdAt: "",
  };
  const demand = useSearchDemand({ city: form.city, region: form.region, startDate: previewStay.startDate, endDate: previewStay.endDate, vibe: form.vibe });
  const mainTheme = mainThemeOf(form);
  const themeName = !mainTheme ? "" : "custom" in mainTheme ? mainTheme.custom : format.vibe(mainTheme.vibe);
  const tFlow = useTranslations("create.flow");
  // "Host from your place": the rental period on "Where and when?", what the price came from on "Crew and price".
  const rentSource = rentSourceOf(form, ownPlace);
  const windowBounds = form.datesMode === "exact" ? { start: form.startDate, end: form.endDate } : monthBounds(form.month, today, form.monthEnd);
  const windowNights = windowBounds.start && windowBounds.end ? nightsBetween(windowBounds.start, windowBounds.end) : 0;
  const rentalNote = rentSource?.rentFrom && rentSource.rentTo ? tHome("rental", { range: format.longRange(rentSource.rentFrom, rentSource.rentTo) ?? "" }) : undefined;
  const rentNote = rentSource && windowNights > 0 ? tHome("fromRent", { rent: format.price(rentSource.monthlyRent, ownPlace?.currency ?? previewStay.currency), nights: windowNights }) : undefined;
  // The picture (CLAUDE.md "Start a House – Bild automatisch"): picked by hand ("Change photo") or brought by a Simpulo Place / the host's own
  // place, it stays; otherwise it follows the place and the theme by itself (lib/data/houseImages.ts – never a listing's photos).
  // No stock picture for hosts any more (CLAUDE.md "Start a House – eigenes Cover statt Stock"): the preview shows the own photo / the idea's
  // picture, else a place's own photos, else the placeholder; a House opens only with a cover, and with exactly that picture first.
  const coverReady = editing ? true : hasCoverPhoto(form);
  const fixedPhoto = !editing && (coverReady || Boolean(form.simpuloPlaceId || form.placeId)) ? form.photos[0] : undefined;
  const previewImage = editing ? undefined : fixedPhoto;
  // The preview of a new House builds itself up from the answers; editing shows the House as it is.
  // The live preview (CLAUDE.md "Start a House – Draft automatisch" › Vorschau-Karte): exactly Explore's House card (HouseCard, one feed
  // column wide – .explore-slide), not a variant of its own. Until there's a photo or a title: the kind's or the theme's picture, a suggested title.
  const tHouseVibe = useTranslations("create.newFlow");
  const taxonName = useTaxonName();
  const tCreator = useTranslations("creator");
  const tReview = useTranslations("create.newFlow.review");
  const cardStay: Stay = editing ? previewStay : { ...previewStay, title: previewStay.title || titleIdeas[0] || themeName };
  const placeLabelOf = () => {
    const rooms = Number(form.linkRooms) > 0 ? ` · ${tHouseVibe("crewPlace.cardRooms", { count: Math.round(Number(form.linkRooms)) })}` : "";
    if (form.placeSource === "simpulo" && simpuloPlace) return `${simpuloPlace.name}${rooms}`;
    const linkCheck = form.placeSource === "link" && form.listingUrl.trim() ? checkPlaceLink(form.listingUrl) : null;
    if (!linkCheck || linkCheck.kind === "invalid" || linkCheck.kind === "search") return undefined;
    return (
      <>
        <SourceLogo logo={linkCheck.kind === "place" ? linkCheck.source.logo : null} />
        <span className="truncate">{`${tHouseVibe("crewPlace.picked")}${rooms}`}</span>
      </>
    );
  };
  const card = (
    <HouseCard
      stay={cardStay}
      host={me}
      crew={me ? [me] : []}
      preview
      // The place (CLAUDE.md "Start a House – Schritt 3"): a picked Simpulo Place by its name (its photo is the card's), a pasted link only
      // "Place picked" – nothing of the outside page is ever shown.
      // Never the link itself – only the site's logo, "Place picked" and the bedrooms (CLAUDE.md "Start a House – Find a place").
      placeLabel={editing ? undefined : placeLabelOf()}
      // Exact dates as on every card; only a month: "July · dates with crew" (CLAUDE.md "Start a House – Dauer und Datum").
      dateLine={editing || form.datesMode === "exact" || !form.month ? undefined : `${monthName(form.month, "bare")} · ${tHouseVibe("datesWithCrew")}`}
      photos={previewImage ? [previewImage] : undefined}
      photoPlaceholder={t("photoPlaceholder")}
    />
  );


  const tVerify = useTranslations("verification");
  const locked = editing?.accommodationStatus === "locked";
  const stepProps: StepProps = { form, patch, errorOf, touch };
  const invalid = steps.filter((key) => Object.keys(errorsOf(key)).length > 0 && (Boolean(editing) || isDetail(key)));
  const placeAndTime = [format.placeLabel(previewStay), form.datesMode === "exact" || form.monthEnd ? format.stayDatesLong(previewStay) : form.month && monthName(form.month)].filter(Boolean).join(" · ");
  const required = editing
    ? [
        { step: "vibe" as const, value: [form.customVibe?.trim() || (form.vibe ? format.vibe(form.vibe) : ""), form.lifestyle ? tModel(`lifestyles.${form.lifestyle}.name`) : ""].filter(Boolean).join(" · ") },
        { step: "houseType" as const, value: [tModel(`type.${form.houseType}`), form.houseType === "hosted" ? form.offerText.trim() : ""].filter(Boolean).join(" · ") },
        { step: "where" as const, value: placeAndTime },
        { step: "crew" as const, value: `${format.people(form.spotsTotal)} · ${format.priceLabel(previewStay)}` },
        // The social depth – only while the choice is on; after the first booking with "Fixed" (lib/depth.ts).
        ...(depthOn ? [{ step: "depth" as const, value: [tDepth(`${form.depth ?? editing.depth ?? suggestedDepth(form.vibe || null)}.title`), depthIsLocked ? tDepth("fixed") : ""].filter(Boolean).join(" · ") }] : []),
      ]
    : undefined;
  // Step 0's "Continue": the last edited draft of this person (CLAUDE.md "Start a House – mehrere Drafts").
  const tStart = useTranslations("create.newFlow.start");
  const tLength = useTranslations("common.durationSteps");
  const resume = drafts
    .filter((d) => !d.ownerId || d.ownerId === me?.id)
    .map((d) => {
      const stepsLeft = stepsLeftOf(d, newFlowOf(d.form));
      const total = newFlowOf(d.form).filter((k) => k !== "start").length;
      return { id: d.id, form: d.form, stepsLeft, progress: total ? (total - stepsLeft) / total : 0, open: () => continueDraft(d), remove: () => removeDraft(d) };
    });
  // "Host again" (CLAUDE.md "Start a House – Schritt 0 in zwei Reihen"): Houses this person hosted that are over – never ones they were only a
  // guest in. A click copies one as a new draft (dates and crew empty) and opens the review.
  const hostAgain = step !== "start" || !me ? [] : store.stays
    .filter((s) => s.hostId === me.id && s.endDate < today && !s.isExample && !s.cancelledAt && !s.takenDownAt)
    .toSorted((a, b) => b.endDate.localeCompare(a.endDate))
    .map((stay) => ({ stay, open: () => guarded(() => {
      freshDraft(hostAgainForm(stay));
      open("ready");
    }) }));
  /** ✕ on a draft card: gone at once, "Draft deleted · Undo" for 5s at the bottom – no question first. */
  function removeDraft(d: Draft) {
    clearDraft(d.id);
    setDrafts((all) => all.filter((x) => x.id !== d.id));
    showToast(tStart("deleted"), "done", undefined, {
      placement: "bottom",
      ms: 5000,
      action: {
        label: tStart("undo"),
        onClick: () => {
          writeDraft(d);
          setDrafts(readDrafts());
        },
      },
    });
  }
  // The review's rows (CLAUDE.md "Sprünge aus dem Review"): each opens its first step; the row's steps follow, then back to the review.
  const jumpTo = (rowSteps: StepKey[]) => () => {
    const target = rowSteps.find((k) => flowSteps0.includes(k));
    if (!target) return;
    setJump(rowSteps.filter((k) => flowSteps0.includes(k)));
    open(target);
  };
  const themeNames = !editing ? [...form.people, ...form.activities].map(taxonName) : [
    ...(form.customVibe?.trim() && form.ownThemeFirst ? [form.customVibe.trim()] : []),
    ...[form.vibe, ...form.moreVibes].filter(Boolean).map((v) => format.vibe(v as Vibe)),
    ...(form.customVibe?.trim() && !form.ownThemeFirst ? [form.customVibe.trim()] : []),
  ];
  const lengthKey = DURATION_STEPS[form.durationStep]?.key;
  const placeSteps: StepKey[] = ["placeChoice", "placePick", "placeLink", "priceRooms"];
  const reviewRows: ReviewRow[] = editing
    ? []
    : [
        { key: "where", value: form.city.trim() || form.region.trim(), onOpen: jumpTo(["where"]) },
        {
          key: "when",
          value: form.datesMode === "exact" ? (form.startDate && form.endDate ? (format.longRange(form.startDate, form.endDate) ?? "") : "") : [form.month ? monthName(form.month, "bare") : "", lengthKey ? tLength(lengthKey) : ""].filter(Boolean).join(" · "),
          onOpen: jumpTo(["dateMode", "length", "whichMonth"]),
        },
        { key: "themes", value: themeNames.join(", "), onOpen: jumpTo(["vibe", "activities"]) },
        // The creator answers – only with the theme Creator.
        ...(flowSteps0.includes("creatorFormats")
          ? [{ key: "creator" as const, value: [(form.creator?.formats ?? []).map((f) => tCreator(`formats.${f}`)).join(", "), form.creator?.size ? tCreator(`sizes.${sizeKey(form.creator.size)}`) : "", form.filming ? tCreator(`filming.${form.filming}.name`) : ""].filter(Boolean).join(" · "), onOpen: jumpTo(["creatorFormats", "creatorSize", "creatorFilming"]) }]
          : []),
        { key: "vibe", value: tHouseVibe(`vibes.${form.houseVibe}.name`), onOpen: jumpTo(["houseVibe"]) },
        { key: "crew", value: format.people(form.spotsTotal), onOpen: jumpTo(["crew", "bedrooms", "housePrefs"]) },
        {
          key: "place",
          value: form.placeSource === "simpulo" && simpuloPlace ? simpuloPlace.name : form.placeId && ownPlace ? ownPlace.name : form.placeSource === "link" ? tHouseVibe("crewPlace.picked") : tHouseVibe("crewPlace.crew"),
          onOpen: jumpTo(placeSteps),
        },
        { key: "price", value: format.priceLabel(previewStay), onOpen: jumpTo(flowSteps0.includes("priceRooms") ? ["priceRooms"] : placeSteps) },
        { key: "title", value: form.title.trim() || autoTitle, onOpen: jumpTo(["finishTitle"]) },
        { key: "photo", value: tReview(!coverReady ? "photoMissing" : form.coverImage?.source === "upload" ? "photoOwn" : "photoIdea"), onOpen: jumpTo(["finishPhoto"]) },
        { key: "join", value: tReview(form.joinMode === "open" ? "anyone" : form.joinMode === "private" ? "private" : "request"), onOpen: jumpTo(["finishJoin"]) },
        // "Offer something" only behind its flag (off): no row, no step (CLAUDE.md "Interessen, Skills, Crew-Art").
        ...(offerOn ? [{ key: "offer" as const, value: form.houseType === "hosted" ? form.offerText.trim() || tReview("offerYes") : tReview("offerNo"), onOpen: jumpTo(["finishOffer"]) }] : []),
      ];
  const body = (
    <>
      {step === SOURCE_STEP && <SourceStep {...stepProps} places={myPlaces} windows={windowCounts} />}
      {step === "start" && <StartStep onScratch={fromScratch} onTemplate={applyTemplate} drafts={resume} hostAgain={hostAgain} />}
      {step === "start" && pendingStart !== null && (() => {
        const existing = myDrafts()[0];
        return (
          <Sheet open onClose={() => setPendingStart(null)} title={tStart("draftTitle")} subtitle={existing ? existing.form.title.trim() || existing.form.city.trim() || existing.form.region.trim() || tStart("untitled") : undefined} narrow>
            <div className="flex flex-col gap-2">
              <button type="button" onClick={() => { setPendingStart(null); if (existing) continueDraft(existing); }} className="press h-11 w-full rounded-full bg-ink text-body font-semibold text-inverse">
                {tStart("continue")}
              </button>
              <button
                type="button"
                onClick={() => {
                  for (const d of myDrafts()) clearDraft(d.id);
                  setDrafts(readDrafts());
                  const run = pendingStart;
                  setPendingStart(null);
                  run?.();
                }}
                className="press h-11 w-full rounded-full bg-(--fill) text-body font-semibold text-ink"
              >
                {tStart("startNew")}
              </button>
            </div>
          </Sheet>
        );
      })()}
      {step === "vibe" && (editing ? <VibeStep {...stepProps} editing /> : (
        <div id={fieldId("vibe")} tabIndex={-1} className="w-full space-y-3 outline-none">
          <PeopleStep
            value={form.people}
            onChange={(people) => {
              patch({ people });
              // "Open to all" is exclusive and goes on by itself (CLAUDE.md "Find my people – 8 Kategorien").
              if (people.length === 1 && people[0] === "open") advanceSoon();
            }}
          />
          {errorOf("vibe") && <p role="alert" className="text-small text-danger">{errorOf("vibe")}</p>}
        </div>
      ))}
      {step === "activities" && !editing && <InterestsStep value={form.into} onChange={(into) => patch({ into })} people={form.people} />}
      {step === "creatorFormats" && !editing && <CreatorFormatsStep value={form.creator?.formats ?? []} onChange={(formats) => patch({ creator: { formats, size: form.creator?.size ?? null } })} />}
      {step === "creatorSize" && !editing && <CreatorSizeStep value={form.creator?.size ?? null} onPick={(size) => { patch({ creator: { formats: form.creator?.formats ?? [], size } }); advanceSoon(); }} />}
      {step === "creatorFilming" && !editing && <CreatorFilmingStep value={form.filming} onPick={(filming) => { patch({ filming }); advanceSoon(); }} />}
      {step === "houseVibe" && !editing && <HouseVibeStep {...stepProps} />}
      {step === "dateMode" && !editing && <DateModeStep {...stepProps} today={today} onPicked={advanceSoon} />}
      {step === "length" && !editing && <LengthStep {...stepProps} today={today} />}
      {step === "whichMonth" && !editing && <MonthStep {...stepProps} today={today} allowedMonths={simpuloMonths} />}
      {step === "priceRooms" && !editing && <PriceRoomsStep {...stepProps} />}
      {step === "placeSave" && <PlaceSaveStep {...stepProps} currency={previewStay.currency} />}
      {step === "houseType" && <HouseTypeStep {...stepProps} currency={previewStay.currency} editing={Boolean(editing)} />}
      {step === "when" && <WhereStep {...stepProps} today={today} editing={false} rentalNote={rentalNote} part="when" allowedMonths={simpuloMonths} />}
      {step === "price" && <PriceStep {...stepProps} currency={previewStay.currency} rentNote={rentNote} previewStay={previewStay} hostFees={hostPremium} />}
      {step === "kind" && <SimpuloPlacesStep {...stepProps} />}
      {step === "depth" && depthOn && <DepthStep {...stepProps} locked={depthIsLocked} />}
      {step === EXTRAS_STEP && <ExtrasStep {...stepProps} />}
      {step === "space" && <SpaceStep {...stepProps} />}
      {step === "where" && editing && <WhereStep {...stepProps} today={today} editing rentalNote={rentalNote} part="both" allowedMonths={simpuloMonths} />}
      {step === "where" && !editing && <WherePickStep {...stepProps} today={today} onPicked={advanceSoon} />}
      {step === "cover" && editing && <CoverStep {...stepProps} suggestions={suggestions} />}
      {step === "crew" && !editing && <YourCrewStep {...stepProps} minSpots={minSpots} maxSpots={form.placeId && ownPlace ? maxCrewOf(ownPlace) : undefined} />}
      {step === "bedrooms" && !editing && <BedroomsStep {...stepProps} />}
      {step === "housePrefs" && !editing && <HousePrefsStep {...stepProps} isWoman={me?.gender === "woman"} />}
      {step === "placeChoice" && !editing && <PlaceChoiceStep {...stepProps} placeName={ownPlace?.name} onPicked={advanceSoon} />}
      {step === "placePick" && !editing && <PlacePickStep {...stepProps} onPicked={advanceSoon} />}
      {step === "placeLink" && !editing && <PlaceLinkStep {...stepProps} />}
      {step === "finishTitle" && !editing && <FinishTitleStep {...stepProps} autoTitle={autoTitle} />}
      {step === "finishPhoto" && !editing && <FinishPhotoStep {...stepProps} card={card} />}
      {step === "finishJoin" && !editing && <FinishJoinStep {...stepProps} onPicked={advanceSoon} />}
      {step === "finishOffer" && !editing && <FinishOfferStep {...stepProps} currency={previewStay.currency} />}
      {step === "crew" && editing && <CrewStep {...stepProps} currency={previewStay.currency} locked={locked} minSpots={minSpots} editing={Boolean(editing)} rentNote={rentNote} maxSpots={form.placeId && ownPlace ? maxCrewOf(ownPlace) : undefined} />}
      {step === "title" && <TitleDetail {...stepProps} titleMax={titleMax} />}
      {step === "photos" && <PhotosDetail {...stepProps} />}
      {step === "why" && <WhyDetail {...stepProps} />}
      {step === "dates" && <DatesDetail {...stepProps} today={today} />}
      {step === "accommodation" && <AccommodationDetail {...stepProps} currency={previewStay.currency} locked={locked} today={today} />}
      {step === "host" && <HostDetail {...stepProps} currency={previewStay.currency} allowed />}
      {step === "lookingFor" && <LookingForDetail {...stepProps} />}
      {step === "rules" && <RulesDetail {...stepProps} />}
      {step === "languages" && <LanguagesDetail {...stepProps} />}
      {step === "crewGroup" && <CrewGroupDetail {...stepProps} />}
      {step === "details" && (
        <div className="space-y-4">
          <DetailsList
            form={form}
            details={details}
            required={required}
            invalid={invalid}
            onOpen={(key) => {
              if (!isDetail(key)) setFromList(true);
              open(key);
            }}
          />
        </div>
      )}
      {step === "ready" && (
        <ReviewStep
          rows={reviewRows}
          after={
            <div className="space-y-2">
              {/* "Find a place" (CLAUDE.md "vorgefilterte Unterkunfts-Links"): only while no place is set – no Simpulo Place, own place or link. */}
              {!editing && !form.simpuloPlaceId && !form.placeId && !form.listingUrl.trim() && (
                <div className="pb-(--flow-gap)">
                  <FindPlaceLinks
                    form={form}
                    onPaste={() => {
                      patch({ placeSource: "link", placeId: "" });
                      setJump(["placeLink"]);
                      open("placeLink");
                    }}
                  />
                </div>
              )}
              <ProfileNote me={me} />
              {/* Voluntary: never a lock on publishing, only why it helps. */}
              {me && !me.verified && (
                <p className="text-small text-muted">
                  {tVerify.rich("createHint", { link: (chunks) => <Link href="/settings/verification" className="font-semibold text-ink underline-offset-4 hover:underline">{chunks}</Link> })}
                </p>
              )}
              {/* "Start over": only here, in the overview at the end – a quiet text link that asks once (CLAUDE.md "Start a House – Draft automatisch"). */}
              {!editing && <StartOverLink onConfirm={() => startOver()} />}
            </div>
          }
        />
      )}
    </>
  );

  const stepValid = Object.keys(currentErrors).length === 0;
  // Back from the flow's second step on (Start, or "Host from your place", is the first); editing from anything but the list and the theme.
  const canGoBack = step !== SOURCE_STEP && (editing ? step !== "vibe" && step !== "details" : flowAll.indexOf(step) > 0);
  // The top bar's ← (from the second step; at the first its ✕ leaves the flow).
  const backRef = useRef<() => void>(() => {});
  useEffect(() => {
    backRef.current = back;
    nextRef.current = next;
  });
  const flowBack = useCallback(() => backRef.current(), []);
  useEffect(() => {
    if (!editing) setFlowBack(canGoBack ? flowBack : null);
  }, [canGoBack, editing, flowBack]);
  useEffect(() => () => setFlowBack(null), []);
  const onList = step === "details";
  // A new House: the thin line under the header (the share of steps done) and, small above the question, "The place · Step 4 of 10 ·
  // about 2 min left" (the steps left × SECONDS_PER_STEP). "I have a place" adds its step to the count.
  // The steps a start answered don't count (unless one is open again): the count says what's really left.
  const flowSteps: StepKey[] = flowAll.filter((k) => k === step || !skip.has(k) || Object.keys(errorsOf(k)).length > 0);
  const flowIndex = flowSteps.indexOf(step);
  const barSteps: StepKey[] = flowSteps.filter((k) => k !== "start");
  const partOf = (k: StepKey) => OPEN_HOUSE_STEPS.find((x) => x.id === k)?.part;
  const chapter = (() => {
    const index = Math.max(0, BAR_PARTS.indexOf(partOf(step) as (typeof BAR_PARTS)[number]));
    const fills = BAR_PARTS.map((part, i) => {
      if (step === "start") return 0;
      if (i < index) return 1;
      if (i > index) return 0;
      const inPart = barSteps.filter((k) => partOf(k) === part);
      // The steps done in this chapter (the current one isn't yet).
      return inPart.length ? Math.max(0, inPart.indexOf(step)) / inPart.length : 0;
    });
    return { index, fills };
  })();
  const progress = !editing && flowIndex >= 0 ? flowIndex / Math.max(1, flowSteps.length - 1) : null;
  const flowStep = OPEN_HOUSE_STEPS.find((s) => s.id === step);
  // Phones: the fixed Next stands on the keyboard (--vv-kb).
  useVisualViewport(true);
  const actions = onList ? (
    editing ? (
      isDraft ? (
        <>
          <Button variant="secondary" size="md" onClick={save}>
            {tDraft("saveDraft")}
          </Button>
          <Button size="md" onClick={publishDraft} disabled={!profileReady}>
            {tDraft("publish")}
          </Button>
        </>
      ) : (
        <Button size="md" onClick={save}>
          {t("save")}
        </Button>
      )
    ) : null
  ) : step === "start" ? null : step === "ready" ? (
    <>
      {/* Without a cover the button waits, with its reason beside it (CLAUDE.md "Start a House – eigenes Cover statt Stock"). */}
      {!coverReady && !claimFor && (
        <button type="button" onClick={() => open("finishPhoto")} className="text-small text-muted underline-offset-4 hover:text-ink hover:underline">
          {t("publish.needsPhoto")}
        </button>
      )}
      <Button size="md" onClick={publish} disabled={!profileReady || (!coverReady && !claimFor)}>
        {/* Guests ran the whole flow (CLAUDE.md "Gäste"): they join here – the draft stays and is opened right after signing in. */}
        {store.currentUserId ? t("publish.button") : t("publish.joinToOpen")}
      </Button>
    </>
  ) : (
    <>
      {/* "About the space": Skip goes on without it (whatever was answered stays). */}
      {step === "space" && !editing && !fromList && (
        <Button variant="tertiary" onClick={() => goOn("where")}>
          {tFlow("skip")}
        </Button>
      )}
      {!editing && (step === EXTRAS_STEP || step === INVITE_STEP) && (
        <Button variant="tertiary" onClick={() => (step === EXTRAS_STEP && hasInviteStep ? open(INVITE_STEP) : open("ready"))}>
          {tFlow("skip")}
        </Button>
      )}
      {/* Looks disabled until the step is valid, but a tap still shows what's missing. A single choice (Where?, Flexible/Exact, the vibe, the
          place) has none – the pick goes on by itself; Back stays where it is (CLAUDE.md "Next nur bei Bestätigungsschritten"). */}
      {/* On an auto-advance step Next keeps its room, invisible – Back never moves (CLAUDE.md "Start a House – ein Layout für alle Schritte"). */}
      {(() => {
        const hidden = !editing && Boolean(flowStep?.autoAdvance) && !isDetail(step) && !fromList;
        return (
          <Button size="md" onClick={next} aria-hidden={hidden || undefined} tabIndex={hidden ? -1 : undefined} aria-disabled={!stepValid || undefined} className={cn("aria-disabled:cursor-not-allowed aria-disabled:bg-(--action-disabled-bg) aria-disabled:text-(--action-disabled-text) aria-disabled:opacity-(--action-disabled-opacity) aria-disabled:hover:bg-(--action-disabled-bg)", hidden && "invisible")}>
            {(isDetail(step) && !(step === "space" && !editing)) || fromList ? tDetails("done") : (step === "houseVibe" && !vibePicked && !editing) || (step === "activities" && !editing && form.into.length === 0) ? tFlow("skip") : t("next")}
          </Button>
        );
      })()}
    </>
  );

  // No box: the question lies free on the page. Each new one cross-fades in (200ms; the key restarts it). Back and Next always sit in one
  // row at the bottom of the column – level with the card's bottom edge while the question is shorter than the card.
  // A new House's heading + line (CLAUDE.md "Start a House – ein Layout für alle Schritte"): top left, in a row of fixed height.
  const stepHeadNode = editing || step === "start" ? undefined : (
    <div key={step} className="animate-[fade-in_200ms_ease-out] motion-reduce:animate-none">
            <h1 className="text-h1 text-ink">{step === INVITE_STEP && form.againFrom ? t("questions.inviteAgain") : t(`questions.${(!editing && flowStep ? (step === "length" && form.datesMode === "exact" ? "lengthExact" : flowStep.title) : step) as "vibe"}`)}</h1>
            {/* One line under the question where it helps ("Including you.", "Pick up to 3 …") – no tooltips. */}
            {!editing && flowStep && t.has(`subtitles.${flowStep.title}` as "subtitles.themes") && <p className="mx-auto mt-2 max-w-[60ch] text-body text-muted">{t(`subtitles.${step === "length" && form.datesMode === "exact" ? "lengthExact" : flowStep.title}` as "subtitles.themes")}</p>}
          </div>
  );
  const question = (
    // Step 0 fills the frame (its cards take the height there is); every other step sits in the middle of it.
    <section className={cn("flex flex-col", editing ? "split:min-h-(--create-card-h)" : step === "start" ? "md:min-h-0 md:flex-1" : "")}>
      <div key={step} className={cn("animate-[fade-in_200ms_ease-out] motion-reduce:animate-none", step === "start" && "flex min-h-0 flex-1 flex-col")}>
        {/* The flow's name on top (CLAUDE.md "Einstieg in den Abläufen"): the first step introduces it (big heading, one sentence, the question a
            step smaller); from the second only the small grey line "Open a House · Step n of m". Editing keeps its own head. */}
        {/* Step 0 (CLAUDE.md "Start a House – Templates"): "Open a House" and a short line; every other step its question. */}
        {/* Step 0's head stands above the stage (the FlowShell's head). */}
        {/* A new House: the heading stands in the frame's fixed head row (FlowShell stepHead) – the same place in every step. */}
        {editing && (
          <>
            <h1 className="text-h1 text-ink">{step === INVITE_STEP && form.againFrom ? t("questions.inviteAgain") : t(`questions.${(!editing && flowStep ? (step === "length" && form.datesMode === "exact" ? "lengthExact" : flowStep.title) : step) as "vibe"}`)}</h1>
            {/* One line under the question where it helps ("Including you.", "Pick up to 3 …") – no tooltips. */}
            {!editing && flowStep && t.has(`subtitles.${flowStep.title}` as "subtitles.themes") && <p className="mt-2 max-w-[60ch] text-body text-muted">{t(`subtitles.${step === "length" && form.datesMode === "exact" ? "lengthExact" : flowStep.title}` as "subtitles.themes")}</p>}
          </>
        )}
        <div ref={bodyRef} className={editing ? "mt-6" : cn(step === "start" && "flex min-h-0 flex-1 flex-col")}>
          {body}
        </div>
      </div>
      {/* Editing (a list, no guided steps): Back and Next as a fixed bar at the bottom – the page's tone, no line; its buttons on the question's
          column. The new House's steps have theirs in the shared frame (FlowShell). */}
      {editing && (
      <div data-create-bar className="fixed inset-x-0 bottom-(--vv-kb,0px) z-30 bg-(--bg) pb-[max(12px,var(--safe-bottom))] pt-3 md:bottom-(--tabbar-safe) md:pb-4 md:pt-4">
        <div className="mx-auto w-[min(100%-2*var(--page-margin),1200px)] md:max-split:w-[min(100%-2*var(--page-margin),640px)] split:grid split:grid-cols-[62fr_38fr] split:gap-16">
          <div className="flex flex-nowrap items-center gap-3">
            {canGoBack && (
              <Button variant="tertiary" onClick={back} className="-ml-4">
                {t("back")}
              </Button>
            )}
            <span className="flex-1" />
            {actions}
          </div>
        </div>
      </div>
      )}
    </section>
  );

  const openedStay = openedId ? store.stays.find((s) => s.id === openedId) : undefined;
  if (openedStay && openedStay.templateId) return <TemplatePublished stay={openedStay} me={me} />;
  if (openedStay) return <OpenedScreen stay={openedStay} notified={notified} host={me} form={form} linkToken={linkToken} preselect={preselect} />;

  return (
    <>
      {restore && !editing && (
        <Suspense fallback={null}>
          <LinkParams onRead={readLinkParams} />
        </Suspense>
      )}
      <span className="sr-only" aria-live="polite">
        {progress !== null ? tFlow("progress", { current: flowIndex + 1, total: flowSteps.length }) : ""}
      </span>
      {(() => {
        const aside = (
          <>
            <div className={editing ? CARD_BOX : FLOW_CARD_BOX}>{card}</div>
            {!editing && me && (me.socials ?? []).length === 0 && (
              <p className={cn(FLOW_CARD_BOX, "mt-3 text-small text-muted")}>
                {t.rich("socialsHint", { link: (chunks) => <a href="/profile?edit=1" target="_blank" rel="noopener noreferrer" className="text-ink underline underline-offset-4">{chunks}</a> })}
              </p>
            )}
          </>
        );
        const inner = (
          <>
        {/* Phones and narrow windows: the live preview behind a button. */}
        <div className="mb-4 flex justify-end split:hidden">
          <Button variant="secondary" onClick={() => setPreviewOpen(true)}>
            <Eye />
            {t("previewButton")}
          </Button>
        </div>
        {!editing && step === "vibe" && templates.length > 0 && (
          <TemplatePicker
            className="mb-10"
            templates={templates}
            onPick={(template) => {
              // Everything but the dates; dates from a link stay, and so do invites.
              setForm((f) => ({ ...template.form, month: f.month, monthEnd: f.monthEnd, datesMode: f.datesMode, startDate: f.startDate, endDate: f.endDate, inviteIds: f.inviteIds, againFrom: f.againFrom }));
              setStep("place");
            }}
            onRemove={(id) => setTemplates(removeTemplate(id))}
          />
        )}
        {question}
          </>
        );
        if (editing) return <CreateLayout bar aside={aside}>{inner}</CreateLayout>;
        // Step 0 is a page, not a flow step (CLAUDE.md "Start a House – Einstiegsseite wie Explore"): Explore's layout, a normal page height –
        // FlowShell (one window, centred, height-limited) only from the first question on.
        if (step === "start") return <div data-create-start className="animate-[fade-in_150ms_ease-out] motion-reduce:animate-none">{body}</div>;
        // A new House: the guided steps' frame (CLAUDE.md "Abläufe – ein Step-Gerüst") – segmented progress, Back · Next at the bottom, from
        // 744px one window without scrolling, full width on the page grid, the preview card on the right (as high as the window lets it).
        return (
          <FlowShell
            data-create-steps
            // Step 0 isn't a segment (only steps 1–4); from a template steps 1–3 already show as done. No preview card on step 0.
            // Four chapters (CLAUDE.md "Start a House – eine Frage pro Bildschirm"): each fills as its steps on this way go by (skipped ones don't count).
            steps={BAR_PARTS.length}
            current={chapter.index}
            fills={chapter.fills}
            // One question a screen (CLAUDE.md "Start a House – Layout der Teilschritte"): the buttons under the content, one continuous
            // orange progress bar bottom centre – the steps done of this way's steps.
            variant="steps"
            progressFill={barSteps.length ? Math.max(0, barSteps.indexOf(step)) / barSteps.length : 0}
            progressLabel={tFlow("progress", { current: Math.max(1, barSteps.indexOf(step) + 1), total: barSteps.length })}
            onBack={canGoBack ? back : null}
            backLabel={t("back")}
            actions={actions}
            stepHead={stepHeadNode}
            aside={aside}
            // Step 0's heading stands centred in its block (StartStep) – no head row (CLAUDE.md "Start a House – Einstieg aufgeräumt").
            head={undefined}
            // Step 0 only (CLAUDE.md "Start a House – Schritt 0"): the left margin of heading, line and card row = the gap between the cards.
            className="create-flow animate-[fade-in_150ms_ease-out] motion-reduce:animate-none"
          >
            {inner}
          </FlowShell>
        );
      })()}

      <Sheet open={previewOpen} onClose={() => setPreviewOpen(false)} title={t("livePreview")}>
        <div className="mx-auto max-w-90">{card}</div>
      </Sheet>
      {hostCode.sheet}
    </>
  );
}

/** The preview card's fixed size: 360 × 450 (4:5) – the same in every step and on the success screen. */
const CARD_W = 360;
const CARD_BOX = "mx-auto w-[min(100%,360px)]";
/** In the steps' frame: exactly one Explore feed column wide (.explore-slide), the same card as in the feed. */
const FLOW_CARD_BOX = "explore-slide ml-auto max-w-full";

/**
 * Open a House's page: one centred container (at most 1200px, the header's margins), two columns 62 : 38 (the golden section), 64px apart,
 * both vertically centred in the area under the header. The card is sticky at the same place in every step; only the left side changes.
 * Under 1100px one column, the card behind "Preview".
 */
function CreateLayout({ aside, children, bar = false }: { aside: ReactNode; children: ReactNode; /** The steps: room for the fixed Back / Next bar */ bar?: boolean }) {
  return (
    <div
      // Phones: room under the last line for the fixed Back / Next bar. Tablet: one centred column, at most 640px (the preview behind "Preview").
      className="create-flow animate-[fade-in_150ms_ease-out] motion-reduce:animate-none mx-auto w-[min(100%-2*var(--page-margin),1200px)] pb-32 pt-6 md:max-split:w-[min(100%-2*var(--page-margin),640px)] split:grid split:grid-cols-[62fr_38fr] split:gap-16 split:py-0 split:pb-[calc(var(--create-bar-h)+var(--tabbar-safe))]"
      style={{ ["--create-card-h" as string]: `${(CARD_W * 5) / 4}px`, ["--create-bar-h" as string]: bar ? "76px" : "0px" }}
    >
      <div className="flex min-w-0 flex-col justify-center split:min-h-[calc(100dvh-var(--header-total)-16px-var(--create-bar-h)-var(--tabbar-safe))] split:py-10">{children}</div>
      <aside className="hidden split:block">
        <div className="sticky top-[calc(var(--header-total)+16px)] flex h-[calc(100dvh-var(--header-total)-16px-var(--create-bar-h)-var(--tabbar-safe))] items-center justify-center">
          <div className="w-full">{aside}</div>
        </div>
      </aside>
    </div>
  );
}

/** It's open: the card, the link and the story image, who heard first, and the way on. */
/** On the success screen of a House with a host experience, while payouts aren't ready: why, and "Set up payouts". */
function OpenedPayouts() {
  const t = useTranslations("payouts");
  const { status } = usePayoutAccount();
  const [open, setOpen] = useState(false);
  if (status === null || status === "active") return null;
  return (
    <div className="card-soft mt-8 flex flex-wrap items-center gap-4 rounded-3xl p-6">
      <div className="min-w-0 flex-1">
        <p className="text-body font-semibold text-ink">{t("openedTitle")}</p>
        <p className="text-small text-muted">{t("openedText")}</p>
      </div>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        {t("setupAction")}
      </Button>
      <PayoutSetupSheet open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

function OpenedScreen({ stay, notified, host, form, linkToken, preselect }: { stay: Stay; notified: number; host?: User; form: FormState; /** "Invite by link" */ linkToken: string | null; /** Picked already in "Fill your House" */ preselect: string[] }) {
  const t = useTranslations("create.opened");
  const showToast = useToast();
  const store = useStore();
  const invite = linkToken ? store.houseInvites.find((i) => i.token === linkToken) : undefined;
  async function copyInvite() {
    if (!invite) return;
    try {
      await copyText(houseInviteUrl(window.location.origin, stay, invite));
      showToast(t("inviteCopied"));
    } catch {
      // The clipboard can be refused; nothing else to do.
    }
  }
  const { story, busy } = useHostShare(stay);
  const [saved, setSaved] = useState(false);
  // ONE last page (CLAUDE.md "Open a House Teil 2"): "Your House is open." – share, spots for friends, your people – and the way on.
  return (
    <CreateLayout
      aside={
        <div className={CARD_BOX}>
          <HouseCard stay={stay} host={host} crew={host ? [host] : []} preview />
        </div>
      }
    >
      <div data-flow-done className="question-in split:py-10">
        <OpenedInvite
          stay={stay}
          preselect={preselect}
          onStory={story}
          storyBusy={busy !== null}
          head={
            <div>
              <h1 className="text-h1 text-ink">{t("title")}</h1>
              <p className="mt-3 max-w-[560px] text-body-lg text-muted">{t("text")}</p>
              {notified > 0 && <p className="mt-3 text-body-lg font-semibold text-ink">{t("notified", { count: notified })}</p>}
              {/* Phones: the card under the sentence (the side column is hidden there). */}
              <div className={cn(CARD_BOX, "mt-8 split:hidden")}>
                <HouseCard stay={stay} host={host} crew={host ? [host] : []} preview />
              </div>
              {/* A host experience is paid to the host through Simpulo: payouts first (Stripe Connect). */}
              {(stay.hostFeePerPerson ?? 0) > 0 && <OpenedPayouts />}
            </div>
          }
          extra={
            invite ? (
              <PanelCapsule onClick={copyInvite}>
                <UserPlus aria-hidden className="size-4" />
                {t("copyInvite")}
              </PanelCapsule>
            ) : undefined
          }
          links={
            <>
              <Button variant="tertiary" href={`/h/${stay.id}?tab=manage`}>
                {t("yourHouses")}
              </Button>
              <Button
                variant="tertiary"
                disabled={saved}
                onClick={() => {
                  saveTemplate(form, new Date());
                  setSaved(true);
                  showToast(t("templateSaved"));
                }}
              >
                {t("saveTemplate")}
              </Button>
            </>
          }
        />
      </div>
    </CreateLayout>
  );
}

/**
 * Reports the link's search params (?again=, ?invite=, ?place=…, ?opened=) to the flow. useSearchParams needs a Suspense
 * boundary on this prerendered page – here it wraps only this empty component.
 */
function LinkParams({ onRead }: { onRead: (params: URLSearchParams) => void }) {
  const params = useSearchParams();
  const key = params.toString();
  const read = useEffectEvent(() => onRead(new URLSearchParams(key)));
  useEffect(() => read(), [key]);
  return null;
}

/** The overview's quiet "Start over": a first tap asks "Discard this draft?" right in the line (Discard · Keep), the second clears it. */
function StartOverLink({ onConfirm }: { onConfirm: () => void }) {
  const t = useTranslations("create.resume");
  const [asking, setAsking] = useState(false);
  const link = "font-semibold text-ink underline-offset-4 hover:underline";
  return (
    <p data-start-over className="flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-muted">
      {asking ? (
        <>
          <span>{t("discardTitle")}</span>
          <button type="button" onClick={() => (setAsking(false), onConfirm())} className={link}>
            {t("discard")}
          </button>
          <button type="button" onClick={() => setAsking(false)} className={link}>
            {t("keep")}
          </button>
        </>
      ) : (
        <button type="button" onClick={() => setAsking(true)} className="underline-offset-4 hover:text-ink hover:underline">
          {t("startOver")}
        </button>
      )}
    </p>
  );
}
