/** Five trait nodes joined into a T: a path of choices, like the ones in a build. */
export function Logo() {
  const nodes = [[8, 11], [24, 11], [40, 11], [24, 26], [24, 41]]
  return (
    <svg className="logo" viewBox="0 0 48 52" aria-hidden="true">
      <path d="M8 11H40M24 11V41" fill="none" stroke="currentColor" strokeWidth="4" />
      {nodes.map(([x, y]) => (
        <path key={`${x}-${y}`} d={`M${x} ${y - 8}l7 4v8l-7 4-7-4v-8z`} fill="currentColor" />
      ))}
    </svg>
  )
}
