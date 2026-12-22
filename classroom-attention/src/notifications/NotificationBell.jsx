import React, { useState, useEffect, useRef } from "react";
import { Bell } from "lucide-react";
import NotificationItem from "./NotificationItem";
import "./Notifications.css";

export default function NotificationBell({ notifications, unreadCount, onOpen, onReadAll, onSeeAll }) {
  const [open, setOpen] = useState(false);
  const bellRef = useRef(null);

  // Fermer le panneau quand on clique ailleurs ou sur Échap
  useEffect(() => {
    if (!open) return;
    const onClickOutside = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="notif-bell" ref={bellRef}>
      <div className="notif-bell-btn" onClick={() => setOpen(!open)} title="Notifications">
        <Bell size={18} />
        {unreadCount > 0 && <span className="notif-count">{unreadCount > 99 ? "99+" : unreadCount}</span>}
      </div>

      {open && (
        <div className="notif-dropdown">
          <div className="notif-header">
            <h3>Notifications</h3>
            {unreadCount > 0 && <button className="notif-link" onClick={onReadAll}>Tout marquer comme lu</button>}
          </div>

          {notifications.length === 0 && <div className="notif-empty">Aucune notification</div>}

          {notifications.slice(0, 5).map((n) => (
            <NotificationItem key={n.id} notif={n} onClick={(x) => { setOpen(false); onOpen(x); }} />
          ))}

          {notifications.length > 5 && (
            <button className="notif-see-all" onClick={() => { setOpen(false); onSeeAll(); }}>
              Voir les anciennes
            </button>
          )}
        </div>
      )}
    </div>
  );
}