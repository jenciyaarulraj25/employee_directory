import { useEffect, useState } from "react";

function Apply({ request }) {
  const empty = { start_date: "", end_date: "", reason: "" };
  const [form, setForm] = useState(empty);
  const [message, setMessage] = useState("");
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    try {
      await request("/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      setForm(empty);
      setMessage("Leave request sent.");
    } catch (err) {
      setMessage(err.message);
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>Apply for leave</h2>
      <div className="fields">
        <label>Start date<input type="date" name="start_date" value={form.start_date} onChange={change} required /></label>
        <label>End date<input type="date" name="end_date" value={form.end_date} onChange={change} required /></label>
        <label>Reason<input name="reason" value={form.reason} onChange={change} required /></label>
      </div>
      <button className="primary">Apply</button>
      {message && <p>{message}</p>}
    </form>
  );
}

function LeaveList({ request, user, approve }) {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState(approve ? "PENDING" : "");
  const [error, setError] = useState("");

  async function load() {
    try {
      setRows(await request(approve ? `/leaves${status ? `?status=${status}` : ""}` : "/leaves/my"));
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, [status]);

  async function act(id, action) {
    setError("");
    try {
      await request(`/leaves/${id}/${action}`, { method: "PUT" });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="card">
      <div className="head">
        <h2>{approve ? "Leave approvals" : "My leaves"}</h2>
        {approve && (
          <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            {["PENDING", "APPROVED", "REJECTED", "CANCELLED"].map((s) => <option key={s}>{s}</option>)}
          </select>
        )}
      </div>
      {error && <p className="error">{error}</p>}
      <div className="scroll">
        <table>
          <thead>
            <tr><th>Name</th><th>From</th><th>To</th><th>Reason</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.user_name}</td>
                <td>{r.start_date}</td>
                <td>{r.end_date}</td>
                <td>{r.reason}</td>
                <td>{r.status}</td>
                <td>
                  {r.status === "PENDING" && !approve && (
                    <button className="danger" onClick={() => act(r.id, "cancel")}>Cancel</button>
                  )}
                  {r.status === "PENDING" && approve && (r.user_id === user.id ? "Your request" : (
                    <>
                      <button onClick={() => act(r.id, "approve")}>Approve</button>
                      <button className="danger" onClick={() => act(r.id, "reject")}>Reject</button>
                    </>
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && <p>No leave requests.</p>}
    </section>
  );
}

export default function Leaves({ user, onLogout, request, directory }) {
  const [tab, setTab] = useState("Employees");
  const tabs = ["Employees", "Apply leave", "My leaves"];
  if (user.role === "admin") tabs.push("Approvals");

  return (
    <>
      <nav className="tabs">
        {tabs.map((t) => (
          <button key={t} className={t === tab ? "primary" : ""} onClick={() => setTab(t)}>{t}</button>
        ))}
      </nav>
      {tab === "Employees" ? directory : (
        <main>
          <div className="topbar">
            <span>{user.name} ({user.role})</span>
            <button onClick={onLogout}>Logout</button>
          </div>
          {tab === "Apply leave" && <Apply request={request} />}
          {tab === "My leaves" && <LeaveList key="my" request={request} user={user} />}
          {tab === "Approvals" && <LeaveList key="all" request={request} user={user} approve />}
        </main>
      )}
    </>
  );
}