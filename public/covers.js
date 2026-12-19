export function cover(namespace) {
  if(namespace==='race') return `<svg viewBox="0 0 128 56" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true" shape-rendering="crispEdges">
    <path fill="#ed7696" d="M0 0h128v56H0z"/><circle cx="81" cy="21" r="15" fill="#ffdb86"/>
    <path fill="#9552ab" d="M0 10l20 9 17-13 31 21 16-4 22-18 22 12v39H0z"/>
    <path fill="#473577" d="M0 27L18 8l28 21 13-8 9 7 18-3 32-15 10 8v38H0z"/>
    <path fill="#35c3c2" d="M0 32h128v24H0z"/><path fill="#ffede3" d="M59 31h18l51 25H0z"/>
    <path fill="#372b53" d="M60 31h16l40 25H12z"/><path fill="none" stroke="#66ffd4" stroke-width="3" d="M50 33V23l6-6h19l6 6v10"/>
    <path fill="#251834" d="M40 39h10v15H40zm32 0h10v15H72z"/><path fill="#ffb329" d="M50 37h22v15H50z"/>
    <path fill="#006e78" d="M53 25h16v10H53zm3-3h10v15H56z"/><path fill="#fff6d9" d="M59 22h4v14h-4zm0 16h4v11h-4z"/>
    <path fill="#ff3c5f" d="M35 30l21 4h11v4H51zM52 45h5v4h-5zm13 0h5v4h-5z"/>
  </svg>`;
  return `<img src="/${namespace}.png" width="268" height="144" alt="">`;
}
