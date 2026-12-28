let cache;

// البلديات من rehab-Group/algeria-wilayas (رخصة MIT)
export function loadCommunes() {
  cache ||= fetch("/communes.json")
    .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
    .catch((e) => { cache = null; throw e; });
  return cache;
}
