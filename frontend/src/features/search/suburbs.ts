type SuburbLike = { name: string; state: string; postcode: string };

const STATE_ORDER = ["NSW", "VIC", "QLD", "WA", "SA", "TAS", "ACT", "NT"];

export const STATE_NAMES: Record<string, string> = {
  NSW: "New South Wales",
  VIC: "Victoria",
  QLD: "Queensland",
  WA: "Western Australia",
  SA: "South Australia",
  TAS: "Tasmania",
  ACT: "Australian Capital Territory",
  NT: "Northern Territory",
};

/**
 * Suburbs matching every typed word, where a word matches the suburb's name
 * (anywhere), postcode (from the start), state ("ns" for NSW) or the state's
 * full name ("wales"). So "box hill vic", "nsw 2067" and "new south wales" all work.
 */
export function filterSuburbs<T extends SuburbLike>(suburbs: T[], text: string): T[] {
  const words = text.trim().toLowerCase().split(/[\s,]+/).filter(Boolean);
  if (words.length === 0) return suburbs;
  return suburbs.filter((suburb) => {
    const name = suburb.name.toLowerCase();
    const state = suburb.state.toLowerCase();
    const stateName = (STATE_NAMES[suburb.state] ?? "").toLowerCase();
    return words.every(
      (word) => name.includes(word) || suburb.postcode.startsWith(word) || state.startsWith(word) || stateName.includes(word),
    );
  });
}

/** Suburbs grouped under their state, states in STATE_ORDER, suburbs A–Z. */
export function groupByState<T extends SuburbLike>(suburbs: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const suburb of suburbs) groups.set(suburb.state, [...(groups.get(suburb.state) ?? []), suburb]);
  const rank = (state: string) => (STATE_ORDER.includes(state) ? STATE_ORDER.indexOf(state) : STATE_ORDER.length);
  return [...groups.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([state, list]) => [state, [...list].sort((a, b) => a.name.localeCompare(b.name))]);
}
