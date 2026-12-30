'use strict';
/* Data, names, geometry and saved games. Nothing here touches the page. */
const trim = n => String(+n.toPrecision(n < 100 ? 2 : 3));
const weight = g => g < 1e-3 ? `${trim(g * 1e6)} µg` : g < 1 ? `${trim(g * 1000)} mg` : g < 1000 ? `${trim(g)} g` : g < 1e6 ? `${trim(g / 1000)} kg` : `${trim(g / 1e6)} t`;
const years = y => y < .16 ? `${Math.round(y * 365)} days` : y < 2 ? `${Math.round(y * 12)} months` : `${Math.round(y)} years`;
const days = d => `${Math.round(d)} days`;
const count = n => trim(n);
const W = { k: 3, f: weight, low: 'light', high: 'heavy', ticks: [[1e-6, '1 µg'], [1e-3, '1 mg'], [1, '1 g'], [100, '100 g'], [1e4, '10 kg'], [1e6, '1 t'], [1e8, '100 t']] };
const A = { k: 4, f: years, ticks: [[.1, '0.1 yr'], [.3, '0.3'], [1, '1'], [3, '3'], [10, '10'], [30, '30'], [100, '100'], [300, '300']] };
const LACK = { 3: 'weight', 4: 'age', 5: 'pregnancy length', 6: 'count of young' };
const DECKS = [
  { id: 'all', name: 'Every kind of animal', axes: 'Weight against record age', icon: 'elephant', corners: ['tiny, lives for ages','huge, lives for ages','tiny, dies young','huge, dies young'], head: 'Name five animals. Fence the most land.', what: 'animal', cls: null, x: W, y: { ...A, title: 'Oldest age on record' }, xt: 'Weight',
    say: a => `${weight(a[3])}, record age ${years(a[4])}`, short: 'weight × record age', no: '' },
  { id: 'pregnancy', name: 'Mammals and their pregnancies', axes: 'Weight against length of pregnancy', icon: 'roo', corners: ['tiny, long pregnancy','huge, long pregnancy','tiny, quick birth','huge, quick birth'], head: 'Five mammals. Weight against pregnancy.', what: 'mammal', cls: 'Maa', x: W, xt: 'Weight',
    y: { k: 5, f: days, title: 'Length of pregnancy', ticks: [[10, '10 days'], [30, '30'], [100, '100'], [300, '300']] },
    say: a => `${weight(a[3])}, pregnant for ${days(a[5])}`, short: 'mammals, weight × pregnancy', no: 'Mammals only today.' },
  { id: 'birds', name: 'Every bird', axes: 'Weight against record age', icon: 'raptor', corners: ['tiny, lives for ages','huge, lives for ages','tiny, dies young','huge, dies young'], head: 'Name five birds. Fence the most land.', what: 'bird', cls: 'Avs', x: W, y: { ...A, title: 'Oldest age on record' }, xt: 'Weight',
    say: a => `${weight(a[3])}, record age ${years(a[4])}`, short: 'birds, weight × record age', no: 'Birds only today.' },
  { id: 'litters', name: 'Mammals and their litters', axes: 'Litter size against record age', icon: 'rabbit', corners: ['one baby, long life','big litter, long life','one baby, short life','big litter, short life'], head: 'Five mammals. Litter size against age.', what: 'mammal', cls: 'Maa', xt: 'Young per litter',
    x: { k: 6, f: count, ticks: [[1, '1'], [2, '2'], [4, '4'], [8, '8'], [16, '16']] }, y: { ...A, title: 'Oldest age on record' },
    say: a => `${count(a[6])} per litter, record age ${years(a[4])}`, short: 'mammals, litter × record age', no: 'Mammals only today.' },
  { id: 'eggs', name: 'Birds and their eggs', axes: 'Weight against eggs in a clutch', icon: 'duck', corners: ['tiny, many eggs','huge, many eggs','tiny, one egg','huge, one egg'], head: 'Five birds. Weight against eggs laid.', what: 'bird', cls: 'Avs', x: W, xt: 'Weight',
    y: { k: 6, f: count, title: 'Eggs in a clutch', ticks: [[1, '1'], [2, '2'], [4, '4'], [8, '8'], [16, '16']] },
    say: a => `${weight(a[3])}, ${count(a[6])} eggs at a time`, short: 'birds, weight × clutch', no: 'Birds only today.' },
];


