const RINGGIT = new Intl.NumberFormat("en-MY", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** Money is kept in sen, as whole numbers. */
export const formatSen = (sen: number) => `RM ${RINGGIT.format(sen / 100)}`
