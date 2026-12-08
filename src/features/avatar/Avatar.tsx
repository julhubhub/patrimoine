// L'avatar dessiné en SVG (aucune image ni bibliothèque externe). Décoratif : le prénom est toujours écrit à côté.
// La tenue et le cadre suivent le palier du niveau (src/domain/avatar.ts) ; le fond et l'anneau suivent la couleur
// de la personne et le thème (clair ou sombre).
import { useId, type ReactNode } from 'react';
import {
  HAIR_COLORS,
  OUTFIT_COLORS,
  SKIN_TONES,
  tierOf,
  wornAccessory,
  type AvatarLook,
  type HairStyle,
} from '../../domain/avatar';
import type { WornItems } from '../../domain/shop';
import {
  backgroundDeco,
  backgroundGradient,
  effectArt,
  frameArt,
  hasBackground,
  hatArt,
  outfitArt,
  outfitCovers,
  petArt,
} from './shopArt';
import './avatar.css';

/** Éclaircit (pct > 0) ou assombrit (pct < 0) une couleur « #rrggbb ». */
export function shade(hex: string, pct: number): string {
  const value = Number.parseInt(hex.slice(1), 16);
  const channel = (raw: number) => Math.max(0, Math.min(255, Math.round(raw * (1 + pct / 100))));
  const parts = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map(channel);
  return `#${parts.map((part) => part.toString(16).padStart(2, '0')).join('')}`;
}

// Cheveux derrière la tête (longs, carré) : dessinés avant le visage.
function hairBack(style: HairStyle, color: string): ReactNode {
  if (style === 'long') {
    return (
      <path
        d="M38 56 C36 30 50 22 60 22 C72 22 85 30 83 56 C84 70 86 82 91 94 C81 99 72 95 68 87 L52 87 C48 95 39 99 29 94 C34 82 36 70 38 56 Z"
        fill={color}
      />
    );
  }
  if (style === 'bob') {
    return <path d="M37 56 C35 30 50 22 60 22 C72 22 86 30 83 56 C84 64 85 72 84 79 L36 79 C35 72 35 64 37 56 Z" fill={color} />;
  }
  if (style === 'bun') {
    return <circle cx="60" cy="25" r="10" fill={color} />;
  }
  return null;
}

// Cheveux devant (frange, mèches) : dessinés après le visage.
function hairFront(style: HairStyle, color: string): ReactNode {
  switch (style) {
    case 'long':
    case 'bob':
      return (
        <>
          <path d="M40 53 C40 34 50 29 61 29 C73 29 81 36 80 51 C74 42 64 37 55 40 C49 42 44 47 40 53 Z" fill={color} />
          <path d="M41 49 C37 57 38 67 42 74 C41 65 42 57 45 50 Z" fill={color} />
        </>
      );
    case 'bun':
      return <path d="M40 52 C40 34 50 30 60 30 C71 30 80 35 80 51 C76 43 67 39 60 39 C52 39 44 44 40 52 Z" fill={color} />;
    case 'short':
      return (
        <>
          <path d="M40 55 C37 36 49 27 61 27 C75 27 84 37 80 55 C79 46 75 41 68 39 C60 43 50 41 44 45 C42 48 41 51 40 55 Z" fill={color} />
          <path d="M58 30 C64 26 72 28 74 33 C68 31 63 32 58 30 Z" fill={shade(color, 18)} />
        </>
      );
    case 'curly':
      return (
        <g fill={color}>
          <circle cx="42" cy="47" r="7" />
          <circle cx="46" cy="37" r="8" />
          <circle cx="56" cy="31" r="9" />
          <circle cx="67" cy="31" r="8.5" />
          <circle cx="76" cy="38" r="8" />
          <circle cx="79" cy="48" r="6" />
        </g>
      );
    case 'buzz':
      return <path d="M41 50 C41 36 50 31 60 31 C71 31 79 37 79 50 C75 42 67 39 60 39 C53 39 45 42 41 50 Z" fill={color} opacity="0.9" />;
  }
}

