import React, { useId } from 'react';

// Shared TriUniq Labs logo. Place in src/components/Logo.jsx
export default function Logo({ size = 38, className = '', href }) {
  const gradId = useId();
  const baseCls = `group inline-flex items-center gap-2.5 rounded-2xl border border-white/25 bg-white/10 py-1.5 pl-2 pr-3.5 text-white no-underline backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/20 ${className}`;
  const inner = (
    <>
      <svg className="rounded-[10px] bg-white p-[3px]" viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#08a7bb" />
            <stop offset="1" stopColor="#7a5cff" />
          </linearGradient>
        </defs>
        <g className="origin-[20px_24px] animate-[spin_14s_linear_infinite] group-hover:[animation-duration:4s] motion-reduce:animate-none">
          <path d="M20 5 L35 32 H5 Z" fill="none" stroke={`url(#${gradId})`} strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="20" cy="5" r="3.6" fill="#08a7bb" />
          <circle cx="35" cy="32" r="3.6" fill="#7a5cff" />
          <circle className="animate-pulse motion-reduce:animate-none" cx="5" cy="32" r="3.6" fill="#ffc51c" />
        </g>
        <circle cx="20" cy="24" r="2.2" fill="#062d4d" />
      </svg>
      <span className="flex flex-col leading-none">
        <strong className="text-[17px]">
          Tri<em className="not-italic text-[#ffc51c]">Uniq</em>
        </strong>
        <small className="mt-[3px] text-[9px] tracking-[0.35em] opacity-75">LABS</small>
      </span>
    </>
  );

  if (href) {
    return (
      <a className={baseCls} href={href} target="_blank" rel="noopener noreferrer" aria-label="Made by TriUniq Labs (opens triuniqlabs.com)">
        {inner}
      </a>
    );
  }
  return <span className={baseCls}>{inner}</span>;
}