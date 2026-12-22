export function extractClassJoinCode(raw: string): string {
  const trimmed = raw.trim();
  const match = /\/join\/([^/?#\s]+)/i.exec(trimmed);
  if (match?.[1]) {
    try {
      return decodeURIComponent(match[1]).trim().toUpperCase();
    } catch {
      return match[1].trim().toUpperCase();
    }
  }
  return trimmed.toUpperCase();
}
