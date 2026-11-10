import type { Metadata } from "next";
import { getResourcesPageData } from "@/lib/resources/resources";
import { ResourceTiles } from "@/components/resources/ResourceTiles";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Resources",
  description: "Downloadable guides and documents from William Zain.",
  alternates: { canonical: "/resources" },
};

export default async function ResourcesPage() {
  const { resources, notice } = await getResourcesPageData();

  return (
    <div className="pt-16">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-10 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            Library
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Resources
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Guides and documents you can download.
          </p>
        </div>
        {notice === "not_shared" ? (
          <div className="rounded-xl border border-amber-300/60 bg-amber-50/80 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
            <p className="font-semibold">Notion cannot see this database yet</p>
            <p className="mt-2">
              Open <strong>Downloadable Resources</strong> in Notion, choose <strong>⋯ → Connections</strong>,
              and add <strong>ZainNotionAPI</strong>. The published file is already in that database.
            </p>
          </div>
        ) : notice === "missing_config" ? (
          <div className="rounded-xl border border-amber-300/60 bg-amber-50/80 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
            <p className="font-semibold">Resources database is not configured</p>
            <p className="mt-2">
              Set <code className="text-xs">NOTION_RESOURCES_DATABASE_ID</code> for this environment and redeploy.
            </p>
          </div>
        ) : notice === "unavailable" ? (
          <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500 dark:border-slate-700 dark:text-slate-400">
            Resources are temporarily unavailable.
          </p>
        ) : (
          <ResourceTiles resources={resources} />
        )}
      </div>
    </div>
  );
}
