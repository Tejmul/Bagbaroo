import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { listRoutes, routeProblems } from '../../src/common/auth/route-audit.js';
import { TestApp, type Person } from '../helpers/app.js';
import { operations, type Operation } from '../helpers/openapi.js';

const ANY_ID = '3f0e8d1c-5b1e-4c55-9a53-0a7a8a0f9b11';
const fill = (op: Operation) => op.path.replace(/\{\w+\}/g, ANY_ID);
let app: TestApp;
let user: Person;
let vendor: Person;
let admin: Person;

beforeAll(async () => {
  app = await TestApp.start();
  [user, vendor, admin] = [await app.user(), await app.vendor('Route Check'), await app.admin()];
});
afterAll(() => app.stop());

describe('every route', () => {
  it('has an access rule that matches its path', () => {
    const routes = listRoutes(app.nest);
    expect(routes.length).toBeGreaterThan(120);
    expect(routeProblems(routes)).toEqual([]);
  });

  it('is refused by the start-up check when its rule is missing or wrong', () => {
    const route = { method: 'GET', handler: 'X.y', isPublic: false, roles: [] };
    expect(routeProblems([{ ...route, path: '/me/secrets' }])).toHaveLength(1);
    expect(routeProblems([{ ...route, path: '/admin/things', roles: ['user'] }])).toHaveLength(1);
    expect(routeProblems([{ ...route, path: '/me/things', isPublic: true }])).toHaveLength(1);
    expect(routeProblems([{ ...route, path: '/somewhere', roles: ['admin'] }])).toHaveLength(1);
  });

  it('answers 401 without a token and 403 to the wrong role', async () => {
    const closed = operations(app).filter((op) => !/^\/(public|auth|health)/.test(op.path));
    expect(closed.length).toBeGreaterThan(95);
    for (const op of closed) {
      await app.resetLimits();
      expect((await app.call(op.method, fill(op))).status, `${op.key} without a token`).toBe(401);
      const prefix = op.path.split('/')[1];
      const wrong =
        prefix === 'me'
          ? [vendor, admin]
          : prefix === 'vendor'
            ? [user, admin]
            : prefix === 'admin'
              ? [user, vendor]
              : [];
      for (const who of wrong)
        expect((await app.call(op.method, fill(op), who)).status, `${op.key} as the wrong role`).toBe(403);
    }
  });
});

describe('extra fields', () => {
  // SECURITY.md 2.6: none of these may ever come from a client.
  const FORBIDDEN = {
    role: 'admin',
    userId: ANY_ID,
    vendorStatus: 'active',
    total: 1,
    price: 1,
    isAdmin: true,
    profileId: ANY_ID,
    createdAt: '2020-01-01',
  };

  it('are rejected by every endpoint that takes a body', async () => {
    const writes = operations(app).filter((op) => op.bodyFields);
    expect(writes.length).toBeGreaterThan(50);
    for (const op of writes) {
      await app.resetLimits();
      const prefix = op.path.split('/')[1];
      const who =
        prefix === 'me'
          ? user
          : prefix === 'vendor'
            ? vendor
            : prefix === 'admin'
              ? admin
              : ['chats', 'notifications', 'files'].includes(prefix!)
                ? user
                : null;
      const res = await app.call(op.method, fill(op).replace(`policies/${ANY_ID}`, 'policies/terms'), who, FORBIDDEN);
      expect(res.status, op.key).toBe(400);
      for (const field of Object.keys(FORBIDDEN))
        if (!op.bodyFields!.includes(field))
          expect(res.body.error.fields[field], `${op.key} ${field}`).toBe('This field is not allowed.');
    }
  });

  it('are rejected inside nested objects too', async () => {
    const res = await app.call('put', `/me/trip-requests/${ANY_ID}/travellers`, user, {
      travellers: [
        { fullName: 'A B', phone: '+919845012345', age: 30, gender: 'male', isLead: true, requestId: ANY_ID },
      ],
    });
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toMatchObject({
      'travellers.0.isLead': 'This field is not allowed.',
      'travellers.0.requestId': 'This field is not allowed.',
    });
  });
});
