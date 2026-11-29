import { SIGNUPS_OPEN } from "@/lib/config";
import { AuthForm } from "../auth-form";

export const metadata = { title: "Log in" };

export default function LoginPage() {
  return <AuthForm mode="login" signupsOpen={SIGNUPS_OPEN} />;
}
