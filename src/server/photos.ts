import "server-only";
import { randomUUID } from "node:crypto";
import type { Transaction } from "kysely";
import { z } from "zod";
import { isCleanJpeg, MAX_BYTES } from "@/core/photo";
import { asMember, asVisitor } from "@/db";
import type { Database } from "@/db/types";
import { getAdmin, getMember } from "./access";
import { NotAllowed } from "./accounts";
import { logForShop } from "./menu";

const picture = (size: "small" | "large") =>
  z.instanceof(File).refine((f) => f.size <= MAX_BYTES[size]).transform(async (f, ctx) => {
    const bytes = Buffer.from(await f.arrayBuffer());
    if (!isCleanJpeg(bytes, MAX_BYTES[size])) ctx.addIssue({ code: "custom", message: "photo" });
    return bytes;
  });
/** Without a dish it is the cover of the shop. */
export const photoPlace = z.object({ branch: z.uuid(), dish: z.uuid().optional() });
export const newPhoto = photoPlace.extend({ small: picture("small"), large: picture("large") });

/** In the form of a dish a photo is not needed. */
export const dishPhoto = z.object({ small: picture("small").optional(), large: picture("large").optional(), no_photo: z.string().optional().transform(Boolean) });

type Place = z.output<typeof photoPlace>;
const remove = (tx: Transaction<Database>, p: Place) =>
  tx.deleteFrom("photos").where("branch_id", "=", p.branch).where("dish_id", p.dish ? "=" : "is", p.dish ?? null).executeTakeFirst();

async function nameOf(tx: Transaction<Database>, p: Place) {
  if (!p.dish) return "";
  const dish = await tx.selectFrom("dishes").select("name_bs").where("id", "=", p.dish).where("branch_id", "=", p.branch).executeTakeFirst();
  if (!dish) throw new NotAllowed();
  return dish.name_bs;
}

export const savePhoto = (me: string, p: z.output<typeof newPhoto>) =>
  asMember(me, async (tx) => {
    const name = await nameOf(tx, p);
    await remove(tx, p);
    await tx.insertInto("photos").values({ id: randomUUID(), branch_id: p.branch, dish_id: p.dish ?? null, small: p.small, large: p.large }).execute();
    await logForShop(tx, me, p.branch, "photo_added", name);
  });

export const deletePhoto = (me: string, p: Place) =>
  asMember(me, async (tx) => {
    const name = await nameOf(tx, p);
    if (!(await remove(tx, p)).numDeletedRows) throw new NotAllowed();
    await logForShop(tx, me, p.branch, "photo_deleted", name);
  });

/** Guests get photos of active shops. Staff and Admin also see those of a shop that still waits. */
export async function readPhoto(id: string, size: "small" | "large"): Promise<Uint8Array | null> {
  const read = (db: Transaction<Database>) => db.selectFrom("photos").select(`${size} as bytes`).where("id", "=", id).executeTakeFirst();
  const open = await asVisitor(read);
  if (open) return open.bytes;
  const me = (await getMember()) ?? (await getAdmin());
  return (me && (await asMember(me.id, read))?.bytes) || null;
}
