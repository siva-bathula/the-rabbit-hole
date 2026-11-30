import AdSenseSlot from './AdSenseSlot.jsx';
import { adsenseHomeSlot, isAdSenseHomeEnabled } from '../lib/adsense.js';

export default function HomeFooterAd() {
  if (!isAdSenseHomeEnabled()) return null;

  return (
    <AdSenseSlot
      slotId={adsenseHomeSlot()}
      refreshKey="home"
      className="w-full max-w-xl mx-auto px-4 pb-2"
    />
  );
}