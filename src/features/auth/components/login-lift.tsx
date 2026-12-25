/**
 * Lets the browser animate from the login page to the app, across a full page
 * load. Both pages must ask, so only these two do. Browsers without it just cut.
 */
export function LoginLift() {
  return (
    <style href="login-lift" precedence="default">
      {"@view-transition { navigation: auto }"}
    </style>
  )
}
