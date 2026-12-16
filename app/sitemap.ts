// /sitemap.xml: the public site is one page, `/` (the Playground is a view of it, not a page).
import type { MetadataRoute } from "next";
import { isPublicBuild } from "@/lib/content";
import SHARE from "@/lib/share.json";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  // the site origin without a trailing slash: Next writes the canonical link and og:url of `/` that way
  return isPublicBuild ? [{ url: SHARE.site }] : [];
}
