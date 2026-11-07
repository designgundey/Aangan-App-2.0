import { guideTripMessage, isFinished, isOngoing, isUpcoming, tripStoryMessage, waLink } from '../tripMessages';

describe('booking flow rules (same as the server and website)', () => {
  it('knows ongoing, upcoming and finished trips by India dates', () => {
    const today = '2026-11-04';
    expect(isOngoing({ status: 'confirmed', check_in: '2026-11-03', check_out: '2026-11-05' }, today)).toBe(true);
    expect(isUpcoming({ status: 'confirmed', check_in: '2026-11-10' }, today)).toBe(true);
    expect(isFinished({ status: 'confirmed', check_in: '2026-11-01', check_out: '2026-11-02' }, today)).toBe(true);
    expect(isFinished({ status: 'cancelled', check_in: '2026-11-01' }, today)).toBe(false);
  });

  it('writes WhatsApp links and messages', () => {
    expect(waLink('98765 43210', 'hi')).toBe('https://wa.me/919876543210?text=hi');
    const m = guideTripMessage({ guestName: 'Asha', hostName: 'Pemba', businessName: 'Pemba Treks', date: '2026-11-10', guests: 2, services: [{ name: 'Tiger Hill sunrise', price: 1500, unit: 'trip' }], meetingPoint: 'Chowrasta', phone: '+919000000000' });
    expect(m).toContain('Namaste Asha!');
    expect(m).toContain('Tiger Hill sunrise – ₹1,500 per trip');
    expect(m).toContain('Where we meet: Chowrasta');
    expect(tripStoryMessage({ place: 'Mist & Pine', rating: 5, inviteCode: 'ANG-1' })).toContain('Use my code ANG-1');
  });
});
