import { notFound } from "next/navigation";

// Unknown addresses fall through to the translated "Page not found" page.
export default function CatchAllPage() {
  notFound();
}
