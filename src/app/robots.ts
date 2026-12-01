import type { MetadataRoute } from "next";

// PUBLIC_BASE_URL ишга тушганда берилади (йиғиш пайтида эмас)
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.PUBLIC_BASE_URL ?? "").replace(/\/$/, "");
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/dashboard", "/admin", "/login", "/register", "/forgot", "/reset", "/uploads", "/api"],
    },
    sitemap: base ? `${base}/sitemap.xml` : undefined,
  };
}
