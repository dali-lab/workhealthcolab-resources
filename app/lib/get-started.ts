import { isStateCode } from "./resources";

// The "Getting started" questions (/get-started): a little about the visitor,
// then their health and work, then resources suggested from the answers.
// Nothing here is saved: the answers travel in the form from step to step.

export const OTHER_CONDITION = "Other Injury/Illness (please specify)";

export const CONDITIONS = [
  "Autoimmune Condition",
  "Cancer or Tumor",
  "Cardiovascular Condition",
  "Ehlers-Danlos Syndrome (EDS)",
  "Cognitive Condition",
  "Fibromyalgia",
  "Eye Condition",
  "Heart Attack",
  "Gastrointestinal Condition",
  "Headaches",
  "Hearing Condition",
  "Long COVID",
  "Mental Health Condition",
  "Lyme or Tick-borne Disease",
  "Musculoskeletal Condition",
  "Stroke",
  "Nerve Condition",
  "Substance Use Disorder (SUD)",
  "Neurological Condition",
  "Vertigo or Postural Orthostatic Tachycardia Syndrome (POTS)",
  "Respiratory (Lung) Condition",
  "Skin Condition",
  "Urinary or Reproductive Condition",
  "Arthritis",
  "Back or Neck Pain",
  "I don't know what my diagnosis is",
  OTHER_CONDITION,
] as const;

export const OTHER_DIFFICULTY = "other_factors";

export const DIFFICULTIES = [
  { value: "health", label: "Health Factors", description: "Symptoms, pain, fatigue, or treatment side effects." },
  { value: "individual", label: "Individual Factors", description: "Daily life demands, caregiving, or transportation." },
  { value: "employment", label: "Employment Factors", description: "Schedule, workload, accommodations, or job expectations." },
  { value: "insurance", label: "Insurance Factors", description: "Coverage, approvals, or cost concerns." },
  { value: OTHER_DIFFICULTY, label: "Other Factors", description: "Anything else making it hard to work." },
] as const;

export type Answers = {
  state: string;
  age: string;
  zip: string;
  healthDetails: string;
  conditions: string[];
  otherInjury: string;
  difficulties: string[];
  otherFactors: string;
};

export const NO_ANSWERS: Answers = {
  state: "",
  age: "",
  zip: "",
  healthDetails: "",
  conditions: [],
  otherInjury: "",
  difficulties: [],
  otherFactors: "",
};

// Local development only: the form comes filled in, so it doesn't have to be
// typed out on every visit. Never applied in a production build.
export const STARTING_ANSWERS: Answers = import.meta.env.DEV
  ? {
      ...NO_ANSWERS,
      state: "VT",
      age: "34",
      zip: "05672",
      healthDetails:
        "I work as a line cook and have had recurring lower back pain and tension headaches for about a year. Long shifts on my feet make it worse, and stress about missing work is affecting my sleep and mood.",
      conditions: ["Back or Neck Pain", "Headaches", "Mental Health Condition"],
      difficulties: ["health", "employment"],
    }
  : NO_ANSWERS;

/** The answers a form carries, whichever step it was sent from. Unknown choices are dropped. */
export function readAnswers(form: FormData): Answers {
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const conditions: readonly string[] = CONDITIONS;
  const difficulties: readonly string[] = DIFFICULTIES.map((d) => d.value);
  return {
    state: text("state"),
    age: text("age"),
    zip: text("zip"),
    healthDetails: text("healthDetails").slice(0, 4000),
    conditions: form.getAll("conditions").map(String).filter((c) => conditions.includes(c)),
    otherInjury: text("otherInjury").slice(0, 1000),
    difficulties: form.getAll("difficulties").map(String).filter((d) => difficulties.includes(d)),
    otherFactors: text("otherFactors").slice(0, 1000),
  };
}

/** What's wrong with the first step's answers, by field; empty when they're fine. */
export function checkAbout(answers: Answers) {
  const errors: { state?: string; age?: string; zip?: string } = {};
  if (!isStateCode(answers.state)) errors.state = "Choose your state.";
  const age = Number(answers.age);
  if (!answers.age) errors.age = "Enter your age.";
  else if (!Number.isInteger(age) || age < 1 || age > 120) errors.age = "Enter your age as a number, such as 42.";
  if (answers.zip && !/^\d{5}$/.test(answers.zip)) errors.zip = "A ZIP code is 5 digits, such as 05672.";
  return errors;
}

