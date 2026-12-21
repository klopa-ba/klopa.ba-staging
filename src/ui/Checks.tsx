type Props = { label: string; hint?: string; name: string; options: { id: string; text: string }[]; chosen?: string[];
  /** "grid" for long lists, "tiles" for the services of a shop. */
  look?: "grid" | "tiles" };

/** A group of choices, several can be ticked. */
export function Checks({ label, hint, name, options, chosen = [], look }: Props) {
  return (
    <fieldset className="stack tight">
      <legend className="label">{label}</legend>
      {hint && <p className="sm muted">{hint}</p>}
      <div className={look === "grid" ? "check-grid" : look === "tiles" ? "mix-options" : "checks"}>
        {options.map((o) => <label key={o.id} className={look === "tiles" ? "mix-option" : "check"}><input type="checkbox" name={name} value={o.id} defaultChecked={chosen.includes(o.id)} />{o.text}</label>)}
      </div>
    </fieldset>
  );
}
