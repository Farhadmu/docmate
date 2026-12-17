'use client';

import { useRef } from 'react';
import type { NormalizedBox, ScreeningSite } from '@/lib/patient-assistant/client/types';

interface AlignmentOverlayProps {
  site: ScreeningSite;
  roiBox: NormalizedBox;
  whiteBox: NormalizedBox;
  showWhiteBox: boolean;
  interactive?: boolean;
  onRoiChange?: (box: NormalizedBox) => void;
  onWhiteChange?: (box: NormalizedBox) => void;
}

const MIN_SIZE = 0.04;

const ROI_LABEL_BN: Record<ScreeningSite, string> = {
  conjunctiva: 'লক্ষ্য: চোখের পাতা (ROI)',
  nailbed: 'লক্ষ্য: নখের গোড়া (ROI)',
  sclera: 'লক্ষ্য: চোখের সাদা অংশ (ROI)',
};

function clampBox(box: NormalizedBox): NormalizedBox {
  const w = Math.min(0.92, Math.max(MIN_SIZE, box.w));
  const h = Math.min(0.92, Math.max(MIN_SIZE, box.h));
  const x = Math.min(1 - w, Math.max(0, box.x));
  const y = Math.min(1 - h, Math.max(0, box.y));
  return { x, y, w, h };
}

type DragTarget = {
  which: 'roi' | 'white';
  mode: 'move' | 'resize';
  startClientX: number;
  startClientY: number;
  startBox: NormalizedBox;
};

export function AlignmentOverlay({
  site,
  roiBox,
  whiteBox,
  showWhiteBox,
  interactive = false,
  onRoiChange,
  onWhiteChange,
}: AlignmentOverlayProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<DragTarget | null>(null);

  const beginDrag = (
    e: React.PointerEvent<SVGElement>,
    which: 'roi' | 'white',
    mode: 'move' | 'resize'
  ) => {
    if (!interactive) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      which,
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startBox: which === 'roi' ? { ...roiBox } : { ...whiteBox },
    };
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    const svg = svgRef.current;
    if (!drag || !svg) return;

    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dx = (e.clientX - drag.startClientX) / rect.width;
    const dy = (e.clientY - drag.startClientY) / rect.height;

    const next =
      drag.mode === 'move'
        ? clampBox({ ...drag.startBox, x: drag.startBox.x + dx, y: drag.startBox.y + dy })
        : clampBox({ ...drag.startBox, w: drag.startBox.w + dx, h: drag.startBox.h + dy });

    if (drag.which === 'roi') onRoiChange?.(next);
    else onWhiteChange?.(next);
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const renderBox = (
    which: 'roi' | 'white',
    box: NormalizedBox,
    stroke: string,
    fill: string,
    labelBg: string,
    labelText: string,
    labelColor: string,
    handleFill: string
  ) => {
    const x = box.x * 1000;
    const y = box.y * 1000;
    const w = box.w * 1000;
    const h = box.h * 1000;
    const labelY = y > 46 ? y - 34 : y + 10;

    return (
      <g key={which}>
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={14}
          fill={fill}
          stroke={stroke}
          strokeWidth={5}
          strokeDasharray={which === 'white' ? '16 10' : undefined}
          className={interactive ? 'cursor-move touch-none' : 'pointer-events-none'}
          onPointerDown={(e) => beginDrag(e, which, 'move')}
        />
        <path
          d={`M ${x + 26} ${y} L ${x} ${y} L ${x} ${y + 26} M ${x + w - 26} ${y} L ${x + w} ${y} L ${x + w} ${y + 26} M ${x} ${y + h - 26} L ${x} ${y + h} L ${x + 26} ${y + h}`}
          fill="none"
          stroke={stroke}
          strokeWidth={8}
          strokeLinecap="round"
          className="pointer-events-none"
        />
        <g className="pointer-events-none">
          <rect
            x={x}
            y={labelY}
            width={Math.min(420, Math.max(210, labelText.length * 13))}
            height={30}
            rx={8}
            fill={labelBg}
          />
          <text x={x + 12} y={labelY + 21} fill={labelColor} fontSize={19} fontWeight={700}>
            {labelText}
          </text>
        </g>

        {interactive && (
          <g
            className="cursor-nwse-resize touch-none"
            onPointerDown={(e) => beginDrag(e, which, 'resize')}
          >
            <circle cx={x + w} cy={y + h} r={20} fill={handleFill} stroke="#FFFFFF" strokeWidth={5} />
            <path
              d={`M ${x + w - 7} ${y + h + 7} L ${x + w + 7} ${y + h - 7}`}
              stroke="#FFFFFF"
              strokeWidth={3.5}
              strokeLinecap="round"
            />
          </g>
        )}
      </g>
    );
  };

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 1000 1000"
      preserveAspectRatio="none"
      onPointerMove={interactive ? onPointerMove : undefined}
      onPointerUp={interactive ? endDrag : undefined}
      onPointerCancel={interactive ? endDrag : undefined}
      className={`absolute inset-0 size-full select-none ${
        interactive ? 'touch-none' : 'pointer-events-none'
      }`}
      aria-label="ডুয়াল-বক্স অ্যালাইনমেন্ট গাইড"
    >
      {!interactive && <rect x={0} y={0} width={1000} height={1000} fill="rgba(15, 23, 42, 0.22)" />}
      {renderBox(
        'roi',
        roiBox,
        '#38BDF8',
        'rgba(56, 189, 248, 0.16)',
        '#0284C7',
        ROI_LABEL_BN[site],
        '#FFFFFF',
        '#0284C7'
      )}
      {showWhiteBox &&
        renderBox(
          'white',
          whiteBox,
          '#FFFFFF',
          'rgba(248, 250, 252, 0.14)',
          '#0F172A',
          'সাদা কাগজ (White Ref)',
          '#FFFFFF',
          '#0F172A'
        )}
    </svg>
  );
}
