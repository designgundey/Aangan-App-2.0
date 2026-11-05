/**
 * End-to-end flows, one per persona.
 *
 * The order matters and is the point: the hosts, the driver and the café owner run first and
 * create the inventory, then the traveller books against what they published. That is the whole
 * product in one pass — 1 Darjeeling introduces a traveller to a provider and charges a
 * convenience fee for the introduction — and it is the only way to prove the introduction can
 * actually be made, because `provider_phone` on a listing comes from the provider's own
 * onboarding.
 *
 * Gates are asserted as loudly as happy paths. A booking that succeeds without the ₹1 pass, or
 * a listing created by a provider who never paid the ₹1, is a worse failure than a 500.
 */

import {
  TINY_PNG,
  approveHost,
  call,
  expectedTotal,
  listing,
  listings,
  me,
  payFlow,
  raw,
  signIn,
  wait,
} from './client.mjs';

/** Dates far enough out that nothing else in the catalogue is holding them. */
function stayDates(offsetDays) {
  const inDate = new Date(Date.now() + (200 + offsetDays) * 86_400_000);
  const outDate = new Date(inDate.getTime() + 2 * 86_400_000);
  const iso = (d) => d.toISOString().slice(0, 10);
  return { check_in: iso(inDate), check_out: iso(outDate) };
}

/* ── Persona B · Norbu, a homestay host ───────────────────────────────────── */

export async function homestayHost(t, ctx) {
  const phone = `+9192${ctx.run}01`;
  const session = await signIn(phone, 'Norbu Lama');
  t.ok('signs in with a number the platform has never seen', session.user.id);
  t.eq('starts as a tourist', session.user.role, 'tourist');

  const before = await call('GET', '/api/providers/me', { token: session.token });
  t.eq('has no provider profile yet', before.provider, null);

  const provider = (
    await call('POST', '/api/providers/onboard', {
      token: session.token,
      body: {
        business_name: `Norbu Homestay ${ctx.run}`,
        business_type: 'homestay',
        description: 'A family homestay above the Lebong valley, with a Kanchenjunga view.',
        location: 'Lebong, Darjeeling',
        // This is the number a traveller will end up calling. The whole product hangs off it.
        contact_phone: `98${ctx.run}01`,
        price_from: 1800,
      },
    })
  ).provider;
  t.eq('onboards as pending_payment, not active', provider.status, 'pending_payment');

  // The ₹1 has not settled, so nothing may be listed yet.
  const early = await raw('POST', '/api/listings', {
    token: session.token,
    body: {
      title: 'Should not exist',
      type: 'homestay',
      description: 'Listing attempted before the registration fee settled.',
      location: 'Lebong, Darjeeling',
    },
  });
  t.eq('cannot list anything before paying the ₹1', early.status, 403);

  const fee = await payFlow(session.token, 'provider_registration', provider.id);
  ctx.mockPayments = fee.mock;
  t.eq('registration is charged at the listed price', fee.amount, await expectedTotal('provider_registration'));
  if (!fee.mock) return t.skip('live gateway — the rest of this persona needs the Razorpay sheet');
  t.ok('registration settles', fee.settled);

  const active = await call('GET', '/api/providers/me', { token: session.token });
  t.eq('provider is now active', active.provider.status, 'active');

  // This is the form behind Profile → Edit business. A host must be able to correct their public
  // contact line after onboarding, and that correction must reach the listing a traveller opens.
  const updatedPhone = `97${ctx.run}01`;
  const updated = await call('PATCH', '/api/providers/me', {
    token: session.token,
    body: {
      business_name: `Norbu Hillside Homestay ${ctx.run}`,
      location: 'Upper Lebong, Darjeeling',
      contact_phone: updatedPhone,
      upi: `norbu${ctx.run}@upi`,
    },
  });
  t.eq('a host can update their business name', updated.provider.business_name, `Norbu Hillside Homestay ${ctx.run}`);
  t.eq('a host can update their public contact number', updated.provider.contact_phone, updatedPhone);
  t.eq('a host can save their payout UPI', updated.provider.extras?.upi, `norbu${ctx.run}@upi`);

  const user = (await me(session.token)).user;
  t.ok('paying the ₹1 also exempts them from the ₹1 pass', user.providerPaid === true);

  const created = (
    await call('POST', '/api/listings', {
      token: session.token,
      body: {
        title: `Norbu Hillside Homestay ${ctx.run}`,
        type: 'homestay',
        description: 'Three rooms, home-cooked meals, and the 4 a.m. walk up to Tiger Hill.',
        location: 'Lebong, Darjeeling',
        price: 1800,
        tags: ['mountain view', 'meals included'],
      },
    })
  ).item;
  t.ok('can list once active', created.id);

  // Paid up is not the same as approved: until an admin verifies the KYC the listing stays private.
  const hidden = await raw('GET', `/api/listings/${created.id}`);
  t.eq('a newly registered host is not public before approval', hidden.status, 404);
  const hiddenFeed = await listings('homestay', 200);
  t.ok('and is absent from the public category', !hiddenFeed.items.some((i) => i.id === created.id));
  const pendingMe = (await call('GET', '/api/providers/me', { token: session.token })).provider;
  t.eq('the host is told they are awaiting approval', pendingMe.approval_pending, true);

  const wrongType = await raw('POST', '/api/providers/me/kyc', {
    token: session.token,
    body: { doc_type: 'driving_license', file: TINY_PNG, filename: 'licence.png' },
  });
  t.ok(
    'is refused a document its business type does not ask for',
    wrongType.status >= 400 || !ctx.storage?.ok,
    `got ${wrongType.status}`
  );

  ctx.host = session;
  if (!(await approveHost(t, ctx, session, 'homestay host'))) return session;
  ctx.homestayId = created.id;

  // Location: the host confirms the pin with a Google Maps link; the public listing carries it.
  const outside = await raw('POST', '/api/providers/me/location/verify', {
    token: session.token,
    body: { maps_url: 'https://www.google.com/maps/@28.6139,77.2090,15z' },
  });
  t.eq('a pin outside the Darjeeling area is refused', outside.status, 400);
  const verified = await raw('POST', '/api/providers/me/location/verify', {
    token: session.token,
    body: { maps_url: 'https://www.google.com/maps/place/Norbu/@27.036,88.2627,17z/data=!3d27.036!4d88.2627' },
  });
  t.eq('a host can verify their pin from a Google Maps link', verified.status, 200);
  const pinned = await raw('GET', `/api/listings/${created.id}`);
  const pinnedItem = pinned.body?.item ?? pinned.body;
  t.eq('the public listing carries the verified pin', pinnedItem?.extras?.location_verified?.source, 'google_maps_link');
  t.eq('and its latitude', pinnedItem?.latitude, 27.036);
  t.eq('and its longitude', pinnedItem?.longitude, 88.2627);

  // Curated editorial content is admin-only, whatever the provider has paid.
  const spot = await raw('POST', '/api/listings', {
    token: session.token,
    body: {
      title: 'Batasia Loop',
      type: 'spot',
      description: 'A curated tourist spot, which a business may not publish.',
      location: 'Darjeeling',
    },
  });
  t.eq('still cannot publish an admin-only tourist spot', spot.status, 403);

  // A homestay's number is held back from the public and released to its own host, so the host
  // reads it with their own token; the public read of the same listing is checked in the traveller
  // persona, before and after a booking.
  const detail = await call('GET', `/api/listings/${created.id}`, { token: session.token });
  t.eq(
    'the listing carries the contact line the traveller will use',
    detail.item.provider_phone,
    updatedPhone
  );
  const publicDetail = await listing(created.id);
  t.eq('the public homestay detail does not publish the host’s number', publicDetail.item.provider_phone, null);
  t.ok('and says the number is held back', publicDetail.item.provider_phone_locked === true);
  const publicHomestays = await listings('homestay');
  t.ok(
    'a homestay is discoverable in the public homestay category',
    publicHomestays.items.some((i) => i.id === created.id)
  );

  const profile = await call('GET', '/api/providers/me/profile', { token: session.token });
  t.ok('has a KYC checklist to work through', profile.checklist.length > 0);
  const needsProperty = profile.checklist.some((c) => c.key === 'property_proof');
  t.ok('a homestay is asked for property proof', needsProperty);

  ctx.host = session;
  return session;
}

