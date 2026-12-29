import { getDB, useD1 } from "../../../lib/db/env";
import { handleDb } from "../../../lib/db/handler.mjs";

export async function POST(request) {
  if (!useD1) return Response.json({ error: "not-found" }, { status: 404 });
  return handleDb(request, getDB);
}
