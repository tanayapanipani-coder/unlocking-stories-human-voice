// 1080x1920 Instagram Story. Key content stays inside the 250 px top and bottom safe areas.
import { STOPS } from './data.js?v=14';
import { plankBg, canoeSvg } from './shapes.js?v=14';
export const TAG = '#IBuiltATiat';
const C = { ocean: '#1b4f9c', kelp: '#4c7f45', tule: '#d9a441', paper: '#e6e3d8', ink: '#16294a' };
const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
const svg = (str, w, h, css) => load('data:image/svg+xml,' + encodeURIComponent(str.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" `).replace('>', `><style>${css}</style>`)));
const F = (w, s) => `${w} ${s}px "Instrument Sans", sans-serif`;
export async function makePost(photo) {
  await Promise.all([document.fonts.load(F(700, 100)), document.fonts.load(F(500, 30))]).catch(() => {});
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const x = c.getContext('2d');
  const [pic, logo, boat, plank, canoe] = await Promise.all([photo && load(photo.src), load('assets/logo.svg'), load('assets/tiat.png'), svg(plankBg(true), 748, 312, 'path{fill:#d9a441}circle{fill:#e6e3d8}'), svg(canoeSvg(4), 1002, 333, '.have{fill:#d9a441;stroke:#d9a441}.hole{fill:#1b4f9c;stroke:none}')]);
  const wave = (y, col, o) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, 1920); for (let i = 0; i <= 1080; i += 12) x.lineTo(i, y + Math.sin(i / 105 + o) * 34); x.lineTo(1080, 1920); x.fill(); };
  if (pic) { const ar = photo.kind === 'ar', k = (ar ? 1.35 : 1) * Math.max(1080 / pic.width, 1920 / pic.height); x.drawImage(pic, 540 - pic.width * k / 2, ar ? 1036 - pic.height * k * .41 : 960 - pic.height * k / 2, pic.width * k, pic.height * k); }
  else { x.fillStyle = C.paper; x.fillRect(0, 0, 1080, 1920); wave(1010, C.ocean, 0); if (canoe) x.drawImage(canoe, 80, 735, 920, 306); wave(1010, C.ocean, 0); x.strokeStyle = C.kelp; x.lineWidth = 46; x.lineCap = 'round'; x.beginPath(); for (let i = -20; i <= 1100; i += 12) x.lineTo(i, 1120 + Math.sin(i / 105 + .6) * 34); x.stroke(); }
  // Headline on a hand-cut plank
  x.save(); x.translate(540, 470); x.rotate(-.045); if (plank) x.drawImage(plank, -480, -215, 960, 430); x.fillStyle = C.ink; x.textAlign = 'center'; x.font = F(700, 84); x.fillText('I built a', 0, -52); x.font = F(700, 210); x.fillText('ti’at', 0, 128); x.restore();
  if (pic && boat && photo.kind !== 'ar') x.drawImage(boat, 30, 900, 1020, 1020 * boat.height / boat.width);
  const pl = (i, px, py, r) => { const s = STOPS[i]; x.save(); x.translate(px, py); x.rotate(r); if (plank) x.drawImage(plank, -225, -94, 450, 188); x.fillStyle = C.ink; x.textAlign = 'center'; x.font = F(700, 66); x.fillText(s.word, 0, 14); x.font = F(500, 28); x.fillText(s.mean.toLowerCase(), 0, 52); x.restore(); };
  pl(0, 290, 1285, -.05); pl(1, 775, 1270, .04); pl(2, 300, 1470, .03); pl(3, 785, 1458, -.04);
  x.font = F(700, 58); const tw = x.measureText(TAG).width + 80; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(540 - tw / 2, 1578, tw, 92, 46); x.fill(); x.fillStyle = C.ocean; x.textAlign = 'center'; x.fillText(TAG, 540, 1644);
  return new Promise(r => c.toBlob(r, 'image/png'));
}
