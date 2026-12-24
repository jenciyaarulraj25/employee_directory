import { useEffect, useState } from "react";

const API = "http://127.0.0.1:8000";
const DEPARTMENTS = ["HR", "IT", "Finance", "Sales"];
const EMPTY = { name: "", email: "", department: "IT", joining_date: "" };

// Adds the token, and turns backend errors into a readable message
async function request(path, options = {}) {
  const token = localStorage.getItem("token");
  const headers = { ...options.headers };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(API + path, { ...options, headers });
  } catch {
    throw new Error("Cannot reach the backend. Is the server running?");
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) {
    localStorage.removeItem("token");
    window.dispatchEvent(new Event("logout"));
  }
  if (!res.ok) {
    const d = data.detail;
    throw new Error(
      Array.isArray(d)
        ? d.map((e) => `${e.loc.at(-1)}: ${e.msg}`).join(", ")
        : d || `Request failed (${res.status})`
    );
  }
  return data;
}

function AuthPage({ onLogin }) {
  const [isRegister, setIsRegister] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      if (isRegister) {
        await request("/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
        setIsRegister(false);
        setMessage("Account created. Please log in.");
      } else {
        const data = await request("/auth/login", {
          method: "POST",
          body: new URLSearchParams({ username: form.email, password: form.password }),
        });
        onLogin(data.access_token);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="auth">
      <h1>Employee <span>Directory</span></h1>
      <form className="card" onSubmit={submit}>
        <h2>{isRegister ? "Register" : "Login"}</h2>
        <div className="fields">
          {isRegister && (
            <label>Name<input name="name" value={form.name} onChange={change} required /></label>
          )}
          <label>Email<input name="email" type="email" value={form.email} onChange={change} required /></label>
          <label>Password<input name="password" type="password" value={form.password} onChange={change} required minLength={isRegister ? 8 : undefined} /></label>
        </div>
        <button className="primary">{isRegister ? "Create account" : "Login"}</button>
        <button type="button" onClick={() => { setIsRegister(!isRegister); setError(""); setMessage(""); }}>
          {isRegister ? "Back to login" : "New user? Register"}
        </button>
        {message && <p>{message}</p>}
        {error && <p className="error" role="alert">{error}</p>}
      </form>
    </main>
  );
}

function Directory({ user, onLogout }) {
  const isAdmin = user.role === "admin";
  const [employees, setEmployees] = useState([]);
  const [summary, setSummary] = useState({});
  const [filter, setFilter] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState("");

  async function load() {
    try {
      const query = filter ? `?department=${filter}` : "";
      setEmployees(await request(`/employees${query}`));
      setSummary(await request("/employees/summary"));
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, [filter]);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  function reset() {
    setForm(EMPTY);
    setEditId(null);
  }

  async function save(e) {
    e.preventDefault();
    setError("");
    try {
      await request(editId ? `/employees/${editId}` : "/employees", {
        method: editId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      reset();
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  function edit({ id, ...rest }) {
    setEditId(id);
    setForm(rest);
    setError("");
  }

  async function remove(emp) {
    if (!window.confirm(`Delete ${emp.name}?`)) return;
    setError("");
    try {
      await request(`/employees/${emp.id}`, { method: "DELETE" });
      if (emp.id === editId) reset();
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main>
      <div className="topbar">
        <span>{user.name} ({user.role})</span>
        <button onClick={onLogout}>Logout</button>
      </div>

      <h1>Manage your team, <span>all in one place.</span></h1>

      <section className="stats">
        {DEPARTMENTS.map((d) => (
          <div key={d}>
            <strong>{summary[d] || 0}</strong>
            {d} employees
          </div>
        ))}
      </section>

      {error && <p className="error" role="alert">{error}</p>}

      {isAdmin && (
        <form className="card" onSubmit={save}>
          <h2>{editId ? "Edit employee" : "Add employee"}</h2>
          <div className="fields">
            <label>Name<input name="name" value={form.name} onChange={change} required /></label>
            <label>Email<input name="email" type="email" value={form.email} onChange={change} required pattern="[^@\s]+@[^@\s]+\.[A-Za-z]{2,}" title="Enter a valid email, like name@gmail.com" /></label>
            <label>Department
              <select name="department" value={form.department} onChange={change}>
                {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
              </select>
            </label>
            <label>Joining date<input name="joining_date" type="date" value={form.joining_date} onChange={change} required /></label>
          </div>
          <button className="primary">{editId ? "Update employee" : "Save employee"}</button>
          {editId && <button type="button" onClick={reset}>Cancel</button>}
        </form>
      )}

      <section className="card">
        <div className="head">
          <h2>Employees</h2>
          <select aria-label="Filter by department" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All departments</option>
            {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr><th>Name</th><th>Email</th><th>Department</th><th>Joined</th>{isAdmin && <th>Actions</th>}</tr>
            </thead>
            <tbody>
              {employees.map((emp) => (
                <tr key={emp.id}>
                  <td>{emp.name}</td>
                  <td>{emp.email}</td>
                  <td>{emp.department}</td>
                  <td>{emp.joining_date}</td>
                  {isAdmin && (
                    <td>
                      <button onClick={() => edit(emp)}>Edit</button>
                      <button className="danger" onClick={() => remove(emp)}>Delete</button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {employees.length === 0 && <p>No employees to show.</p>}
      </section>
    </main>
  );
}

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("token"));
  const [user, setUser] = useState(null);
  const [error, setError] = useState("");

  function logout() {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
    setError("");
  }

  function login(newToken) {
    localStorage.setItem("token", newToken);
    setToken(newToken);
  }

  useEffect(() => {
    window.addEventListener("logout", logout);
    return () => window.removeEventListener("logout", logout);
  }, []);

  useEffect(() => {
    if (token) request("/auth/me").then(setUser).catch((e) => setError(e.message));
  }, [token]);

  if (!token) return <AuthPage onLogin={login} />;
  if (!user) return <main><p>{error || "Loading..."}</p><button onClick={logout}>Back to login</button></main>;
  return <Directory user={user} onLogout={logout} />;
}