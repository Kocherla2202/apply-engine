import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const companies = [
  { name: "Stripe", slug: "stripe", ats: "GREENHOUSE" },
  { name: "Figma", slug: "figma", ats: "GREENHOUSE" },
  { name: "Databricks", slug: "databricks", ats: "GREENHOUSE" },
  { name: "OpenAI", slug: "openai", ats: "ASHBY" },
  { name: "Ramp", slug: "ramp", ats: "ASHBY" },
  { name: "Voleon", slug: "voleon", ats: "LEVER" },
];

async function main() {
  for (const c of companies) {
    await prisma.company.upsert({
      where: { ats_slug: { ats: c.ats, slug: c.slug } },
      update: {},
      create: c,
    });
  }

  const existing = await prisma.profile.findFirst();
  if (!existing) {
    await prisma.profile.create({
      data: {
        name: "Demo Candidate",
        email: "demo@example.com",
        headline: "Full-stack engineer, React + Node + Python, 3 years",
        skills: "react, typescript, node, next.js, python, sql, postgres, api design, growth, marketing automation, llm, prompt engineering",
        resume: "",
        preferences: "Remote or Chicago area. Product engineering or growth engineering roles.",
      },
    });
  }
  console.log("Seeded", companies.length, "companies and default profile.");
}

main().finally(() => prisma.$disconnect());
