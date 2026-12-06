import React, { Suspense } from "react";
import { StudyHub } from "@/components/StudyHub";

export default function StudyPage() {
  return (
    <Suspense
      fallback={
        <div className="container page-shell">
          <div className="paper-card" style={{ padding: 24 }}>
            Loading Study Arena...
          </div>
        </div>
      }
    >
      <StudyHub />
    </Suspense>
  );
}
