import Link from "next/link";
import { File, FileImage, FileSpreadsheet, FileText, FileVideo, type LucideIcon } from "lucide-react";
import { resourceFileKind, type Resource, type ResourceFileKind } from "@/lib/resources/resources";

function PdfFileIcon({ className, label }: { className?: string; label: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={label}
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      <text
        x="12"
        y="17.5"
        textAnchor="middle"
        fill="currentColor"
        stroke="none"
        fontSize="6"
        fontWeight="700"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        PDF
      </text>
    </svg>
  );
}

const FILE_KIND_ICON: Partial<Record<ResourceFileKind, LucideIcon>> = {
  doc: FileText,
  spreadsheet: FileSpreadsheet,
  image: FileImage,
  video: FileVideo,
};

const FILE_KIND_LABEL: Record<ResourceFileKind, string> = {
  pdf: "PDF file",
  doc: "Document",
  spreadsheet: "Spreadsheet",
  image: "Image",
  video: "Video",
};

function ResourceFileIcon({ fileName }: { fileName: string }) {
  const kind = resourceFileKind(fileName);
  const label = kind ? FILE_KIND_LABEL[kind] : "File";
  if (kind === "pdf") {
    return <PdfFileIcon className="h-5 w-5" label={label} />;
  }
  const Icon = (kind && FILE_KIND_ICON[kind]) || File;
  return <Icon className="h-5 w-5" aria-label={label} />;
}

function ResourceTile({ resource }: { resource: Resource }) {
  return (
    <Link
      href={`/resources/${resource.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-sky-700"
    >
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-600 dark:border-sky-900 dark:bg-sky-950/50 dark:text-sky-400">
          <ResourceFileIcon fileName={resource.fileName} />
        </div>
        <h3 className="text-lg font-semibold text-slate-900 group-hover:text-sky-600 dark:text-white dark:group-hover:text-sky-400">
          {resource.title}
        </h3>
        {resource.tagline ? (
          <p className="line-clamp-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {resource.tagline}
          </p>
        ) : null}
        <span className="mt-auto pt-2 text-sm font-medium text-sky-600 dark:text-sky-400">
          Download
        </span>
      </div>
    </Link>
  );
}

export function ResourceTiles({ resources }: { resources: Resource[] }) {
  if (!resources.length) {
    return (
      <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500 dark:border-slate-700 dark:text-slate-400">
        No downloadable resources published yet.
      </p>
    );
  }

  return (
    <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
      {resources.map((resource) => (
        <ResourceTile key={resource.id} resource={resource} />
      ))}
    </div>
  );
}
