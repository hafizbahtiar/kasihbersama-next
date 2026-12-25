import "server-only"

import { getCloudflareContext } from "@opennextjs/cloudflare"

import { MyInvois } from "./my-invois"

type Keys = Pick<
  CloudflareEnv,
  "MYINVOIS_CLIENT_ID" | "MYINVOIS_CLIENT_SECRET" | "MYINVOIS_API_URL"
>

/** Kept between requests, for its login. */
let client: MyInvois | undefined

/** Undefined without a key. */
export function getMyInvois() {
  // In production, only what is set on Cloudflare counts, as with APP_URL.
  const keys: Keys =
    process.env.NODE_ENV === "production"
      ? getCloudflareContext().env
      : {
          MYINVOIS_CLIENT_ID: process.env.MYINVOIS_CLIENT_ID,
          MYINVOIS_CLIENT_SECRET: process.env.MYINVOIS_CLIENT_SECRET,
          MYINVOIS_API_URL: process.env.MYINVOIS_API_URL,
        }
  const { MYINVOIS_CLIENT_ID: clientId, MYINVOIS_CLIENT_SECRET: clientSecret } =
    keys
  if (!clientId || !clientSecret) {
    return undefined
  }
  return (client ??= new MyInvois({
    clientId,
    clientSecret,
    baseUrl: keys.MYINVOIS_API_URL || "https://api.myinvois.hasil.gov.my",
  }))
}
