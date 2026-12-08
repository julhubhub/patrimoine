// Les dessins des objets de la boutique (src/domain/shop.ts), en SVG dans le repère 120 × 120 de l'avatar.
// Ce sont des pigments d'illustration, identiques en clair et en sombre, comme la peau et les cheveux.
import type { ReactNode } from 'react';

// ——— Fonds : un dégradé et quelques détails, dans le disque de l'avatar ———

const BACKGROUNDS: Record<string, { top: string; bottom: string }> = {
  'bg-sunset': { top: '#ffb36b', bottom: '#c2457a' },
  'bg-mountain': { top: '#8fd0ef', bottom: '#3a6b8f' },
  'bg-ocean': { top: '#5ec8e5', bottom: '#14507a' },
  'bg-stars': { top: '#2b2160', bottom: '#0d0b22' },
  'bg-city': { top: '#3a2c6b', bottom: '#151028' },
  'bg-aurora': { top: '#14404a', bottom: '#2a1550' },
  'bg-treasure': { top: '#ffe28a', bottom: '#c98b2e' },
};

export function hasBackground(id: string | undefined): id is string {
  return id !== undefined && id in BACKGROUNDS;
}

/** Le dégradé du fond (à placer dans <defs>). */
export function backgroundGradient(id: string, gradientId: string): ReactNode {
  const colors = BACKGROUNDS[id];
  if (colors === undefined) {
    return null;
  }
  return (
    <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={colors.top} />
      <stop offset="1" stopColor={colors.bottom} />
    </linearGradient>
  );
}

function star(x: number, y: number, r: number, fill: string, key?: string): ReactNode {
  return (
    <path
      key={key ?? `${x}-${y}`}
      d={`M${x} ${y - r} L${x + r * 0.35} ${y - r * 0.35} L${x + r} ${y} L${x + r * 0.35} ${y + r * 0.35} L${x} ${y + r} L${x - r * 0.35} ${y + r * 0.35} L${x - r} ${y} L${x - r * 0.35} ${y - r * 0.35} Z`}
      fill={fill}
    />
  );
}

/** Les détails du fond, derrière le personnage. */
export function backgroundDeco(id: string): ReactNode {
  switch (id) {
    case 'bg-sunset':
      return (
        <>
          <circle cx="60" cy="80" r="24" fill="#ffd27a" opacity="0.85" />
          <path d="M5 86 H115 M10 94 H110" stroke="#ffe7b0" strokeWidth="2" opacity="0.5" />
        </>
      );
    case 'bg-mountain':
      return (
        <>
          <path d="M0 96 L32 54 L52 76 L80 42 L120 96 Z" fill="#e8f3f8" opacity="0.9" />
          <path d="M0 104 L40 72 L70 90 L96 66 L120 104 Z" fill="#2f5a46" />
        </>
      );
    case 'bg-ocean':
      return (
        <>
          <path d="M0 78 Q15 72 30 78 T60 78 T90 78 T120 78 V120 H0 Z" fill="#0f3d63" opacity="0.6" />
          <circle cx="92" cy="28" r="10" fill="#fff4c4" opacity="0.9" />
        </>
      );
    case 'bg-stars':
      return (
        <>
          {[
            [22, 30],
            [95, 22],
            [30, 62],
            [90, 58],
            [60, 16],
            [104, 44],
            [14, 46],
          ].map(([x = 0, y = 0]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="1.4" fill="#fff" opacity="0.9" />
          ))}
          <circle cx="92" cy="30" r="7" fill="#f6eec8" />
          <circle cx="95" cy="28" r="6" fill="#2b2160" />
        </>
      );
    case 'bg-city':
      return (
        <>
          <path d="M5 120 V78 H20 V64 H32 V82 H44 V58 H58 V76 H70 V52 H84 V70 H96 V62 H110 V120 Z" fill="#0b0818" />
          {[
            [24, 70],
            [48, 64],
            [50, 72],
            [74, 58],
            [76, 66],
            [100, 70],
          ].map(([x = 0, y = 0]) => (
            <rect key={`${x}-${y}`} x={x} y={y} width="3" height="3" fill="#ffd36b" />
          ))}
        </>
      );
    case 'bg-aurora':
      return (
        <>
          <path d="M0 40 C30 18 50 50 80 28 C96 18 110 26 120 22 L120 50 C100 56 80 44 60 58 C40 70 20 50 0 62 Z" fill="#45e0a8" opacity="0.5" />
          <path d="M0 30 C25 20 45 36 70 22 C90 12 105 18 120 14 L120 26 C104 30 88 24 70 34 C50 46 28 32 0 42 Z" fill="#a78bfa" opacity="0.45" />
        </>
      );
    case 'bg-treasure':
      return (
        <>
          {star(24, 36, 4, '#fff6d0', 's1')}
          {star(96, 30, 5, '#fff6d0', 's2')}
          {star(30, 72, 3, '#fff6d0', 's3')}
          {star(92, 74, 4, '#fff6d0', 's4')}
          <ellipse cx="60" cy="112" rx="50" ry="12" fill="#e0a52e" />
        </>
      );
    default:
      return null;
  }
}

