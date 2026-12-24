import type { Lang, TextKey } from "@/i18n/texts";
import type { Action } from "./ActionForm";
import { AskText } from "./AskText";

type Props = { lang: Lang; action: Action; fields: Record<string, string>; /** What is refused. */ about: string; /** Who will read the reason. */ hint: TextKey; label?: TextKey; title?: TextKey; look?: string; most?: number };

/** A button that refuses something. It opens a window that asks for the reason. */
export const Refuse = ({ label = "board.reject", title = "mk.reject", look = "danger small", ...rest }: Props) => <AskText {...rest} label={label} title={title} look={look} sure="danger" field="req.reason" name="reason_text" />;
