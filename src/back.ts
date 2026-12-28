// The browser's Back button: what is open over the page closes first, and only then does it go to the page before.
//
// Each thing that opens over the page (a sheet, the clean view) takes a step of the history, with the same address. The
// address says the build, which can change while something is open, so the last one written for each page is kept here:
// the step under it still has the old one.

import { useLayoutEffect, useRef } from 'react'

interface Step {
  /** Which page it belongs to: a profession's build or the first screen. */
  page: number
  /** How many things are open over it. */
  layers: number
}

const stepNow = () => history.state as Step | null
const put = (step: Step, address: string = location.href) => history.replaceState(step, '', address)

let last = Date.now()
const newPage = () => (last = Math.max(last + 1, Date.now()))

let page = stepNow()?.page ?? newPage()
/** The steps that the history has for what is open. After a reload with something open there can be one too many. */
let steps = stepNow()?.layers ?? 0
const open: (() => void)[] = []
const addresses = new Map<number, string>()
/** Going back was the page's own doing, to take away a step that isn't needed. */
let own = false
let onPage = () => {}

/** Changes the address of the page on screen. */
export function write(address: string) {
  put({ page, layers: steps }, address)
  addresses.set(page, location.href)
}

/** Goes to another page. If something is open, its step becomes the new page, which closes it. */
export function goTo(address: string) {
  page = newPage()
  if (steps) put({ page, layers: 0 }, address)
  else history.pushState({ page, layers: 0 } satisfies Step, '', address)
  steps = 0
}

/** Runs when Back, Forward or a link pasted into this tab leave another page in the address. */
export function useMoves(handler: () => void) {
  useLayoutEffect(() => { onPage = handler })
}

/** While this is on screen, and `on`, Back closes it. */
export function useLayer(onClose: () => void, on = true) {
  const latest = useRef(onClose)
  latest.current = onClose
  useLayoutEffect(() => {
    if (!on) return
    const close = () => latest.current()
    open.push(close)
    settle()
    return () => {
      const at = open.indexOf(close)
      if (at >= 0) open.splice(at, 1)
      settle()
    }
  }, [on])
}

let timer = 0
/** Leaves as many steps as things are open. It waits, because one often closes to open another. */
function settle() {
  clearTimeout(timer)
  timer = window.setTimeout(() => {
    if (own) return
    while (steps < open.length) history.pushState({ page, layers: ++steps } satisfies Step, '')
    if (steps > open.length) {
      own = true
      history.go(open.length - steps)
    }
  })
}

addEventListener('popstate', () => {
  const step = stepNow()
  const same = step?.page === page
  own = false
  steps = step?.layers ?? 0
  page = step?.page ?? newPage()
  if (!step) put({ page, layers: 0 })
  const address = addresses.get(page)
  if (address && address !== location.href) put({ page, layers: steps }, address)
  for (const close of open.splice(same ? steps : 0).reverse()) close()
  if (!same) onPage()
  settle()
})

if (!stepNow()) put({ page, layers: 0 })
settle()
