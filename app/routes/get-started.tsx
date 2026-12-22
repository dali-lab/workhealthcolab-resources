import { ArrowUpRight, Check, ChevronDown, Phone } from "lucide-react";
import { Form, Link, data, redirect } from "react-router";
import { Carry, SiteFooter, TopBar } from "~/components/library";
import {
  CONDITIONS,
  DIFFICULTIES,
  OTHER_CONDITION,
  OTHER_DIFFICULTY,
  STARTING_ANSWERS,
  checkAbout,
  readAnswers,
  suggestResources,
  type Answers,
  type SuggestionGroup,
} from "~/lib/get-started";
import { STATE_NAMES, US_STATES, isStateCode, phoneCount, phoneIn } from "~/lib/resources";
import { listResources, type Resource } from "~/services/resources.server";
import type { Route } from "./+types/get-started";

// "Getting started": a little about the visitor (state, age, ZIP), then their
// health and work, then resources suggested from what they said.
//
// Every step is a plain form sent to this page, and each one carries the
// answers so far in hidden fields. So nothing is saved anywhere, nothing
// personal ends up in the address bar, and it all works without JavaScript.

type Errors = ReturnType<typeof checkAbout>;
type Screen =
  | { step: "about"; answers: Answers; errors: Errors }
  | { step: "health"; answers: Answers }
  | { step: "results"; answers: Answers; groups: SuggestionGroup<Resource>[]; unavailable: boolean; email?: Emailed };

/** How the "email me this list" request went: sent to an address, or what was wrong with it. */
type Emailed = { sentTo: string } | { error: string; typed: string };

export function meta() {
  return [
    { title: "Getting started · Work Health CoLab" },
    { name: "description", content: "Answer a few questions and we'll suggest resources for staying at work, or getting back to it." },
  ];
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const answers = readAnswers(form);
  const sentFrom = form.get("step");
  const back = form.get("go") === "back";

  // "Just want to browse?" on the landing page: on to the state's library, taking only the state.
  if (form.get("go") === "browse") {
    if (isStateCode(answers.state)) return redirect(`/?state=${answers.state}`);
    return data<Screen>({ step: "about", answers, errors: { state: "Choose your state." } }, { status: 400 });
  }

  // The first step's answers are checked every time: the later steps rely on them.
  const errors = checkAbout(answers);
  if (Object.keys(errors).length > 0) return data<Screen>({ step: "about", answers, errors }, { status: 400 });

  if (sentFrom === "health" && back) return data<Screen>({ step: "about", answers, errors: {} });
  if (sentFrom === "about" || (sentFrom === "results" && back)) return data<Screen>({ step: "health", answers });

  // "Email me this list", from the results.
  // PLACEHOLDER: nothing is sent yet, and the address isn't kept or logged.
  // The screen only says it was, until real sending is built.
  let email: Emailed | undefined;
  if (sentFrom === "results" && form.get("go") === "email") {
    const typed = String(form.get("email") ?? "").trim().slice(0, 254);
    email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(typed) ? { sentTo: typed } : { error: typed ? "That doesn't look like an email address. Check it and try again." : "Enter your email address.", typed };
  }

  try {
    const resources = await listResources(isStateCode(answers.state) ? answers.state : null);
    return data<Screen>({ step: "results", answers, groups: suggestResources(answers, resources), unavailable: false, email }, { status: email && "error" in email ? 400 : 200 });
  } catch (error) {
    console.error("[get-started] couldn't read the library", error);
    return data<Screen>({ step: "results", answers, groups: [], unavailable: true }, { status: 503 });
  }
}

export default function GetStarted({ actionData }: Route.ComponentProps) {
  const screen: Screen = actionData ?? { step: "about", answers: STARTING_ANSWERS, errors: {} };
  const stateName = STATE_NAMES[screen.answers.state];

  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-brand text-white">
        <div className="mx-auto max-w-[1280px] px-6">
          <TopBar />
          <div className="pt-5 pb-7">
            <p className="mb-1.5 text-[13px] font-bold tracking-wider text-brand-soft uppercase">
              {screen.step === "results" ? "Your suggestions" : `Getting started · Step ${screen.step === "about" ? 1 : 2} of 2`}
            </p>
            <h1 className="text-[32px] leading-[1.1] font-semibold tracking-tight sm:text-[40px]">
              {screen.step === "about" ? "About you" : screen.step === "health" ? "Your health and work" : "Resources that may help"}
            </h1>
            <p className="mt-2 max-w-[640px] text-[17px] leading-relaxed text-brand-soft">
              {screen.step === "results"
                ? "A few places to start. You don't need to contact them all."
                : "We use your answers to suggest resources. They aren't saved."}
            </p>
          </div>
        </div>
      </header>

      <main className={`mx-auto w-full px-6 pt-7 pb-[72px] ${screen.step === "results" ? "max-w-[1280px]" : "max-w-[860px]"}`}>
        {/* A new form for each step, so its fields start from that step's answers. */}
        {screen.step === "about" && <About key="about" answers={screen.answers} errors={screen.errors} />}
        {screen.step === "health" && <Health key="health" answers={screen.answers} />}
        {screen.step === "results" && <Results key="results" {...screen} />}
      </main>

      <SiteFooter />
    </div>
  );
}

