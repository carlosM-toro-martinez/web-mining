import minerImage from "@/assets/miner.png";

// Del 1 de diciembre al 6 de enero el minero lleva gorro navideño, la laptop saluda y cae nieve.
// Fuera de esas fechas se muestra la imagen de siempre, sin ningún cambio.
export function esTemporadaNavidad(fecha: Date = new Date()): boolean {
  const mes = fecha.getMonth();
  return mes === 11 || (mes === 0 && fecha.getDate() <= 6);
}

const COPOS = [
  { x: 150, r: 9, d: 5.2, t: 0 },
  { x: 290, r: 6, d: 6.4, t: 1.6 },
  { x: 420, r: 8, d: 5.8, t: 3.1 },
  { x: 560, r: 6, d: 7, t: 0.8 },
  { x: 690, r: 9, d: 5.5, t: 2.4 },
  { x: 820, r: 7, d: 6.6, t: 4 },
  { x: 230, r: 7, d: 7.4, t: 4.8 },
  { x: 760, r: 6, d: 6, t: 5.4 }
];

const ESTILO = `
@keyframes minerNieve{0%{transform:translateY(-40px);opacity:0}12%{opacity:.95}100%{transform:translateY(1040px);opacity:.9}}
@keyframes minerPompon{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(8deg)}}
@keyframes minerBrillo{0%,100%{opacity:.82}50%{opacity:1}}
.miner-copo{animation:minerNieve linear infinite}
.miner-pompon{transform-box:fill-box;transform-origin:0% 0%;animation:minerPompon 2.6s ease-in-out infinite}
.miner-saludo{animation:minerBrillo 2.2s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.miner-copo,.miner-pompon,.miner-saludo{animation:none}.miner-copo{opacity:0}}
`;

interface MinerArtProps {
  className?: string;
}

export function MinerArt({ className }: MinerArtProps) {
  if (!esTemporadaNavidad()) {
    return <img src={minerImage} alt="" aria-hidden="true" className={className} />;
  }
  return (
    // El contenedor conserva tal cual las clases de posición de cada pantalla (fixed / absolute);
    // el dibujo va dentro de otro contenedor propio para no pisarlas.
    <div className={className} aria-hidden="true">
      <div className="relative h-full w-full">
      <img src={minerImage} alt="" className="block h-full w-full object-contain" />
      <svg viewBox="0 0 1024 1024" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
        <style>{ESTILO}</style>
        {COPOS.map((c, i) => (
          <circle
            key={i}
            className="miner-copo"
            cx={c.x}
            cy={0}
            r={c.r}
            fill="#ffffff"
            style={{ animationDuration: `${c.d}s`, animationDelay: `${c.t}s` }}
          />
        ))}
        {/* Laptop: se tapa el punto blanco del centro y se escribe el saludo */}
        <g className="miner-saludo">
          <rect x="430" y="615" width="162" height="150" rx="8" fill="#fc7d20" />
          <text x="511" y="672" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontWeight="900" fontSize="74" fill="#ffffff" textLength="290" lengthAdjust="spacingAndGlyphs">
            FELIZ
          </text>
          <text x="511" y="752" textAnchor="middle" fontFamily="Arial, Helvetica, sans-serif" fontWeight="900" fontSize="70" fill="#ffffff" textLength="300" lengthAdjust="spacingAndGlyphs">
            NAVIDAD
          </text>
        </g>
        {/* Gorro */}
        <g>
          <path d="M398 292 C396 200 455 138 545 128 C603 122 650 150 676 214 C648 198 628 206 634 292 Z" fill="#d62839" />
          <path d="M470 150 C500 140 530 138 560 138 C520 160 490 200 470 292 L430 292 C432 230 445 180 470 150 Z" fill="#e8475a" opacity=".55" />
          <rect x="384" y="268" width="262" height="50" rx="25" fill="#ffffff" />
          <g className="miner-pompon">
            <circle cx="680" cy="238" r="32" fill="#ffffff" />
          </g>
        </g>
      </svg>
      </div>
    </div>
  );
}
