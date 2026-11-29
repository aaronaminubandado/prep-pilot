import { describe, expect, it } from "vitest";
import { parseRosterText, toRosterText } from "./roster-parse";

const ada = {
  studentCode: "S1025",
  name: "Ada Lovelace",
  email: "ada@students.example.edu",
};

describe("parseRosterText", () => {
  it("reads comma-separated lines", () => {
    const result = parseRosterText(
      "S1025, Ada Lovelace, ada@students.example.edu",
    );
    expect(result.rows).toEqual([ada]);
    expect(result.problems).toEqual([]);
  });

  it("reads cells copied from a spreadsheet (tabs)", () => {
    const result = parseRosterText(
      "S1025\tAda Lovelace\tada@students.example.edu\nS1026\tAlan Turing\talan@students.example.edu",
    );
    expect(result.rows.map((row) => row.studentCode)).toEqual([
      "S1025",
      "S1026",
    ]);
    expect(result.problems).toEqual([]);
  });

  it("reads semicolons and plain spaces", () => {
    expect(
      parseRosterText("S1025;Ada Lovelace;ada@students.example.edu").rows,
    ).toEqual([ada]);
    expect(
      parseRosterText("S1025 Ada Lovelace ada@students.example.edu").rows,
    ).toEqual([ada]);
  });

  it("keeps a quoted name that contains a comma", () => {
    const result = parseRosterText(
      'S1025,"Lovelace, Ada",ada@students.example.edu',
    );
    expect(result.rows[0].name).toBe("Lovelace Ada");
  });

  it("treats an unquoted comma in the name as part of the name", () => {
    const result = parseRosterText("S1025, Lovelace, Ada, ada@x.edu");
    expect(result.rows).toEqual([
      { studentCode: "S1025", name: "Lovelace Ada", email: "ada@x.edu" },
    ]);
  });

  it("uses a header row to find the columns, in any order", () => {
    const result = parseRosterText(
      "Email,Student ID,Full Name\nada@students.example.edu,S1025,Ada Lovelace",
    );
    expect(result.rows).toEqual([ada]);
    expect(result.entries).toHaveLength(1);
  });

  it("joins first and last name columns", () => {
    const result = parseRosterText(
      "ID,First name,Last name,Email\nS1025,Ada,Lovelace,ada@students.example.edu",
    );
    expect(result.rows).toEqual([ada]);
  });

  it("flags a header that is missing a column", () => {
    const result = parseRosterText("ID,Name\nS1025,Ada Lovelace");
    expect(result.problems[0].problem).toMatch(/header row/i);
  });

  it("ignores a header that appears after other lines", () => {
    const result = parseRosterText(
      "S1025, Ada Lovelace, ada@students.example.edu\nID,Name,Email\nS1026,Alan Turing,alan@students.example.edu",
    );
    expect(result.rows.map((row) => row.studentCode)).toEqual([
      "S1025",
      "S1026",
    ]);
    expect(result.problems).toEqual([]);
  });

  it("explains each line that cannot be used", () => {
    const result = parseRosterText(
      [
        "S1, Ada Lovelace, not-an-email",
        "S2, , grace@x.edu",
        ", Grace Hopper, grace@x.edu",
        "S4, Only Two",
        "justonecell",
      ].join("\n"),
    );
    expect(result.rows).toEqual([]);
    expect(result.problems.map((p) => p.problem)).toEqual([
      "Invalid email",
      "Missing name",
      "Missing ID",
      "Expected ID, name, email",
      "Expected ID, name, email",
    ]);
  });

  it("flags repeated IDs and IDs already on the roster", () => {
    const result = parseRosterText(
      [
        "S1, Ada Lovelace, ada@x.edu",
        "s1, Ada Again, ada2@x.edu",
        "S2, Alan Turing, alan@x.edu",
      ].join("\n"),
      ["S2"],
    );
    expect(result.rows.map((row) => row.studentCode)).toEqual(["S1"]);
    expect(result.problems.map((p) => p.problem)).toEqual([
      "Repeated ID in this list",
      "Already on the roster",
    ]);
  });

  it("handles Windows line endings, blank lines and a byte-order mark", () => {
    const result = parseRosterText(
      "\uFEFFS1, Ada Lovelace, ada@x.edu\r\n\r\nS2, Alan Turing, alan@x.edu\r\n",
    );
    expect(result.rows).toHaveLength(2);
  });

  it("returns nothing for empty input", () => {
    expect(parseRosterText("  \n ")).toEqual({
      entries: [],
      rows: [],
      problems: [],
    });
  });
});

describe("toRosterText", () => {
  it("writes the ID, name, email lines the server reads", () => {
    expect(toRosterText([ada])).toBe(
      "S1025, Ada Lovelace, ada@students.example.edu",
    );
  });
});
