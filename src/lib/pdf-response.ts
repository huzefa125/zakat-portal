/** A PDF the browser saves rather than shows, and never caches. */
export function pdfResponse(pdf: Uint8Array, filename: string) {
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

export const fail = (error: string, status: number) =>
  Response.json({ error }, { status });
