// Parse untrusted JSON without coercing objects into strings or numbers.
export function requestPath(raw) {
  try {
    return decodeURIComponent((raw || '/').split('?')[0]);
  } catch {
    return null;
  }
}

export { typedName, cleanLook, num, entityId, validState } from '../client/js/checks.js';
