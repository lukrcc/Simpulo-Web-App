import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import { JoinGroupView } from "@/components/stay/GroupInvite";
import { PRIVATE_ROBOTS } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("groupInvite");
  return { title: t("signUp"), robots: PRIVATE_ROBOTS };
}

/** A group request's invite (CLAUDE.md "Gemeinsam beitreten = Gruppen-Anfrage"): Confirm · Decline – without an account, sign up first. */
export default function JoinPage({ params }: PageProps<"/join/[token]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <JoinGroupView params={params} />
    </Suspense>
  );
}
