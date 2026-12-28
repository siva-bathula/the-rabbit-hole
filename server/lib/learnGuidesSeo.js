/** Home URL query for “explore on map” from a learn guide (safe inside double-quoted href). */
export function buildLearnExploreHref(topic) {
  const q = encodeURIComponent(String(topic ?? '').trim()).replace(/'/g, '%27');
  return `/?topic=${q}`;
}

/** Flagship guides — shown first on /learn/ and on the home screen (keep client data in sync). */
export const LEARN_FLAGSHIP_GUIDES = [
  { href: '/learn/how-llms-work.html', label: 'How LLMs (like ChatGPT) generate text' },
  { href: '/learn/how-vaccines-train-immunity.html', label: 'How vaccines train your immune system' },
  { href: '/learn/inflation-explained.html', label: 'Inflation: why prices rise and what RBI/Fed do' },
  { href: '/learn/quantum-computing-in-plain-english.html', label: 'Quantum computing in plain English' },
  {
    href: '/learn/how-misinformation-spreads-online.html',
    label: 'How misinformation spreads online',
  },
];

/** Canonical learn guide list (matches client/public/learn/). */
export const LEARN_GUIDES = [
  { href: '/learn/how-vaccines-train-immunity.html', label: 'How vaccines train your immune system' },
  { href: '/learn/how-the-stock-market-works.html', label: 'How the stock market actually works (beginner)' },
  { href: '/learn/how-credit-scores-work.html', label: 'How credit scores work' },
  { href: '/learn/inflation-explained.html', label: 'Inflation: why prices rise and what RBI/Fed do' },
  { href: '/learn/how-solar-panels-work.html', label: 'How solar panels turn sunlight into electricity' },
  { href: '/learn/nuclear-energy-explained.html', label: 'Nuclear energy: how it works and why people argue about it' },
  { href: '/learn/how-llms-work.html', label: 'How LLMs (like ChatGPT) generate text' },
  { href: '/learn/quantum-computing-in-plain-english.html', label: 'Quantum computing in plain English' },
  { href: '/learn/how-sleep-affects-memory-and-learning.html', label: 'How sleep affects memory and learning' },
  { href: '/learn/what-blockchain-is-beyond-cryptocurrency.html', label: 'What blockchain is (beyond cryptocurrency)' },
  { href: '/learn/how-weather-forecasts-are-made.html', label: 'How weather forecasts are made' },
  { href: '/learn/how-electric-vehicles-work.html', label: 'How electric vehicles work' },
  { href: '/learn/indias-upi-how-instant-payments-work.html', label: "India's UPI: how instant payments work" },
  { href: '/learn/how-misinformation-spreads-online.html', label: 'How misinformation spreads online' },
  {
    href: '/learn/investment-options-for-indians.html',
    label: 'Investment Options for Indians',
    exploreTopic: 'Investment Options for Indians',
    exploreHref: '/?lucky=1',
  },
];