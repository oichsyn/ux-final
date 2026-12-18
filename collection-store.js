/* Shared by the collection gallery and future interactive exhibition. */
(() => {
  const key = 'matchbox-time-machine.collection.v1';
  const valid = id => /^(0[1-9]|[1-4][0-9])$/.test(id);
  const normalize = values => Array.isArray(values)
    ? [...new Set(values.filter(id => typeof id === 'string' && valid(id)))]
    : [];
  let memory = [];
  let storageUnavailable = false;
  function get() {
    try { if (!storageUnavailable) memory = normalize(JSON.parse(localStorage.getItem(key) || '[]')); }
    catch (_) { storageUnavailable = true; }
    return [...memory];
  }
  function set(values) {
    memory = normalize(values);
    try { if (!storageUnavailable) localStorage.setItem(key, JSON.stringify(memory)); }
    catch (_) {
      storageUnavailable = true;
    }
    window.dispatchEvent(new CustomEvent('matchbox:collection', {detail: [...memory]}));
    return [...memory];
  }
  const api = {
    get,
    has: id => get().includes(id),
    add: id => set([...get(), id]),
    remove: id => set(get().filter(value => value !== id)),
    clear: () => set([]),
    source: id => valid(id) ? 'img/' + id + '.webp' : null,
    id: src => {
      const match = String(src).match(/(?:^|\/)(\d{2})\.webp(?:[?#].*)?$/i);
      return match && valid(match[1]) ? match[1] : null;
    },
    subscribe(callback) {
      const local = e => callback(e.detail);
      const external = e => { if (e.key === key || e.key === null) callback(get()); };
      window.addEventListener('matchbox:collection', local);
      window.addEventListener('storage', external);
      return () => {
        window.removeEventListener('matchbox:collection', local);
        window.removeEventListener('storage', external);
      };
    }
  };
  window.MatchboxCollection = api;
})();
