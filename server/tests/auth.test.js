import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../app.js';
import User from '../models/User.js';

describe('Auth & Foundation API', () => {
  it('registers a new user, hashes password, and never returns password hash', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Alice Finder',
        email: 'alice@example.com',
        password: 'password123',
        phone: '+15550100',
        role: 'ADMIN', // Should be ignored and forced to USER
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe('alice@example.com');
    expect(res.body.user.role).toBe('USER');
    expect(res.body.user.password).toBeUndefined();

    const dbUser = await User.findOne({ email: 'alice@example.com' }).select('+password');
    expect(dbUser.password).not.toBe('password123');
  });

  it('rejects duplicate email registration with 409', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'password123',
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Two',
      email: 'ALICE@example.com',
      password: 'password456',
    });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('logs in an existing user with valid credentials and rejects invalid credentials', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Bob Owner',
      email: 'bob@example.com',
      password: 'secretPassword1',
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'secretPassword1',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
    expect(loginRes.body.token).toBeDefined();
    expect(loginRes.body.user.password).toBeUndefined();

    const badRes = await request(app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'wrongPassword',
    });

    expect(badRes.status).toBe(401);
  });

  it('rejects invalid JWT and allows valid JWT on /api/auth/me and profile update', async () => {
    const noTokenRes = await request(app).get('/api/auth/me');
    expect(noTokenRes.status).toBe(401);

    const badTokenRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(badTokenRes.status).toBe(401);

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Charlie',
      email: 'charlie@example.com',
      password: 'password123',
    });

    const token = regRes.body.token;
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('charlie@example.com');

    const updateRes = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Charlie Updated', phone: '+15559999' });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.user.name).toBe('Charlie Updated');
    expect(updateRes.body.user.phone).toBe('+15559999');

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logoutRes.status).toBe(200);
  });

  it('handles OPTIONS preflight and CORS headers cleanly for the Vercel production origin', async () => {
    const vercelOrigin = 'https://find-it-smart-lost-and-found.vercel.app';

    const preflightRes = await request(app)
      .options('/api/auth/login')
      .set('Origin', vercelOrigin)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'Content-Type, Authorization');

    expect(preflightRes.status).toBe(204);
    expect(preflightRes.headers['access-control-allow-origin']).toBe(vercelOrigin);
    expect(preflightRes.headers['access-control-allow-credentials']).toBe('true');
    expect(preflightRes.headers['access-control-allow-methods']).toContain('POST');
    expect(preflightRes.headers['access-control-allow-headers']).toContain('Authorization');

    // Empty GET /api/items with Vercel origin succeeds and returns []
    const itemsRes = await request(app)
      .get('/api/items')
      .set('Origin', vercelOrigin);
    expect(itemsRes.status).toBe(200);
    expect(itemsRes.headers['access-control-allow-origin']).toBe(vercelOrigin);
    expect(itemsRes.body.items).toEqual([]);

    // Disallowed origin fails with 403 rather than 500
    const blockedRes = await request(app)
      .options('/api/auth/login')
      .set('Origin', 'https://malicious-example.invalid');
    expect(blockedRes.status).toBe(403);
  });
});
