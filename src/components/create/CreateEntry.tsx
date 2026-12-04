"use client";

import { useSearchParams } from "next/navigation";
import { CreateStayForm } from "@/components/views/CreateStayForm";
import { HostApply } from "@/components/platform/HostApply";
import { canOpenHouseAs, usePlatformPhase } from "@/config/platform";
import { useIsAdmin } from "@/lib/admin/access";
import { contactByToken, useAdminData } from "@/lib/admin/store";
import { getCurrentUser, useStore } from "@/lib/store";
import { useEffect } from "react";
import { hasMinimumProfile, openQuickIntro } from "@/lib/quickIntro";

/**
 * /create: Open a House – or, before the launch without an accepted application (config/platform.ts canOpenHouseAs), "Become a host": the
 * application, or where yours stands (components/platform/HostApply.tsx – the same as /apply). Two links from Admin › Launch › Onboarding
 * (CLAUDE.md "Entwurf für einen künftigen Host"): `?forContact=<Akquise contact>` (admins only) builds the House FOR that person – a private
 * draft they claim with its link; `?founding=<token>` (their Founding-Link, path A) lets them open their own House before the launch and
 * makes them a Founding Host when it's opened.
 */
export function CreateEntry() {
  const phase = usePlatformPhase();
  const me = getCurrentUser(useStore());
  const params = useSearchParams();
  const isAdmin = useIsAdmin();
  const contacts = useAdminData().acquisitionContacts ?? [];
  const forContact = params.get("forContact");
  const contact = forContact && isAdmin ? contacts.find((c) => c.id === forContact) : undefined;
  // "Open a House" without the minimum profile: "Quick intro · 30 sec" first (CLAUDE.md "Profil final", 7) – then the flow goes on.
  const needsIntro = Boolean(me && !hasMinimumProfile(me) && !forContact && canOpenHouseAs(phase, me));
  useEffect(() => {
    if (needsIntro) openQuickIntro();
  }, [needsIntro]);
  if (contact) return <CreateStayForm claimFor={{ contactId: contact.id, name: contact.name }} />;
  const foundingToken = params.get("founding");
  const founding = foundingToken ? contactByToken("founding", foundingToken) : null;
  if (founding) return <CreateStayForm founding={{ contactId: founding.id }} />;
  if (canOpenHouseAs(phase, me)) return <CreateStayForm />;
  return <HostApply />;
}
