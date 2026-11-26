// Draws the sample chapters' word pictures and chapter covers in the
// scrapbook "marker print" style: flat colour fills offset a little from a
// bold pen outline, like a risograph print. Run: node scripts/make-sample-images.mjs

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const INK = '#2F2B26';
const OFF = 5; // colour layer offset, px

// A shape: [svg element without fill/stroke, fill colour or null].
// A detail: ['line', svg element, colour?, width?] – pen strokes only.
function render(size, bg, shapes, dots = '#00000010') {
  const [w, h] = size;
  const fills = [];
  const lines = [];
  for (const s of shapes) {
    if (s[0] === 'line') {
      const [, el, color = INK, width = 4] = s;
      lines.push(el.replace(/<(\w+)/g, `<$1 fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`));
    } else if (s[0] === 'solid') {
      // solid shape with no offset (small details like eyes)
      const [, el, color] = s;
      lines.push(el.replace(/<(\w+)/g, `<$1 fill="${color}"`));
    } else {
      const [el, color] = s;
      if (color) fills.push(el.replace(/<(\w+)/g, `<$1 fill="${color}"`));
      lines.push(el.replace(/<(\w+)/g, `<$1 fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`));
    }
  }
  let pattern = '';
  for (let y = 14; y < h; y += 28) for (let x = (y / 28) % 2 ? 28 : 14; x < w; x += 28) pattern += `<circle cx="${x}" cy="${y}" r="2.2"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">
<rect width="${w}" height="${h}" fill="${bg}"/>
<g fill="${dots}">${pattern}</g>
<g transform="translate(${OFF} ${OFF})">${fills.join('')}</g>
${lines.join('\n')}
</svg>
`;
}

const S = [200, 200];

