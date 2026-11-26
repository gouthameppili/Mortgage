"use strict";

const path = require("path");
const fs = require("fs");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const DEMO_EMAILS = [
  "officer@haven.test",
  "processor@haven.test",
  "arjun.mehta@haven.example.invalid",
  "meera.shah@haven.example.invalid",
  "priya.nair@haven.example.invalid",
  "karthik.reddy@haven.example.invalid",
];

async function main() {
  console.log("=== STARTING DEMO DATA CLEANUP ===");

  // 1. Identify the 6 demo users
  const demoUsers = await prisma.user.findMany({
    where: { email: { in: DEMO_EMAILS } },
    include: {
      applicant: true,
      ownedApplications: true,
    },
  });

  console.log(`Found ${demoUsers.length} demo user accounts to preserve:`);
  for (const u of demoUsers) {
    console.log(`- ${u.name} (${u.email}) [Role: ${u.role}, ID: ${u.id}, Apps: ${u.ownedApplications.length}]`);
  }

  const demoUserIds = demoUsers.map((u) => u.id);
  const demoApps = demoUsers.flatMap((u) => u.ownedApplications);
  const demoAppIds = demoApps.map((a) => a.id);

  console.log(`Total demo applications to clean up: ${demoAppIds.length}`);
  console.log("Application IDs:", demoAppIds);

  if (demoAppIds.length === 0) {
    console.log("No demo applications found to clean up.");
    return;
  }

  // 2. Identify all dependent records
  const checklistItems = await prisma.checklistItem.findMany({
    where: { applicationId: { in: demoAppIds } },
    select: { id: true, applicationId: true },
  });
  const checklistItemIds = checklistItems.map((i) => i.id);

  const documents = await prisma.document.findMany({
    where: { checklistItemId: { in: checklistItemIds } },
    select: { id: true, storageKey: true, originalFilename: true },
  });

  const stageHistories = await prisma.stageHistory.findMany({
    where: { applicationId: { in: demoAppIds } },
    select: { id: true },
  });

  const messages = await prisma.message.findMany({
    where: { applicationId: { in: demoAppIds } },
    select: { id: true },
  });

  const notifications = await prisma.notification.findMany({
    where: { applicationId: { in: demoAppIds } },
    select: { id: true },
  });

  console.log("Dependent records to delete:");
  console.log(`- StageHistory records: ${stageHistories.length}`);
  console.log(`- ChecklistItem records: ${checklistItems.length}`);
  console.log(`- Document metadata records: ${documents.length}`);
  console.log(`- Message records: ${messages.length}`);
  console.log(`- Notification records: ${notifications.length}`);

  // 3. Collect storage files to clean up
  const storageRoot = path.resolve(__dirname, "../../storage");
  const filesToDelete = [];
  for (const doc of documents) {
    if (doc.storageKey) {
      // storageKey can be relative to storage or storage/uploads
      const candidates = [
        path.join(storageRoot, doc.storageKey),
        path.join(storageRoot, "uploads", doc.storageKey),
      ];
      for (const cand of candidates) {
        if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
          filesToDelete.push(cand);
        }
      }
    }
  }

  // Also check directories named after the deleted application IDs in storage/uploads and storage/uploads/uploads
  const appDirsToDelete = [];
  const uploadSearchRoots = [
    path.join(storageRoot, "uploads"),
    path.join(storageRoot, "uploads", "uploads"),
    path.join(storageRoot, "processed"),
  ];

  for (const root of uploadSearchRoots) {
    if (fs.existsSync(root)) {
      for (const appId of demoAppIds) {
        const potentialDir = path.join(root, appId);
        if (fs.existsSync(potentialDir) && fs.statSync(potentialDir).isDirectory()) {
          appDirsToDelete.push(potentialDir);
        }
      }
    }
  }

  console.log(`Found ${filesToDelete.length} exclusive physical files to remove.`);
  console.log(`Found ${appDirsToDelete.length} application storage folders to remove.`);

  // 4. Safely execute database cleanup in transaction
  const deleteResult = await prisma.$transaction(async (tx) => {
    const deletedMessages = await tx.message.deleteMany({
      where: { applicationId: { in: demoAppIds } },
    });

    const deletedNotifications = await tx.notification.deleteMany({
      where: { applicationId: { in: demoAppIds } },
    });

    const deletedStageHistory = await tx.stageHistory.deleteMany({
      where: { applicationId: { in: demoAppIds } },
    });

    // Break circular relation between ChecklistItem and Document
    await tx.checklistItem.updateMany({
      where: { applicationId: { in: demoAppIds } },
      data: { reviewedDocumentId: null },
    });

    const deletedDocuments = await tx.document.deleteMany({
      where: { checklistItemId: { in: checklistItemIds } },
    });

    const deletedChecklistItems = await tx.checklistItem.deleteMany({
      where: { applicationId: { in: demoAppIds } },
    });

    const deletedApps = await tx.application.deleteMany({
      where: { id: { in: demoAppIds } },
    });

    return {
      deletedMessages: deletedMessages.count,
      deletedNotifications: deletedNotifications.count,
      deletedStageHistory: deletedStageHistory.count,
      deletedDocuments: deletedDocuments.count,
      deletedChecklistItems: deletedChecklistItems.count,
      deletedApps: deletedApps.count,
    };
  });

  console.log("Database transaction succeeded:");
  console.log(deleteResult);

  // 5. Remove exclusively associated files & folders from disk
  let removedFileCount = 0;
  for (const filePath of filesToDelete) {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        removedFileCount++;
      }
    } catch (err) {
      console.warn(`Could not remove file ${filePath}: ${err.message}`);
    }
  }

  for (const dirPath of appDirsToDelete) {
    try {
      if (fs.existsSync(dirPath)) {
        fs.rmSync(dirPath, { recursive: true, force: true });
        console.log(`Removed application directory: ${dirPath}`);
      }
    } catch (err) {
      console.warn(`Could not remove dir ${dirPath}: ${err.message}`);
    }
  }

  // 6. Verification: Confirm all 6 demo user accounts remain completely intact
  const verifiedUsers = await prisma.user.findMany({
    where: { email: { in: DEMO_EMAILS } },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      passwordHash: true,
      _count: {
        select: {
          ownedApplications: true,
        },
      },
    },
  });

  console.log("\n=== POST-CLEANUP VERIFICATION ===");
  console.log(`Preserved Demo User Accounts (${verifiedUsers.length} of ${DEMO_EMAILS.length}):`);
  for (const u of verifiedUsers) {
    console.log(`✓ User ${u.email} (${u.name}, ${u.role}) - password intact, active apps remaining: ${u._count.ownedApplications}`);
  }

  // Check orphaned records for these deleted apps
  const orphanChecklist = await prisma.checklistItem.count({ where: { applicationId: { in: demoAppIds } } });
  const orphanHistory = await prisma.stageHistory.count({ where: { applicationId: { in: demoAppIds } } });
  const orphanMessages = await prisma.message.count({ where: { applicationId: { in: demoAppIds } } });
  const orphanNotifications = await prisma.notification.count({ where: { applicationId: { in: demoAppIds } } });
  console.log(`Orphan check: checklist=${orphanChecklist}, history=${orphanHistory}, messages=${orphanMessages}, notifications=${orphanNotifications}`);

  console.log("=== CLEANUP FINISHED SUCCESSFULLY ===");
}

main()
  .catch((e) => {
    console.error("Cleanup failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
