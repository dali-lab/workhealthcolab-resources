import { redirect } from "react-router";
import { checkAbout, readAnswers, suggestResources } from "~/lib/get-started";
import { isStateCode } from "~/lib/resources";
import { resultsPdf } from "~/services/results-pdf.server";
import { listResources } from "~/services/resources.server";
import type { Route } from "./+types/get-started[.]pdf";

// "Download as PDF" on the results screen (/get-started.pdf): the same
// suggestions, made again from the answers the form carries, as a file.
// Like the rest of "Getting started", nothing is saved.

export async function action({ request }: Route.ActionArgs) {
  const answers = readAnswers(await request.formData());
  if (Object.keys(checkAbout(answers)).length > 0) return redirect("/get-started");

  const resources = await listResources(isStateCode(answers.state) ? answers.state : null);
  const pdf = await resultsPdf(answers, suggestResources(answers, resources));
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="work-health-colab-resources.pdf"',
      "Cache-Control": "no-store",
    },
  });
}

// Opened directly, there are no answers to make a list from.
export const loader = () => redirect("/get-started");
