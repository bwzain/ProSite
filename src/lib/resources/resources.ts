import { toHttpsUrl } from "@/lib/safeUrl";

export interface Resource {
  id: string;
  title: string;
  tagline: string;
  slug: string;
  fileName: string;
}

export interface ResourceDownload {
  fileName: string;
  fileUrl: string;
}

const NOTION_VERSION = "2022-06-28";
const PAGE_SIZE = 100;
const SLUG_PATTERN = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/;

export type ResourcesNotice = "missing_config" | "not_shared" | "unavailable" | null;

export interface ResourcesPageData {
  resources: Resource[];
  notice: ResourcesNotice;
}

type NotionRichText = { plain_text?: string };

type NotionFile = {
  name?: string;
  type?: string;
  file?: { url?: string };
  external?: { url?: string };
};

type NotionProperty = {
  type?: string;
  title?: NotionRichText[];
  rich_text?: NotionRichText[];
  files?: NotionFile[];
};

type NotionPage = {
  id: string;
  properties?: Record<string, NotionProperty>;
};

type NotionQueryResponse = {
  results?: NotionPage[];
  has_more?: boolean;
  next_cursor?: string | null;
};

type MappedResource = Resource & { fileUrl: string };

function richTextPlain(richText: NotionRichText[] | undefined): string {
  if (!richText?.length) return "";
  return richText.map((part) => part.plain_text ?? "").join("").trim();
}

export type ResourceFileKind = "pdf" | "doc" | "spreadsheet" | "image" | "video";

const FILE_KIND_BY_EXTENSION: Record<string, ResourceFileKind> = {
  pdf: "pdf",
  doc: "doc",
  docx: "doc",
  xls: "spreadsheet",
  xlsx: "spreadsheet",
  csv: "spreadsheet",
  ods: "spreadsheet",
  png: "image",
  jpg: "image",
  jpeg: "image",
  gif: "image",
  webp: "image",
  svg: "image",
  mp4: "video",
  mov: "video",
  webm: "video",
  m4v: "video",
};

export function resourceFileKind(fileName: string): ResourceFileKind | null {
  const extension = fileName.split(".").pop()?.trim().toLowerCase() ?? "";
  if (!extension || extension === fileName.trim().toLowerCase()) return null;
  return FILE_KIND_BY_EXTENSION[extension] ?? null;
}

export function isResourceSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug);
}

function normalizeSlug(raw: string): string | null {
  const slug = raw.trim().toLowerCase();
  if (!isResourceSlug(slug)) return null;
  return slug;
}

function firstHttpsFile(prop: NotionProperty | undefined): { url: string; name: string } | null {
  const file = prop?.files?.[0];
  if (!file) return null;
  const url = toHttpsUrl(file.file?.url || file.external?.url || "");
  if (!url) return null;
  const name = (file.name || "").trim() || "download";
  return { url, name };
}

function mapPage(page: NotionPage): MappedResource | null {
  const props = page.properties ?? {};
  const titleProp = props.Title;
  const taglineProp = props.Tagline;
  const slugProp = props.Slug;
  const file = firstHttpsFile(props.File);

  const title =
    titleProp?.type === "title" ? richTextPlain(titleProp.title) : "";
  const tagline =
    taglineProp?.type === "rich_text" ? richTextPlain(taglineProp.rich_text) : "";
  const slugRaw =
    slugProp?.type === "rich_text" ? richTextPlain(slugProp.rich_text) : "";
  const slug = normalizeSlug(slugRaw);

  if (!page.id || !file) return null;
  if (!slug) {
    if (slugRaw) {
      console.warn(`Skipping resource with invalid slug "${slugRaw}".`);
    }
    return null;
  }

  return {
    id: page.id,
    title: title || "Untitled resource",
    tagline,
    slug,
    fileName: file.name,
    fileUrl: file.url,
  };
}

async function queryPublishedPages(
  apiKey: string,
  databaseId: string,
  startCursor: string | undefined,
  noStore: boolean,
): Promise<NotionQueryResponse> {
  const res = await fetch(
    `https://api.notion.com/v1/databases/${databaseId}/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Notion-Version": NOTION_VERSION,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        filter: {
          property: "Status",
          select: { equals: "Published" },
        },
        sorts: [{ property: "Title", direction: "ascending" }],
        page_size: PAGE_SIZE,
        ...(startCursor ? { start_cursor: startCursor } : {}),
      }),
      ...(noStore ? { cache: "no-store" as const } : { next: { revalidate: 300 } }),
    },
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Notion API returned HTTP ${res.status}: ${errText}`);
  }

  return res.json();
}

async function loadPublished(noStore: boolean): Promise<MappedResource[]> {
  const notionApiKey = process.env.NOTION_API_KEY;
  const databaseId = process.env.NOTION_RESOURCES_DATABASE_ID;

  if (!notionApiKey || !databaseId) {
    console.warn(
      "Notion API key or resources database ID missing. Returning no resources.",
    );
    return [];
  }

  const resources: MappedResource[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;

  do {
    const data = await queryPublishedPages(notionApiKey, databaseId, cursor, noStore);
    for (const page of data.results ?? []) {
      const mapped = mapPage(page);
      if (!mapped) continue;
      if (seen.has(mapped.slug)) {
        console.warn(`Skipping duplicate resource slug "${mapped.slug}".`);
        continue;
      }
      seen.add(mapped.slug);
      resources.push(mapped);
    }
    cursor = data.has_more ? data.next_cursor ?? undefined : undefined;
  } while (cursor);

  return resources;
}

function toCard(resource: MappedResource): Resource {
  return {
    id: resource.id,
    title: resource.title,
    tagline: resource.tagline,
    slug: resource.slug,
    fileName: resource.fileName,
  };
}

function noticeFor(error: unknown): Exclude<ResourcesNotice, null> {
  const message = error instanceof Error ? error.message : "";
  if (message.includes("object_not_found")) return "not_shared";
  return "unavailable";
}

export async function getResourcesPageData(): Promise<ResourcesPageData> {
  const notionApiKey = process.env.NOTION_API_KEY;
  const databaseId = process.env.NOTION_RESOURCES_DATABASE_ID;
  if (!notionApiKey || !databaseId) {
    return { resources: [], notice: "missing_config" };
  }

  try {
    const resources = await loadPublished(false);
    return { resources: resources.map(toCard), notice: null };
  } catch (error) {
    console.warn("Error fetching Notion resources:", error);
    return { resources: [], notice: noticeFor(error) };
  }
}

export async function getPublishedResources(): Promise<Resource[]> {
  const data = await getResourcesPageData();
  return data.resources;
}

export async function getResourceBySlug(slug: string): Promise<Resource | null> {
  if (!isResourceSlug(slug)) return null;
  const resources = await getPublishedResources();
  return resources.find((resource) => resource.slug === slug) ?? null;
}

export async function getResourceDownload(slug: string): Promise<ResourceDownload | null> {
  if (!isResourceSlug(slug)) return null;
  try {
    const resources = await loadPublished(true);
    const match = resources.find((resource) => resource.slug === slug);
    if (!match) return null;
    return { fileName: match.fileName, fileUrl: match.fileUrl };
  } catch (error) {
    console.warn("Error fetching Notion resource file:", error);
    return null;
  }
}
