"use client";

import { useMemo, useState } from "react";
import { SearchIcon, UsersIcon } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { EditDialog } from "@/components/edit-dialog";
import { EmptyState } from "@/components/empty-state";
import { Panel } from "@/components/panel";
import { RosterImport } from "@/components/roster-import";
import { Input } from "@/components/ui/input";
import type { RosterStudent } from "@/lib/schemas";

export function RosterPanel({
  courseId,
  roster,
}: {
  courseId: string;
  roster: RosterStudent[];
}) {
  const [search, setSearch] = useState("");
  const existingCodes = useMemo(
    () => roster.map((student) => student.studentCode),
    [roster],
  );

  const filteredRoster = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return roster;
    return roster.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q),
    );
  }, [roster, search]);

  return (
    <Panel
      title="Roster"
      description={`${roster.length} student${roster.length === 1 ? "" : "s"}`}
      headingLevel={2}
      flush
    >
      {roster.length === 0 ? (
        <div className="p-4 sm:p-5">
          <EmptyState
            icon={<UsersIcon />}
            title="No students yet"
            hint="Paste your class list below. Students use their ID to open a quiz."
          />
        </div>
      ) : (
        <>
          {roster.length > 6 ? (
            <div className="border-border border-b px-4 py-2.5 sm:px-5">
              <div className="relative">
                <SearchIcon
                  className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2"
                  aria-hidden
                />
                <Input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter by name, ID, or email…"
                  aria-label="Filter roster"
                  className="h-8 pl-8 text-[13px]"
                />
              </div>
            </div>
          ) : null}
          {filteredRoster.length === 0 ? (
            <p className="text-muted-foreground px-4 py-6 text-center text-[13px] sm:px-5">
              No students match “{search}”.
            </p>
          ) : (
            <ul className="divide-border max-h-[330px] divide-y overflow-auto">
              {filteredRoster.map((student) => (
                <li
                  key={student.id}
                  className="flex items-center gap-3 px-4 py-2.5 sm:px-5"
                >
                  <Avatar name={student.name} />
                  <div className="min-w-0 flex-1">
                    <p className="text-foreground truncate font-medium">
                      {student.name}
                    </p>
                    <p className="text-muted-foreground truncate text-[13px]">
                      {student.email}
                    </p>
                  </div>
                  <span className="text-muted-foreground shrink-0 font-mono text-xs">
                    {student.studentCode}
                  </span>
                  <EditDialog
                    endpoint={`/api/students/${student.id}`}
                    title="Edit student"
                    description={`ID ${student.studentCode} stays the same, so the student's quiz link keeps working.`}
                    buttonLabel={`Edit ${student.name}`}
                    fields={[
                      {
                        name: "name",
                        label: "Name",
                        value: student.name,
                        maxLength: 120,
                      },
                      {
                        name: "email",
                        label: "Email",
                        value: student.email,
                        email: true,
                        maxLength: 254,
                      },
                    ]}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <RosterImport courseId={courseId} existingCodes={existingCodes} />
    </Panel>
  );
}