// PLACEHOLDER suggestions, until real matching is built: each answer points
// at one or more of the library's categories, and we take a few resources
// from each. The category names are the partner sheet's, as in the database.
// Only the state and the boxes ticked are used: not age, ZIP or what's typed.

const CONDITION_CATEGORIES: Record<string, string[]> = {
  "Cognitive Condition": ["Mental Health or Cognition"],
  "Mental Health Condition": ["Mental Health or Cognition"],
  "Neurological Condition": ["Mental Health or Cognition", "Physical Health"],
  "Substance Use Disorder (SUD)": ["Substance Use Disorder"],
  "Hearing Condition": ["Deaf/Hard of Hearing"],
  "Eye Condition": ["Blindness and Low Vision Services"],
};

const DIFFICULTY_CATEGORIES: Record<string, string[]> = {
  health: ["Physical Health"],
  individual: ["Caregiving", "Transportation", "Parents", "Childcare"],
  employment: ["Employment", "Legal Services"],
  insurance: ["Insurance and/or Benefits", "Physical Health"],
  other_factors: ["Community Service"],
};

// What the visitor is trying to do, for the headings on the results screen.
const GOALS: [heading: string, categories: string[]][] = [
  ["Help with work", ["Employment", "Legal Services"]],
  ["Support for your health", ["Physical Health", "Mental Health or Cognition", "Substance Use Disorder", "Deaf/Hard of Hearing", "Blindness and Low Vision Services"]],
  ["Help with costs and coverage", ["Insurance and/or Benefits"]],
  ["Help with daily life", ["Caregiving", "Transportation", "Parents", "Childcare", "Community Service"]],
];
const OTHER_GOAL = "More to explore";

const SUGGESTIONS = 6;

export type Suggestion<R> = { resource: R; /** Why it's here, in the visitor's own choices. */ reason: string };
export type SuggestionGroup<R> = { heading: string; suggestions: Suggestion<R>[] };

/** "A", "A and B", "A, B and C" */
const listed = (items: string[]) => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

/**
 * Up to six resources for these answers, under the goal each one serves.
 * What makes work difficult comes first, then the health conditions; one
 * resource from each category the answers point at, in turn, the state's own
 * before the ones for every state. With no boxes ticked, the first few of the list.
 */
export function suggestResources<R extends { category: string | null; all_states: boolean }>(answers: Answers, resources: R[]): SuggestionGroup<R>[] {
  // Category -> the choices that point at it, in the order they're asked about here.
  const chosen = new Map<string, string[]>();
  const point = (category: string, choice: string) => chosen.set(category, [...(chosen.get(category) ?? []), choice]);
  for (const { value, label } of DIFFICULTIES) {
    if (answers.difficulties.includes(value)) for (const c of DIFFICULTY_CATEGORIES[value] ?? []) point(c, label);
  }
  for (const condition of answers.conditions) for (const c of CONDITION_CATEGORIES[condition] ?? ["Physical Health"]) point(c, condition);

  const localFirst = [...resources].sort((a, b) => Number(a.all_states) - Number(b.all_states));
  const queues = [...chosen]
    .map(([category, choices]) => ({ reason: `Suggested because you chose ${listed(choices)}.`, resources: localFirst.filter((r) => r.category === category) }))
    .filter((queue) => queue.resources.length > 0);

  const picked: Suggestion<R>[] = [];
  if (queues.length === 0) {
    for (const resource of localFirst.slice(0, SUGGESTIONS)) picked.push({ resource, reason: "A general resource to explore." });
  }
  for (let round = 0; picked.length < SUGGESTIONS && queues.some((queue) => queue.resources.length > round); round++) {
    for (const queue of queues) {
      if (queue.resources[round] && picked.length < SUGGESTIONS) picked.push({ resource: queue.resources[round], reason: queue.reason });
    }
  }

  // Under goals, work first (the order of GOALS).
  const headingOf = (category: string | null) => (queues.length === 0 ? OTHER_GOAL : (GOALS.find(([, categories]) => categories.includes(category ?? ""))?.[0] ?? OTHER_GOAL));
  const groups = new Map<string, Suggestion<R>[]>([...GOALS.map(([heading]) => heading), OTHER_GOAL].map((heading) => [heading, []]));
  for (const suggestion of picked) groups.get(headingOf(suggestion.resource.category))!.push(suggestion);
  return [...groups].map(([heading, suggestions]) => ({ heading, suggestions })).filter((group) => group.suggestions.length > 0);
}
