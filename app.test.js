const request = require("supertest");
const app = require("./app");
const pool = require("./db");

afterAll(async () => {
  await pool.end(); // close the DB connection so Jest can exit
});

describe("GET /issues", () => {
  test("returns 200 and an array", async () => {
    const res = await request(app).get("/issues");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test("returns 400 for an invalid status", async () => {
    const res = await request(app).get("/issues?status=wrong");
    expect(res.status).toBe(400);
  });
});

describe("GET /issues/:id", () => {
  test("returns 404 for a missing issue", async () => {
    const res = await request(app).get("/issues/999999");
    expect(res.status).toBe(404);
  });
});

describe("POST /issues", () => {
  test("returns 401 without a token", async () => {
    const res = await request(app)
      .post("/issues")
      .send({ title: "Test", status: "open", priority: "low", project_id: 1 });
    expect(res.status).toBe(401);
  });
});

describe('POST /auth/login', () => {
    test('returns 401 with a wrong password', async () => {
        const res = await request(app)
        .post("/auth/login")
        .send({email: "s@", password: "wrong"});

        expect(res.status).toBe(401);
    });

});

describe('POST /auth/register', () => {
    test('returns 400 with a short password', async () => {
        const res = await request(app)
        .post("/auth/register")
        .send({name: "newUserName", email: "new@", password: "short"});

        expect(res.status).toBe(400);
    });

});