const express = require("express");
const app = express();

app.use(express.json()); // without this, req.body is undefined

let tasks = [
    {id: 1, title: "Learn Express", status: "todo"},
    {id: 2, title: "Build an API", status: "in-progress" }  
];
let nextId = 3;

const STATUSES = ["todo", "in-progress", "done"];

app.get("/tasks", (req, res) => {
    const { status } = req.query;

    const result = status ? tasks.filter((t) => t.status === status) : tasks;
    res.json(result);
});

app.get("/tasks/:id", (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id)) {
        return res.status(400).json({error: "id must be a number"});
    }
    const task = tasks.find((t) => t.id ===id);

    if (!task) return res.status(404).json({ error: "Task not found"})
    res.json(task);    
});

app.post("/tasks", (req, res) => {
    const { title, status = "todo"} = req.body || {};

    if (typeof title !== "string" || !title.trim()) {
        return res.status(400).json({ error: "title is required"});
    }
    if (!STATUSES.includes(status)) {
        return res
        .status(400)
        .json({ error: `status must be one of: ${STATUSES.join(", ")}` });
    }
    const task = {id: nextId++, title: title.trim(), status};

    tasks.push(task);
    res.status(201).json(task);
});

app.put("/tasks/:id", (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id)) {
        return res.status(400).json({error: "id must be a number" });  
    }
    const task = tasks.find((t) => t.id === id);

    if(!task) return res.status(404).json({error: "Task not found" });

    const { title, status } = req.body;

    if(title !== undefined && (typeof title !== "string" || !title.trim())) {
        return res.status(400).json({ error: "title must be a non-empty string"});
    }
    if(status !== undefined && !STATUSES.includes(status)) {
        return res
        .status(400)
        .json({ error: `status must be one of: ${STATUSES.join(", ")}`});
    }
    if (title !== undefined) task.title = title.trim();
    if (status !== undefined) task.status = status;
    res.json(task);
    
});

app.delete("/tasks/:id", (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: "id must be a number" });
  }

  const index = tasks.findIndex((t) => t.id === id);
  
  if (index === -1) return res.status(404).json({ error: "Task not found" });
  tasks.splice(index, 1);
  res.status(204).send();
});

app.get("/boom", (req, res) => {
  throw new Error("test error");
});






app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(3000, () => console.log("Server running on http://localhost:3000"));



/* app.get("/users/:id", async (req, res, next) => {
    try{
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({error: "id must be a positive integer"});
        }
    const result = await pool.query(
    `SELECT * FROM users WHERE id = $1`,
    [id]
  );
   if(result.rows.length === 0) {
        return res.status(404).json({error: "user not found"});
    }
  res.json(result.rows[0]);
    } catch(error) {
        next(error);
    }
  
});


app.post("/users", async (req, res, next) => {
    try {
   const { name, email } = req.body|| {};
   if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ error: "name is required" });
    }
    if (typeof email !== "string" || !email.includes("@")) {
      return res.status(400).json({ error: "valid email is required" });
    }
    const result = await pool.query(
    "INSERT INTO users (name, email, role) VALUES ($1, $2, 'developer') RETURNING *",
    [name.trim(), email.trim().toLowerCase()]
    );
    res.status(201).json(result.rows[0]);

    } catch(error){
    if (error.code === "23505") {
    return res.status(409).json({ error: "email already registered" });
    }
    next(error);
    }
 
}); */










