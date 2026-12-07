// Écran « Budget » : un mois type. Ce qui rentre, ce qui sort, ce qui est mis de côté, et la part de chacun.
import { useId, useMemo, useRef, useState } from 'react';
import { useApp } from '../../app/AppContext';
import { PageHead } from '../../components/forms';
import { Icon } from '../../components/Icon';
import { EmptyState } from '../../components/States';
import { budgetLines, budgetSummary, lineShares, savingsRate, type BudgetSummary, type BudgetTotals } from '../../domain/budget';
import { formatEuroCents, formatShare } from '../../domain/money';
import { monthOf } from '../../domain/month';
import { SHARED, type BudgetKind, type BudgetLine, type Person } from '../../domain/types';
import { BudgetLineForm } from './BudgetLineForm';
import { PlannedSavingsCard, type SavingsEditing } from './PlannedSavingsCard';
import { splitRuleName } from './budgetDraft';
import './budget.css';

/** Ce qui est ouvert : la modification d'une ligne, l'ajout d'une ligne d'une nature donnée, ou un versement prévu. */
type Editing = { line: string } | { add: BudgetKind } | SavingsEditing | null;

interface SectionInfo {
  kind: BudgetKind;
  title: string;
  sharedTitle: string;
  empty: string;
  add: string;
}

const SECTIONS: readonly SectionInfo[] = [
  {
    kind: 'income',
    title: 'Revenus',
    sharedTitle: 'Revenus communs',
    empty: 'Aucun revenu pour l’instant. Commencez par vos salaires nets : ils servent au partage au prorata.',
    add: 'Ajouter un revenu',
  },
  {
    kind: 'expense',
    title: 'Dépenses',
    sharedTitle: 'Dépenses communes',
    empty: 'Aucune dépense pour l’instant : loyer, courses, énergie, Internet…',
    add: 'Ajouter une dépense',
  },
];

export function BudgetPage() {
  const { data, canWrite, today } = useApp();
  const people = useMemo(() => data.settings?.people ?? [], [data.settings]);
  // L'épargne prévue vient des versements des comptes : budgetLines les ajoute aux lignes du budget.
  const lines = useMemo(() => budgetLines(data, monthOf(today)), [data, today]);
  const summary = useMemo(() => budgetSummary(lines, people), [lines, people]);
  const [editing, setEditing] = useState<Editing>(null);

  return (
    <div className="stack">
      <PageHead
        title="Budget"
        intro="Un mois type : ce qui rentre, ce qui sort et ce que vous mettez de côté. Chaque ligne commune est partagée selon sa règle."
      />
      {lines.length === 0 ? (
        <EmptyState title="Votre budget est vide">
          {canWrite
            ? 'Ajoutez d’abord vos revenus, puis vos dépenses au fil de l’eau. Pour chaque dépense commune, choisissez le partage : au prorata des revenus, moitié-moitié ou des parts choisies.'
            : 'Aucune ligne n’a encore été ajoutée.'}
        </EmptyState>
      ) : (
        <SummaryCard summary={summary} people={people} lines={data.budget} />
      )}
      {SECTIONS.map((section) => (
        <BudgetSection
          key={section.kind}
          section={section}
          lines={data.budget.filter((line) => line.kind === section.kind)}
          people={people}
          shares={summary.incomeShares}
          editing={editing}
          onEditingChange={canWrite ? setEditing : undefined}
        />
      ))}
      <PlannedSavingsCard
        people={people}
        editing={editing !== null && !('line' in editing) && !('add' in editing) ? editing : null}
        onEditingChange={canWrite ? setEditing : undefined}
      />
    </div>
  );
}

interface SummaryRow {
  key: string;
  label: string;
  value: (totals: BudgetTotals) => string;
  total?: boolean;
}

const SUMMARY_ROWS: readonly SummaryRow[] = [
  { key: 'income', label: 'Revenus', value: (totals) => formatEuroCents(totals.income) },
  { key: 'shared', label: 'Dépenses communes', value: (totals) => formatEuroCents(totals.sharedExpenses) },
  { key: 'personal', label: 'Dépenses personnelles', value: (totals) => formatEuroCents(totals.personalExpenses) },
  { key: 'savings', label: 'Épargne prévue', value: (totals) => formatEuroCents(totals.savings) },
  { key: 'remaining', label: 'Reste libre', value: (totals) => formatEuroCents(totals.remaining), total: true },
  {
    key: 'rate',
    label: 'Taux d’épargne',
    value: (totals) => {
      const rate = savingsRate(totals);
      return rate === null ? '—' : formatShare(rate);
    },
  },
];

