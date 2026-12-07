import { redirect } from "next/navigation";

/** /owner → the Owner view's first tab. */
export default function OwnerIndex() {
  redirect("/owner/places");
}