/* ── Persona C · Suraj, a shared-jeep driver ──────────────────────────────── */

export async function driver(t, ctx) {
  if (!ctx.mockPayments) return t.skip('live gateway — driver persona needs mock payments');

  const phone = `+9192${ctx.run}02`;
  const session = await signIn(phone, 'Suraj Rai');
  const provider = (
    await call('POST', '/api/providers/onboard', {
      token: session.token,
      body: {
        business_name: `Suraj Jeeps ${ctx.run}`,
        business_type: 'driver',
        description: 'Shared jeep and reserved cab between NJP and Darjeeling town, daily.',
        location: 'NJP Railway Station',
        contact_phone: `98${ctx.run}02`,
        price_from: 300,
      },
    })
  ).provider;
  await payFlow(session.token, 'provider_registration', provider.id);

  const updatedPhone = `97${ctx.run}02`;
  const updatedProvider = await call('PATCH', '/api/providers/me', {
    token: session.token,
    body: {
      business_name: `Suraj Mountain Jeeps ${ctx.run}`,
      location: 'NJP Station, Siliguri',
      contact_phone: updatedPhone,
    },
  });
  t.eq('a driver can update their business profile', updatedProvider.provider.business_name, `Suraj Mountain Jeeps ${ctx.run}`);
  t.eq('a driver can update their public contact number', updatedProvider.provider.contact_phone, updatedPhone);

  const created = (
    await call('POST', '/api/listings', {
      token: session.token,
      body: {
        title: `Suraj Rai ${ctx.run}`,
        type: 'driver',
        description: 'Bolero, six seats, NJP pickup for the morning train.',
        location: 'NJP Railway Station',
        price: 300,
      },
    })
  ).item;
  ctx.driver = session;
  if (!(await approveHost(t, ctx, session, 'driver'))) return session;
  ctx.driverId = created.id;

  const edited = await call('PATCH', `/api/listings/${created.id}`, {
    token: session.token,
    body: { title: `Suraj Rai — NJP transfer ${ctx.run}`, price: 450 },
  });
  t.eq('a driver can edit their own listing title', edited.item.title, `Suraj Rai — NJP transfer ${ctx.run}`);
  t.eq('a driver can edit their own listing price', edited.item.price, 450);

  const detail = await call('GET', `/api/listings/${created.id}`, { token: session.token });
  t.eq(
    'a driver has a reachable number on file — released to guests with a confirmed ride',
    detail.item.provider_phone,
    updatedPhone
  );
  const publicDriver = await listing(created.id);
  t.eq('the public driver detail does not publish the number', publicDriver.item.provider_phone, null);
  t.eq('the public driver detail reflects listing edits', publicDriver.item.price, 450);
  const publicDrivers = await listings('driver');
  t.ok('a driver is discoverable in the public driver category', publicDrivers.items.some((i) => i.id === created.id));

  const profile = await call('GET', '/api/providers/me/profile', { token: session.token });
  const needsLicence = profile.checklist.some((c) => c.key === 'driving_license');
  t.ok('a driver is asked for a licence, not property proof', needsLicence);

  ctx.driver = session;
  return session;
}

