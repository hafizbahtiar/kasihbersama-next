/**
 * False for a name that hides something or passes itself off as this site:
 * invisible or direction-changing characters, no letters at all, or letters
 * that look Latin and are not.
 */
export function isPlainName(name: string) {
  return (
    /\p{L}/u.test(name) &&
    !/[\p{C}\p{Default_Ignorable_Code_Point}]/u.test(name) &&
    !(
      /\p{Script=Latin}/u.test(name) &&
      /[\p{Script=Cyrillic}\p{Script=Greek}]/u.test(name)
    ) &&
    !name
      .toLowerCase()
      .replace(/[^\p{L}]/gu, "")
      .includes("kasihbersama")
  )
}

/** One line, without stray spaces, and one form for look-alike characters. */
export const tidyName = (name: string) =>
  name.slice(0, 1000).normalize("NFKC").trim().replace(/\s+/g, " ")
