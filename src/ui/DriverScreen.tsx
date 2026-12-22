"use client";
import { atDoor } from "@/core/delivery";
import { formatMoney } from "@/core/menu";
import { orderNo } from "@/core/orders";
import { cashDue } from "@/core/pickup";
import { fill, translator, type Lang } from "@/i18n/texts";
import { stepOrderAction } from "@/server/actions";
import type { readDeliveries } from "@/server/orders";
import { useAction } from "./ActionButton";
import { Remaining } from "./Board";
import { Directions, Dispatch } from "./Dispatch";
import { Empty, WorkTitle } from "./kit";
import { AtTable } from "./OrderParts";
import { CashButton } from "./OrderWindows";
import { useNow } from "./useNow";

type Data = NonNullable<Awaited<ReturnType<typeof readDeliveries>>>;

/** Only deliveries: where to go, whom to call and how much to take. No dishes, no notes of the staff. */
export function DriverScreen({ lang, shop, data }: { lang: Lang; shop: { id: string; name: string }; data: Data }) {
  const t = translator(lang), [run, busy] = useAction(lang), now = useNow(data.now);
  return (
    <>
      <WorkTitle title={t("screen.driver")} sub={t("screen.driverText")} />
      {!data.orders.length ? <Empty title={t("screen.empty")} text={shop.name} /> : (
        <div className="mix-grid">
          {data.orders.map((o) => {
            const due = atDoor(o);
            return (
              <article key={o.id} className="panel stack">
                <div className="row between"><h2>{orderNo(o.number)}</h2>{o.status !== "completed" && due !== null && <Remaining lang={lang} due={due} now={now} />}</div>
                <AtTable lang={lang} order={o} wide />
                <div><h3>{o.address}</h3>{o.addressNote && <p>{o.addressNote}</p>}<Directions lang={lang} at={o.at} /></div>
                <p>{o.name} · <a className="link" href={`tel:${o.phone.replace(/[^+0-9]/g, "")}`}>{o.phone}</a></p>
                {o.note && <p className="sm">„{o.note}“</p>}
                <p><strong className="num">{formatMoney(o.total)}</strong>{o.changeFrom && <small> · {fill(t("board.change"), { n: formatMoney(o.changeFrom - o.total) })}</small>}</p>
                <Dispatch lang={lang} branch={shop.id} order={o} assign />
                {cashDue(o) ? <CashButton lang={lang} branch={shop.id} order={o} /> : !o.failed && <button type="button" className="btn green" disabled={busy} onClick={() => run(stepOrderAction, { branch: shop.id, id: o.id, status: o.status })}>{t(o.status === "ready" ? "board.out" : "board.delivered")}</button>}
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
