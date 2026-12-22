import "server-only";
import { sql } from "kysely";
import { asMember } from "@/db";
import { NotAllowed } from "./accounts";
import { withAlert } from "./alerts";
import { logForShop, type Tx } from "./menu";

/* A draft is a second copy of the categories, dishes and options. PostgreSQL hides it from guests.
   Each copy knows its original, so publishing changes the original and its photo and web address stay. */

/** The options of a dish in the draft: the copies in place of the ones that guests see. */
const copies = sql`array(select g.id from unnest(d.groups) with ordinality u (id, n) join option_groups g on g.original_id = u.id order by u.n)`;
/** The same the other way round, while publishing. A group that is new in the draft keeps its key. */
const originals = sql`array(select coalesce(g.original_id, g.id) from unnest(d.groups) with ordinality u (id, n) join option_groups g on g.id = u.id order by u.n)`;

/** Opens an empty draft. */
async function openDraft(tx: Tx, branch: string) {
  await tx.insertInto("menu_drafts").values({ branch_id: branch }).execute(); // refused when somebody has just started one
  await tx.deleteFrom("dishes").where("branch_id", "=", branch).where("draft", "=", true).execute(); // nothing should be left, but be sure
  await tx.deleteFrom("menu_categories").where("branch_id", "=", branch).where("draft", "=", true).execute();
  await tx.deleteFrom("option_groups").where("branch_id", "=", branch).where("draft", "=", true).execute();
}

export const startDraft = (me: string, { branch }: { branch: string }) =>
  asMember(me, async (tx) => {
    await openDraft(tx, branch);
    await sql`insert into option_groups (branch_id, name_bs, name_en, kind, choices, translations, position, draft, original_id)
      select branch_id, name_bs, name_en, kind, choices, translations, position, true, id from option_groups where branch_id = ${branch} and not draft`.execute(tx);
    await sql`insert into menu_categories (branch_id, name_bs, name_en, translations, position, draft, original_id)
      select branch_id, name_bs, name_en, translations, position, true, id from menu_categories where branch_id = ${branch} and not draft`.execute(tx);
    await sql`insert into dishes (branch_id, category_id, name_bs, name_en, description_bs, description_en, price, old_price, recommended, highlight_bs, highlight_en, allergens, labels, art, food_id, food_auto, translations, groups, parts, position, created_at, draft, original_id)
      select d.branch_id, c.id, d.name_bs, d.name_en, d.description_bs, d.description_en, d.price, d.old_price, d.recommended, d.highlight_bs, d.highlight_en, d.allergens, d.labels, d.art, d.food_id, d.food_auto, d.translations, ${copies}, d.parts, d.position, d.created_at, true, d.id
      from dishes d join menu_categories c on c.original_id = d.category_id where d.branch_id = ${branch} and not d.draft`.execute(tx);
    await logForShop(tx, me, branch, "menu_draft", "");
  });

/** The menu from before the last publishing, as a new draft. An old price that is not allowed any more is left out. */
export const restoreMenu = (me: string, { branch }: { branch: string }) =>
  asMember(me, async (tx) => {
    if (!(await tx.selectFrom("menu_versions").select("branch_id").where("branch_id", "=", branch).executeTakeFirst())) throw new NotAllowed();
    await openDraft(tx, branch);
    // A version from before there were options has none: then the options of today stay.
    await sql`with version as (select case when menu ? 'groups' then menu -> 'groups' else (select coalesce(jsonb_agg(to_jsonb(g)), '[]') from option_groups g where g.branch_id = ${branch} and not g.draft) end as groups from menu_versions where branch_id = ${branch})
      insert into option_groups (id, branch_id, name_bs, name_en, kind, choices, translations, position, draft, original_id)
      select case when l.id is null then g.id else gen_random_uuid() end, ${branch}, g.name_bs, g.name_en, g.kind, g.choices, g.translations, g.position, true, l.id
      from version, jsonb_populate_recordset(null::option_groups, groups) g left join option_groups l on l.id = g.id and not l.draft`.execute(tx);
    await sql`with version as (select menu from menu_versions where branch_id = ${branch}),
      cats as materialized (select gen_random_uuid() as new_id, c.* from version, jsonb_populate_recordset(null::menu_categories, menu -> 'categories') c),
      added as (insert into menu_categories (id, branch_id, name_bs, name_en, translations, position, draft, original_id)
        select c.new_id, ${branch}, c.name_bs, c.name_en, coalesce(c.translations, l.translations, '{}'), c.position, true, l.id from cats c left join menu_categories l on l.id = c.id and not l.draft)
      insert into dishes (branch_id, category_id, name_bs, name_en, description_bs, description_en, price, old_price, recommended, highlight_bs, highlight_en, allergens, labels, art, food_id, food_auto, translations, groups, parts, position, created_at, draft, original_id)
      select ${branch}, c.new_id, d.name_bs, d.name_en, d.description_bs, d.description_en, d.price,
        case when d.old_price <= (select min(p.price) from dish_prices p where p.dish_id = l.id and (p.until is null or p.until > now() - interval '30 days')) then d.old_price end,
        d.recommended, d.highlight_bs, d.highlight_en, d.allergens, d.labels, coalesce(d.art, l.art, 'mixed'), (select f.id from food_types f where f.id = case when d.food_auto is null then l.food_id else d.food_id end), coalesce(d.food_auto, l.food_auto, true), coalesce(d.translations, l.translations, '{}'),
        array(select g.id from unnest(coalesce(d.groups, l.groups, '{}')) with ordinality u (id, n) join option_groups g on g.draft and coalesce(g.original_id, g.id) = u.id order by u.n), coalesce(d.parts, l.parts, '[]'), d.position, d.created_at, true, l.id
      from version, jsonb_populate_recordset(null::dishes, menu -> 'dishes') d join cats c on c.id = d.category_id left join dishes l on l.id = d.id and not l.draft`.execute(tx);
    await logForShop(tx, me, branch, "menu_draft", "");
  });

