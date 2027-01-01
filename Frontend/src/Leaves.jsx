import { useEffect, useState } from "react";

const PATHS = {
  people: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  calendar: "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M16 3v4M8 3v4M3 11h18",
  plus: "M12 5v14M5 12h14",
  check: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M8 12l3 3 5-6",
  cross: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M15 9l-6 6M9 9l6 6",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M12 7v5l3 2",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
};

export function Icon({ name }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

export function Hero({ crumb, icon, title, text, action }) {
  return (
    <header className="hero">
      <p className="crumb">PeopleHub › {crumb}</p>
      <div className="hero-row">
        <div className="hero-icon"><Icon name={icon} /></div>
        <div className="hero-text">
          <h1>{title}</h1>
          <p>{text}</p>
        </div>
        {action}
      </div>
    </header>
  );
}

export function Stat({ label, value, note, icon, color }) {
  return (
    <div className={`stat ${color}`}>
      <span className="stat-label">{label}</span>
      <span className="stat-icon"><Icon name={icon} /></span>
      <strong>{value}</strong>
      <small>{note}</small>
    </div>
  );
}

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
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  async function load() {
    try {
      setRows(await request(approve ? "/leaves" : "/leaves/my"));
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function act(id, action) {
    setError("");
    try {
      await request(`/leaves/${id}/${action}`, { method: "PUT" });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  const count = (s) => rows.filter((r) => r.status === s).length;
  const text = search.toLowerCase();
  const shown = rows.filter((r) =>
    (!status || r.status === status) &&
    `${r.user_name} ${r.reason}`.toLowerCase().includes(text));

  return (
    <>
      <section className="stats">
        <Stat label="Pending" value={count("PENDING")} note="Awaiting action" icon="clock" color="orange" />
        <Stat label="Approved" value={count("APPROVED")} note="Accepted requests" icon="check" color="green" />
        <Stat label="Rejected" value={count("REJECTED")} note="Declined requests" icon="cross" color="pink" />
        <Stat label="Total" value={rows.length} note="All requests" icon="calendar" color="teal" />
      </section>

      <section className="card toolbar">
        <input aria-label="Search" placeholder="Search by name or reason" value={search} onChange={(e) => setSearch(e.target.value)} />
        {["", "PENDING", "APPROVED", "REJECTED", "CANCELLED"].map((s) => (
          <button key={s} className={s === status ? "pill active" : "pill"} onClick={() => setStatus(s)}>
            {s ? s[0] + s.slice(1).toLowerCase() : "All"} <span>{s ? count(s) : rows.length}</span>
          </button>
        ))}
      </section>

      <section className="card">
        <h2>{shown.length} {shown.length === 1 ? "request" : "requests"}</h2>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="scroll">
          <table>
            <thead>
              <tr><th>Name</th><th>From</th><th>To</th><th>Reason</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td>{r.user_name}</td>
                  <td>{r.start_date}</td>
                  <td>{r.end_date}</td>
                  <td>{r.reason}</td>
                  <td><span className={`badge ${r.status.toLowerCase()}`}>{r.status}</span></td>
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
        {shown.length === 0 && <p>No leave requests.</p>}
      </section>
    </>
  );
}

export default function Leaves({ user, onLogout, request, directory }) {
  const [tab, setTab] = useState("Employees");
  const [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");

  const toggleTheme = () => {
    localStorage.setItem("theme", dark ? "light" : "dark");
    setDark(!dark);
  };
  const tabs = [["Employees", "people"], ["Apply leave", "plus"], ["My leaves", "calendar"]];
  if (user.role === "admin") tabs.push(["Approvals", "check"]);

  const newRequest = (
    <button className="primary" onClick={() => setTab("Apply leave")}>+ New request</button>
  );

  return (
    <div className={dark ? "shell dark" : "shell"}>
      <aside className="sidebar">
        <div className="brand">
          <span className="logo"><Icon name="people" /></span>
          <div><strong>PeopleHub</strong><small>HR Suite</small></div>
        </div>
        <nav>
          {tabs.map(([name, icon]) => (
            <button key={name} className={name === tab ? "active" : ""} onClick={() => setTab(name)}>
              <Icon name={icon} /> {name}
            </button>
          ))}
        </nav>
        <div className="me">
          <span className="avatar">{user.name.slice(0, 2).toUpperCase()}</span>
          <div><strong>{user.name}</strong><small>{user.role === "admin" ? "Admin" : "User"}</small></div>
          <button aria-label="Toggle theme" title="Toggle theme" onClick={toggleTheme}>{dark ? "\u2600\uFE0F" : "\uD83C\uDF19"}</button>
          <button aria-label="Logout" title="Logout" onClick={onLogout}><Icon name="logout" /></button>
        </div>
      </aside>

      <main>
        {tab === "Employees" && directory}
        {tab === "Apply leave" && (
          <>
            <Hero crumb="Leave › Apply" icon="plus" title="Apply for leave" text="Choose your dates and tell us the reason." />
            <Apply request={request} />
          </>
        )}
        {tab === "My leaves" && (
          <>
            <Hero crumb="Leave › My leaves" icon="calendar" title="My leaves" text="Track your own leave requests." action={newRequest} />
            <LeaveList key="my" request={request} user={user} />
          </>
        )}
        {tab === "Approvals" && (
          <>
            <Hero crumb="Leave › All requests" icon="calendar" title="All leave requests" text="Review, approve and track leave requests." action={newRequest} />
            <LeaveList key="all" request={request} user={user} approve />
          </>
        )}
      </main>
    </div>
  );
}