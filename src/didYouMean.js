const COMMON_DOMAINS = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com'];

function levenshtein(a, b) {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array(b.length + 1);
  const curr = new Array(b.length + 1);

  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= b.length; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }

  return prev[b.length];
}

export function getDidYouMean(email) {
  if (!email || typeof email !== 'string') return null;
  const at = email.indexOf('@');
  if (at <= 0) return null;
  if (email.indexOf('@', at + 1) !== -1) return null;

  const localPart = email.slice(0, at).toLowerCase();
  const domain = email.slice(at + 1).toLowerCase();
  if (!domain) return null;

  let bestMatch = null;
  let bestDistance = Infinity;

  for (const knownDomain of COMMON_DOMAINS) {
    const distance = levenshtein(domain, knownDomain);
    if (distance <= 2 && distance < bestDistance) {
      bestDistance = distance;
      bestMatch = knownDomain;
    }
  }

  if (!bestMatch || bestMatch === domain) return null;
  return `${localPart}@${bestMatch}`;
}

