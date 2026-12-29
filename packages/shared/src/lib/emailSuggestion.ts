// Providers people mistype most, matched by the part before ".com"
const providerNames = [
  'gmail',
  'googlemail',
  'yahoo',
  'hotmail',
  'outlook',
  'icloud',
  'protonmail',
  'yandex',
];

// Real domains that sit a letter or two away from a provider
const knownDomains = new Set([
  ...providerNames.map((name) => `${name}.com`),
  'aol.com',
  'email.com',
  'fastmail.com',
  'gmx.com',
  'hey.com',
  'live.com',
  'mac.com',
  'mail.com',
  'me.com',
  'msn.com',
  'ymail.com',
]);

// Never a real top-level domain, but often a slip of one
const topLevelDomainTypos: Record<string, string> = {
  cmo: 'com',
  comm: 'com',
  con: 'com',
  coom: 'com',
  cpm: 'com',
  ocm: 'com',
  vom: 'com',
  xom: 'com',
  nte: 'net',
  ogr: 'org',
  orgg: 'org',
};

// Real top-level domains, but a slip of ".com" when the rest is a provider
const providerTopLevelDomainSlips = ['co', 'cm', 'om'];

// Optimal string alignment distance: Levenshtein plus adjacent swaps, so
// "gmial" is one edit from "gmail"
const getEditDistance = (a: string, b: string): number => {
  const rows = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (__, j) => (i === 0 ? j : i)),
  );

  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + cost,
      );

      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
      }
    }
  }

  return rows[a.length][b.length];
};

// Short names only allow one slip, or unrelated domains would match
const getProviderName = (name: string): string | undefined =>
  providerNames.find(
    (provider) =>
      getEditDistance(name, provider) <= (provider.length < 6 ? 1 : 2),
  );

/**
 * Suggests a correction for a likely mistyped email domain, such as
 * gmial.com or yahoo.con, or returns undefined when there is nothing to fix.
 */
export const getEmailSuggestion = (email: string): string | undefined => {
  const value = email.trim();
  const atIndex = value.lastIndexOf('@');
  const domain = value.slice(atIndex + 1).toLowerCase();
  const dotIndex = domain.lastIndexOf('.');

  if (atIndex < 1 || dotIndex < 1 || knownDomains.has(domain)) {
    return undefined;
  }

  const name = domain.slice(0, dotIndex);
  const topLevelDomain = domain.slice(dotIndex + 1);
  const fixedTopLevelDomain =
    topLevelDomainTypos[topLevelDomain] ?? topLevelDomain;
  const provider =
    fixedTopLevelDomain === 'com' ||
    providerTopLevelDomainSlips.includes(topLevelDomain)
      ? getProviderName(name)
      : undefined;
  const suggestion = provider
    ? `${provider}.com`
    : `${name}.${fixedTopLevelDomain}`;

  return suggestion === domain
    ? undefined
    : `${value.slice(0, atIndex)}@${suggestion}`;
};
