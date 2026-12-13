import React, { useId } from "react";

interface BrandLogoProps {
  size?: number;
  className?: string;
  decorative?: boolean;
}

export function BrandLogo({
  size = 32,
  className = "",
  decorative = true,
}: BrandLogoProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const crestGradId = `ec-crest-${uid}`;
  const tasselGradId = `ec-tassel-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      className={className}
      style={{ flexShrink: 0, display: "block" }}
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "EnglishCap logo"}
    >
      <defs>
        <linearGradient
          id={crestGradId}
          x1="8"
          y1="4"
          x2="56"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#1E6F3F" />
          <stop offset="100%" stopColor="#114224" />
        </linearGradient>
        <linearGradient
          id={tasselGradId}
          x1="32"
          y1="22"
          x2="50"
          y2="39"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#F4A261" />
          <stop offset="100%" stopColor="#D96B27" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${crestGradId})`} />
      <rect
        x="5.5"
        y="5.5"
        width="53"
        height="53"
        rx="11.5"
        stroke="#FAF8F3"
        strokeOpacity="0.18"
        strokeWidth="1.25"
      />

      <path d="M32 13.5 L51.5 22.5 L32 31.5 L12.5 22.5 Z" fill="#FAF8F3" />
      <path
        d="M20.5 27.8 V34.6 C20.5 37.6 25.6 39.8 32 39.8 C38.4 39.8 43.5 37.6 43.5 34.6 V27.8 L32 33.1 L20.5 27.8 Z"
        fill="#DDF0E4"
      />

      <circle cx="32" cy="22.5" r="2.2" fill="#D96B27" />
      <path
        d="M32 22.5 L47.2 26.2 V34.8"
        stroke={`url(#${tasselGradId})`}
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M47.2 33.8 C45.4 35.6 45.2 37.6 47.2 39.2 C49.2 37.6 49 35.6 47.2 33.8 Z"
        fill="#F08A4B"
      />

      <path
        d="M15.5 42.6 C21.5 41.2 27.4 42.8 32 46.2 C36.6 42.8 42.5 41.2 48.5 42.6"
        stroke="#FAF8F3"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M19.5 48.2 C24.2 47.2 28.4 48.4 32 51 C35.6 48.4 39.8 47.2 44.5 48.2"
        stroke="#8CE0AB"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  );
}