function SummaryCard({
  summary,
  people,
  lines,
}: {
  summary: BudgetSummary;
  people: readonly Person[];
  lines: readonly BudgetLine[];
}) {
  const titleId = useId();
  const { household, incomeShares } = summary;
  // Une colonne par personne, puis le foyer ; seul, on n'affiche que le foyer.
  const columns: { key: string; name: string; totals: BudgetTotals }[] = [
    ...(people.length > 1
      ? summary.people.map((person) => ({
          key: person.personId,
          name: people.find((candidate) => candidate.id === person.personId)?.name ?? '?',
          totals: person,
        }))
      : []),
    { key: 'household', name: 'Foyer', totals: household },
  ];
  // Sans revenu, le « reste » serait négatif par construction : on invite plutôt à saisir les revenus.
  const noIncome = household.income === 0;
  const over = !noIncome && household.remaining < 0;
  const usesProrata = people.length > 1 && lines.some((line) => line.owner === SHARED && line.split === 'income');
  const notes: string[] = [];
  if (usesProrata) {
    notes.push(
      incomeShares === null
        ? 'Aucun revenu saisi : les lignes « au prorata des revenus » sont partagées à parts égales en attendant.'
        : `Partage au prorata des revenus : ${people.map((person) => `${person.name} ${formatShare(incomeShares.get(person.id) ?? 0)}`).join(', ')}.`,
    );
  }
  if (summary.unassignedLines > 0) {
    notes.push(
      summary.unassignedLines === 1
        ? 'Une ligne appartient à une personne inconnue : elle compte pour le foyer seulement.'
        : `${summary.unassignedLines} lignes appartiennent à une personne inconnue : elles comptent pour le foyer seulement.`,
    );
  }

  return (
    <section className="card" aria-labelledby={titleId}>
      <div className="card-head">
        <h2 id={titleId} className="card-title">
          Chaque mois
        </h2>
      </div>
      <div className="budget-hero">
        <p className="budget-hero-label">{over ? 'Dépassement chaque mois' : 'Reste libre chaque mois'}</p>
        <p className="budget-hero-figure">
          {over && <Icon name="alert" size={28} />}
          {noIncome ? '—' : formatEuroCents(household.remaining)}
        </p>
        <p className="budget-hero-note">
          {noIncome
            ? 'Ajoutez vos revenus pour voir ce qu’il vous reste chaque mois.'
            : over
              ? 'Les dépenses et l’épargne prévues dépassent les revenus : revoyez une ligne ou l’épargne prévue.'
              : 'Ce qui n’est ni dépensé ni épargné : loisirs, imprévus, ou de l’épargne en plus.'}
        </p>
      </div>
      <div className="budget-table-wrap">
        <table className="data-table budget-table">
          <caption className="sr-only">Budget d’un mois type, par personne et pour le foyer</caption>
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">Poste</span>
              </th>
              {columns.map((column) => (
                <th key={column.key} scope="col">
                  {column.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SUMMARY_ROWS.map((row) => (
              <tr key={row.key} className={row.total === true ? 'is-total' : undefined}>
                <th scope="row">{row.label}</th>
                {columns.map((column) => (
                  <td key={column.key}>{row.value(column.totals)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {notes.length > 0 && (
        <ul className="budget-notes">
          {notes.map((note) => (
            <li key={note} className="budget-note">
              <Icon name="info" size={16} />
              {note}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

interface BudgetSectionProps {
  section: SectionInfo;
  lines: readonly BudgetLine[];
  people: readonly Person[];
  shares: ReadonlyMap<string, number> | null;
  editing: Editing;
  /** Absent en lecture seule : ni ajout ni modification. */
  onEditingChange?: (editing: Editing) => void;
}

function BudgetSection({ section, lines, people, shares, editing, onEditingChange }: BudgetSectionProps) {
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const total = lines.reduce((sum, line) => sum + Math.round(line.amount * 100), 0) / 100;
  const known = new Set(people.map((person) => person.id));
  const groups = [
    { key: SHARED, title: section.sharedTitle, lines: lines.filter((line) => line.owner === SHARED) },
    ...people.map((person) => ({
      key: person.id,
      title: person.name,
      lines: lines.filter((line) => line.owner === person.id),
    })),
    {
      key: 'inconnu',
      title: 'Personne inconnue',
      lines: lines.filter((line) => line.owner !== SHARED && !known.has(line.owner)),
    },
  ].filter((group) => group.lines.length > 0);
  const adding = editing !== null && 'add' in editing && editing.add === section.kind;

  // Formulaire fermé : on revient au titre de la carte, pour ne pas perdre le clavier en haut de la page.
  function close() {
    onEditingChange?.(null);
    titleRef.current?.focus();
  }

  return (
    <section className="card budget-section" aria-labelledby={titleId}>
      <div className="card-head">
        <h2 id={titleId} ref={titleRef} tabIndex={-1} className="card-title">
          {section.title}
        </h2>
        {lines.length > 0 && <p className="card-sub">{formatEuroCents(total)} par mois</p>}
      </div>
      {lines.length === 0 && !adding && <p className="muted">{section.empty}</p>}
      {groups.length > 0 && (
        <div className="budget-groups">
          {groups.map((group) => (
            <div key={group.key}>
              <h3 className="group-title">{group.title}</h3>
              <ul className="budget-list">
                {sortLines(group.lines).map((line) =>
                  editing !== null && 'line' in editing && editing.line === line.id ? (
                    <li key={line.id} className="budget-item is-editing">
                      <BudgetLineForm line={line} kind={line.kind} onDone={close} />
                    </li>
                  ) : (
                    <BudgetItem
                      key={line.id}
                      line={line}
                      people={people}
                      shares={shares}
                      onEdit={onEditingChange === undefined ? undefined : () => onEditingChange({ line: line.id })}
                    />
                  ),
                )}
              </ul>
            </div>
          ))}
        </div>
      )}
      {onEditingChange !== undefined &&
        (adding ? (
          <div className="budget-item is-editing">
            <BudgetLineForm line={null} kind={section.kind} onDone={close} />
          </div>
        ) : (
          <div className="card-actions">
            <button type="button" className="btn btn-secondary" onClick={() => onEditingChange({ add: section.kind })}>
              <Icon name="plus" size={18} />
              {section.add}
            </button>
          </div>
        ))}
    </section>
  );
}

/** Les plus gros montants d'abord. */
function sortLines(lines: readonly BudgetLine[]): BudgetLine[] {
  return [...lines].sort((a, b) => b.amount - a.amount || a.label.localeCompare(b.label, 'fr'));
}

interface BudgetItemProps {
  line: BudgetLine;
  people: readonly Person[];
  shares: ReadonlyMap<string, number> | null;
  onEdit?: () => void;
}

function BudgetItem({ line, people, shares, onEdit }: BudgetItemProps) {
  const shared = line.owner === SHARED && people.length > 1;
  return (
    <li className="budget-item">
      <p className="budget-item-name">{line.label}</p>
      <div className="budget-item-side">
        <p className="budget-item-amount">{formatEuroCents(line.amount)}</p>
        {onEdit !== undefined && (
          <button type="button" className="btn btn-ghost btn-small" onClick={onEdit}>
            Modifier<span className="sr-only"> {line.label}</span>
          </button>
        )}
      </div>
      {shared && <p className="budget-item-meta">{splitText(line, people, shares)}</p>}
    </li>
  );
}

/** Règle de partage d'une ligne commune et part de chacun (ex. « Moitié-moitié : Alex 42,50 €, Sam 42,50 € »). */
function splitText(line: BudgetLine, people: readonly Person[], shares: ReadonlyMap<string, number> | null): string {
  const parts = lineShares(line, people, shares);
  const rule =
    line.split === 'income' && shares === null
      ? 'Au prorata des revenus, à parts égales en attendant'
      : splitRuleName(line.split, people.length);
  // Espaces insécables : ni « : » ni un montant ne passent seuls à la ligne.
  const amounts = people
    .map((person) => `${person.name} ${formatEuroCents(parts.get(person.id) ?? 0)}`)
    .join(', ');
  return `${rule} : ${amounts}`;
}
