"use client";
import { useState } from "react";
import { parseVideo } from "../lib/video";

// لا يُحمَّل أي شيء من المنصة الخارجية قبل الضغط على زر التشغيل
export default function VideoPlayer({ link }) {
  const [play, setPlay] = useState(false);
  if (!link) return null;
  const video = parseVideo(link);
  if (!video)
    return link.startsWith("https://") ? <a className="btn2 mt-3 block" href={link} target="_blank" rel="noreferrer">شاهد الفيديو</a> : null;
  if (video.file) return <video className="mt-3 w-full rounded-xl" src={video.file} controls playsInline preload="none" />;
  const box = `mt-3 w-full overflow-hidden rounded-xl bg-black ${video.tall ? "mx-auto aspect-[9/16] max-w-xs" : "aspect-video"}`;
  return (
    <div className={box}>
      {play ? (
        <iframe className="h-full w-full" src={video.src} title="فيديو المنتج" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
      ) : (
        <button type="button" className="h-full w-full font-bold text-white" onClick={() => setPlay(true)}>▶ شاهد الفيديو</button>
      )}
    </div>
  );
}
