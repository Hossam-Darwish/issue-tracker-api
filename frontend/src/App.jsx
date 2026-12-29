import { useEffect, useState } from "react";

const API_URL = "http://localhost:3000";

function Login({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");
      localStorage.setItem("token", data.token);
      onLogin(data.token);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <h2>Login</h2>
      <label>
        Email: 
        {"   "}
        <input
        type="email"
        placeholder="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
        
        </label>
      {"      "}
      <label>
        Password:
        {"   "}
        <input
        type="password"
        placeholder="Password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />

      </label>
      {"   "}
      <button type="submit">Log in</button>
      {error && <p>{error}</p>}
    </form>
  );
}


function CreateIssue({ token, onCreated, onUnauthorized }) {
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState("open");
  const [priority, setPriority] = useState("medium");
  const [projectId, setProjectId] = useState("1");
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await fetch(`${API_URL}/issues`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title,
          status,
          priority,
          project_id: Number(projectId),
        }),
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create issue");
      setTitle("");
      onCreated();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <h2>Create new issue</h2>
      <input
        placeholder="Title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />{" "}
      <select value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="open">Open</option>
        <option value="in_progress">In Progress</option>
        <option value="done">Done</option>
      </select>{" "}
      <select value={priority} onChange={(e) => setPriority(e.target.value)}>
        <option value="low">Low</option>
        <option value="medium">Medium</option>
        <option value="high">High</option>
      </select>{" "}
      <input
        type="number"
        min="1"
        value={projectId}
        onChange={(e) => setProjectId(e.target.value)}
      />{" "}
      <button type="submit">Create</button>
      {error && <p>{error}</p>}
    </form>
  );
}


function App() {
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('all')
  const [priority, setPriority] = useState('all')

  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [refreshKey, setRefreshKey] = useState(0);

  const LIMIT = 5;

  useEffect(() => {
    const loadIssues = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ page, limit: LIMIT });
        if (status !== "all") {
           params.set("status", status);
        }

        if (priority !== "all") {
           params.set("priority", priority);
        }
        const res = await fetch(`${API_URL}/issues?${params}`);
        if (!res.ok) throw new Error(`Request failed: ${res.status}`);
        setIssues(await res.json());
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    loadIssues();
  }, [page, status, priority, refreshKey]);  

  return (
    <div>
      <h1>Issue Tracker</h1>

      {token ? (
        <div> 
          <p>Logged in</p> 

          
          <button style={{ margin: "30px" }} onClick={() => { localStorage.removeItem("token");
            setToken(null);}
           }>Log out
          </button>

          <CreateIssue
              token={token}
              onCreated={() => { setPage(1); setRefreshKey((k) => k + 1); }}
              onUnauthorized={() => { localStorage.removeItem("token"); setToken(null); }}
          />
          
          
         </div>
         )
      : (
        <Login onLogin={setToken} />
      )}
    

      <h2 style={{ margin: "30px" }}>Showing {issues.length} issues on this page</h2>

<div style={{ marginBottom: "30px" }}>
  <label>
    Status:{" "}
    <select value={status} onChange={(e) => {
      setStatus(e.target.value);
      setPage(1);
    }}
    >
      <option value="all">All</option>
      <option value="open">Open</option>
      <option value="in_progress">In Progress</option>
      <option value="done">Done</option>
    </select>
  </label>

  {" "}

  <label>
    Priority:{" "}
    <select value={priority} onChange={(e) => {
      setPriority(e.target.value);
      setPage(1);
      }}
      >
      <option value="all">All</option>
      <option value="low">Low</option>
      <option value="medium">Medium</option>
      <option value="high">High</option>
    </select>
  </label>
</div>

    {loading && <p>Loading...</p>}
    {error && <p>Error: {error}</p>}
    {!loading && !error && issues.length === 0 && <p>No issues found.</p>}
    

    {!loading && !error && (
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Title</th>
            <th>Status</th>
            <th>Priority</th>
            <th>Assignee</th>
          </tr>
        </thead>
        <tbody>
          {issues.map((issue) => (
            <tr key={issue.id}>
              <td>{issue.id}</td>
              <td>{issue.title}</td>
              <td>{issue.status}</td>
              <td>{issue.priority}</td>
              <td>{issue.assignee_name ?? "Unassigned"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    )}
      <button onClick={() => setPage(page - 1)} disabled={page === 1}>Previous</button>
<span> Page {page} </span>
<button onClick={() => setPage(page + 1)} disabled={issues.length < LIMIT}>Next</button>
    </div>
  );
}

export default App;