/* ── Persona D · Dechen, a café owner ─────────────────────────────────────── */

export async function cafeOwner(t, ctx) {
  if (!ctx.mockPayments) return t.skip('live gateway — café persona needs mock payments');

  const phone = `+9192${ctx.run}03`;
  const session = await signIn(phone, 'Dechen Bhutia');
  const provider = (
    await call('POST', '/api/providers/onboard', {
      token: session.token,
      body: {
        business_name: `Dechen's Kitchen ${ctx.run}`,
        business_type: 'cafe',
        description: 'Momos, thukpa and first-flush pourovers, a minute off Chowrasta.',
        location: 'Chowrasta, Darjeeling',
        contact_phone: `98${ctx.run}03`,
        price_from: 250,
      },
    })
  ).provider;
  await payFlow(session.token, 'provider_registration', provider.id);

  const created = (
    await call('POST', '/api/listings', {
      token: session.token,
      body: {
        title: `Dechen's Kitchen ${ctx.run}`,
        type: 'cafe',
        description: 'Steam momos, thukpa, and a window seat over the mist.',
        location: 'Chowrasta, Darjeeling',
        price: 250,
      },
    })
  ).item;
  if (!(await approveHost(t, ctx, session, 'café owner'))) return session;
  ctx.cafeId = created.id;

  const detail = await listing(created.id);
  // A café is never booked — on the website its call to action is "Visit Cafe", and the only
  // thing the app can offer is a way to reach them.
  t.eq('a café publishes a number to call', detail.item.provider_phone, `98${ctx.run}03`);
  t.ok('a café carries no bookable price model beyond its own', typeof detail.item.price === 'number');
  const publicCafes = await listings('cafe');
  t.ok('a café is discoverable in the public café category', publicCafes.items.some((i) => i.id === created.id));

  const profile = await call('GET', '/api/providers/me/profile', { token: session.token });
  t.ok(
    'a café is asked for an FSSAI licence',
    profile.checklist.some((c) => c.key === 'fssai_license')
  );

  return session;
}

/* ── Persona E · Pema, a local shop owner ────────────────────────────────── */

export async function shopOwner(t, ctx) {
  if (!ctx.mockPayments) return t.skip('live gateway — shop persona needs mock payments');

  const phone = `+9192${ctx.run}04`;
  const session = await signIn(phone, 'Pema Tamang');
  const provider = (
    await call('POST', '/api/providers/onboard', {
      token: session.token,
      body: {
        business_name: `Pema Tea & Crafts ${ctx.run}`,
        business_type: 'shop',
        description: 'Estate tea, hand-knit woollens and locally made souvenirs near Chowrasta.',
        location: 'Chowrasta, Darjeeling',
        contact_phone: `98${ctx.run}04`,
        price_from: 180,
      },
    })
  ).provider;

  const fee = await payFlow(session.token, 'provider_registration', provider.id);
  t.ok('a shop registration settles', fee.settled);

  const created = (
    await call('POST', '/api/listings', {
      token: session.token,
      body: {
        title: `Pema Tea & Crafts ${ctx.run}`,
        type: 'shop',
        description: 'First-flush tea, hand-knit woollens and small Darjeeling souvenirs.',
        location: 'Chowrasta, Darjeeling',
        price: 180,
      },
    })
  ).item;
  if (!(await approveHost(t, ctx, session, 'shop owner'))) return session;
  ctx.shopId = created.id;

  const detail = await listing(created.id);
  t.eq('a shop publishes a number to call', detail.item.provider_phone, `98${ctx.run}04`);

  const publicShops = await listings('shop');
  t.ok('a shop is discoverable in the public shop category', publicShops.items.some((i) => i.id === created.id));

  const profile = await call('GET', '/api/providers/me/profile', { token: session.token });
  t.ok('a shop receives a KYC checklist', profile.checklist.length > 0);

  return session;
}

/* ── Persona A · Aanya, a first-time traveller ────────────────────────────── */

