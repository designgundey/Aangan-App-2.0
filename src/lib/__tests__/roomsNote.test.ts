import { roomsNote } from '../bookingForm';

describe('roomsNote', () => {
  it('leaves the message as typed for one room', () => {
    expect(roomsNote('homestay', { notes: 'Late arrival', rooms: 1 })).toBe('Late arrival');
    expect(roomsNote('homestay', { notes: 'Hi' })).toBe('Hi');
  });

  it('puts the room count in front for more than one room', () => {
    expect(roomsNote('homestay', { notes: 'Late arrival', rooms: 2 })).toBe('Rooms: 2. Late arrival');
    expect(roomsNote('homestay', { notes: '  ', rooms: 3 })).toBe('Rooms: 3.');
  });

  it('ignores rooms for anything but a homestay', () => {
    expect(roomsNote('driver', { notes: 'Hi', rooms: 2 })).toBe('Hi');
  });
});
