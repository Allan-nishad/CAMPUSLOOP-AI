import { useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, MapPin, Package, Repeat, Tag, UserCheck } from "lucide-react";
import { api } from "../api";
import { resolveProductImage } from "../utils/productImage";
import ListingCard from "../components/ListingCard";

export default function ProductDetailsPage({ listingId, currentUser, onBack, onViewDetails, showToast }) {
  const [detail, setDetail] = useState(null);
  const [similar, setSimilar] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const loadDetail = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.getListingDetail(listingId);
      setDetail(data);
      if (data?.listing?.category) {
        const simRes = await api.getListings({ category: data.listing.category, status: "AVAILABLE" });
        setSimilar((simRes.listings || []).filter((l) => l.id !== listingId).slice(0, 3));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (listingId) loadDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listingId]);

  const handleExpressInterest = async (e) => {
    e.preventDefault();
    if (!detail?.listing) return;
    setSubmitting(true);
    setError("");
    try {
      await api.createConnection({
        listingId: detail.listing.id,
        message: message.trim() || `Hi ${detail.listing.sellerName}, I'm interested in "${detail.listing.title}"!`,
      });
      await loadDetail();
      if (showToast) {
        showToast({
          title: "Interest Expressed!",
          message: `Your request was sent to ${detail.listing.sellerName}. Track it in My Interests.`,
          actionLabel: "Open My Interests",
          actionPage: "interests",
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="card card-pad">Loading product details...</div>;
  }

  if (error || !detail?.listing) {
    return (
      <div>
        <button className="btn btn-outline" onClick={onBack} style={{ marginBottom: 14 }}>
          <ArrowLeft size={15} /> Back to Marketplace
        </button>
        <div className="alert alert-error">{error || "Listing not found."}</div>
      </div>
    );
  }

  const { listing, alreadyInterested, connection } = detail;
  const isOwner = listing.sellerId === currentUser.userId;
  const isRent = listing.listingType === "RENT";
  const { src, fallbackSrc, isRepresentative } = resolveProductImage(listing);

  return (
    <div style={{ maxWidth: 960, margin: "0 auto" }}>
      <button className="btn btn-outline" onClick={onBack} style={{ marginBottom: 16 }}>
        <ArrowLeft size={15} /> Back to Marketplace
      </button>

      <div className="card" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", marginBottom: 28 }}>
        <div style={{ position: "relative", minHeight: 280, background: "#e9efe9" }}>
          <img
            src={src}
            alt={listing.title}
            style={{ width: "100%", height: "100%", objectFit: "cover", maxHeight: 420 }}
            onError={(e) => {
              if (e.currentTarget.src !== window.location.origin + fallbackSrc) {
                e.currentTarget.src = fallbackSrc;
              }
            }}
          />
          {isRepresentative && (
            <span
              style={{
                position: "absolute",
                bottom: 10,
                left: 10,
                fontSize: "0.72rem",
                fontWeight: 600,
                background: "rgba(7, 34, 25, 0.78)",
                color: "#e6f4ec",
                padding: "3px 9px",
                borderRadius: 6,
              }}
            >
              Representative product image
            </span>
          )}
        </div>

        <div className="card-pad" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <span className={`pill ${isRent ? "pill-rent" : "pill-sale"}`}>
              {isRent ? <Repeat size={12} /> : <Tag size={12} />}
              {isRent ? "RENT (LoopRent)" : "BUY"}
            </span>
            <span className="pill pill-soft">{listing.status || "AVAILABLE"}</span>
          </div>

          <h1 style={{ fontSize: "1.45rem", color: "var(--forest-950)" }}>{listing.title}</h1>

          <div className="listing-price" style={{ fontSize: "1.55rem" }}>
            ₹{Number(listing.price).toLocaleString("en-IN")}
            {isRent && (
              <span style={{ fontSize: "0.9rem", fontWeight: 500, color: "var(--text-muted)" }}>
                {" "}
                / {listing.rentalDuration || "Per Semester"}
              </span>
            )}
          </div>

          <p style={{ margin: 0, color: "var(--text-main)", lineHeight: 1.55 }}>{listing.description}</p>

          <div className="listing-meta" style={{ fontSize: "0.85rem" }}>
            <span>
              <Package size={14} style={{ verticalAlign: "-2px" }} /> {listing.category}
            </span>
            <span>• Condition: {listing.condition}</span>
            <span>
              • <MapPin size={14} style={{ verticalAlign: "-2px" }} /> {listing.campus || "Main Campus"}
            </span>
          </div>

          <div style={{ fontSize: "0.86rem", color: "var(--text-muted)" }}>
            <UserCheck size={14} style={{ verticalAlign: "-2px" }} /> Listed by{" "}
            <strong>{listing.sellerName}</strong> • {listing.createdAt?.slice(0, 10)}
          </div>

          {isRent && (
            <div className="rent-box">
              <strong>LoopRent Terms:</strong>{" "}
              {listing.depositAmount ? `₹${listing.depositAmount} refundable deposit` : "No deposit required"} •{" "}
              <em>Simulated deposit handling</em>
            </div>
          )}

          {isOwner ? (
            <div className="alert alert-info" style={{ marginBottom: 0 }}>
              This is your listing. Manage buyer requests and status in <strong>My Listings</strong>.
            </div>
          ) : alreadyInterested ? (
            <div className="alert alert-success" style={{ marginBottom: 0, flexDirection: "column", gap: 4 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700 }}>
                <CheckCircle2 size={16} /> Interest Expressed ({connection?.status || "INTEREST_SENT"})
              </div>
              {connection?.unlocked && connection?.sellerContact && (
                <div style={{ fontSize: "0.84rem" }}>
                  <strong>Seller Contact:</strong> {connection.sellerContact}
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleExpressInterest} style={{ display: "grid", gap: 10, marginTop: 6 }}>
              <div className="field">
                <label>Optional Message to {listing.sellerName}</label>
                <textarea
                  rows={2}
                  className="textarea"
                  placeholder="e.g. Can I inspect and pick this up near the main library today?"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </div>
              <button
                type="submit"
                className="btn btn-lime"
                disabled={submitting || listing.status !== "AVAILABLE"}
              >
                {submitting ? "Sending Interest..." : "Express Interest"}
              </button>
            </form>
          )}
        </div>
      </div>

      {similar.length > 0 && (
        <section>
          <h2 style={{ fontSize: "1.2rem", marginBottom: 14, color: "var(--forest-950)" }}>
            Similar Products in {listing.category}
          </h2>
          <div className="grid-cards">
            {similar.map((item) => (
              <ListingCard
                key={item.id}
                listing={item}
                currentUser={currentUser}
                onViewDetails={onViewDetails}
                onExpressInterest={() => onViewDetails(item.id)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
