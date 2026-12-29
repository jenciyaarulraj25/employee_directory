import { useEffect, useRef, useState } from "react";
import Leaves, { Hero, Icon, Stat } from "./Leaves";

const API = "http://127.0.0.1:8000";
const DEPARTMENTS = ["HR", "IT", "Finance", "Sales"];
const EMPTY = { name: "", email: "", department: "IT", joining_date: "" };
const COLUMNS = [["name", "Name"], ["email", "Email"], ["department", "Department"], ["joining_date", "Joined"]];
const LIMIT = 10;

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
      <section className="auth-side">
        <span className="logo"><Icon name="people" /></span>
        <h1>People<span>Hub</span></h1>
        <p>Manage your team and leave requests in one place.</p>
      </section>
      <form className="card" onSubmit={submit}>
        <h2>{isRegister ? "Create account" : "Welcome back"}</h2>
        <p>{isRegister ? "Fill in your details to register." : "Log in to continue."}</p>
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

function Directory({ user }) {
  const isAdmin = user.role === "admin";
  const [employees, setEmployees] = useState([]);
  const [summary, setSummary] = useState({});
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState({ by: "id", order: "asc" });
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState("");
  const latest = useRef(0);
  const pages = Math.max(1, Math.ceil(total / LIMIT));

  async function load() {
    const id = ++latest.current;
    const query = new URLSearchParams({ sort_by: sort.by, order: sort.order, page, limit: LIMIT });
    if (filter) query.set("department", filter);
    if (search) query.set("search", search);
    try {
      const data = await request(`/employees?${query}`);
      const counts = await request("/employees/summary");
      if (id !== latest.current) return; // a newer search has started
      if (data.items.length === 0 && page > 1) return setPage(page - 1);
      setEmployees(data.items);
      setTotal(data.total);
      setSummary(counts);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, [filter, search, sort, page]);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  function sortBy(column) {
    setSort({ by: column, order: sort.by === column && sort.order === "asc" ? "desc" : "asc" });
    setPage(1);
  }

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
    <>
      <Hero crumb="Employees" icon="people" title="Employee directory" text="View, search and manage your team." />

      <section className="stats">
        {DEPARTMENTS.map((d, i) => (
          <Stat key={d} label={d} value={summary[d] || 0} note="Employees" icon="people" color={["orange", "green", "pink", "teal"][i]} />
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
          <input aria-label="Search" placeholder="Search name or email" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          <select aria-label="Filter by department" value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }}>
            <option value="">All departments</option>
            {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {COLUMNS.map(([key, label]) => (
                  <th key={key}>
                    <button className="sort" onClick={() => sortBy(key)}>
                      {label} {sort.by === key ? (sort.order === "asc" ? "▲" : "▼") : "↕"}
                    </button>
                  </th>
                ))}
                {isAdmin && <th>Actions</th>}
              </tr>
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
        <div className="pager">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)}>← Previous</button>
          <span>Page {page} of {pages} ({total} employees)</span>
          <button disabled={page >= pages} onClick={() => setPage(page + 1)}>Next →</button>
        </div>
      </section>
    </>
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

  async function serverLogout() {
    try {
      await request("/auth/logout", { method: "POST" });
    } catch {
      // still log out in the browser if the server cannot be reached
    }
    logout();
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
  return <Leaves user={user} onLogout={serverLogout} request={request}
    directory={<Directory user={user} />} />;
}