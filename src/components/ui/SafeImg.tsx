"use client";

import React, { useEffect, useRef, useState } from "react";

export function SafeImg({
  src,
  fallback = "/placeholders/item-placeholder.svg",
  alt,
  className = "",
}: {
  src?: string | null;
  fallback?: string;
  alt: string;
  className?: string;
}) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth === 0 && !failed) {
      setFailed(true);
    }
  }, [src, failed]);

  const resolved = !src || failed ? fallback : src;

  return (
    <img
      ref={imgRef}
      src={resolved}
      alt={alt}
      onError={() => {
        if (!failed) setFailed(true);
      }}
      className={className}
    />
  );
}
