// Prisma 7 CLI config. The app and migrations both use DATABASE_URL
// (Supabase Session pooler on port 5432). See docs/DESIGN.md.
import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