export async function traveller(t, ctx) {
  // Browsing is free and needs no account at all.
  const open = await listings('homestay', 5);
  t.ok('can browse without an account', Array.isArray(open.items));

  const anon = await raw('POST', '/api/bookings', {
    body: { listing_id: ctx.homestayId, listing_type: 'homestay', guests: 2 },
  });
  t.eq('cannot book without signing in', anon.status, 401);

  const phone = `+9190${ctx.run}01`;
  const session = await signIn(phone, 'Aanya Sharma');
  t.ok('signs in over OTP', session.token);
  t.eq('the server reports the channel it actually used', typeof session.channel, 'string');

  const fresh = (await me(session.token)).user;
  t.eq('a new account has no pass', fresh.supportExpiresAt, null);

  // Without the pass a traveller can still ask to book. Once the host accepts, confirming costs the
  // small booking fee (402 fee_required) unless they take the pass. Saving and reviewing need the pass.
  const dates = stayDates(ctx.seq);
  const asked = await raw('POST', '/api/bookings', {
    token: session.token,
    body: { listing_id: ctx.homestayId, listing_type: 'homestay', guests: 2, ...stayDates(ctx.seq + 20) },
  });
  t.eq('without the pass, a booking can still be requested', asked.status, 200);
  t.eq('and it waits for the host first', asked.body?.booking?.awaiting_host, true);
  if (asked.status === 200 && ctx.host) {
    await call('PATCH', `/api/bookings/${asked.body.booking.id}/confirm`, { token: ctx.host.token });
    const unpaid = await raw('POST', `/api/bookings/${asked.body.booking.id}/checkout`, { token: session.token });
    t.eq('once accepted, confirming without the pass asks for the booking fee', unpaid.status, 402);
    t.eq('and says why in a code the app can key on', unpaid.body?.code, 'fee_required');
    await call('PATCH', `/api/bookings/${asked.body.booking.id}/cancel`, { token: session.token });
  }

  // The host's number is held back from a traveller without the pass.
  const hidden = await call('GET', `/api/listings/${ctx.homestayId}`, { token: session.token });
  t.eq('without the pass the host’s number is hidden', hidden.item.provider_phone, null);

  const gatedSave = await raw('POST', '/api/favorites', {
    token: session.token,
    body: { listing_id: ctx.homestayId },
  });
  t.eq('saving is refused without the pass', gatedSave.status, 402);

  const gatedReview = await raw('POST', '/api/reviews', {
    token: session.token,
    body: { listing_id: ctx.homestayId, rating: 5, comment: 'Lovely.' },
  });
  t.eq('reviewing is refused without the pass', gatedReview.status, 402);

  const pass = await payFlow(session.token, 'platform_support', session.user.id);
  t.eq('the pass is charged at the listed price', pass.amount, await expectedTotal('platform_support'));
  if (!pass.mock) return t.skip('live gateway — the rest of this persona needs the Razorpay sheet');
  t.ok('the pass settles', pass.settled);

  const member = (await me(session.token)).user;
  t.ok('the pass is now on the user row', Boolean(member.supportExpiresAt));

  // The pass is the contact entitlement (backend lib/listingContact.ts): a pass holder can call.
  const before = await call('GET', `/api/listings/${ctx.homestayId}`, { token: session.token });
  t.ok('a pass holder can read the host’s number', Boolean(before.item.provider_phone));

  const cafeBooking = await raw('POST', '/api/bookings', {
    token: session.token,
    body: { listing_id: ctx.cafeId, listing_type: 'cafe', guests: 2 },
  });
  t.ok('a café cannot be booked like a room or ride', cafeBooking.status >= 400, `got ${cafeBooking.status}`);

  const shopBooking = await raw('POST', '/api/bookings', {
    token: session.token,
    body: { listing_id: ctx.shopId, listing_type: 'shop', guests: 2 },
  });
  t.ok('a shop cannot be booked like a room or ride', shopBooking.status >= 400, `got ${shopBooking.status}`);

  const booking = (
    await call('POST', '/api/bookings', {
      token: session.token,
      body: {
        listing_id: ctx.homestayId,
        listing_type: 'homestay',
        guests: 2,
        notes: 'Arriving on the 11 a.m. train from NJP.',
        ...dates,
      },
    })
  ).booking;
  t.eq('a new booking starts unpaid', booking.status, 'pending_payment');
  t.eq('and waits for the host to accept', booking.awaiting_host, true);
  ctx.bookingId = booking.id;
  ctx.bookingDates = dates;
  const early = await raw('POST', `/api/bookings/${booking.id}/checkout`, { token: session.token });
  t.eq('it cannot be confirmed before the host accepts', early.body?.code, 'awaiting_host');
  if (ctx.host) await call('PATCH', `/api/bookings/${booking.id}/confirm`, { token: ctx.host.token });

  const checkout = await call('POST', `/api/bookings/${booking.id}/checkout`, {
    token: session.token,
  });
  t.eq('checkout confirms the booking, free', checkout.booking?.status, 'confirmed');

  const after = await call('GET', `/api/listings/${ctx.homestayId}`, { token: session.token });
  t.ok('a confirmed booking releases the host’s number', Boolean(after.item.provider_phone));

  const mine = (await call('GET', '/api/bookings/me', { token: session.token })).items;
  const row = mine.find((b) => b.id === booking.id);
  t.eq('the booking is confirmed after checkout', row?.status, 'confirmed');

  const ride = (
    await call('POST', '/api/bookings', {
      token: session.token,
      body: {
        listing_id: ctx.driverId,
        listing_type: 'driver',
        guests: 2,
        notes: 'Need an NJP pickup after the morning train.',
      },
    })
  ).booking;
  t.eq('a driver booking starts unpaid', ride.status, 'pending_payment');
  ctx.rideId = ride.id;
  if (ctx.driver) await call('PATCH', `/api/bookings/${ride.id}/confirm`, { token: ctx.driver.token });

  const rideCheckout = await call('POST', `/api/bookings/${ride.id}/checkout`, {
    token: session.token,
  });
  t.eq('a driver booking is confirmed after checkout', rideCheckout.booking?.status, 'confirmed');

  await call('POST', '/api/favorites', { token: session.token, body: { listing_id: ctx.cafeId } });
  const saved = (await call('GET', '/api/favorites', { token: session.token })).items;
  t.ok('a saved place comes back in the list', saved.some((i) => i.id === ctx.cafeId));

  const review = (
    await call('POST', '/api/reviews', {
      token: session.token,
      body: { listing_id: ctx.homestayId, rating: 5, comment: `A lovely stay. ${ctx.run}` },
    })
  ).review;
  t.eq('can leave a review', review.rating, 5);

  const summary = await call('GET', `/api/reviews/listing/${ctx.homestayId}`);
  t.ok('the review shows on the listing', summary.reviews.some((r) => r.id === review.id));

  ctx.traveller = session;
  return session;
}

