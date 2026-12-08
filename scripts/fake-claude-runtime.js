// Fausse version des outils de la page Claude (base de données, droits et appel à Claude), pour essayer
// en local la vraie version de l'application (dist-artifact/fake-claude.html). Jamais publiée.
// Les données sont gardées dans le navigateur (localStorage, clé « fake-claude-db »).
// Options dans l'adresse : ?access=read (droit inconnu, écritures refusées comme en lecture seule),
// ?failWrites=<code> (chaque écriture échoue avec ce code, par exemple unavailable),
// ?sample=off (Claude indisponible), ?sample=garbage (réponse illisible),
// ?sampleError=<code> (l'appel à Claude échoue avec ce code, par exemple rate_limited).
// Le faux Claude répond en 2 secondes un avis fictif ; la demande reçue est lisible dans window.__fakeSampleInput.
(() => {
  const KEY = 'fake-claude-db';
  let store = {};
  try {
    store = JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    store = {};
  }
  const listeners = {};
  const meta = { fromCache: false, hasPendingWrites: false };
  const save = () => localStorage.setItem(KEY, JSON.stringify(store));
  const snapshotOf = (path) => ({
    docs: Object.entries(store[path] || {}).map(([id, body]) => ({
      id,
      exists: true,
      data: () => JSON.parse(JSON.stringify(body)),
      metadata: meta,
    })),
    metadata: meta,
  });
  const notify = (path) => (listeners[path] || new Set()).forEach((next) => next(snapshotOf(path)));
  const params = new URLSearchParams(location.search);
  const access = params.get('access');
  const failWrites = params.get('failWrites');
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  // Journal des écritures, lisible dans la console : window.__fakeLog
  window.__fakeLog = [];

  const db = {
    collection(path) {
      return {
        onSnapshot(next) {
          (listeners[path] ||= new Set()).add(next);
          setTimeout(() => next(snapshotOf(path)), 30);
          return () => listeners[path].delete(next);
        },
        doc(id) {
          return {
            async set(body) {
              window.__fakeLog.push(['set', path, id]);
              await wait(80);
              if (failWrites) throw { code: failWrites, message: 'fake failure' };
              if (access === 'read') throw { code: 'invalid_argument', message: 'fake read only' };
              (store[path] ||= {})[id] = JSON.parse(JSON.stringify(body));
              save();
              notify(path);
            },
            async delete() {
              window.__fakeLog.push(['delete', path, id]);
              await wait(80);
              if (store[path]) delete store[path][id];
              save();
              notify(path);
            },
          };
        },
      };
    },
  };
  const user = {
    async can() {
      return access === 'read' ? null : true;
    },
    // Jeton anonyme fictif de la personne qui regarde : ?viewer=u_test dans l'adresse.
    async id() {
      return params.get('viewer');
    },
  };
  const sampleMode = params.get('sample');
  const sampleError = params.get('sampleError');
  // Avis fictif : un verdict « à garder » pour chaque compte présenté dans la demande.
  const fakeAnswer = (input) => {
    const ids = [...input.matchAll(/"id": "([^"]+)"/g)].map((match) => match[1]);
    return {
      conviction: 'Conviction fictive du faux Claude : investissez chaque mois, sans attendre le bon moment.',
      summary: 'Avis fictif du faux Claude local : vos chiffres ont bien été reçus.',
      points: [{ title: 'Constat fictif', detail: 'Ce texte vient du faux Claude.', tone: 'watch' }],
      verdicts: ids.map((accountId) => ({ accountId, verdict: 'keep', reason: 'Verdict fictif.' })),
      actions: [
        { title: 'Priorité fictive', detail: 'À remplacer par le vrai Claude.', certainty: 'high', caveat: 'Risque fictif.' },
        { title: 'Seconde priorité fictive', detail: 'Sans certitude ni risque.' },
      ],
    };
  };
  const json = (input, options = {}) =>
    new Promise((resolve, reject) => {
      window.__fakeSampleInput = input;
      const timer = setTimeout(() => {
        if (sampleError) reject({ code: sampleError, message: 'fake sample failure' });
        else resolve(sampleMode === 'garbage' ? { reponse: 'sans résumé' } : fakeAnswer(input));
      }, 2000);
      options.signal?.addEventListener('abort', () => {
        clearTimeout(timer);
        reject({ code: 'cancelled', message: 'aborted' });
      });
    });
  const sample = Object.assign(
    (input, options) => json(input, options).then((value) => ({ text: JSON.stringify(value), truncated: false })),
    { json },
  );
  window.claude = {
    use: (name) =>
      wait(20).then(() =>
        name === 'db' ? db : name === 'user' ? user : name === 'sample' && sampleMode !== 'off' ? sample : null,
      ),
  };
})();
