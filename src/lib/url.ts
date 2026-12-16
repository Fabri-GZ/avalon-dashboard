/**
 * Sets or removes a query param of the current address. `replaceState` and not
 * the router: the address changes without requesting the page again.
 */
export function replaceSearchParam(name: string, value: string | null) {
  const url = new URL(window.location.href)
  if (value === null) url.searchParams.delete(name)
  else url.searchParams.set(name, value)
  window.history.replaceState(null, '', url)
}
