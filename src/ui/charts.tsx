/* The two charts of the prototype (js/core/ui.js: bars and hbars). */

type Bar = { value: number; label: string; tip: string };

/** One column for each day. The highest one shows its number, the others show it when touched. */
export function Bars({ label, list }: { label: string; list: Bar[] }) {
  const max = Math.max(1, ...list.map((x) => x.value)), top = list.findIndex((x) => x.value === max), every = Math.ceil(list.length / 8);
  return (
    <div className="bars" role="group" aria-label={label}>
      {list.map((x, i) => (
        <div key={i} className="bar" tabIndex={0} data-tip={x.tip} role="img" aria-label={x.tip}>
          {i === top && x.value > 0 && <span className="direct">{x.value}</span>}
          <i style={{ height: `${(x.value / max) * 76}%` }} />
          <span className="axis">{(list.length - 1 - i) % every ? "" : x.label}</span>
        </div>
      ))}
    </div>
  );
}

export function Hbars({ label, list }: { label: string; list: { value: number; label: string; /** Instead of the number, for example an amount. */ show?: string; tip?: string }[] }) {
  const max = Math.max(1, ...list.map((x) => x.value));
  return (
    <div className="hbars" role="group" aria-label={label}>
      {list.map((x) => <div key={x.label} className="hbar" {...(x.tip ? { "data-tip": x.tip, tabIndex: 0 } : {})}><span>{x.label}</span><span className="track"><i style={{ width: `${(x.value / max) * 100}%` }} /></span><b className="num">{x.show ?? x.value}</b></div>)}
    </div>
  );
}
