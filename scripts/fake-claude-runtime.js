// Fausse version des outils de la page Claude (base de données et droits), pour essayer en local
// la vraie version de l'application (dist-artifact/fake-claude.html). Jamais publiée.
// Les données sont gardées dans le navigateur (localStorage, clé « fake-claude-db »).
// Options dans l'adresse : ?access=read (droit inconnu, écritures refusées comme en lecture seule),
// ?failWrites=<code> (chaque écriture échoue avec ce code, par exemple unavailable).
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
  };
  window.claude = {
    use: (name) => wait(20).then(() => (name === 'db' ? db : name === 'user' ? user : null)),
  };
})();
