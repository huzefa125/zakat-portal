import { ProblemPage } from "@/components/admin/problem-page";

export default function NotFound() {
  return (
    <ProblemPage
      title="Page not found"
      text="This page does not exist, or it was removed. Check the address, or go back to the start page."
      home="/admin"
    />
  );
}
