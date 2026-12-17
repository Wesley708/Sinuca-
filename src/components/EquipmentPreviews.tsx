import React, { useId } from 'react';
import type { CueSpec, RoomThemeSpec, TableSpec } from '../types/game';

interface CuePreviewSvgProps {
  cue: CueSpec;
  className?: string;
}

export const CuePreviewSvg: React.FC<CuePreviewSvgProps> = ({ cue, className = 'w-full h-7' }) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `cue-cyl-${uid}`;

  return (
    <svg viewBox="0 0 360 28" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
          <stop offset="38%" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="75%" stopColor="#000000" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.52" />
        </linearGradient>
      </defs>
      <rect x="4" y="9" width="6" height="10" rx="2" fill="#111317" />
      <rect x="10" y="7.5" width="7" height="13" rx="1" fill={cue.accentColor} />
      <polygon points="17,7.5 46,8 46,20 17,20.5" fill={cue.buttColor} />
      <polygon points="31,10.5 38,14 31,17.5 24,14" fill="#FBF7EA" opacity="0.92" />
      <rect x="46" y="8" width="5" height="12" fill={cue.accentColor} />
      <polygon points="51,8.2 122,9.2 122,18.8 51,19.8" fill={cue.wrapColor} />
      <rect x="122" y="9" width="5" height="10" fill={cue.accentColor} />
      <polygon points="127,9.2 186,10.2 186,17.8 127,18.8" fill={cue.buttColor} />
      <polygon points="127,11.2 174,14 127,16.8" fill={cue.accentColor} opacity="0.85" />
      <polygon points="127,12.2 164,14 127,15.8" fill={cue.shaftColor} opacity="0.9" />
      <polygon points="145,12 152,14 145,16 138,14" fill="#FBF7EA" />
      <rect x="186" y="9.6" width="11" height="8.8" fill={cue.accentColor} />
      <rect x="186" y="9.8" width="2" height="8.4" fill="#0B0D10" />
      <rect x="195" y="9.8" width="2" height="8.4" fill="#0B0D10" />
      <polygon points="197,10.2 342,11.7 342,16.3 197,17.8" fill={cue.shaftColor} />
      <rect x="342" y="11.7" width="8" height="4.6" fill="#FAF6EB" />
      <rect x="350" y="11.7" width="1.8" height="4.6" fill="#991B1B" />
      <rect x="351.8" y="11.7" width="2.2" height="4.6" fill="#5C3A21" />
      <path d="M354 11.7 Q357.5 14 354 16.3 Z" fill="#1D4ED8" />
      <polygon points="10,7.5 354,11.7 354,16.3 10,20.5" fill={`url(#${gradId})`} />
    </svg>
  );
};

interface TablePreviewSvgProps {
  table: TableSpec;
  className?: string;
}

export const TablePreviewSvg: React.FC<TablePreviewSvgProps> = ({
  table,
  className = 'w-full h-20',
}) => {
  const uid = useId().replace(/:/g, '');
  const feltId = `tbl-felt-${uid}`;
  const railId = `tbl-rail-${uid}`;

  return (
    <svg
      viewBox="0 0 220 116"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={feltId} cx="50%" cy="48%" r="60%">
          <stop offset="0%" stopColor={table.feltHighlight} />
          <stop offset="100%" stopColor={table.feltColor} />
        </radialGradient>
        <linearGradient id={railId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.28" />
        </linearGradient>
      </defs>
      {/* Outer wooden rail frame */}
      <rect x="0" y="0" width="220" height="116" rx="10" fill={table.railColor} />
      <rect x="0" y="0" width="220" height="116" rx="10" fill={`url(#${railId})`} />
      {/* Inner felt playing surface */}
      <rect x="13" y="13" width="194" height="90" rx="5" fill={`url(#${feltId})`} />
      <rect
        x="13.5"
        y="13.5"
        width="193"
        height="89"
        rx="4.5"
        fill="none"
        stroke="#000000"
        strokeOpacity="0.32"
        strokeWidth="1.5"
      />
      {/* Subtle head string */}
      <line
        x1="66"
        y1="14"
        x2="66"
        y2="102"
        stroke="#ffffff"
        strokeOpacity="0.14"
        strokeWidth="1"
      />
      {/* 6 brass/chrome corner & side pockets */}
      {[
        [14, 14],
        [110, 12],
        [206, 14],
        [14, 102],
        [110, 104],
        [206, 102],
      ].map(([cx, cy], idx) => (
        <g key={idx}>
          <circle cx={cx} cy={cy} r="6.5" fill={table.pocketMetalColor} />
          <circle cx={cx} cy={cy} r="4.5" fill="#090B0E" />
        </g>
      ))}
      {/* Cue ball & 8-ball */}
      <circle cx="66" cy="58" r="5" fill="#F7F4EA" />
      <circle cx="64.5" cy="56.5" r="1.4" fill="#ffffff" />
      <circle cx="154" cy="58" r="5" fill="#14161A" />
      <circle cx="154" cy="58" r="2.2" fill="#F7F4EA" />
    </svg>
  );
};

interface RoomThemePreviewSvgProps {
  theme: RoomThemeSpec;
  className?: string;
}

export const RoomThemePreviewSvg: React.FC<RoomThemePreviewSvgProps> = ({
  theme,
  className = 'w-full h-20',
}) => {
  const uid = useId().replace(/:/g, '');
  const glowId = `room-glow-${uid}`;
  const shadeId = `room-shade-${uid}`;
  const [c0, c1, c2, c3] = theme.swatches;

  return (
    <svg
      viewBox="0 0 220 100"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={glowId} cx="50%" cy="12%" r="72%">
          <stop offset="0%" stopColor={c3} stopOpacity="0.42" />
          <stop offset="55%" stopColor={c2} stopOpacity="0.12" />
          <stop offset="100%" stopColor={theme.ambientColor} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={shadeId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#000000" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.45" />
        </linearGradient>
      </defs>
      {/* 4 vertical material palette bands */}
      <rect x="0" y="0" width="55" height="100" fill={c0} />
      <rect x="55" y="0" width="55" height="100" fill={c1} />
      <rect x="110" y="0" width="55" height="100" fill={c2} />
      <rect x="165" y="0" width="55" height="100" fill={c3} />
      {/* Subtle architectural vignette & overhead warm/accent lamp wash */}
      <rect x="0" y="0" width="220" height="100" fill={`url(#${shadeId})`} />
      <rect x="0" y="0" width="220" height="100" fill={`url(#${glowId})`} />
      {/* Subtle bottom horizon strip */}
      <rect x="0" y="88" width="220" height="12" fill={theme.ambientColor} fillOpacity="0.65" />
    </svg>
  );
};
