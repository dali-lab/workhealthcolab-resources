import { ArrowUpRight, ChevronDown, Phone, Search } from "lucide-react";
import { Form, Link, data, useNavigation, useSubmit } from "react-router";
import { STATE_NAMES, US_STATES, isStateCode, phoneIn } from "~/lib/resources";
import { categoriesOf, listResources, searchResources, statesInUse, tagsOf, type Resource } from "~/services/resources.server";
import type { Route } from "./+types/_index";

// The resource library: every resource Work Health CoLab has approved.
// Resources are listed by state, so the visitor first says where they live
// (?state=VT, remembered in a cookie), then sees that state's resources and
// the ones for every state, with search and category filters. The list comes
// ready from the server and every control is a plain form or link, so the
// page works before, or without, JavaScript.

const CONTACT_EMAIL = "info@workhealthcolab.com";
const STATE_COOKIE = "state";

export function meta({ loaderData: loaded }: Route.MetaArgs) {
  const where = loaded?.state ? STATE_NAMES[loaded.state] : null;
  return [
    { title: where ? `Help in ${where} · Work Health CoLab` : "Resource library · Work Health CoLab" },
    {
      name: "description",
      content: "Services and information for staying at work, or getting back to it, reviewed by Work Health CoLab.",
    },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  const params = new URL(request.url).searchParams;
  const q = params.get("q")?.trim() ?? "";
  try {
    // Until any resource names a state there's nothing to pick, and everything shows.
    const states = await statesInUse();
    const picked = params.get("state") ?? "";
    const state = isStateCode(picked) && states.includes(picked) ? picked : null;
    if (states.length > 0 && !state) {
      const last = request.headers.get("Cookie")?.match(/(?:^|;\s*)state=([A-Z]{2})/)?.[1] ?? "";
      return { ...EMPTY, q, states, lastState: isStateCode(last) && states.includes(last) ? last : null };
    }
    const all = await listResources(state);
    const categories = categoriesOf(all);
    const tags = tagsOf(all);
    // A category or tag that's since been renamed or removed filters nothing.
    const category = categories.some((c) => c.name === params.get("category")) ? params.get("category") : null;
    const tag = tags.some((t) => t.name === params.get("tag")) ? params.get("tag") : null;
    const resources = searchResources(all, q, category, tag);
    return data(
      { ...EMPTY, q, state, states, category, tag, categories, tags, total: all.length, resources },
      // Remembered for a year, so the next visit can offer it.
      state ? { headers: { "Set-Cookie": `${STATE_COOKIE}=${state}; Path=/; Max-Age=31536000; SameSite=Lax` } } : undefined,
    );
  } catch (error) {
    console.error("[resources] couldn't read the library", error);
    return data({ ...EMPTY, q, unavailable: true }, { status: 503 });
  }
}

const EMPTY = {
  state: null as string | null,
  lastState: null as string | null,
  states: [] as string[],
  category: null as string | null,
  tag: null as string | null,
  categories: [] as { name: string; count: number }[],
  tags: [] as { name: string; count: number }[],
  total: 0,
  resources: [] as Resource[],
  unavailable: false,
};

export default function Library({ loaderData }: Route.ComponentProps) {
  const { states, state, unavailable } = loaderData;
  const choosing = !unavailable && states.length > 0 && !state;
  return (
    <div className="flex min-h-screen flex-col">
      <CrisisLine />
      {choosing ? <ChooseState states={states} lastState={loaderData.lastState} /> : <Results {...loaderData} />}
      <footer className="mt-auto bg-ink text-white">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-6 py-9">
          <div>
            <p className="text-[17px] font-semibold">Know a resource that should be here?</p>
            <p className="mt-1 text-[15px] leading-relaxed text-line-strong">
              Tell your coach, or write to us. Links go to other organizations' websites.
            </p>
          </div>
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="inline-flex min-h-11 items-center rounded-lg bg-white px-[18px] text-[15px] font-semibold text-brand hover:bg-brand-soft"
          >
            {CONTACT_EMAIL}
          </a>
        </div>
      </footer>
    </div>
  );
}

/** On every page, above everything: someone in crisis shouldn't have to search. */
function CrisisLine() {
  const number = "font-bold text-white underline underline-offset-2";
  return (
    <aside aria-label="Crisis help" className="bg-ink text-white">
      <p className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-4 gap-y-1 px-6 py-2.5 text-[15px]">
        <strong className="font-bold">In crisis?</strong>
        <span>
          Call or text{" "}
          <a href="tel:988" className={number}>
            988
          </a>
          , any time. Veterans: call 988, then press 1.
        </span>
        <span className="text-line-strong">
          In an emergency, call{" "}
          <a href="tel:911" className={number}>
            911
          </a>
          .
        </span>
      </p>
    </aside>
  );
}

function TopBar() {
  return (
    <div className="flex min-h-[68px] flex-wrap items-center justify-between gap-3">
      <Link to="/" className="flex min-h-11 items-center gap-2.5">
        <img src="/colab-logo.png" alt="" className="size-[34px] rounded-[9px] bg-white" />
        <span className="text-[17px] font-semibold">Work Health CoLab</span>
      </Link>
      <a
        href="https://workhealthcolab.com"
        className="flex min-h-11 items-center rounded-lg border border-brand-200 px-4 text-[15px] font-semibold hover:bg-brand-mid"
      >
        About CoLab
      </a>
    </div>
  );
}

/** The first screen: one question, then the whole list for people who'd rather scan it. */
function ChooseState({ states, lastState }: { states: string[]; lastState: string | null }) {
  const options = US_STATES.filter(([code]) => states.includes(code));
  // A to Z, under each first letter.
  const byLetter = new Map<string, (typeof options)[number][]>();
  for (const option of options) byLetter.set(option[1][0]!, [...(byLetter.get(option[1][0]!) ?? []), option]);

  return (
    <>
      <header className="relative overflow-hidden bg-brand text-white">
        <Decoration />
        <div className="relative mx-auto max-w-[1280px] px-6">
          <TopBar />
          <div className="flex max-w-[700px] flex-col gap-4 pt-9 pb-12">
            <p className="self-start rounded-full bg-brand-mid px-3 py-1.5 text-[13px] font-bold tracking-wider text-brand-soft uppercase">
              Resource library
            </p>
            <h1 className="text-[36px] leading-[1.08] font-semibold tracking-tight sm:text-[48px]">
              Help for staying at work, or getting back to it
            </h1>
            <p className="max-w-[580px] text-[18px] leading-relaxed text-brand-soft">
              Services and information our coaches recommend. Every one is checked by Work Health CoLab before it's
              listed.
            </p>
            <Form method="get" className="mt-3 flex flex-col gap-3 rounded-2xl bg-white p-5 text-ink shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
              <label htmlFor="state" className="text-[18px] font-semibold">
                Which state do you live in?
              </label>
              <div className="flex flex-wrap gap-3">
                <StateSelect options={options} value={lastState} className="flex-[1_1_260px]" />
                <button type="submit" className="h-14 rounded-[10px] bg-brand px-6 text-[17px] font-semibold text-white hover:bg-brand-dark focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-200">
                  Show resources
                </button>
              </div>
              {lastState && (
                <p className="text-[15px] text-ink-muted">
                  Last time you chose{" "}
                  <Link to={`/?state=${lastState}`} className="font-semibold text-brand underline underline-offset-2">
                    {STATE_NAMES[lastState]}
                  </Link>
                  .
                </p>
              )}
            </Form>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1280px] px-6 pt-10 pb-[72px]">
        <h2 className="text-[20px] font-semibold">Or pick from the list</h2>
        <p className="mt-1 mb-5 text-[16px] text-ink-muted">Each state's page also shows the resources available everywhere.</p>
        <nav aria-label="States" className="columns-2 gap-8 rounded-2xl border border-line bg-white p-6 sm:columns-3 lg:columns-5">
          {[...byLetter].map(([letter, group]) => (
            <div key={letter} className="mb-3.5 break-inside-avoid">
              <p aria-hidden className="text-[13px] font-bold text-ink-muted">
                {letter}
              </p>
              <ul>
                {group.map(([code, name]) => (
                  <li key={code}>
                    <Link to={`/?state=${code}`} className="flex min-h-9 items-center text-[16px] font-medium hover:text-brand hover:underline">
                      {name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </main>
    </>
  );
}

function StateSelect({ options, value, className = "" }: { options: readonly (readonly [string, string])[]; value: string | null; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <select
        id="state"
        name="state"
        required
        key={value ?? ""}
        defaultValue={value ?? ""}
        // Our own arrow: the native one sits tight against the edge.
        className="h-14 w-full appearance-none rounded-[10px] border border-line-strong bg-canvas pr-11 pl-4 text-[17px] font-semibold focus:outline-3 focus:outline-offset-2 focus:outline-brand-200"
      >
        <option value="">Choose your state</option>
        {options.map(([code, name]) => (
          <option key={code} value={code}>
            {name}
          </option>
        ))}
      </select>
      <ChevronDown size={20} strokeWidth={2.2} aria-hidden className="pointer-events-none absolute top-[18px] right-4 text-brand" />
    </div>
  );
}

/** A state's resources (or, before any resource names a state, all of them). */
function Results({ q, state, category, tag, categories, tags, total, resources, unavailable }: Route.ComponentProps["loaderData"]) {
  const stateName = state ? STATE_NAMES[state] : null;
  const filtered = Boolean(q || category || tag);
  // A filter link keeps the state, what's typed in search and the other filter.
  const filterLink = (change: { category?: string | null; tag?: string | null }) => {
    const next = { category, tag, ...change };
    const params = new URLSearchParams();
    if (state) params.set("state", state);
    if (q) params.set("q", q);
    if (next.category) params.set("category", next.category);
    if (next.tag) params.set("tag", next.tag);
    const query = params.toString();
    return query ? `/?${query}` : "/";
  };
  const submit = useSubmit();
  const searching = useNavigation().state === "loading";
  // The state's own first, then the ones offered in every state.
  const local = resources.filter((r) => !r.all_states);
  const everywhere = resources.filter((r) => r.all_states);

  return (
    <>
      <header className="relative overflow-hidden bg-brand text-white">
        <div className="relative mx-auto max-w-[1280px] px-6">
          <TopBar />
          <div className="flex flex-wrap items-end justify-between gap-4 pt-5 pb-7">
            <div>
              <p className="mb-1.5 text-[13px] font-bold tracking-wider text-brand-soft uppercase">Resource library</p>
              <h1 className="text-[32px] leading-[1.1] font-semibold tracking-tight sm:text-[40px]">
                {stateName ? `Help in ${stateName}` : "Help for staying at work, or getting back to it"}
              </h1>
              {!unavailable && total > 0 && (
                <p className="mt-2 text-[17px] text-brand-soft">
                  {total} {total === 1 ? "service" : "services"} our coaches recommend
                  {stateName ? ", including the ones available in every state" : ""}.
                </p>
              )}
            </div>
            {stateName && (
              <Link to="/" className="flex min-h-11 items-center rounded-lg border border-brand-200 px-4 text-[15px] font-semibold hover:bg-brand-mid">
                Change state
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-6 pt-7 pb-[72px] lg:flex-row lg:items-start lg:gap-7">
        {categories.length > 0 && (
          // A list down the side on a wide screen; on a phone, one row to swipe, so the results stay near the top.
          <nav aria-label="Filter by category" className="lg:w-[280px] lg:shrink-0">
            <p className="mb-2 text-[13px] font-bold tracking-wider text-ink-muted uppercase lg:px-3">What do you need help with?</p>
            <div className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-1 lg:mx-0 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:px-0 lg:pb-0">
            <CategoryLink to={filterLink({ category: null })} selected={!category} name="All resources" count={total} />
            {categories.map((c) => (
              <CategoryLink key={c.name} to={filterLink({ category: c.name })} selected={category === c.name} name={c.name} count={c.count} />
            ))}
            </div>
          </nav>
        )}

        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <Form
            method="get"
            role="search"
            // Search as you type; Enter (or no JavaScript) submits the form the usual way.
            onChange={(event) => submit(event.currentTarget, { replace: true, preventScrollReset: true })}
            className="flex flex-wrap items-center gap-3"
          >
            {state && <input type="hidden" name="state" value={state} />}
            {category && <input type="hidden" name="category" value={category} />}
            {tag && <input type="hidden" name="tag" value={tag} />}
            <div className="relative min-w-0 flex-[1_1_320px]">
              <label htmlFor="q" className="sr-only">
                Search resources
              </label>
              <Search size={22} strokeWidth={2.2} aria-hidden className="absolute top-[17px] left-4 text-brand" />
              <input
                id="q"
                name="q"
                type="search"
                defaultValue={q}
                placeholder={stateName ? `Search ${stateName}, e.g. “food” or “quit smoking”` : "Search resources, e.g. “benefits” or “accommodation”"}
                className="h-14 w-full rounded-[10px] border border-line-strong bg-white pr-4 pl-[50px] text-[17px] placeholder:text-ink-muted focus:outline-3 focus:outline-offset-2 focus:outline-brand-200"
              />
            </div>
            <p role="status" className={`text-[15px] font-semibold text-ink-muted ${searching ? "opacity-60" : ""}`}>
              {unavailable || total === 0 ? "" : filtered ? `Showing ${resources.length} of ${total}` : `${total} ${total === 1 ? "resource" : "resources"}`}
            </p>
          </Form>

          {/* Tags only help once there's more than one to pick from. */}
          {tags.length > 1 && (
            <nav aria-label="Filter by tag" className="-mt-2 flex flex-wrap items-center gap-2">
              <span className="text-[14px] font-semibold text-ink-muted">Tags:</span>
              {tags.map((t) => (
                <Link
                  key={t.name}
                  to={filterLink({ tag: tag === t.name ? null : t.name })}
                  preventScrollReset
                  aria-current={tag === t.name ? "true" : undefined}
                  className={`flex min-h-9 items-center rounded-full border px-3 text-[14px] font-semibold transition-colors duration-150 ${
                    tag === t.name ? "border-brand bg-brand text-white" : "border-line-strong bg-white text-ink hover:border-brand hover:text-brand"
                  }`}
                >
                  {t.name}
                </Link>
              ))}
            </nav>
          )}

          {unavailable ? (
            <Notice title="The library can't be loaded right now" text="Please try again in a few minutes." />
          ) : total === 0 ? (
            <Notice title="No resources yet" text="Resources will be listed here as our team approves them." />
          ) : resources.length === 0 ? (
            <Notice
              title={q ? "Nothing matches that search" : "No resources match these filters"}
              text={
                q
                  ? category || tag
                    ? `Check the spelling, try fewer words, or look outside “${category ?? tag}”.`
                    : "Check the spelling, or try fewer words."
                  : "Pick another category, or see everything."
              }
            >
              <Link
                to={state ? `/?state=${state}` : "/"}
                className="mt-2 inline-flex h-11 items-center rounded-lg border border-line-strong bg-white px-4 text-[15px] font-semibold hover:bg-canvas"
              >
                {category || tag ? (stateName ? `Show all resources for ${stateName}` : "Show all resources") : "Clear search"}
              </Link>
            </Notice>
          ) : stateName ? (
            <>
              {local.length > 0 && <ResourceGroup title={`In ${stateName}`} note="Run by the state or local organizations." resources={local} />}
              {everywhere.length > 0 && (
                <ResourceGroup title="Available in every state" note={`National services you can use from ${stateName}.`} resources={everywhere} />
              )}
            </>
          ) : (
            <ResourceGroup resources={resources} />
          )}
        </div>
      </main>
    </>
  );
}

function CategoryLink({ to, selected, name, count }: { to: string; selected: boolean; name: string; count: number }) {
  return (
    <Link
      to={to}
      preventScrollReset
      aria-current={selected ? "true" : undefined}
      className={`flex min-h-11 shrink-0 items-center justify-between gap-3 rounded-full border px-4 text-[15px] whitespace-nowrap transition-colors duration-150 lg:rounded-lg lg:border-transparent lg:px-3 lg:whitespace-normal ${
        selected ? "border-brand bg-brand-soft font-bold text-brand" : "border-line-strong bg-white font-medium hover:text-brand lg:bg-transparent lg:hover:bg-white"
      }`}
    >
      <span>{name}</span>
      <span className="font-medium text-ink-muted">{count}</span>
    </Link>
  );
}

function ResourceGroup({ title, note, resources }: { title?: string; note?: string; resources: Resource[] }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-white">
      {title && (
        <div className="px-6 py-[18px]">
          <h2 className="text-[20px] font-semibold">{title}</h2>
          {note && <p className="mt-0.5 text-[15px] text-ink-muted">{note}</p>}
        </div>
      )}
      <ul>
        {resources.map((resource, i) => (
          <ResourceItem key={resource.id} resource={resource} first={!title && i === 0} />
        ))}
      </ul>
    </section>
  );
}

/** One resource: what it is, how to reach it in full, and the two things to do about it. */
function ResourceItem({ resource, first }: { resource: Resource; first: boolean }) {
  const phone = phoneIn(resource.contact);
  return (
    <li className={`flex flex-col gap-2 px-6 py-[22px] ${first ? "" : "border-t border-line"}`}>
      {(resource.category || resource.resource_type) && (
        <p className="text-[13px] font-bold tracking-wide text-ink-muted uppercase">
          {[resource.category, resource.resource_type].filter(Boolean).join(" · ")}
        </p>
      )}
      <h3 className="text-[19px] leading-snug font-semibold">{resource.title}</h3>
      {resource.description && <p className="max-w-[68ch] text-[16px] leading-relaxed">{resource.description}</p>}
      {resource.contact && (
        // As the organization gave it: often several numbers, an email or an address.
        <p className="max-w-[68ch] text-[15px] leading-relaxed whitespace-pre-line text-ink-soft">
          <span className="sr-only">Contact: </span>
          {resource.contact}
        </p>
      )}
      {(resource.url || phone) && (
        <div className="mt-1.5 flex flex-wrap gap-2.5">
          {resource.url && (
            <a href={resource.url} target="_blank" rel="noreferrer noopener" className="button-primary">
              Visit {resource.host}
              <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          )}
          {phone && (
            <a href={phone.href} className="button-secondary border-brand text-brand">
              <Phone size={16} strokeWidth={2.2} aria-hidden />
              Call {phone.label}
            </a>
          )}
        </div>
      )}
    </li>
  );
}

function Notice({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-white px-6 py-12 text-center">
      <p className="text-[20px] font-semibold">{title}</p>
      <p className="text-[16px] text-ink-muted">{text}</p>
      {children}
    </div>
  );
}

/** The rings behind the heading; decoration only. */
function Decoration() {
  return (
    <svg aria-hidden viewBox="0 0 520 520" className="absolute -top-[140px] -right-[120px] hidden size-[620px] lg:block">
      <circle cx="260" cy="260" r="250" fill="none" stroke="#138E88" strokeWidth="2" />
      <circle cx="260" cy="260" r="190" fill="none" stroke="#138E88" strokeWidth="2" />
      <circle cx="260" cy="260" r="130" fill="#0B7A74" />
      <circle cx="260" cy="260" r="70" fill="#138E88" />
      <circle cx="88" cy="330" r="14" fill="#E6F4F0" />
      <circle cx="438" cy="120" r="9" fill="#9FD8CF" />
    </svg>
  );
}
