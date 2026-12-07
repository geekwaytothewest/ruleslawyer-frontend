/**
 * Build the Auth0 login URL that sends the user back to `returnTo` (an app
 * path, without basePath) once they've signed in or registered.
 */
export function loginUrl(
  returnTo: string = "/dashboard",
  { signup = false }: { signup?: boolean } = {}
) {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  const encodedReturnTo = encodeURIComponent(`${basePath}${returnTo}`);
  const screenHint = signup ? "screen_hint=signup&" : "";
  return `${basePath}/auth/login?${screenHint}returnTo=${encodedReturnTo}`;
}
