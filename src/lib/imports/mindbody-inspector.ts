export const mindbodyExportKinds = ["clients", "staff", "services", "appointments", "relationships"] as const;
export type MindbodyExportKind = typeof mindbodyExportKinds[number];

type CanonicalField =
  | "sourceId" | "firstName" | "lastName" | "preferredName" | "email" | "phone" | "birthDate" | "status"
  | "clientSourceId" | "relatedClientSourceId" | "staffSourceId" | "serviceSourceId" | "relationship"
  | "name" | "category" | "durationMinutes" | "startAt" | "endAt" | "location" | "room" | "notes";

type InspectionIssue = { severity: "error" | "warning"; code: string; message: string };
export type MindbodyInspection = {
  kind: MindbodyExportKind | "unknown";
  delimiter: "comma" | "tab" | "semicolon";
  rowCount: number;
  headers: string[];
  mappedFields: Partial<Record<CanonicalField, string>>;
  unmappedHeaders: string[];
  duplicateSourceIds: string[];
  issues: InspectionIssue[];
};

const aliases: Record<MindbodyExportKind, Partial<Record<CanonicalField, string[]>>> = {
  clients: {
    sourceId: ["client id", "clientid", "customer id", "customerid", "id"],
    firstName: ["first name", "firstname", "client first name"],
    lastName: ["last name", "lastname", "client last name"],
    preferredName: ["preferred name", "nickname"],
    email: ["email", "email address", "client email"],
    phone: ["phone", "mobile phone", "cell phone", "client phone"],
    birthDate: ["birth date", "birthdate", "date of birth", "dob"],
    status: ["status", "client status", "active"],
    notes: ["notes", "client notes", "formula notes"],
  },
  staff: {
    sourceId: ["staff id", "staffid", "employee id", "employeeid", "id"],
    firstName: ["first name", "firstname", "staff first name"],
    lastName: ["last name", "lastname", "staff last name"],
    preferredName: ["preferred name", "display name", "nickname"],
    email: ["email", "email address", "staff email"],
    phone: ["phone", "mobile phone", "cell phone", "staff phone"],
    status: ["status", "staff status", "active"],
  },
  services: {
    sourceId: ["session type id", "sessiontypeid", "service id", "serviceid", "id"],
    name: ["session type", "service", "service name", "appointment name", "visit type", "name"],
    category: ["service category", "category"],
    durationMinutes: ["duration", "duration minutes", "durationminutes", "default duration"],
    status: ["status", "active"],
  },
  appointments: {
    sourceId: ["appointment id", "appointmentid", "booking id", "bookingid", "id"],
    clientSourceId: ["client id", "clientid", "customer id", "customerid"],
    staffSourceId: ["staff id", "staffid", "employee id", "employeeid", "teacher id"],
    serviceSourceId: ["session type id", "sessiontypeid", "service id", "serviceid"],
    startAt: ["start date time", "start datetime", "startdatetime", "start time", "appointment date", "date of service"],
    endAt: ["end date time", "end datetime", "enddatetime", "end time"],
    durationMinutes: ["duration", "duration minutes", "durationminutes"],
    status: ["status", "appointment status", "visit status"],
    location: ["location", "visit location", "location name"],
    room: ["room", "resource", "resource name"],
    notes: ["notes", "appointment notes"],
    name: ["appointment name", "session type", "service", "visit type"],
  },
  relationships: {
    clientSourceId: ["client id", "clientid", "student id"],
    relatedClientSourceId: ["related client id", "relatedclientid", "relationship client id", "contact id"],
    relationship: ["relationship", "relationship type", "relation"],
  },
};

const kindSignals: Record<MindbodyExportKind, CanonicalField[]> = {
  clients: ["sourceId", "firstName", "lastName", "email"],
  staff: ["sourceId", "firstName", "lastName"],
  services: ["sourceId", "name", "durationMinutes"],
  appointments: ["clientSourceId", "staffSourceId", "startAt"],
  relationships: ["clientSourceId", "relatedClientSourceId", "relationship"],
};

const required: Record<MindbodyExportKind, CanonicalField[][]> = {
  clients: [["sourceId"], ["firstName", "lastName"]],
  staff: [["sourceId"], ["firstName", "lastName"]],
  services: [["sourceId"], ["name"]],
  appointments: [["sourceId"], ["clientSourceId"], ["staffSourceId"], ["startAt"], ["endAt", "durationMinutes"]],
  relationships: [["clientSourceId"], ["relatedClientSourceId"], ["relationship"]],
};

