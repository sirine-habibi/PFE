import React from "react";
import { AlertTriangle, Cpu, MessageSquare } from "lucide-react";
import "./Notifications.css";

const icons = { reclamation: MessageSquare, escalade: AlertTriangle, device: Cpu };

const timeAgo = (iso) => {
  const min = Math.floor((Date.now() - new Date(iso)) / 60000);
  if (min < 1) return "À l'instant";
  if (min < 60) return `Il y a ${min} min`;
  if (min < 1440) return `Il y a ${Math.floor(min / 60)} h`;
  return new Date(iso).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" });
};

export default function NotificationItem({ notif, onClick }) {
  const Icon = icons[notif.type] || AlertTriangle;
  return (
    <div className={`notif-item ${notif.lu ? "" : "unread"}`} onClick={() => onClick(notif)}>
      <Icon size={18} />
      <div className="notif-content">
        <strong>{notif.titre}</strong>
        <p>{notif.message}</p>
        <small>{timeAgo(notif.date)}</small>
      </div>
      {!notif.lu && <span className="unread-dot" />}
    </div>
  );
}
