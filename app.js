require("dotenv").config();
const pool = require("./db");
const cors = require("cors");
const express = require("express");
const app = express();
app.use(express.json());
app.use(cors({ origin: "http://localhost:5173" }));
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");


const STATUSES = ["open", "in_progress", "done"];
const PRIORITIES = ["low", "medium", "high"];



// Authentication: who is making the request?
const authenticate = (req, res, next) => {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "missing or invalid token" });
  }
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET); // { id, role, iat, exp }
    next();
  } catch (error) {
    return res.status(401).json({ error: "invalid or expired token" });
  }
};

// Authorization: what is this user allowed to do?
const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ error: "forbidden" });
  }
  next();
};



app.get("/issues", async(req, res, next) => {
    try{
        const { status, priority } = req.query;

        if(status !== undefined && !STATUSES.includes(status)) {
            return res.status(400).json({error: "Invalid status"});
        }
        if(priority !== undefined && !PRIORITIES.includes(priority)) {
            return res.status(400).json({error: "Invalid priority"});
        }

        const limit = Number(req.query.limit ?? 5);
        const page = Number(req.query.page ?? 1);
        const offset = (page - 1) * limit;

        if( !Number.isInteger(limit) || limit < 1 ||
            !Number.isInteger(page) || page < 1) {
            return res.status(400).json({ 
                error: " Page and Limit must be positive integers"});
        }

       const result = await pool.query(
        `SELECT i.*, u.name AS assignee_name
        FROM issues i
        LEFT JOIN users u
        ON i.assigned_to = u.id
        WHERE ($1::text IS NULL OR i.status = $1)
        AND ($2::text IS NULL OR i.priority = $2)
        ORDER BY i.created_at DESC, i.id DESC
        LIMIT $3
        OFFSET $4
        `,
        [status || null, priority || null, limit, offset]
       )
       res.json(result.rows);

    } catch(error) {
        next(error)
    }
});

app.get("/issues/:id", async(req, res, next) => {
    try{
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({error: "Id must be a positive integer"});
        }
        const result = await pool.query(
           `SELECT i.*, u.name AS assignee_name
            FROM issues i
            LEFT JOIN users u ON i.assigned_to = u.id
            WHERE  i.id = $1
           ` , [id]
        );
        if(result.rows.length === 0) {
            return res.status(404).json({error: "Issue not found"});
        }
        return res.json(result.rows[0]);

    } catch (error) {
        next(error)
    }
});


app.post("/issues", authenticate, async (req, res, next) => {
    try {
        const { title, status, priority, project_id, assigned_to } = req.body || {};

        if (typeof(title) !== "string" || title.trim() === ""){
            return res.status(400).json({error: "title must be a non-empty string"});
        }

        if(!STATUSES.includes(status)) {
           return res.status(400).json({error: "status is invalid"});
        }

        if(!PRIORITIES.includes(priority)) {
           return res.status(400).json({error: "priority is invalid"});
        }

        if (!Number.isInteger(project_id) || project_id < 1) {
           return res.status(400).json({error: "project_id must be a positive integer"});
        }

        if (assigned_to !== null && assigned_to !== undefined 
            && (assigned_to < 1 || !Number.isInteger(assigned_to))) {
                return res.status(400).json({error: "assigned_to must be a positive integer or null"}); 
        }

        const result = await pool.query(
            `INSERT INTO issues (title, status, priority, project_id, assigned_to, created_at, created_by) 
             VALUES ($1, $2, $3, $4, $5, CURRENT_DATE,$6) 
             RETURNING * 
            `
            , [title.trim(), status, priority, project_id, assigned_to ?? null, req.user.id]);

            return res.status(201).json(result.rows[0]);  
        
            
    } catch(error) {
        if (error.code === "23503") {
            return res.status(400).json({error: "project_id or assigned_to does not exist"});
        }
        next(error);
    }
});



