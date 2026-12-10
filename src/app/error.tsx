"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-md space-y-4 rounded-xl border bg-card p-8 text-center">
      <h1 className="text-3xl font-bold">มีบางอย่างผิดพลาด</h1>
      <p className="text-muted-foreground">โหลดหน้านี้ไม่สำเร็จ ลองใหม่อีกครั้ง</p>
      <Button size="lg" onClick={() => retry()}>
        ลองใหม่
      </Button>
    </div>
  );
}
