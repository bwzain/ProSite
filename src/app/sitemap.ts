import type { MetadataRoute } from "next";
import { getPublishedResources } from "@/lib/resources/resources";
import { getSiteUrl } from "@/lib/siteUrl";

const PATHS = [
  "/",
  "/about",
  "/creations",
  "/blog",
  "/case-studies",
  "/resources",
  "/discovery",
  "/websites",
  "/accomplishments",
  "/contact",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteUrl();
  const resources = await getPublishedResources();
  const paths = [
    ...PATHS,
    ...resources.map((resource) => `/resources/${resource.slug}`),
  ];

  return paths.map((path) => ({
    url: `${base}${path}`,
    lastModified: new Date(),
    changeFrequency: "weekly",
    priority: path === "/" ? 1 : 0.8,
  }));
}
