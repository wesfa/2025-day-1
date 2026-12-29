// Pixel art as images.
// The pixel drawings (UI icons, food icons, rank shields, muscle maps) are made of one SVG square per run of pixels.
// Put inline, every square is a page element the phone has to style, lay out and paint again on each redraw -
// thousands per screen, which is what made screen changes and animations stutter on iPhone. Instead each drawing
// is turned into an image once (a blob: URL, cached), and every copy of it on screen is a single element.
// Copies with a known size (or that fill their box) are drawn as a background on an empty <i>, not an <img>: an <img>
// fires its own load task on every redraw even when cached, and a screen with ~40 icons queued ~40 of those ahead of
// its first paint (a tab switch on a slow phone waited ~200 ms for them). A cached background paints in the first frame.
const urls = new Map();

export function svgUrl(svg) {
  let u = urls.get(svg);
  if (u) return u;
  const s = svg.includes('xmlns=') ? svg : svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  try { u = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' })); } catch (e) { u = `data:image/svg+xml,${encodeURIComponent(s)}`; }
  urls.set(svg, u);
  return u;
}

/** One element for an SVG drawing. alt: '' = decorative (hidden from screen readers). fill: stretch to the parent box.
 *  The size goes in variables read by a zero-specificity rule (CSS .pxb), so any stylesheet rule can still resize it,
 *  the way width/height attributes on an <img> behave. */
export function pxImg(svg, { cls = '', w = 0, h = 0, alt = '', style = '', fill = false } = {}) {
  if ((w && h) || fill) {
    const lab = alt ? `role="img" aria-label="${alt}"` : 'aria-hidden="true"';
    const size = fill ? '--w:100%;--h:100%;' : `--w:${w}px;--h:${h}px;--ar:${w}/${h};`;
    return `<i class="pxb ${cls}" ${lab} style="background-image:url(${svgUrl(svg)});${size}${style}"></i>`;
  }
  const a = alt ? `alt="${alt}" role="img"` : 'alt="" aria-hidden="true"';
  return `<img class="${cls}" src="${svgUrl(svg)}"${w ? ` width="${w}"` : ''}${h ? ` height="${h}"` : ''} ${a} draggable="false"${style ? ` style="${style}"` : ''}>`;
}
