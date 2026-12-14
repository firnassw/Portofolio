import type { APIRoute } from "astro";
import { getSortedProjects } from "../lib/content";

export const GET: APIRoute = async ({ site }) => {
  const baseUrl = (site?.toString() || "https://wahid-firnas.my.id").replace(/\/$/, "");
  const projects = await getSortedProjects();

  const staticRoutes = [
    { loc: `${baseUrl}/`, changefreq: "weekly", priority: "1.0" },
    { loc: `${baseUrl}/work/`, changefreq: "weekly", priority: "0.9" },
    { loc: `${baseUrl}/about/`, changefreq: "monthly", priority: "0.8" },
    { loc: `${baseUrl}/contact/`, changefreq: "monthly", priority: "0.7" },
    { loc: `${baseUrl}/imprint/`, changefreq: "yearly", priority: "0.3" },
    { loc: `${baseUrl}/privacy/`, changefreq: "yearly", priority: "0.3" },
    { loc: `${baseUrl}/terms/`, changefreq: "yearly", priority: "0.3" },
  ];

  const projectRoutes = projects.map((p) => ({
    loc: `${baseUrl}/project/${p.id}/`,
    changefreq: "monthly",
    priority: "0.8",
  }));

  const escapeXml = (str: string) =>
    str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");

  const urls = [...staticRoutes, ...projectRoutes]
    .map(
      (u) =>
        `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=UTF-8",
    },
  });
};