// ——— Tenues : par-dessus la tenue du palier ———

export function outfitArt(id: string | undefined, cloth: string): ReactNode {
  switch (id) {
    case 'outfit-bowtie':
      return (
        <>
          <path d="M50 92 L59 96 L50 100 Z M70 92 L61 96 L70 100 Z" fill="#d93a4a" />
          <circle cx="60" cy="96" r="2.6" fill="#a82632" />
        </>
      );
    case 'outfit-stripes':
      return (
        <g stroke="#1f3f8f" strokeWidth="3.2" opacity="0.9">
          <path d="M22 104 H98 M18 112 H102 M16 120 H104" />
        </g>
      );
    case 'outfit-jersey':
      return (
        <>
          <path d="M30 96 L44 89 L44 124 L30 124 Z M90 96 L76 89 L76 124 L90 124 Z" fill="#ffffff" opacity="0.35" />
          <text x="60" y="117" textAnchor="middle" fontSize="16" fontWeight="800" fill="#ffffff" fontFamily="sans-serif">
            1
          </text>
        </>
      );
    case 'outfit-hoodie':
      return (
        <>
          <path d="M36 90 C38 78 50 74 60 74 C70 74 82 78 84 90 C76 84 68 83 60 83 C52 83 44 84 36 90 Z" fill={cloth} stroke="#00000033" strokeWidth="1" />
          <path d="M55 92 L54 108 M65 92 L66 108" stroke="#f4f1ea" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="54" cy="109" r="1.8" fill="#f4f1ea" />
          <circle cx="66" cy="109" r="1.8" fill="#f4f1ea" />
        </>
      );
    case 'outfit-tux':
      return (
        <>
          <path d="M14 124 C16 97 36 87 60 87 C84 87 104 97 106 124 Z" fill="#1c1c26" />
          <path d="M50 87 L60 124 L70 87 Z" fill="#f7f5f0" />
          <path d="M50 87 L58 124 L42 104 Z M70 87 L62 124 L78 104 Z" fill="#2b2b38" />
          <path d="M53 92 L59 95 L53 98 Z M67 92 L61 95 L67 98 Z" fill="#1c1c26" />
          <circle cx="60" cy="106" r="1.3" fill="#1c1c26" />
          <circle cx="60" cy="114" r="1.3" fill="#1c1c26" />
        </>
      );
    case 'outfit-armor':
      return (
        <>
          <path d="M14 124 C16 97 36 87 60 87 C84 87 104 97 106 124 Z" fill="#9aa6b8" />
          <path d="M22 100 C30 90 44 88 50 90 L46 104 C38 102 30 104 22 108 Z M98 100 C90 90 76 88 70 90 L74 104 C82 102 90 104 98 108 Z" fill="#c7d0dc" />
          <path d="M54 94 L66 94 L64 112 L60 118 L56 112 Z" fill="#e3b867" stroke="#a9802e" strokeWidth="1" />
          <path d="M14 124 C16 97 36 87 60 87 C84 87 104 97 106 124" fill="none" stroke="#6b7689" strokeWidth="1.5" />
        </>
      );
    default:
      return null;
  }
}

/** Vrai si la tenue remplace entièrement celle du palier (smoking, armure). */
export function outfitCovers(id: string | undefined): boolean {
  return id === 'outfit-tux' || id === 'outfit-armor';
}

// ——— Coiffes : par-dessus les cheveux ———

