import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

const projects = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/projects" }),
  schema: z.object({
    title: z.string(),
    year: z.number().int(),
    featured: z.boolean().default(false),
    maintained: z.boolean().default(false),
    sort_order: z.number().int().default(0),
    published_order: z.number().int().default(0),
    tools: z.array(z.string()).default([]),
    services: z.array(z.string()).default([]),
    bg: z.string().default("linear-gradient(135deg,#1d242b,#3b4552 55%,#12161a)"),
    image: z.string(),
    hero: z.string().optional(),
    icon: z.string().optional(),
    mockup_tablet: z.string().optional(),
    mockup_phone: z.string().optional(),
    gallery: z.array(z.string()).default([]),
    url: z.string().nullable().optional(),
    intro: z.string(),
    story: z
      .array(
        z.object({
          title: z.string(),
          text: z.string(),
        })
      )
      .default([]),
  }),
});

const certificates = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/certificates" }),
  schema: z.object({
    title: z.string(),
    issuer: z.string(),
    year: z.number().int(),
    image: z.string(),
    credential_url: z.string().nullable().optional(),
    sort_order: z.number().int().default(0),
  }),
});

export const collections = { projects, certificates };
