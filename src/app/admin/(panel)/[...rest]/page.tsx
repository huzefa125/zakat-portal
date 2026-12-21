import { notFound } from "next/navigation";

/** Any unknown address here shows "Page not found" inside the menu. */
export default function UnknownPage() {
  notFound();
}
