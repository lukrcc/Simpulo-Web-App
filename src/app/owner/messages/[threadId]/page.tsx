import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ThreadSkeleton } from "@/components/skeletons/ThreadSkeleton";
import { ThreadView } from "@/components/views/ThreadView";
import { MessagesScopeProvider } from "@/lib/messagesScope";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta.pages");
  return { title: t("chat") };
}

/** /owner/messages/[id] – one owner chat (or Simpulo Support) in the Owner view. */
export default function OwnerThreadPage({ params }: PageProps<"/owner/messages/[threadId]">) {
  return (
    <Suspense fallback={<ThreadSkeleton />}>
      <MessagesScopeProvider scope="owner">
        <ThreadView params={params} />
      </MessagesScopeProvider>
    </Suspense>
  );
}
