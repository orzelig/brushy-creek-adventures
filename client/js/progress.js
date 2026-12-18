// The scrapbook, diving gear and the treasure hunt being followed belong to this browser. Keep playing in memory
// if storage is unavailable, and never overwrite a save we couldn't read.
export function loadProgress(storage = () => localStorage) {
  const journal = Object.create(null);
  let gear = false, trail = '', canSave = true;
  try {
    gear = storage().getItem('bca_gear') === '1';
    const hunt = storage().getItem('bca_trail');
    if (typeof hunt === 'string' && /^[a-z]{1,12}$/.test(hunt)) trail = hunt;
    const raw = storage().getItem('bca_journal');
    if (raw !== null) {
      const entries = JSON.parse(raw);
      if (!entries || typeof entries !== 'object' || Array.isArray(entries)) canSave = false;
      else for (const [name, count] of Object.entries(entries)) {
        if (Number.isSafeInteger(count) && count > 0) journal[name] = count;
        else canSave = false;
      }
    }
  } catch { canSave = false; }
  function save(key, value) {
    if (!canSave) return;
    try { storage().setItem(key, value); }
    catch { canSave = false; }
  }
  return {
    journal, gear, trail,
    get canSave() { return canSave; },
    saveJournal() { save('bca_journal', JSON.stringify(journal)); },
    saveGear() { save('bca_gear', '1'); },
    saveTrail(id) { save('bca_trail', id); },
  };
}
