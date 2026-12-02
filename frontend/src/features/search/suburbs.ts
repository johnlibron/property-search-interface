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

/** Suburbs whose name contains the text, or whose postcode or state starts with it. */
export function filterSuburbs<T extends SuburbLike>(suburbs: T[], text: string): T[] {
  const query = text.trim().toLowerCase();
  if (query === "") return suburbs;
  return suburbs.filter(
    (suburb) =>
      suburb.name.toLowerCase().includes(query) ||
      suburb.postcode.startsWith(query) ||
      suburb.state.toLowerCase() === query,
  );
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
