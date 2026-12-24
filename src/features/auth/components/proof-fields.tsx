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
          label="Kod daripada aplikasi, atau kod sandaran"
        />
      ) : null}
    </>
  )
}

export const readProof = (form: FormData) => ({
  password: String(form.get("password")),
  code: String(form.get("code") ?? ""),
})
