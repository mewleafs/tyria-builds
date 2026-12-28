/**
 * A T of three trait nodes that is also a sword: the outer nodes are the guard and the middle one is its gem, which
 * takes the profession's colour. Drawn by hand; `public/favicon.svg` is the same with a red gem.
 */
export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 64 70" aria-hidden="true">
      <path fill="#f8f0e0" d="M21.5 26H32V70L25 57z" />
      <path fill="#b3a288" d="M42.5 26H32V70L39 57z" />
      <path fill="#75664f" d="M30.7 30h2.6v26L32 61l-1.3-5z" />
      <path fill="#a87a3a" d="M10 12h44v11H10z" />
      <path fill="#e9c67c" d="M10 12h44v5H10z" />
      <Node x={10} />
      <Node x={54} />
      <path fill="#fbe9b8" d="M32 1l14.7 8.5L32 18z" />
      <path fill="#e9c67c" d="M32 1L17.3 9.5v17L32 18z" />
      <path fill="#a87a3a" d="M46.7 9.5v17L32 35V18z" />
      <path fill="#7a5426" d="M17.3 26.5L32 35V18z" />
      <path className="gem" d="M32 5.5l10.8 6.25v12.5L32 30.5l-10.8-6.25v-12.5z" />
      <path fill="#fff" opacity="0.5" d="M32 5.5l10.8 6.25L32 18l-10.8-6.25z" />
      <path fill="#000" opacity="0.42" d="M32 30.5l10.8-6.25L32 18l-10.8 6.25z" />
    </svg>
  )
}

/** Each end of the guard. */
function Node({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 17.5)`}>
      <path fill="#e9c67c" d="M0-10l8.7 5v10L0 10l-8.7-5V-5z" />
      <path fill="#a87a3a" d="M8.7-5v10L0 10l-8.7-5L0 0z" />
      <path fill="#7a5426" d="M0-5.5l4.8 2.75v5.5L0 5.5l-4.8-2.75v-5.5z" />
      <path fill="#fbe9b8" d="M0-3.8l3.3 1.9v3.8L0 3.8l-3.3-1.9v-3.8z" />
    </g>
  )
}
