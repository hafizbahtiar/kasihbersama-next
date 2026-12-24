import { PasswordField } from "./password-field"
import { SecondStepCodeField } from "./second-step-code-field"

/** What every change to an account's security asks for. */
export function ProofFields({ hasSecondStep }: { hasSecondStep: boolean }) {
  return (
    <>
      <PasswordField label="Kata laluan sekarang" />
      {hasSecondStep ? (
        <SecondStepCodeField
          isBackup
          label="Kod pengesahan dua langkah"
          description="Buka aplikasi pengesah pada telefon anda, seperti Google Authenticator, dan isi 6 digit di bawah Kasih Bersama. Kod sandaran juga boleh digunakan."
        />
      ) : null}
    </>
  )
}

export const readProof = (form: FormData) => ({
  password: String(form.get("password")),
  code: String(form.get("code") ?? ""),
})
