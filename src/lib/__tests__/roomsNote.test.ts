import { bookingTotal, maxGuestsOf, pickedRooms, roomsNote, type BookingForm } from '../bookingForm';

const item = {
  id: 'h1',
  type: 'homestay',
  price: 2000,
  extras: {
    rooms: [
      { name: 'Double', price: 2400, occ: 2, count: 2 },
      { name: 'Family', price: 3600, occ: 4, extra_beds: 1, extra_bed_price: 500 },
    ],
  },
};
const form = (over: Partial<BookingForm>): BookingForm => ({
  check_in: '2026-12-13', check_out: '2026-12-15', guests: 2, notes: '', ...over,
});

describe('roomsNote', () => {
  it('leaves the message as typed for one room', () => {
    expect(roomsNote('homestay', { notes: 'Late arrival', rooms: 1 })).toBe('Late arrival');
    expect(roomsNote('homestay', { notes: 'Hi' })).toBe('Hi');
    expect(roomsNote('homestay', { notes: 'Hi', room_counts: { Double: 1 } })).toBe('Hi');
  });

  it('puts the room count in front for more than one room', () => {
    expect(roomsNote('homestay', { notes: 'Late arrival', rooms: 2 })).toBe('Rooms: 2. Late arrival');
    expect(roomsNote('homestay', { notes: '  ', rooms: 3 })).toBe('Rooms: 3.');
  });

  it('names each room and how many when several are chosen', () => {
    expect(roomsNote('homestay', { notes: 'Hi', room_counts: { Double: 1, Family: 2 } }))
      .toBe('Rooms: Double × 1, Family × 2. Hi');
  });

  it('ignores rooms for anything but a homestay', () => {
    expect(roomsNote('driver', { notes: 'Hi', rooms: 2 })).toBe('Hi');
  });
});

describe('several rooms', () => {
  it('reads the counts, else the one chosen room', () => {
    expect(pickedRooms(item, form({ room: 'Family' })).map((p) => [p.room.name, p.count])).toEqual([['Family', 1]]);
    expect(pickedRooms(item, form({ room: 'Double', room_counts: { Double: 1, Family: 2 } })).map((p) => [p.room.name, p.count]))
      .toEqual([['Double', 1], ['Family', 1]]); // Family: the host has one
  });

  it('adds up each room for the nights', () => {
    // One Double (2400) and one Family (3600), two nights.
    expect(bookingTotal(item, form({ room: 'Double', room_counts: { Double: 1, Family: 1 } }))).toBe(12000);
    // Two Doubles, two nights.
    expect(bookingTotal(item, form({ room: 'Double', room_counts: { Double: 2 } }))).toBe(9600);
  });

  it('keeps the one-room total as before', () => {
    expect(bookingTotal(item, form({ room: 'Double' }))).toBe(4800);
  });

  it('never takes more of a room than the host has', () => {
    // Double: the host has 2. Family: no count, so 1.
    expect(pickedRooms(item, form({ room: 'Double', room_counts: { Double: 5, Family: 3 } })).map((p) => p.count)).toEqual([2, 1]);
  });

  it('lets in as many people as the rooms sleep together', () => {
    expect(maxGuestsOf(item, { room: 'Double', room_counts: { Double: 1, Family: 1 } })).toBe(7);
    expect(maxGuestsOf(item, { room: 'Double' })).toBe(2);
  });
});
