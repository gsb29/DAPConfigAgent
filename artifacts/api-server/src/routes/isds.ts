import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, isdsTable, feedFilesTable } from "@workspace/db";
import {
  ListIsdsResponse,
  GetIsdParams,
  GetIsdResponse,
  StartConfigParams,
  StartConfigResponse,
  UpdateFeedFileStatusParams,
  UpdateFeedFileStatusBody,
  UpdateFeedFileStatusResponse,
  SyncIsdsResponse,
  GetIsdSummaryResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

const SAMPLE_ISDS = [
  { name: "ST_O025_JADTEM", files: [
    { filename: "ST_O025_JADTEM_20240101.xls", fileUrl: "https://example.com/files/ST_O025_JADTEM_20240101.xls" },
    { filename: "ST_O025_JADTEM_REF.xls", fileUrl: "https://example.com/files/ST_O025_JADTEM_REF.xls" },
  ]},
  { name: "ST_O113_STDPEM", files: [
    { filename: "ST_O113_STDPEM_MAIN.xls", fileUrl: "https://example.com/files/ST_O113_STDPEM_MAIN.xls" },
  ]},
  { name: "IMST_I129_DIREREG", files: [
    { filename: "IMST_I129_DIREREG_FEED.xlsx", fileUrl: "https://example.com/files/IMST_I129_DIREREG_FEED.xlsx" },
    { filename: "IMST_I129_DIREREG_MAP.xlsx", fileUrl: "https://example.com/files/IMST_I129_DIREREG_MAP.xlsx" },
  ]},
  { name: "ST_I046_CASHLMT", files: [
    { filename: "ST_I046_CASHLMT_DAILY.xls", fileUrl: "https://example.com/files/ST_I046_CASHLMT_DAILY.xls" },
  ]},
  { name: "ST_I047_CASHORD", files: [
    { filename: "ST_I047_CASHORD_ORDERS.xls", fileUrl: "https://example.com/files/ST_I047_CASHORD_ORDERS.xls" },
    { filename: "ST_I047_CASHORD_CONFIG.xls", fileUrl: "https://example.com/files/ST_I047_CASHORD_CONFIG.xls" },
  ]},
  { name: "ST_O126_CLOSE", files: [
    { filename: "ST_O126_CLOSE_EOD.xls", fileUrl: "https://example.com/files/ST_O126_CLOSE_EOD.xls" },
  ]},
  { name: "IMST_O050_MGBRNIC", files: [
    { filename: "IMST_O050_MGBRNIC_BRANCH.xlsx", fileUrl: "https://example.com/files/IMST_O050_MGBRNIC_BRANCH.xlsx" },
    { filename: "IMST_O050_MGBRNIC_INDEX.xlsx", fileUrl: "https://example.com/files/IMST_O050_MGBRNIC_INDEX.xlsx" },
  ]},
  { name: "IMST_O052_MGBRNLST", files: [
    { filename: "IMST_O052_MGBRNLST_LIST.xlsx", fileUrl: "https://example.com/files/IMST_O052_MGBRNLST_LIST.xlsx" },
  ]},
  { name: "IM_O122_IMHOLM", files: [
    { filename: "IM_O122_IMHOLM_MAIN.xls", fileUrl: "https://example.com/files/IM_O122_IMHOLM_MAIN.xls" },
    { filename: "IM_O122_IMHOLM_META.xls", fileUrl: "https://example.com/files/IM_O122_IMHOLM_META.xls" },
  ]},
  { name: "IMST_O189_LKPCD52", files: [
    { filename: "IMST_O189_LKPCD52_LOOKUP.xlsx", fileUrl: "https://example.com/files/IMST_O189_LKPCD52_LOOKUP.xlsx" },
  ]},
  { name: "IMST_I147_IRFEE", files: [
    { filename: "IMST_I147_IRFEE_FEES.xlsx", fileUrl: "https://example.com/files/IMST_I147_IRFEE_FEES.xlsx" },
    { filename: "IMST_I147_IRFEE_RATES.xlsx", fileUrl: "https://example.com/files/IMST_I147_IRFEE_RATES.xlsx" },
  ]},
  { name: "IMST_O149_LKPCD13", files: [
    { filename: "IMST_O149_LKPCD13_LOOKUP.xlsx", fileUrl: "https://example.com/files/IMST_O149_LKPCD13_LOOKUP.xlsx" },
    { filename: "IMST_O149_LKPCD13_CODES.xlsx", fileUrl: "https://example.com/files/IMST_O149_LKPCD13_CODES.xlsx" },
  ]},
  { name: "ST_I150_BCMRTE", files: [
    { filename: "ST_I150_BCMRTE_ROUTES.xls", fileUrl: "https://example.com/files/ST_I150_BCMRTE_ROUTES.xls" },
  ]},
];

async function buildIsdWithFiles(isd: typeof isdsTable.$inferSelect) {
  const files = await db
    .select()
    .from(feedFilesTable)
    .where(eq(feedFilesTable.isdId, isd.id))
    .orderBy(feedFilesTable.filename);
  return {
    ...isd,
    createdAt: isd.createdAt.toISOString(),
    updatedAt: isd.updatedAt.toISOString(),
    files: files.map((f) => ({
      ...f,
      createdAt: f.createdAt.toISOString(),
      updatedAt: f.updatedAt.toISOString(),
    })),
  };
}

router.get("/isds", async (req, res): Promise<void> => {
  const isds = await db.select().from(isdsTable).orderBy(isdsTable.name);
  const results = await Promise.all(isds.map(buildIsdWithFiles));
  res.json(ListIsdsResponse.parse(results));
});

router.post("/isds/sync", async (req, res): Promise<void> => {
  let imported = 0;
  let updated = 0;

  for (const entry of SAMPLE_ISDS) {
    const existing = await db.select().from(isdsTable).where(eq(isdsTable.name, entry.name));
    let isdId: number;

    if (existing.length === 0) {
      const [newIsd] = await db.insert(isdsTable).values({ name: entry.name }).returning();
      isdId = newIsd.id;
      imported++;
    } else {
      isdId = existing[0].id;
      updated++;
    }

    for (const file of entry.files) {
      const existingFile = await db
        .select()
        .from(feedFilesTable)
        .where(eq(feedFilesTable.isdId, isdId));

      const alreadyHasFile = existingFile.some((f) => f.filename === file.filename);
      if (!alreadyHasFile) {
        await db.insert(feedFilesTable).values({
          isdId,
          filename: file.filename,
          fileUrl: file.fileUrl,
          status: "unreviewed",
        });
      }
    }
  }

  const total = await db.select({ count: sql<number>`count(*)::int` }).from(isdsTable);
  res.json(
    SyncIsdsResponse.parse({
      imported,
      updated,
      total: total[0].count,
      message: `Sync complete: ${imported} new ISDs imported, ${updated} existing ISDs checked.`,
    }),
  );
});

router.get("/isds/summary", async (req, res): Promise<void> => {
  const totalIsds = await db.select({ count: sql<number>`count(*)::int` }).from(isdsTable);
  const totalFiles = await db.select({ count: sql<number>`count(*)::int` }).from(feedFilesTable);
  const statusCounts = await db
    .select({ status: feedFilesTable.status, count: sql<number>`count(*)::int` })
    .from(feedFilesTable)
    .groupBy(feedFilesTable.status);

  const byStatus = { unreviewed: 0, reviewed_with_feedback: 0, reviewed_confirmed: 0 };
  for (const row of statusCounts) {
    if (row.status === "unreviewed") byStatus.unreviewed = row.count;
    if (row.status === "reviewed_with_feedback") byStatus.reviewed_with_feedback = row.count;
    if (row.status === "reviewed_confirmed") byStatus.reviewed_confirmed = row.count;
  }

  res.json(
    GetIsdSummaryResponse.parse({
      total: totalIsds[0].count,
      totalFiles: totalFiles[0].count,
      byStatus,
    }),
  );
});

router.get("/isds/:id", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = GetIsdParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [isd] = await db.select().from(isdsTable).where(eq(isdsTable.id, params.data.id));
  if (!isd) {
    res.status(404).json({ error: "ISD not found" });
    return;
  }

  const result = await buildIsdWithFiles(isd);
  res.json(GetIsdResponse.parse(result));
});

router.post("/isds/:id/start-config", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = StartConfigParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [isd] = await db.select().from(isdsTable).where(eq(isdsTable.id, params.data.id));
  if (!isd) {
    res.status(404).json({ error: "ISD not found" });
    return;
  }

  req.log.info({ isdId: isd.id, isdName: isd.name }, "Config workflow triggered");

  res.json(
    StartConfigResponse.parse({
      isdId: isd.id,
      isdName: isd.name,
      triggered: true,
      triggeredAt: new Date().toISOString(),
    }),
  );
});

router.patch("/feed-files/:id/status", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdateFeedFileStatusParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateFeedFileStatusBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [updated] = await db
    .update(feedFilesTable)
    .set({ status: body.data.status })
    .where(eq(feedFilesTable.id, params.data.id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Feed file not found" });
    return;
  }

  res.json(
    UpdateFeedFileStatusResponse.parse({
      ...updated,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    }),
  );
});

export default router;