const words = {
  'ch01-at-the-cafe': {
    coffee: ['#FFE3C2', [
      ['<ellipse cx="96" cy="150" rx="66" ry="13"/>', '#5FB3A8'],
      ['<ellipse cx="96" cy="148" rx="38" ry="6"/>', '#4A9A90'],
      ['<path d="M134 86 c26 -2 28 38 -4 36"/>', null],
      ['<path d="M54 74 h84 l-8 58 a12 12 0 0 1 -12 10 h-44 a12 12 0 0 1 -12 -10 z"/>', '#F4C430'],
      ['<ellipse cx="96" cy="74" rx="42" ry="8"/>', '#7A4524'],
      ['line', '<path d="M64 100 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l8 6 l8 -6 l6 4"/>', '#E0533D', 4],
      ['solid', '<path d="M88 72 c-6 -6 3 -9 8 -3 c5 -6 13 -3 8 3 l-8 6 z"/>', '#FFFBF0'],
      ['line', '<path d="M80 54 c-7 -9 6 -13 -1 -24"/>'],
      ['line', '<path d="M104 50 c-7 -9 6 -13 -1 -24"/>'],
      ['<circle cx="160" cy="150" r="14"/>', '#E6B26A'],
      ['solid', '<circle cx="155" cy="146" r="2.4"/>', '#7A4524'],
      ['solid', '<circle cx="164" cy="152" r="2.4"/>', '#7A4524'],
      ['solid', '<circle cx="158" cy="157" r="2"/>', '#7A4524'],
      ['line', '<path d="M30 160 l26 -12"/>', INK, 5],
    ]],
    menu: ['#DCEFFF', [
      ['<path d="M36 40 h128 v128 h-128 z"/>', '#2A9D8F'],
      ['<path d="M46 48 h52 v112 h-52 z"/>', '#FFFBF0'],
      ['<path d="M102 48 h52 v112 h-52 z"/>', '#FFFBF0'],
      ['line', '<path d="M100 44 v120"/>'],
      ['line', '<path d="M56 62 h32"/>', '#E0533D', 5],
      ['line', '<path d="M56 80 h26 M56 94 h30 M56 108 h22 M56 122 h28"/>', INK, 3],
      ['line', '<path d="M112 62 h32"/>', '#E0533D', 5],
      ['line', '<path d="M112 80 h24 M112 94 h30 M112 108 h20"/>', INK, 3],
      ['<path d="M116 124 h20 l-3 16 h-14 z"/>', '#F4C430'],
      ['line', '<path d="M136 128 c6 0 6 8 -1 8"/>', INK, 3],
      ['<path d="M128 40 v-14 h12 v14 l-6 -5 z"/>', '#E0533D'],
      ['line', '<path d="M66 138 l3 6 l6 1 l-5 4 l1 6 l-5 -3 l-5 3 l1 -6 l-5 -4 l6 -1 z"/>', '#E0533D', 2.5],
    ]],
    cake: ['#FFE3EF', [
      ['<ellipse cx="100" cy="158" rx="76" ry="14"/>', '#CFE0EE'],
      ['<path d="M46 84 h108 v66 h-108 z"/>', '#F7D08A'],
      ['<path d="M46 104 h108 v9 h-108 z"/>', '#F48FB1'],
      ['<path d="M46 128 h108 v9 h-108 z"/>', '#F48FB1'],
      ['<path d="M42 84 c0 -14 10 -20 20 -20 h76 c10 0 20 6 20 20 c0 8 -6 10 -8 4 c-2 10 -10 10 -12 2 c-4 12 -12 12 -14 0 c-4 10 -12 10 -14 0 c-4 12 -12 12 -16 0 c-2 10 -10 10 -12 0 c-4 12 -14 10 -14 0 c-4 8 -8 4 -6 -6 z"/>', '#FFFBF0'],
      ['<circle cx="100" cy="50" r="13"/>', '#D62839'],
      ['line', '<path d="M100 37 c4 -12 14 -16 22 -14"/>', '#3A7D44', 4],
      ['line', '<path d="M70 72 l6 2 M118 70 l6 -2 M92 74 l2 5 M134 76 l4 3"/>', '#2A9D8F', 3],
      ['line', '<path d="M80 68 l4 4 M110 64 l-2 5 M58 76 l4 2"/>', '#F4C430', 3],
      ['line', '<circle cx="66" cy="94" r="2"/><circle cx="120" cy="120" r="2"/><circle cx="90" cy="145" r="2"/>', '#C98F5E', 2],
    ]],
    juice: ['#FFF4D6', [
      ['<path d="M112 14 l-14 82"/>', null],
      ['line', '<path d="M110 26 l-3 18 M106 50 l-3 18"/>', '#E0533D', 6],
      ['<path d="M56 44 h88 l-12 122 a10 10 0 0 1 -10 9 h-44 a10 10 0 0 1 -10 -9 z"/>', '#EAF2F8'],
      ['<path d="M60 78 c14 -6 28 6 42 0 s28 -6 40 0 l-9 87 a8 8 0 0 1 -8 7 h-46 a8 8 0 0 1 -8 -7 z"/>', '#FF9F1C'],
      ['<rect x="70" y="92" width="22" height="22" rx="4" transform="rotate(-12 81 103)"/>', '#FFFBF0'],
      ['<rect x="100" y="104" width="20" height="20" rx="4" transform="rotate(10 110 114)"/>', '#FFFBF0'],
      ['<circle cx="146" cy="50" r="26"/>', '#FFBF47'],
      ['line', '<path d="M146 30 v40 M126 50 h40 M132 36 l28 28 M160 36 l-28 28"/>', '#E89B1A', 3],
      ['line', '<circle cx="84" cy="140" r="3"/><circle cx="104" cy="152" r="2.5"/><circle cx="114" cy="134" r="2"/>', '#FFFBF0', 2],
    ]],
    water: ['#E3F4FF', [
      ['<path d="M48 40 h104 l-12 126 a10 10 0 0 1 -10 9 h-60 a10 10 0 0 1 -10 -9 z"/>', '#F4FAFF'],
      ['<path d="M53 84 c16 -8 32 8 48 0 s32 -8 46 0 l-9 82 a8 8 0 0 1 -8 7 h-62 a8 8 0 0 1 -8 -7 z"/>', '#4CB4EC'],
      ['<rect x="72" y="92" width="24" height="24" rx="5" transform="rotate(-14 84 104)"/>', '#DFF3FF'],
      ['<rect x="104" y="100" width="22" height="22" rx="5" transform="rotate(12 115 111)"/>', '#DFF3FF'],
      ['<path d="M118 40 a26 26 0 0 1 34 18 l-34 -6 z"/>', '#F4E04D'],
      ['line', '<circle cx="86" cy="142" r="4"/><circle cx="110" cy="154" r="3"/><circle cx="98" cy="128" r="2.5"/>', '#FFFFFF', 2.5],
      ['<path d="M166 108 c0 0 -12 16 -12 24 a12 12 0 0 0 24 0 c0 -8 -12 -24 -12 -24 z"/>', '#4CB4EC'],
      ['line', '<path d="M60 52 v24"/>', '#FFFFFF', 5],
    ]],
    sandwich: ['#EEF7E3', [
      ['<ellipse cx="100" cy="164" rx="80" ry="12"/>', '#CFE0EE'],
      ['<path d="M28 150 h148 l-8 12 h-132 z"/>', '#E8B66C'],
      ['<path d="M28 140 h148 v10 h-148 z"/>', '#FFD24C'],
      ['line', '<circle cx="60" cy="145" r="2.5"/><circle cx="120" cy="146" r="2.5"/>', INK, 2],
      ['<path d="M30 130 h144 v10 h-144 z"/>', '#E0533D'],
      ['<path d="M22 128 c14 -10 22 8 36 0 s22 -10 36 0 s22 8 36 0 s22 -8 36 0 l2 6 h-146 z"/>', '#7CC35B'],
      ['<path d="M32 124 l68 -72 l68 72 z"/>', '#F4D29C'],
      ['line', '<path d="M42 118 l58 -60 l58 60"/>', '#D9A65C', 6],
      ['line', '<path d="M100 26 v60"/>', '#B86B34', 4],
      ['<path d="M100 26 l24 8 l-24 8 z"/>', '#2A9D8F'],
    ]],
  },
  'ch02-at-the-park': {
    ball: ['#E8F6E3', [
      ['line', '<path d="M30 172 c4 -10 8 -10 10 0 M150 174 c4 -10 8 -10 10 0 M60 176 c3 -8 6 -8 8 0"/>', '#3A9D4F', 4],
      ['<ellipse cx="100" cy="170" rx="50" ry="8"/>', '#C9DFC9'],
      ['<circle cx="100" cy="100" r="62"/>', '#E63946'],
      ['<path d="M42 82 c38 18 78 18 116 0 l4 14 c-40 20 -84 20 -124 0 z"/>', '#FFFBF0'],
      ['<path d="M44 124 c38 -16 76 -16 112 0 l-6 14 c-34 -14 -66 -14 -100 0 z"/>', '#FFFBF0'],
      ['line', '<path d="M68 58 a40 40 0 0 1 20 -12"/>', '#FFFFFF', 6],
      ['line', '<path d="M178 70 h14 M176 94 h18 M178 118 h12"/>', INK, 3],
    ]],
    tree: ['#E3F4FF', [
      ['<path d="M0 168 c40 -8 80 -8 200 0 v32 h-200 z"/>', '#7CC35B'],
      ['<path d="M88 172 l4 -48 h16 l4 48 z"/>', '#8B5A2B'],
      ['line', '<path d="M96 136 l4 8 M104 150 l-4 6 M98 162 l3 4"/>', '#5A3A1B', 3],
      ['<circle cx="100" cy="68" r="42"/>', '#3E9A4E'],
      ['<circle cx="62" cy="94" r="30"/>', '#46B35C'],
      ['<circle cx="138" cy="94" r="30"/>', '#46B35C'],
      ['solid', '<circle cx="80" cy="60" r="7"/>', '#E63946'],
      ['solid', '<circle cx="126" cy="80" r="7"/>', '#E63946'],
      ['solid', '<circle cx="58" cy="100" r="7"/>', '#E63946'],
      ['solid', '<circle cx="146" cy="104" r="6"/>', '#E63946'],
      ['<path d="M150 42 q10 -10 20 0 q-10 6 -20 0 z"/>', '#F4C430'],
      ['line', '<path d="M30 30 q6 -6 12 0 q6 -6 12 0"/>', INK, 3],
    ]],
    dog: ['#FFF0DC', [
      ['<path d="M138 132 c26 -4 30 -30 20 -40"/>', null],
      ['<path d="M56 168 c-4 -40 10 -70 44 -70 s48 30 44 70 z"/>', '#C98B4F'],
      ['<ellipse cx="100" cy="140" rx="20" ry="26"/>', '#F1D2AC'],
      ['<path d="M70 168 v-18 M130 168 v-18"/>', null],
      ['<ellipse cx="100" cy="70" rx="40" ry="38"/>', '#C98B4F'],
      ['<path d="M62 50 c-18 4 -22 40 -8 52 c10 -4 12 -30 8 -52 z"/>', '#7A4B2A'],
      ['<path d="M138 50 c18 4 22 40 8 52 c-10 -4 -12 -30 -8 -52 z"/>', '#7A4B2A'],
      ['<ellipse cx="100" cy="86" rx="22" ry="16"/>', '#F1D2AC'],
      ['solid', '<circle cx="84" cy="64" r="5.5"/>', INK],
      ['solid', '<circle cx="116" cy="64" r="5.5"/>', INK],
      ['solid', '<circle cx="86" cy="62" r="1.8"/>', '#FFFFFF'],
      ['solid', '<circle cx="118" cy="62" r="1.8"/>', '#FFFFFF'],
      ['solid', '<ellipse cx="100" cy="80" rx="8" ry="6"/>', INK],
      ['line', '<path d="M100 86 v6 M90 94 c6 5 14 5 20 0"/>', INK, 3],
      ['<path d="M96 96 c0 10 8 10 8 0 z"/>', '#E85D74'],
      ['<path d="M70 104 c20 10 40 10 60 0 l-2 8 c-18 8 -38 8 -56 0 z"/>', '#2A9D8F'],
      ['<circle cx="100" cy="116" r="6"/>', '#F4C430'],
    ]],
    bike: ['#E4EEFF', [
      ['<circle cx="54" cy="130" r="34"/>', null],
      ['<circle cx="150" cy="130" r="34"/>', null],
      ['line', '<path d="M54 96 v68 M20 130 h68 M30 106 l48 48 M78 106 l-48 48 M150 96 v68 M116 130 h68 M126 106 l48 48 M174 106 l-48 48"/>', '#8A8F9C', 2],
      ['line', '<path d="M54 130 l30 -52 h52 l14 52 M84 78 l20 52 h-50 M104 130 l32 -52"/>', '#2F6FDE', 7],
      ['line', '<path d="M136 78 l-6 -22 h18 M78 66 h22"/>', INK, 6],
      ['<path d="M136 52 h34 l-4 22 h-26 z"/>', '#C98F5E'],
      ['line', '<path d="M140 60 h26 M141 67 h24"/>', '#8B5A2B', 2],
      ['<circle cx="146" cy="46" r="6"/>', '#E63946'],
      ['<circle cx="160" cy="44" r="6"/>', '#F4C430'],
      ['solid', '<circle cx="104" cy="130" r="6"/>', INK],
    ]],
    kite: ['#DCF0FF', [
      ['<path d="M28 46 c0 -10 16 -12 20 -4 c8 -6 20 0 16 10 h-36 z"/>', '#FFFFFF'],
      ['<path d="M110 18 l50 56 l-50 60 l-50 -60 z"/>', '#F4C430'],
      ['<path d="M110 18 l50 56 h-50 z"/>', '#E0533D'],
      ['<path d="M110 74 h-50 l50 60 z"/>', '#E0533D'],
      ['line', '<path d="M110 18 v116 M60 74 h100"/>', INK, 3],
      ['line', '<path d="M110 134 c-12 12 12 20 0 32 s12 18 0 30"/>', INK, 3],
      ['<path d="M100 152 l10 4 l-10 6 z M120 152 l-10 4 l10 6 z"/>', '#2A9D8F'],
      ['<path d="M100 178 l10 4 l-10 6 z M120 178 l-10 4 l10 6 z"/>', '#2F6FDE'],
      ['line', '<path d="M160 74 C 176 120, 172 160, 190 196"/>', INK, 1.6],
    ]],
    bench: ['#EEF7E8', [
      ['<path d="M0 170 h200 v30 h-200 z"/>', '#7CC35B'],
      ['<path d="M30 54 h140 v16 h-140 z"/>', '#B86B34'],
      ['<path d="M30 80 h140 v16 h-140 z"/>', '#B86B34'],
      ['<path d="M22 110 h156 v18 h-156 z"/>', '#B86B34'],
      ['line', '<path d="M50 60 h20 M110 86 h24 M60 116 h30"/>', '#8B4E22', 2.5],
      ['line', '<path d="M42 48 v126 M158 48 v126 M42 128 l-10 46 M158 128 l10 46"/>', '#4A4766', 7],
      ['<path d="M130 106 c0 -12 10 -18 20 -14 c6 -8 18 -4 16 6 l-4 8 z"/>', '#9AA5C2'],
      ['solid', '<circle cx="156" cy="96" r="2.2"/>', INK],
      ['<path d="M166 96 l8 2 l-8 3 z"/>', '#F4C430'],
    ]],
  },
};

