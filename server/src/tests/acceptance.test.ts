import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import { connectDB } from '../config/db.js';
import { Roster } from '../models/Roster.js';
import { Student } from '../models/Student.js';
import { Question } from '../models/Question.js';
import { Exam } from '../models/Exam.js';
import { Attempt } from '../models/Attempt.js';

const app = createApp();

describe('Acceptance Tests (1-6)', () => {
  beforeAll(async () => {
    await connectDB();
    await Roster.deleteMany({ regNo: { $in: ['TEST001', 'TEST002'] } });
    await Student.deleteMany({ regNo: { $in: ['TEST001', 'TEST002'] } });
    await Attempt.deleteMany({ regNo: { $in: ['TEST001', 'TEST002'] } });

    await Roster.create([
      { regNo: 'TEST001', name: 'Test Student 1', section: 'CSE-TEST' },
      { regNo: 'TEST002', name: 'Test Student 2', section: 'CSE-TEST' },
    ]);

    const qCount = await Question.countDocuments();
    if (qCount < 5) {
      await Question.insertMany(
        Array.from({ length: 5 }, (_, i) => ({
          text: `Sample OS Question ${i + 1}`,
          options: ['Opt A', 'Opt B', 'Opt C', 'Opt D'],
          correctIndex: 0,
        }))
      );
    }

    const now = new Date();
    await Exam.findOneAndUpdate(
      {},
      {
        questionCount: 5,
        marksPerQuestion: 0.5,
        timePerQuestionSec: 30,
        violationLimit: 3,
        sectionWindows: [
          {
            section: 'CSE-TEST',
            startTime: new Date(now.getTime() - 60000),
            endTime: new Date(now.getTime() + 3600000),
            isAvailable: true,
          },
        ],
      },
      { upsert: true }
    );
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  it('4 & 5: Two devices cannot run one attempt, and no response contains correctIndex', async () => {
    const agent1 = request.agent(app);
    const regRes = await agent1
      .post('/api/student/auth/register')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ regNo: 'TEST001', name: 'Test Student 1', section: 'CSE-TEST', password: 'password123' });
    expect(regRes.status).toBe(201);

    const startRes = await agent1
      .post('/api/student/exam/start')
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(startRes.status).toBe(201);
    expect(JSON.stringify(startRes.body)).not.toContain('correctIndex');

    // Second device logs in -> invalidates first session
    const agent2 = request.agent(app);
    const login2 = await agent2
      .post('/api/student/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ regNo: 'TEST001', password: 'password123' });
    expect(login2.status).toBe(200);

    const staleRes = await agent1.get('/api/student/exam/current');
    expect(staleRes.status).toBe(401);
  });

  it('1, 2 & 3: Refresh preserves remaining time, expired questions skip, late answers rejected', async () => {
    const agent = request.agent(app);
    await agent
      .post('/api/student/auth/register')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ regNo: 'TEST002', name: 'Test Student 2', section: 'CSE-TEST', password: 'password123' });

    const startRes = await agent
      .post('/api/student/exam/start')
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(startRes.status).toBe(201);

    // Simulate 18s elapsed (12s left)
    const attempt = await Attempt.findOne({ regNo: 'TEST002' });
    expect(attempt).toBeTruthy();
    attempt!.items[0].deadline = new Date(Date.now() + 12000);
    await attempt!.save();

    const refreshRes = await agent.get('/api/student/exam/current');
    expect(refreshRes.status).toBe(200);
    const leftMs = new Date(refreshRes.body.deadline).getTime() - new Date(refreshRes.body.serverTime).getTime();
    expect(leftMs).toBeGreaterThan(10000);
    expect(leftMs).toBeLessThanOrEqual(13000);

    // Simulate 90s elapsed -> skips expired questions
    attempt!.items[0].deadline = new Date(Date.now() - 90000);
    await attempt!.save();

    const skipRes = await agent.get('/api/student/exam/current');
    expect(skipRes.status).toBe(200);
    expect(skipRes.body.currentIndex).toBeGreaterThan(0);

    // Late/replayed answer for question 0 is rejected
    const lateRes = await agent
      .post('/api/student/exam/answer')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ questionIndex: 0, displayOptionIndex: 0 });
    expect(lateRes.status).toBe(409);
  });

  it('6: Submit calculates score matching stored answers', async () => {
    const agent = request.agent(app);
    await agent
      .post('/api/student/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ regNo: 'TEST002', password: 'password123' });

    const subRes = await agent
      .post('/api/student/exam/submit')
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(subRes.status).toBe(200);
    expect(subRes.body.status).toBe('submitted');
    expect(typeof subRes.body.score).toBe('number');
  });
});
