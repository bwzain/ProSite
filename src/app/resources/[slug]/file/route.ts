import { NextResponse } from "next/server";
import { getResourceDownload, isResourceSlug } from "@/lib/resources/resources";
import { toHttpsUrl } from "@/lib/safeUrl";

export const dynamic = "force-dynamic";

const EXTENSION_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  txt: "text/plain; charset=utf-8",
  csv: "text/csv; charset=utf-8",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  zip: "application/zip",
};

function contentTypeFor(fileName: string, upstreamType: string | null): string {
  if (upstreamType && !upstreamType.toLowerCase().includes("text/html")) {
    return upstreamType;
  }
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  return EXTENSION_TYPES[extension] ?? "application/octet-stream";
}

function contentDisposition(fileName: string): string {
  const cleaned = fileName.replace(/[\r\n"]/g, "").trim() || "download";
  const ascii = cleaned.replace(/[^\x20-\x7E]/g, "_").replace(/[";\\]/g, "_");
  const encoded = encodeURIComponent(cleaned);
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  if (!isResourceSlug(slug)) {
    return new NextResponse("Not found", { status: 404 });
  }

  const download = await getResourceDownload(slug);
  if (!download) {
    return new NextResponse("Not found", { status: 404 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(download.fileUrl, { cache: "no-store", redirect: "follow" });
  } catch (error) {
    console.error("Resource file fetch failed:", error);
    return new NextResponse("Download unavailable", { status: 502 });
  }

  if (!upstream.ok || !upstream.body) {
    return new NextResponse("Download unavailable", { status: 502 });
  }
  if (upstream.url && !toHttpsUrl(upstream.url)) {
    return new NextResponse("Download unavailable", { status: 502 });
  }

  const headers = new Headers();
  headers.set("Content-Type", contentTypeFor(download.fileName, upstream.headers.get("content-type")));
  headers.set("Content-Disposition", contentDisposition(download.fileName));
  headers.set("Cache-Control", "private, no-store");
  headers.set("X-Content-Type-Options", "nosniff");

  const length = upstream.headers.get("content-length");
  if (length && /^\d+$/.test(length)) {
    headers.set("Content-Length", length);
  }

  return new NextResponse(upstream.body, { status: 200, headers });
}