export function hatArt(id: string | undefined): ReactNode {
  switch (id) {
    case 'hat-beanie':
      return (
        <>
          <path d="M39 47 C39 25 81 25 81 47 Z" fill="#e0533d" />
          <rect x="38" y="42" width="44" height="8" rx="4" fill="#f4f1ea" />
          <circle cx="60" cy="24" r="5.5" fill="#f4f1ea" />
        </>
      );
    case 'hat-cap':
      return (
        <>
          <path d="M39 44 C39 26 81 26 81 44 Z" fill="#2f6fd6" />
          <path d="M60 44 C72 42 88 42 96 47 C88 49 72 48 60 47 Z" fill="#1f4fa6" />
          <circle cx="60" cy="27" r="2" fill="#1f4fa6" />
        </>
      );
    case 'hat-flowers':
      return (
        <g>
          {[
            [42, 40, '#ff8fb1'],
            [50, 33, '#ffd36b'],
            [60, 30, '#ff6f91'],
            [70, 33, '#9be38a'],
            [78, 40, '#ffd36b'],
          ].map(([x, y, color]) => (
            <g key={`${x}-${y}`}>
              <circle cx={x as number} cy={y as number} r="5" fill={color as string} />
              <circle cx={x as number} cy={y as number} r="1.8" fill="#fff6d0" />
            </g>
          ))}
        </g>
      );
    case 'hat-pirate':
      return (
        <>
          <path d="M28 42 C40 34 50 20 60 20 C70 20 80 34 92 42 C80 46 40 46 28 42 Z" fill="#1d1a22" />
          <path d="M30 42 C44 47 76 47 90 42" stroke="#e3b867" strokeWidth="2" fill="none" />
          <circle cx="60" cy="31" r="4" fill="#f4f1ea" />
          <path d="M57 36 L63 36" stroke="#f4f1ea" strokeWidth="1.5" />
        </>
      );
    case 'hat-wizard':
      return (
        <>
          <path d="M36 44 L60 2 L84 44 Z" fill="#4b3a9e" />
          <ellipse cx="60" cy="44" rx="30" ry="5" fill="#3a2c80" />
          {star(56, 24, 3.5, '#ffd36b', 'w1')}
          {star(66, 34, 2.5, '#ffd36b', 'w2')}
        </>
      );
    case 'hat-halo':
      return <ellipse cx="60" cy="22" rx="18" ry="5" fill="none" stroke="#ffe28a" strokeWidth="3.5" />;
    default:
      return null;
  }
}

// ——— Cadres : remplacent l'anneau et les lauriers du palier ———

