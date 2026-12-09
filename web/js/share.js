// Share a claim: draws a 1200×675 card in the browser, then offers the
// image (download / native share) and a ready-made post for X.
import { toast } from './ui.js';

const C = { ink: '#152E40', paper: '#F7F9F2', lime: '#CEFF52', coral: '#FF7A66', muted: '#3E5566' };

function wrap(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

export async function drawCard(c) {
  const cv = document.createElement('canvas');
  cv.width = 1200; cv.height = 675;
  const x = cv.getContext('2d');
  await document.fonts?.ready;
  x.fillStyle = C.paper; x.fillRect(0, 0, 1200, 675);
  x.strokeStyle = C.ink; x.lineWidth = 6; x.strokeRect(24, 24, 1152, 627);
  x.fillStyle = C.ink;
  x.font = '800 40px "Bricolage Grotesque", sans-serif';
  x.fillText('BalaBlu', 70, 105);
  x.font = '700 22px "JetBrains Mono", monospace';
  x.fillStyle = C.muted;
  x.fillText(`CLAIM #${c.id}${c.kind === 'forecast' ? ' · FORECAST' : ''}`, 70, 150);
  x.fillStyle = C.ink;
  x.font = '600 52px "Source Serif 4", Georgia, serif';
  const lines = wrap(x, `“${c.text}”`, 1060).slice(0, 4);
  lines.forEach((l, i) => x.fillText(l, 70, 230 + i * 64));
  const p = Math.floor(c.odds_bp / 100);
  const y = 520;
  x.fillStyle = C.coral; x.fillRect(70, y, 1060, 44);
  x.fillStyle = C.lime; x.fillRect(70, y, 1060 * p / 100, 44);
  x.strokeStyle = C.ink; x.lineWidth = 4; x.strokeRect(70, y, 1060, 44);
  x.fillStyle = C.ink;
  x.font = '800 34px "JetBrains Mono", monospace';
  const verdict = c.status === 'fact' ? 'SETTLED: FACT' : c.status === 'balablu' ? 'SETTLED: BALABLU' : `${p}% FACT · ${100 - p}% BALABLU`;
  x.fillText(verdict, 70, 612);
  x.font = '600 24px "Bricolage Grotesque", sans-serif';
  x.textAlign = 'right';
  x.fillText('Is it true? Bet on it · balabluapp.vercel.app', 1130, 612);
  return new Promise((ok) => cv.toBlob(ok, 'image/png'));
}

export async function shareClaim(c) {
  const url = `${location.origin}/claim/${c.id}`;
  const p = Math.floor(c.odds_bp / 100);
  const text = c.status === 'open'
    ? `${p}% of BalaBlu says FACT: “${c.text}” Do you agree? Bet free:`
    : `“${c.text}” Settled ${c.status === 'fact' ? 'FACT' : 'BALABLU'} on BalaBlu:`;
  try {
    const blob = await drawCard(c);
    const file = new File([blob], `balablu-claim-${c.id}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text: `${text} ${url}` });
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  } catch { /* the post below still works */ }
  window.open(`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, '_blank', 'noopener');
  toast('Card downloaded. Attach it to your post!');
}
