/**
 * Builds client/src/data/popularTopics.json (1000 unique popular search topics).
 * Run from repo root: node server/scripts/buildPopularTopicsJson.js
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..', '..');

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function loadFeaturedCatalogTopics() {
  const csvPath = path.join(ROOT, 'server/data/featured-topics-2026.csv');
  const text = fs.readFileSync(csvPath, 'utf8');
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const header = parseCsvLine(lines[0]);
  const topicIdx = header.indexOf('topic');
  const titleIdx = header.indexOf('title');
  const topics = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const topic = cols[topicIdx]?.trim();
    const title = cols[titleIdx]?.trim();
    if (topic) topics.push(topic);
    if (title && title !== topic) topics.push(title);
  }
  return topics;
}

const LEGACY_STATIC = [
  'Macroeconomics', 'Quantum Mechanics', 'Artificial Intelligence', 'Machine Learning',
  'Evolutionary Biology', 'Philosophy of Mind', 'Climate Change', 'Cryptography',
  'Jazz Music', 'Behavioral Economics', 'Black Holes', 'The Human Genome',
  'Nuclear Fusion', 'Ancient Indian Philosophy', 'Game Theory', 'The Internet Protocol',
  'Renaissance Art', 'Stoicism', 'Neuroscience of Memory', 'The Stock Market',
  'Blockchain Technology', 'The French Revolution', 'Linguistics', 'Vedic Mathematics',
  'The Solar System', 'Geopolitics', 'Classical Mythology', 'Supply Chain Economics',
];

const RECENT_EXTRA = [
  'How do large language models generate text',
  'What is retrieval-augmented generation',
  'How does RLHF shape chatbot behavior',
  'What are AI agents with tool use',
  'How does diffusion generate images',
  'What is a mixture-of-experts model',
  'How do vector databases power semantic search',
  'How does AlphaFold predict protein structure',
  'What is CRISPR base editing',
  'How do GLP-1 drugs reduce appetite',
  'What is long COVID',
  'How do solid-state batteries work',
  'What is green hydrogen production',
  'How does direct air capture remove CO2',
  'What are climate tipping points',
  'How does JWST observe early galaxies',
  'What did Artemis aim for on the Moon',
  'How do reusable rockets lower launch cost',
  'What is Starlink low-Earth orbit internet',
  'How does UPI work in India',
  'What is India digital public infrastructure',
  'How does CHIPS Act support US fabs',
  'What is EU AI Act risk classification',
  'How does post-quantum cryptography work',
  'What is Bitcoin halving',
  'How did Ethereum move to proof of stake',
  'What is India digital rupee pilot',
  'How does remote work change cities',
  'What is creator economy monetization',
  'How do heat pumps replace gas heat',
  'What is grid-scale battery storage',
  'How does autonomous driving use sensors',
  'What is mRNA vaccine technology',
  'How do CAR-T cells treat cancer',
  'What is brain-computer interface research',
  'How does nuclear fusion ignition work',
  'What is SpaceX Starship',
  'How does misinformation spread online',
  'What is deepfake detection',
  'How do passkeys replace passwords',
  'What is Kubernetes for containers',
  'How does Rust improve memory safety',
  'What is WebAssembly on the server',
  'How do perovskite solar cells work',
  'What is sustainable aviation fuel',
  'How does enhanced geothermal work',
  'What is loss and damage climate funding',
  'How does WHO prepare for pandemics',
  'What is antimicrobial resistance',
  'How does wastewater surveillance track viruses',
  'How does quantum computing use qubits',
  'What is constitutional AI',
  'How do multimodal models fuse vision and text',
  'What is synthetic biology',
  'How does lab-grown meat get made',
  'What is vertical farming economics',
  'How do e-bikes change commuting',
  'What is congestion pricing',
  'How does inflation targeting by central banks work',
  'What caused the 2023 US regional bank stress',
  'How does yield curve inversion predict recessions',
  'What is BRICS expansion',
  'How does Ukraine war affect energy prices',
  'What is semiconductor export controls geopolitics',
  'How does Taiwan Strait affect chip supply',
  'What is Arctic shipping route opening',
  'How does El Nino shift monsoons',
  'What is glacial lake outburst flood risk in Himalayas',
  'How does air pollution affect cognition',
  'What is epigenetic clock biological age',
  'How do senolytics target aging',
  'What is microbiome gut-brain axis',
  'How does continuous glucose monitoring work',
  'What is telemedicine after pandemic',
  'How do AI tools assist radiology',
  'What is spatial computing headsets',
  'How does neural radiance field rendering work',
  'What is robotaxi safety debate',
  'How do humanoid robots balance',
  'What is metal 3D printing for rockets',
  'How does graphene get used commercially',
  'What is circular economy for electronics',
  'How does right to repair matter',
  'What is PFAS contamination cleanup',
  'How do marine heatwaves kill coral',
  'What is biodiversity offset market',
  'How does CITES protect endangered species',
  'What is One Health for outbreaks',
  'How does NEP 2020 change Indian education',
  'What is Ayushman Bharat coverage',
  'How does GST work in India',
  'What is RBI repo rate transmission',
  'How does Bengaluru startup ecosystem work',
  'What is Chandrayaan lunar exploration',
  'How does ISRO keep launches affordable',
];

const MODERN_EXTRA = [
  'How did germ theory change medicine',
  'What did Darwin explain about evolution',
  'How did Mendel discover inheritance',
  'What did Einstein relativity predict',
  'How did quantum mechanics develop',
  'What did DNA double helix enable',
  'How did Green Revolution raise yields',
  'What did penicillin do for infections',
  'How was smallpox eradicated',
  'What did human genome project deliver',
  'How did PCR transform biology',
  'How did steam power industrialize Britain',
  'What did Bessemer process do for steel',
  'How did assembly lines scale manufacturing',
  'What did electrification change at home',
  'How did telegraph and telephone shrink distance',
  'What did radio and TV broadcast culture',
  'How did transistor enable modern electronics',
  'What did Moore law predict for chips',
  'How did ARPANET become internet',
  'What did World Wide Web change',
  'How did personal computers spread',
  'What did smartphones merge together',
  'How did cloud computing change startups',
  'What did open source Linux achieve',
  'How did relational databases structure business',
  'What did nuclear power promise and risk',
  'How did Chernobyl change nuclear policy',
  'What did lithium-ion battery enable',
  'How did jet engines enable mass flight',
  'What did container shipping do to trade',
  'How did railroads transform continents',
  'What did Bretton Woods monetary system do',
  'How did 2008 crisis spread through finance',
  'What did quantitative easing do after 2008',
  'How did Cold War drive space race',
  'What did Apollo program achieve',
  'How did GPS become civilian tool',
  'What did 1991 India reforms change',
  'How did IT services exports grow in India',
  'What did Green Revolution do in Punjab',
  'How did plate tectonics explain quakes',
  'What did Big Bang evidence look like',
  'How were gravitational waves detected',
  'What did Higgs boson complete',
  'How did lasers enable modern optics',
  'What did germline cancer theory explain',
  'How did antiretroviral therapy treat HIV',
  'What did cognitive behavioral therapy prove',
  'How did deep learning AlexNet change vision',
  'What did AlphaGo show about AI',
  'How did randomized trials change aid policy',
  'What did behavioral economics biases show',
  'How did ozone hole lead Montreal Protocol',
  'What did Clean Air Act improve',
  'How did fracking change US oil output',
  'What did euro currency union trade off',
  'How did decolonization draw African borders',
  'What did printing press change society',
  'How did scientific revolution challenge authority',
  'What did French Revolution spread',
  'How did atomic bomb change war ethics',
  'What did nonproliferation treaty seek',
  'How did ultrasound and MRI transform diagnosis',
  'What did IVF change for families',
  'How did birth control pill reshape society',
  'What did statins do for heart disease',
  'How did insulin discovery help diabetics',
  'What did polio vaccines achieve globally',
  'How did anesthesia and antiseptics enable surgery',
  'What did X-rays reveal in medicine',
  'How did radioactivity discovery alter physics',
  'What did Marie Curie pioneer',
];

const CLASSIC_EXTRA = [
  'Philosophy of mind and consciousness',
  'Ethics of artificial intelligence',
  'Epistemology and justified belief',
  'Political philosophy and legitimacy',
  'Logic and formal reasoning',
  'Metaphysics and what exists',
  'Philosophy of science',
  'Bioethics dilemmas',
  'Environmental ethics',
  'Free will vs determinism',
  'Stoicism for modern life',
  'Utilitarianism greatest good',
  'Virtue ethics today',
  'Buddhist philosophy of suffering',
  'Confucian ethics in society',
  'Vedanta non-duality basics',
  'Sociology of religion',
  'Anthropology of ritual',
  'Linguistics universal grammar debate',
  'Classical mechanics intuition',
  'Thermodynamics and entropy',
  'Electromagnetism Maxwell story',
  'Organic chemistry carbon chains',
  'Cell biology organelles',
  'Ecology food webs',
  'Immunology adaptive vs innate',
  'Neuroscience synapses learning',
  'Cognitive psychology memory biases',
  'Developmental psychology attachment',
  'Social psychology conformity',
  'Economics supply and demand',
  'International trade comparative advantage',
  'Finance time value of money',
  'Constitutional law basics',
  'Criminal law mens rea',
  'Architecture load and form',
  'Civil engineering bridges',
  'Geology rock cycle',
  'Oceanography thermohaline circulation',
  'Astronomy habitable zones',
  'Calculus invention problem',
  'Linear algebra why matrices',
  'Probability Bayes rule',
  'Statistics regression pitfalls',
  'Graph theory networks',
  'Cryptography keys and hashes',
  'Algorithms complexity classes',
  'Operating systems scheduling',
  'Music theory harmony',
  'Film editing montage',
  'Art history perspective',
  'Nutrition macros evidence',
  'Public health epidemiology R0',
  'Archaeology radiocarbon dating',
  'Mythology hero journey pattern',
];

const DISCIPLINES = [
  'particle physics', 'immunology', 'macroeconomics', 'urban sociology', 'cognitive neuroscience',
  'materials science', 'robotics', 'cybersecurity', 'bioinformatics', 'nanotechnology',
  'astrophysics', 'political economy', 'medicinal chemistry', 'science communication',
  'renewable energy', 'public health', 'international law', 'game theory', 'cognitive science',
  'data science', 'genomics', 'neuroengineering', 'climate modeling', 'agricultural science',
  'development policy', 'financial regulation', 'human-computer interaction', 'ethics of technology',
];

const MODERN_EVENTS = [
  'since 1850', 'after World War II', 'during the Cold War', 'in the dot-com era',
  'after the human genome', 'in the renewable transition', 'since the smartphone',
];

const RECENT_ANGLES = [
  'headlines in 2026', 'open debates today', 'industry shift now', 'after 2020 changes',
  'AI-assisted work in', 'policy fights over',
];

function dedupe(arr) {
  return [...new Set(arr)];
}

const recent = [];
const modern = [];
const classic = [];

const push = (tier, item) => {
  const s = String(item).trim();
  if (!s) return;
  (tier === 'r' ? recent : tier === 'm' ? modern : classic).push(s);
};

for (const t of loadFeaturedCatalogTopics()) push('r', t);
for (const t of LEGACY_STATIC) push('m', t);
for (const t of RECENT_EXTRA) push('r', t);
for (const t of MODERN_EXTRA) push('m', t);
for (const t of CLASSIC_EXTRA) push('c', t);

for (const d of DISCIPLINES) {
  for (const a of RECENT_ANGLES) push('r', `${d}: ${a}`);
  for (const e of MODERN_EVENTS) push('m', `Major ${d} advances ${e}`);
}

let RECENT_U = dedupe(recent);
let MODERN_U = dedupe(modern);
let CLASSIC_U = dedupe(classic);

let allOrdered = dedupe([...RECENT_U, ...MODERN_U, ...CLASSIC_U]);

for (let guard = 1; allOrdered.length < 1000 && guard < 12_000; guard += 1) {
  const d = DISCIPLINES[guard % DISCIPLINES.length];
  RECENT_U = dedupe([
    ...RECENT_U,
    `How ${d} shapes society in the 2020s — question ${guard}`,
  ]);
  allOrdered = dedupe([...RECENT_U, ...MODERN_U, ...CLASSIC_U]);
}

allOrdered = allOrdered.slice(0, 1000);

const out = {
  recent: RECENT_U,
  modern: MODERN_U,
  classic: CLASSIC_U,
  all: allOrdered,
};

const dest = path.join(ROOT, 'client/src/data/popularTopics.json');
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, JSON.stringify(out));
console.log('[popular-topics]', {
  recent: out.recent.length,
  modern: out.modern.length,
  classic: out.classic.length,
  all: out.all.length,
});