const covers = {
  'ch01-at-the-cafe': ['#FFE3C2', [
    ['<path d="M0 230 h400 v70 h-400 z"/>', '#C98F5E'],
    ['<path d="M70 70 h260 v170 h-260 z"/>', '#FFFBF0'],
    ['<path d="M56 70 h288 v34 h-288 z"/>', '#FFFFFF'],
    ['<path d="M56 70 h36 v34 h-36 z M128 70 h36 v34 h-36 z M200 70 h36 v34 h-36 z M272 70 h36 v34 h-36 z"/>', '#E0533D'],
    ['<path d="M56 104 q18 18 36 0 q18 18 36 0 q18 18 36 0 q18 18 36 0 q18 18 36 0 q18 18 36 0 q18 18 36 0 q18 18 36 0 z"/>', '#E0533D'],
    ['<path d="M150 30 h100 v30 h-100 z"/>', '#2F2B26'],
    ['solid', '<text x="200" y="53" text-anchor="middle" font-family="Patrick Hand, Comic Sans MS, cursive" font-size="24" letter-spacing="3">CAFE</text>', '#FFFBF0'],
    ['<path d="M92 140 h96 v70 h-96 z"/>', '#FFD98A'],
    ['line', '<path d="M140 140 v70 M92 175 h96"/>', '#9C5B3A', 4],
    ['<path d="M228 140 h64 v100 h-64 z"/>', '#2A9D8F'],
    ['solid', '<circle cx="280" cy="192" r="5"/>', '#F4C430'],
    ['<ellipse cx="360" cy="236" rx="26" ry="6"/>', '#5FB3A8'],
    ['<path d="M346 206 h28 l-3 22 h-22 z"/>', '#F4C430'],
    ['line', '<path d="M354 198 c-4 -6 4 -8 0 -14 M366 198 c-4 -6 4 -8 0 -14"/>', INK, 3],
  ], [400, 300]],
  'ch02-at-the-park': ['#DCF0FF', [
    ['<circle cx="330" cy="60" r="30"/>', '#FFC94A'],
    ['<path d="M0 200 c80 -30 200 -20 400 -10 v110 h-400 z"/>', '#7CC35B'],
    ['<path d="M76 230 l4 -90 h18 l4 90 z"/>', '#8B5A2B'],
    ['<circle cx="88" cy="110" r="52"/>', '#3E9A4E'],
    ['<circle cx="48" cy="140" r="34"/>', '#46B35C'],
    ['<circle cx="128" cy="142" r="34"/>', '#46B35C'],
    ['solid', '<circle cx="70" cy="100" r="7"/>', '#E63946'],
    ['solid', '<circle cx="112" cy="124" r="7"/>', '#E63946'],
    ['<path d="M190 200 h110 v12 h-110 z M196 218 h98 v12 h-98 z"/>', '#B86B34'],
    ['line', '<path d="M204 206 v40 M286 206 v40"/>', '#4A4766', 6],
    ['<path d="M262 40 l26 30 l-26 32 l-26 -32 z"/>', '#E0533D'],
    ['line', '<path d="M262 102 c-8 10 8 16 0 26 M288 70 C 300 120, 260 170, 240 200"/>', INK, 2],
    ['<circle cx="330" cy="236" r="18"/>', '#E63946'],
    ['line', '<path d="M314 230 c10 6 22 6 32 0"/>', '#FFFBF0', 4],
  ], [400, 300]],
};

for (const [chapter, list] of Object.entries(words)) {
  for (const [name, [bg, shapes]] of Object.entries(list)) {
    writeFileSync(join('public/content', chapter, 'images', `${name}.svg`), render(S, bg, shapes));
  }
}
for (const [chapter, [bg, shapes, size]] of Object.entries(covers)) {
  writeFileSync(join('public/content', chapter, 'cover.svg'), render(size, bg, shapes));
}
console.log('Wrote word pictures and covers.');
