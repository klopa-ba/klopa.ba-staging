import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

/** A round button that is switched on or off. */
export const Chip = ({ on, icon, onClick, children }: { on: boolean; icon?: IconName; onClick: () => void; children: ReactNode }) => (
  <button type="button" className={`chip ${on ? "active" : ""}`} aria-pressed={on} onClick={onClick}>{icon && <Icon name={icon} />}{children}</button>
);