// La tenue du palier : t-shirt, sweat, veste, puis écharpe et cape.
function outfit(tier: number, color: string, neck: string): ReactNode {
  const dark = shade(color, -28);
  const light = shade(color, 25);
  return (
    <>
      {tier === 4 && <path d="M16 124 C18 98 30 90 46 87 L74 87 C90 90 102 98 104 124 Z" fill={shade(color, -45)} />}
      <path d="M14 124 C16 97 36 87 60 87 C84 87 104 97 106 124 Z" fill={tier === 3 ? dark : color} />
      <path d="M52 70 L52 89 Q60 95 68 89 L68 70 Z" fill={neck} />
      {tier === 1 && <path d="M50 87 Q60 101 70 87 Z" fill={neck} />}
      {tier === 2 && (
        <>
          <path d="M38 93 C45 83 75 83 82 93 C74 98 46 98 38 93 Z" fill={dark} />
          <path d="M55 95 L55 108 M65 95 L65 108" stroke={light} strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
      {tier === 3 && (
        <>
          <path d="M50 87 L60 112 L70 87 Z" fill="#f4f1ea" />
          <path d="M50 87 L60 112 L45 101 Z" fill={light} />
          <path d="M70 87 L60 112 L75 101 Z" fill={light} />
          <circle cx="80" cy="104" r="3.6" fill="#e3b867" />
        </>
      )}
      {tier === 4 && (
        <>
          <path d="M45 85 C52 92 68 92 75 85 L77 91 C68 99 52 99 43 91 Z" fill="#ffb86b" />
          <path d="M66 93 L71 111 L64 111 L61 95 Z" fill="#ffb86b" />
          <circle cx="60" cy="106" r="4.2" fill="#e3b867" stroke="#fff3c4" strokeWidth="1" />
        </>
      )}
    </>
  );
}

interface AvatarProps {
  look: AvatarLook;
  level: number;
  /** Taille en pixels. */
  size: number;
  /** Rang de la personne (0 ou 1) : choisit sa couleur, comme partout ailleurs. */
  position: number;
  /** Objets de la boutique portés (cadre, fond, tenue, coiffe, compagnon, effet). */
  items?: WornItems;
}

export function Avatar({ look, level, size, position, items = {} }: AvatarProps) {
  const clipId = useId();
  const backgroundId = useId();
  const background = hasBackground(items.background) ? items.background : undefined;
  const hat = hatArt(items.hat);
  const frame = frameArt(items.frame);
  const tier = tierOf(level);
  const accessory = wornAccessory(look, level);
  const skin = SKIN_TONES[look.skin]?.color ?? SKIN_TONES[0].color;
  const skinDark = shade(skin, -14);
  const hair = HAIR_COLORS[look.hair]?.color ?? HAIR_COLORS[0].color;
  const brow = shade(hair, -25);
  const cloth = OUTFIT_COLORS[look.outfit]?.color ?? OUTFIT_COLORS[0].color;
  // Épaules un peu plus étroites pour la silhouette féminine.
  const body = look.base === 'f' ? 'translate(60 124) scale(0.94 1) translate(-60 -124)' : undefined;

  return (
    <svg
      className={`avatar avatar-${position % 2 === 0 ? 'one' : 'two'} is-tier-${tier}`}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="60" cy="60" r="55" />
        </clipPath>
        {background !== undefined && backgroundGradient(background, backgroundId)}
      </defs>
      {tier === 4 && <circle className="avatar-glow" cx="60" cy="60" r="59" />}
      {background === undefined ? (
        <circle className="avatar-bg" cx="60" cy="60" r="55" />
      ) : (
        <circle cx="60" cy="60" r="55" fill={`url(#${backgroundId})`} />
      )}
      <circle className="avatar-light" cx="60" cy="38" r="34" />
      <g clipPath={`url(#${clipId})`}>
        {background !== undefined && backgroundDeco(background)}
        {hairBack(look.hairStyle, hair)}
        <g transform={body}>
          {outfit(outfitCovers(items.outfit) ? 1 : tier, cloth, skinDark)}
          {outfitArt(items.outfit, cloth)}
        </g>
        <ellipse cx="41" cy="58" rx="3.6" ry="5" fill={skinDark} />
        <ellipse cx="79" cy="58" rx="3.6" ry="5" fill={skinDark} />
        <ellipse cx="60" cy="55" rx="19" ry="22" fill={skin} />
        <ellipse cx="52.5" cy="58" rx="2.3" ry="2.9" fill="#2b2230" />
        <ellipse cx="67.5" cy="58" rx="2.3" ry="2.9" fill="#2b2230" />
        <circle cx="53.3" cy="57" r="0.8" fill="#fff" />
        <circle cx="68.3" cy="57" r="0.8" fill="#fff" />
        {look.base === 'f' && (
          <path d="M49.5 56 L48 54.5 M71 54.5 L70.5 56" stroke="#2b2230" strokeWidth="1.2" strokeLinecap="round" />
        )}
        <path
          d="M48.5 52 Q52.5 50 56 51.5 M64 51.5 Q67.5 50 71.5 52"
          stroke={brow}
          strokeWidth="1.7"
          fill="none"
          strokeLinecap="round"
        />
        <circle cx="48" cy="64" r="3.2" fill="#f08a8a" opacity="0.35" />
        <circle cx="72" cy="64" r="3.2" fill="#f08a8a" opacity="0.35" />
        <path d="M54.5 66.5 Q60 71 65.5 66.5" stroke="#8a4a3a" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        {hairFront(look.hairStyle, hair)}
        {accessory === 'glasses' && (
          <>
            <rect x="46" y="53.5" width="12" height="9" rx="4" fill="rgba(255,255,255,0.12)" stroke="#2b2230" strokeWidth="1.6" />
            <rect x="62" y="53.5" width="12" height="9" rx="4" fill="rgba(255,255,255,0.12)" stroke="#2b2230" strokeWidth="1.6" />
            <path d="M58 57 L62 57" stroke="#2b2230" strokeWidth="1.6" />
          </>
        )}
        {accessory === 'headphones' && hat === null && (
          <>
            <path d="M38 58 C37 28 83 28 82 58" stroke="#2b2230" strokeWidth="4" fill="none" />
            <rect x="33" y="51" width="8" height="14" rx="3.5" fill="#ff7aa8" />
            <rect x="79" y="51" width="8" height="14" rx="3.5" fill="#ff7aa8" />
          </>
        )}
        {accessory === 'crown' && hat === null && (
          <>
            <path d="M47 29 L51 17 L56 25 L60 13 L64 25 L69 17 L73 29 Z" fill="#f2c94c" stroke="#b8862b" strokeWidth="1" />
            <circle cx="60" cy="24" r="1.8" fill="#ff7aa8" />
          </>
        )}
      </g>
      {frame === null ? (
        <>
          <circle className="avatar-ring" cx="60" cy="60" r="55" fill="none" strokeWidth={tier === 1 ? 2 : 3.5} />
          {tier === 3 && <Laurels />}
        </>
      ) : (
        frame
      )}
      {/* La coiffe passe au-dessus du cadre, sans être coupée par le disque. */}
      {hat}
      {tier === 4 && <Sparkles />}
      {effectArt(items.effect)}
      {petArt(items.pet)}
    </svg>
  );
}

// Cadre « Lauriers » (palier 3) : des feuilles de chaque côté du bas du cadre.
function Laurels() {
  const leaves: ReactNode[] = [];
  for (const side of [-1, 1]) {
    for (let index = 0; index < 6; index += 1) {
      const angle = ((200 + index * 14) * Math.PI) / 180;
      const x = 60 - side * Math.cos(angle) * 55;
      const y = 60 - Math.sin(angle) * 55;
      leaves.push(
        <ellipse
          key={`${side}-${index}`}
          className="avatar-leaf"
          cx={x.toFixed(1)}
          cy={y.toFixed(1)}
          rx="2.4"
          ry="5"
          transform={`rotate(${side * (index * 14 - 30)} ${x.toFixed(1)} ${y.toFixed(1)})`}
        />,
      );
    }
  }
  return <g>{leaves}</g>;
}

// Cadre « Étoiles » (palier 4) : quelques éclats autour du cadre.
function Sparkles() {
  const stars: [number, number, number][] = [
    [18, 30, 4],
    [102, 26, 5],
    [106, 70, 3],
    [12, 78, 3],
  ];
  return (
    <g className="avatar-sparkles">
      {stars.map(([x, y, r]) => (
        <path
          key={`${x}-${y}`}
          d={`M${x} ${y - r} L${x + r * 0.35} ${y - r * 0.35} L${x + r} ${y} L${x + r * 0.35} ${y + r * 0.35} L${x} ${y + r} L${x - r * 0.35} ${y + r * 0.35} L${x - r} ${y} L${x - r * 0.35} ${y - r * 0.35} Z`}
        />
      ))}
    </g>
  );
}
