"use client";

import { useState, useTransition } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { replyComplaint } from "@/app/complaints/actions";
import { Button } from "@/components/ui/button";

export function ReplyForm({ id, placeholder }: { id: string; placeholder: string }) {
  const [body, setBody] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const result = await replyComplaint(id, body);
          if (!result.ok) setError(result.error);
          else {
            setError(undefined);
            setBody("");
            toast.success("ส่งข้อความแล้ว");
          }
        });
      }}
    >
      <label htmlFor="reply" className="text-sm font-medium">ตอบกลับ</label>
      <textarea
        id="reply"
        rows={4}
        maxLength={3000}
        value={body}
        placeholder={placeholder}
        onChange={(e) => setBody(e.target.value)}
        aria-invalid={!!error}
        aria-describedby={error ? "reply-error" : undefined}
        className="w-full rounded-lg border border-input bg-background px-3 py-2 text-[15px] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || !body.trim()}>
          <Send aria-hidden />
          {pending ? "กำลังส่ง…" : "ส่งข้อความ"}
        </Button>
        {error && <p id="reply-error" role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
    </form>
  );
}
