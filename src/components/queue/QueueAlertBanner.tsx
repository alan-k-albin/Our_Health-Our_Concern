import React, { useEffect, useRef } from 'react';
import { Bell, Eye, Volume2, X } from 'lucide-react';
import { getTokensAhead } from '../../queue/priorityQueue';
import { QueueItem } from '../../types';
import { playSyntheticChime, triggerHapticFeedback } from '../../utils/audioAlert';

interface QueueAlertBannerProps {
  userTokenNumber: string;
  queue: QueueItem[];
  servedCount?: number;
  alertMode?: 'audio' | 'visual';
  department?: string;
  onDismiss?: () => void;
}

export const QueueAlertBanner: React.FC<QueueAlertBannerProps> = ({
  userTokenNumber,
  queue,
  servedCount = 0,
  alertMode = 'audio',
  department,
  onDismiss,
}) => {
  const alertedTokenRef = useRef<string | null>(null);
  const [dismissed, setDismissed] = React.useState(false);

  const tokensAhead = getTokensAhead(queue, userTokenNumber, servedCount);
  const isApproaching = tokensAhead >= 0 && tokensAhead <= 5;

  useEffect(() => {
    if (isApproaching && alertedTokenRef.current !== userTokenNumber) {
      alertedTokenRef.current = userTokenNumber;
      setDismissed(false);

      if (alertMode === 'audio') {
        playSyntheticChime();
        triggerHapticFeedback();
      }
      // For visual mode, NO audio is triggered to respect hearing-impaired & sensory preferences
    }
  }, [isApproaching, userTokenNumber, alertMode]);

  if (!isApproaching || dismissed) {
    return null;
  }

  const isNext = tokensAhead === 0;

  if (alertMode === 'visual') {
    // Ultra High-Contrast Flashing Banner for Hearing-Impaired (Zero Audio Dependency)
    return (
      <aside 
        aria-label="Queue arrival alert"
        className="relative overflow-hidden rounded-2xl bg-amber-400 text-slate-950 p-6 shadow-2xl border-4 border-slate-950 animate-pulse my-4"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-black text-amber-300 flex items-center justify-center shrink-0">
              <Eye className="w-8 h-8 animate-bounce" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-black text-amber-300 text-xs font-black uppercase tracking-wider">
                  VISUAL ALERT • HEARING-ASSIST MODE
                </span>
                <span className="text-xs font-bold text-slate-800">
                  {department ? `${department} Department` : 'Clinic'}
                </span>
              </div>
              <h3 className="text-2xl font-black tracking-tight mt-1">
                {isNext 
                  ? `NOW CALLING: TOKEN ${userTokenNumber}` 
                  : `TOKEN ${userTokenNumber} IS UP NEXT (${tokensAhead} ahead)`}
              </h3>
              <p className="text-sm font-bold text-slate-900 mt-0.5">
                {isNext 
                  ? 'Please proceed directly to Consultation Room door now.' 
                  : 'Please be near the consultation room entrance. Your turn is arriving.'}
              </p>
            </div>
          </div>
          {onDismiss && (
            <button
              onClick={() => {
                setDismissed(true);
                onDismiss?.();
              }}
              className="p-2 bg-black/20 hover:bg-black/30 rounded-xl transition-colors text-black"
              title="Acknowledge alert"
            >
              <X className="w-6 h-6" />
            </button>
          )}
        </div>
      </aside>
    );
  }

  // Standard Accessible Alert Banner (Gentle Chime + Soft Contrast)
  return (
    <aside 
      aria-label="Queue arrival alert"
      className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-700 text-white p-5 shadow-lg border border-blue-400/40 my-4"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
            {isNext ? (
              <Bell className="w-6 h-6 animate-spin text-amber-300" />
            ) : (
              <Volume2 className="w-6 h-6 text-white" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-xs font-black uppercase">
                {isNext ? 'Calling Now' : 'Queue Alert'}
              </span>
              <span className="text-xs text-blue-100 font-medium">
                {department ? `${department} Station` : 'Clinic Queue'}
              </span>
            </div>
            <h3 className="text-xl font-bold tracking-tight mt-0.5">
              {isNext 
                ? `Token ${userTokenNumber}: Please enter now` 
                : `Token ${userTokenNumber}: ${tokensAhead} patients ahead`}
            </h3>
            <p className="text-xs text-blue-100">
              {isNext 
                ? 'Your doctor or clinician is ready to receive you.' 
                : 'Please stay near the designated clinic area.'}
            </p>
          </div>
        </div>
        {onDismiss && (
          <button
            onClick={() => {
              setDismissed(true);
              onDismiss?.();
            }}
            className="p-2 bg-white/10 hover:bg-white/20 rounded-xl transition-colors text-white"
            title="Dismiss notification"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>
    </aside>
  );
};
