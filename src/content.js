// Everything the player learns. Keep facts checkable; leave out prices and timetables, which change.
export const PHRASES = {
  hello: { en: 'Hello (respectful)', si: 'ආයුබෝවන්', siR: 'Ayubowan', ta: 'வணக்கம்', taR: 'Vanakkam' },
  howmuch: { en: 'How much?', si: 'කීයද?', siR: 'Keeyada?', ta: 'எவ்வளவு?', taR: 'Evvalavu?' },
  thanks: { en: 'Thank you', si: 'ස්තූතියි', siR: 'Istuti', ta: 'நன்றி', taR: 'Nandri' },
  left: { en: 'Left', si: 'වමට', siR: 'Wamata', ta: 'இடது பக்கம்', taR: 'Idathu pakkam' },
  right: { en: 'Right', si: 'දකුණට', siR: 'Dakunata', ta: 'வலது பக்கம்', taR: 'Valathu pakkam' },
  straight: { en: 'Go straight', si: 'කෙලින් යන්න', siR: 'Kelin yanna', ta: 'நேராக போங்க', taR: 'Neraaga ponga' },
  stop: { en: 'Stop here', si: 'මෙතන නවත්තන්න', siR: 'Methana nawaththanna', ta: 'இங்கே நிறுத்துங்க', taR: 'Inge niruththunga' },
  ok: { en: 'OK', si: 'හරි', siR: 'Hari', ta: 'சரி', taR: 'Sari' },
};
// x, z are metres from the middle of Galle Face Green (east, south); r is how close counts as "found".
export const PLACES = [
  { id: 'green', n: 'Galle Face Green', x: -20, z: 30, r: 90, f: 'The long seaside lawn laid out by the British in the 1850s. It is still where Colombo comes to fly kites, eat and watch the sunset.', t: 'Come around 5 pm, when the food stalls open and the heat drops.' },
  { id: 'gfh', n: 'Galle Face Hotel', x: 130, z: 470, r: 75, f: 'A seafront hotel open since 1864. It marks the south end of the Green, where Galle Road begins its run down the coast.', t: 'Use it as your "south end" marker: past here you are heading for Kollupitiya and Bambalapitiya.' },
  { id: 'ogf', n: 'One Galle Face', x: 25, z: -320, r: 80, f: 'A large mall under the twin glass towers beside the Shangri-La. It opened in 2019.', t: 'Handy for a supermarket, SIM cards, ATMs and air conditioning.' },
  { id: 'parl', n: 'Old Parliament Building', x: -190, z: -713, r: 70, f: 'The columned stone building facing the sea. Parliament sat here until it moved to Sri Jayawardenepura Kotte in the early 1980s. It now houses the Presidential Secretariat.', t: 'It is a guarded government building, so be careful where you point a camera.' },
  { id: 'clock', n: 'Old Lighthouse Clock Tower', x: -208, z: -1131, r: 38, f: 'Built as a clock tower in 1857, it later carried the harbour light as well. Taller buildings eventually blocked the beam.', t: 'It stands where Chatham Street meets Janadhipathi Mawatha. Expect security checks nearby.' },
  { id: 'dutch', n: 'Old Dutch Hospital', x: -130, z: -1000, r: 55, f: 'A Dutch colonial hospital from the 1600s, among the oldest buildings in Fort. Its courtyards are now restaurants and shops.', t: 'An easy place to meet friends after work in Fort.' },
  { id: 'wtc', n: 'World Trade Center', x: -90, z: -915, r: 60, f: 'The twin 152 m office towers of Fort, finished in 1997.', t: 'The surrounding blocks are the main banking district: busy on weekdays, quiet on Sundays.' },
  { id: 'fort', n: 'Colombo Fort Railway Station', x: 590, z: -1000, r: 75, f: 'The country\'s main station. Trains for Kandy, Galle and Jaffna all leave from here.', t: 'Reserve popular long-distance trains well ahead, and check you are at the right ticket window.' },
  { id: 'bus', n: 'Central Bus Stand, Pettah', x: 1080, z: -1155, r: 80, f: 'The main hub for the red state-run SLTB buses. Private buses leave from separate stands close by.', t: 'Say your destination to any conductor. They will point you to the right bus.' },
  { id: 'kompa', n: 'Kompannavidiya Station', x: 548, z: 180, r: 65, f: 'The local station for Slave Island, on the coastal line. Kompannavidiya is the area\'s Sinhala name.', t: 'Coastal trains go to Kollupitiya, Bambalapitiya and Mount Lavinia, often faster than the road.' },
  { id: 'cinn', n: 'Cinnamon Life', x: 350, z: -45, r: 85, f: 'The huge hotel, apartment and entertainment complex between the Green and Beira Lake.', t: 'Visible from most of Slave Island, so it is good for working out which way is west.' },
  { id: 'seema', n: 'Seema Malaka', x: 1093, z: 844, r: 55, f: 'A meditation hall on platforms in Beira Lake, designed by Geoffrey Bawa, Sri Lanka\'s best-known architect. It belongs to Gangaramaya.', t: 'Shoes and hats off, shoulders and knees covered.' },
  { id: 'ganga', n: 'Gangaramaya Temple', x: 1310, z: 865, r: 60, f: 'One of Colombo\'s most important Buddhist temples. Its Navam Perahera procession fills these streets around February.', t: 'Shoes and hats off, shoulders and knees covered. Never pose with your back to a Buddha statue.' },
  { id: 'lotus', n: 'Lotus Tower', x: 1505, z: -279, r: 95, f: 'About 350 m tall and shaped like a lotus bud. It opened to visitors in 2022.', t: 'You can see it from almost anywhere, so use it as your compass: it stands on the east side of Beira Lake.' },
];
export const AREAS = [
  ['Port City', 'reclaimed land', (x, z) => x < -340 && z < -180], ['Pettah', 'Colombo 11', (x, z) => x > 690 && z < -900], ['Fort', 'Colombo 01', (x, z) => x < 690 && z < -450],
  ['Galle Face', 'Colombo 03', (x, z) => x < 210 && z < 480], ['Kollupitiya', 'Colombo 03', (x, z) => x < 700 && z > 430], ['Hunupitiya', 'Colombo 02', (x, z) => x < 1420 && z > 560],
  ['Slave Island (Kompannavidiya)', 'Colombo 02', (x, z) => x < 1180], ['Union Place', 'Colombo 02', (x, z) => z > 180], ['Beira Lake East', 'Colombo 10', () => true],
];
export const areaAt = (x, z) => AREAS.find(a => a[2](x, z));
