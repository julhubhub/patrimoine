// « Que s'est-il passé ce mois-ci ? » : quand le patrimoine du foyer a baissé, quelques mots pour l'expliquer.
// Une explication par mois, enregistrée dans la collection « notes » et transmise à l'avis de Claude.
import { useState, type FormEvent } from 'react';
import { useApp } from '../../app/AppContext';
import { Field, SaveStatus, useSaveAction } from '../../components/forms';
import { Icon } from '../../components/Icon';
import { formatEuro, maskAmountsInText } from '../../domain/money';
import { formatMonthLong, type MonthKey } from '../../domain/month';
import { NOTE_MAX_LENGTH, monthDrop, noteOf, readNoteText } from '../../domain/notes';
import { XP_RULES } from '../../domain/game';

interface NoteCardProps {
  month: MonthKey;
  /** La personne dont c'est la partie du bilan : elle signe l'explication. */
  authorId: string | null;
  /** Le jeu est affiché (sinon, pas de mention d'XP). */
  gameOn: boolean;
}

export function NoteCard({ month, authorId, gameOn }: NoteCardProps) {
  const { data, actions, canWrite } = useApp();
  const drop = monthDrop(data, month);
  const note = noteOf(data, month);
  if (drop === null) {
    return null;
  }
  const people = data.settings?.people ?? [];
  const author = people.find((person) => person.id === note?.authorId);
  const intro = `Le patrimoine du foyer a baissé de ${formatEuro(-drop.change)} depuis fin ${formatMonthLong(drop.since)}.`;

  return (
    <section className="card note-card" aria-labelledby="note-title">
      <h2 id="note-title" className="card-title">
        Que s’est-il passé ce mois-ci ?
      </h2>
      <p className="muted">
        {intro} Une phrase suffit : elle aide Claude à juger la baisse
        {gameOn ? ` (+${XP_RULES.note} XP pour qui l’écrit).` : '.'}
      </p>
      {canWrite && authorId !== null ? (
        // La clé remet le formulaire à zéro quand on change de mois. Une explication modifiée garde son auteur
        // (et son XP) : la corriger ne la fait pas changer de mains.
        <NoteForm key={month} month={month} authorId={note?.authorId ?? authorId} initial={note?.text ?? ''} save={actions.saveNote} />
      ) : note !== undefined ? (
        <blockquote className="note-text">
          {maskAmountsInText(note.text)}
          {author !== undefined && <footer className="muted">— {author.name}</footer>}
        </blockquote>
      ) : (
        <p className="muted">Pas encore d’explication pour ce mois.</p>
      )}
    </section>
  );
}

interface NoteFormProps {
  month: MonthKey;
  authorId: string;
  initial: string;
  save: (note: { month: MonthKey; text: string; authorId: string; savedAt: string }) => Promise<void>;
}

function NoteForm({ month, authorId, initial, save }: NoteFormProps) {
  const [text, setText] = useState(initial);
  const [error, setError] = useState<string | undefined>(undefined);
  const action = useSaveAction();
  const changed = text.trim() !== initial.trim();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = readNoteText(text);
    if ('error' in result) {
      setError(result.error);
      return;
    }
    setError(undefined);
    await action.run(() => save({ month, text: result.text, authorId, savedAt: new Date().toISOString() }));
  }

  return (
    <form className="note-form" onSubmit={submit} noValidate>
      <Field
        label="Notre explication"
        hint={`Par exemple « achat de la voiture » ou « la bourse a chuté ». N’écrivez ni numéro de compte ni nom de banque. ${text.length} / ${NOTE_MAX_LENGTH} caractères.`}
        error={error}
      >
        {(control) => (
          <textarea
            {...control}
            className="input note-input"
            rows={3}
            value={text}
            maxLength={NOTE_MAX_LENGTH}
            onChange={(event) => {
              setText(event.target.value);
              setError(undefined);
              if (action.state.kind !== 'idle') {
                action.reset();
              }
            }}
          />
        )}
      </Field>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={!changed || action.state.kind === 'saving'}>
          <Icon name="check" size={18} />
          {initial === '' ? 'Enregistrer l’explication' : 'Modifier l’explication'}
        </button>
        <SaveStatus state={action.state} savedText="Explication enregistrée" />
      </div>
    </form>
  );
}
