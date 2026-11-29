// 1080x1920 Instagram Story. Key content stays inside the 250 px top and bottom safe areas.
import { STOPS } from './data.js?v=6';
export const TAG = '#IBuiltATiat';
const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
const F = (w, s) => `${w} ${s}px "Hanken Grotesk", sans-serif`;
export async function makePost(photo) {
  await Promise.all([document.fonts.load(F(800, 100)), document.fonts.load(F(700, 50))]).catch(() => {});
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const x = c.getContext('2d');
  const pic = photo && await load(photo.src), boat = await load('assets/tiat.png');
  if (pic && photo.kind === 'ar') { const k = 1.35 * Math.max(1080 / pic.width, 1920 / pic.height); x.drawImage(pic, 540 - pic.width * k / 2, 1036 - pic.height * k * .41, pic.width * k, pic.height * k); } // boat sits below the headline
  else if (pic) { const k = Math.max(1080 / pic.width, 1920 / pic.height); x.drawImage(pic, 540 - pic.width * k / 2, 960 - pic.height * k / 2, pic.width * k, pic.height * k); }
  else { const s = x.createLinearGradient(0, 0, 0, 1250); s.addColorStop(0, '#ff4d2e'); s.addColorStop(.5, '#ff8a3d'); s.addColorStop(1, '#ffd27a'); x.fillStyle = s; x.fillRect(0, 0, 1080, 1920);
    x.fillStyle = '#ede4d2'; x.beginPath(); x.arc(540, 940, 330, 0, 7); x.fill();
    ['#5b63d6', '#4147ab', '#323374'].forEach((col, n) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, 1920); for (let i = 0; i <= 1080; i += 12) x.lineTo(i, 1130 + n * 120 + Math.sin(i / 120 + n * 1.7) * 26); x.lineTo(1080, 1920); x.fill(); }); }
  const shade = x.createLinearGradient(0, 1080, 0, 1920); shade.addColorStop(0, '#1a1b4500'); shade.addColorStop(1, '#1a1b45d9'); x.fillStyle = shade; x.fillRect(0, 1080, 1080, 840);
  const top = x.createLinearGradient(0, 0, 0, 760); top.addColorStop(0, '#1a1b45a6'); top.addColorStop(1, '#1a1b4500'); if (pic) { x.fillStyle = top; x.fillRect(0, 0, 1080, 760); }
  // Headline: tilted, stacked, with a hard offset so it reads on any photo.
  const word = (t, y, s, col, dx = 0) => { x.font = F(800, s); x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = s * .16; x.strokeStyle = '#323374'; x.strokeText(t, dx + 7, y + 9); x.strokeText(t, dx, y); x.fillStyle = col; x.fillText(t, dx, y); };
  x.save(); x.translate(540, 440); x.rotate(-.07); word('I BUILT A', 0, 148, '#fdf2dc', -60); word('TI’AT', 250, 290, '#ffb01f', 10); x.restore();
  if (boat && photo?.kind !== 'ar') { x.save(); x.translate(540, 1160); x.rotate(-.07); const w = 1060, h = w * boat.height / boat.width; if (pic) { x.filter = 'drop-shadow(0 22px 30px #0007)'; } x.drawImage(boat, -w / 2, -h / 2, w, h); x.restore();
    if (!pic) { x.fillStyle = '#4147ab'; x.beginPath(); x.moveTo(0, 1920); for (let i = 0; i <= 1080; i += 12) x.lineTo(i, 1345 + Math.sin(i / 95) * 24); x.lineTo(1080, 1920); x.fill(); x.fillStyle = '#323374'; x.beginPath(); x.moveTo(0, 1920); for (let i = 0; i <= 1080; i += 12) x.lineTo(i, 1450 + Math.sin(i / 120 + 2) * 26); x.lineTo(1080, 1920); x.fill(); } }
  // Four word stickers, one per stop.
  const chip = (i, px, py, rot, bg, fg) => { const s = STOPS[i]; x.save(); x.translate(px, py); x.rotate(rot); x.font = F(800, 58); const w = Math.max(x.measureText(s.word).width, 150) + 84; const rr = (g, col) => { x.fillStyle = col; x.beginPath(); x.roundRect(-w / 2 - g, -62 - g, w + 2 * g, 124 + 2 * g, 62 + g); x.fill(); }; x.shadowColor = '#0006'; x.shadowBlur = 22; x.shadowOffsetY = 10; rr(10, '#fff'); x.shadowColor = 'transparent'; rr(0, bg); x.fillStyle = fg; x.textAlign = 'center'; x.fillText(s.word, 0, 10); x.font = F(700, 27); x.fillText(s.mean.toLowerCase(), 0, 44); x.restore(); };
  chip(0, 215, 1420, -.1, '#df1b05', '#fff'); chip(1, 500, 1462, .06, '#fdf2dc', '#323374'); chip(2, 815, 1408, -.05, '#ffb01f', '#323374'); chip(3, 815, 1572, .08, '#5b63d6', '#fff');
  x.save(); x.translate(370, 1612); x.rotate(-.035); x.font = F(800, 72); const tw = x.measureText(TAG).width + 72; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(-tw / 2, -64, tw, 120, 28); x.fill(); x.fillStyle = '#df1b05'; x.textAlign = 'center'; x.fillText(TAG, 0, 22); x.restore();
  return new Promise(r => c.toBlob(r, 'image/png'));
}
