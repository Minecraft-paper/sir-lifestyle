import React from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export default function Toast({ notice, onClose }) {
  return (
    <div aria-live="polite" role="status"
      className="pointer-events-none fixed inset-x-0 top-[max(10px,env(safe-area-inset-top))] z-[70] flex justify-center px-3 sm:inset-x-auto sm:right-5 sm:top-[132px] sm:px-0 xl:top-[92px]">
      {notice && (
        <div key={notice.msg} className={`anim-sheet pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl px-4 py-3.5 text-sm shadow-sheet ring-1 ${notice.type === 'error' ? 'bg-[#2a1210] text-[#f6d5cf] ring-[#9b2c1f]/40' : 'bg-ink text-ivory ring-white/10'}`}>
          {notice.type === 'error'
            ? <AlertCircle className="mt-px h-[18px] w-[18px] shrink-0 text-[#f08a7a]" />
            : <CheckCircle2 className="mt-px h-[18px] w-[18px] shrink-0 text-gold" />}
          <p className="flex-1 leading-snug">{notice.msg}</p>
          <button onClick={onClose} className="-mr-1 -mt-0.5 rounded-full p-1 opacity-60 hover:opacity-100" aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
