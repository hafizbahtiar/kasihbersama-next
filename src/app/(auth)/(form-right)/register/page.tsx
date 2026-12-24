import type { Metadata } from "next"

import { RegisterForm } from "@/features/auth/components/register-form"
import { skipIfSignedIn } from "@/features/auth/services/session"

export const metadata: Metadata = { title: "Daftar akaun" }

export default async function RegisterPage({
  searchParams,
}: PageProps<"/register">) {
  await skipIfSignedIn(searchParams)
  return <RegisterForm />
}
