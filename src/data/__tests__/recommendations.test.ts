import type { ListingDTO } from '@/api/types';
import { rankRecommendations } from '../recommendations';

const listing = (id: string, type: string, title: string, tags: string[] = []): ListingDTO =>
  ({
    id,
    type,
    title,
    description: '',
    location: 'Darjeeling',
    latitude: null,
    longitude: null,
    price: 0,
    image: '',
    tags,
    provider_id: 'provider',
    extras: {},
    created_at: '2026-01-01T00:00:00.000Z',
    rating: 0,
    review_count: 0,
    provider_verified: false,
  });

describe('rankRecommendations', () => {
  const items = [
    listing('shop', 'shop', 'Wool and craft shop', ['handmade']),
    listing('cafe', 'cafe', 'Momo and tea café', ['food']),
    listing('spot', 'spot', 'Tiger Hill sunrise', ['viewpoint']),
  ];

  it('uses onboarding interests to place relevant listings first', () => {
    expect(rankRecommendations(items, ['food'])[0].id).toBe('cafe');
    expect(rankRecommendations(items, ['shopping'])[0].id).toBe('shop');
    expect(rankRecommendations(items, ['treks'])[0].id).toBe('spot');
  });

  it('keeps catalogue order before interests have been chosen', () => {
    expect(rankRecommendations(items, []).map((item) => item.id)).toEqual(['shop', 'cafe', 'spot']);
  });

  it('uses saved listings as a tie-breaker without overriding interest relevance', () => {
    const ranked = rankRecommendations(items, ['food'], ['spot']);
    expect(ranked[0].id).toBe('cafe');
  });
});
