import PDFDocument from "pdfkit";
import { DIFFICULTIES, type Answers, type SuggestionGroup } from "~/lib/get-started";
import { STATE_NAMES } from "~/lib/resources";
import type { Resource } from "./resources.server";

// The "Getting started" suggestions as a PDF to keep or print: the same
// list as the results screen, top to bottom on Letter paper.

const BRAND = "#086b66";
const INK = "#1e3042";
const SOFT = "#3f5266";
const MUTED = "#637486";
const LINE = "#dfe8e9";

// The built-in PDF fonts only have Western European characters; anything else is dropped.
const plain = (text: string) => text.replace(/[^\t\n\x20-\x7E\xA0-\xFF‘’“”–—…•]/g, "").trim();

export function resultsPdf(answers: Answers, groups: SuggestionGroup<Resource>[]): Promise<Buffer> {
  const doc = new PDFDocument({ size: "LETTER", margin: 54, info: { Title: "Resources that may help", Author: "Work Health CoLab" } });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const stateName = STATE_NAMES[answers.state];
  const topics = [...DIFFICULTIES.filter((d) => answers.difficulties.includes(d.value)).map((d) => d.label), ...answers.conditions];

  doc.font("Helvetica-Bold").fontSize(10).fillColor(BRAND).text("WORK HEALTH COLAB", { characterSpacing: 0.8 });
  doc.moveDown(0.4).fontSize(22).fillColor(INK).text("Resources that may help");
  doc.moveDown(0.3).font("Helvetica").fontSize(11).fillColor(SOFT).text("A few places to start. You don't need to contact them all.", { width });
  doc
    .moveDown(0.5)
    .fontSize(10)
    .fillColor(MUTED)
    .text(plain(`Based on: ${[stateName, ...topics].filter(Boolean).join(" · ")}`), { width });
  doc.text(`Made on ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}`);

  for (const group of groups) {
    // A heading is never left alone at the foot of a page.
    if (doc.y > doc.page.height - doc.page.margins.bottom - 110) doc.addPage();
    doc.moveDown(1.2).font("Helvetica-Bold").fontSize(15).fillColor(BRAND).text(group.heading);

    for (const { resource, reason } of group.suggestions) {
      if (doc.y > doc.page.height - doc.page.margins.bottom - 90) doc.addPage();
      doc.moveDown(0.6);
      doc.moveTo(doc.page.margins.left, doc.y).lineTo(doc.page.margins.left + width, doc.y).lineWidth(0.75).strokeColor(LINE).stroke();
      doc.moveDown(0.6).font("Helvetica-Bold").fontSize(12.5).fillColor(INK).text(plain(resource.title), { width });
      if (resource.description) doc.moveDown(0.25).font("Helvetica").fontSize(10.5).fillColor(INK).text(plain(resource.description), { width, lineGap: 2 });
      doc.moveDown(0.3).font("Helvetica-Oblique").fontSize(10).fillColor(SOFT).text(plain(reason), { width });
      doc
        .font("Helvetica")
        .fillColor(MUTED)
        .text(plain([resource.all_states ? "Available in every state" : stateName ? `Serves ${stateName}` : "", resource.category ?? ""].filter(Boolean).join(" · ")), { width });
      if (resource.url) {
        doc.moveDown(0.3).font("Helvetica-Bold").fillColor(INK).text("Website: ", { continued: true });
        doc.font("Helvetica").fillColor(BRAND).text(resource.url, { link: resource.url, underline: true, width });
      }
      if (resource.contact) {
        doc.moveDown(0.3).font("Helvetica-Bold").fillColor(INK).text("Contact", { width });
        doc.font("Helvetica").fillColor(SOFT).text(plain(resource.contact), { width, lineGap: 1.5 });
      }
    }
  }

  doc.moveDown(1.6).font("Helvetica").fontSize(9).fillColor(MUTED).text("From the Work Health CoLab resource library. Links go to other organizations' websites.", { width });
  doc.end();
  return done;
}
