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
  blockedDates: [],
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
  it('supports switching to custom off-days and blocking or unblocking entire dates', () => {
    const onLatest = vi.fn();
    render(<StatefulScheduleHarness onLatest={onLatest} />);

    expect(screen.getByText(/7 open days\/week/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Select Off-Days/i }));
    expect(onLatest).toHaveBeenLastCalledWith(
      expect.objectContaining({
        allDaysOpen: false,
        offDays: [5],
      })
    );
    expect(screen.getByText(/6 open days\/week/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Block date/i), {
      target: { value: '2028-06-15' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Block Entire Date/i }));
    expect(onLatest).toHaveBeenLastCalledWith(
      expect.objectContaining({
        blockedDates: ['2028-06-15'],
      })
    );

    fireEvent.click(screen.getByRole('button', { name: /Unblock date 2028-06-15/i }));
    expect(onLatest).toHaveBeenLastCalledWith(
      expect.objectContaining({
        blockedDates: [],
      })
    );
  });

  it('prevents marking all 7 days off so at least one operating day remains open', () => {
    const onLatest = vi.fn();
    render(
      <StatefulScheduleHarness
        initial={{
          ...baseSchedule,
          allDaysOpen: false,
          offDays: [0, 1, 2, 3, 4, 5],
        }}
        onLatest={onLatest}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /^Sat\s*Open$/i }));
    expect(onLatest).not.toHaveBeenCalled();
    expect(screen.getByText(/1 open days\/week/i)).toBeInTheDocument();
  });
});
