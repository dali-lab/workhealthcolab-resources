// The partner sheet's Resource Type dropdown, in its order. The same list as
// the hub's app/lib/resources.ts: keep the two in step.
export const RESOURCE_TYPES = ["Town", "County", "State", "National", "Regional"] as const;

// US states by postal code, A to Z by name. The same list as the hub's
// app/lib/resources.ts (there the codes are the UsState enum): keep them in step.
export const US_STATES = [
  ["AL", "Alabama"],
  ["AK", "Alaska"],
  ["AZ", "Arizona"],
  ["AR", "Arkansas"],
  ["CA", "California"],
  ["CO", "Colorado"],
  ["CT", "Connecticut"],
  ["DE", "Delaware"],
  ["FL", "Florida"],
  ["GA", "Georgia"],
  ["HI", "Hawaii"],
  ["ID", "Idaho"],
  ["IL", "Illinois"],
  ["IN", "Indiana"],
  ["IA", "Iowa"],
  ["KS", "Kansas"],
  ["KY", "Kentucky"],
  ["LA", "Louisiana"],
  ["ME", "Maine"],
  ["MD", "Maryland"],
  ["MA", "Massachusetts"],
  ["MI", "Michigan"],
  ["MN", "Minnesota"],
  ["MS", "Mississippi"],
  ["MO", "Missouri"],
  ["MT", "Montana"],
  ["NE", "Nebraska"],
  ["NV", "Nevada"],
  ["NH", "New Hampshire"],
  ["NJ", "New Jersey"],
  ["NM", "New Mexico"],
  ["NY", "New York"],
  ["NC", "North Carolina"],
  ["ND", "North Dakota"],
  ["OH", "Ohio"],
  ["OK", "Oklahoma"],
  ["OR", "Oregon"],
  ["PA", "Pennsylvania"],
  ["RI", "Rhode Island"],
  ["SC", "South Carolina"],
  ["SD", "South Dakota"],
  ["TN", "Tennessee"],
  ["TX", "Texas"],
  ["UT", "Utah"],
  ["VT", "Vermont"],
  ["VA", "Virginia"],
  ["WA", "Washington"],
  ["WV", "West Virginia"],
  ["WI", "Wisconsin"],
  ["WY", "Wyoming"],
] as const;
export type UsStateCode = (typeof US_STATES)[number][0];
export const STATE_NAMES: Record<string, string> = Object.fromEntries(US_STATES);
export const isStateCode = (value: string): value is UsStateCode => value in STATE_NAMES;

/** "All states", "Iowa", or "Iowa, Vermont +3". */
export function statesLabel(resource: { all_states: boolean; states: readonly string[] }, max = 2) {
  if (resource.all_states) return "All states";
  const names = resource.states.map((code) => STATE_NAMES[code] ?? code).sort((a, b) => a.localeCompare(b));
  if (names.length <= max) return names.join(", ");
  return `${names.slice(0, max).join(", ")} +${names.length - max}`;
}

/**
 * The number to offer as a "Call" button, from contact text people typed
 * freely: the first full US number ("P: (800) 479-6151"), or a three-digit
 * line such as 988 or 211. Null when there's nothing safe to dial.
 */
export function phoneIn(contact: string | null): { label: string; href: string } | null {
  if (!contact) return null;
  const full = contact.match(/(?:\+?1[\s.-]?)?\(?(\d{3})\)?[\s.-]?(\d{3})[\s.-](\d{4})(?!\d)/);
  if (full) return { label: `(${full[1]}) ${full[2]}-${full[3]}`, href: `tel:+1${full[1]}${full[2]}${full[3]}` };
  const short = contact.match(/(?<![\d-])(988|211|911)(?![\d-])/);
  return short ? { label: short[1], href: `tel:${short[1]}` } : null;
}

/** How many full US phone numbers the contact text holds: with several, none is "the" number to call. */
export function phoneCount(contact: string | null) {
  return contact?.match(/\(?\d{3}\)?[\s.-]?\d{3}[\s.-]\d{4}(?!\d)/g)?.length ?? 0;
}
