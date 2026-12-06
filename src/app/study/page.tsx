import React, { Suspense } from "react";
import { StudyHub } from "@/components/StudyHub";
import { StudyPageSkeleton } from "@/components/Skeletons";

export default function StudyPage() {
  return (
    <Suspense fallback={<StudyPageSkeleton />}>
      <StudyHub />
    </Suspense>
  );
}
