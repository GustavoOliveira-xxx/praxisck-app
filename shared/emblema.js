// Emblema original do Praxis CK (público): engrenagem + visor + play.
// Desenho próprio, sem personagem de terceiros. Uso: emblemaSVG("id-unico").

export function emblemaSVG(id = "pck", { raios = true } = {}) {
  const raiosSVG = raios
    ? Array.from({ length: 8 }, (_, i) => {
        const a = i * 45 + 22.5;
        return `<path class="e-raio" transform="rotate(${a} 100 100)" d="M100 6 L106 34 L100 28 L94 34 Z" fill="url(#${id}-raio)"/>`;
      }).join("")
    : "";

  const dentes = Array.from({ length: 16 }, (_, i) =>
    `<rect x="95" y="27" width="10" height="11" rx="2" transform="rotate(${i * 22.5} 100 100)"/>`
  ).join("");

  const marcas = Array.from({ length: 48 }, (_, i) =>
    `<line x1="100" y1="14" x2="100" y2="${i % 4 === 0 ? 20 : 17}" transform="rotate(${i * 7.5} 100 100)"/>`
  ).join("");

  return `
<svg class="emblema" viewBox="0 0 200 200" role="img" aria-label="Emblema Praxis CK">
  <defs>
    <linearGradient id="${id}-metal" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f4f7fa"/><stop offset=".4" stop-color="#b9c1cc"/>
      <stop offset=".55" stop-color="#6d7686"/><stop offset=".75" stop-color="#cdd4dd"/><stop offset="1" stop-color="#7d8796"/>
    </linearGradient>
    <linearGradient id="${id}-metal-esc" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#4a4560"/><stop offset=".5" stop-color="#2a2f3a"/><stop offset="1" stop-color="#161a21"/>
    </linearGradient>
    <radialGradient id="${id}-visor" cx=".5" cy=".25" r=".9">
      <stop offset="0" stop-color="#d4ffa0"/><stop offset=".3" stop-color="#8bea48"/>
      <stop offset=".7" stop-color="#2f7d0c"/><stop offset="1" stop-color="#0d2a04"/>
    </radialGradient>
    <radialGradient id="${id}-ambar" cx=".45" cy=".35" r=".7">
      <stop offset="0" stop-color="#fff2c8"/><stop offset=".35" stop-color="#ffd27a"/><stop offset="1" stop-color="#b06a06"/>
    </radialGradient>
    <linearGradient id="${id}-raio" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e6ffc4"/><stop offset="1" stop-color="#8bea48" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="${id}-aura" cx=".5" cy=".5" r=".5">
      <stop offset=".55" stop-color="#8bea48" stop-opacity=".28"/><stop offset="1" stop-color="#8bea48" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="${id}-clip-visor"><path d="M68 74 Q100 64 132 74 L128 122 Q100 132 72 122 Z"/></clipPath>
  </defs>

  <circle cx="100" cy="100" r="98" fill="url(#${id}-aura)"/>
  ${raiosSVG}

  <!-- anel externo com marcações -->
  <g class="e-anel" stroke="#8bea48" stroke-opacity=".55" stroke-width="1.2">${marcas}</g>
  <circle cx="100" cy="100" r="76" fill="url(#${id}-metal-esc)" stroke="url(#${id}-metal)" stroke-width="4"/>
  <circle cx="100" cy="100" r="70" fill="none" stroke="#f5b84d" stroke-opacity=".7" stroke-width="1"/>

  <!-- engrenagem -->
  <g class="e-engrenagem" fill="url(#${id}-metal)">${dentes}
    <circle cx="100" cy="100" r="63" fill="none" stroke="url(#${id}-metal)" stroke-width="5"/>
  </g>

  <!-- capacete / moldura do visor -->
  <path d="M60 70 Q100 54 140 70 L136 128 Q100 144 64 128 Z" fill="url(#${id}-metal-esc)" stroke="url(#${id}-metal)" stroke-width="3"/>
  <path d="M74 62 L66 40 L80 46 Z M126 62 L134 40 L120 46 Z" fill="url(#${id}-metal)"/>

  <!-- visor -->
  <path d="M68 74 Q100 64 132 74 L128 122 Q100 132 72 122 Z" fill="url(#${id}-visor)"/>
  <g clip-path="url(#${id}-clip-visor)">
    <g opacity=".22" stroke="#0d2a04" stroke-width="1">
      ${Array.from({ length: 14 }, (_, i) => `<line x1="60" x2="140" y1="${68 + i * 4.4}" y2="${68 + i * 4.4}"/>`).join("")}
    </g>
    <rect class="e-visor-scan" x="60" y="94" width="80" height="6" fill="#eaffd0" opacity=".55"/>
  </g>
  <path class="e-play" d="M92 84 L120 100 L92 116 Z" fill="#f2ffe4" stroke="#0d2a04" stroke-width="2.5" stroke-linejoin="round"/>

  <!-- núcleo âmbar -->
  <circle cx="100" cy="146" r="8" fill="url(#${id}-ambar)" stroke="#3a2a08" stroke-width="1.5"/>
  <path d="M97 141 V151 M100 140 V152 M103 141 V151" stroke="#7a4a05" stroke-width="1" opacity=".7"/>
</svg>`;
}
