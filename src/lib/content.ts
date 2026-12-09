import { getCollection, type CollectionEntry } from "astro:content";

export type ProjectEntry = CollectionEntry<"projects">;
export type CertificateEntry = CollectionEntry<"certificates">;

export interface FrontendProject {
  slug: string;
  title: string;
  featured: boolean;
  maintained: boolean;
  year: number;
  tools: string[];
  services: string[];
  bg: string;
  image: string;
  hero: string;
  gallery: string[];
  url: string | null;
  intro: string;
  story: { title: string; text: string }[];
}

export async function getSortedProjects(): Promise<ProjectEntry[]> {
  const projects = await getCollection("projects");
  return projects.sort((a, b) => {
    if (a.data.sort_order !== b.data.sort_order) {
      return a.data.sort_order - b.data.sort_order;
    }
    if (b.data.year !== a.data.year) {
      return b.data.year - a.data.year;
    }
    return a.id.localeCompare(b.id);
  });
}

export async function getLatestProjects(limit = 5): Promise<ProjectEntry[]> {
  const projects = await getCollection("projects");
  return projects
    .sort((a, b) => {
      if (b.data.year !== a.data.year) {
        return b.data.year - a.data.year;
      }
      if (b.data.published_order !== a.data.published_order) {
        return b.data.published_order - a.data.published_order;
      }
      return b.data.sort_order - a.data.sort_order;
    })
    .slice(0, limit);
}

export async function getFeaturedProjects(limit = 3): Promise<ProjectEntry[]> {
  const sorted = await getSortedProjects();
  const featured = sorted.filter((p) => p.data.featured).slice(0, limit);
  if (featured.length > 0) return featured;
  return (await getLatestProjects(limit)).slice(0, limit);
}

export async function getSortedCertificates(limit = 8): Promise<CertificateEntry[]> {
  const certs = await getCollection("certificates");
  return certs
    .sort((a, b) => {
      if (b.data.year !== a.data.year) {
        return b.data.year - a.data.year;
      }
      if (a.data.sort_order !== b.data.sort_order) {
        return a.data.sort_order - b.data.sort_order;
      }
      return a.id.localeCompare(b.id);
    })
    .slice(0, limit);
}

export function toFrontendProject(entry: ProjectEntry): FrontendProject {
  const d = entry.data;
  return {
    slug: entry.id,
    title: d.title,
    featured: d.featured,
    maintained: d.maintained,
    year: d.year,
    tools: d.tools,
    services: d.services,
    bg: d.bg,
    image: d.image,
    hero: d.hero || d.image,
    gallery: d.maintained ? [] : d.gallery,
    url: d.url ?? null,
    intro: d.intro,
    story: d.story,
  };
}
