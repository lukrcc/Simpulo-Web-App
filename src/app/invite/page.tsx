import { redirect } from "next/navigation";

/** /invite – "Invite friends" is a sheet now (CLAUDE.md "Netzwerk im Profil"): the old page leads to the profile, which opens it. */
export default function InvitePage() {
  redirect("/profile?invite=1");
}
