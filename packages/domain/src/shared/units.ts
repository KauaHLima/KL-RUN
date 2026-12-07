export function isNonNegativeInt(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

export function calculatePaceSecPerKm(distanceM: number, durationS: number): number | null {
  if (!isNonNegativeInt(distanceM) || !isNonNegativeInt(durationS)) {
    return null;
  }
  if (distanceM === 0 || durationS === 0) {
    return null;
  }
  return Math.round((durationS * 1000) / distanceM);
}

export function formatPaceSecPerKm(paceSecPerKm: number): string {
  if (!isNonNegativeInt(paceSecPerKm) || paceSecPerKm === 0) {
    return '--:--/km';
  }
  const minutes = Math.floor(paceSecPerKm / 60);
  const seconds = paceSecPerKm % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}/km`;
}
