/** A group of choices, several can be ticked. */
export function Checks({ label, name, options, chosen = [] }: { label: string; name: string; options: { id: string; text: string }[]; chosen?: string[] }) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="checks">
        {options.map((o) => <label key={o.id} className="check"><input type="checkbox" name={name} value={o.id} defaultChecked={chosen.includes(o.id)} />{o.text}</label>)}
      </div>
    </fieldset>
  );
}
