import React from 'react';

export const SparkleLogo: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <div
    style={{ width: size, height: size }}
    className="rounded-full bg-gradient-to-br from-[#7C2AE8] to-[#9333EA] flex items-center justify-center shadow-sm shrink-0"
  >
    <svg
      viewBox="0 0 24 24"
      className="w-5 h-5 text-white"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 2C12.7 7.5 16.5 11.3 22 12C16.5 12.7 12.7 16.5 12 22C11.3 16.5 7.5 12.7 2 12C7.5 11.3 11.3 7.5 12 2Z" />
    </svg>
  </div>
);
