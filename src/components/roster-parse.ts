/**
 * Turns whatever a teacher pastes or uploads into roster rows: spreadsheet
 * cells (tab separated), CSV, semicolons, or plain "ID name email" lines.
 *
 * This runs in the browser so the teacher can see what will be added before
 * anything is saved. `toRosterText` writes the rows back in the one
 * "ID, name, email" shape the server reads.
 */

export type RosterRow = {
  studentCode: string;
  name: string;
  email: string;
};

/** One non-empty line of input, either a usable row or the reason it is not. */
export type RosterEntry = {
  /** 1-based, counting only non-empty lines. */
  line: number;
  raw: string;
  row?: RosterRow;
  problem?: string;
};

export type RosterParse = {
  entries: RosterEntry[];
  rows: RosterRow[];
  problems: RosterEntry[];
};

type Column = "id" | "name" | "first" | "last" | "email";

const HEADER_CELLS: Record<Column, RegExp> = {
  id: /^(student[\s_-]*)?(id|code|number|no\.?|#)$/i,
  name: /^(full[\s_-]*|student[\s_-]*)?name$/i,
  first: /^(first|given)([\s_-]*name)?$/i,
  last: /^(last|family|sur)([\s_-]*name)?$/i,
  email: /^(e-?mail)([\s_-]*address)?$/i,
};

const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

/** Which separator a line uses. Tabs win, then semicolons, then commas. */
function delimiterOf(line: string): string | null {
  if (line.includes("\t")) return "\t";
  const semicolons = line.split(";").length - 1;
  if (semicolons >= 2) return ";";
  if (line.includes(",")) return ",";
  if (semicolons === 1) return ";";
  return null;
}

/** Splits one line, honouring "quoted, cells" as spreadsheets and CSV write them. */
function splitCells(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (quoted) {
      if (char === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        current += char;
      }
    } else if (char === '"' && current.trim() === "") {
      quoted = true;
      current = "";
    } else if (char === delimiter) {
      cells.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  cells.push(current.trim());
  return cells;
}

/** Cells of a line, or null when it has no separator and no email to anchor on. */
function cellsOf(line: string): string[] | null {
  const delimiter = delimiterOf(line);
  if (delimiter) return splitCells(line, delimiter);
  // "S1025 Ada Lovelace ada@example.edu": ID first, email last, name between.
  const words = line.split(/\s+/);
  if (words.length >= 3 && EMAIL.test(words[words.length - 1])) {
    return [words[0], words.slice(1, -1).join(" "), words[words.length - 1]];
  }
  return null;
}

type Mapping = Partial<Record<Column, number>>;

/** A header row has no email address in it and names at least two columns. */
function headerMapping(cells: string[]): Mapping | null {
  if (cells.some((cell) => cell.includes("@"))) return null;
  const mapping: Mapping = {};
  cells.forEach((cell, index) => {
    for (const column of Object.keys(HEADER_CELLS) as Column[]) {
      if (mapping[column] === undefined && HEADER_CELLS[column].test(cell)) {
        mapping[column] = index;
        return;
      }
    }
  });
  return Object.keys(mapping).length >= 2 ? mapping : null;
}

function mappingIsComplete(mapping: Mapping): boolean {
  const hasName =
    mapping.name !== undefined ||
    (mapping.first !== undefined && mapping.last !== undefined);
  return mapping.id !== undefined && mapping.email !== undefined && hasName;
}

/** The name goes into a comma-separated line later, so it cannot hold commas. */
function cleanName(name: string): string {
  return name.replace(/[,;]/g, " ").replace(/\s+/g, " ").trim();
}

function rowFromCells(
  cells: string[],
  mapping: Mapping | null,
): RosterRow | string {
  let studentCode: string | undefined;
  let name: string | undefined;
  let email: string | undefined;

  if (mapping) {
    studentCode = cells[mapping.id ?? -1];
    email = cells[mapping.email ?? -1];
    name =
      mapping.name !== undefined
        ? cells[mapping.name]
        : [cells[mapping.first ?? -1], cells[mapping.last ?? -1]]
            .filter(Boolean)
            .join(" ");
  } else {
    if (cells.length < 3) return "Expected ID, name, email";
    // First cell is the ID, last is the email, anything between is the name,
    // so an unquoted "Lovelace, Ada" still works.
    studentCode = cells[0];
    email = cells[cells.length - 1];
    name = cells.slice(1, -1).join(" ");
  }

  studentCode = studentCode?.trim();
  name = cleanName(name ?? "");
  email = email?.trim();

  if (!studentCode) return "Missing ID";
  if (!name) return "Missing name";
  if (!email) return "Missing email";
  if (!EMAIL.test(email)) return "Invalid email";
  return { studentCode, name, email };
}

/**
 * @param existingCodes IDs already on the roster, so they are flagged here
 *   rather than skipped by the server afterwards.
 */
export function parseRosterText(
  text: string,
  existingCodes: Iterable<string> = [],
): RosterParse {
  const known = new Set([...existingCodes].map((code) => code.toLowerCase()));
  const seen = new Set<string>();
  const entries: RosterEntry[] = [];
  let mapping: Mapping | null = null;

  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r\n|\r|\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  lines.forEach((raw, index) => {
    const line = index + 1;
    const cells = cellsOf(raw);

    if (!cells) {
      entries.push({ line, raw, problem: "Expected ID, name, email" });
      return;
    }

    const header = headerMapping(cells);
    if (header) {
      if (mappingIsComplete(header)) {
        mapping = header;
        return;
      }
      mapping = null;
      entries.push({
        line,
        raw,
        problem: "The header row needs ID, name and email columns",
      });
      return;
    }

    const result = rowFromCells(cells, mapping);
    if (typeof result === "string") {
      entries.push({ line, raw, problem: result });
      return;
    }

    const key = result.studentCode.toLowerCase();
    if (known.has(key)) {
      entries.push({ line, raw, problem: "Already on the roster" });
    } else if (seen.has(key)) {
      entries.push({ line, raw, problem: "Repeated ID in this list" });
    } else {
      seen.add(key);
      entries.push({ line, raw, row: result });
    }
  });

  return {
    entries,
    rows: entries.flatMap((entry) => (entry.row ? [entry.row] : [])),
    problems: entries.filter((entry) => entry.problem),
  };
}

/** The "ID, name, email" lines the server's roster route reads. */
export function toRosterText(rows: RosterRow[]): string {
  return rows
    .map((row) => `${row.studentCode}, ${row.name}, ${row.email}`)
    .join("\n");
}
