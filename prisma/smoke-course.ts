/**
 * One-off check: create a Course and read it back.
 * Run: npx tsx prisma/smoke-course.ts
 */
import "dotenv/config";
import { prisma } from "../src/lib/db";

async function main() {
  const created = await prisma.course.create({
    data: { name: "Smoke Test Course" },
  });
  console.log("created:", created);

  const read = await prisma.course.findUniqueOrThrow({
    where: { id: created.id },
  });
  console.log("read back:", read);

  await prisma.course.delete({ where: { id: created.id } });
  console.log("cleaned up");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
