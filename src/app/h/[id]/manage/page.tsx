import { redirect } from "next/navigation";

/** Old links (CLAUDE.md "Manage-Seite entfernt"): there is no manage page – /houses/[id] forwards to the House page; ?focus= goes along. */
export default async function HostManagePage({ params, searchParams }: PageProps<"/h/[id]/manage">) {
  const { id } = await params;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) if (typeof value === "string") query.set(key, value);
  const q = query.toString();
  redirect(`/houses/${id}${q ? `?${q}` : ""}`);
}
