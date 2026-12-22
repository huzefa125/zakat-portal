import type {
  DocCheckStatus,
  OrgDocumentKind,
  Prisma,
} from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { documentFlags, type Flag, type OrgFacts } from "./document-flags";

type Doc = {
  id: string;
  kind: OrgDocumentKind;
  sha256: string;
  checkStatus: DocCheckStatus;
  extracted: Prisma.JsonValue;
};

type Person = { id: string; sha256: string };

/**
 * Flags for each document of an organization, and the other organizations
 * that uploaded the same ID document as each owner or trustee.
 */
export async function reviewFiles(
  org: OrgFacts & { id: string; documents: Doc[]; people: Person[] },
) {
  const hashes = [
    ...new Set(
      [...org.documents, ...org.people].map((f) => f.sha256).filter(Boolean),
    ),
  ];
  const elsewhere = new Map<string, Set<string>>();
  if (hashes.length) {
    const where = { sha256: { in: hashes }, organizationId: { not: org.id } };
    const select = { sha256: true, organization: { select: { name: true } } };
    const [docs, people] = await Promise.all([
      db().orgDocument.findMany({ where, select }),
      db().orgPerson.findMany({ where, select }),
    ]);
    for (const f of [...docs, ...people]) {
      const names = elsewhere.get(f.sha256) ?? new Set<string>();
      names.add(f.organization.name);
      elsewhere.set(f.sha256, names);
    }
  }
  const others = (sha256: string) =>
    sha256 ? [...(elsewhere.get(sha256) ?? [])] : [];
  const count = (sha256: string) =>
    org.documents.filter((d) => d.sha256 === sha256).length;

  const documents = new Map<string, Flag[]>();
  for (const d of org.documents) {
    documents.set(
      d.id,
      documentFlags(
        {
          kind: d.kind,
          checkStatus: d.checkStatus,
          extracted: d.extracted,
          usedByOthers: others(d.sha256),
          usedTwiceHere: Boolean(d.sha256) && count(d.sha256) > 1,
        },
        org,
      ),
    );
  }
  const people = new Map<string, string[]>();
  for (const p of org.people) people.set(p.id, others(p.sha256));
  return { documents, people };
}
