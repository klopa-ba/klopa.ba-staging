"use client";
import { useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ActionResult } from "@/core/accounts";
import { PLACES } from "@/core/codes";
import { MOST_STAMPS, REWARD_KINDS, showNo, type Rules } from "@/core/loyalty";
import { formatAmount, formatMoney } from "@/core/menu";
import type { Named } from "@/core/orders";
import { fill, plural, translator, type Lang, type TextKey } from "@/i18n/texts";
import { fixStampsAction, handStampAction, loyaltyRulesAction, newCardAction, setCardAction, workerPhoneAction } from "@/server/actions";
import type { OpenCard, Worker } from "@/server/loyalty";
import { ActionForm, type Action } from "./ActionForm";
import { Field, Select } from "./Field";
import { Icon } from "./Icon";
import { Logo, Pill, say } from "./kit";
import { cardTone, LogLines } from "./loyalty-parts";
import { goalText, rewardText } from "./loyalty-text";
import { Modal } from "./Modal";
import { Print } from "./OrderParts";
import { dateText } from "./order-text";
import { percentText } from "./promo-text";

type Shop = { id: string; name: string; color: string };
type Target = { id: string; no: string; name: string; inApp: boolean };
const Back = ({ lang, onClose }: { lang: Lang; onClose: () => void }) => <button type="button" className="btn light" onClick={onClose}>{translator(lang)("app.back")}</button>;

/** A stamp or a reward by hand. Without `card` the worker types the number of the card. */
function StampWindow({ lang, shop, rules: r, card: c, use, onClose }: { lang: Lang; shop: Shop; rules: Rules; card?: Target; use?: boolean; onClose: () => void }) {
  const t = translator(lang);
  return (
    <Modal lang={lang} title={t(use ? "loy.useNowStaff" : "loy.stampNow")} sub={c?.name} onClose={onClose}>
      <ActionForm lang={lang} action={handStampAction} button={use ? "loy.useNowStaff" : "loy.manualBtn"} look={use ? "green" : ""} said={use ? "loy.usedNow" : "loy.stamped"} onDone={onClose} keep beside={<Back lang={lang} onClose={onClose} />}>
        <input type="hidden" name="branch" value={shop.id} /><input type="hidden" name="use" value={use ? "1" : ""} />
        {use ? <p className="notice green">{fill(t("loy.useText"), { n: rewardText(lang, r), s: plural(lang, r.goal, "stamps") })}</p> : <p className="sm muted">{fill(t("loy.stampText"), { n: formatMoney(r.minSpend) })}</p>}
        <Field label={t("card.no")} name="cardNo" defaultValue={c && showNo(c.no)} readOnly={Boolean(c)} placeholder="KL-0000-0000" autoComplete="off" maxLength={20} />
        <div className="field-row"><Field label={t(r.needBill ? "loy.billNo" : "loy.billNoOpt")} name="bill" maxLength={20} autoComplete="off" required={r.needBill} /><Field label={t("loy.spent")} name="spent" inputMode="decimal" maxLength={8} autoComplete="off" /></div>
        {r.needCode && (!c || c.inApp) && <Field label={t("loy.guestCode")} name="guestCode" hint={t("loy.guestCodeHint")} inputMode="numeric" maxLength={4} autoComplete="off" required={Boolean(c)} />}
      </ActionForm>
    </Modal>
  );
}
export function StampButton({ lang, shop, rules }: { lang: Lang; shop: Shop; rules: Rules | null }) {
  const [open, setOpen] = useState(false);
  return <><button type="button" className="btn" disabled={!rules} onClick={() => setOpen(true)}><Icon name="check" />{translator(lang)("loy.stampNow")}</button>{open && rules && <StampWindow lang={lang} shop={shop} rules={rules} onClose={() => setOpen(false)} />}</>;
}

/** After saving, the new card opens, so it can be printed. */
export function NewCardButton({ lang, shop, base }: { lang: Lang; shop: Shop; base: string }) {
  const t = translator(lang), router = useRouter(), [open, setOpen] = useState(false), made = useRef(""), close = () => setOpen(false);
  const add: Action = async (before, data) => { const r: ActionResult & { id?: string } = await newCardAction(before, data); made.current = r.id ?? ""; return r; };
  return (
    <>
      <button type="button" className="btn light push" onClick={() => setOpen(true)}><Icon name="plus" />{t("card.add")}</button>
      {open && (
        <Modal lang={lang} title={t("card.add")} onClose={close}>
          <ActionForm lang={lang} action={add} button="card.add" said="card.added" keep onDone={() => { close(); router.replace(`${base}/loyalty?card=${made.current}`, { scroll: false }); }} beside={<Back lang={lang} onClose={close} />}>
            <input type="hidden" name="branch" value={shop.id} />
            <p className="sm muted">{t("card.addText")}</p>
            <Field label={t("book.name")} name="name" minLength={2} maxLength={40} autoComplete="off" /><Field label={t("shop.phone")} name="phone" type="tel" maxLength={20} placeholder="061 555 110" autoComplete="off" />
          </ActionForm>
        </Modal>
      )}
    </>
  );
}

