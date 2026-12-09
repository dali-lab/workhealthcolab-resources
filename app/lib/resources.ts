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
