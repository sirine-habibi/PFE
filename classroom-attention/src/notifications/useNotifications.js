import { useState, useEffect, useCallback } from "react";

const PREFIX = "notifications_";

// Déconnexion sans perdre les historiques
export const logoutKeepNotifications = () => {
  const saved = Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIX))
    .map((k) => [k, localStorage.getItem(k)]);
  localStorage.clear();
  saved.forEach(([k, v]) => localStorage.setItem(k, v));
};

export default function useNotifications(userKey) {
  const key = PREFIX + userKey;

  const [notifications, setNotifications] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) || [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(notifications));
  }, [key, notifications]);

  const addNotification = useCallback((notif) => {
    setNotifications((prev) =>
      [
        { ...notif, id: `${Date.now()}-${Math.random()}`, date: new Date().toISOString(), lu: false },
        ...prev,
      ].slice(0, 200)
    );
  }, []);

  const markAsRead = (id) =>
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, lu: true } : n)));

  const markAllAsRead = () =>
    setNotifications((prev) => prev.map((n) => ({ ...n, lu: true })));

  const unreadCount = notifications.filter((n) => !n.lu).length;

  return { notifications, unreadCount, addNotification, markAsRead, markAllAsRead };
}
