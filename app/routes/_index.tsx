import { ArrowUpRight, ChevronDown, MapPin, Phone, Search } from "lucide-react";
import { STATE_NAMES, US_STATES, isStateCode } from "~/lib/resources";
import { Form, Link, data, useNavigation, useSubmit } from "react-router";
import { categoriesOf, listResources, searchResources, statesInUse, tagsOf, type Resource } from "~/services/resources.server";
import type { Route } from "./+types/_index";

// The resource library: every resource Work Health CoLab has approved, for the
// state the visitor picks (?state=IA), with search and category (and tag) filters. The list comes ready from the server,
// the search box is a plain form (?q=…) and each category or tag is a link
// (?category=…, ?tag=…), so the page works before, or without, JavaScript.

const CONTACT_EMAIL = "info@workhealthcolab.com";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Resource library · Work Health CoLab" },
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
    // Resources are listed per state, so the visitor picks theirs first. (Until
    // any resource names a state there's nothing to pick, and everything shows.)
    const states = await statesInUse();
    const picked = params.get("state") ?? "";
    const state = isStateCode(picked) && states.includes(picked) ? picked : null;
    if (states.length > 0 && !state) {
      return { ...EMPTY, q, states, unavailable: false };
    }
    const all = await listResources(state);
    const categories = categoriesOf(all);
    const tags = tagsOf(all);
    // A category or tag that's since been renamed or removed filters nothing.
    const category = categories.some((c) => c.name === params.get("category")) ? params.get("category") : null;
    const tag = tags.some((t) => t.name === params.get("tag")) ? params.get("tag") : null;
    const resources = searchResources(all, q, category, tag);
    return { q, state, states, category, tag, categories, tags, total: all.length, resources, unavailable: false };
  } catch (error) {
    console.error("[resources] couldn't read the library", error);
    return data({ ...EMPTY, q, unavailable: true }, { status: 503 });
  }
}

const EMPTY = {
  state: null as string | null,
  states: [] as string[],
  category: null as string | null,
  tag: null as string | null,
  categories: [] as { name: string; count: number }[],
  tags: [] as { name: string; count: number }[],
  total: 0,
  resources: [] as Resource[],
};

