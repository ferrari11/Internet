import { AlertTriangle, X } from 'lucide-react';

export interface SheetConfirmRequest {
  title: string;
  description: string;
  details?: string[];
  confirmLabel?: string;
  tone?: 'primary' | 'danger';
  onConfirm: () => Promise<void> | void;
}

interface SheetConfirmDialogProps {
  request: SheetConfirmRequest | null;
  busy?: boolean;
  onCancel: () => void;
  onProceed: () => void;
}

/**
 * Explicit user confirmation dialog shown before any mutating/overwriting Google Sheets operation.
 */
export function SheetConfirmDialog({
  request,
  busy = false,
  onCancel,
  onProceed,
}: SheetConfirmDialogProps) {
  if (!request) return null;

  const isDanger = request.tone === 'danger';

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="sheet-confirm-title"
      aria-describedby="sheet-confirm-desc"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#001D3D]/65 backdrop-blur-xs"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                isDanger ? 'bg-red-50 text-red-600' : 'bg-[#F5F9FC] text-[#0066B3]'
              }`}
            >
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </span>
            <h3 id="sheet-confirm-title" className="text-base font-bold text-[#003B71]">
              {request.title}
            </h3>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Đóng hộp thoại xác nhận"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-3">
          <p id="sheet-confirm-desc" className="text-sm text-slate-700 leading-relaxed">
            {request.description}
          </p>

          {request.details && request.details.length > 0 && (
            <ul className="rounded-xl bg-[#F5F9FC] border border-slate-200 px-3.5 py-2.5 space-y-1.5 text-xs text-slate-700">
              {request.details.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-[#0066B3] font-bold">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer disabled:opacity-60"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onProceed}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold text-white rounded-lg cursor-pointer disabled:opacity-60 ${
              isDanger
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-[#0066B3] hover:bg-[#003B71]'
            }`}
          >
            {busy ? 'Đang thực hiện...' : request.confirmLabel || 'Xác nhận cập nhật'}
          </button>
        </div>
      </div>
    </div>
  );
}
