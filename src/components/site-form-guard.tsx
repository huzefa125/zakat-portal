"use client";

import { useMessages } from "next-intl";
import { FormGuard } from "./form-guard";

/** The form guard in the visitor's language, for the donor site. */
export function SiteFormGuard() {
  return <FormGuard messages={useMessages().Errors} />;
}
