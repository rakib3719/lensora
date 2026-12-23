import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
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
  it('distinguishes Available, Booked, Temporarily held, Blocked, and Unavailable slots', async () => {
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
    expect(screen.getByLabelText(/11:00 to 12:00, Booked/i)).toBeDisabled();
    expect(screen.getByLabelText(/12:00 to 13:00, Temporarily held/i)).toBeDisabled();
    expect(screen.getByLabelText(/13:00 to 14:00, Blocked/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/09:00 to 10:00, Unavailable/i)).toBeDisabled();

    // Toggling an available slot stages 1 unsaved change
    fireEvent.click(screen.getByLabelText(/10:00 to 11:00, Available/i));
    expect(screen.getByText(/1 unsaved slot change/i)).toBeInTheDocument();
  });
});