const NICK = {
  'Canis familiaris': 'dog', 'Felis catus': 'cat,house cat', 'Bos taurus': 'cow,bull,cattle', 'Equus caballus': 'pony,stallion', 'Homo sapiens': 'person,man,woman,people,me',
  'Sus scrofa': 'pig,wild boar,boar', 'Ovis aries': 'sheep', 'Capra hircus': 'goat', 'Gallus gallus': 'chicken,hen,rooster', 'Mus musculus': 'mouse', 'Rattus norvegicus': 'brown rat,rat',
  'Loxodonta africana': 'elephant,african elephant', 'Elephas maximus': 'indian elephant,asian elephant', 'Oryctolagus cuniculus': 'rabbit,bunny', 'Ursus arctos': 'bear,grizzly bear,grizzly',
  'Orcinus orca': 'orca', 'Tursiops truncatus': 'dolphin', 'Hippopotamus amphibius': 'hippo', 'Ceratotherium simum': 'rhino,rhinoceros,white rhino', 'Diceros bicornis': 'black rhino',
  'Equus quagga': 'zebra', 'Pan troglodytes': 'chimp,chimpanzee', 'Gorilla gorilla': 'gorilla', 'Pongo pygmaeus': 'orangutan,orang utan', 'Canis lupus': 'wolf',
  'Vulpes vulpes': 'fox', 'Camelus dromedarius': 'camel', 'Phascolarctos cinereus': 'koala', 'Ailuropoda melanoleuca': 'panda,giant panda', 'Macropus rufus': 'kangaroo', 'Erinaceus europaeus': 'hedgehog',
  'Struthio camelus': 'ostrich', 'Aptenodytes patagonicus': 'penguin', 'Phoenicopterus roseus': 'flamingo', 'Haliaeetus leucocephalus': 'eagle', 'Columba livia': 'pigeon', 'Anas platyrhynchos': 'duck',
  'Psittacus erithacus': 'parrot', 'Cygnus olor': 'swan', 'Carcharodon carcharias': 'shark', 'Aldabrachelys gigantea': 'giant tortoise,tortoise', 'Chelonia mydas': 'sea turtle',
  'Thunnus thynnus': 'bluefin tuna,atlantic bluefin tuna,tuna', 'Crocodylus niloticus': 'crocodile', 'Alligator mississippiensis': 'alligator', 'Panthera onca': 'jaguar', 'Mesocricetus auratus': 'hamster',
  'Cavia porcellus': 'guinea pig', 'Balaenoptera musculus': 'whale', 'Bison bison': 'bison,buffalo', 'Alces alces': 'moose,elk', 'Choloepus didactylus': 'sloth', 'Sciurus carolinensis': 'squirrel,gray squirrel',
  'Eudocimus ruber': 'ibis', 'Lama glama': 'llama', 'Vicugna pacos': 'alpaca', 'Odobenus rosmarus': 'walrus', 'Taurotragus oryx': 'eland', 'Didelphis virginiana': 'opossum,possum',
  'Ornithorhynchus anatinus': 'platypus,duck billed platypus', 'Manta birostris': 'manta ray,manta', 'Meleagris gallopavo': 'turkey',
  'Dromaius novaehollandiae': 'emu', 'Bubo bubo': 'owl', 'Corvus corax': 'raven', 'Corvus brachyrhynchos': 'crow', 'Archilochus colubris': 'hummingbird', 'Cacatua galerita': 'cockatoo',
  'Suncus etruscus': 'etruscan shrew,pygmy shrew', 'Sorex araneus': 'shrew,common shrew', 'Heterocephalus glaber': 'naked mole rat', 'Myotis brandtii': 'brandt bat', 'Castor canadensis': 'beaver', 'Taxidea taxus': 'badger', 'Procyon lotor': 'raccoon', 'Dasypus novemcinctus': 'armadillo',
  'Lontra canadensis': 'otter,river otter', 'Apteryx australis': 'kiwi', 'Fratercula arctica': 'puffin', 'Diomedea exulans': 'albatross', 'Falco peregrinus': 'falcon', 'Hylobates lar': 'gibbon',
  'Papio hamadryas': 'baboon', 'Mephitis mephitis': 'skunk', 'Pavo cristatus': 'peacock,peafowl', 'Ophiophagus hannah': 'cobra', 'Iguana iguana': 'iguana,green iguana', 'Anaxyrus americanus': 'toad',
  'Equus zebra': 'zebra', 'Vultur gryphus': 'condor', 'Desmodus rotundus': 'vampire bat',
};
for (const s in SMALL_NAMES) NICK[s] = NICK[s] || SMALL_NAMES[s];
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').replace(/[^a-z]+/g, ' ').replace(/\bgrey\b/g, 'gray').trim();
const animals = ANIMALS.map(a => {
  const nick = (NICK[a[1]] || '').split(',').filter(Boolean);
  const own = a[0].split(/, or |, and | or |, /).map(norm);
  return { a, sci: a[1], name: a[0].split(/, or | or |, /)[0], keys: [...own, norm(a[1])], nick, kind: kindOf(a) };
});
const bySci = new Map(animals.map(e => [e.sci, e]));
const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const half = list => {
    const out = [];
    for (const q of list) { while (out.length > 1 && turn(out.at(-2), out.at(-1), q) <= 0) out.pop(); out.push(q); }
    return out.slice(0, -1);
  };
  return [...half(p), ...half(p.reverse())];
}
const area = h => Math.abs(h.reduce((s, p, i) => { const q = h[(i + 1) % h.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
const inside = (h, p) => h.length > 2 && h.every((a, i) => turn(a, h[(i + 1) % h.length], p) >= 0);

const FACT = {
  'Arctica islandica': 'One clam, nicknamed Ming, had 507 growth bands in its shell.',
  'Lasius niger': 'That is a queen. Her workers live a fraction as long.',
  'Ixodes ricinus': 'It can wait years between its three meals of blood.',
  'Chironex fleckeri': 'Also called the sea wasp.',
  'Brachionus plicatilis': 'An animal too small to see clearly without a microscope.',

  'Proteus anguinus': 'A blind cave salamander no heavier than a mouse. Its age is estimated from how rarely they die.',
  'Sebastes aleutianus': 'Its years are counted from rings in its ear bones, the way you would count a tree.',
  'Balaena mysticetus': 'Bowheads have been found carrying harpoon points from the 1800s.',
  'Furcifer labordi': 'It spends more of its life inside the egg than out of it.',
  'Myotis brandtii': 'It weighs less than two sugar cubes, and one was found alive 41 years after it was tagged.',
  'Heterocephalus glaber': 'A mouse of about this size is lucky to see four.',
  'Plethodon cinereus': 'It has no lungs. It breathes through its skin.',
  'Loxodonta africana': 'The longest pregnancy of any living mammal, close to two years.',
  'Cacatua leadbeateri': 'The record belongs to Cookie, who lived at Brookfield Zoo near Chicago from 1934 to 2016.',
  'Manta birostris': 'The largest ray in the sea.',
  'Struthio camelus': 'The heaviest bird alive.',
  'Macrotus californicus': 'The embryo nearly stops growing over winter, which stretches the pregnancy to almost nine months.',
  'Suncus etruscus': 'The lightest mammal alive.',
  'Balaenoptera musculus': 'The heaviest animal alive, yet pregnant for less time than an elephant.',
  'Sorex araneus': 'Its skull shrinks for winter and grows back in spring.',
  'Homo sapiens': 'The record is Jeanne Calment, who died in 1997 aged 122.',
  'Didelphis virginiana': 'It often gives birth to more young than it can feed.',
  'Gymnogyps californianus': 'In 1987 only 27 were left alive.',
};


/* Everyday words that cover many species: the first one with figures on today's chart is used. */
const EVERYDAY = {};
for (const line of `robin:European robin,American robin|macaw:Scarlet macaw,Blue-and-yellow macaw,Hyacinth macaw|gull,seagull:Herring gull|dove:Rock dove,Mourning dove|goose:Canada goose,Greylag goose|hawk:Red-tailed hawk|vulture:Black vulture,Turkey vulture|pelican:Great white pelican,Brown pelican|stork:White stork,Wood stork|crane:Common crane,Sandhill crane|heron:Grey heron,Great blue heron|sparrow:House sparrow,Song sparrow|finch:Zebra finch,House finch|swallow:Barn swallow|swift:Common swift|woodpecker:Downy woodpecker,Black woodpecker|kingfisher:Common kingfisher,Belted kingfisher|pheasant:Common pheasant|quail:Common quail,Japanese quail|canary:House canary|magpie:Eurasian magpie,Black-billed magpie|jay:Blue jay|hornbill:Great hornbill|kite:Red kite,Black kite|cuckoo:Common cuckoo|lark:Horned lark,Wood lark|thrush:Song thrush,Wood thrush|blackbird:Common blackbird|starling:European starling|wren:Winter wren,House wren|nightingale:Common nightingale|cormorant:Great cormorant|spoonbill:Eurasian spoonbill,Roseate spoonbill|plover:Piping plover,Snowy plover|sandpiper:Wood sandpiper,Least sandpiper|tern:Arctic tern,Common tern|grouse:Ruffed grouse|deer:Red deer,White-tailed deer|monkey:Rhesus monkey|lemur:Ring-tailed lemur,Brown lemur|anteater:Giant anteater|echidna:Short-beaked echidna|wombat:Coarse-haired wombat|wallaby:Tammar wallaby,Swamp wallaby|bat:Little brown bat,Hoary bat|mole:European mole,Eastern mole|gerbil:Mongolian gerbil,Indian gerbil|porcupine:North American porcupine,Cape porcupine|hare:European hare,Mountain hare,Snowshoe hare|seal:Harbor seal,Gray seal|sea lion:California sea lion|weasel:Least weasel|ferret:Black-footed ferret|mongoose:Dwarf mongoose|hyena:Spotted hyena|lynx:Eurasian lynx,Canada lynx|puma,mountain lion:Cougar|porpoise:Harbor porpoise|manatee:West Indian manatee|turtle:Green turtle,Green sea turtle,Wood turtle|snake:Corn snake|python:Ball python|gecko:Leopard gecko,Tokay gecko|chameleon:Jackson's chameleon|frog:Northern leopard frog,African clawed frog|salamander:European fire salamander,Tiger salamander|salmon:Atlantic salmon,Sockeye salmon,Pink salmon|trout:Brook trout,Lake trout|cod:Atlantic cod,Pacific cod|carp:Common carp|eel:European eel|sturgeon:White sturgeon,Lake sturgeon|catfish:Channel catfish|sardine:Pacific sardine|tapir:Malayan tapir,Brazilian tapir|budgie:Budgerigar|beetle:European stag beetle|moth:Luna moth|grasshopper:Desert locust|shrimp:Common prawn,Antarctic krill|jellyfish:Moon jellyfish,Australian box jellyfish|loon:Great northern diver|donkey,ass:African wild ass|partridge:Grey partridge|cassowary:Southern cassowary|rhea:Greater rhea|pangolin:Chinese pangolin,Indian pangolin|newt:Eastern newt,Northern crested newt|seahorse:Lined seahorse|lungfish:African lungfish`.split('|')) {
  const [words, names] = line.split(':'); for (const w of words.split(',')) EVERYDAY[w] = names.split(',').map(norm);
}
/* One playable chart: which animals fit, how to read a guess, how to score. */
class Deck {
  constructor(def) {
    Object.assign(this, def);
    this.list = animals.filter(e => this.has(e));
    this.best = BEST[this.id].map(s => bySci.get(s));
    this.bestHull = hull(this.best.map(e => this.pt(e)));
    this.bestArea = area(this.bestHull);
    const span = i => { const v = this.list.map(e => this.pt(e)[i]), a = Math.min(...v), b = Math.max(...v), m = (b - a) * .09; return [a - m, b + m]; };
    this.rx = span(0); this.ry = span(1);
  }
  fits(e) { return !this.cls || e.a[2] === this.cls; }
  has(e) { return this.fits(e) && e.a[this.x.k] > 0 && e.a[this.y.k] > 0; }
  pt(e) { return [Math.log10(e.a[this.x.k]), Math.log10(e.a[this.y.k])]; }
  score(list) { return Math.min(100, Math.round(100 * area(hull(list.map(e => this.pt(e)))) / this.bestArea)); }
  exact(q) {
    const find = w => animals.filter(e => e.nick.includes(w) || e.keys.includes(w));
    let hits = find(q); if (!hits.length && q.endsWith('s')) hits = find(q.slice(0, -1));
    const ok = hits.find(e => this.has(e)); if (ok) return ok;
    for (const n of EVERYDAY[q] || EVERYDAY[q.replace(/s$/, '')] || []) { const e = this.list.find(e => e.keys.includes(n)); if (e) return e; }
    return hits[0] || animals.find(e => (EVERYDAY[q] || []).some(n => e.keys.includes(n)));
  }
  partial(q) {
    const words = q.split(' ');
    return this.list.filter(e => e.keys.some(k => { const ks = k.split(' '); return words.every((w, i) => ks.some(x => i === words.length - 1 ? x.startsWith(w) : x === w)); }));
  }
  lacks(e) { return [this.x, this.y].filter(d => !(e.a[d.k] > 0)).map(d => LACK[d.k]).join(' or '); }
}
const decks = {}; const deckOf = i => decks[i] ||= new Deck(DECKS[i]);

/* ---------- days and saved games ---------- */
const PICKS = 5, FIRST_DAY = new Date(2026, 11, 29);
const forcedDay = parseInt(new URLSearchParams(location.search).get('day'), 10);
const dayNow = () => { if (forcedDay > 0) return forcedDay; const n = new Date(); return Math.max(1, Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - FIRST_DAY) / 864e5) + 1); };
const saved = {
  get(day) { try { return (JSON.parse(localStorage.getItem(`far-corners-${day}`)) || []).map(s => bySci.get(s)).filter(Boolean).slice(0, PICKS); } catch { return []; } },
  set(day, list) { try { localStorage.setItem(`far-corners-${day}`, JSON.stringify(list.map(e => e.sci))); } catch {} },
  stats(today) {
    let streak = 0, best = 0, played = 0, run = true;
    for (let d = today; d > 0; d--) {
      const l = this.get(d), full = l.length === PICKS;
      if (full) { played++; best = Math.max(best, deckOf((d - 1) % DECKS.length).score(l)); }
      if (run) { if (full) streak++; else if (d !== today) run = false; }
    }
    return { streak, best, played };
  },
};
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));
