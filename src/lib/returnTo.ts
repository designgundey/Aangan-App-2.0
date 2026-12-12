/**
 * Where login and the pass go once done. Back to a booking that sent them there means *back*: the
 * booking screen is still underneath with its form as filled in. Replacing with a new copy left the
 * old one in the stack, so Back showed a second, stale form.
 */
export function returnTo(
  router: { back: () => void; replace: (href: never) => void; canGoBack: () => boolean },
  next: string,
): void {
  if (next.startsWith('/book/') && router.canGoBack()) router.back();
  else router.replace(next as never);
}
