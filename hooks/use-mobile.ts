import * as React from "react"

/** Từ 1280px thì ngăn chi tiết đứng cạnh trang, trang co lại (app/globals.css → data-shell); hẹp hơn thì ngăn phủ lên trang */
const QUERY = "(max-width: 1279px)"

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(QUERY)
  mql.addEventListener("change", onChange)
  return () => mql.removeEventListener("change", onChange)
}

export function useNoRoomBeside() {
  return React.useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false
  )
}
