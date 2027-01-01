// رسمة متجر ثلاثي الأبعاد (SVG خفيف)، واللافتة تحمل اسم المتجر
export default function StoreArt({ name }) {
  const stripes = [0, 1, 2, 3, 4, 5];
  return (
    <svg className="v2-art" viewBox="0 0 160 150" role="img" aria-label="متجرك">
      <ellipse cx="80" cy="134" rx="74" ry="13" fill="#c4b5fd" opacity="0.45" />
      <path d="M12 122L96 138L150 118L66 106Z" fill="#ede9fe" />
      <path d="M12 122V128L96 145V138ZM96 138V145L150 124V118Z" fill="#a78bfa" />
      <path d="M24 56L100 66V132L24 118Z" fill="#f5f3ff" />
      <path d="M100 66L140 50V115L100 132Z" fill="#c4b5fd" />
      <path d="M24 56L64 44L140 50L100 66Z" fill="#ddd6fe" />
      <path d="M33 84L52 87V111L33 108Z" fill="#fbcfe8" stroke="#fff" strokeWidth="3" />
      <path d="M63 88L85 91V129L63 125Z" fill="#4338ca" stroke="#fff" strokeWidth="2" />
      <circle cx="80" cy="110" r="2" fill="#fde68a" />
      <path d="M110 80L130 72V97L110 106Z" fill="#fde7f3" stroke="#fff" strokeWidth="3" />
      {stripes.map((i) => {
        const x = 20 + i * 14, y = 64 + i * 1.9, fill = i % 2 ? "#fff" : "#5548d9";
        return <path key={i} d={`M${x + 5} ${y - 9}l14 1.9 -5 15 -14 -1.9Z M${x} ${y + 6}q6 10 14 1.9Z`} fill={fill} />;
      })}
      <path d="M100 75L140 58L146 68L105 87Z" fill="#6a5ce8" />
      <path d="M36 24L112 34V56L36 46Z" fill="#3429b0" />
      <path d="M112 34L120 30V52L112 56ZM36 24L44 20L120 30L112 34Z" fill="#6a5ce8" />
      <text x="74" y="44" textAnchor="middle" transform="rotate(7.5 74 40)" fontSize="8" fontWeight="bold" fill="#fff" direction="ltr" textLength={Math.min(66, name.length * 4.6)} lengthAdjust="spacingAndGlyphs">{name.slice(0, 16)}</text>
      {[[22, 110], [134, 108]].map(([x, y]) => (
        <g key={x}>
          <path d={`M${x - 6} ${y + 8}h12l-2 12h-8Z`} fill="#fff" stroke="#ddd6fe" />
          <circle cx={x} cy={y} r="8" fill="#34d399" />
          <circle cx={x - 2} cy={y - 3} r="4" fill="#6ee7b7" />
        </g>
      ))}
    </svg>
  );
}
