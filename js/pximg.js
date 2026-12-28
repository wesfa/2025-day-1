// Pixel art as images.
// The pixel drawings (UI icons, food icons, rank shields, muscle maps) are made of one SVG square per run of pixels.
// Put inline, every square is a page element the phone has to style, lay out and paint again on each redraw -
// thousands per screen, which is what made screen changes and animations stutter on iPhone. Instead each drawing
// is turned into an image once (a blob: URL, cached), and every copy of it on screen is a single <img>.
const urls = new Map();

export function svgUrl(svg) {
  let u = urls.get(svg);
  if (u) return u;
  const s = svg.includes('xmlns=') ? svg : svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  try { u = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' })); } catch (e) { u = `data:image/svg+xml,${encodeURIComponent(s)}`; }
  urls.set(svg, u);
  return u;
}

/** One <img> for an SVG drawing. alt: '' = decorative (hidden from screen readers). */
export function pxImg(svg, { cls = '', w = 0, h = 0, alt = '', style = '' } = {}) {
  const a = alt ? `alt="${alt}" role="img"` : 'alt="" aria-hidden="true"';
  return `<img class="${cls}" src="${svgUrl(svg)}"${w ? ` width="${w}"` : ''}${h ? ` height="${h}"` : ''} ${a} draggable="false"${style ? ` style="${style}"` : ''}>`;
}
