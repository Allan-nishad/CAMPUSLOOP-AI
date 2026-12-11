import { useEffect, useState } from "react";
import { Sparkles, CheckCircle2, AlertCircle, BookmarkPlus } from "lucide-react";
import { api } from "../api";
import { CATEGORIES } from "../constants";
import ListingCard from "../components/ListingCard";

export default function LoopMatchPage({ currentUser, initialQuery = "", showToast }) {
  const [query, setQuery] = useState(initialQuery);
  const [budget, setBudget] = useState("");
  const [category, setCategory] = useState("All");
  const [listingType, setListingType] = useState("ANY");
  const [saveIfUnmatched, setSaveIfUnmatched] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState(null);
  const [connectingId, setConnectingId] = useState(null);

  const runMatch = async (qText) => {
    const text = (qText ?? query).trim();
    if (text.length < 2) {
      setError("Please describe what you need.");
      return;
    }
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const data = await api.matchRequirement({
        query: text,
        saveIfUnmatched,
        budget: budget ? Number(budget) : undefined,
        category: category !== "All" ? category : undefined,
        listingType: listingType !== "ANY" ? listingType : undefined,
      });
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery) {
      setQuery(initialQuery);
      runMatch(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const handleExpressInterest = async (listing) => {
    setConnectingId(listing.id);
    setError("");
    try {
      await api.createConnection({
        listingId: listing.id,
        message: `Matched via LoopMatch for: "${query}"`,
      });
      const msg = `Interest sent to ${listing.sellerName} for "${listing.title}"!`;
      setNotice(msg);
      if (showToast) {
        showToast({
          title: "Interest Sent via LoopConnect!",
          message: `${msg} Track status or unlock contact in My Listings & Connect.`,
          actionLabel: "Open My Listings & Connect",
          actionPage: "connections",
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setConnectingId(null);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontSize: "1.6rem", color: "var(--forest-950)" }}>LoopMatch</h1>
        <p style={{ color: "var(--text-muted)", marginTop: 4 }}>
          Rule-based Python NLP requirement matching against real campus listings in DynamoDB.
        </p>
      </div>

      <div className="card card-pad" style={{ marginBottom: 22 }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runMatch();
          }}
        >
          <div className="field" style={{ marginBottom: 14 }}>
            <label>Describe what you need</label>
            <input
              className="input"
              placeholder='e.g. "Need a scientific calculator under 800 urgently" or "Looking to rent a cycle per month"'
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="form-grid" style={{ marginBottom: 14 }}>
            <div className="field">
              <label>Optional Max Budget (₹)</label>
              <input
                type="number"
                className="input"
                placeholder="e.g. 800"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Optional Category</label>
              <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Buy or Rent</label>
              <select className="select" value={listingType} onChange={(e) => setListingType(e.target.value)}>
                <option value="ANY">Any (Buy or Rent)</option>
                <option value="SALE">Buy Only</option>
                <option value="RENT">Rent Only</option>
              </select>
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.86rem", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={saveIfUnmatched}
                onChange={(e) => setSaveIfUnmatched(e.target.checked)}
              />
              Auto-save requirement in DynamoDB if no match is found
            </label>
            <button type="submit" className="btn btn-lime" disabled={loading}>
              <Sparkles size={16} /> {loading ? "Matching..." : "Run LoopMatch"}
            </button>
          </div>
        </form>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      {result && (
        <div>
          <div className="alert alert-info" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
            <div>
              <strong>Matching Engine:</strong>{" "}
              <span className="pill pill-sale" style={{ marginLeft: 4 }}>
                Rule-Based Python NLP
              </span>
              {result.aiFallbackReason && (
                <span style={{ marginLeft: 8, fontSize: "0.8rem", color: "var(--text-muted)" }}>
                  ({result.aiFallbackReason})
                </span>
              )}
              <div style={{ marginTop: 8, fontSize: "0.85rem" }}>
                <strong>Extracted:</strong> Item: <code>{result.extracted.item}</code> • Category:{" "}
                <code>{result.extracted.category || "Any"}</code> • Max Budget:{" "}
                <code>{result.extracted.maxBudget ? `₹${result.extracted.maxBudget}` : "None"}</code> • Intent:{" "}
                <code>{result.extracted.intent}</code> • Urgency: <code>{result.extracted.urgency}</code>
              </div>
            </div>
          </div>

          {result.matches.length > 0 ? (
            <>
              <h2 style={{ fontSize: "1.15rem", marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
                <CheckCircle2 size={18} color="#166534" /> {result.matches.length} Verified Match(es) Found
              </h2>
              <div className="grid-cards">
                {result.matches.map((m) => (
                  <div key={m.listing.id} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <div className="pill pill-success" style={{ alignSelf: "flex-start" }}>
                      Match Score: {m.score}% • {m.reasons.join(" • ")}
                    </div>
                    <ListingCard
                      listing={m.listing}
                      currentUser={currentUser}
                      onExpressInterest={handleExpressInterest}
                      connectingId={connectingId}
                    />
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="card card-pad">
              <h3 style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <AlertCircle size={18} color="var(--warning)" /> No matching listings available right now
              </h3>
              {result.savedRequest ? (
                <p style={{ margin: 0, color: "var(--forest-900)" }}>
                  <BookmarkPlus size={15} style={{ verticalAlign: "-2px" }} /> Your requirement (
                  <code>{result.savedRequest.id}</code>) has been saved as <strong>PENDING</strong>. You will
                  automatically receive a notification when a student lists a matching item!
                </p>
              ) : (
                <p style={{ margin: 0, color: "var(--text-muted)" }}>
                  Try broadening your budget or enabling auto-save to be notified when a match is posted.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
