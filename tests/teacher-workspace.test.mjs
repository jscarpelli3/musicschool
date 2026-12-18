import assert from "node:assert/strict";
import test from "node:test";

import { summarizeTeacherWorkspace } from "../src/lib/teachers/teacher-workspace.ts";

const lessons = [
  { id: "today", student_id: "student-a", product_id: "lesson", starts_at: "2026-12-18T21:00:00Z", ends_at: "2026-12-18T21:30:00Z", status: "scheduled", outcome: null, staff_notes: "Work on phrasing", family_notes: null },
  { id: "logged", student_id: "student-a", product_id: "lesson", starts_at: "2026-12-17T21:00:00Z", ends_at: "2026-12-17T21:30:00Z", status: "scheduled", outcome: "completed", staff_notes: null, family_notes: "Great work" },
  { id: "ready", student_id: "student-b", product_id: "lesson", starts_at: "2026-12-18T18:00:00Z", ends_at: "2026-12-18T18:30:00Z", status: "scheduled", outcome: null, staff_notes: null, family_notes: null },
];

test("summarizes a teacher day in the school's timezone", () => {
  const summary = summarizeTeacherWorkspace(lessons, "America/Chicago", new Date("2026-12-18T22:00:00Z"));
  assert.equal(summary.today, "2026-12-18");
  assert.deepEqual(summary.todayLessons.map((lesson) => lesson.id), ["today", "ready"]);
  assert.deepEqual(summary.readyToLog.map((lesson) => lesson.id), ["today", "ready"]);
  assert.deepEqual(summary.assignedStudentIds, ["student-a", "student-b"]);
  assert.deepEqual(summary.noteCountByStudent, { "student-a": 2 });
});

test("does not treat a completed lesson as waiting to be logged", () => {
  const summary = summarizeTeacherWorkspace(lessons, "America/Chicago", new Date("2026-12-19T22:00:00Z"));
  assert.deepEqual(summary.readyToLog.map((lesson) => lesson.id), ["today", "ready"]);
});
