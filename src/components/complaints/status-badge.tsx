import { Badge } from "@/components/ui/badge";
import { STATUS_LABEL, type ComplaintStatus } from "@/lib/complaint-labels";

export function ComplaintStatusBadge({ status }: { status: ComplaintStatus }) {
  const variant = status === "open" ? "gold" : status === "in_progress" ? "secondary" : "outline";
  return <Badge variant={variant}>{STATUS_LABEL[status]}</Badge>;
}
