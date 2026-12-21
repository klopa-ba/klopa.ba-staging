import { connection } from "next/server";
import { asVisitor } from "@/db";

/** Is the app connected to its database? */
export async function GET() {
  await connection();
  try {
    await asVisitor((db) => db.selectFrom("cities").select("id").limit(1).execute());
    return Response.json({ ok: true });
  } catch (error) {
    console.error(error);
    return Response.json({ ok: false }, { status: 503 });
  }
}