/** The card on paper: the QR code holds the same number that is written below it. */
const PaperCard = ({ lang, shop, rules, card: c }: { lang: Lang; shop: Shop; rules: Rules | null; card: OpenCard }) => (
  <div className="card-sheet"><div className="qr-card" style={{ "--card": shop.color } as CSSProperties}>
    <header><strong>{shop.name}</strong></header>
    {/* eslint-disable-next-line @next/next/no-img-element -- made by the server, needs no optimisation */}
    <img className="qr" src={c.picture} alt="" width={260} height={260} />
    <b className="link-title num">{showNo(c.no)}</b><p>{c.name}{rules && <><br />{goalText(lang, rules)}</>}</p><Logo />
  </div></div>
);

/** A window needs the browser. The page with an open card may come from the server, so the window waits until the browser has the page. */
const never = () => () => {}, useBrowser = () => useSyncExternalStore(never, () => true, () => false);

type Step = "" | "stamp" | "use" | "fix" | "swap" | "blocked" | "active" | "removed";
const STEP_TEXT = { swap: "swap", blocked: "block", removed: "remove", active: "unblock" } as const;
/** One card with its own log and everything that can be done with it. The address of the page says which card is open, `back` is the page without it. */
export function CardWindow({ lang, shop, rules, card: c, owner, manages, on, back, log }: { lang: Lang; shop: Shop; rules: Rules | null; card: OpenCard; /** Corrections are only for the owner and Klopa. */ owner: boolean; manages: boolean; /** The programme runs. */ on: boolean; back: string; /** The page with all lines of this card. */ log: string }) {
  const t = translator(lang), router = useRouter(), [step, setStep] = useState<Step>(""), [printing, setPrinting] = useState(false), here = () => setStep(""), browser = useBrowser();
  const goal = rules?.goal ?? 8, active = c.status === "active", row = (name: string, value: ReactNode) => <><dt>{name}</dt><dd className="num">{value}</dd></>;
  const why = <Field label={t("card.why")} name="why" minLength={3} maxLength={100} autoComplete="off" />, ids = <><input type="hidden" name="branch" value={shop.id} /><input type="hidden" name="id" value={c.id} /></>;
  if (!browser) return null;
  if (rules && (step === "stamp" || step === "use")) return <StampWindow lang={lang} shop={shop} rules={rules} card={c} use={step === "use"} onClose={here} />;
  if (step === "fix") return (
    <Modal lang={lang} title={t("card.fix")} sub={c.name} onClose={here}><ActionForm lang={lang} action={fixStampsAction} button="shop.save" keep onDone={here} beside={<Back lang={lang} onClose={here} />}>{ids}
      <p className="sm muted">{t("card.fixText")}</p><Field label={fill(t("card.fixTo"), { n: c.stamps })} name="stamps" type="number" min={0} max={MOST_STAMPS} defaultValue={c.stamps} />{why}</ActionForm></Modal>
  );
  if (step && step in STEP_TEXT) {
    const name = STEP_TEXT[step as keyof typeof STEP_TEXT], hard = step === "blocked" || step === "removed";
    return (
      <Modal lang={lang} title={t(`card.${name}`)} sub={`${c.name}, ${showNo(c.no)}`} onClose={here}><ActionForm lang={lang} action={setCardAction} button={`card.${name}`} look={hard ? "danger" : ""} said={step === "swap" ? "card.swapped" : undefined} keep onDone={here} beside={<Back lang={lang} onClose={here} />}>{ids}<input type="hidden" name="to" value={step} />
        <p>{t(`card.${name}Text`)}</p>{hard && why}</ActionForm></Modal>
    );
  }
  const button = (to: Step, text: TextKey, look = "light", icon?: "check" | "gift" | "edit", off = false) => <button type="button" className={`btn ${look}`} disabled={off} onClick={() => setStep(to)}>{icon && <Icon name={icon} />}{t(text)}</button>;
  return (
    <Modal lang={lang} wide title={<>{c.name} <Pill tone={cardTone(c, goal)}>{t(active ? (c.stamps >= goal ? "loy.hasReward" : "card.active") : `card.${c.status}`)}</Pill></>} onClose={() => router.replace(back, { scroll: false })}>
      <div className="card-top">
        {/* eslint-disable-next-line @next/next/no-img-element -- made by the server, needs no optimisation */}
        <div className="card-qr"><img src={c.picture} alt={t("card.no")} width={114} height={114} /></div>
        <dl className="detail-list">{row(t("card.no"), <strong>{showNo(c.no)}</strong>)}{c.old.length > 0 && row(t("card.old"), c.old.map(showNo).join(", "))}{row(t("card.kind"), t(c.inApp ? "card.inApp" : "card.printed"))}{row(t("shop.phone"), c.phone || "–")}{row(t("loy.stamps"), `${c.stamps}/${goal}`)}{row(t("loy.used"), `${c.redeemed} (${formatMoney(c.saved)})`)}{row(t("card.since"), dateText(c.joinedAt))}</dl>
      </div>
      {c.status !== "removed" && (
        <div className="card-acts">
          {active && on && <>{button("stamp", "loy.manualBtn", "", "check")}{button("use", "loy.useNowStaff", "green", "gift", c.stamps < goal)}</>}
          <button type="button" className="btn light" onClick={() => setPrinting(true)}><Icon name="printer" />{t("loy.printCard")}</button>
          {owner && <>{button("fix", "card.fix", "light", "edit")}{button("swap", "card.swap")}{active ? button("blocked", "card.block") : button("active", "card.unblock")}{button("removed", "card.remove", "danger")}</>}
        </div>
      )}
      <h3 className="card-log">{t("loy.tab.log")}</h3>
      <LogLines lang={lang} list={c.log} />
      {manages && c.lines > c.log.length && <Link className="link" href={log}>{fill(t("loy.logAll"), { n: c.lines })}</Link>}
      {printing && <Print onDone={() => setPrinting(false)}><PaperCard lang={lang} shop={shop} rules={rules} card={c} /></Print>}
    </Modal>
  );
}