export function frameArt(id: string | undefined): ReactNode {
  switch (id) {
    case 'frame-neon':
      return (
        <>
          <circle cx="60" cy="60" r="55" fill="none" stroke="#3dd6ff" strokeWidth="5" opacity="0.35" />
          <circle cx="60" cy="60" r="55" fill="none" stroke="#3dd6ff" strokeWidth="2.5" />
          <circle cx="60" cy="60" r="55" fill="none" stroke="#c7a4ff" strokeWidth="1.2" strokeDasharray="6 5" />
        </>
      );
    case 'frame-pixel':
      return (
        <g fill="#7ad36b">
          {Array.from({ length: 24 }, (_, index) => {
            const angle = (index / 24) * Math.PI * 2;
            return (
              <rect
                key={index}
                x={(60 + Math.cos(angle) * 55 - 3).toFixed(1)}
                y={(60 + Math.sin(angle) * 55 - 3).toFixed(1)}
                width="6"
                height="6"
                fill={index % 2 === 0 ? '#7ad36b' : '#3f8f3a'}
              />
            );
          })}
        </g>
      );
    case 'frame-flames':
      return (
        <>
          <circle cx="60" cy="60" r="55" fill="none" stroke="#ff8a3d" strokeWidth="3.5" />
          {Array.from({ length: 9 }, (_, index) => {
            const degrees = 200 + index * 17.5;
            const angle = (degrees * Math.PI) / 180;
            const x = 60 + Math.cos(angle) * 57;
            const y = 60 - Math.sin(angle) * 57;
            return (
              <path
                key={index}
                d={`M${(x - 4).toFixed(1)} ${y.toFixed(1)} Q${x.toFixed(1)} ${(y - 12).toFixed(1)} ${(x + 4).toFixed(1)} ${y.toFixed(1)} Q${x.toFixed(1)} ${(y + 3).toFixed(1)} ${(x - 4).toFixed(1)} ${y.toFixed(1)} Z`}
                fill={index % 2 === 0 ? '#ff6a2a' : '#ffd24a'}
                transform={`rotate(${(90 - degrees).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})`}
              />
            );
          })}
        </>
      );
    case 'frame-rainbow':
      return (
        <>
          {['#ff5d5d', '#ffb347', '#ffe066', '#6bd66b', '#4fb4ff', '#9b6bff'].map((color, index) => (
            <circle key={color} cx="60" cy="60" r={57 - index * 1.4} fill="none" stroke={color} strokeWidth="1.6" />
          ))}
        </>
      );
    case 'frame-gold':
      return (
        <>
          <circle cx="60" cy="60" r="55" fill="none" stroke="#b8862b" strokeWidth="6" />
          <circle cx="60" cy="60" r="55" fill="none" stroke="#f2c94c" strokeWidth="3.5" />
          {[0, 90, 180, 270].map((degrees) => {
            const angle = (degrees * Math.PI) / 180;
            return (
              <circle
                key={degrees}
                cx={(60 + Math.cos(angle) * 55).toFixed(1)}
                cy={(60 + Math.sin(angle) * 55).toFixed(1)}
                r="3.5"
                fill="#e0533d"
                stroke="#fff3c4"
                strokeWidth="1"
              />
            );
          })}
        </>
      );
    case 'frame-cosmic':
      return (
        <>
          <circle cx="60" cy="60" r="55" fill="none" stroke="#7c5cff" strokeWidth="4" />
          <circle cx="60" cy="60" r="57.5" fill="none" stroke="#3dd6ff" strokeWidth="1" strokeDasharray="2 4" />
          {star(14, 34, 4, '#fff6d0', 'c1')}
          {star(108, 30, 5, '#fff6d0', 'c2')}
          {star(104, 92, 3.5, '#c7a4ff', 'c3')}
          {star(16, 90, 3, '#c7a4ff', 'c4')}
        </>
      );
    default:
      return null;
  }
}

// ——— Compagnons : en bas à droite ———

export function petArt(id: string | undefined): ReactNode {
  const badge = <circle r="14" fill="#f4f1ea" stroke="#00000022" strokeWidth="1" />;
  switch (id) {
    case 'pet-hamster':
      return (
        <g transform="translate(96 98)">
          {badge}
          <circle cx="-6" cy="-6" r="3.5" fill="#d9a066" />
          <circle cx="6" cy="-6" r="3.5" fill="#d9a066" />
          <ellipse cx="0" cy="1" rx="9.5" ry="8.5" fill="#e8b57a" />
          <ellipse cx="0" cy="4" rx="5.5" ry="4" fill="#fff3e0" />
          <circle cx="-3.2" cy="-0.5" r="1.3" fill="#1d1612" />
          <circle cx="3.2" cy="-0.5" r="1.3" fill="#1d1612" />
          <circle cx="0" cy="2.5" r="0.9" fill="#f08a8a" />
        </g>
      );
    case 'pet-cat':
      return (
        <g transform="translate(96 98)">
          {badge}
          <path d="M-8 -4 L-6 -13 L-1 -7 Z M8 -4 L6 -13 L1 -7 Z" fill="#9a8f84" />
          <circle r="9" cy="1" fill="#9a8f84" />
          <circle cx="-3" cy="0" r="1.3" fill="#1d1612" />
          <circle cx="3" cy="0" r="1.3" fill="#1d1612" />
          <path d="M-1 3 L1 3 L0 4.5 Z" fill="#f08a8a" />
        </g>
      );
    case 'pet-fox':
      return (
        <g transform="translate(96 98)">
          {badge}
          <path d="M-9 -3 L-7 -13 L-1 -6 Z M9 -3 L7 -13 L1 -6 Z" fill="#e07a2e" />
          <path d="M-9 -2 C-9 8 9 8 9 -2 C5 -7 -5 -7 -9 -2 Z" fill="#e07a2e" />
          <path d="M-4 4 C-2 8 2 8 4 4 L0 1 Z" fill="#fff" />
          <circle cx="-3" cy="-1" r="1.3" fill="#1d1612" />
          <circle cx="3" cy="-1" r="1.3" fill="#1d1612" />
        </g>
      );
    case 'pet-owl':
      return (
        <g transform="translate(96 98)">
          {badge}
          <path d="M-8 -6 L-5 -11 L-2 -7 Z M8 -6 L5 -11 L2 -7 Z" fill="#7a5a3a" />
          <ellipse cx="0" cy="1" rx="9" ry="10" fill="#8a6a48" />
          <circle cx="-3.5" cy="-1" r="3.2" fill="#fff" />
          <circle cx="3.5" cy="-1" r="3.2" fill="#fff" />
          <circle cx="-3.5" cy="-1" r="1.5" fill="#1d1612" />
          <circle cx="3.5" cy="-1" r="1.5" fill="#1d1612" />
          <path d="M-1.2 2.5 L1.2 2.5 L0 4.5 Z" fill="#f2a93b" />
        </g>
      );
    case 'pet-dragon':
      return (
        <g transform="translate(96 98)">
          {badge}
          <path d="M-11 -2 L-15 -10 L-7 -6 Z M11 -2 L15 -10 L7 -6 Z" fill="#7c5cff" />
          <path d="M-5 -9 L-3 -14 L-1 -9 Z M5 -9 L3 -14 L1 -9 Z" fill="#ffd36b" />
          <ellipse cx="0" cy="0" rx="9" ry="9" fill="#4fbf7a" />
          <ellipse cx="0" cy="4" rx="5" ry="3.5" fill="#bdf0c9" />
          <circle cx="-3.2" cy="-2" r="1.5" fill="#1d1612" />
          <circle cx="3.2" cy="-2" r="1.5" fill="#1d1612" />
          <circle cx="-1.5" cy="3.5" r="0.7" fill="#2f7a4b" />
          <circle cx="1.5" cy="3.5" r="0.7" fill="#2f7a4b" />
        </g>
      );
    default:
      return null;
  }
}

