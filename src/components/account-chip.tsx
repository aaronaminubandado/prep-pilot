export function AccountChip({
  name = "Teacher",
  initials = "T",
}: {
  name?: string;
  initials?: string;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="bg-brand-soft text-brand-press inline-flex size-7 items-center justify-center rounded-full text-xs font-medium">
        {initials}
      </span>
      <span className="text-foreground text-sm">{name}</span>
    </span>
  );
}
