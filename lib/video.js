// التعرف على رابط الفيديو وتحويله إلى صيغة التضمين
export function parseVideo(link) {
  let url;
  try { url = new URL(link); } catch { return null; }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.replace(/^(www|m|web)\./, "");
  const match = (re) => url.pathname.match(re)?.[1];
  let id;
  if (host === "youtu.be" || host === "youtube.com") {
    id = host === "youtu.be" ? url.pathname.slice(1) : url.searchParams.get("v") || match(/^\/(?:shorts|embed|live)\/([\w-]+)/);
    return /^[\w-]{6,20}$/.test(id || "") ? { src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1`, tall: url.pathname.startsWith("/shorts/") } : null;
  }
  if (host === "tiktok.com" && (id = match(/\/video\/(\d+)/))) return { src: `https://www.tiktok.com/player/v1/${id}?autoplay=1`, tall: true };
  if (host === "facebook.com" || host === "fb.watch")
    return { src: "https://www.facebook.com/plugins/video.php?autoplay=1&show_text=false&href=" + encodeURIComponent(url.href), tall: /\/reel\//.test(url.pathname) };
  if (host === "instagram.com") {
    const m = url.pathname.match(/\/(p|reel|tv)\/([\w-]+)/);
    return m ? { src: `https://www.instagram.com/${m[1]}/${m[2]}/embed`, tall: true } : null;
  }
  if (/\.(mp4|webm)$/i.test(url.pathname)) return { file: url.href };
  return null;
}
