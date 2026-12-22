import {
  ArrowLeft,
  Banknote,
  Building2,
  FileText,
  Gavel,
  Megaphone,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  FlagList,
  flagCounts,
  ReadFacts,
} from "@/components/admin/document-check";
import { usd, when } from "@/components/admin/format";
import {
  OrgStatusBadge,
  ReviewBadge,
} from "@/components/admin/org-status-badge";
import { SectionCard } from "@/components/admin/section-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { can, currentAdmin } from "@/modules/admin";
import {
  bankCodeLabel,
  countryName,
  DOCUMENT_LABELS,
  organizationDetail,
} from "@/modules/orgs";
import { decideOrganizationAction, recheckDocumentAction } from "../actions";

export const metadata: Metadata = { title: "Organization" };

export default function OrganizationPage({
  params,
  searchParams,
}: PageProps<"/admin/organizations/[id]">) {
  return (
    <div className="flex flex-col gap-4">
      <Button variant="ghost" size="sm" className="w-fit" asChild>
        <Link href="/admin/organizations">
          <ArrowLeft /> All organizations
        </Link>
      </Button>
      <Suspense fallback={<Skeleton className="h-[40rem] rounded-xl" />}>
        <Detail params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words text-sm">{value || "-"}</dd>
    </div>
  );
}

