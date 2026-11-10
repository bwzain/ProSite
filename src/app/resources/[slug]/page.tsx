import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { AutoDownload } from "@/components/resources/AutoDownload";
import { getPublishedResources, getResourceBySlug, isResourceSlug } from "@/lib/resources/resources";

export const revalidate = 300;

const SHARE_IMAGE = "/images/self-portrait.png";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateStaticParams() {
  const resources = await getPublishedResources();
  return resources.map((resource) => ({ slug: resource.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const resource = await getResourceBySlug(slug);
  if (!resource) {
    return { title: "Resource not found" };
  }

  const description = resource.tagline || resource.title;
  const path = `/resources/${resource.slug}`;

  return {
    title: resource.title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: resource.title,
      description,
      url: path,
      images: [{ url: SHARE_IMAGE, alt: "William Zain" }],
    },
    twitter: {
      card: "summary_large_image",
      title: resource.title,
      description,
      images: [SHARE_IMAGE],
    },
  };
}

export default async function ResourcePage({ params }: PageProps) {
  const { slug } = await params;
  if (!isResourceSlug(slug)) {
    notFound();
  }

  const resource = await getResourceBySlug(slug);
  if (!resource) {
    notFound();
  }

  return (
    <div className="pt-16">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        <AutoDownload slug={resource.slug} />
        <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            Resource
          </p>
          <div className="space-y-3">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {resource.title}
            </h1>
            {resource.tagline ? (
              <p className="text-base leading-relaxed text-slate-600 dark:text-slate-400">
                {resource.tagline}
              </p>
            ) : null}
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Your download should start automatically. If it does not, use the button below.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href={`/resources/${resource.slug}/file`}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download
            </a>
            <Link
              href="/resources"
              className="text-sm font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300"
            >
              All resources
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
