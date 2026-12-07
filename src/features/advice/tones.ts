// Icône de chaque ton (« À faire », « À surveiller », « Au vert »), partagée par les conseils et l'avis de Claude.
import type { IconName } from '../../components/Icon';
import type { AnalysisTone } from '../../domain/types';

export const TONE_ICONS: Record<AnalysisTone, IconName> = {
  act: 'alert',
  watch: 'info',
  good: 'check',
};