async function Detail({
  params,
  searchParams,
}: Pick<PageProps<"/admin/organizations/[id]">, "params" | "searchParams">) {
  const { id } = await params;
  const [org, admin, query] = await Promise.all([
    organizationDetail(id),
    currentAdmin(),
    searchParams,
  ]);
  if (!org) notFound();
  const manage = can(admin, "organizations.manage");
  // A refused decision (e.g. no note) is shown in the Decision card.
  const error =
    typeof query.decisionError === "string" ? query.decisionError : null;
  const india = org.country === "IN";

  const money = [
    { label: "Raised", value: usd(org.raisedCents) },
    { label: "Gifts", value: String(org.giftCount) },
    { label: "Campaigns", value: String(org.campaigns.length) },
  ];

  return (
    <>
      {typeof query.error === "string" && (
        <p className="rounded-lg border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">
          {query.error}
        </p>
      )}

      <section className="rounded-xl border bg-card p-4 shadow-xs md:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold">{org.name}</h1>
          <OrgStatusBadge status={org.status} />
          {can(admin, "donations.view") && (
            <Button variant="outline" size="sm" className="ml-auto" asChild>
              <Link href={`/admin/donations?org=${org.id}`}>Donations</Link>
            </Button>
          )}
        </div>
        {org.reviewNote && (
          <p className="mt-2 text-sm text-muted-foreground">
            Last note: {org.reviewNote}
          </p>
        )}
        <dl className="mt-4 grid gap-4 border-t pt-4 sm:grid-cols-3">
          {money.map((f) => (
            <div key={f.label}>
              <dt className="text-xs text-muted-foreground">{f.label}</dt>
              <dd className="mt-0.5 text-sm font-medium tabular-nums">
                {f.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard icon={Building2} title="Details">
          <dl className="grid gap-3 sm:grid-cols-2">
            <Fact label="Country" value={countryName(org.country)} />
            <Fact label="Registration number" value={org.registrationNumber} />
            {india ? (
              <Fact label="FCRA number" value={org.fcraNumber} />
            ) : (
              <Fact label="Charity / tax number" value={org.charityNumber} />
            )}
            <Fact label="Email" value={org.email} />
            <Fact label="Phone" value={org.phone} />
            <Fact label="Website" value={org.website} />
            <div className="sm:col-span-2">
              <Fact label="Address" value={org.address} />
            </div>
            <div className="sm:col-span-2">
              <Fact
                label="Portal users"
                value={org.members
                  .map((m) => `${m.user.name} <${m.user.email}>`)
                  .join(", ")}
              />
            </div>
            <Fact
              label="Sent"
              value={org.submittedAt ? when(org.submittedAt) : null}
            />
          </dl>
        </SectionCard>

        <div className="flex flex-col gap-4">
          <SectionCard
            icon={Users}
            title={`Owners and trustees (${org.people.length})`}
            bodyClassName="p-0"
          >
            {org.people.length ? (
              <ul className="divide-y text-sm">
                {org.people.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 px-4 py-2">
                    <span className="font-medium">{p.name}</span>
                    <span className="text-muted-foreground">
                      {p.role === "OWNER" ? "Owner" : "Trustee"}
                    </span>
                    {p.usedByOthers.length > 0 && (
                      <span className="rounded bg-red-50 px-1.5 py-0.5 text-xs text-red-800">
                        Same ID file used by: {p.usedByOthers.join(", ")}
                      </span>
                    )}
                    {p.url ? (
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noreferrer"
                        className="ml-auto underline"
                      >
                        View ID
                      </a>
                    ) : (
                      <span className="ml-auto text-xs text-muted-foreground">
                        Link unavailable
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="p-4 text-sm text-muted-foreground">None added.</p>
            )}
          </SectionCard>

          <SectionCard
            icon={FileText}
            title={`Documents (${org.documents.length})`}
            bodyClassName="p-0"
          >
            {org.missingDocuments.length > 0 && (
              <p className="border-b px-4 py-2 text-sm text-destructive">
                Missing:{" "}
                {org.missingDocuments.map((k) => DOCUMENT_LABELS[k]).join("; ")}
              </p>
            )}
            {org.documents.length > 0 && (
              <AiSummary flags={org.documents.map((d) => d.flags)} />
            )}
            <ul className="divide-y text-sm">
              {org.documents.map((d) => (
                <li key={d.id} className="flex flex-col gap-2 px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="font-medium">
                      {DOCUMENT_LABELS[d.kind]}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {d.fileName}
                    </span>
                    {d.url ? (
                      <a
                        href={d.url}
                        target="_blank"
                        rel="noreferrer"
                        className="ml-auto underline"
                      >
                        View original
                      </a>
                    ) : (
                      <span className="ml-auto text-xs text-muted-foreground">
                        Link unavailable
                      </span>
                    )}
                  </div>
                  {d.read && <ReadFacts read={d.read} />}
                  <FlagList flags={d.flags} />
                  {manage && d.checkStatus !== "PENDING" && (
                    <form action={recheckDocumentAction}>
                      <input type="hidden" name="documentId" value={d.id} />
                      <Button variant="ghost" size="sm" className="h-7 px-2">
                        Check again
                      </Button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
            <p className="px-4 py-2 text-xs text-muted-foreground">
              Links work for 10 minutes; reload the page for new ones.
            </p>
          </SectionCard>
        </div>
      </div>

      <SectionCard icon={Banknote} title="Bank account">
        <dl className="grid gap-3 sm:grid-cols-3">
          <Fact label="Name on account" value={org.bankAccountName} />
          <Fact label="Bank" value={org.bankName} />
          <Fact
            label="Account number"
            value={
              org.bankAccountNumber ??
              (org.bankAccountLast4 ? `Ending ${org.bankAccountLast4}` : null)
            }
          />
          <Fact label={bankCodeLabel(org.country)} value={org.bankCode} />
          <Fact label="SWIFT / BIC" value={org.bankSwift} />
        </dl>
        <p className="mt-3 text-xs text-muted-foreground">
          {manage
            ? "Before sending money, confirm these details with the organization by phone, on a number from its documents."
            : "Only admins who can manage organizations see the full account number."}
        </p>
      </SectionCard>

      {manage &&
        (org.status === "SUBMITTED" ||
          org.status === "NEEDS_INFO" ||
          org.status === "APPROVED" ||
          org.status === "SUSPENDED") && (
          <div id="decision" className="scroll-mt-20">
            <SectionCard icon={Gavel} title="Decision">
              <form
                action={decideOrganizationAction}
                className="flex flex-col gap-3"
              >
                <input type="hidden" name="id" value={org.id} />
                <input
                  type="hidden"
                  name="seenAt"
                  value={org.updatedAt.toISOString()}
                />
                <Textarea
                  name="note"
                  rows={3}
                  aria-label="Note to the organization"
                  placeholder="Note to the organization (needed to send back, reject or suspend)"
                  // A refused decision brings the cursor straight back here.
                  autoFocus={Boolean(error)}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? "decision-error" : undefined}
                />
                {error && (
                  <p
                    id="decision-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {error}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  {(org.status === "SUBMITTED" ||
                    org.status === "SUSPENDED") && (
                    <Button name="decision" value="approve" size="sm">
                      {org.status === "SUSPENDED" ? "Reinstate" : "Approve"}
                    </Button>
                  )}
                  {org.status === "SUBMITTED" && (
                    <Button
                      name="decision"
                      value="info"
                      size="sm"
                      variant="outline"
                    >
                      Ask to resubmit
                    </Button>
                  )}
                  {(org.status === "SUBMITTED" ||
                    org.status === "NEEDS_INFO") && (
                    <Button
                      name="decision"
                      value="reject"
                      size="sm"
                      variant="outline"
                    >
                      Reject
                    </Button>
                  )}
                  {org.status === "APPROVED" && (
                    <Button
                      name="decision"
                      value="suspend"
                      size="sm"
                      variant="destructive"
                    >
                      Suspend
                    </Button>
                  )}
                </div>
              </form>
            </SectionCard>
          </div>
        )}

      <SectionCard
        icon={Megaphone}
        title={`Campaigns (${org.campaigns.length})`}
        bodyClassName="p-0"
      >
        {org.campaigns.length ? (
          <ul className="divide-y text-sm">
            {org.campaigns.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-4 py-2">
                <Link
                  href={`/admin/campaigns/${c.id}`}
                  className="font-medium hover:underline"
                >
                  {c.title}
                </Link>
                {c.isActive ? (
                  <span className="text-xs text-muted-foreground">Live</span>
                ) : (
                  <ReviewBadge review={c.review} />
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-4 text-sm text-muted-foreground">No campaigns yet.</p>
        )}
      </SectionCard>
    </>
  );
}

/** One line on how the AI check went across all documents. */
function AiSummary({ flags }: { flags: Parameters<typeof flagCounts>[0] }) {
  const { danger, warn } = flagCounts(flags);
  return (
    <p
      className={`border-b px-4 py-2 text-xs ${danger ? "bg-red-50 text-red-800" : warn ? "bg-amber-50 text-amber-900" : "text-muted-foreground"}`}
    >
      {danger || warn
        ? `AI check: ${danger} serious and ${warn} minor ${danger + warn === 1 ? "issue" : "issues"}. `
        : "AI check: nothing unusual found. "}
      The AI can be wrong, so open the originals before you decide.
    </p>
  );
}
