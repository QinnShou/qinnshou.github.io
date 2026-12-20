// Read the pre-rewrite profile only when a destination does not exist.
// A saved empty list is authoritative, including after the last cancellation.
const prefix = 'damer.arbitration.';
const previousNames = {
  bookings: 'subscriptions-v1',
  audio: 'reminder-settings-v1',
  receipt: 'last-notice-v1'
};
export const gradesKey = 'arsenal-arbitration-grades-v1';
export const key = name => prefix + name;

export function read(name, fallback) {
  try {
    const destination = name === 'grades' ? gradesKey : key(name);
    let raw = localStorage.getItem(destination);
    if (raw === null && Object.hasOwn(previousNames, name)) {
      raw = localStorage.getItem('wfspeed-arbitration-' + previousNames[name]);
      if (raw !== null) {
        const legacy = JSON.parse(raw);
        if (legacy && typeof legacy === 'object' && Array.isArray(legacy) === (name === 'bookings')) {
          try { localStorage.setItem(destination, raw); } catch { /* read-only storage */ }
        }
      }
    }
    const value = JSON.parse(raw);
    if (value && typeof value === 'object' && Array.isArray(value) === Array.isArray(fallback)) return value;
  } catch { /* Storage can be disabled in a private tab. */ }
  return fallback;
}

export function save(name, value) {
  try {
    const encoded = JSON.stringify(value);
    localStorage.setItem(key(name), encoded);
    return localStorage.getItem(key(name)) === encoded;
  } catch { return false; }
}

export const bookings = () => read('bookings', []);
export const identity = entry => entry?.nodeKey && entry.startsAt != null
  ? Number(entry.startsAt) + ':' + entry.nodeKey : entry?.id;

export function toggle(entry, now) {
  const list = bookings();
  const remaining = list.filter(old => old?.id !== entry.id && identity(old) !== entry.id);
  const adding = list.length === remaining.length;
  if (adding && entry.startsAt <= now) return 'started';
  if (adding) remaining.push(entry);
  if (!save('bookings', remaining)) return 'failed';
  if (!adding && read('receipt', {}).id === entry.id) save('receipt', {});
  return adding ? 'added' : 'removed';
}
