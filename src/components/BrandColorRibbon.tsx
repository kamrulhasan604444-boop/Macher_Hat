import { COLOR_RIBBON_COLORS } from '../data/initialData';

// Proportional heights mirroring the playful scalloped capsule ribbon in the reference image
const PILL_HEIGHTS = [14, 8, 12, 10, 13, 15, 11, 13, 10, 14];

interface BrandColorRibbonProps {
  compact?: boolean;
  className?: string;
}

export function BrandColorRibbon({ compact = false, className = '' }: BrandColorRibbonProps) {
  const scale = compact ? 0.8 : 1;
  return (
    <div
      aria-hidden="true"
      className={`w-full grid grid-cols-10 items-start pointer-events-none select-none overflow-hidden ${className}`}
    >
      {COLOR_RIBBON_COLORS.map((color, idx) => (
        <span
          key={`${color}-${idx}`}
          className="block w-full rounded-b-full"
          style={{
            backgroundColor: color,
            height: `${Math.round(PILL_HEIGHTS[idx % PILL_HEIGHTS.length] * scale)}px`,
          }}
        />
      ))}
    </div>
  );
}
