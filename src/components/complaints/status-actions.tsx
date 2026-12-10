"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { setComplaintStatus } from "@/app/complaints/actions";
import { Button } from "@/components/ui/button";
import { STATUS_LABEL, type ComplaintStatus } from "@/lib/complaint-labels";

const ORDER: ComplaintStatus[] = ["open", "in_progress", "resolved", "closed"];

/** Admin only: move the complaint along. The customer and shop are notified. */
export function StatusActions({ id, status }: { id: string; status: ComplaintStatus }) {
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="เปลี่ยนสถานะ">
      {ORDER.filter((s) => s !== status).map((s) => (
        <Button
          key={s}
          size="sm"
          variant={s === "resolved" ? "default" : "outline"}
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await setComplaintStatus(id, s);
              if (!result.ok) toast.error(result.error);
              else toast.success(`เปลี่ยนเป็น "${STATUS_LABEL[s]}" แล้ว`);
            })
          }
        >
          {STATUS_LABEL[s]}
        </Button>
      ))}
    </div>
  );
}