app.put("/issues/:id", authenticate, async (req, res, next) => {
    try {
        // 1. Get and validate the ID
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({
                error: "ID must be a positive integer"
            });
        }



        const existing = await pool.query(
            "SELECT created_by FROM issues WHERE id = $1",
            [id]
        );
        if (existing.rows.length === 0) {
        return res.status(404).json({ error: "Issue not found" });
        }

        const isOwner = existing.rows[0].created_by === req.user.id;
        const isManager = req.user.role === "manager";
        if (!isOwner && !isManager) {
        return res.status(403).json({ error: "forbidden" });
       }


       
        // 2. Get the request body
        const { title, status, priority, assigned_to } = req.body || {};


        // 3. Validate title only if it was sent
        if (
            title !== undefined &&
            (typeof title !== "string" || title.trim() === "")
        ) {
            return res.status(400).json({
                error: "Title must be a non-empty string"
            });
        }

        // 4. Validate status only if it was sent
        if (status !== undefined && !STATUSES.includes(status)) {
            return res.status(400).json({
                error: "Invalid status"
            });
        }

        // 5. Validate priority only if it was sent
        if (priority !== undefined && !PRIORITIES.includes(priority)) {
            return res.status(400).json({
                error: "Invalid priority"
            });
        }

        // 6. Validate assigned_to only if it was sent
        if (
            assigned_to !== undefined &&
            assigned_to !== null &&
            (!Number.isInteger(assigned_to) || assigned_to < 1)
        ) {
            return res.status(400).json({
                error: "assigned_to must be a positive integer or null"
            });
        }

        // Limitation: PUT cannot clear assigned_to by setting it to null.
        // It can keep the existing value or change it to a valid user ID.

        // 7. Update the issue
        const result = await pool.query(
            `UPDATE issues
             SET title = COALESCE($1, title),
                 status = COALESCE($2, status),
                 priority = COALESCE($3, priority),
                 assigned_to = COALESCE($4, assigned_to)
             WHERE id = $5
             RETURNING *`,
            [
                title?.trim() ?? null,
                status ?? null,
                priority ?? null,
                assigned_to ?? null,
                id
            ]
        );

        // 8. Check whether the issue exists
        if (result.rows.length === 0) {
            return res.status(404).json({
                error: "Issue not found"
            });
        }

        // 9. Return the updated issue
        return res.status(200).json(result.rows[0]);

    } catch (error) {
        if (error.code === "23503") {
            return res.status(400).json({
                error: "assigned_to does not exist"
            });
        }

        next(error);
    }
});



app.delete("/issues/:id", authenticate, requireRole("manager"), async (req, res, next) => {
    try {
        // 1. Get and validate the ID
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({
                error: "ID must be a positive integer"
            });
        }

        // 2. Delete the issue
        const result = await pool.query(
            `DELETE FROM issues
             WHERE id = $1
             RETURNING id`,
            [id]
        );

        // 3. Check whether the issue exists
        if (result.rows.length === 0) {
            return res.status(404).json({
                error: "Issue not found"
            });
        }

        // 4. Successful deletion: return an empty response
        return res.status(204).send();

    } catch (error) {
        // 5. Handle foreign key errors (issue has comments)
        if (error.code === "23503") {
            return res.status(409).json({
                error: "Issue has comments and cannot be deleted"
            });
        }

        next(error);
    }
});




app.post("/auth/register", async (req, res, next) => {
    
  try {
    const { name, email, password } = req.body || {};
    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ error: "name is required" });
    }
    if (typeof email !== "string" || !email.includes("@")) {
      return res.status(400).json({ error: "valid email is required" });
    }
    if (typeof password !== "string" || password.length < 8) {
      return res.status(400).json({ error: "password must be at least 8 characters" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (name, email, role, password_hash)
       VALUES ($1, $2, 'developer', $3)
       RETURNING id, name, email, role`,
      [name.trim(), email.toLowerCase(), passwordHash]
    );
    return res.status(201).json(result.rows[0]);
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ error: "email already registered" });
    }
    next(error);
  }
});

app.post("/auth/login", async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ error: "email and password are required" });
    }

    const result = await pool.query(
      "SELECT id, name, email, role, password_hash FROM users WHERE email = $1",
      [email.toLowerCase()]
    );
    const user = result.rows[0];
    const valid = user && user.password_hash &&
      (await bcrypt.compare(password, user.password_hash));
    if (!valid) {
      return res.status(401).json({ error: "invalid email or password" });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );
    return res.json({ token });
  } catch (error) {
    next(error);
  }
});



app.get("/health", async (req, res, next) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok" });
  } catch (err) {
    next(err);
  }
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});


module.exports = app;