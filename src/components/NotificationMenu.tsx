import { useEffect, useRef, useState } from 'react';
import { Bell, Check, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatTimestamp } from '../constants/campus';
import {
  markNotificationRead,
  removeNotification,
  subscribeToNotifications,
} from '../services/notificationService';
import type { NotificationItem, UserProfile } from '../types';

export function NotificationMenu({ profile }: { profile: UserProfile }) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const unsub = subscribeToNotifications(profile.uid, profile.role, setItems);
    return unsub;
  }, [profile.uid, profile.role]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const unreadCount = items.filter((n) => !n.isRead).length;

  const handleOpenItem = async (item: NotificationItem) => {
    if (!item.isRead) {
      await markNotificationRead(item.id).catch(() => undefined);
    }
    setOpen(false);
    if (item.complaintDocId) {
      const prefix =
        profile.role === 'admin'
          ? '/admin/complaint/'
          : profile.role === 'maintenance'
            ? '/maintenance/complaint/'
            : '/student/complaint/';
      navigate(`${prefix}${item.complaintDocId}`);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Notifications"
        className="relative h-9 px-3 flex items-center gap-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Bell className="w-4 h-4 text-slate-600" />
        <span className="hidden sm:inline">Alerts</span>
        {unreadCount > 0 && (
          <span className="font-mono tabular-nums text-[11px] font-semibold text-white bg-slate-900 rounded px-1.5 py-0.5 leading-none">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Notifications</h3>
            <span className="text-xs text-slate-500 tabular-nums">{unreadCount} unread</span>
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {items.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-500">
                No notifications yet. Updates about assignments and repairs appear here.
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className={`px-4 py-3 transition-colors ${item.isRead ? 'bg-white' : 'bg-slate-50'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void handleOpenItem(item)}
                      className="text-left flex-1 cursor-pointer"
                    >
                      <p className={`text-xs ${item.isRead ? 'font-medium text-slate-700' : 'font-semibold text-slate-900'}`}>
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{item.message}</p>
                      <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                        {formatTimestamp(item.createdAt)}
                      </p>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      {!item.isRead && (
                        <button
                          type="button"
                          onClick={() => void markNotificationRead(item.id)}
                          aria-label="Mark as read"
                          className="p-1 text-slate-400 hover:text-slate-900 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void removeNotification(item.id)}
                        aria-label="Delete notification"
                        className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
