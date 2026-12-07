import { useId, useState, type FormEvent } from 'react';
import { useApp } from '../../app/AppContext';
import { routeHref } from '../../app/routes';
import { Field, SaveStatus, useSaveAction } from '../../components/forms';
import { TEXT_LIMITS } from '../../data/codec';
import { newId } from '../../data/ids';
import { DEFAULT_PROFILE, type Person } from '../../domain/types';
import { ImportPanel } from '../import/ImportPanel';

/**
 * Premier lancement : les prénoms du foyer, puis les comptes (Réglages) ; ou bien l'import du fichier Excel,
 * qui crée d'un coup les personnes, les comptes et l'historique.
 */
export function Welcome() {
  const { canWrite } = useApp();
  const importTitleId = useId();
  return (
    <div className="welcome">
      <section className="card">
        <h1 id="page-title" className="page-title" tabIndex={-1}>
          Bienvenue
        </h1>
        <p className="page-intro">
          Cette page remplace le fichier Excel du mois : patrimoine, bilan mensuel, budget, objectifs et conseils. Les
          données restent dans la base privée de cette page.
        </p>
        {canWrite ? (
          <PeopleSetup />
        ) : (
          <p className="welcome-wait">
            La page n’est pas encore prête : la personne qui l’a créée doit d’abord faire le premier lancement. Revenez
            ensuite.
          </p>
        )}
      </section>
      {canWrite && (
        <section className="card" aria-labelledby={importTitleId}>
          <h2 id={importTitleId} className="card-title">
            Vous avez déjà un fichier Excel ?
          </h2>
          <p>
            Choisissez-le : les personnes, les comptes et tout l’historique des soldes sont repris d’un coup. Vous
            vérifiez l’aperçu avant d’importer.
          </p>
          <ImportPanel
            onImported={() => {
              window.location.hash = routeHref('synthese');
            }}
          />
        </section>
      )}
    </div>
  );
}

function PeopleSetup() {
  const { actions } = useApp();
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [error, setError] = useState<string | undefined>();
  const save = useSaveAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const names = [first.trim(), second.trim()].filter((name) => name !== '');
    if (names.length === 0) {
      setError('Indiquez au moins un prénom.');
      return;
    }
    setError(undefined);
    const people: Person[] = names.map((name) => ({ id: newId(), name }));
    const saved = await save.run(() => actions.saveSettings({ people, profile: DEFAULT_PROFILE }));
    if (saved) {
      window.location.hash = routeHref('reglages');
    }
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <h2 className="card-title">Qui suit ce patrimoine ?</h2>
      <div className="form-row">
        <Field label="Premier prénom" error={error}>
          {(control) => (
            <input
              {...control}
              className="input"
              value={first}
              maxLength={TEXT_LIMITS.name}
              autoComplete="off"
              onChange={(event) => setFirst(event.target.value)}
            />
          )}
        </Field>
        <Field label="Deuxième prénom" optional>
          {(control) => (
            <input
              {...control}
              className="input"
              value={second}
              maxLength={TEXT_LIMITS.name}
              autoComplete="off"
              onChange={(event) => setSecond(event.target.value)}
            />
          )}
        </Field>
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={save.state.kind === 'saving'}>
          Commencer
        </button>
        <SaveStatus state={save.state} />
      </div>
    </form>
  );
}
