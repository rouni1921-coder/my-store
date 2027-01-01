import { cardStyle } from "./StoreLook";
import { cdn } from "../lib/image";

export default function StoreHeader({ store, theme }) {
  const { design, name } = store;
  const safe = (url) => url?.startsWith("https://");
  return (
    <header className="mb-4">
      {design.announcement && <p className="sf-announce" style={{ background: theme.color }}>{design.announcement}</p>}
      {safe(design.banner) && <img src={cdn(design.banner, 1280)} alt="" className="sf-cover" />}
      <div className={`sf-brand ${safe(design.banner) ? "over" : ""}`} style={cardStyle(theme)}>
        {safe(design.logo) && <img src={cdn(design.logo, 160)} alt="" />}
        <h1 data-raw style={{ color: theme.color }}>{name}</h1>
      </div>
    </header>
  );
}
