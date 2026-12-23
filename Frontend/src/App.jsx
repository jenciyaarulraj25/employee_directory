import { useEffect, useState } from "react";

const API = "http://127.0.0.1:8000";
const DEPARTMENTS = ["HR", "IT", "Finance", "Sales"];
const EMPTY = { name: "", email: "", department: "IT", joining_date: "" };

// Sends a request and turns backend errors into a readable message
async function request(path, options) {
  let res;
  try {
    res = await fetch(API + path, options);
  } catch {
    throw new Error("Cannot reach the backend. Is the server running?");
  }
  const data = await res.json().catch(() => ({}));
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

export default function App() {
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

  function change(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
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
    <main>
      <h1>
        Manage your team, <span>all in one place.</span>
      </h1>

      <section className="stats">
        {DEPARTMENTS.map((d) => (
          <div key={d}>
            <strong>{summary[d] || 0}</strong>
            {d} employees
          </div>
        ))}
      </section>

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
        {error && <p className="error" role="alert">{error}</p>}
      </form>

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
              <tr><th>Name</th><th>Email</th><th>Department</th><th>Joined</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {employees.map((emp) => (
                <tr key={emp.id}>
                  <td>{emp.name}</td>
                  <td>{emp.email}</td>
                  <td>{emp.department}</td>
                  <td>{emp.joining_date}</td>
                  <td>
                    <button onClick={() => edit(emp)}>Edit</button>
                    <button className="danger" onClick={() => remove(emp)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {employees.length === 0 && <p>No employees to show. Add one using the form above.</p>}
      </section>
    </main>
  );
}