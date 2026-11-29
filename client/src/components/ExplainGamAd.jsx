import { useEffect } from 'react';
import {
  GAM_EXPLAIN_SLOT_DIV_ID,
  destroyExplainGamSlot,
  isGamEnabled,
  refreshExplainGamAd,
  resetExplainGamAdSession,
} from '../lib/gam.js';

/**
 * Bottom-of-explain GAM slot. Loads a new impression when the user opens another node's explanation.
 */
export default function ExplainGamAd({ nodeId, nodeLabel, rootTopic = '', sessionTopic = '', active }) {
  useEffect(() => {
    if (!isGamEnabled()) return undefined;
    if (!active || !nodeId || !nodeLabel) return undefined;

    refreshExplainGamAd({
      nodeId,
      nodeLabel,
      rootTopic,
      sessionTopic,
    });
  }, [active, nodeId, nodeLabel, rootTopic, sessionTopic]);

  useEffect(() => {
    if (!isGamEnabled()) return undefined;
    return () => {
      destroyExplainGamSlot();
      resetExplainGamAdSession();
    };
  }, []);

  if (!isGamEnabled()) return null;

  return (
    <aside
      className="pt-4 mt-2 border-t border-white/10"
      aria-label="Advertisement"
    >
      <p className="text-[10px] uppercase tracking-widest text-white/25 mb-2 text-center">
        Advertisement
      </p>
      <div
        id={GAM_EXPLAIN_SLOT_DIV_ID}
        className="min-h-[50px] flex items-center justify-center w-full overflow-hidden rounded-lg bg-white/[0.03]"
      />
    </aside>
  );
}