import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SlotScheduleBuilder } from '@/components/studios/slot-schedule-builder';
import type { RoomSchedulePayload } from '@/types/studio';

const baseSchedule: RoomSchedulePayload = {
  allDaysOpen: true,
  offDays: [],
  startTime: '09:00',
  endTime: '14:00',
  recurringUnavailableHours: [],
  blockedDateSlots: [],
  horizonDays: 14,
};

function StatefulScheduleHarness({
  initial = baseSchedule,
  onLatest,
}: {
  initial?: RoomSchedulePayload;
  onLatest: (value: RoomSchedulePayload) => void;
}) {
  const [value, setValue] = useState<RoomSchedulePayload>(initial);
  return (
    <SlotScheduleBuilder
      value={value}
      onChange={(next) => {
        setValue(next);
        onLatest(next);
      }}
    />
  );
}

describe('SlotScheduleBuilder', () => {
  it('supports switching to custom off-days, toggling weekdays, and blocking recurring daily hours', () => {
    const onLatest = vi.fn();
    render(<StatefulScheduleHarness onLatest={onLatest} />);

    expect(screen.getByText(/7 open days\/week/i)).toBeInTheDocument();

    // Switch to custom off-days (defaults to Friday off = 5)
    fireEvent.click(screen.getByRole('button', { name: /Select Off-Days/i }));
    expect(onLatest).toHaveBeenLastCalledWith(
      expect.objectContaining({
        allDaysOpen: false,
        offDays: [5],
      })
    );
    expect(screen.getByText(/6 open days\/week/i)).toBeInTheDocument();

    // Also mark Monday (1) off
    fireEvent.click(screen.getByRole('button', { name: /^Mon\s*Open$/i }));
    expect(onLatest).toHaveBeenLastCalledWith(
      expect.objectContaining({
        allDaysOpen: false,
        offDays: [1, 5],
      })
    );
    expect(screen.getByText(/5 open days\/week/i)).toBeInTheDocument();

    // Block recurring 12:00-13:00 daily unavailable slot (first matching button is in recurring section)
    const slotButtons = screen.getAllByRole('button', { name: /12:00–13:00/i });
    fireEvent.click(slotButtons[0]);
    expect(onLatest).toHaveBeenLastCalledWith(
      expect.objectContaining({
        recurringUnavailableHours: ['12:00'],
      })
    );
    expect(screen.getByText(/1 blocked \/ day/i)).toBeInTheDocument();
  });

  it('prevents marking all 7 days off so at least one operating day remains open', () => {
    const onLatest = vi.fn();
    render(
      <StatefulScheduleHarness
        initial={{
          ...baseSchedule,
          allDaysOpen: false,
          offDays: [0, 1, 2, 3, 4, 5], // Only Saturday (6) is open
        }}
        onLatest={onLatest}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /^Sat\s*Open$/i }));
    expect(onLatest).not.toHaveBeenCalled();
    expect(screen.getByText(/1 open days\/week/i)).toBeInTheDocument();
  });
});
