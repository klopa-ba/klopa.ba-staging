const COLORS = ["#7c1f4b", "#1f6673", "#35603d", "#6a4c8c", "#8a4b12", "#2f5279"];
type Props = { name: string; photo?: string | null; /** Decides the colour, so it stays the same when the name changes. */ seed?: string; look?: string };

/** The round picture of a person: a photo or the first letters. */
export const Avatar = ({ name, photo, seed = name, look = "" }: Props) => (
  <span className={`avatar ${look}`} style={{ background: COLORS[[...seed].reduce((s, x) => s + x.charCodeAt(0), 0) % COLORS.length] }} aria-hidden="true">
    {/* eslint-disable-next-line @next/next/no-img-element -- a tiny picture that is already inside the page */}
    {photo ? <img src={photo} alt="" /> : name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}
  </span>
);
