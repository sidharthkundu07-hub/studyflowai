interface StudyFlowLogoProps {
  className?: string;
}

const StudyFlowLogo = ({ className = "w-6 h-6" }: StudyFlowLogoProps) => (
  <svg viewBox="0 0 32 32" fill="none" className={className}>
    {/* Open book base */}
    <path
      d="M4 24V10C4 10 8 7 16 7C24 7 28 10 28 10V24C28 24 24 21 16 21C8 21 4 24 4 24Z"
      fill="currentColor"
      fillOpacity="0.15"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    {/* Center spine */}
    <path d="M16 7V21" stroke="currentColor" strokeWidth="1.5" />
    {/* AI spark/brain dot */}
    <circle cx="16" cy="4" r="1.5" fill="currentColor" opacity="0.9" />
    {/* Neural connection lines */}
    <path d="M12 4.5L16 4L20 4.5" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.5" />
    {/* Page lines left */}
    <path d="M8 13H14" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.4" />
    <path d="M8 16H13" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.3" />
    {/* Page lines right */}
    <path d="M18 13H24" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.4" />
    <path d="M19 16H24" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.3" />
    {/* Graduation cap hint */}
    <path d="M10 26L16 23L22 26" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.6" />
  </svg>
);

export default StudyFlowLogo;
