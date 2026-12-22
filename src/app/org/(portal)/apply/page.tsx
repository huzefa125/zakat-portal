import { Building2, FileText, Send, Users } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { FlagList } from "@/components/admin/document-check";
import { when } from "@/components/admin/format";
import { OrgStatusBadge } from "@/components/admin/org-status-badge";
import { SectionCard } from "@/components/admin/section-card";
import {
  AddDocumentForm,
  AddPersonForm,
  DetailsForm,
  StartForm,
  SubmitApplication,
} from "@/components/org/application-forms";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  COUNTRIES,
  DOCUMENT_LABELS,
  myApplication,
  requireOrgUser,
} from "@/modules/orgs";
import { removeDocumentAction, removePersonAction } from "../actions";

export const metadata: Metadata = { title: "Application" };

export default function ApplyPage() {
  return (
    <Suspense fallback={<Skeleton className="h-[40rem] rounded-xl" />}>
      <Application />
    </Suspense>
  );
}

async function Application() {
  const user = await requireOrgUser();
  if (!user.organizationId) {
    return (
      <SectionCard icon={Building2} title="Register your organization">
        <p className="mb-4 max-w-xl text-sm text-muted-foreground">
          Start with your organization&apos;s legal name and country. Next you
          add its details, owners and trustees, and documents, and send it for
          review.
        </p>
        <StartForm countries={COUNTRIES} />
      </SectionCard>
    );
  }

  const { org, editable, documentChoices, missingDocuments, documentFlags } =
    await myApplication();
  const india = org.country === "IN";
  const ready =
    editable &&
    org.address.length > 0 &&
    org.bankAccountLast4.length > 0 &&
    org.people.length > 0 &&
    missingDocuments.length === 0;

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-xl border bg-card p-4 shadow-xs md:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold">{org.name}</h1>
          <OrgStatusBadge status={org.status} />
        </div>
        {org.status === "NEEDS_INFO" && org.reviewNote && (
          <p className="mt-3 rounded-lg border border-destructive/40 px-3 py-2 text-sm">
            <span className="font-medium">Our team needs: </span>
            {org.reviewNote}
          </p>
        )}
        {!editable && (
          <p className="mt-3 text-sm text-muted-foreground">
            {org.submittedAt ? `Sent ${when(org.submittedAt)}. ` : ""}
            The application can&apos;t be changed while it is reviewed or after
            approval. Contact us if something needs updating.
          </p>
        )}
      </section>

      <SectionCard icon={Building2} title="1. Organization details">
        <DetailsForm
          values={{
            name: org.name,
            country: org.country,
            address: org.address,
            registrationNumber: org.registrationNumber,
            fcraNumber: org.fcraNumber,
            charityNumber: org.charityNumber,
            website: org.website,
            phone: org.phone,
            email: org.email,
            bankAccountName: org.bankAccountName,
            bankName: org.bankName,
            bankAccountLast4: org.bankAccountLast4,
            bankCode: org.bankCode,
            bankSwift: org.bankSwift,
          }}
          countries={COUNTRIES}
          disabled={!editable}
        />
      </SectionCard>

      <SectionCard icon={Users} title="2. Owners and trustees">
        <p className="mb-3 text-sm text-muted-foreground">
          Add everyone who owns or runs the organization, each with an ID
          document (passport, national ID{india ? ", Aadhaar or PAN" : ""}).
        </p>
        {org.people.length > 0 && (
          <ul className="mb-4 divide-y rounded-lg border text-sm">
            {org.people.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-3 py-2">
                <span className="font-medium">{p.name}</span>
                <span className="text-muted-foreground">
                  {p.role === "OWNER" ? "Owner" : "Trustee"}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {p.idFileName}
                </span>
                {editable && (
                  <form action={removePersonAction} className="ml-auto">
                    <input type="hidden" name="id" value={p.id} />
                    <Button variant="ghost" size="sm">
                      Remove
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
        {editable && <AddPersonForm />}
      </SectionCard>

      <SectionCard icon={FileText} title="3. Documents">
        {missingDocuments.length > 0 && editable && (
          <p className="mb-3 text-sm">
            Still needed:{" "}
            {missingDocuments.map((k) => DOCUMENT_LABELS[k]).join("; ")}.
          </p>
        )}
        {org.documents.length > 0 && (
          <ul className="mb-4 divide-y rounded-lg border text-sm">
            {org.documents.map((d) => (
              <li key={d.id} className="flex flex-col gap-2 px-3 py-2">
                <div className="flex items-center gap-3">
                  <span className="font-medium">{DOCUMENT_LABELS[d.kind]}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {d.fileName}
                  </span>
                  {editable && (
                    <form action={removeDocumentAction} className="ml-auto">
                      <input type="hidden" name="id" value={d.id} />
                      <Button variant="ghost" size="sm">
                        Remove
                      </Button>
                    </form>
                  )}
                </div>
                <FlagList flags={documentFlags[d.id] ?? []} />
              </li>
            ))}
          </ul>
        )}
        {editable && (
          <AddDocumentForm
            next={missingDocuments[0]}
            // Kinds already uploaded drop out; "other" can be added again.
            choices={documentChoices
              .filter(
                (k) =>
                  k === "OTHER" || !org.documents.some((d) => d.kind === k),
              )
              .map((k) => ({ value: k, label: DOCUMENT_LABELS[k] }))}
          />
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          Documents are stored privately and only our review team can open them.
        </p>
      </SectionCard>

      {editable && (
        <SectionCard icon={Send} title="4. Send for review">
          <p className="mb-3 text-sm text-muted-foreground">
            {ready
              ? "Everything is in. After you send it, our team reviews your application and emails you the result."
              : "Save the details (bank account included), add at least one owner or trustee and upload every required document to send the application."}
          </p>
          <SubmitApplication
            ready={ready}
            resubmit={org.status === "NEEDS_INFO"}
          />
        </SectionCard>
      )}
    </div>
  );
}
