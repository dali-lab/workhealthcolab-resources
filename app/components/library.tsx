import { ArrowUpRight, Phone } from "lucide-react";
import { Link } from "react-router";
import type { Answers } from "~/lib/get-started";
import { phoneIn } from "~/lib/resources";
import type { Resource } from "~/services/resources.server";

// What the library's pages share: the bar across the top, a list of
// resources, and the footer.

const CONTACT_EMAIL = "info@workhealthcolab.com";

export function TopBar() {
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

export function ResourceGroup({ title, note, resources }: { title?: string; note?: string; resources: Resource[] }) {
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

/** "Getting started" answers a form doesn't show, sent along with it. */
export function Carry({ answers, names }: { answers: Answers; names: (keyof Answers)[] }) {
  return (
    <>
      {names.flatMap((name) => [answers[name]].flat().map((value, i) => <input key={`${name}-${i}`} type="hidden" name={name} value={value} />))}
    </>
  );
}

export function SiteFooter() {
  return (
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
  );
}
