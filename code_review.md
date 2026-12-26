# ProSite Code Review

**Date:** August 12, 2026  
**Scope:** Full project review (architecture, security, performance, maintainability, frontend)  
**Stack snapshot:** Next.js 15 App Router · React 19 · TypeScript · Tailwind CSS 3 · Notion CMS · Google Gemini API

---

## 1. Technology Summary

| Layer | Technology | Notes |
|-------|------------|--------|
| Framework | **Next.js 15** (App Router) | Pages under `src/app/*`; API routes under `src/app/api/*` |
| UI | **React 19**, **Tailwind CSS 3**, **lucide-react** | Class-based dark mode via `ThemeProvider` |
| Motion | **framer-motion** | Used lightly (Navbar, Contact); most sections use CSS transitions |
| Language | **TypeScript** (`strict: true`) | Interfaces in `src/data/profile.ts` and `src/lib/notion.ts` |
| Content | Static **`PROFILE_DATA`** + **Notion** blog DB + travel **RSS** | Hybrid CMS / static profile |
| AI | **Google Gemini** via REST in `/api/chat` | Digital Twin chatbot |
| Imaging | **`next/image`** + remotePatterns | AVIF/WebP enabled; some paths still use raw `<img>` |
| Tooling | `next lint`, PostCSS, Autoprefixer | No test suite; unused packages present |

### Application map

| Route | Purpose |
|-------|---------|
| `/` | Overview (Hero, About, Creative Hub spotlight) |
| `/about` | About section |
| `/creations` | Creative Hub (music, books, travel RSS) |
| `/blog` | Notion-powered blog |
| `/websites` | External portals |
| `/accomplishments` | Awards & certifications |
| `/contact` | Digital Twin chat + email UI |
| `/api/chat` | Gemini proxy |
| `/api/blogs` | Notion blog proxy |
| `/api/rss` | Travel RSS proxy |

---

## 2. What’s Working Well

- Clear App Router structure with thin pages and reusable section components.
- Centralized content in [`src/data/profile.ts`](src/data/profile.ts) makes copy/links easy to find.
- Secrets stay server-side (no `NEXT_PUBLIC_` Gemini/Notion keys); `.env` is gitignored.
- Selective AI context injection (blog / travel / music keywords) limits token cost vs dumping everything.
- Spotify facade + `IntersectionObserver` lazy-load reduces heavy embed cost on Creative Hub.
- Hero portrait uses `priority` + sensible `sizes` for LCP.
- Notion fallbacks keep the blog usable when the API/env is missing.
- Creations page correctly wraps `useSearchParams` in `<Suspense>`.
- YouTube tiles correctly open on YouTube when embeds are blocked by VEVO/distributor policy.

---

## 3. Potential Problems

### High

| # | Issue | Location | Impact |
|---|--------|----------|--------|
| H1 | **Unauthenticated `/api/chat` with no rate limiting** | `src/app/api/chat/route.ts` | Anyone can burn Gemini quota/cost |
| H2 | **Wrong YouTube ID in chat context** | `src/app/api/chat/route.ts` (~L112) uses `v.id` (`"yt-1"`) instead of `v.videoId` | AI Twin shares broken music links |
| H3 | **Contact form does not send messages** | `src/components/ContactSection.tsx` | UI claims success but only flips local state — trust issue |
| H4 | **Notion/RSS always `no-store` + client cache-busting** | `notion.ts`, `api/blogs`, `api/rss`, CreativeHub/Blog fetchers | Slow loads, quota pressure, unnecessary RTTs |

### Medium

| # | Issue | Location | Impact |
|---|--------|----------|--------|
| M1 | No message size/history caps on chat | `api/chat/route.ts` | Cost DoS / oversized payloads |
| M2 | Client-supplied chat history includes assistant roles | `DigitalTwinChat.tsx` → `api/chat` | Prompt-injection / role spoofing risk |
| M3 | Blog is client-fetched after empty shell | `blog/page.tsx`, `BlogSection.tsx` | Extra RTT, weaker SEO, loading flash |
| M4 | Monolithic CreativeHub (~600+ lines) | `CreativeHub.tsx` | Hard to maintain; possible double RSS fetch |
| M5 | Unvalidated Notion `sourceUrl` / RSS `link`/`image` | BlogSection, CreativeHub, rss route | Unexpected schemes or hostile hosts |
| M6 | RSS thumbnails use raw `<img>` | `CreativeHub.tsx` | Misses Next Image optimization |
| M7 | Blog images often `unoptimized` for all `http` URLs | `BlogSection.tsx` | Larger downloads than needed |
| M8 | `BlogSection` imports `@/lib/notion` (server module) | `BlogSection.tsx` | Couples client graph to secret-reading module; split types/fallbacks |
| M9 | Duplicate / dead profile data | `profile.ts` (`book` vs `books`, unused `musicTracks`/`careers`) | Drift and confusion |
| M10 | Official SDKs installed but unused | `package.json` (`@google/genai`, `@notionhq/client`, `clsx`, `tailwind-merge`) | Dependency bloat / drift |
| M11 | `next/font` unused; Tailwind expects Geist vars | `layout.tsx`, `globals.css`, `tailwind.config.ts` | System fonts only; config mismatch |
| M12 | Theme FOUC risk (`html` hardcodes `dark`) | `layout.tsx`, `ThemeProvider.tsx` | Light-mode flash possible |

