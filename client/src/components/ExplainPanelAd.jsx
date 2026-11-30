import AdSenseSlot from './AdSenseSlot.jsx';
import ExplainGamAd from './ExplainGamAd.jsx';
import { adsenseExplainSlot, isAdSenseExplainEnabled } from '../lib/adsense.js';
import { isGamEnabled } from '../lib/gam.js';

/** Explain overlay: GAM when configured, else AdSense (refreshes per node via refreshKey). */
export default function ExplainPanelAd({ nodeId, nodeLabel, rootTopic, sessionTopic, active }) {
  if (!active || !nodeId) return null;

  if (isGamEnabled()) {
    return (
      <ExplainGamAd
        active
        nodeId={nodeId}
        nodeLabel={nodeLabel}
        rootTopic={rootTopic}
        sessionTopic={sessionTopic}
      />
    );
  }

  if (!isAdSenseExplainEnabled()) return null;

  return (
    <AdSenseSlot
      slotId={adsenseExplainSlot()}
      refreshKey={nodeId}
      className="pt-2 pb-1"
    />
  );
}