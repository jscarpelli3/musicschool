import assert from "node:assert/strict";
import test from "node:test";
import { inspectMindbodyExport, parseDelimitedText } from "../src/lib/imports/mindbody-inspector.ts";

test("inspects a MINDBODY appointment export without writing data", () => {
  const csv = [
    "Appointment ID,Client ID,Staff ID,Session Type ID,Start Date Time,Duration Minutes,Status,Visit Location,Room,Notes",
    'a-1,c-1,s-1,t-1,2027-01-04T16:30:00,30,Scheduled,Main Store,Studio 2,"Parent requested, weekly"',
    "a-2,c-2,s-2,t-2,2027-01-04T17:00:00,45,Scheduled,Main Store,Studio 3,",
  ].join("\n");
  const result = inspectMindbodyExport(csv);
  assert.equal(result.kind, "appointments");
  assert.equal(result.rowCount, 2);
  assert.equal(result.mappedFields.clientSourceId, "Client ID");
  assert.equal(result.mappedFields.startAt, "Start Date Time");
  assert.deepEqual(result.issues, []);
});

test("parses quoted newlines and escaped quotes", () => {
  const parsed = parseDelimitedText('Client ID,First Name,Notes\n1,Ada,"First line\nSecond ""quoted"" line"');
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0][2], 'First line\nSecond "quoted" line');
});

test("requires stable identifiers and names for client imports", () => {
  const result = inspectMindbodyExport("Email,Phone\nada@example.com,5551234567", "clients");
  assert.deepEqual(result.issues.map((issue) => issue.code), ["missing_sourceId", "missing_firstName_or_lastName"]);
});

test("reports duplicate source identifiers before import", () => {
  const result = inspectMindbodyExport("Staff ID,First Name,Last Name\n10,Pat,Lee\n10,Pat,Lee", "staff");
  assert.deepEqual(result.duplicateSourceIds, ["10"]);
  assert.equal(result.issues.at(-1)?.code, "duplicate_source_ids");
});

test("does not guess when an export shape is ambiguous", () => {
  const result = inspectMindbodyExport("ID,First Name,Last Name\n1,Sam,Rivera");
  assert.equal(result.kind, "unknown");
  assert.equal(result.issues[0].code, "unknown_export");
});
