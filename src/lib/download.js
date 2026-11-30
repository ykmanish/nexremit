/** Fetches a PDF from our API and saves it with the server's file name (browser only). */
export async function downloadPdf(url) {
  const res = await fetch(url);
  if (!res.ok || !res.headers.get("content-type")?.includes("pdf")) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? "Couldn't build the PDF.");
  }
  const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "nexarrow-remit.pdf";
  const href = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 10_000);
}
