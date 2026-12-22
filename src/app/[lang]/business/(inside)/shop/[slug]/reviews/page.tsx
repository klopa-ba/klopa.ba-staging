import { avgText, STARS } from "@/core/reviews";
import { orderNo } from "@/core/orders";
import { plural } from "@/i18n/texts";
import { readReviews } from "@/server/reviews";
import { openShop, type ShopProps } from "@/server/shop-page";
import { Hbars } from "@/ui/charts";
import { Empty, StarRow, WorkTitle } from "@/ui/kit";
import { dateText } from "@/ui/order-text";
import { ReplyButton } from "@/ui/Reviews";

export const instant = false; // private page: read fresh for each person

/** Reviews of customers. The owner or manager answers each one once. */
export default async function ReviewsPage(props: ShopProps) {
  const { me, lang, t, shop } = await openShop(props, true), { list, rating, spread } = await readReviews(me.id, shop.id);
  return (
    <>
      <WorkTitle title={t("biz.reviews")} sub={`${rating.n ? `${avgText(lang, rating.avg)} ★, ` : ""}${plural(lang, rating.n, "reviews")}`} />
      {!list.length ? <Empty title={t("venue.noReviews")} text={t("review.noneText")} /> : (
        <div className="grid-2 wide-left">
          <section className="panel">
            {list.map((r) => (
              <article key={r.id} className="review">
                <div className="row between"><strong>{r.name}</strong><small>{dateText(r.at)}, {orderNo(r.number)}</small></div>
                <div><StarRow n={r.stars} /></div>
                <p>{r.text || <span className="muted">{t("review.noText")}</span>}</p>
                {r.reply ? <p className="reply"><strong>{t("review.yourReply")}</strong> {r.reply}</p> : <div><ReplyButton lang={lang} branch={shop.id} review={r} /></div>}
              </article>
            ))}
          </section>
          <section className="panel"><h2 style={{ marginBottom: 12 }}>{t("review.spread")}</h2><Hbars label={t("review.spread")} list={STARS.map((n) => ({ label: `${n} ★`, value: spread.get(n) ?? 0 }))} /></section>
        </div>
      )}
    </>
  );
}
