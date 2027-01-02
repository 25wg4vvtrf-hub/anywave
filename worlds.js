// The looks. Each opening wears the next one, and all of them come round before any comes back.
// h, l, c: the bright color. pop: the second color. b: the hue of the dark ground. wide, heavy, size: how the lettering stands.
export const WORLDS = [
  { name: 'Water', h: 178, l: 0.87, c: 0.15, pop: [0.76, 0.17, 35], b: 235, wide: 125, heavy: 800, size: '12.4vw', max: '104px' },
  { name: 'Neon', h: 335, l: 0.8, c: 0.17, pop: [0.88, 0.17, 95], b: 300, wide: 58, heavy: 850, size: '25vw', max: '230px' },
  { name: 'Print', h: 90, l: 0.89, c: 0.17, pop: [0.7, 0.2, 25], b: 15, wide: 150, heavy: 900, size: '10.4vw', max: '92px' },
  { name: 'Poster', h: 132, l: 0.9, c: 0.21, pop: [0.72, 0.22, 345], b: 275, wide: 78, heavy: 900, size: '19vw', max: '180px' },
  { name: 'Aurora', h: 70, l: 0.84, c: 0.15, pop: [0.82, 0.16, 155], b: 165, wide: 104, heavy: 720, size: '14.5vw', max: '124px' },
  { name: 'Mirror ball', h: 52, l: 0.8, c: 0.16, pop: [0.79, 0.13, 232], b: 255, wide: 135, heavy: 560, size: '11.6vw', max: '100px' },
];
// oklch to the red, green and blue the moving picture works in.
export function rgb(l, c, h) {
  const a = c * Math.cos((h * Math.PI) / 180), b = c * Math.sin((h * Math.PI) / 180), L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3, M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3, S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S, -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S].map((x) => { x = Math.min(1, Math.max(0, x)); return x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055; });
}
export const ground = (w) => [0.17, 0.055, w.b];
