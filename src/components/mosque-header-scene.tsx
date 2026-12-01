"use client";

import { useEffect, useState } from "react";

type Scene = "morning" | "afternoon" | "night";

function getScene(hour: number): Scene {
  if (hour >= 3 && hour < 12) return "morning";
  if (hour >= 12 && hour < 15) return "afternoon";
  return "night";
}

export function MosqueHeaderScene() {
  const [scene, setScene] = useState<Scene>("night");

  useEffect(() => {
    const updateScene = () => setScene(getScene(new Date().getHours()));
    updateScene();
    const interval = window.setInterval(updateScene, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <div className={`mosque-art mosque-art--${scene}`} aria-hidden="true">
      <svg className="mosque-landscape" viewBox="0 0 520 260" preserveAspectRatio="xMidYMax meet">
        {scene === "morning" && <circle className="mosque-sun" cx="382" cy="145" r="37" />}
        {scene === "afternoon" && <circle className="mosque-sun" cx="382" cy="105" r="34" />}
        {scene === "night" && (
          <>
            <path className="mosque-moon" d="M382 48a35 35 0 1 0 31 54 29 29 0 0 1-31-54Z" />
            <circle className="mosque-star" cx="326" cy="74" r="2" />
            <circle className="mosque-star" cx="447" cy="103" r="2.5" />
            <circle className="mosque-star" cx="463" cy="49" r="1.8" />
          </>
        )}
        <path className="mosque-hill mosque-hill--back" d="M0 220c75-35 142-30 214-8s117 15 179-4 86-17 127-7v59H0Z" />
        <g className="mosque-silhouette">
          <path d="M205 211h238v49H205z" />
          <path d="M231 211v-18c0-22 17-39 38-39s38 17 38 39v18Zm81 0v-35c0-27 19-49 46-56l10-17 10 17c27 7 46 29 46 56v35Z" />
          <path d="M270 154v-20h14v77h-14zm-5-20 12-17 12 17zm137 77v-70h13l9-19 9 19v70z" />
          <path d="M400 167h36v5h-36zm-4 14h44v5h-44z" />
          <path className="mosque-arch" d="M296 260v-28a17 17 0 0 1 34 0v28zm67 0v-24a15 15 0 0 1 30 0v24z" />
          <path d="M0 239c73-18 126-13 185 5s125 15 198-1 94-16 137-7v24H0Z" />
        </g>
      </svg>
    </div>
  );
}
