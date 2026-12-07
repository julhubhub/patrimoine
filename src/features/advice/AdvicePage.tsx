// Écran « Conseils » : les conseils calculés par des règles simples à partir de vos chiffres.
// En haut, l'avis de Claude (AnalysisSection), qui reçoit ces conseils pour les compléter.
import { useMemo } from 'react';
import { useApp } from '../../app/AppContext';
import { routeHref } from '../../app/routes';
import { PageHead } from '../../components/forms';
import { Icon } from '../../components/Icon';
import { EmptyState } from '../../components/States';
import { adviceReport } from '../../domain/advice';
import { formatMonthLong } from '../../domain/month';
import { DEFAULT_PROFILE, type AnalysisTone } from '../../domain/types';
import { adviceCard, missingCard, ruleExplanations, TONE_LABELS, type AdviceCard } from './adviceText';
import { AnalysisSection } from './AnalysisSection';
import { TONE_ICONS } from './tones';
import './advice.css';

const TONES: readonly AnalysisTone[] = ['act', 'watch', 'good'];

export function AdvicePage() {
  const { data, today } = useApp();
  const report = useMemo(() => adviceReport(data, today), [data, today]);
  const people = data.settings?.people ?? [];
  const cards = report.findings.map((finding) => adviceCard(finding, people));
  const missing = report.missing.map(missingCard);
  const intro =
    report.month === null
      ? 'Des repères calculés à partir de vos soldes, de votre budget et de vos objectifs. Ils sont pédagogiques et ne remplacent pas un conseiller.'
      : `D’après le bilan de fin ${formatMonthLong(report.month)}, votre budget et vos objectifs, recalculés en direct. Des repères pédagogiques : ils ne remplacent pas un conseiller.`;

  return (
    <div className="stack">
      <PageHead title="Conseils" intro={intro} />
      <AnalysisSection month={report.month} findings={cards} />
      {cards.length === 0 ? (
        <EmptyState title="Pas encore de conseils">
          Les conseils s’appuient sur vos soldes, votre budget et vos objectifs : complétez d’abord les points ci-dessous.
        </EmptyState>
      ) : (
        <>
          <ToneCounts cards={cards} />
          <ul className="advice-list">
            {cards.map((card) => (
              <li key={card.key}>
                <AdviceItem card={card} />
              </li>
            ))}
          </ul>
        </>
      )}
      {missing.length > 0 && (
        <section className="card" aria-labelledby="advice-missing-title">
          <h2 id="advice-missing-title" className="card-title">
            Pour des conseils plus complets
          </h2>
          <ul className="advice-missing">
            {missing.map((item) => (
              <li key={item.key}>
                <span>{item.text}</span>
                <a className="btn btn-secondary btn-small" href={routeHref(item.link.page)}>
                  {item.link.label}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <details className="card advice-rules">
        <summary>Comment ces conseils sont calculés</summary>
        <ul>
          {ruleExplanations(data.settings?.profile ?? DEFAULT_PROFILE).map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}

/** « 1 à faire · 2 à surveiller · 3 au vert ». */
function ToneCounts({ cards }: { cards: readonly AdviceCard[] }) {
  return (
    <ul className="advice-counts" aria-label="Résumé des conseils">
      {TONES.map((tone) => {
        const count = cards.filter((card) => card.tone === tone).length;
        return count === 0 ? null : (
          <li key={tone} className={`advice-tone tone-${tone}`}>
            <Icon name={TONE_ICONS[tone]} size={16} />
            {count} {TONE_LABELS[tone].toLowerCase()}
          </li>
        );
      })}
    </ul>
  );
}

function AdviceItem({ card }: { card: AdviceCard }) {
  return (
    <article className="card advice-card">
      {/* Le ton est lu dans le titre par les lecteurs d'écran : la pastille visible leur est masquée. */}
      <p className={`advice-tone tone-${card.tone}`} aria-hidden="true">
        <Icon name={TONE_ICONS[card.tone]} size={16} />
        {TONE_LABELS[card.tone]}
      </p>
      <h2 className="advice-title">
        <span className="sr-only">{TONE_LABELS[card.tone]} : </span>
        {card.title}
      </h2>
      <p>{card.facts}</p>
      {card.action !== null && (
        <p className="advice-action">
          <strong>Piste :</strong> {card.action}
        </p>
      )}
      {/* L'explication est repliée : la page reste courte à relire chaque mois. */}
      <details className="advice-why">
        <summary>Pourquoi ?</summary>
        <p className="muted">{card.why}</p>
      </details>
      {card.link !== null && (
        <div>
          <a className="btn btn-secondary btn-small" href={routeHref(card.link.page)}>
            {card.link.label}
          </a>
        </div>
      )}
    </article>
  );
}
