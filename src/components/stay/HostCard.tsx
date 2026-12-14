import { ProfileTrigger } from "@/components/profile/ProfileModal";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { buttonStyles } from "@/components/ui/ActionButton";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { SocialLinks } from "@/components/SocialLinks";
import { HostsBadge } from "@/components/ui/ProHostLabel";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import type { User } from "@/lib/types";

/** Who's hosting. Avatar, name and "View profile" all link to the profile. */
export function HostCard({ host, action }: { host: User; /** Beside "View profile": Message */ action?: ReactNode }) {
  const t = useTranslations("house.hostCard");

  return (
    <div className="flex gap-4">
      <ProfileTrigger userId={host.id} className="shrink-0 self-start rounded-full" label={t("profile", { name: host.name })}>
        <PersonPhoto src={host.photos[0]} alt={host.name} size={72} className="size-18" />
      </ProfileTrigger>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
          <ProfileTrigger userId={host.id} className="text-left font-semibold text-ink hover:underline">
            {t("identity", { name: host.name, age: host.age, country: host.country })}
          </ProfileTrigger>
          {host.verified && <VerifiedBadge />}
        </div>
        <HostsBadge user={host} tone="light" tagline className="mt-1" />
        {host.languages.length > 0 && <p className="mt-0.5 text-small text-muted">{t("speaks", { languages: host.languages.join(", ") })}</p>}
        <SocialLinks user={host} variant="icons" className="mt-3" />
        {host.bio && <p className="mt-3 line-clamp-2 text-body text-ink">{host.bio}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <ProfileTrigger userId={host.id} className={buttonStyles("tertiary", "md")}>
            {t("viewProfile")}
          </ProfileTrigger>
          {action}
        </div>
      </div>
    </div>
  );
}