export default function Library({ loaderData }: Route.ComponentProps) {
  const { q, state, states, category, tag, categories, tags, total, resources, unavailable } = loaderData;
  // States to pick from, A to Z by name; none until resources name states.
  const stateOptions = US_STATES.filter(([code]) => states.includes(code));
  const choosing = stateOptions.length > 0 && !state;
  const stateName = state ? STATE_NAMES[state] : null;
  const filtered = Boolean(q || category || tag);
  // A filter link keeps what's typed in search and the other filter.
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
  const noun = total === 1 ? "resource" : "resources";

  return (
    <div className="flex min-h-screen flex-col">
      <header className="relative overflow-hidden bg-brand text-white">
        <Decoration />
        <div className="relative mx-auto max-w-[1360px] px-6">
          <div className="flex min-h-[72px] flex-wrap items-center justify-between gap-3">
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

          <div className="flex max-w-[700px] flex-col gap-4 pt-10 pb-24 sm:pt-14">
            <p className="self-start rounded-full bg-brand-mid px-3 py-1.5 text-[13px] font-bold tracking-wider text-brand-soft uppercase">
              Resource library
            </p>
            <h1 className="text-[36px] leading-[1.08] font-semibold tracking-tight sm:text-[52px]">
              Help for staying at work, or getting back to it
            </h1>
            <p className="max-w-[580px] text-[18px] leading-relaxed text-brand-soft">
              Services and information our coaches recommend. Every one is checked by Work Health CoLab before it's
              listed.
            </p>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto flex max-w-[1360px] flex-col gap-10 px-6 pb-[72px]">
          <Form
            method="get"
            role="search"
            // Search as you type; Enter (or no JavaScript) submits the form the usual way.
            onChange={(event) => submit(event.currentTarget, { replace: true, preventScrollReset: true })}
            className="relative -mt-10 flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-white px-6 py-5 shadow-[0_12px_32px_rgba(30,48,66,0.10)]"
          >
            {stateOptions.length > 0 && (
              <div className="relative flex-[0_1_240px]">
                <label htmlFor="state" className="sr-only">
                  Your state
                </label>
                <select
                  id="state"
                  name="state"
                  key={state ?? ""}
                  defaultValue={state ?? ""}
                  // Our own arrow: the native one sits tight against the edge.
                  className="h-14 w-full appearance-none rounded-[10px] border border-line-strong bg-canvas pr-11 pl-4 text-[17px] font-semibold focus:outline-3 focus:outline-offset-2 focus:outline-brand-200"
                >
                  <option value="">Choose your state</option>
                  {stateOptions.map(([code, name]) => (
                    <option key={code} value={code}>
                      {name}
                    </option>
                  ))}
                </select>
                <ChevronDown size={20} strokeWidth={2.2} aria-hidden className="pointer-events-none absolute top-[18px] right-4 text-brand" />
              </div>
            )}
            <div className="relative min-w-0 flex-[1_1_360px]">
              {category && <input type="hidden" name="category" value={category} />}
              {tag && <input type="hidden" name="tag" value={tag} />}
              <label htmlFor="q" className="sr-only">
                Search resources
              </label>
              <Search size={22} strokeWidth={2.2} aria-hidden className="absolute top-[17px] left-4 text-brand" />
              <input
                id="q"
                name="q"
                type="search"
                defaultValue={q}
                placeholder="Search resources, e.g. “benefits” or “accommodation”"
                className="h-14 w-full rounded-[10px] border border-line-strong bg-canvas pr-4 pl-[50px] text-[17px] placeholder:text-ink-muted focus:outline-3 focus:outline-offset-2 focus:outline-brand-200"
              />
            </div>
            <p role="status" className={`text-[15px] font-semibold text-ink-muted ${searching ? "opacity-60" : ""}`}>
              {unavailable || choosing ? "" : filtered ? `${resources.length} of ${total} ${noun}` : `${total} ${noun}`}
            </p>
          </Form>

          {categories.length > 0 && (
            <nav aria-label="Filter by category" className="-mt-4 flex flex-wrap gap-2">
              <TagLink to={filterLink({ category: null })} selected={!category}>
                All <span className={category ? "text-ink-muted" : "text-brand-soft"}>· {total}</span>
              </TagLink>
              {categories.map((c) => (
                <TagLink key={c.name} to={filterLink({ category: c.name })} selected={category === c.name}>
                  {c.name} <span className={category === c.name ? "text-brand-soft" : "text-ink-muted"}>· {c.count}</span>
                </TagLink>
              ))}
            </nav>
          )}

          {/* Tags only help once there's more than one to pick from. */}
          {tags.length > 1 && (
            <nav aria-label="Filter by tag" className="-mt-6 flex flex-wrap items-center gap-2">
              <span className="text-[14px] font-semibold text-ink-muted">Tags:</span>
              {tags.map((t) => (
                <TagLink key={t.name} small to={filterLink({ tag: tag === t.name ? null : t.name })} selected={tag === t.name}>
                  {t.name}
                </TagLink>
              ))}
            </nav>
          )}

          {unavailable ? (
            <Notice title="The library can't be loaded right now" text="Please try again in a few minutes." />
          ) : choosing ? (
            <section aria-labelledby="pick-state" className="rounded-2xl border border-line bg-white px-6 py-8">
              <h2 id="pick-state" className="text-[22px] font-semibold">
                Choose your state
              </h2>
              <p className="mt-1 text-[16px] text-ink-muted">Resources are listed by state, along with the ones available everywhere.</p>
              <ul className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-2">
                {stateOptions.map(([code, name]) => (
                  <li key={code}>
                    <Link
                      to={`/?state=${code}`}
                      className="flex min-h-11 items-center rounded-lg border border-line-strong px-4 text-[15px] font-semibold hover:border-brand hover:text-brand focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-200"
                    >
                      {name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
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
          ) : (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-5">
              {resources.map((resource) => (
                <ResourceCard key={resource.id} resource={resource} />
              ))}
            </ul>
          )}
        </div>
      </main>

      <footer className="bg-ink text-white">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-4 px-6 py-9">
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

function ResourceCard({ resource }: { resource: Resource }) {
  return (
    <li>
      {/* The whole card is the link, when there is one (hotlines have only a phone number). */}
      <CardShell url={resource.url}>
        {resource.category && (
          <span className="self-start rounded-full bg-brand-soft px-2.5 py-1 text-[13px] font-semibold text-brand">{resource.category}</span>
        )}
        <span className="flex items-start justify-between gap-3">
          <span className="text-[18px] leading-snug font-semibold group-hover:text-brand">{resource.title}</span>
          {resource.url && <ArrowUpRight size={18} strokeWidth={2.2} aria-hidden className="mt-0.5 flex-none text-ink-muted group-hover:text-brand" />}
        </span>
        {resource.host && <span className="truncate text-[14px] font-medium text-brand">{resource.host}</span>}
        {resource.description && <span className="mt-1 text-[16px] leading-relaxed">{resource.description}</span>}
        {resource.contact && (
          <span className="mt-1 flex items-start gap-2 text-[15px] leading-relaxed">
            <Phone size={16} strokeWidth={2.2} aria-hidden className="mt-1 flex-none text-ink-muted" />
            <span className="sr-only">Contact: </span>
            <span className="whitespace-pre-line">{resource.contact}</span>
          </span>
        )}
        {(resource.resource_type || resource.tags.length > 0) && (
          <span className="mt-auto flex flex-wrap items-center gap-1.5 pt-3">
            {resource.resource_type && (
              <span className="inline-flex items-center gap-1 rounded-full border border-line-strong px-2.5 py-1 text-[13px] font-medium text-ink-soft">
                <MapPin size={13} strokeWidth={2.2} aria-hidden />
                <span className="sr-only">Covers: </span>
                {resource.resource_type}
              </span>
            )}
            {resource.tags.map((name) => (
              <span key={name} className="rounded-full border border-line-strong px-2.5 py-1 text-[13px] font-medium text-ink-soft">
                {name}
              </span>
            ))}
          </span>
        )}
        {resource.url && <span className="sr-only">(opens in a new tab)</span>}
      </CardShell>
    </li>
  );
}

function CardShell({ url, children }: { url: string | null; children: React.ReactNode }) {
  const className = "group flex h-full flex-col gap-2 rounded-2xl border border-line bg-white p-6";
  if (!url) return <div className={className.replace("group ", "")}>{children}</div>;
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer noopener"
      className={`${className} transition-colors duration-150 hover:border-brand focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-200`}
    >
      {children}
    </a>
  );
}

function TagLink({ to, selected, small, children }: { to: string; selected: boolean; small?: boolean; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      preventScrollReset
      aria-current={selected ? "true" : undefined}
      className={`flex items-center gap-1 rounded-full border font-semibold transition-colors duration-150 ${small ? "min-h-9 px-3 text-[14px]" : "min-h-11 px-4 text-[15px]"} ${
        selected ? "border-brand bg-brand text-white" : "border-line-strong bg-white text-ink hover:border-brand hover:text-brand"
      }`}
    >
      {children}
    </Link>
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
    <svg aria-hidden viewBox="0 0 520 520" className="absolute -top-[140px] -right-[120px] hidden size-[620px] sm:block">
      <circle cx="260" cy="260" r="250" fill="none" stroke="#138E88" strokeWidth="2" />
      <circle cx="260" cy="260" r="190" fill="none" stroke="#138E88" strokeWidth="2" />
      <circle cx="260" cy="260" r="130" fill="#0B7A74" />
      <circle cx="260" cy="260" r="70" fill="#138E88" />
      <circle cx="88" cy="330" r="14" fill="#E6F4F0" />
      <circle cx="438" cy="120" r="9" fill="#9FD8CF" />
    </svg>
  );
}
