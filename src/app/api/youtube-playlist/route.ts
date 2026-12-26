import { NextResponse } from "next/server";
import { checkPublicGetRateLimit, getClientIp } from "@/lib/chatRateLimit";
import { toHttpsUrl } from "@/lib/safeUrl";

export const dynamic = "force-dynamic";

const PLAYLIST_FEED_URL =
  "https://www.youtube.com/feeds/videos.xml?playlist_id=PLPxVaKAOkZW6Xx_45jXFQSN1qa8BqPxHn";
const VIDEO_ID_RE = /^[\w-]{11}$/;
const TEASER_MAX = 180;
const LATEST_COUNT = 8;

export interface YoutubePlaylistVideo {
  id: string;
  videoId: string;
  title: string;
  description: string;
  published: string;
  url: string;
  thumbnail: string;
}

function unescapeXml(str: string): string {
  let s = str;
  for (let i = 0; i < 2; i++) {
    s = s
      .replace(/&amp;lt;/gi, "<")
      .replace(/&amp;gt;/gi, ">")
      .replace(/&amp;amp;/gi, "&")
      .replace(/&amp;quot;/gi, '"')
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/&apos;/gi, "'")
      .replace(/&nbsp;/gi, " ");
  }
  return s;
}

function innerTag(xml: string, tag: string): string {
  const match = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i"));
  return match ? unescapeXml(match[1].replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, "$1")).trim() : "";
}

function attrOnTag(xml: string, tag: string, attr: string): string {
  const match = xml.match(new RegExp(`<${tag}\\b[^>]*\\b${attr}=["']([^"']+)["'][^>]*/?>`, "i"));
  return match ? unescapeXml(match[1]).trim() : "";
}

function toTeaser(raw: string): string {
  const text = raw
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= TEASER_MAX) return text;
  return `${text.substring(0, TEASER_MAX - 3).trim()}...`;
}

function fallbackThumbnail(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

function parseEntries(xmlText: string): YoutubePlaylistVideo[] {
  const entries = xmlText.split(/<entry>/i).slice(1);
  const videos: YoutubePlaylistVideo[] = [];

  for (const entryXml of entries) {
    const videoId = innerTag(entryXml, "yt:videoId");
    if (!VIDEO_ID_RE.test(videoId)) continue;

    const title = innerTag(entryXml, "title") || innerTag(entryXml, "media:title") || "YouTube video";
    const published = innerTag(entryXml, "published");
    const description = toTeaser(innerTag(entryXml, "media:description"));
    const feedUrl = attrOnTag(entryXml, "link", "href");
    const url = toHttpsUrl(feedUrl, `https://www.youtube.com/watch?v=${videoId}`);
    const feedThumb = attrOnTag(entryXml, "media:thumbnail", "url");
    const thumbnail = toHttpsUrl(feedThumb, fallbackThumbnail(videoId));

    videos.push({
      id: videoId,
      videoId,
      title,
      description,
      published,
      url,
      thumbnail,
    });
  }

  videos.sort((a, b) => {
    const aTime = Date.parse(a.published);
    const bTime = Date.parse(b.published);
    const aValid = Number.isFinite(aTime) ? aTime : 0;
    const bValid = Number.isFinite(bTime) ? bTime : 0;
    return bValid - aValid;
  });

  return videos.slice(0, LATEST_COUNT);
}

export async function GET(req: Request) {
  try {
    const rate = await checkPublicGetRateLimit(getClientIp(req), "youtube");
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: "Too many requests. Please try again shortly." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
      );
    }

    const res = await fetch(PLAYLIST_FEED_URL, {
      cache: "no-store",
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      },
    });

    if (!res.ok) {
      throw new Error(`Failed to fetch YouTube playlist feed: ${res.status}`);
    }

    const videos = parseEntries(await res.text());
    if (videos.length === 0) {
      throw new Error("YouTube playlist feed contained no videos");
    }

    return NextResponse.json(
      { success: true, videos },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
