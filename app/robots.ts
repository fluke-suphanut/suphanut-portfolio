// /robots.txt. The public build may be indexed and points at its sitemap; the local build of the prototypes
// stays out of search engines, as its pages' robots meta says.
import type { MetadataRoute } from "next";
import { isPublicBuild } from "@/lib/content";
import SHARE from "@/lib/share.json";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  if (!isPublicBuild) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/" }, sitemap: new URL("/sitemap.xml", SHARE.site).href };
}
