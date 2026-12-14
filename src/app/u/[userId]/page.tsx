import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { ProfileCardPage } from "@/components/profile/ProfileCard";
import { publicName } from "@/config/privacy";
import { getHouses, getUsers } from "@/lib/data";
import { publicProfileMeta, userByProfileId } from "@/lib/privacy";
import { profileShareTitle } from "@/lib/shareMeta";

/** Guests' profiles are never indexed and nothing on them is followed (people, not pages to find); a host decides for their host page. */
const NOINDEX: Metadata["robots"] = { index: false, follow: false };

/**
 * /u/{profile id} – the id can't be guessed (lib/privacy.ts profileIdOf; an account id like "u5" opens nothing). Link previews as a logged-out
 * viewer sees it (lib/privacy.ts): a host's page – first name + short profile, indexed only with "Show my host page in search engines" (Anchor
 * creators: on by default); a guest's profile – nothing (no name, no photo), noindex, nofollow. The image: ./opengraph-image.tsx.
 */
export async function generateMetadata({ params }: PageProps<"/u/[userId]">): Promise<Metadata> {
  const { userId } = await params;
  const user = userByProfileId(getUsers().filter((u) => !u.deletedAt), userId);
  const t = await getTranslations("meta.pages");
  if (!user) return { title: t("profile"), robots: NOINDEX };
  const { host, index } = publicProfileMeta(user, getHouses());
  if (!host) return { title: t("profile"), robots: NOINDEX };
  const name = publicName(user, null);
  const description = user.bio || undefined;
  // "Lukas · Germany · Hosts 1 House" (lib/shareMeta.ts) – the same count as the share image.
  const hosted = getHouses().filter((s) => s.hostId === user.id && s.status !== "draft" && s.status !== "draft_unclaimed").length;
  const shareTitle = profileShareTitle(name, user.country, hosted);
  return {
    title: name,
    description,
    robots: index ? { index: true, follow: true } : NOINDEX,
    openGraph: { title: shareTitle, description },
    twitter: { card: "summary_large_image", title: shareTitle, description },
  };
}

/** The profile card on its own page – only for links from outside (CLAUDE.md "Profil als Pop-up"): the top bar, the card centred, its X
 *  goes home. Inside the app profiles open as the pop-up (useProfileModal) – nothing links here. */
export default function UserProfilePage({ params }: PageProps<"/u/[userId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProfileCardPage params={params} />
    </Suspense>
  );
}
