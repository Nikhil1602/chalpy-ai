/* Public base URL of the app, for absolute links in metadata, sitemap and robots. */
export function siteUrl(): string {
    const fromEnv = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXTAUTH_URL
        || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
    return (fromEnv || "http://localhost:3000").replace(/\/+$/, "");
}
