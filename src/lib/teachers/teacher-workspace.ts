export type TeacherWorkspaceLesson = {
  id: string;
  student_id: string;
  product_id: string;
  starts_at: string;
  ends_at: string;
  status: string;
  outcome: string | null;
  staff_notes?: string | null;
  family_notes?: string | null;
};

function localDateKey(value: string | Date, timeZone: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(typeof value === "string" ? new Date(value) : value);
}

export function summarizeTeacherWorkspace(
  lessons: readonly TeacherWorkspaceLesson[],
  timeZone: string,
  now = new Date(),
) {
  const nowMs = now.getTime();
  const today = localDateKey(now, timeZone);
  const todayLessons = lessons.filter((lesson) =>
    lesson.status === "scheduled" && localDateKey(lesson.starts_at, timeZone) === today,
  );
  const readyToLog = lessons.filter((lesson) =>
    lesson.status === "scheduled" && !lesson.outcome && new Date(lesson.ends_at).getTime() <= nowMs,
  );
  const assignedStudentIds = [...new Set(lessons.map((lesson) => lesson.student_id))];
  const noteCountByStudent = lessons.reduce<Record<string, number>>((counts, lesson) => {
    if (lesson.staff_notes?.trim() || lesson.family_notes?.trim()) {
      counts[lesson.student_id] = (counts[lesson.student_id] ?? 0) + 1;
    }
    return counts;
  }, {});

  return { today, todayLessons, readyToLog, assignedStudentIds, noteCountByStudent };
}