### Low

| # | Issue | Location | Impact |
|---|--------|----------|--------|
| L1 | Error messages may leak config (`GEMINI_API_KEY is missing…`) | `api/chat` | Information disclosure |
| L2 | No security headers (CSP, frame-ancestors, HSTS) | `next.config.mjs` | Baseline hardening gap |
| L3 | No `.env.example` | project root | Onboarding friction |
| L4 | Accessibility: modals/tabs lack Escape, focus trap, ARIA roles | Navbar, BlogSection, CreativeHub | Keyboard/AT gaps |
| L5 | Widespread `any` in API/error handlers | chat/blogs/rss, AboutSection | Weaker type safety |
| L6 | No automated tests | — | Regressions harder to catch |
| L7 | Hardcoded LAN IP in `allowedDevOrigins` | `next.config.mjs` | Breaks on DHCP IP change |
| L8 | Floating chat may overlap contact page | `FloatingChatButton.tsx` | Minor UX clutter |

---

## 4. Suggested Enhancements

### Priority 1 — Reliability & cost control

1. **Fix chat YouTube links:** use `v.videoId` in `api/chat/route.ts`.
2. **Rate-limit `/api/chat`** (IP or session); cap message count/length; prefer Gemini header/SDK auth over query-string key.
3. **Rebuild chat history server-side** from user turns only (ignore client-forged assistant messages).
4. **Wire or remove the contact form** (Resend / Formspree / mailto) so “send” is real.

### Priority 2 — Performance

5. **Cache Notion + RSS** with `revalidate` (e.g. 5–60 minutes) or tagged revalidation; remove `?t=Date.now()` cache busting for normal loads.
6. **Server-render blog posts** in `blog/page.tsx` and pass props into a client filter/modal shell.
7. **Use `next/image` for RSS thumbnails**; allowlist Notion image hosts and drop blanket `unoptimized`.
8. **Load fonts via `next/font`** and apply CSS variables consistently.

### Priority 3 — Maintainability

9. **Split CreativeHub** into Beats / Books / Travel tabs + shared hooks.
10. **Deduplicate profile data** (single `books` source; shared `types/` for `BlogPost` / `RssStory`).
11. **Remove unused dependencies** or actually adopt `@notionhq/client` / `@google/genai`.
12. **Add `.env.example`**, ESLint (`eslint-config-next`), and smoke tests for Notion/RSS mappers and chat URL builders.

### Priority 4 — Hardening & UX polish

13. Allowlist `https:` for Notion `sourceUrl` and RSS links/images.
14. Add security headers in `next.config.mjs`.
15. Improve modal a11y (Escape, focus trap, `aria-modal`).
16. Slim the overview hero (brand + one CTA group + portrait; move stats below fold).
17. When ready: optional **admin CMS** (password session + Notion Site Config) for profile/playlist edits without redeploy — see prior brainstorm (not implemented).

---

## 5. Architecture Snapshot

```
Browser
  ├─ Pages (App Router) ──► Section components ──► PROFILE_DATA (static)
  ├─ /blog, Creative Hub ──► /api/blogs, /api/rss ──► Notion / RSS (dynamic)
  └─ Digital Twin ──► /api/chat ──► Gemini (+ selective Notion/RSS context)
```

**Main tension:** blogs are dynamic (Notion), while profile/playlists are compile-time TypeScript. That works for a portfolio until you need in-browser editing (admin) or frequent playlist updates without redeploy.

---

## 6. Suggested Next Steps (ordered)

1. Fix `videoId` bug in chat; add rate limits + input caps.  
2. Cache Notion/RSS; server-render blog.  
3. Real contact delivery or remove fake success state.  
4. Clean deps, types, and CreativeHub structure.  
5. Security headers + URL allowlists.  
6. (Optional) Admin login + Notion-backed profile/media config.

---

*Generated as a read-only review artifact. No application code was changed for this document.*
