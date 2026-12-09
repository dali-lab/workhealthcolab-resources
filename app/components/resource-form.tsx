import { useState } from "react";
import { Form, Link, useNavigation } from "react-router";
import { RESOURCE_TYPES, US_STATES } from "~/lib/resources";

// The add/edit form in the admin portal.

type Values = {
  title: string;
  url: string | null;
  description: string | null;
  category: string | null;
  contact: string | null;
  resource_type: string | null;
  resource_status: string | null;
  all_states: boolean;
  states: string[];
  tagIds: string[];
};
type Errors = Partial<Record<"title" | "url" | "description" | "category" | "contact" | "resource_type" | "resource_status", string>>;

export function ResourceForm({
  values,
  tags,
  categories,
  errors = {},
  submitLabel,
}: {
  values?: Values;
  tags: { id: string; name: string }[];
  categories: string[];
  errors?: Errors;
  submitLabel: string;
}) {
  const busy = useNavigation().state === "submitting";
  return (
    <Form method="post" noValidate className="space-y-5 rounded-2xl border border-line bg-white p-6">
      <Field label="Title" name="title" error={errors.title}>
        <input id="title" name="title" defaultValue={values?.title} maxLength={200} aria-invalid={errors.title ? true : undefined} aria-describedby={errors.title ? "title-error" : undefined} className="input" />
      </Field>
      <Field label="Link" name="url" optional error={errors.url}>
        <input id="url" name="url" type="url" inputMode="url" defaultValue={values?.url ?? ""} placeholder="https://…" aria-invalid={errors.url ? true : undefined} aria-describedby={errors.url ? "url-error" : undefined} className="input" />
      </Field>
      <Field label="Description" name="description" optional error={errors.description} hint="A line or two on what it offers and who it's for.">
        <textarea id="description" name="description" rows={5} maxLength={1000} defaultValue={values?.description ?? ""} aria-invalid={errors.description ? true : undefined} aria-describedby={errors.description ? "description-error" : "description-hint"} className="input h-auto py-2 leading-snug" />
      </Field>

      <div className="grid grid-cols-1 items-start gap-x-4 gap-y-5 sm:grid-cols-2">
        <Field label="Category" name="category" optional error={errors.category} hint="Pick one in use or type a new one.">
          <input id="category" name="category" list="category-options" maxLength={100} defaultValue={values?.category ?? ""} placeholder="e.g. Employment" aria-invalid={errors.category ? true : undefined} aria-describedby={errors.category ? "category-error" : "category-hint"} className="input" />
          <datalist id="category-options">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
        <Field label="Resource type" name="resource_type" optional error={errors.resource_type}>
          <select id="resource_type" name="resource_type" defaultValue={values?.resource_type ?? ""} aria-invalid={errors.resource_type ? true : undefined} aria-describedby={errors.resource_type ? "resource_type-error" : undefined} className="input">
            <option value="">—</option>
            {RESOURCE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status" name="resource_status" optional error={errors.resource_status}>
          <input id="resource_status" name="resource_status" maxLength={100} defaultValue={values?.resource_status ?? ""} aria-invalid={errors.resource_status ? true : undefined} aria-describedby={errors.resource_status ? "resource_status-error" : undefined} className="input" />
        </Field>
      </div>
      <Field label="Phone number/contact information" name="contact" optional error={errors.contact}>
        <textarea id="contact" name="contact" rows={3} maxLength={500} defaultValue={values?.contact ?? ""} aria-invalid={errors.contact ? true : undefined} aria-describedby={errors.contact ? "contact-error" : undefined} className="input h-auto py-2 leading-snug" />
      </Field>

      <StatePicker allStates={values?.all_states ?? false} selected={values?.states ?? []} />

      <fieldset>
        <legend className="mb-1.5 block text-[14px] font-semibold">
          Tags <span className="font-normal text-ink-muted">(optional)</span>
        </legend>
        {tags.length === 0 ? (
          <p className="text-[14px] text-ink-muted">
            No tags yet.{" "}
            <Link to="/admin/tags" className="font-semibold text-brand hover:underline">
              Add some
            </Link>
            .
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <label
                key={tag.id}
                className="flex min-h-11 cursor-pointer items-center rounded-full border border-line-strong bg-white px-4 text-[14.5px] font-medium select-none hover:border-brand has-checked:border-brand has-checked:bg-brand-soft has-checked:text-brand has-focus-visible:outline-3 has-focus-visible:outline-brand-200"
              >
                <input type="checkbox" name="tags" value={tag.id} defaultChecked={values?.tagIds.includes(tag.id)} className="sr-only" />
                {tag.name}
              </label>
            ))}
          </div>
        )}
      </fieldset>

      <div className="flex flex-wrap gap-2 border-t border-line pt-5">
        <button type="submit" name="intent" value="save" disabled={busy} className="button-primary">
          {busy ? "Saving…" : submitLabel}
        </button>
        <Link to="/admin" className="button-secondary">
          Cancel
        </Link>
      </div>
    </Form>
  );
}

/** Where a resource applies: every state, or the ones ticked. */
function StatePicker({ allStates, selected }: { allStates: boolean; selected: string[] }) {
  const [all, setAll] = useState(allStates);
  return (
    <fieldset>
      <legend className="mb-1.5 block text-[14px] font-semibold">
        States <span className="font-normal text-ink-muted">(optional)</span>
      </legend>
      <label className="flex min-h-9 items-center gap-2 text-[14.5px]">
        <input type="checkbox" name="all_states" checked={all} onChange={(e) => setAll(e.target.checked)} className="size-4 accent-brand" />
        All states
      </label>
      {/* Kept in the form while hidden, so unticking "All states" brings the picks back. */}
      <div hidden={all} className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">
        {US_STATES.map(([code, name]) => (
          <label key={code} className="flex min-h-8 items-center gap-2 text-[14px]">
            <input type="checkbox" name="states" value={code} defaultChecked={selected.includes(code)} className="size-4 accent-brand" />
            {name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Field({ label, name, optional, hint, error, children }: { label: string; name: string; optional?: boolean; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block text-[14px] font-semibold">
        {label}
        {optional && <span className="font-normal text-ink-muted"> (optional)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${name}-error`} className="mt-1 text-[13.5px] text-danger">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${name}-hint`} className="mt-1 text-[13.5px] text-ink-muted">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
