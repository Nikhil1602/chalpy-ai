import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
    const base = siteUrl();
    return [
        { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
        { url: `${base}/auth`, changeFrequency: "yearly", priority: 0.5 },
    ];
}
