import React from 'react';

export default function ToastStack({ toasts, onDismiss }) {
  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className="toast">
          <span>{toast.message}</span>
          {toast.undoAction && (
            <button
              type="button"
              className="toast-undo"
              onClick={() => {
                toast.undoAction();
                onDismiss(toast.id);
              }}
            >
              UNDO
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