/** The private phone of a worker, so nobody collects stamps on their own card. */
export function WorkerPhone({ lang, branch, worker: w }: { lang: Lang; branch: string; worker: Worker }) {
  const t = translator(lang), [open, setOpen] = useState(false), close = () => setOpen(false), name = `${t("cart.edit")}: ${w.name}`;
  return (
    <>
      <button type="button" className="icon-btn" aria-label={name} title={name} onClick={() => setOpen(true)}><Icon name="edit" /></button>
      {open && <Modal lang={lang} title={w.name} sub={t(`role.${w.role}`)} onClose={close}><ActionForm lang={lang} action={workerPhoneAction} button="shop.save" keep onDone={close} beside={<Back lang={lang} onClose={close} />}><input type="hidden" name="branch" value={branch} /><input type="hidden" name="user" value={w.id} /><Field label={t("staff.ownPhone")} name="workerPhone" type="tel" maxLength={20} defaultValue={w.phone} hint={t("staff.phoneHint")} required={false} autoComplete="off" /></ActionForm></Modal>}
    </>
  );
}

/** Where stamps are earned, what a full card gives, and the protection for stamps by hand. */
export function RulesForm({ lang, branch, rules: r, dishes }: { lang: Lang; branch: string; rules: Rules; dishes: (Named & { id: string; price: number })[] }) {
  const t = translator(lang), [kind, setKind] = useState(r.kind);
  const places = (name: "earnIn" | "useIn") => <fieldset className="stack tight"><legend className="label">{t(`loy.${name}`)}</legend><div className="radio-cards">{PLACES.map((p) => <label key={p} className="radio-card"><input type="radio" name={name} value={p} defaultChecked={r[name] === p} /><span><strong>{t(`place.${p}`)}</strong><br /><small>{t(`loy.${name}.${p}`)}</small></span></label>)}</div></fieldset>;
  const guard = (name: "needCode" | "needBill") => <label className="radio-card"><input type="checkbox" name={name} defaultChecked={r[name]} /><span><strong>{t(`loy.${name}`)}</strong><br /><small>{t(`loy.${name}Text`)}</small></span></label>;
  return (
    <ActionForm lang={lang} action={loyaltyRulesAction} button="shop.save" className="stack" keep>
      <input type="hidden" name="branch" value={branch} />
      <section className="panel stack">
        <h2>{t("loy.rules")}</h2>{places("earnIn")}{places("useIn")}
        <div className="field-row"><Field label={t("loy.goal")} name="goal" type="number" min={3} max={12} defaultValue={r.goal} /><Field label={t("loy.min")} name="minSpend" inputMode="decimal" maxLength={7} defaultValue={formatAmount(r.minSpend)} required={false} /></div>
        <div className="field-row">
          <Select label={t("loy.kind")} name="rewardKind" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>{REWARD_KINDS.map((k) => <option key={k} value={k}>{t(`loy.kind.${k}`)}</option>)}</Select>
          {kind === "dish" ? <Select label={t("loy.dish")} name="freeDish" defaultValue={r.dish?.id}>{dishes.map((d) => <option key={d.id} value={d.id}>{say(lang, d)} ({formatMoney(d.price)})</option>)}</Select>
            : kind === "percent" ? <Field key="percent" label={t("loy.percent")} name="reward" inputMode="decimal" maxLength={6} defaultValue={r.kind === "percent" ? percentText(r.value) : "20"} />
              : <Field key="amount" label={t("loy.amount")} name="reward" inputMode="decimal" maxLength={7} defaultValue={formatAmount(r.kind === "amount" ? r.value : 1000)} />}
        </div>
      </section>
      <section className="panel stack">
        <div><h2>{t("loy.safe")}</h2><p className="sm muted">{t("loy.safeSub")}</p></div>{guard("needCode")}{guard("needBill")}
        <Field label={t("loy.dayLimit")} name="dayLimit" type="number" min={1} max={200} defaultValue={r.dayLimit} hint={t("loy.dayLimitHint")} />
      </section>
    </ActionForm>
  );
}
