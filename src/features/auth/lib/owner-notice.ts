import { CONTACT_EMAIL } from "../../../config/site.ts"

const RESET =
  'tekan "Lupa kata laluan" di halaman log masuk untuk memilih kata laluan baharu dengan segera, kemudian '

/** Tells the owner of a change to their account, in case it was not them. */
export const ownerNotice = (
  change: string,
  appUrl: string,
  /** False when this inbox no longer receives the link for it. */
  canReset = true
) => ({
  subject: change,
  heading: change,
  body: `Ini berlaku pada akaun Kasih Bersama anda sebentar tadi. Jika anda yang melakukannya, anda tidak perlu buat apa-apa.`,
  action: { label: "Semak keselamatan akaun", url: `${appUrl}/security` },
  note: `Bukan anda? Sila ${canReset ? RESET : ""}hubungi ${CONTACT_EMAIL}.`,
})
