import { useId, type ComponentProps } from "react";

export function Field({ label, hint, ...input }: { label: string; hint?: string } & ComponentProps<"input">) {
  const id = useId();
  return (
    <label className="field">
      <span>{label}</span>
      <input required aria-describedby={hint && id} {...input} />
      {hint && <small id={id}>{hint}</small>}
    </label>
  );
}
