import { redirect } from "next/navigation";

/** /owner → the Owner view's first tab, Today. */
export default function OwnerIndex() {
  redirect("/owner/today");
}