// ——— Effets : autour de l'avatar (immobiles si l'appareil demande moins d'animations) ———

export function effectArt(id: string | undefined): ReactNode {
  switch (id) {
    case 'effect-glow':
      return <circle className="avatar-fx-glow" cx="60" cy="60" r="58" fill="none" stroke="#fff3c4" strokeWidth="4" />;
    case 'effect-sparkles':
      return (
        <g className="avatar-fx-twinkle">
          {star(16, 24, 4, '#ffe28a', 'e1')}
          {star(106, 20, 5, '#ffe28a', 'e2')}
          {star(110, 64, 3, '#ffffff', 'e3')}
          {star(10, 66, 3, '#ffffff', 'e4')}
        </g>
      );
    case 'effect-hearts':
      return (
        <g className="avatar-fx-twinkle" fill="#ff6f91">
          {[
            [14, 28, 1],
            [104, 18, 1.2],
            [108, 58, 0.8],
          ].map(([x = 0, y = 0, s = 1]) => (
            <path
              key={`${x}-${y}`}
              d="M0 3 C-6 -2 -3 -7 0 -4 C3 -7 6 -2 0 3 Z"
              transform={`translate(${x} ${y}) scale(${s * 1.4})`}
            />
          ))}
        </g>
      );
    case 'effect-confetti':
      return (
        <g className="avatar-fx-twinkle">
          {[
            [12, 20, '#ff5d5d', 20],
            [30, 6, '#4fb4ff', -30],
            [92, 6, '#ffe066', 40],
            [110, 24, '#6bd66b', -15],
            [112, 50, '#9b6bff', 30],
            [6, 48, '#ffb347', -40],
          ].map(([x, y, color, rotation]) => (
            <rect
              key={`${x}-${y}`}
              x={x as number}
              y={y as number}
              width="6"
              height="3"
              rx="1"
              fill={color as string}
              transform={`rotate(${rotation as number} ${x as number} ${y as number})`}
            />
          ))}
        </g>
      );
    case 'effect-orbit':
      return (
        <g className="avatar-fx-orbit">
          <ellipse cx="60" cy="60" rx="59" ry="20" fill="none" stroke="#c7a4ff" strokeWidth="1" opacity="0.7" transform="rotate(-20 60 60)" />
          {star(4, 72, 4, '#ffe28a', 'o1')}
          {star(116, 48, 4, '#ffe28a', 'o2')}
        </g>
      );
    default:
      return null;
  }
}
