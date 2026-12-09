import { isStateCode, type UsStateCode } from "~/lib/resources";
import { prisma } from "./db.server";

export type Resource = {
  id: string;
  title: string;
  url: string | null;
  description: string | null;
  category: string | null;
  contact: string | null;
  resource_type: string | null;
  /** For every state, rather than this one in particular. */
  all_states: boolean;
  tags: string[];
  host: string | null;
};

/** The states that have resources of their own, as codes. Empty while no resource names a state. */
export async function statesInUse(): Promise<UsStateCode[]> {
  const rows = await prisma.$queryRaw<{ code: string }[]>`SELECT DISTINCT unnest("states") AS code FROM "public_resources"`;
  return rows.map((row) => row.code).filter(isStateCode);
}

/**
 * Approved resources, A to Z (the view only ever returns approved ones): those
 * for one state, which includes the ones for every state, or with no state all of them.
 */
export async function listResources(state: UsStateCode | null): Promise<Resource[]> {
  const rows = await prisma.publicResource.findMany({
    where: state ? { OR: [{ all_states: true }, { states: { has: state } }] } : {},
    select: { id: true, title: true, url: true, description: true, category: true, contact: true, resource_type: true, all_states: true, tags: true },
    orderBy: { title: "asc" },
  });
  return rows.map((row) => ({ ...row, host: row.url ? hostOf(row.url) : null }));
}

/** Every category in use, most resources first, with how many are in it. */
export function categoriesOf(resources: Resource[]) {
  const counts = new Map<string, number>();
  for (const r of resources) if (r.category) counts.set(r.category, (counts.get(r.category) ?? 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Every tag in use, A to Z, with how many resources carry it. */
export function tagsOf(resources: Resource[]) {
  const counts = new Map<string, number>();
  for (const r of resources) for (const tag of r.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Keeps the resources in `category` and carrying `tag` (each if given) where
 * every word of `q` appears in the title, description, category, contact,
 * website or tags (ignoring case and accents).
 */
export function searchResources(resources: Resource[], q: string, category: string | null, tag: string | null) {
  const words = normalize(q).split(/\s+/).filter(Boolean);
  return resources.filter((r) => {
    if (category && r.category !== category) return false;
    if (tag && !r.tags.includes(tag)) return false;
    if (words.length === 0) return true;
    const text = normalize(`${r.title} ${r.description ?? ""} ${r.category ?? ""} ${r.contact ?? ""} ${r.host ?? ""} ${r.tags.join(" ")}`);
    return words.every((word) => text.includes(word));
  });
}

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** "https://www.ssa.gov/disability" → "ssa.gov" */
function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
