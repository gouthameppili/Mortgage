"use strict";

/** Removes E2E test rows (applications + their owners) and their uploaded files. */
const { PrismaClient } = require("@prisma/client");
const path = require("node:path");
const fs = require("node:fs/promises");
const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.findMany({
    where: { email: { startsWith: "e2e-" } },
    select: { id: true },
  });
  const userIds = users.map((u) => u.id);
  const apps = await prisma.application.findMany({
    where: { applicantId: { in: userIds } },
    select: { id: true },
  });
  const appIds = apps.map((a) => a.id);

  // Collect storage keys before deleting rows, then remove the stored files.
  const items = await prisma.checklistItem.findMany({
    where: { applicationId: { in: appIds } },
    select: { id: true },
  });
  const documents = await prisma.document.findMany({
    where: { checklistItemId: { in: items.map((i) => i.id) } },
    select: { storageKey: true },
  });

  await prisma.notification.deleteMany({ where: { applicationId: { in: appIds } } });
  await prisma.message.deleteMany({ where: { applicationId: { in: appIds } } });
  await prisma.document.deleteMany({ where: { checklistItemId: { in: items.map((i) => i.id) } } });
  await prisma.checklistItem.deleteMany({ where: { applicationId: { in: appIds } } });
  await prisma.stageHistory.deleteMany({ where: { applicationId: { in: appIds } } });
  await prisma.application.deleteMany({ where: { id: { in: appIds } } });
  await prisma.applicant.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });

  // Uploaded files live under the configured UPLOAD_DIR (resolved against the
  // backend root); keys are internal ("uploads/<app>/<item>/<doc>.pdf").
  const backendRoot = path.resolve(__dirname, "..");
  const uploadRoot = path.resolve(backendRoot, process.env.UPLOAD_DIR || "../storage/uploads");
  let filesRemoved = 0;
  for (const { storageKey } of documents) {
    const target = path.resolve(uploadRoot, storageKey);
    if (!target.startsWith(uploadRoot)) continue; // safety: never delete outside the root
    try {
      await fs.unlink(target);
      filesRemoved += 1;
    } catch {
      // already gone
    }
  }

  console.log(
    `cleaned E2E rows: ${appIds.length} applications, ${userIds.length} users, ${filesRemoved} uploaded files`
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
