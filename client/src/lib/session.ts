/** Path the page was opened (or reloaded) on, so screens can tell a fresh visit from in-app navigation. */
const loadedPath = typeof window === 'undefined' ? '/' : window.location.pathname;
let navigated = false;

export function noteLocation(pathname: string): void {
  if (pathname !== loadedPath) navigated = true;
}

/** True while the user is still on the first screen of this page load. */
export function isFreshVisit(): boolean {
  return !navigated;
}
