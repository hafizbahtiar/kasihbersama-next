import type { Metadata } from "next"

import { LoginForm } from "@/features/auth/components/login-form"
import { skipIfSignedIn } from "@/features/auth/services/session"

export const metadata: Metadata = { title: "Log masuk" }

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  await skipIfSignedIn(searchParams)
  return <LoginForm />
}
