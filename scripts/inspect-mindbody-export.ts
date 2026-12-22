import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { inspectMindbodyExport, mindbodyExportKinds, type MindbodyExportKind } from "../src/lib/imports/mindbody-inspector.ts";

const [, , filePath, requestedKind] = process.argv;
if (!filePath) {
  console.error("Usage: npm run inspect:mindbody -- path/to/export.csv [clients|staff|services|appointments|relationships]");
  process.exitCode = 1;
} else if (requestedKind && !mindbodyExportKinds.includes(requestedKind as MindbodyExportKind)) {
  console.error(`Unknown export type: ${requestedKind}`);
  process.exitCode = 1;
} else {
  const text = await readFile(filePath, "utf8");
  const inspection = inspectMindbodyExport(text, requestedKind as MindbodyExportKind | undefined);
  console.log(JSON.stringify({ file: basename(filePath), ...inspection }, null, 2));
  if (inspection.issues.some((issue) => issue.severity === "error")) process.exitCode = 2;
}
