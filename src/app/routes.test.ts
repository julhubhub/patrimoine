import { describe, expect, it } from 'vitest';
import { parseRoute, routeHref } from './routes';

describe('parseRoute', () => {
  it('reconnaît chaque écran', () => {
    expect(parseRoute('#/budget')).toEqual({ page: 'budget', param: null });
    expect(parseRoute('#/bilan/2026-11')).toEqual({ page: 'bilan', param: '2026-11' });
    expect(parseRoute('#reglages')).toEqual({ page: 'reglages', param: null });
  });

  it('mène à la synthèse pour une adresse vide ou inconnue', () => {
    expect(parseRoute('')).toEqual({ page: 'synthese', param: null });
    expect(parseRoute('#/')).toEqual({ page: 'synthese', param: null });
    expect(parseRoute('#/inconnu')).toEqual({ page: 'synthese', param: null });
  });
});

describe('routeHref', () => {
  it('construit des liens que parseRoute relit', () => {
    expect(routeHref('synthese')).toBe('#/');
    expect(routeHref('bilan', '2026-11')).toBe('#/bilan/2026-11');
    expect(parseRoute(routeHref('objectifs'))).toEqual({ page: 'objectifs', param: null });
    expect(routeHref('bilan', '2026-11', 'p2')).toBe('#/bilan/2026-11/p2');
    expect(parseRoute(routeHref('bilan', '2026-11', 'p2'))).toEqual({ page: 'bilan', param: '2026-11', sub: 'p2' });
    expect(parseRoute('#/patrimoine')).toEqual({ page: 'patrimoine', param: null });
  });
});