/* ── The host sees the guest, and can act ─────────────────────────────────── */

export async function hostReceivesBooking(t, ctx) {
  if (!ctx.host || !ctx.bookingId) return t.skip('needs the host and traveller personas');

  const inbox = await call('GET', '/api/bookings/provider', { token: ctx.host.token });
  const row = inbox.items.find((b) => b.id === ctx.bookingId);
  t.ok('the booking reaches the host’s inbox', Boolean(row));
  t.eq('the host sees who is coming', row?.customer?.name, 'Aanya Sharma');
  t.ok('and how to reach them', Boolean(row?.customer?.phone));
  t.ok('with the guest’s note', row?.notes?.includes('NJP'));

  // The figure the host sees as earned has to be the figure the guest was shown: a homestay is per
  // person per night. It used to count one night for one person per booking.
  if (row?.status === 'confirmed') {
    const DAY = 86_400_000;
    const expected = inbox.items
      .filter((b) => b.status === 'confirmed')
      .reduce((sum, b) => {
        const price = Number(inbox.listings.find((l) => l.id === b.listing_id)?.price) || 0;
        if (b.listing_type !== 'homestay') return sum + price;
        const nights = Math.max(1, Math.round((Date.parse(b.check_out) - Date.parse(b.check_in)) / DAY) || 1);
        return sum + price * Math.max(1, b.guests || 1) * nights;
      }, 0);
    t.ok('there is something to earn from', expected >= 7200, String(expected));
    t.eq('the host’s revenue counts guests and nights, as the guest was shown', inbox.stats.revenue, expected);
  }

  const accepted = (
    await call('PATCH', `/api/bookings/${ctx.bookingId}/confirm`, { token: ctx.host.token })
  ).booking;
  t.ok(
    'the host can accept — which holds the dates',
    ['accepted', 'confirmed'].includes(accepted.status),
    accepted.status
  );
}

/* ── The driver receives the ride request ─────────────────────────────────── */

export async function driverReceivesRide(t, ctx) {
  if (!ctx.driver || !ctx.rideId) return t.skip('needs the driver and traveller personas');

  const inbox = await call('GET', '/api/bookings/provider', { token: ctx.driver.token });
  const row = inbox.items.find((b) => b.id === ctx.rideId);
  t.ok('the ride reaches the driver’s inbox', Boolean(row));
  t.eq('the driver sees who is travelling', row?.customer?.name, 'Aanya Sharma');
  t.ok('the driver receives the pickup note', row?.notes?.includes('NJP'));

  const accepted = (
    await call('PATCH', `/api/bookings/${ctx.rideId}/confirm`, { token: ctx.driver.token })
  ).booking;
  t.ok('the driver can accept the ride', ['accepted', 'confirmed'].includes(accepted.status), accepted.status);
}

/* ── Persona E · the adversarial pass ─────────────────────────────────────── */

