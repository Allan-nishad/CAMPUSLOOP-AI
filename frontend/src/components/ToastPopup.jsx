import { CheckCircle2, ArrowRight, X } from "lucide-react";

export default function ToastPopup({ toast, onClose, onNavigate }) {
  if (!toast) return null;

  return (
    <div className="toast-popup" role="status" aria-live="polite">
      <CheckCircle2 size={20} color="var(--lime-400)" style={{ flexShrink: 0, marginTop: 2 }} />
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 700, fontSize: "0.94rem", marginBottom: 4 }}>{toast.title}</div>
        <div style={{ fontSize: "0.82rem", color: "#d7e7df", lineHeight: 1.4 }}>{toast.message}</div>
        {toast.actionLabel && toast.actionPage && (
          <button
            type="button"
            className="btn btn-lime"
            style={{ marginTop: 10, padding: "6px 11px", fontSize: "0.78rem" }}
            onClick={() => {
              onNavigate(toast.actionPage);
              onClose();
            }}
          >
            {toast.actionLabel} <ArrowRight size={13} />
          </button>
        )}
      </div>
      <button
        type="button"
        aria-label="Close notification"
        onClick={onClose}
        style={{
          background: "transparent",
          border: "none",
          color: "#b7d3c6",
          cursor: "pointer",
          padding: 2,
        }}
      >
        <X size={16} />
      </button>
    </div>
  );
}
