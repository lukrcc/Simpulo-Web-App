import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { InboxSkeleton } from "@/components/skeletons/InboxSkeleton";
import { InboxList } from "@/components/views/InboxList";
import { MessagesScopeProvider } from "@/lib/messagesScope";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.pages");
  return { title: t("messages") };
}

/** /owner/messages – Owner view › Messages (CLAUDE.md "Owner view – Messages"): only the owner chats and Simpulo Support. */
export default function OwnerMessagesPage() {
  return (
    <Suspense fallback={<InboxSkeleton />}>
      <MessagesScopeProvider scope="owner">
        <InboxList />
      </MessagesScopeProvider>
    </Suspense>
  );
}