export async function boundaries(t, ctx) {
  if (!ctx.traveller || !ctx.homestayId) return t.skip('needs the traveller persona');

  // A second traveller, so cross-account rules can be tested with two real sessions.
  const other = await signIn(`+9190${ctx.run}02`, 'Kabir Sen');
  await payFlow(other.token, 'platform_support', other.user.id);

  const stolen = await raw('PATCH', `/api/bookings/${ctx.bookingId}/cancel`, { token: other.token });
  t.ok(
    'one traveller cannot cancel another’s booking',
    stolen.status === 403 || stolen.status === 404,
    `got ${stolen.status}`
  );

  const listingEdit = await raw('PATCH', `/api/listings/${ctx.homestayId}`, {
    token: other.token,
    body: { title: 'Not this traveller’s listing' },
  });
  t.ok(
    'a traveller cannot edit a host’s listing',
    listingEdit.status === 403 || listingEdit.status === 404,
    `got ${listingEdit.status}`
  );

  const providerEdit = await raw('PATCH', '/api/providers/me', {
    token: other.token,
    body: { business_name: 'Forged provider profile' },
  });
  t.ok(
    'a traveller cannot create or edit a provider profile by patching it',
    providerEdit.status === 403 || providerEdit.status === 404,
    `got ${providerEdit.status}`
  );

  const clash = await raw('POST', '/api/bookings', {
    token: other.token,
    body: {
      listing_id: ctx.homestayId,
      listing_type: 'homestay',
      guests: 2,
      ...ctx.bookingDates,
    },
  });
  t.eq('the same nights cannot be double-booked', clash.status, 409);

  const noAuth = await raw('GET', '/api/bookings/me');
  t.eq('the booking list needs a token', noAuth.status, 401);

  const badToken = await raw('GET', '/api/auth/me', { token: 'not-a-real-token' });
  t.eq('a forged token is refused', badToken.status, 401);

  const notAProvider = await raw('GET', '/api/providers/me/profile', { token: other.token });
  t.ok(
    'a traveller has no provider profile to read',
    notAProvider.status === 404 || notAProvider.body?.provider === null,
    `got ${notAProvider.status}`
  );

  const badRating = await raw('POST', '/api/reviews', {
    token: other.token,
    body: { listing_id: ctx.homestayId, rating: 9 },
  });
  t.eq('a rating outside 1–5 is rejected', badRating.status, 400);

  const ghost = await raw('GET', '/api/listings/00000000-0000-0000-0000-000000000000');
  t.eq('an unknown listing is a clean 404', ghost.status, 404);
}

/* ── Persona F · the account's own lifecycle ──────────────────────────────── */

export async function accountLifecycle(t, ctx) {
  if (!ctx.mockPayments) return t.skip('live gateway — lifecycle persona needs mock payments');

  const phone = `+9190${ctx.run}03`;
  const session = await signIn(phone, 'Riya Menon');
  await payFlow(session.token, 'platform_support', session.user.id);

  // A traveller changing their own mind about a booking they made.
  const dates = stayDates(ctx.seq + 40);
  const booking = (
    await call('POST', '/api/bookings', {
      token: session.token,
      body: { listing_id: ctx.homestayId, listing_type: 'homestay', guests: 1, ...dates },
    })
  ).booking;
  if (ctx.host) await call('PATCH', `/api/bookings/${booking.id}/confirm`, { token: ctx.host.token });
  await call('POST', `/api/bookings/${booking.id}/checkout`, { token: session.token });

  const cancelled = await call('PATCH', `/api/bookings/${booking.id}/cancel`, {
    token: session.token,
  });
  const status = cancelled.booking?.status ?? cancelled.status;
  t.eq('a traveller can cancel their own booking', status, 'cancelled');

  // Cancelling frees the nights, which is the whole reason the host is told.
  const reuse = await raw('POST', '/api/bookings', {
    token: ctx.traveller.token,
    body: { listing_id: ctx.homestayId, listing_type: 'homestay', guests: 2, ...dates },
  });
  t.eq('and the nights go back on the market', reuse.status, 200);
  if (reuse.status === 200) {
    await raw('PATCH', `/api/bookings/${reuse.body.booking.id}/cancel`, {
      token: ctx.traveller.token,
    });
  }

  // Profile edits the app's edit-profile screen performs.
  const renamed = await call('PATCH', '/api/users/me', {
    token: session.token,
    body: { name: 'Riya M', language: 'ne' },
  });
  t.eq('can rename themselves', renamed.user.name, 'Riya M');

  const emailUpdated = await call('PATCH', '/api/users/me', {
    token: session.token,
    body: { email: 'riya.m@example.test' },
  });
  t.eq('can save their email from profile edit', emailUpdated.user.email, 'riya.m@example.test');
  const refreshedProfile = (await me(session.token)).user;
  t.eq('profile edits persist after refresh', refreshedProfile.email, 'riya.m@example.test');

  // The mobile profile flow uploads an image, then writes the returned public URL to the user.
  // Treat unavailable object storage as an environment skip, just as the KYC check does above.
  const avatarUpload = await raw('POST', '/api/listings/upload', {
    token: session.token,
    body: { file: TINY_PNG, filename: 'avatar.png' },
  });
  if (avatarUpload.status === 503 || !ctx.storage?.ok) {
    t.skip('profile photo upload — object storage is unavailable here');
  } else {
    t.eq('profile photo upload succeeds', avatarUpload.status, 200);
    const avatarUrl = avatarUpload.body?.url;
    t.ok('profile photo upload returns a public URL', typeof avatarUrl === 'string' && avatarUrl.length > 0);
    if (avatarUrl) {
      const withAvatar = await call('PATCH', '/api/users/me', {
        token: session.token,
        body: { avatar: avatarUrl },
      });
      t.eq('can save an uploaded profile photo', withAvatar.user.avatar, avatarUrl);
    }
  }

  const phoneAttempt = await call('PATCH', '/api/users/me', {
    token: session.token,
    body: { phone: '+919999999999', role: 'admin' },
  });
  t.eq('cannot change their own phone', phoneAttempt.user.phone, phone);
  t.eq('cannot promote themselves to admin', phoneAttempt.user.role, 'tourist');

  // Deletion, which the stores require to be possible from inside the app.
  const gone = await call('DELETE', '/api/users/me', { token: session.token });
  t.ok('can delete their account', gone.deleted === true);

  const after = await raw('GET', '/api/auth/me', { token: session.token });
  t.ok('and the session dies with it', after.status === 401 || after.status === 404, `got ${after.status}`);

  const orphan = await raw('GET', `/api/bookings/${booking.id}`);
  t.ok('their bookings go too', orphan.status >= 400, `got ${orphan.status}`);
}

