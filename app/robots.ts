import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
    return {
        rules: {
            userAgent: "*",
            allow: "/",
            // Private app areas and the embeddable widget are not meant for search results.
            disallow: ["/api/", "/dashboard", "/chatbot", "/guardrails", "/knowledge-base", "/conversations", "/settings", "/v1/embed/", "/reset/", "/verify/", "/invalid"],
        },
        sitemap: `${siteUrl()}/sitemap.xml`,
    };
}
