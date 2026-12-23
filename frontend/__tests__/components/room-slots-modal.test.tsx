import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { RoomSlotsModal } from '@/components/studios/room-slots-modal';
import { studiosService } from '@/services/studios.service';

const renderWithQuery = (ui: React.ReactElement) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
};

describe('RoomSlotsModal', () => {
  it('shows customer hourly slot states and toggles full-date block without disturbing booked/held hours', async () => {
    const futureDate = '2028-05-20';
    const futureIso = (hour: string) => `${futureDate}T${hour}:00+06:00`;

    vi.spyOn(studiosService, 'getOwnerRoomSlots').mockResolvedValueOnce({
      timezone: 'Asia/Dhaka',
      room: {
        id: 'room-1',
        name: 'Cyclorama A',
        isActive: true,
        isBlockedByAdmin: false,
        adminBlockReason: null,
        availabilityRules: [],
      },
      slots: [
        {
          id: 's1',
          startTime: futureIso('10:00'),
          endTime: futureIso('11:00'),
          dhakaDate: futureDate,
          startHour: '10:00',
          endHour: '11:00',
          status: 'AVAILABLE',
        },
        {
          id: 's2',
          startTime: futureIso('11:00'),
          endTime: futureIso('12:00'),
          dhakaDate: futureDate,
          startHour: '11:00',
          endHour: '12:00',
          status: 'BOOKED',
        },
        {
          id: 's3',
          startTime: futureIso('12:00'),
          endTime: futureIso('13:00'),
          dhakaDate: futureDate,
          startHour: '12:00',
          endHour: '13:00',
          status: 'HELD',
          heldUntil: '2029-01-01T00:00:00.000Z',
        },
        {
          id: 's4',
          startTime: futureIso('13:00'),
          endTime: futureIso('14:00'),
          dhakaDate: futureDate,
          startHour: '13:00',
          endHour: '14:00',
          status: 'BLOCKED',
        },
        {
          id: 's5',
          startTime: '2020-01-01T09:00:00+06:00',
          endTime: '2020-01-01T10:00:00+06:00',
          dhakaDate: futureDate,
          startHour: '09:00',
          endHour: '10:00',
          status: 'AVAILABLE',
        },
      ],
    });

    const toggleSpy = vi
      .spyOn(studiosService, 'toggleOwnerRoomDateBlock')
      .mockResolvedValueOnce({
        date: futureDate,
        blocked: true,
        updatedCount: 1,
        protectedCount: 2,
      });

    renderWithQuery(
      <RoomSlotsModal
        studioId="studio-1"
        roomId="room-1"
        roomName="Cyclorama A"
        open={true}
        onOpenChange={vi.fn()}
      />
    );

    expect(await screen.findByLabelText(/10:00 to 11:00, Available/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/11:00 to 12:00, Booked/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/12:00 to 13:00, Temporarily held/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/13:00 to 14:00, Blocked/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/09:00 to 10:00, Unavailable/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Block Entire Date/i }));
    await waitFor(() => {
      expect(toggleSpy).toHaveBeenCalledWith('studio-1', 'room-1', {
        date: futureDate,
        blocked: true,
      });
    });
  });
});
