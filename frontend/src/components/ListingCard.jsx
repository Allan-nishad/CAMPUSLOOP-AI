import { CheckCircle2, MapPin, Package, Repeat, Sparkles, Tag, UserCheck } from "lucide-react";
import { resolveProductImage } from "../utils/productImage";

export default function ListingCard({
  listing,
  currentUser,
  onExpressInterest,
  onViewDetails,
  connectingId,
  alreadyInterested = false,
}) {
  const isOwner = listing.sellerId === currentUser.userId;
  const isRent = listing.listingType === "RENT";
  const { src, fallbackSrc, isRepresentative } = resolveProductImage(listing);

  return (
    <article className="card">
      <div
        className="listing-img-wrap"
        style={{ cursor: onViewDetails ? "pointer" : "default" }}
        onClick={() => onViewDetails && onViewDetails(listing.id)}
      >
        <img
          src={src}
          alt={listing.title}
          loading="lazy"
          className="listing-img"
          onError={(e) => {
            if (e.currentTarget.src !== window.location.origin + fallbackSrc) {
              e.currentTarget.src = fallbackSrc;
            }
          }}
        />
        <div className="listing-badges">
          <span className={`pill ${isRent ? "pill-rent" : "pill-sale"}`}>
            {isRent ? <Repeat size={12} /> : <Tag size={12} />}
            {isRent ? "RENT (LoopRent)" : "BUY"}
          </span>
          <span className="pill pill-soft">{listing.status || "AVAILABLE"}</span>
        </div>
        {isRepresentative && (
          <span
            style={{
              position: "absolute",
              bottom: 8,
              right: 8,
              fontSize: "0.66rem",
              fontWeight: 600,
              background: "rgba(7, 34, 25, 0.72)",
              color: "#e6f4ec",
              padding: "2px 7px",
              borderRadius: 6,
            }}
          >
            Representative image
          </span>
        )}
      </div>

      <div className="listing-body">
        <h3
          style={{
            fontSize: "1rem",
            lineHeight: 1.35,
            cursor: onViewDetails ? "pointer" : "default",
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
          onClick={() => onViewDetails && onViewDetails(listing.id)}
        >
          {listing.title}
        </h3>

        <div className="listing-price">
          ₹{Number(listing.price).toLocaleString("en-IN")}
          {isRent && (
            <span style={{ fontSize: "0.78rem", fontWeight: 500, color: "var(--text-muted)" }}>
              {" "}
              / {listing.rentalDuration || "Per Semester"}
            </span>
          )}
        </div>

        <p
          style={{
            margin: 0,
            fontSize: "0.84rem",
            color: "var(--text-muted)",
            lineHeight: 1.45,
            flex: 1,
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {listing.description}
        </p>

        <div className="listing-meta">
          <span>
            <Package size={12} style={{ verticalAlign: "-2px" }} /> {listing.category}
          </span>
          <span>• {listing.condition}</span>
          <span>
            • <MapPin size={12} style={{ verticalAlign: "-2px" }} /> {listing.campus || "Main Campus"}
          </span>
        </div>

        {(listing.loopKit || listing.semesterSwitch) && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {listing.loopKit && (
              <span className="pill pill-success">
                <Sparkles size={11} /> LoopKit Bundle
              </span>
            )}
            {listing.semesterSwitch && (
              <span className="pill pill-warn">Semester Switch</span>
            )}
          </div>
        )}

        {isRent && (
          <div className="rent-box">
            <strong>LoopRent Terms:</strong>{" "}
            {listing.depositAmount
              ? `₹${listing.depositAmount} refundable deposit`
              : "No deposit required"}{" "}
            • <em>Simulated deposit handling</em>
          </div>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            paddingTop: 8,
            borderTop: "1px solid var(--border)",
            marginTop: 4,
            gap: 8,
          }}
        >
          <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
            <UserCheck size={13} style={{ verticalAlign: "-2px" }} /> {listing.sellerName || "Student"}
          </span>

          <div style={{ display: "flex", gap: 6 }}>
            {onViewDetails && (
              <button
                type="button"
                className="btn btn-outline"
                style={{ padding: "6px 10px", fontSize: "0.78rem" }}
                onClick={() => onViewDetails(listing.id)}
              >
                Details
              </button>
            )}
            {isOwner ? (
              <span className="pill pill-soft">Your Listing</span>
            ) : alreadyInterested ? (
              <span className="pill pill-success">
                <CheckCircle2 size={12} /> Interest Expressed
              </span>
            ) : (
              <button
                type="button"
                className="btn btn-forest"
                style={{ padding: "7px 12px", fontSize: "0.8rem" }}
                disabled={connectingId === listing.id || listing.status !== "AVAILABLE"}
                onClick={() => onExpressInterest(listing)}
              >
                {connectingId === listing.id ? "Sending..." : "Express Interest"}
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