/* ── Persona G · the OTP door ─────────────────────────────────────────────── */

export async function otpDoor(t, ctx) {
  // A throwaway number, so the daily budget this consumes belongs to nobody real.
  const phone = `+9188${ctx.run}09`;

  // Everything above has been signing people in, and the per-IP window is five a minute. This
  // persona is the one that deliberately fills a window, so it needs an empty one to start in.
  await wait(62_000);

  const first = await raw('POST', '/api/auth/otp/send', { body: { phone, channel: 'sms' } });
  t.eq('a code can be requested', first.status, 200);
  t.ok('mock mode returns the code so this suite can run', Boolean(first.body?.mock_otp));

  // Three per minute per phone. The fourth in quick succession is the one that should bounce.
  let limited = null;
  for (let i = 0; i < 4; i += 1) {
    const r = await raw('POST', '/api/auth/otp/send', { body: { phone, channel: 'sms' } });
    if (r.status === 429) {
      limited = r;
      break;
    }
  }
  t.ok('a burst of requests for one number is rate limited', Boolean(limited), limited ? '429' : 'never limited');

  const wrong = await raw('POST', '/api/auth/otp/verify', {
    body: { phone, otp: '000001', name: 'Nobody' },
  });
  t.ok('a wrong code does not sign anyone in', wrong.status >= 400, `got ${wrong.status}`);
  t.ok('and no token comes back with it', !wrong.body?.token);

  // This route used to check only that `phone` was present, so an arbitrary string was reserved
  // against the daily OTP budget and handed to the messaging provider — and in mock mode the
  // universal code then verified it, leaving an account whose identity was "not-a-number".
  // Fixed in backend/src/lib/phone.ts; a server that predates it will fail here.
  const malformed = await raw('POST', '/api/auth/otp/send', { body: { phone: 'not-a-number' } });
  t.eq('a malformed number is refused before anything is spent', malformed.status, 400);

  const junkSession = await raw('POST', '/api/auth/otp/verify', {
    body: { phone: 'not-a-number', otp: '123456', name: 'Garbage Identity' },
  });
  t.ok('and no session can be minted for one', !junkSession.body?.token, `got ${junkSession.status}`);
}


/* ── Persona · Rhea, who refers a friend and spends the voucher ───────────── */

/**
 * The coupon flow, end to end, against the server's rules rather than the app's arithmetic.
 *
 * A referral earns the referrer one percentage voucher. The booking route burns it the moment
 * the booking row is written, so the cases that matter are the ones where that could go wrong:
 * the same voucher spent twice at once, spent by someone else, never given back for a booking
 * that did not happen, or wrongly given back for one that did.
 */
