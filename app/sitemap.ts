import type { MetadataRoute } from "next";
import { CLINIC } from "@/lib/clinic";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = CLINIC.siteUrl.replace(/\/$/, "");
  const routes = [
    "",
    "/about",
    "/services",
    "/pricing",
    "/testimonials",
    "/faq",
    "/contact",
    "/book",
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "" ? "weekly" : "monthly",
    priority: route === "" ? 1 : route === "/book" || route === "/services" ? 0.9 : 0.8,
  }));
}
