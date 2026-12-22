"use client";

import { FAILED, ProblemPage } from "@/components/admin/problem-page";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return <ProblemPage {...FAILED} home="/admin" retry={retry} />;
}
