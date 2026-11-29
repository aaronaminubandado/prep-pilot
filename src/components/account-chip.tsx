/** A label, not a menu: the app has one teacher and no login. */
export function AccountChip({
  name = "Teacher",
  initials = "T",
}: {
  name?: string;
  initials?: string;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="text-navy-muted hidden text-[13px] sm:inline">
        {name}
      </span>
      <span
        className="bg-navy-soft inline-flex size-8 items-center justify-center rounded-full text-xs font-semibold text-white"
        aria-hidden
      >
        {initials}
      </span>
      <span className="sr-only sm:hidden">{name}</span>
    </span>
  );
}
