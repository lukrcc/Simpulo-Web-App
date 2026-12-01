"use client";

// Freigaben (config/releases.ts): whether a product feature is released. Mock: the admin's data in this browser. TODO(backend): a config
// document every client reads.
import { RELEASES, type ReleaseId } from "@/config/releases";
import { useAdminData } from "@/lib/admin/store";

export function useRelease(id: ReleaseId): boolean {
  const data = useAdminData();
  return data.releases?.[id] ?? RELEASES.find((r) => r.id === id)?.default ?? false;
}
