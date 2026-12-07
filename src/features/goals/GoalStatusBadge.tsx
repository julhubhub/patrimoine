import { Icon, type IconName } from '../../components/Icon';
import type { GoalStatus } from '../../domain/projection';
import { STATUS_LABELS } from './goalText';

const STATUS_ICONS: Record<GoalStatus, IconName> = {
  reached: 'check',
  'on-track': 'arrow',
  late: 'alert',
  past: 'info',
};

/** L'état d'un objectif : une pastille avec une icône et un libellé, jamais la couleur seule. */
export function GoalStatusBadge({ status }: { status: GoalStatus }) {
  return (
    <p className={`goal-status status-${status}`}>
      <Icon name={STATUS_ICONS[status]} size={16} />
      {STATUS_LABELS[status]}
    </p>
  );
}
