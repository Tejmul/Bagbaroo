import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

/** Drawn scenes for the sample catalogue, used where sample-photos/ has no photograph of that name. */
const W = 1600;
const H = 1000;

function ridge(y: number, height: number, waves: number, shift: number, color: string) {
  const points = Array.from({ length: 81 }, (_, i) => {
    const t = i / 80;
    const rise = Math.sin(t * Math.PI * waves + shift) * 0.6 + Math.sin(t * Math.PI * waves * 2.3 + shift * 1.7) * 0.4;
    return `${(t * W).toFixed(0)},${(y - rise * height).toFixed(0)}`;
  });
  return `<polygon fill="${color}" points="0,${H} ${points.join(' ')} ${W},${H}"/>`;
}
const sky = (top: string, bottom: string) =>
  `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#s)"/>`;
const sun = (x: number, y: number, r: number, color: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const palm = (x: number, y: number, s: number, color: string) => {
  const leaf = [-160, -125, -90, -55, -20, 15]
    .map((a) => `<path transform="rotate(${a})" d="M0 0 Q70 -42 150 -4 Q72 -10 0 12Z"/>`)
    .join('');
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="${color}"><path d="M-9 340 Q-30 150 -4 0 L10 0 Q-4 160 14 340Z"/>${leaf}</g>`;
};
const glints = (y: number, color: string) =>
  Array.from(
    { length: 9 },
    (_, i) =>
      `<rect x="${620 + ((i * 137) % 420) - i * 8}" y="${y + i * 24}" width="${90 + ((i * 61) % 150)}" height="7" rx="3.5" fill="${color}"/>`,
  ).join('');

const SCENES: Record<string, string> = {
  goa: [
    sky('#3D4AB5', '#FBD38A'),
    sun(1080, 560, 120, '#FFF1CC'),
    `<rect y="600" width="${W}" height="400" fill="#2B7C8F"/>`,
    glints(624, '#FBE3B4'),
    ridge(800, 18, 3, 1, '#57A7AE'),
    ridge(840, 22, 2, 2, '#F1CF95'),
    ridge(925, 26, 2.4, 4, '#DDB06C'),
    palm(300, 400, 1.35, '#1B2166'),
    palm(480, 520, 1, '#27308A'),
  ].join(''),
  kerala: [
    sky('#CFE5F2', '#F4F8E8'),
    sun(420, 250, 80, '#FFF7DC'),
    ridge(430, 70, 3, 0.4, '#A9CDBE'),
    ridge(520, 60, 4, 2, '#6FAF95'),
    ridge(600, 46, 5, 1, '#3D8A6D'),
    `<rect y="650" width="${W}" height="350" fill="#7FB9C4"/>`,
    glints(700, '#CBE6E6'),
    `<g transform="translate(860 590)"><path fill="#5B3A22" d="M0 130 Q210 200 440 130 L400 190 Q210 235 40 190Z"/><path fill="#D9A55A" d="M70 130 Q90 30 220 26 Q350 30 372 130Z"/><path fill="#8A5A30" d="M120 130 v-44 h52 v44z M194 130 v-44 h52 v44z M268 130 v-44 h52 v44z"/></g>`,
    palm(170, 440, 1.25, '#1E5A45'),
    palm(1480, 470, 1.15, '#1E5A45'),
    ridge(965, 14, 4, 2, '#2D6F57'),
  ].join(''),
  bali: [
    sky('#F6C98F', '#FDF0D8'),
    sun(1180, 300, 100, '#FFF9EA'),
    `<polygon fill="#8C93C9" points="250,640 700,190 780,230 1280,640"/>`,
    ridge(610, 30, 3, 2, '#6E9F7C'),
    ...['#4F8F67', '#7BB27C', '#3E7D59', '#96C587', '#316B4C', '#69A873'].map((c, i) =>
      ridge(670 + i * 58, 18 + i * 4, 1.6, 0.7 + i * 0.35, c),
    ),
    `<g transform="translate(330 330)" fill="#1B2166">${[0, 1, 2, 3, 4].map((i) => `<path d="M${130 - 34 - i * 16} ${72 + i * 58} Q130 ${30 + i * 58} ${130 + 34 + i * 16} ${72 + i * 58} Z"/><rect x="${112 - i * 5}" y="${70 + i * 58}" width="${36 + i * 10}" height="34"/>`).join('')}</g>`,
  ].join(''),
  dubai: [
    sky('#27308A', '#F3B489'),
    sun(1230, 470, 90, '#FFE3BE'),
    `<g fill="#1B2166">${[
      [120, 520, 110],
      [250, 430, 90],
      [360, 560, 130],
      [520, 380, 80],
      [980, 470, 110],
      [1110, 560, 90],
      [1330, 420, 100],
      [1450, 540, 120],
    ]
      .map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="${H - y!}"/>`)
      .join('')}</g>`,
    `<path fill="#14183A" d="M760 800 L760 420 L786 420 L786 280 L804 280 L812 90 L820 280 L838 280 L838 420 L864 420 L864 800Z"/>`,
    ridge(800, 24, 2, 1, '#D9925F'),
    ridge(870, 34, 1.7, 3, '#C47B4B'),
    ridge(950, 26, 2.2, 5, '#A9623A'),
  ].join(''),
};

const drawScene = (name: string) =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${SCENES[name]}</svg>`))
    .webp({ quality: 85 })
    .toBuffer();

/** The pictures of the sample catalogue. The part before the dash is the place. */
export const PICTURE_NAMES = ['goa', 'goa-coast', 'kerala', 'kerala-water', 'bali', 'bali-path', 'dubai'];

/** The photograph of that name from backend/sample-photos/ when there is one, otherwise the drawn scene of the place. */
export function samplePicture(name: string): Promise<Buffer> {
  const photo = fileURLToPath(new URL(`../../sample-photos/${name}.jpg`, import.meta.url));
  if (!existsSync(photo)) return drawScene(name.split('-')[0]!);
  return sharp(photo).rotate().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
}
