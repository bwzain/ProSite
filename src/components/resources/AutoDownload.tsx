"use client";

import { useEffect } from "react";

export function AutoDownload({ slug }: { slug: string }) {
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const link = document.createElement("a");
      link.href = `/resources/${slug}/file`;
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
    }, 0);

    return () => window.clearTimeout(timeout);
  }, [slug]);

  return null;
}
