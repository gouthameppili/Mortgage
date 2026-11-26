import Badge from "../ui/Badge";

export default function OutstandingPill({ count }) {
  if (count === undefined || count === null) return null;
  return (
    <Badge
      tone={count === 0 ? "emerald" : "amber"}
      dot
      className="whitespace-nowrap tabular-nums text-[11px] font-medium tracking-normal"
    >
      {count === 0 ? "All Satisfied" : `${count} Pending Action`}
    </Badge>
  );
}
