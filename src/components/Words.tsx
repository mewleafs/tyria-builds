import { hyphenate } from '../words.ts'

/** Words shorter than the ones that usually break, which only do it in a place narrower than them. */
const SHORT = 8

/**
 * A name for a narrow place: a long word goes to the next line, and breaks only if it's wider than a whole one.
 * With two long ones there is no room for that, so they break wherever the line ends.
 */
export function Words({ children }: { children: string }) {
  const words = children.split(/( )/)
  if (words.filter((word) => word.length > 11).length > 1) return hyphenate(children)
  return words.map((word, i) => (hyphenate(word, SHORT) === word ? word : <span key={i} className="word">{hyphenate(word, SHORT)}</span>))
}