const CARD = "flex flex-col gap-6 rounded-2xl border border-line bg-white p-6";
const LABEL = "text-[17px] font-semibold";
const CHECKBOX = "mt-[3px] size-[18px] shrink-0 accent-brand";

function About({ answers, errors }: { answers: Answers; errors: Errors }) {
  return (
    <Form method="post" className={CARD}>
      <input type="hidden" name="step" value="about" />
      <Carry answers={answers} names={["healthDetails", "conditions", "otherInjury", "difficulties", "otherFactors"]} />

      <Field id="state" label="Which state do you live in?" error={errors.state}>
        <div className="relative max-w-[360px]">
          <select
            id="state"
            name="state"
            required
            defaultValue={answers.state}
            aria-invalid={errors.state ? "true" : undefined}
            aria-describedby={errors.state ? "state-error" : undefined}
            className="input h-12 appearance-none pr-11"
          >
            <option value="">Choose your state</option>
            {US_STATES.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
          <ChevronDown size={20} strokeWidth={2.2} aria-hidden className="pointer-events-none absolute top-[14px] right-4 text-brand" />
        </div>
      </Field>

      <Field id="age" label="How old are you?" error={errors.age}>
        <input
          id="age"
          name="age"
          type="number"
          inputMode="numeric"
          min={1}
          max={120}
          required
          defaultValue={answers.age}
          aria-invalid={errors.age ? "true" : undefined}
          aria-describedby={errors.age ? "age-error" : undefined}
          className="input h-12 max-w-[160px]"
        />
      </Field>

      <Field id="zip" label="ZIP code" optional error={errors.zip}>
        <input
          id="zip"
          name="zip"
          inputMode="numeric"
          pattern="[0-9]{5}"
          maxLength={5}
          title="5 digits"
          autoComplete="postal-code"
          defaultValue={answers.zip}
          aria-invalid={errors.zip ? "true" : undefined}
          aria-describedby={errors.zip ? "zip-error" : undefined}
          className="input h-12 max-w-[160px]"
        />
      </Field>

      <div className="flex justify-end border-t border-line pt-5">
        <button type="submit" className="button-primary min-h-12 px-7 text-[16px]">
          Next
        </button>
      </div>
    </Form>
  );
}

function Health({ answers }: { answers: Answers }) {
  return (
    <Form method="post" className={CARD}>
      <input type="hidden" name="step" value="health" />
      <Carry answers={answers} names={["state", "age", "zip"]} />

      <div className="flex flex-col gap-2">
        <label htmlFor="healthDetails" className={LABEL}>
          Please provide the details of your current work and health circumstances
        </label>
        <textarea id="healthDetails" name="healthDetails" rows={6} maxLength={4000} defaultValue={answers.healthDetails} className="input h-auto py-3 leading-relaxed" />
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className={`${LABEL} mb-3`}>Please choose which best describe(s) your work-limiting health condition:</legend>
        <div className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
          {CONDITIONS.map((condition) => (
            <div key={condition} className="group flex flex-col gap-2">
              <label className="flex items-start gap-2.5 text-[16px]">
                <input type="checkbox" name="conditions" value={condition} defaultChecked={answers.conditions.includes(condition)} className={CHECKBOX} />
                {condition}
              </label>
              {condition === OTHER_CONDITION && (
                // Shown once its box is ticked.
                <textarea
                  name="otherInjury"
                  rows={3}
                  maxLength={1000}
                  defaultValue={answers.otherInjury}
                  placeholder="Additional comments"
                  aria-label="Other injury or illness"
                  className="input hidden h-auto py-2.5 group-has-[:checked]:block"
                />
              )}
            </div>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className={`${LABEL} mb-3`}>Please let us know what's making it difficult for you to work:</legend>
        {DIFFICULTIES.map((difficulty) => (
          <div key={difficulty.value} className="group flex flex-col gap-2">
            <label className="flex items-start gap-2.5">
              <input
                type="checkbox"
                name="difficulties"
                value={difficulty.value}
                defaultChecked={answers.difficulties.includes(difficulty.value)}
                className={CHECKBOX}
              />
              <span className="flex flex-col">
                <span className="text-[16px] font-semibold">{difficulty.label}</span>
                <span className="text-[15px] text-ink-muted">{difficulty.description}</span>
              </span>
            </label>
            {difficulty.value === OTHER_DIFFICULTY && (
              <textarea
                name="otherFactors"
                rows={3}
                maxLength={1000}
                defaultValue={answers.otherFactors}
                placeholder="Additional comments"
                aria-label="Other factors"
                className="input hidden h-auto py-2.5 group-has-[:checked]:block"
              />
            )}
          </div>
        ))}
      </fieldset>

      <div className="flex flex-wrap justify-between gap-3 border-t border-line pt-5">
        <button type="submit" name="go" value="back" formNoValidate className="button-secondary min-h-12 px-7 text-[16px]">
          Back
        </button>
        <button type="submit" className="button-primary min-h-12 px-7 text-[16px]">
          Next
        </button>
      </div>
    </Form>
  );
}

/**
 * The suggestions: one column to read down, under what each group helps with.
 * Each resource says why it's here and offers one thing to do; the rest opens
 * on request (a <details>, so it needs no JavaScript).
 */
function Results({ answers, groups, unavailable, email }: { answers: Answers; groups: SuggestionGroup<Resource>[]; unavailable: boolean; email?: Emailed }) {
  const stateName = STATE_NAMES[answers.state];
  const count = groups.reduce((sum, group) => sum + group.suggestions.length, 0);
  // The boxes ticked, by the names on the form. What was typed isn't repeated here.
  const topics = [...DIFFICULTIES.filter((d) => answers.difficulties.includes(d.value)).map((d) => d.label), ...answers.conditions];

  return (
    <div className="flex flex-col gap-7">
      <Form method="post" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-brand-soft p-5 sm:px-6">
        <input type="hidden" name="step" value="results" />
        <Carry answers={answers} names={["state", "age", "zip", "healthDetails", "conditions", "otherInjury", "difficulties", "otherFactors"]} />
        <div className="min-w-0 flex-[1_1_320px]">
          <p className="text-[16px] font-semibold">
            Suggestions use your state{topics.length > 0 ? " and the topics you chose" : ""}. Your answers weren't saved.
          </p>
          <p className="mt-1 text-[15px] leading-relaxed text-ink-soft">{[stateName, ...topics].filter(Boolean).join(" · ")}</p>
        </div>
        <button type="submit" name="go" value="back" className="button-secondary">
          Change my answers
        </button>
      </Form>

      {unavailable ? (
        <Message title="The library can't be loaded right now" text="Please try again in a few minutes." />
      ) : count === 0 ? (
        <Message title="No suggestions yet" text="Resources will be listed here as our team approves them." />
      ) : (
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="flex min-w-0 flex-col gap-8">
            {groups.map((group) => (
              <section key={group.heading} aria-labelledby={idOf(group.heading)} className="flex flex-col gap-3">
                <h2 id={idOf(group.heading)} className="text-[22px] font-semibold tracking-tight">
                  {group.heading}
                </h2>
                <ul className="flex flex-col gap-3">
                  {group.suggestions.map(({ resource, reason }) => (
                    <Suggested key={resource.id} resource={resource} reason={reason} stateName={stateName} />
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <aside aria-label="What next" className="flex flex-col gap-4 lg:sticky lg:top-6">
            <EmailList answers={answers} email={email} />
            <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5">
              <h2 className="text-[18px] font-semibold">Not sure where to start?</h2>
              <p className="text-[15px] leading-relaxed text-ink-soft">Pick the one that fits your biggest worry today. You can come back for the others.</p>
              <Link to={`/?state=${answers.state}`} className="button-secondary whitespace-normal py-2 text-center">
                {stateName ? `See all resources for ${stateName}` : "See all resources"}
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

/** "Email me this list": an address and a button, then a note that it's on its way. */
function EmailList({ answers, email }: { answers: Answers; email?: Emailed }) {
  const error = email && "error" in email ? email : null;
  return (
    <Form method="post" className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5">
      <input type="hidden" name="step" value="results" />
      <Carry answers={answers} names={["state", "age", "zip", "healthDetails", "conditions", "otherInjury", "difficulties", "otherFactors"]} />
      <h2 className="text-[18px] font-semibold">Email me this list</h2>
      {email && "sentTo" in email ? (
        <p role="status" className="flex items-start gap-2 rounded-lg bg-brand-soft p-3 text-[15px] leading-relaxed [overflow-wrap:anywhere]">
          <Check size={18} strokeWidth={2.4} aria-hidden className="mt-0.5 shrink-0 text-brand" />
          <span>
            Sent to <strong className="font-semibold">{email.sentTo}</strong>. It can take a few minutes to arrive.
          </span>
        </p>
      ) : (
        <p className="text-[15px] leading-relaxed text-ink-soft">Keep these suggestions to come back to. We only use your address to send this one email.</p>
      )}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className="text-[15px] font-semibold">
          {email && "sentTo" in email ? "Send to another address" : "Email address"}
        </label>
        <input
          id="email"
          // Emptied once a list has been sent, ready for another address.
          key={email && "sentTo" in email ? email.sentTo : "first"}
          name="email"
          type="email"
          required
          autoComplete="email"
          defaultValue={error?.typed ?? ""}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error ? "email-error" : undefined}
          className="input"
        />
        {error && (
          <p id="email-error" className="text-[15px] font-semibold text-danger">
            {error.error}
          </p>
        )}
      </div>
      <button type="submit" name="go" value="email" className="button-primary">
        Send my list
      </button>
    </Form>
  );
}

const idOf = (heading: string) => `group-${heading.toLowerCase().replace(/[^a-z]+/g, "-")}`;

/** One suggested resource: what it is, why it's here, one thing to do, and the rest on request. */
function Suggested({ resource, reason, stateName }: { resource: Resource; reason: string; stateName?: string }) {
  // The description's first sentence is the summary; the rest waits under "Details".
  const description = resource.description?.trim() ?? "";
  const summary = description.match(/^.*?[.!?](?=\s|$)/s)?.[0] ?? description;
  const rest = description.slice(summary.length).trim();
  // A "Call" button only when there's one number: with several, none is the one to ring.
  const phone = phoneCount(resource.contact) === 1 ? phoneIn(resource.contact) : null;

  return (
    <li className="flex min-w-0 flex-col gap-2.5 rounded-2xl border border-line bg-white p-5 sm:p-6">
      <h3 className="text-[19px] leading-snug font-semibold">{resource.title}</h3>
      {summary && <p className="max-w-[80ch] text-[16px] leading-relaxed">{summary}</p>}
      <p className="text-[15px] leading-relaxed text-ink-soft">{reason}</p>
      <p className="text-[14px] font-semibold text-ink-muted">
        {resource.all_states ? "Available in every state" : stateName ? `Serves ${stateName}` : null}
        {resource.category ? ` · ${resource.category}` : ""}
      </p>

      {(resource.url || phone) && (
        <div className="mt-1 flex flex-wrap gap-2.5">
          {resource.url ? (
            <a href={resource.url} target="_blank" rel="noreferrer noopener" className="button-primary whitespace-normal py-2">
              Visit {resource.host}
              <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden className="shrink-0" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          ) : (
            phone && (
              <a href={phone.href} className="button-secondary border-brand text-brand">
                <Phone size={16} strokeWidth={2.2} aria-hidden />
                Call {phone.label}
              </a>
            )
          )}
        </div>
      )}

      {(rest || resource.contact) && (
        <details className="mt-1 border-t border-line pt-3">
          <summary className="flex min-h-11 cursor-pointer items-center rounded-lg text-[15px] font-semibold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand">
            <span className="mr-2 inline-block transition-transform [details[open]_&]:rotate-90" aria-hidden>
              ›
            </span>
            Details and contact options<span className="sr-only">: {resource.title}</span>
          </summary>
          <div className="flex flex-col gap-3 pt-2 pb-1 [overflow-wrap:anywhere]">
            {rest && <p className="max-w-[80ch] text-[16px] leading-relaxed">{rest}</p>}
            {resource.contact && (
              // As the organization gave it: often several numbers, an email or an address.
              <div>
                <p className="text-[14px] font-bold tracking-wide text-ink-muted uppercase">Contact</p>
                <p className="mt-1 max-w-[65ch] text-[15px] leading-relaxed whitespace-pre-line text-ink-soft">{resource.contact}</p>
              </div>
            )}
          </div>
        </details>
      )}
    </li>
  );
}

function Field({ id, label, optional, error, children }: { id: string; label: string; optional?: boolean; error?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={LABEL}>
        {label} {optional && <span className="font-medium text-ink-muted">(optional)</span>}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-[15px] font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-white px-6 py-12 text-center">
      <p className="text-[20px] font-semibold">{title}</p>
      <p className="text-[16px] text-ink-muted">{text}</p>
    </div>
  );
}
