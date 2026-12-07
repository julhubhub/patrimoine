import { useMemo, useState } from 'react';
import { SegmentedControl, type SegmentOption } from '../../components/SegmentedControl';
import { seriesForPeriod, summarize, type Period } from '../../domain/networth';
import type { Household } from '../../domain/types';
import { AccountsCard } from './AccountsCard';
import { AllocationCard } from './AllocationCard';
import { EvolutionCard } from './EvolutionCard';
import { NetWorthHero } from './NetWorthHero';
import './dashboard.css';

// Valeur du filtre « tout le foyer » (les personnes ont leur identifiant).
const HOUSEHOLD = '';

const PERIOD_OPTIONS: readonly SegmentOption<Period>[] = [
  { value: 'year', label: '1 an' },
  { value: 'all', label: 'Tout' },
];

/** Tableau de bord : patrimoine total, évolution, répartition et comptes. Le foyer a au moins un solde. */
export function Dashboard({ household }: { household: Household }) {
  const [ownerChoice, setOwnerChoice] = useState(HOUSEHOLD);
  const [period, setPeriod] = useState<Period>('year');
  const owner = ownerChoice === HOUSEHOLD ? null : ownerChoice;
  const summary = useMemo(() => summarize(household, owner), [household, owner]);

  if (summary === null) {
    // L'écran Synthèse n'affiche le tableau de bord qu'avec au moins un solde.
    return null;
  }

  const ownerOptions: SegmentOption<string>[] = [
    { value: HOUSEHOLD, label: household.people.length === 2 ? 'Nous deux' : 'Tout le foyer' },
    ...household.people.map((person) => ({ value: person.id, label: person.name })),
  ];
  const ownerName = household.people.find((person) => person.id === owner)?.name;

  return (
    <div className="dashboard">
      {/* Les filtres, sur une ligne au-dessus de tout ce qu'ils modifient. */}
      <div className="filters">
        <SegmentedControl
          legend="Personne affichée"
          options={ownerOptions}
          value={ownerChoice}
          onChange={setOwnerChoice}
        />
        <SegmentedControl legend="Période" options={PERIOD_OPTIONS} value={period} onChange={setPeriod} />
      </div>
      <NetWorthHero
        summary={summary}
        title={ownerName === undefined ? 'Patrimoine total' : `Patrimoine · ${ownerName}`}
        period={period}
        showOwners={owner === null}
      />
      <div className="dashboard-grid">
        <EvolutionCard series={seriesForPeriod(summary.series, period)} />
        <AllocationCard groups={summary.groups} availability={summary.availability} />
      </div>
      <AccountsCard
        groups={summary.groups}
        people={household.people}
        month={summary.month}
        previousMonth={summary.previousMonth}
        showOwner={owner === null}
      />
    </div>
  );
}
