"use client";

import { FAILED, ProblemPage } from "@/components/admin/problem-page";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return <ProblemPage {...FAILED} home="/org" retry={retry} />;
}
