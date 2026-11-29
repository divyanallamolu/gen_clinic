import type { MetadataRoute } from "next";
import { CLINIC } from "@/lib/clinic";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = CLINIC.siteUrl.replace(/\/$/, "");

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/admin/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
