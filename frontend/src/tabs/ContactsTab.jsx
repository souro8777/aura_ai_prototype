import { useEffect, useState } from "react";
import { api } from "../api.js";

const CATEGORY_HELP = {
  trusted: "Trusted (VIP) - immediate notification",
  known: "Known - standard screening",
  unknown: "Standard / Unknown",
  blocked: "Blocked - never rings through",
};

/** Tab 4: contact screening rules. */
export default function ContactsTab({ refreshKey }) {
  const [contacts, setContacts] = useState([]);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("trusted");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    try {
      const data = await api.contacts();
      setContacts(data.contacts || []);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  async function handleAdd(e) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Contact name cannot be empty.");
      return;
    }
    try {
      await api.addContact(name.trim(), category);
      setNotice(`Contact '${name.trim()}' saved as '${category}'.`);
      setName("");
      setError("");
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id, contactName) {
    try {
      await api.deleteContact(id);
      setNotice(`Removed contact '${contactName}'.`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="bg-surface border border-custom p-5 rounded-xl space-y-4">
      <div className="border-b border-custom pb-3">
        <h2 className="font-bold text-base text-main">Contact Screening Rules</h2>
        <p className="text-xs text-sub">
          Assign contacts to trusted, known, unknown, or blocked lists to control screening
          behavior.
        </p>
      </div>

      {error && <p className="text-xs font-semibold text-rose-400">{error}</p>}
      {notice && <p className="text-xs font-semibold text-emerald-400">{notice}</p>}

      <form
        onSubmit={handleAdd}
        className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-sidebar p-3.5 rounded-lg border border-custom"
      >
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Contact Name"
          className="bg-surface border border-custom text-main text-xs rounded-lg p-2.5 focus:outline-none focus:border-violet-accent"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="bg-surface border border-custom text-main text-xs rounded-lg p-2.5 focus:outline-none focus:border-violet-accent"
        >
          {["trusted", "known", "unknown", "blocked"].map((c) => (
            <option key={c} value={c}>
              {CATEGORY_HELP[c]}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="brand-btn-primary rounded-lg py-2 px-3 text-xs font-bold"
        >
          Add / Update Contact
        </button>
      </form>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-sidebar border-b border-custom uppercase text-sub font-bold">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Category</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-custom/40 text-main">
            {contacts.length === 0 ? (
              <tr>
                <td colSpan="3" className="p-4 text-center text-sub italic">
                  No saved contacts yet. Add your trusted contacts, family, or known numbers.
                </td>
              </tr>
            ) : (
              contacts.map((c) => (
                <tr key={c.id} className="hover:bg-white/5">
                  <td className="p-3 font-bold">{c.name}</td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[0.7rem] font-bold ${
                        c.category === "blocked"
                          ? "bg-rose-500/20 text-rose-300"
                          : c.category === "trusted"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-sky-500/20 text-sky-300"
                      }`}
                    >
                      {c.category}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <button
                      onClick={() => handleDelete(c.id, c.name)}
                      className="text-rose-400 hover:text-rose-300 font-semibold"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