function normalized(value: string) {
  return value.replace(/^\uFEFF/, "").trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
}

function delimiterFor(text: string) {
  const firstRecord = text.split(/\r?\n/, 1)[0] ?? "";
  const counts = [
    { value: ",", name: "comma" as const },
    { value: "\t", name: "tab" as const },
    { value: ";", name: "semicolon" as const },
  ].map((item) => ({ ...item, count: firstRecord.split(item.value).length - 1 }));
  return counts.sort((a, b) => b.count - a.count)[0];
}

export function parseDelimitedText(text: string) {
  const delimiter = delimiterFor(text);
  const records: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"') {
      if (quoted && text[index + 1] === '"') { field += '"'; index += 1; }
      else quoted = !quoted;
    } else if (character === delimiter.value && !quoted) {
      row.push(field); field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field); field = "";
      if (row.some((value) => value.trim())) records.push(row);
      row = [];
    } else field += character;
  }
  row.push(field);
  if (row.some((value) => value.trim())) records.push(row);
  return { delimiter: delimiter.name, headers: records[0] ?? [], rows: records.slice(1) };
}

function mappingFor(kind: MindbodyExportKind, headers: string[]) {
  const mappedFields: Partial<Record<CanonicalField, string>> = {};
  const normalizedHeaders = new Map(headers.map((header) => [normalized(header), header]));
  for (const [field, candidates] of Object.entries(aliases[kind]) as Array<[CanonicalField, string[]]>) {
    const match = candidates.map(normalized).find((candidate) => normalizedHeaders.has(candidate));
    if (match) mappedFields[field] = normalizedHeaders.get(match);
  }
  return mappedFields;
}

function inferKind(headers: string[]) {
  const scored = mindbodyExportKinds.map((kind) => {
    const mapping = mappingFor(kind, headers);
    return { kind, score: kindSignals[kind].filter((field) => mapping[field]).length };
  }).sort((a, b) => b.score - a.score);
  return scored[0].score > 1 && scored[0].score > scored[1].score ? scored[0].kind : "unknown";
}

export function inspectMindbodyExport(text: string, requestedKind?: MindbodyExportKind): MindbodyInspection {
  const parsed = parseDelimitedText(text);
  const duplicateHeaders = parsed.headers.filter((header, index) => parsed.headers.findIndex((candidate) => normalized(candidate) === normalized(header)) !== index);
  const kind = requestedKind ?? inferKind(parsed.headers);
  const mappedFields = kind === "unknown" ? {} : mappingFor(kind, parsed.headers);
  const mappedHeaders = new Set(Object.values(mappedFields));
  const issues: InspectionIssue[] = [];
  if (!parsed.headers.length) issues.push({ severity: "error", code: "empty_file", message: "No header row was found." });
  if (duplicateHeaders.length) issues.push({ severity: "error", code: "duplicate_headers", message: `Duplicate columns: ${[...new Set(duplicateHeaders)].join(", ")}.` });
  if (kind === "unknown") issues.push({ severity: "error", code: "unknown_export", message: "The file does not clearly match clients, staff, services, appointments, or relationships." });
  if (kind !== "unknown") {
    for (const alternatives of required[kind]) {
      if (!alternatives.some((field) => mappedFields[field])) issues.push({ severity: "error", code: `missing_${alternatives.join("_or_")}`, message: `Map a column for ${alternatives.join(" or ")}.` });
    }
  }
  const sourceHeader = mappedFields.sourceId;
  const sourceIndex = sourceHeader ? parsed.headers.indexOf(sourceHeader) : -1;
  const seen = new Set<string>(), duplicates = new Set<string>();
  if (sourceIndex >= 0) for (const row of parsed.rows) {
    const id = row[sourceIndex]?.trim();
    if (!id) continue;
    if (seen.has(id)) duplicates.add(id); else seen.add(id);
  }
  if (duplicates.size) issues.push({ severity: "error", code: "duplicate_source_ids", message: `${duplicates.size} source identifiers occur more than once.` });
  if (!parsed.rows.length && parsed.headers.length) issues.push({ severity: "warning", code: "no_records", message: "The file has headers but no data rows." });
  return {
    kind,
    delimiter: parsed.delimiter,
    rowCount: parsed.rows.length,
    headers: parsed.headers,
    mappedFields,
    unmappedHeaders: parsed.headers.filter((header) => !mappedHeaders.has(header)),
    duplicateSourceIds: [...duplicates],
    issues,
  };
}
