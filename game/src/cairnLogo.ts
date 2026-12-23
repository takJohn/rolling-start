import { cairnLintel, mark } from './courseMarks';
import { paint } from './highlands';

// Allocate pixels according to the shape of each sign.
export const crestAspect = 620 / 270;

export function cairnLogo(layout:'arch'|'lintel') {
  const wide = layout === 'lintel';
  const [width,height] = wide ? [1168,240] : [682,297];
  const map = paint(width, height, () => {});
  if (typeof Image === 'undefined') return map;
  const badge = new Image();
  badge.onload = () => {
    map.image.getContext('2d')!.drawImage(badge, 0, 0);
    map.needsUpdate = true;
  };
  const art = wide ? cairnLintel() : mark('cairn', 'Fort Cairn');
  const svg = art.replace('<svg ', `<svg width="${width}" height="${height}" `);
  badge.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return map;
}