export const discardDraft = (me: string, { branch }: { branch: string }) =>
  asMember(me, async (tx) => {
    if (!(await tx.deleteFrom("menu_drafts").where("branch_id", "=", branch).executeTakeFirst()).numDeletedRows) throw new NotAllowed();
    await tx.deleteFrom("dishes").where("branch_id", "=", branch).where("draft", "=", true).execute();
    await tx.deleteFrom("menu_categories").where("branch_id", "=", branch).where("draft", "=", true).execute();
    await tx.deleteFrom("option_groups").where("branch_id", "=", branch).where("draft", "=", true).execute();
    await logForShop(tx, me, branch, "menu_discarded", "");
  });

/** Guests see all changes at the same moment, because everything is one transaction. */
export const publishDraft = (me: string, d: { branch: string }) => withAlert(me, d.branch, () => writeMenu(me, d));
const writeMenu = (me: string, { branch }: { branch: string }) =>
  asMember(me, async (tx) => {
    if (!(await tx.deleteFrom("menu_drafts").where("branch_id", "=", branch).executeTakeFirst()).numDeletedRows) throw new NotAllowed();
    await sql`insert into menu_versions (branch_id, menu) select ${branch}::uuid, jsonb_build_object(
        'groups', coalesce((select jsonb_agg(to_jsonb(g)) from option_groups g where g.branch_id = ${branch} and not g.draft), '[]'),
        'categories', coalesce((select jsonb_agg(to_jsonb(c)) from menu_categories c where c.branch_id = ${branch} and not c.draft), '[]'),
        'dishes', coalesce((select jsonb_agg(to_jsonb(d)) from dishes d where d.branch_id = ${branch} and not d.draft and d.weekdays is null), '[]'))
      on conflict (branch_id) do update set menu = excluded.menu, saved_at = now()`.execute(tx);
    // Categories that guests know get the new names and order.
    await sql`update menu_categories l set name_bs = d.name_bs, name_en = d.name_en, translations = d.translations, position = d.position
      from menu_categories d where d.branch_id = ${branch} and d.original_id = l.id`.execute(tx);
    // Dishes: first the deleted ones, then the changed ones, then the new ones. The daily offer stays as it is.
    await sql`delete from dishes l where l.branch_id = ${branch} and not l.draft and l.weekdays is null
      and not exists (select 1 from dishes d where d.original_id = l.id)`.execute(tx);
    await sql`update dishes l set category_id = coalesce(c.original_id, c.id), name_bs = d.name_bs, name_en = d.name_en, description_bs = d.description_bs, description_en = d.description_en,
      price = d.price, old_price = d.old_price, recommended = d.recommended, highlight_bs = d.highlight_bs, highlight_en = d.highlight_en,
      allergens = d.allergens, labels = d.labels, art = d.art, food_id = d.food_id, food_auto = d.food_auto, translations = d.translations, groups = ${originals}, parts = d.parts, position = d.position, updated_at = now()
      from dishes d join menu_categories c on c.id = d.category_id where d.branch_id = ${branch} and d.original_id = l.id`.execute(tx);
    await sql`update dishes d set draft = false, category_id = coalesce(c.original_id, c.id), groups = ${originals}
      from menu_categories c where c.id = d.category_id and d.branch_id = ${branch} and d.draft and d.original_id is null`.execute(tx);
    await tx.deleteFrom("dishes").where("branch_id", "=", branch).where("draft", "=", true).execute();
    // Now no dish uses the deleted categories or the copies.
    await sql`delete from menu_categories l where l.branch_id = ${branch} and not l.draft and not exists (select 1 from menu_categories d where d.original_id = l.id)`.execute(tx);
    await tx.updateTable("menu_categories").set({ draft: false }).where("branch_id", "=", branch).where("draft", "=", true).where("original_id", "is", null).execute();
    await tx.deleteFrom("menu_categories").where("branch_id", "=", branch).where("draft", "=", true).execute();
    // The options the same way: deleted, changed, new.
    await sql`with gone as (delete from option_groups l where l.branch_id = ${branch} and not l.draft and not exists (select 1 from option_groups d where d.original_id = l.id) returning l.id)
      update dishes set groups = array(select u.id from unnest(groups) with ordinality u (id, n) where u.id not in (select id from gone) order by u.n)
      where branch_id = ${branch} and weekdays is not null and groups && (select coalesce(array_agg(id), '{}') from gone)`.execute(tx);
    await sql`update option_groups l set name_bs = d.name_bs, name_en = d.name_en, kind = d.kind, choices = d.choices, translations = d.translations, position = d.position
      from option_groups d where d.branch_id = ${branch} and d.original_id = l.id`.execute(tx);
    await tx.deleteFrom("option_groups").where("branch_id", "=", branch).where("draft", "=", true).where("original_id", "is not", null).execute();
    await tx.updateTable("option_groups").set({ draft: false }).where("branch_id", "=", branch).where("draft", "=", true).execute();
    await logForShop(tx, me, branch, "menu_published", "");
  });
