import { useEffect, useRef } from 'react';
import { Icon } from '../components/Icon';
import { useApp } from './AppContext';

interface NoticesProps {
  /** La base ne répond plus : les données affichées datent peut-être. */
  outdated: boolean;
  /** Nombre de documents illisibles, ignorés. */
  ignored: number;
}

/** Bandeaux d'information au-dessus de chaque écran : démo, lecture seule, base injoignable, données ignorées. */
export function Notices({ outdated, ignored }: NoticesProps) {
  const { canWrite, isDemo } = useApp();
  const readOnlyRef = useRef<HTMLParagraphElement>(null);
  const couldWrite = useRef(canWrite);
  useEffect(() => {
    // Droit d'écriture perdu en cours de route (la base vient de refuser un enregistrement) :
    // le bandeau est en haut de l'écran, peut-être hors de vue ; on y amène l'attention.
    if (couldWrite.current && !canWrite) {
      readOnlyRef.current?.focus();
    }
    couldWrite.current = canWrite;
  }, [canWrite]);
  const notices: { key: string; text: string }[] = [];
  if (isDemo) {
    notices.push({
      key: 'demo',
      text: 'Démonstration avec un couple fictif : vos essais ne sont pas enregistrés et disparaissent au rechargement.',
    });
  }
  if (!canWrite) {
    notices.push({
      key: 'read',
      text: 'Lecture seule : vous pouvez tout consulter, mais pas modifier. Pour écrire, il faut une invitation « Éditeur » sur cette page.',
    });
  }
  if (outdated) {
    notices.push({
      key: 'outdated',
      text: 'La base ne répond pas : les chiffres affichés datent peut-être. La page continue d’essayer toute seule.',
    });
  }
  if (ignored > 0) {
    notices.push({
      key: 'ignored',
      text:
        ignored === 1
          ? 'Un élément de la base était illisible : il a été ignoré.'
          : `${ignored} éléments de la base étaient illisibles : ils ont été ignorés.`,
    });
  }
  if (notices.length === 0) {
    return null;
  }
  return (
    <div className="notices">
      {notices.map((notice) => (
        <p
          key={notice.key}
          className="banner"
          ref={notice.key === 'read' ? readOnlyRef : undefined}
          tabIndex={notice.key === 'read' ? -1 : undefined}
        >
          <Icon name="info" size={18} />
          <span>{notice.text}</span>
        </p>
      ))}
    </div>
  );
}
