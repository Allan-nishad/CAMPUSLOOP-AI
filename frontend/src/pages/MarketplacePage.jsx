import { useCallback, useEffect, useState } from "react";
import { Search, Sparkles, Layers, Repeat } from "lucide-react";
import { api } from "../api";
import { CATEGORIES, CONDITIONS } from "../constants";
import ListingCard from "../components/ListingCard";

export default function MarketplacePage({ currentUser, onNavigateToMatch, onViewDetails, showToast }) {
  const [heroQuery, setHeroQuery] = useState("");
  const [listings, setListings] = useState([]);
  const [interestedIds, setInterestedIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [connectingId, setConnectingId] = useState(null);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [condition, setCondition] = useState("All");
  const [listingType, setListingType] = useState("ALL");
  const [sort, setSort] = useState("newest");
  const [maxPrice, setMaxPrice] = useState("");
  const [loopKitOnly, setLoopKitOnly] = useState(false);
  const [semesterSwitchOnly, setSemesterSwitchOnly] = useState(false);

  const fetchMarketplace = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const [lstRes, conRes] = await Promise.all([
        api.getListings({
          category,
          condition: condition !== "All" ? condition : undefined,
          listingType,
          search,
          sort,
          maxPrice: maxPrice || undefined,
          loopKit: loopKitOnly ? "true" : undefined,
          semesterSwitch: semesterSwitchOnly ? "true" : undefined,
        }),
        api.getConnections({ role: "buyer" }),
      ]);
      // Client-side condition filter fallback in case backend filter is not yet redeployed
      const items = (lstRes.listings || []).filter(
        (item) => condition === "All" || item.condition === condition
      );
      setListings(items);
      setInterestedIds(new Set((conRes.connections || []).map((c) => c.listingId)));
    } catch (err) {
      if (!silent) setError(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [category, condition, listingType, search, sort, maxPrice, loopKitOnly, semesterSwitchOnly]);

  useEffect(() => {
    fetchMarketplace();
  }, [fetchMarketplace]);

  useEffect(() => {
    const timer = setInterval(() => {
      fetchMarketplace({ silent: true });
    }, 10000);
    return () => clearInterval(timer);
  }, [fetchMarketplace]);

  const handleHeroSubmit = (e) => {
    e.preventDefault();
    if (!heroQuery.trim()) return;
    onNavigateToMatch(heroQuery.trim());
  };

  const handleExpressInterest = async (listing) => {
    setConnectingId(listing.id);
    setError("");
    try {
      await api.createConnection({
        listingId: listing.id,
        message: `Hi ${listing.sellerName}, I'm interested in "${listing.title}" on CAMPUSLOOP!`,
      });
      await fetchMarketplace({ silent: true });
      if (showToast) {
        showToast({
          title: "Interest Expressed!",
          message: `Sent to ${listing.sellerName} for "${listing.title}". Track it in My Interests.`,
          actionLabel: "Open My Interests",
          actionPage: "interests",
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setConnectingId(null);
    }
  };

  const clearFilters = () => {
    setSearch("");
    setCategory("All");
    setCondition("All");
    setListingType("ALL");
    setSort("newest");
    setMaxPrice("");
    setLoopKitOnly(false);
    setSemesterSwitchOnly(false);
  };

  return (
    <div>
      <section className="hero-card">
        <div className="hero-eyebrow">
          <Sparkles size={14} /> Demand-First Campus Matching • {currentUser.campus}
        </div>
        <h1 className="hero-title">What do you need today?</h1>
        <p className="hero-sub">
          Describe any textbook, calculator, hostel essential, or cycle in plain English. LoopMatch finds
          available campus listings — or saves your requirement and notifies you when a student lists it.
        </p>
        <form className="hero-search-form" onSubmit={handleHeroSubmit}>
          <input
            type="text"
            className="hero-input"
            placeholder='Try: "Arduino Uno under 500" or "Scientific calculator below 600"'
            value={heroQuery}
            onChange={(e) => setHeroQuery(e.target.value)}
          />
          <button type="submit" className="btn btn-lime">
            <Sparkles size={16} /> Find with LoopMatch
          </button>
        </form>
      </section>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="filter-bar">
        <div className="filter-group" style={{ flex: 1, minWidth: 240 }}>
          <div style={{ position: "relative", flex: 1, maxWidth: 250 }}>
            <Search
              size={16}
              style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }}
            />
            <input
              className="input"
              style={{ paddingLeft: 34 }}
              placeholder="Search listings..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && fetchMarketplace()}
            />
          </div>
          <input
            type="number"
            className="input"
            style={{ width: 110 }}
            placeholder="Max ₹"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
          />
          <select
            className="select"
            style={{ width: 135 }}
            value={condition}
            onChange={(e) => setCondition(e.target.value)}
          >
            <option value="All">All Conditions</option>
            {CONDITIONS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            className="select"
            style={{ width: 150 }}
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>

        <div className="filter-group">
          {["ALL", "SALE", "RENT"].map((t) => (
            <button
              key={t}
              className={`chip ${listingType === t ? "active" : ""}`}
              onClick={() => setListingType(t)}
            >
              {t === "ALL" ? "All Types" : t === "SALE" ? "Buy" : "Rent (LoopRent)"}
            </button>
          ))}
          <button
            className={`chip ${loopKitOnly ? "lime-active" : ""}`}
            onClick={() => setLoopKitOnly((v) => !v)}
          >
            <Layers size={13} style={{ verticalAlign: "-2px" }} /> LoopKits
          </button>
          <button
            className={`chip ${semesterSwitchOnly ? "lime-active" : ""}`}
            onClick={() => setSemesterSwitchOnly((v) => !v)}
          >
            <Repeat size={13} style={{ verticalAlign: "-2px" }} /> Semester Switch
          </button>
        </div>
      </div>

      <div className="filter-group" style={{ marginBottom: 20 }}>
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            className={`chip ${category === cat ? "active" : ""}`}
            onClick={() => setCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid-cards">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="skeleton-card">
              <div className="skeleton-box" style={{ height: 170 }} />
              <div style={{ padding: 16, display: "grid", gap: 10 }}>
                <div className="skeleton-box" style={{ height: 18, width: "75%", borderRadius: 6 }} />
                <div className="skeleton-box" style={{ height: 22, width: "35%", borderRadius: 6 }} />
                <div className="skeleton-box" style={{ height: 34, width: "100%", borderRadius: 6 }} />
              </div>
            </div>
          ))}
        </div>
      ) : listings.length === 0 ? (
        <div className="card card-pad" style={{ textAlign: "center", padding: 36 }}>
          <h3 style={{ marginBottom: 6 }}>No listings match these filters</h3>
          <p style={{ margin: "0 0 14px", color: "var(--text-muted)" }}>
            Try clearing filters or use LoopMatch above to save a requirement and get notified when a match is posted.
          </p>
          <button className="btn btn-outline" onClick={clearFilters}>
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className="grid-cards">
          {listings.map((item) => (
            <ListingCard
              key={item.id}
              listing={item}
              currentUser={currentUser}
              onExpressInterest={handleExpressInterest}
              onViewDetails={onViewDetails}
              connectingId={connectingId}
              alreadyInterested={interestedIds.has(item.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
