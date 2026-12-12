import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createExpressApp } from '../backend/app.ts';

const app = createExpressApp();

describe('PulseWorks AI API Security & Functional Suite', () => {
  let adminToken = '';
  let adminId = '';
  let memberToken = '';
  let memberId = '';
  let thirdUserToken = '';
  let createdTaskId = '';

  it('GET /api/health returns security and rate limit posture', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.server, 'running');
    assert.ok(res.body.rateLimits.ai.max > 0);
  });

  it('POST /auth/register claims first-run admin and enforces Zod validation', async () => {
    const bad = await request(app).post('/auth/register').send({
      name: 'A',
      email: 'invalid-email',
      password: '123',
    });
    assert.equal(bad.status, 400);

    const res = await request(app).post('/auth/register').send({
      name: 'Admin Lead',
      email: 'admin@pulseworks.test',
      password: 'Password123',
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, 'admin');
    assert.ok(res.body.token);
    adminToken = res.body.token;
    adminId = res.body.user.id;
  });

  it('POST /auth/register assigns member role to subsequent accounts', async () => {
    const res = await request(app).post('/auth/register').send({
      name: 'Member Dev',
      email: 'member@pulseworks.test',
      password: 'Password123',
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, 'member');
    memberToken = res.body.token;
    memberId = res.body.user.id;
  });

  it('RBAC blocks member from admin user listing', async () => {
    const forbidden = await request(app)
      .get('/auth/users')
      .set('Authorization', `Bearer ${memberToken}`);
    assert.equal(forbidden.status, 403);

    const allowed = await request(app)
      .get('/auth/users')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(allowed.status, 200);
    assert.equal(allowed.body.users.length, 2);
  });

  it('Task CRUD enforces authentication, ownership, and input sanitization', async () => {
    const unauth = await request(app).get('/tasks/getTask');
    assert.equal(unauth.status, 401);

    const created = await request(app)
      .post('/tasks/create')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        title: 'Verify Helmet <script>alert(1)</script> Headers',
        description: 'Confirm security headers and sanitization work properly.',
        priority: 'high',
        category: 'Security',
      });
    assert.equal(created.status, 201);
    assert.ok(!created.body.task.title.includes('<script>'));
    createdTaskId = created.body.task.id;

    const list = await request(app)
      .get('/tasks/getTask')
      .set('Authorization', `Bearer ${memberToken}`);
    assert.equal(list.status, 200);
    assert.equal(list.body.tasks.length, 1);

    const updated = await request(app)
      .put(`/tasks/update/${createdTaskId}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ status: 'done' });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.task.status, 'done');
  });

  it('2-person direct messaging supports contacts, 1-on-1 messages, read receipts, and privacy', async () => {
    const thirdRes = await request(app).post('/auth/register').send({
      name: 'Observer User',
      email: 'observer@pulseworks.test',
      password: 'Password123',
    });
    assert.equal(thirdRes.status, 201);
    thirdUserToken = thirdRes.body.token;

    const contactsRes = await request(app)
      .get('/api/chat/contacts')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(contactsRes.status, 200);
    assert.ok(contactsRes.body.contacts.some((c: { id: string }) => c.id === memberId));
    assert.ok(!contactsRes.body.contacts.some((c: { id: string }) => c.id === adminId));
    assert.equal(contactsRes.body.contacts[0].email, undefined);

    const sendRes = await request(app)
      .post(`/api/chat/messages/${memberId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ text: 'Hey Member, ready for sprint review? <script>alert(1)</script>' });
    assert.equal(sendRes.status, 201);
    assert.equal(sendRes.body.message.senderId, adminId);
    assert.equal(sendRes.body.message.recipientId, memberId);
    assert.ok(!sendRes.body.message.text.includes('<script>'));

    const replyRes = await request(app)
      .post(`/api/chat/messages/${adminId}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ text: 'Yes, just pushed the fixes!' });
    assert.equal(replyRes.status, 201);

    // Member reads conversation with Admin, marking Admin's message as read
    const memberConvo = await request(app)
      .get(`/api/chat/messages/${adminId}`)
      .set('Authorization', `Bearer ${memberToken}`);
    assert.equal(memberConvo.status, 200);
    assert.equal(memberConvo.body.messages.length, 2);
    assert.equal(memberConvo.body.messages[0].status, 'read');

    // A 3rd user querying Admin's conversation does NOT see Member<->Admin messages
    const thirdConvo = await request(app)
      .get(`/api/chat/messages/${adminId}`)
      .set('Authorization', `Bearer ${thirdUserToken}`);
    assert.equal(thirdConvo.status, 200);
    assert.equal(thirdConvo.body.messages.length, 0);
  });

  it('POST /ai/summarize generates summary on owned task', async () => {
    const res = await request(app)
      .post('/ai/summarize')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ taskId: createdTaskId });
    assert.equal(res.status, 200);
    assert.ok(res.body.summary);
  });

  it('SSRF proxy blocks loopback and link-local metadata endpoints', async () => {
    const metadataBlocked = await request(app)
      .post('/api/proxy/fetch')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ url: 'https://169.254.169.254/latest/meta-data/' });
    assert.equal(metadataBlocked.status, 403);

    const localhostBlocked = await request(app)
      .post('/api/proxy/fetch')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ url: 'http://localhost:3000/api/health' });
    assert.equal(localhostBlocked.status, 403);
  });

  it('AI endpoint enforces express-rate-limit quota', async () => {
    let hit429 = false;
    for (let i = 0; i < 12; i++) {
      const res = await request(app)
        .post('/ai/ask')
        .send({ prompt: `Rate limit check ${i}` });
      if (res.status === 429) {
        hit429 = true;
        assert.equal(res.body.code, 'RATE_LIMIT_EXCEEDED');
        break;
      }
    }
    assert.equal(hit429, true);
  });
});