export async function referralVouchers(t, ctx) {
  const book = (token, voucherId, dates) =>
    raw('POST', '/api/bookings', {
      token,
      body: { listing_id: ctx.homestayId, listing_type: 'homestay', guests: 2, voucher_id: voucherId, ...dates },
    });
  const available = async (token) => call('GET', '/api/users/me/vouchers', { token });

  const rhea = await signIn(`+9193${ctx.run}21`, 'Rhea Referrer');
  const pass = await payFlow(rhea.token, 'platform_support', rhea.user.id);
  if (!pass.mock) return t.skip('live gateway — the pass cannot be bought unattended');

  const refs = await call('GET', '/api/users/me/referrals', { token: rhea.token });
  t.ok('has a referral code to share', typeof refs.code === 'string' && refs.code.length > 4);
  t.eq('starts with nobody joined', refs.joined, 0);
  t.eq('and no vouchers', (await available(rhea.token)).length, 0);

  await signIn(`+9193${ctx.run}22`, 'Farah Friend', { referralCode: refs.code });
  const after = await call('GET', '/api/users/me/referrals', { token: rhea.token });
  t.eq('the friend joining counts as one referral', after.joined, 1);

  const vouchers = await available(rhea.token);
  t.eq('a referral earns exactly one voucher', vouchers.length, 1);
  t.eq('at the first tier, 10% off', vouchers[0]?.discountPercentage, 10);
  const voucherId = vouchers[0].id;

  // Someone else's voucher is refused outright.
  const thief = await signIn(`+9193${ctx.run}23`, 'Tenzin Thief');
  await payFlow(thief.token, 'platform_support', thief.user.id);
  const stolen = await book(thief.token, voucherId, stayDates(ctx.seq + 60));
  t.eq("a voucher cannot be spent by another account", stolen.status, 400);
  t.eq("and the owner still has it", (await available(rhea.token)).length, 1);

  // Spent three times at once: exactly one booking may take it.
  const race = await Promise.all([1, 2, 3].map(() => book(rhea.token, voucherId, stayDates(ctx.seq + 61))));
  const won = race.filter((r) => r.status === 200);
  t.eq('three simultaneous bookings with one voucher: one wins', won.length, 1);
  t.ok(
    'and the other two are refused, not silently accepted',
    race.filter((r) => r.status !== 200).every((r) => r.status === 400 || r.status === 409),
    race.map((r) => r.status).join(',')
  );
  const booking = won[0].body.booking;
  t.eq('the booking records the discount that was applied', booking.applied_discount, 10);
  t.eq('the voucher is spent', (await available(rhea.token)).length, 0);

  // Cancelled before it was confirmed: the voucher comes back.
  const cancelled = await raw('PATCH', `/api/bookings/${booking.id}/cancel`, { token: rhea.token });
  t.eq('the unconfirmed booking can be cancelled', cancelled.status, 200);
  t.eq('and the voucher is given back', (await available(rhea.token)).length, 1);

  // Confirmed, then cancelled: the stay used its discount, so the voucher stays spent.
  const second = await book(rhea.token, voucherId, stayDates(ctx.seq + 62));
  t.eq('the restored voucher can be used again', second.status, 200);
  if (ctx.host) await call('PATCH', `/api/bookings/${second.body.booking.id}/confirm`, { token: ctx.host.token });
  const confirmed = await raw('POST', `/api/bookings/${second.body.booking.id}/checkout`, { token: rhea.token });
  t.eq('the booking confirms', confirmed.status, 200);
  await raw('PATCH', `/api/bookings/${second.body.booking.id}/cancel`, { token: rhea.token });
  t.eq('cancelling a confirmed booking does not give the voucher back', (await available(rhea.token)).length, 0);
}

/* ── Persona · Tashi, who signs up as a host with a map pin ───────────────── */

/**
 * What the setup screen sends. A listing with no coordinates has no map, no distance and no
 * directions, so the pin has to survive from the form to the public page, and a pin outside the
 * service area has to be refused before the host pays anything.
 */
export async function hostSignupPin(t, ctx) {
  const session = await signIn(`+9193${ctx.run}31`, 'Tashi Sherpa');
  const body = (extra = {}) => ({
    business_name: `Tashi Cafe ${ctx.run}`,
    business_type: 'cafe',
    description: 'Momos and butter tea on the Mall.',
    location: 'Chowrasta, Darjeeling',
    contact_phone: `98${ctx.run}31`,
    price_from: 150,
    ...extra,
  });
  const onboard = (extra) => raw('POST', '/api/providers/onboard', { token: session.token, body: body(extra) });

  const far = await onboard({ latitude: 37.422, longitude: -122.084 });
  t.eq('a pin on another continent is refused', far.status, 400);
  t.ok('with a message the host can act on', /outside the area/i.test(far.body?.detail ?? ''), far.body?.detail);

  const half = await onboard({ latitude: 27.0447 });
  t.eq('half a pin is refused', half.status, 400);

  const none = await onboard();
  t.eq('no pin at all is still accepted, for older app builds', none.status, 200);

  const pinned = await onboard({ latitude: 27.0447, longitude: 88.2677 });
  t.eq('a pin inside the service area is accepted', pinned.status, 200);
  t.eq('and stored on the provider', pinned.body?.provider?.latitude, 27.0447);
  t.eq('both coordinates', pinned.body?.provider?.longitude, 88.2677);

  const fee = await payFlow(session.token, 'provider_registration', pinned.body.provider.id);
  if (!fee.mock) return t.skip('live gateway — registration cannot be settled unattended');
  t.eq('registration is charged at the listed price', fee.amount, await expectedTotal('provider_registration'));

  const mine = (await call('GET', '/api/providers/me/profile', { token: session.token })).checklist ?? [];
  const location = mine.find((c) => c.kind === 'profile' && c.key === 'location');
  t.eq('a café still has to prove it is there: live capture, not the setup pin', location?.action, 'live_capture');

  // Renewal opens 30 days before the year ends. A host who has just registered is far outside it.
  const early = await raw('POST', '/api/payments/order', {
    token: session.token,
    body: { flow: 'provider_renewal', reference_id: pinned.body.provider.id },
  });
  t.eq('a renewal in the first year is refused', early.status, 409);
  t.ok('and says when it opens', /30 days/.test(early.body?.detail ?? ''), early.body?.detail);

  const feed = await listings('cafe', 200);
  const own = feed.items.find((i) => i.title?.includes(`Tashi Cafe ${ctx.run}`));
  t.ok('a host awaiting approval is not in the public feed', !own);
}
