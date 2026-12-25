import Link from "next/link";
import { translator, type Lang } from "@/i18n/texts";
import { Icon } from "./Icon";
import { Pill, VenueLogo } from "./kit";
import type { NewsLine } from "./news-lines";

/** One line of news, the same in the window under the bell and on the whole page. */
export function NewsRow({ lang, n, time, onOpen }: { lang: Lang; n: NewsLine; /** Beside the text. The window writes the day and time below it. */ time?: string; onOpen?: () => void }) {
  const t = translator(lang);
  return (
    <Link className="feed-main" href={n.href} prefetch={onOpen ? false : undefined} onClick={onOpen}>
      <span className={`feed-ic ${n.tone}`}>{n.logo ? <VenueLogo shop={n.logo} /> : <Icon name={n.icon} />}</span>
      <span className="grow"><strong>{n.title}</strong>{n.fresh && <> <Pill tone="amber">{t("feed.new")}</Pill></>}<span className="feed-text">{n.text}</span>{n.code && <Pill tone="amber">{t("code.one")}: {n.code}</Pill>}</span>
      {time && <time className="num">{time}</time>}
    </Link>
  );
}
