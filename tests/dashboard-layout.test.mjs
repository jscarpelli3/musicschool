import assert from "node:assert/strict";
import test from "node:test";
import { normalizeDashboardLayout } from "../src/lib/dashboard-layout.ts";

test("puts a newly available solo teaching section first", () => {
  const layout = normalizeDashboardLayout(
    { order: ["invoices", "calendar", "students", "scheduling"], minimized: [] },
    ["teaching", "scheduling", "invoices", "calendar", "students"],
  );
  assert.deepEqual(layout.order, ["teaching", "invoices", "calendar", "students", "scheduling"]);
});

test("does not add teaching to a team dashboard", () => {
  const layout = normalizeDashboardLayout(null, ["scheduling", "invoices", "calendar", "students"]);
  assert.deepEqual(layout.order, ["scheduling", "invoices", "calendar", "students"]);
});
