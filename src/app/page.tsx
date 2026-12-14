import { redirect } from "next/navigation";
import { PUBLIC_HOME } from "@/lib/access";

// No sign-in for the dashboards: the site opens on the Executive dashboard.
// (/sign-in is kept only for the Control Panel.)
export default function RootPage() {
  redirect(PUBLIC_HOME);
}
