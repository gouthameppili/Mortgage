// Runs in each worker before test modules are imported.
// Sets the test environment before src/lib/prisma.js instantiates PrismaClient.
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "file:./test.db";
process.env.JWT_SECRET = process.env.JWT_SECRET || "phase2-test-secret";
process.env.JWT_EXPIRES_IN = "8h";
process.env.LOG_LEVEL = "warn";
// Uploads go to a disposable test directory (never the dev storage folder).
process.env.UPLOAD_DIR = "test/.tmp-uploads";
// AI service is unreachable in backend tests (closed port -> instant failure);
// validation-failure paths are therefore exercised hermetically. Success-path
// tests inject a local mock AI server via aiClient options (M6+).
process.env.AI_SERVICE_URL = "http://127.0.0.1:9";
