import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../app.js';

// Minimal valid 1x1 PNG buffer (with PNG magic bytes)
const VALID_PNG_BUFFER = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

const registerAndGetToken = async (name, email) => {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'password123',
  });
  return { token: res.body.token, user: res.body.user };
};

describe('Item Reporting API (MongoDB Buffer Media Storage)', () => {
  it('creates lost and found items with MongoDB Buffer images and isolates private details/photos', async () => {
    const owner = await registerAndGetToken('Lost Owner', 'owner@example.com');
    const finder = await registerAndGetToken('Finder User', 'finder@example.com');

    const lostRes = await request(app)
      .post('/api/items/lost')
      .set('Authorization', `Bearer ${owner.token}`)
      .field('itemName', 'Black Leather Wallet')
      .field('category', 'Accessories')
      .field('description', 'Lost near the central library entrance in the afternoon.')
      .field('location', 'Central Library')
      .field('date', '2026-12-01T10:00:00.000Z')
      .field(
        'privateDetails',
        JSON.stringify({
          identifyingCharacteristics: 'Contains university ID ending in 4821',
          ownershipInfo: 'Purchased in Oct 2025',
        })
      )
      .attach('publicImages', VALID_PNG_BUFFER, {
        filename: 'wallet-public.png',
        contentType: 'image/png',
      })
      .attach('privateImages', VALID_PNG_BUFFER, {
        filename: 'wallet-private-id.png',
        contentType: 'image/png',
      });

    expect(lostRes.status).toBe(201);
    expect(lostRes.body.item.type).toBe('LOST');
    expect(lostRes.body.item.publicImages).toHaveLength(1);
    expect(lostRes.body.item.privateImages).toHaveLength(1);
    expect(lostRes.body.item.publicImages[0].data).toBeUndefined();
    expect(lostRes.body.item.privateImages[0].data).toBeUndefined();
    expect(lostRes.body.item.privateDetails.identifyingCharacteristics).toContain('4821');

    const publicImageUrl = lostRes.body.item.publicImages[0].url;
    const privateImageUrl = lostRes.body.item.privateImages[0].url;

    // Public image endpoint works without auth
    const pubImgRes = await request(app).get(publicImageUrl);
    expect(pubImgRes.status).toBe(200);
    expect(pubImgRes.headers['content-type']).toBe('image/png');
    expect(Buffer.compare(pubImgRes.body, VALID_PNG_BUFFER)).toBe(0);

    // Private image endpoint enforces authentication & ownership
    const unauthPrivImgRes = await request(app).get(privateImageUrl);
    expect(unauthPrivImgRes.status).toBe(401);

    const otherUserPrivImgRes = await request(app)
      .get(privateImageUrl)
      .set('Authorization', `Bearer ${finder.token}`);
    expect(otherUserPrivImgRes.status).toBe(403);

    const ownerPrivImgRes = await request(app)
      .get(privateImageUrl)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(ownerPrivImgRes.status).toBe(200);
    expect(ownerPrivImgRes.headers['content-type']).toBe('image/png');
    expect(Buffer.compare(ownerPrivImgRes.body, VALID_PNG_BUFFER)).toBe(0);

    // Create found item
    const foundRes = await request(app)
      .post('/api/items/found')
      .set('Authorization', `Bearer ${finder.token}`)
      .send({
        itemName: 'Dark Wallet',
        category: 'Accessories',
        description: 'Found wallet outside main reading hall.',
        location: 'Central Library Hall',
        date: '2026-12-01T14:00:00.000Z',
        privateDetails: {
          identifyingCharacteristics: 'Has student card ending 4821 inside',
          exactLocationNote: 'Under bench #4',
        },
      });
    expect(foundRes.status).toBe(201);

    // Public list must never include privateDetails or privateImages
    const listRes = await request(app).get('/api/items');
    expect(listRes.status).toBe(200);
    expect(listRes.body.items).toHaveLength(2);
    for (const item of listRes.body.items) {
      expect(item.privateDetails).toBeUndefined();
      expect(item.privateImages).toBeUndefined();
    }

    // Other user fetching :id must not see privateDetails or privateImages
    const publicDetailRes = await request(app)
      .get(`/api/items/${lostRes.body.item._id}`)
      .set('Authorization', `Bearer ${finder.token}`);
    expect(publicDetailRes.status).toBe(200);
    expect(publicDetailRes.body.item.privateDetails).toBeUndefined();
    expect(publicDetailRes.body.item.privateImages).toBeUndefined();

    // Owner fetching :id sees privateDetails and privateImages metadata
    const ownerDetailRes = await request(app)
      .get(`/api/items/${lostRes.body.item._id}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(ownerDetailRes.status).toBe(200);
    expect(ownerDetailRes.body.item.privateDetails.identifyingCharacteristics).toContain('4821');
    expect(ownerDetailRes.body.item.privateImages).toHaveLength(1);
  });

  it('supports search, category filtering, location filtering, and pagination', async () => {
    const user = await registerAndGetToken('Reporter', 'reporter@example.com');

    await request(app)
      .post('/api/items/lost')
      .set('Authorization', `Bearer ${user.token}`)
      .send({
        itemName: 'Silver MacBook Pro',
        category: 'Electronics',
        description: '14 inch laptop in grey sleeve',
        location: 'Engineering Block B',
        date: '2026-12-02T09:00:00.000Z',
      });

    await request(app)
      .post('/api/items/found')
      .set('Authorization', `Bearer ${user.token}`)
      .send({
        itemName: 'Blue Water Bottle',
        category: 'Other',
        description: 'Insulated steel bottle with stickers',
        location: 'Campus Cafeteria',
        date: '2026-12-03T12:00:00.000Z',
      });

    const searchRes = await request(app)
      .get('/api/items/search')
      .query({ q: 'MacBook', category: 'Electronics', location: 'Engineering' });

    expect(searchRes.status).toBe(200);
    expect(searchRes.body.items).toHaveLength(1);
    expect(searchRes.body.items[0].itemName).toBe('Silver MacBook Pro');
    expect(searchRes.body.pagination.total).toBe(1);
  });

  it('prevents unauthorized users from updating or deleting another user item', async () => {
    const owner = await registerAndGetToken('Owner One', 'owner1@example.com');
    const intruder = await registerAndGetToken('Intruder', 'intruder@example.com');

    const createRes = await request(app)
      .post('/api/items/lost')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        itemName: 'House Keys',
        category: 'Keys',
        description: 'Set of three brass keys on blue lanyard',
        location: 'Main Gate',
        date: '2026-12-04T08:00:00.000Z',
      });

    const itemId = createRes.body.item._id;

    const putRes = await request(app)
      .put(`/api/items/${itemId}`)
      .set('Authorization', `Bearer ${intruder.token}`)
      .send({ itemName: 'Hijacked Keys' });
    expect(putRes.status).toBe(403);

    const delRes = await request(app)
      .delete(`/api/items/${itemId}`)
      .set('Authorization', `Bearer ${intruder.token}`);
    expect(delRes.status).toBe(403);

    const ownerPutRes = await request(app)
      .put(`/api/items/${itemId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ location: 'North Gate', status: 'CLOSED' });
    expect(ownerPutRes.status).toBe(200);
    expect(ownerPutRes.body.item.location).toBe('North Gate');
    expect(ownerPutRes.body.item.status).toBe('CLOSED');
  });

  it('rejects invalid MIME types, spoofed image magic bytes, and oversized files', async () => {
    const user = await registerAndGetToken('Upload Tester', 'upload@example.com');

    // Invalid MIME type
    const textMimeRes = await request(app)
      .post('/api/items/lost')
      .set('Authorization', `Bearer ${user.token}`)
      .field('itemName', 'Test Headphones')
      .field('category', 'Electronics')
      .field('description', 'Wireless over-ear headphones in black case')
      .field('location', 'Library')
      .field('date', '2026-12-05T10:00:00.000Z')
      .attach('publicImages', Buffer.from('not an image'), {
        filename: 'malicious.txt',
        contentType: 'text/plain',
      });
    expect(textMimeRes.status).toBe(400);

    // Spoofed image/png header with plain text payload
    const spoofedRes = await request(app)
      .post('/api/items/lost')
      .set('Authorization', `Bearer ${user.token}`)
      .field('itemName', 'Test Headphones')
      .field('category', 'Electronics')
      .field('description', 'Wireless over-ear headphones in black case')
      .field('location', 'Library')
      .field('date', '2026-12-05T10:00:00.000Z')
      .attach('publicImages', Buffer.from('not really a png file'), {
        filename: 'fake.png',
        contentType: 'image/png',
      });
    expect(spoofedRes.status).toBe(400);

    // Oversized > 2MB buffer
    const oversizedBuffer = Buffer.concat([
      VALID_PNG_BUFFER,
      Buffer.alloc(2 * 1024 * 1024 + 100),
    ]);
    const oversizedRes = await request(app)
      .post('/api/items/lost')
      .set('Authorization', `Bearer ${user.token}`)
      .field('itemName', 'Test Headphones')
      .field('category', 'Electronics')
      .field('description', 'Wireless over-ear headphones in black case')
      .field('location', 'Library')
      .field('date', '2026-12-05T10:00:00.000Z')
      .attach('publicImages', oversizedBuffer, {
        filename: 'huge.png',
        contentType: 'image/png',
      });
    expect(oversizedRes.status).toBe(400);
  });

  it('hides FOUND item photos from non-owners and excludes CLAIMED/RECOVERED from default browse', async () => {
    const finder = await registerAndGetToken('Finder Secure', 'findersecure@example.com');
    const stranger = await registerAndGetToken('Stranger User', 'stranger@example.com');

    const foundRes = await request(app)
      .post('/api/items/found')
      .set('Authorization', `Bearer ${finder.token}`)
      .field('itemName', 'Gold Ring')
      .field('category', 'Jewellery & Valuables')
      .field('description', 'Found ring near auditorium seats.')
      .field('location', 'Auditorium')
      .field('date', '2026-12-08T10:00:00.000Z')
      .attach('publicImages', VALID_PNG_BUFFER, {
        filename: 'ring.png',
        contentType: 'image/png',
      });

    expect(foundRes.status).toBe(201);
    expect(foundRes.body.item.publicImages).toHaveLength(1);
    const foundId = foundRes.body.item._id;
    const foundImgUrl = foundRes.body.item.publicImages[0].url;

    // Public list & detail strip FOUND publicImages for non-owners
    const listRes = await request(app).get('/api/items?type=FOUND');
    expect(listRes.status).toBe(200);
    expect(listRes.body.items[0].publicImages).toHaveLength(0);

    const publicDetail = await request(app)
      .get(`/api/items/${foundId}`)
      .set('Authorization', `Bearer ${stranger.token}`);
    expect(publicDetail.status).toBe(200);
    expect(publicDetail.body.item.publicImages).toHaveLength(0);

    // Unauthenticated & non-owner requests to FOUND image endpoint are blocked
    const unauthImg = await request(app).get(foundImgUrl);
    expect(unauthImg.status).toBe(401);

    const strangerImg = await request(app)
      .get(foundImgUrl)
      .set('Authorization', `Bearer ${stranger.token}`);
    expect(strangerImg.status).toBe(403);

    // Finder/owner still accesses their uploaded FOUND image
    const ownerImg = await request(app)
      .get(foundImgUrl)
      .set('Authorization', `Bearer ${finder.token}`);
    expect(ownerImg.status).toBe(200);

    // Closed item excluded from default listing, included when explicitly requested
    await request(app)
      .put(`/api/items/${foundId}`)
      .set('Authorization', `Bearer ${finder.token}`)
      .send({ status: 'CLOSED' });

    const defaultAfterClose = await request(app).get('/api/items');
    expect(defaultAfterClose.body.items).toHaveLength(0);

    const explicitClosed = await request(app).get('/api/items?status=CLOSED');
    expect(explicitClosed.body.items).toHaveLength(1);
  });
});
