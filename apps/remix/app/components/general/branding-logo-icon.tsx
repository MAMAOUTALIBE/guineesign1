import type { SVGAttributes } from 'react';

export type LogoProps = SVGAttributes<SVGSVGElement>;

export const BrandingLogoIcon = ({ ...props }: LogoProps) => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="GuinéeSign1" {...props}>
      <rect x="3" y="3" width="58" height="58" rx="15" fill="#00704A" />
      <path d="M24 20 34 11h7v26L34 50 27 37V25l-3 2.5Z" fill="#fff" />
      <path d="M34 47V35" fill="none" stroke="#00704A" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="34" cy="33" r="2.8" fill="#00704A" />
      <path d="M20 54h28" fill="none" stroke="#F2B90C" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
};
