import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../app.js';
import Match from '../models/Match.js';
import { calculateMatchScore } from '../services/matchingService.js';

const registerAndGetToken = async (name, email) => {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'password123',
  });
  return { token: res.body.token, user: res.body.user };
};

describe('Smart Matching & Notifications API', () => {
  it('computes weighted similarity scores accurately between LOST and FOUND reports', () => {
    const lost = {
      itemName: 'Black Leather Wallet',
      category: 'Accessories',
      location: 'Central Library',
      date: '2026-12-01T10:00:00.000Z',
      description: 'Bifold black leather wallet with silver zipper',
    };
    const foundStrong = {
      itemName: 'Black Leather Wallet',
      category: 'Accessories',
      location: 'Central Library Entrance',
      date: '2026-12-01T15:00:00.000Z',
      description: 'Found black leather wallet with zipper near reading hall',
    };
    const foundWeak = {
      itemName: 'Red Umbrella',
      category: 'Other',
      location: 'Sports Stadium',
      date: '2026-10-01T10:00:00.000Z',
      description: 'Large folding umbrella',
    };

    const strong = calculateMatchScore(lost, foundStrong);
    const weak = calculateMatchScore(lost, foundWeak);

    expect(strong.score).toBeGreaterThanOrEqual(80);
    expect(strong.score).toBeLessThanOrEqual(100);
    expect(weak.score).toBeLessThan(20);
  });

  it('finds opposite-type matches, excludes recovered/closed items, prevents duplicates, and sends notifications', async () => {
    const owner = await registerAndGetToken('Owner', 'lostowner@example.com');
    const finder = await registerAndGetToken('Finder', 'finderuser@example.com');
    const thirdUser = await registerAndGetToken('Third', 'third@example.com');

    const lostRes = await request(app)
      .post('/api/items/lost')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        itemName: 'Apple AirPods Pro',
        category: 'Electronics',
        description: 'White wireless earbuds in charging case',
        location: 'Science Building Room 204',
        date: '2026-12-05T10:00:00.000Z',
        privateDetails: {
          identifyingCharacteristics: 'Engraved initials A.K.',
        },
      });

    const foundActiveRes = await request(app)
      .post('/api/items/found')
      .set('Authorization', `Bearer ${finder.token}`)
      .send({
        itemName: 'Apple AirPods Pro Case',
        category: 'Electronics',
        description: 'Found white wireless earbuds charging case',
        location: 'Science Building',
        date: '2026-12-05T14:00:00.000Z',
        privateDetails: {
          identifyingCharacteristics: 'Engraved initials inside lid',
        },
      });

    // Same-type LOST report by third user should never match lostRes
    await request(app)
      .post('/api/items/lost')
      .set('Authorization', `Bearer ${thirdUser.token}`)
      .send({
        itemName: 'Apple AirPods Pro',
        category: 'Electronics',
        description: 'White wireless earbuds in charging case',
        location: 'Science Building Room 204',
        date: '2026-12-05T10:00:00.000Z',
      });

    // Closed FOUND report should be excluded
    const closedFoundRes = await request(app)
      .post('/api/items/found')
      .set('Authorization', `Bearer ${thirdUser.token}`)
      .send({
        itemName: 'Apple AirPods Pro',
        category: 'Electronics',
        description: 'White wireless earbuds in charging case',
        location: 'Science Building Room 204',
        date: '2026-12-05T12:00:00.000Z',
      });

    await request(app)
      .put(`/api/items/${closedFoundRes.body.item._id}`)
      .set('Authorization', `Bearer ${thirdUser.token}`)
      .send({ status: 'CLOSED' });

    // Query matches via lostItemId and foundItemId
    const lostMatchesRes = await request(app)
      .get(`/api/matches/${lostRes.body.item._id}`)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(lostMatchesRes.status).toBe(200);
    expect(lostMatchesRes.body.matches).toHaveLength(1);
    expect(lostMatchesRes.body.matches[0].matchedItem._id).toBe(foundActiveRes.body.item._id);
    expect(lostMatchesRes.body.matches[0].matchedItem.privateDetails).toBeUndefined();
    expect(lostMatchesRes.body.matches[0].isSuggestionOnly).toBe(true);

    // Calling again should not duplicate Match records
    await request(app)
      .get(`/api/matches/${foundActiveRes.body.item._id}`)
      .set('Authorization', `Bearer ${finder.token}`);

    const matchRecords = await Match.find({
      lostItemId: lostRes.body.item._id,
      foundItemId: foundActiveRes.body.item._id,
    });
    expect(matchRecords).toHaveLength(1);

    // Notifications should exist for potential match and be markable as read
    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.unreadCount).toBeGreaterThanOrEqual(1);
    expect(notifRes.body.notifications[0].type).toBe('POTENTIAL_MATCH');

    const notifId = notifRes.body.notifications[0]._id;
    const markRes = await request(app)
      .patch(`/api/notifications/${notifId}/read`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(markRes.status).toBe(200);
    expect(markRes.body.notification.isRead).toBe(true);

    const readAllRes = await request(app)
      .patch('/api/notifications/read-all')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(readAllRes.status).toBe(200);
  });
});
