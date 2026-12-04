import React from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  title: string;
  description?: string;
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="การแจ้งเตือนระบบ"
      className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
    >
      {toasts.map((toast) => {
        const styleMap = {
          success: {
            border: 'border-emerald-500/35',
            iconColor: 'text-emerald-400',
            Icon: CheckCircle2,
          },
          info: {
            border: 'border-sky-500/35',
            iconColor: 'text-sky-400',
            Icon: Info,
          },
          warning: {
            border: 'border-amber-500/35',
            iconColor: 'text-amber-400',
            Icon: AlertTriangle,
          },
          error: {
            border: 'border-rose-500/35',
            iconColor: 'text-rose-400',
            Icon: AlertCircle,
          },
        }[toast.type];

        const { Icon, border, iconColor } = styleMap;

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto bg-[#0d1424]/95 backdrop-blur-md border ${border} rounded-xl p-3.5 shadow-2xl flex items-start gap-3 transition-all`}
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />
            <div className="flex-1 min-w-0 space-y-0.5">
              <p className="text-xs font-semibold text-white leading-snug">{toast.title}</p>
              {toast.description && (
                <p className="text-[11px] text-gray-400 leading-relaxed break-words">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="ปิดการแจ้งเตือน"
              className="text-gray-500 hover:text-white p-0.5 rounded transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
