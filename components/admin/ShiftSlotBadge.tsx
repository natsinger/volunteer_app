// Shows whether a Tuesday or Friday shift counts as morning/evening or
// opening/closing, the same way the scheduler matches volunteer preferences.
// A shift with no slot set gets an amber "?" badge, because its slot is only
// guessed from the start time.
import React from 'react';
import { Shift } from '../../types';
import { getShiftSlotInfo } from '../../lib/availabilityUtils';

const ShiftSlotBadge: React.FC<{ shift: Shift; className?: string }> = ({ shift, className = '' }) => {
  const info = getShiftSlotInfo(shift);
  if (!info) return null;
  const colour = info.inferred
    ? 'bg-amber-100 text-amber-800 border border-amber-300'
    : info.label === 'Opening' || info.label === 'Morning'
      ? 'bg-yellow-100 text-yellow-800'
      : 'bg-violet-100 text-violet-800';
  const title = info.inferred
    ? `No slot is set on this shift, so it counts as ${info.label} only because it starts at ${shift.startTime.slice(0, 5)}`
    : `Counts as ${info.label} when matching volunteer preferences`;
  return (
    <span data-testid="shift-slot" title={title} className={`px-1 rounded text-[10px] font-bold whitespace-nowrap ${colour} ${className}`}>
      {info.label}{info.inferred ? '?' : ''}
    </span>
  );
};

export default ShiftSlotBadge;
