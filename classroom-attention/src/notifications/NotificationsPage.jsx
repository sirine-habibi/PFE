import React from "react";
import NotificationItem from "./NotificationItem";
import "./Notifications.css";

const dayLabel = (iso) => {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Aujourd'hui";
  if (d.toDateString() === yesterday.toDateString()) return "Hier";
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
};

export default function NotificationsPage({ notifications, searchTerm = "", onOpen, onReadAll }) {
  const q = searchTerm.toLowerCase();
  const groups = notifications
    .filter((n) => `${n.titre} ${n.message}`.toLowerCase().includes(q))
    .reduce((acc, n) => {
      const label = dayLabel(n.date);
      acc[label] = acc[label] || [];
      acc[label].push(n);
      return acc;
    }, {});

  return (
    <div className="notif-page">
      <div className="notif-header">
        <h2>Toutes les notifications</h2>
        <button className="notif-link" onClick={onReadAll}>Tout marquer comme lu</button>
      </div>

      {Object.keys(groups).length === 0 && <div className="notif-empty">Aucune notification</div>}

      {Object.entries(groups).map(([label, list]) => (
        <section key={label}>
          <h4>{label}</h4>
          {list.map((n) => <NotificationItem key={n.id} notif={n} onClick={onOpen} />)}
        </section>
      ))}
    </div>
  );
}
