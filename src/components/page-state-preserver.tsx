"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function PageStatePreserver() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    const key = `page-scroll:${pathname}:${searchParams.toString()}`;
    const saved = sessionStorage.getItem(key) ?? sessionStorage.getItem(`page-scroll:last:${pathname}`);
    if (saved !== null) {
      const position = Number(saved);
      if (Number.isFinite(position)) {
        requestAnimationFrame(() => window.scrollTo({ top: position, behavior: "auto" }));
      }
    }

    const preserve = () => {
      sessionStorage.setItem(key, String(window.scrollY));
      sessionStorage.setItem(`page-scroll:last:${pathname}`, String(window.scrollY));
    };
    window.addEventListener("beforeunload", preserve);
    document.addEventListener("submit", preserve, true);

    return () => {
      window.removeEventListener("beforeunload", preserve);
      document.removeEventListener("submit", preserve, true);
    };
  }, [pathname, searchParams]);

  return null;
}
