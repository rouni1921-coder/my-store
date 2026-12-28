export default function StoreHeader({ store }) {
  const { design, name } = store;
  const color = design.color || "#5b21b6";
  return (
    <>
      {design.announcement && <p className="mb-3 rounded-xl p-2 text-center text-white" style={{ background: color }}>{design.announcement}</p>}
      {design.banner?.startsWith("https://") && <img src={design.banner} alt="" className="mb-3 max-h-60 w-full rounded-2xl object-cover" />}
      <h1 className="mb-4 text-center text-2xl font-black" style={{ color }}>{name}</h1>
    </>
  );
}
