import { redirect } from "next/navigation";

// ALU-CHII no longer has its own sign-in: everyone signs in on /sign-in, and ALU-CHII opens for the accounts
// given it in the Control Panel (Accounts → Can open → ALU-CHII). Old links to this page land on ALU-CHII,
// or (not signed in / no access) the middleware sends them to the main sign-in.
export default function OldAluChiiSignIn() {
  redirect("/alu-chii/at-a-glance");
}
