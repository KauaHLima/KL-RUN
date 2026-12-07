const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseIsoDate(iso: string): { year: number; month: number; day: number } | null {
  const match = ISO_DATE_RE.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function calculateAgeYears(
  birthDateIso: string,
  referenceDateIso: string,
): number | null {
  const birth = parseIsoDate(birthDateIso);
  const ref = parseIsoDate(referenceDateIso);
  if (!birth || !ref) return null;

  let age = ref.year - birth.year;
  const beforeBirthday =
    ref.month < birth.month || (ref.month === birth.month && ref.day < birth.day);
  if (beforeBirthday) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

export type AgeCheckResult =
  | { allowed: true; age: number }
  | { allowed: false; reason: 'INVALID_BIRTH_DATE' | 'MINORS_DISABLED' };

export function evaluateAdultRegistration(
  birthDateIso: string,
  referenceDateIso: string,
  minorsEnabled: boolean,
): AgeCheckResult {
  const age = calculateAgeYears(birthDateIso, referenceDateIso);
  if (age === null) {
    return { allowed: false, reason: 'INVALID_BIRTH_DATE' };
  }
  if (!minorsEnabled && age < 18) {
    return { allowed: false, reason: 'MINORS_DISABLED' };
  }
  return { allowed: true, age };
}
