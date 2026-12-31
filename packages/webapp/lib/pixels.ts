import type { UserExperienceLevel } from '@dailydotdev/shared/src/lib/user';

// Meta matches on the SHA-256 of the trimmed, lowercased email. Hashing it
// here keeps a value set after init (a signup in this session) from going out
// in plain text.
export const hashEmailForMeta = async (
  email?: string,
): Promise<string | undefined> => {
  const normalized = email?.trim().toLowerCase();

  if (!normalized || !globalThis.crypto?.subtle) {
    return undefined;
  }

  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(normalized),
  );

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
};

export const EXPERIENCE_TO_SENIORITY: Record<
  keyof typeof UserExperienceLevel,
  string
> = {
  LESS_THAN_1_YEAR: 'junior',
  MORE_THAN_1_YEAR: 'junior',
  MORE_THAN_2_YEARS: 'mid',
  MORE_THAN_4_YEARS: 'mid',
  MORE_THAN_6_YEARS: 'senior',
  MORE_THAN_10_YEARS: 'senior',
  NOT_ENGINEER: 'not_engineer',
};
