// Pastille d'une personne : son initiale sur sa couleur (décorative, le prénom est toujours écrit à côté).
export function PlayerAvatar({ name, position, size = 'small' }: { name: string; position: number; size?: 'small' | 'large' }) {
  return (
    <span className={`player-avatar player-${position % 2 === 0 ? 'one' : 'two'} is-${size}`} aria-hidden="true">
      {name.charAt(0).toUpperCase()}
    </span>
  );
}
