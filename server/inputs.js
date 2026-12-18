// Parse untrusted JSON without coercing objects into strings or numbers.
export function requestPath(raw) {
  try {
    return decodeURIComponent((raw || '/').split('?')[0]);
  } catch {
    return null;
  }
}

export function typedName(value) {
  return typeof value === 'string'
    ? value.replace(/[^\p{L}\p{N} ]/gu, '').trim().slice(0, 12)
    : '';
}

export function cleanLook(value) {
  const look = {};
  for (const key of ['skin', 'hair', 'shirt', 'pants', 'hat']) {
    const n = value && Object.hasOwn(value, key) ? value[key] : 0;
    look[key] = Number.isFinite(n) ? Math.max(0, Math.min(15, Math.trunc(n))) : 0;
  }
  return look;
}

export const num = v => typeof v === 'number' && Number.isFinite(v);
export const entityId = v => typeof v === 'string' && /^[a-z][a-z0-9_]{0,15}$/.test(v);
const vehicleSlot = v => v === 0 || entityId(v);

export function validState(s) {
  // The original position tuple had seven fields. Newer clients append
  // speed, the passenger's ride, and a seat or a preset destination.
  if (!Array.isArray(s) || s.length < 7 || s.length > 10) return false;
  if (!s.slice(0, 5).every(num) || !vehicleSlot(s[5]) || !num(s[6])) return false;
  if (s.length > 7 && !num(s[7])) return false;
  if (s.length > 8 && !vehicleSlot(s[8])) return false;
  return s.length < 10 || num(s[9]) || (typeof s[9] === 'string' && s[9].length <= 16);
}
