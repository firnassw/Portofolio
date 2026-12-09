import type { APIRoute } from "astro";
import { getSortedProjects } from "../lib/content";

export const GET: APIRoute = async ({ site }) => {
  const baseUrl = (site?.toString() || "https://wahid-firnas.my.id").replace(/\/$/, "");
  const projects = await getSortedProjects();

  const projectLines = projects
    .map((p) => `- [${p.data.title}](${baseUrl}/project/${p.id})`)
    .join("\n");

  const body = `# Wahid Firnas — Portfolio

> Personal portfolio of Wahid Firnas, an Information Systems student in
> Yogyakarta, Indonesia, exploring UI/UX, Web Development, and Business
> Analysis. The site presents selected projects, background, certificates,
> and contact details. No visitor tracking or analytics cookies are used,
> and the contact form only prepares an email draft on the visitor's device.

## Pages

- [Home](${baseUrl}/): introduction and featured projects.
- [Work](${baseUrl}/work): all projects with year filters.
- [About](${baseUrl}/about): background, process, and certificates.
- [Contact](${baseUrl}/contact): email and social links, plus a contact form that opens a pre-filled email draft.
- [Imprint](${baseUrl}/imprint)
- [Privacy Policy](${baseUrl}/privacy)
- [Terms & Conditions](${baseUrl}/terms)

## Projects

${projectLines}

## Contact

- Email: firnaswahid@gmail.com
- LinkedIn: https://www.linkedin.com/in/wahid-firnas/
- GitHub: https://github.com/firnassw
- Instagram: https://www.instagram.com/firnassw/
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=UTF-8",
    },
  });
};
