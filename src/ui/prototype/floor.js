/* Copied from the prototype by `npm run look`. Change it there. */
import { toast } from "../toast";

const TEXTS = {"fe.previewNote":["Prikazujete {t}. Dugmad rade po stvarnom vremenu ({now}).","You are looking at {t}. Buttons follow the real time ({now})."],"fe.moveBusy":["Sto {t} je zauzet ili rezervisan u to vrijeme. Izaberite zeleni sto.","Table {t} is occupied or reserved at that time. Pick a green table."],"fe.moveTooSmall":["Sto {t} nema dovoljno mjesta za ove goste.","Table {t} does not have enough seats for these guests."],"fe.moveNotReservable":["Sto {t} nije za rezervacije.","Table {t} is not for reservations."],"fe.noShowFrom":["Može se označiti od {t}, kada dođe vrijeme rezervacije.","Can be marked from {t}, when the booking time comes."],"fe.pointsHelp":["Povucite ● na sredini ivice da dodate tačku, dupli klik na tačku da je uklonite.","Drag the ● in the middle of an edge to add a point, double-click a point to remove it."],"fe.region":["Tlocrt","Floor plan"],"fe.openHours":["Radno vrijeme za ovaj dan: {from}–{to}.","Opening hours for this day: {from}–{to}."],"fe.openHoursHint":["Radno vrijeme mijenjate u","You change opening hours in"],"fe.openHoursLink":["Postavkama objekta","the venue settings"],"fe.closedDay":["Objekat ne radi ovaj dan.","The venue is closed on this day."],"fe.setBooking":["Rezervacije","Reservations"],"fe.setLayout":["Tlocrt","Floor plan"],"fe.setData":["Podaci tlocrta","Floor plan data"],"fe.holdHint":["Isto kao „Sto se drži“ u pravilima rezervacija.","Same as “Table kept” in the reservation rules."],"fe.stepInfo":["Osoblje bira vrijeme u koracima od {n} min.","Staff pick times in steps of {n} min."],"fe.settingsSaved":["Postavke su sačuvane.","Settings saved."],"fe.settingsInvalid":["Provjerite vrijednosti.","Check the values."],"fe.mode_edit":["Uređivanje","Edit layout"],"fe.mode_live":["Uživo","Live"],"fe.mode_timeline":["Vremenska linija","Timeline"],"fe.layoutSaving":["Spremanje…","Saving…"],"fe.layoutTools":["Postavke tlocrta","Floor plan settings"],"fe.layoutImportHint":["Uvezite tlocrt iz JSON datoteke. Postojeći stolovi sa istim brojem zadržavaju QR kod i rezervacije.","Import a floor plan from a JSON file. Existing tables with the same number keep their QR codes and bookings."],"fe.cancelBooking":["Otkaži","Cancel"],"fe.confirmCancelBooking":["Potvrdi otkazivanje","Confirm cancellation"],"fe.today":["Danas","Today"],"fe.now":["Sada","Now"],"fe.settings":["Postavke","Settings"],"fe.floors":["Spratovi","Floors"],"fe.addFloor":["Dodaj sprat","Add floor"],"fe.renameFloor":["Preimenuj sprat","Rename floor"],"fe.deleteFloor":["Obriši sprat","Delete floor"],"fe.newFloorName":["Novi sprat","New floor"],"fe.confirmDeleteFloor":["Obrisati ovaj sprat sa svim stolovima?","Delete this floor with all its tables?"],"fe.cantDeleteLastFloor":["Mora postojati barem jedan sprat.","There must be at least one floor."],"fe.tool_select":["Odaberi","Select"],"fe.tool_rect":["Sekcija","Section"],"fe.tool_poly":["Slobodna sekcija","Free-form section"],"fe.add_square":["Kvadratni sto","Square table"],"fe.add_rect":["Pravougaoni sto","Rectangle table"],"fe.add_round":["Okrugli sto","Round table"],"fe.add_wall":["Zid","Wall"],"fe.add_door":["Vrata","Door"],"fe.add_window":["Prozor","Window"],"fe.add_bar":["Šank","Bar counter"],"fe.add_plant":["Biljka","Plant"],"fe.add_text":["Natpis","Label"],"fe.undo":["Poništi","Undo"],"fe.redo":["Ponovi","Redo"],"fe.snap":["Mreža","Grid"],"fe.fit":["Prikaži sve","Fit all"],"fe.actualSize":["Stvarna veličina","Actual size"],"fe.fullscreen":["Cijeli ekran","Full screen"],"fe.tables":["Stolovi","Tables"],"fe.objects":["Objekti","Objects"],"fe.sections":["Sekcije","Sections"],"fe.polyHint":["Kliknite tačke sekcije. Kliknite prvu tačku ili Enter za kraj, Esc za odustajanje.","Click the points of the section. Click the first point or press Enter to finish, Esc to cancel."],"fe.rectHint":["Povucite po platnu da nacrtate sekciju.","Drag on the canvas to draw a section."],"fe.properties":["Svojstva","Properties"],"fe.nothingSelected":["Ništa nije odabrano","Nothing selected"],"fe.editHelp":["Nacrtajte sekcije, zatim dodajte stolove i objekte. Povucite da pomjerite, ručice za veličinu i rotaciju. Prevucite tačke sekcije da promijenite oblik.","Draw sections, then add tables and objects. Drag to move, use the handles to resize and rotate. Drag section points to change its shape."],"fe.table":["Sto","Table"],"fe.number":["Broj","Number"],"fe.seats":["Mjesta","Seats"],"fe.shape":["Oblik","Shape"],"fe.width":["Širina","Width"],"fe.height":["Visina","Height"],"fe.rotation":["Rotacija","Rotation"],"fe.shape_square":["Kvadrat","Square"],"fe.shape_rect":["Pravougaonik","Rectangle"],"fe.shape_round":["Krug","Round"],"fe.section":["Sekcija","Section"],"fe.name":["Naziv","Name"],"fe.color":["Boja","Colour"],"fe.points":["Tačke","Points"],"fe.addPoint":["Dodaj tačku","Add point"],"fe.removePoint":["Ukloni tačku","Remove point"],"fe.object":["Objekat","Object"],"fe.type":["Vrsta","Type"],"fe.label":["Natpis","Label"],"fe.duplicate":["Dupliraj","Duplicate"],"fe.delete":["Obriši","Delete"],"fe.bringFront":["Naprijed","Bring forward"],"fe.sendBack":["Nazad","Send back"],"fe.obj_wall":["Zid","Wall"],"fe.obj_door":["Vrata","Door"],"fe.obj_window":["Prozor","Window"],"fe.obj_bar":["Šank","Bar counter"],"fe.obj_plant":["Biljka","Plant"],"fe.obj_text":["Natpis","Label"],"fe.newSection":["Nova sekcija","New section"],"fe.numberTaken":["Broj stola je već zauzet.","That table number is already used."],"fe.reservable":["Za rezervaciju","Reservable"],"fe.st_free":["Slobodno","Free"],"fe.st_occupied":["Zauzeto","Occupied"],"fe.st_reserved":["Rezervisano","Reserved"],"fe.freeUntil":["slobodno do {t}","free until {t}"],"fe.next":["sljedeća {t}","next {t}"],"fe.until":["do {t}","until {t}"],"fe.late":["kasni {m} min","late {m} min"],"fe.overdue":["prekoračeno {m} min","overdue {m} min"],"fe.seatedFor":["sjede {m} min","seated {m} min"],"fe.dayOverview":["Pregled dana","Day overview"],"fe.bookingsToday":["Rezervacije","Reservations"],"fe.noBookings":["Nema rezervacija za ovaj dan.","No reservations for this day."],"fe.guests":["Gosti","Guests"],"fe.guestsShort":["os.","ppl"],"fe.seatsShort":["👤","👤"],"fe.seatsCount":["{n} mjesta","{n} seats"],"fe.seatWalkIn":["Gost bez rezervacije","Walk-in guests"],"fe.seatBooking":["Posjedni goste","Seat guests"],"fe.freeTable":["Oslobodi sto","Free table"],"fe.newReservation":["Nova rezervacija","New reservation"],"fe.moveTable":["Premjesti na drugi sto","Move to another table"],"fe.pickTargetTable":["Dodirnite zeleni sto na koji premještate goste. Možete preći i na drugi sprat.","Tap a green table to move the guests to. You can also switch to another floor."],"fe.cancelMove":["Odustani","Cancel"],"fe.noShow":["Nisu došli","No-show"],"fe.edit":["Uredi","Edit"],"fe.current":["Trenutno","Now"],"fe.upcoming":["Slijedi","Upcoming"],"fe.howManyGuests":["Koliko gostiju?","How many guests?"],"fe.walkInName":["Bez rezervacije","Walk-in"],"fe.viewingTime":["Prikaz za {t}","Showing {t}"],"fe.backToNow":["Nazad na sada","Back to now"],"fe.capacityWarn":["Više gostiju ({g}) nego mjesta ({s}).","More guests ({g}) than seats ({s})."],"fe.conflictWarn":["Preklapanje sa drugom rezervacijom na stolu {t}.","Overlaps another reservation on table {t}."],"fe.tableBusy":["Sto {t} je zauzet u tom terminu.","Table {t} is busy at that time."],"fe.reservation":["Rezervacija","Reservation"],"fe.guestName":["Ime gosta","Guest name"],"fe.phone":["Telefon","Phone"],"fe.date":["Datum","Date"],"fe.time":["Vrijeme","Time"],"fe.duration":["Trajanje (min)","Duration (min)"],"fe.tablesJoin":["Stolovi (više stolova = spajanje)","Tables (several = joined tables)"],"fe.note":["Napomena","Note"],"fe.status":["Status","Status"],"fe.save":["Sačuvaj","Save"],"fe.cancel":["Odustani","Cancel"],"fe.close":["Zatvori","Close"],"fe.rs_pending":["Čeka potvrdu","Awaiting approval"],"fe.blockedTime":["Blokirano vrijeme","Blocked time"],"fe.rs_booked":["Rezervisano","Booked"],"fe.rs_seated":["Sjede","Seated"],"fe.rs_done":["Završeno","Finished"],"fe.rs_cancelled":["Otkazano","Cancelled"],"fe.rs_noshow":["Nisu došli","No-show"],"fe.pickAtLeastOneTable":["Odaberite barem jedan sto.","Pick at least one table."],"fe.nameRequired":["Unesite ime gosta.","Enter the guest name."],"fe.confirmDeleteRes":["Obrisati ovu rezervaciju?","Delete this reservation?"],"fe.deleteRes":["Obriši rezervaciju","Delete reservation"],"fe.zoomIn":["Uvećaj","Zoom in"],"fe.zoomOut":["Umanji","Zoom out"],"fe.showOnMap":["Prikaži na mapi","Show on map"],"fe.tapToBook":["Dodirnite prazno polje za novu rezervaciju, povucite traku da je pomjerite.","Tap an empty slot to book, drag a bar to move it."],"fe.venueName":["Naziv objekta","Venue name"],"fe.openFrom":["Otvoreno od","Open from"],"fe.openTo":["Otvoreno do","Open until"],"fe.slotStep":["Korak vremena (min)","Time step (min)"],"fe.defaultDuration":["Uobičajeno trajanje (min)","Default duration (min)"],"fe.soonWindow":["Oznaka \"sljedeća\" (min prije)","\"Next\" label (min before)"],"fe.gridSize":["Veličina mreže (px)","Grid size (px)"],"fe.exportJson":["Izvezi JSON","Export JSON"],"fe.importJson":["Uvezi JSON","Import JSON"],"fe.importFail":["Neispravna JSON datoteka.","Invalid JSON file."],"fe.minutes":["min","min"]};
const around = { lang: "bs", settings: "", host: (_root, _message) => {} };
/** Who answers the plan now: src/ui/FloorPlan.tsx. */
export const connect = (values) => Object.assign(around, values);
const t = (key, vars = {}) => Object.entries(vars).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, value), TEXTS[key]?.[around.lang === "en" ? 1 : 0] ?? key);
const UI = { toast: (text) => toast(text, true) };
const floorHost = (root, message) => around.host(root, message);

/** @type {any} */
export const FE = {};
/* KLOPA floor plan — data model, store, undo/redo. KLOPA keeps the data; js/floor/bridge.js loads and saves it.
 *
 * Data shape (saved as JSON):
 * {
 *   version: 1,
 *   settings: { venueName, openFrom, openTo, step, defaultDuration, soonMinutes, gridSize },
 *   floors: [{ id, name,
 *     sections: [{ id, name, color, points: [[x,y],...] }],
 *     tables:   [{ id, num, shape: 'square'|'rect'|'round', x, y, w, h, rot, seats, reservable }],
 *     objects:  [{ id, type: 'wall'|'door'|'window'|'bar'|'plant'|'text', x, y, w, h, rot, label }]
 *   }],
 *   reservations: [{ id, tableIds: [], date: 'YYYY-MM-DD', start: minutes, duration: minutes,
 *                    name, phone, guests, note, status: 'booked'|'seated'|'done'|'cancelled'|'noshow' }]
 * }
 * Times are minutes from midnight of the service day (can go past 1440 for after-midnight).
 */

FE.SECTION_COLORS = ['#a855f7', '#6366f1', '#3b82f6', '#0ea5e9', '#14b8a6', '#22c55e', '#84cc16', '#eab308', '#f97316', '#ef4444', '#ec4899', '#64748b'];

/* ---------- helpers ---------- */
FE.uid = (p) => (p || 'id') + '_' + Math.random().toString(36).slice(2, 9);
FE.clone = (o) => JSON.parse(JSON.stringify(o));
FE.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
FE.pad = (n) => String(n).padStart(2, '0');
FE.todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + FE.pad(d.getMonth() + 1) + '-' + FE.pad(d.getDate()); };
FE.nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
FE.hm = (min) => { const m = ((Math.round(min) % 1440) + 1440) % 1440; return FE.pad(Math.floor(m / 60)) + ':' + FE.pad(m % 60); };
FE.parseHm = (s) => { const [h, m] = String(s || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
FE.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
FE.openRange = () => {
  const s = FE.store.data.settings;
  const from = FE.parseHm(s.openFrom);
  let to = FE.parseHm(s.openTo);
  if (to <= from) to += 1440; // closes after midnight (e.g. 24:00 or 02:00)
  return { from, to };
};

FE.defaultSettings = () => ({
  venueName: '', openFrom: '08:00', openTo: '24:00',
  step: 15, defaultDuration: 120, soonMinutes: 60, gridSize: 10
});

/* ---------- store ---------- */
FE.store = {
  data: null,
  ui: {
    mode: 'live',          // 'edit' | 'live' | 'timeline'
    floorId: null,
    selection: null,       // { kind: 'table'|'section'|'object', id } in edit; { kind:'table', id } in live
    tool: 'select',        // edit tool: 'select' | 'rect' | 'poly'
    snap: true,
    viewDate: FE.todayStr(),
    viewMin: null,         // null = follow the clock
    moveFrom: null,        // live: { resId, fromTableId } while moving guests
    tlZoom: 2              // timeline pixels per minute
  },
  undoStack: [], redoStack: [],
  listeners: [],
  _saveTimer: null,

  init() {}, // set by js/floor/bridge.js for every mount

  floor() { return this.data.floors.find(f => f.id === this.ui.floorId) || this.data.floors[0]; },

  on(fn) { this.listeners.push(fn); },
  emit(what) { this.listeners.forEach(fn => fn(what || 'all')); },

  /** call BEFORE a layout mutation that should be undoable */
  checkpoint() {
    this.undoStack.push(JSON.stringify(this.data.floors));
    if (this.undoStack.length > 100) this.undoStack.shift();
    this.redoStack = [];
  },
  undo() {
    if (!this.undoStack.length) return;
    this.redoStack.push(JSON.stringify(this.data.floors));
    this.data.floors = JSON.parse(this.undoStack.pop());
    this._fixFloor(); this.changed();
  },
  redo() {
    if (!this.redoStack.length) return;
    this.undoStack.push(JSON.stringify(this.data.floors));
    this.data.floors = JSON.parse(this.redoStack.pop());
    this._fixFloor(); this.changed();
  },
  _fixFloor() {
    if (!this.data.floors.some(f => f.id === this.ui.floorId)) this.ui.floorId = this.data.floors[0].id;
    const sel = this.ui.selection;
    if (sel && !FE.findItem(sel.kind, sel.id)) this.ui.selection = null;
  },

  /** call AFTER any mutation: saves and re-renders */
  changed(what) {
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => this.save(), 250);
    this.emit(what);
  },
  save() {} // KLOPA saves: js/floor/bridge.js sends the layout
};

FE.migrate = function (d) {
  if (!d || !Array.isArray(d.floors) || !d.floors.length) throw new Error('bad data');
  d.version = 1;
  d.settings = Object.assign(FE.defaultSettings(), d.settings || {});
  d.reservations = Array.isArray(d.reservations) ? d.reservations : [];
  d.floors.forEach(f => {
    f.id = f.id || FE.uid('f'); f.sections = f.sections || []; f.tables = f.tables || []; f.objects = f.objects || [];
    f.tables.forEach(t => { t.rot = t.rot || 0; if (t.reservable === undefined) t.reservable = true; });
    f.objects.forEach(o => { o.rot = o.rot || 0; });
  });
  return d;
};

/* ---------- lookups ---------- */
FE.findItem = function (kind, id) {
  const f = FE.store.floor();
  const list = kind === 'table' ? f.tables : kind === 'section' ? f.sections : f.objects;
  return list.find(x => x.id === id) || null;
};
FE.allTables = () => FE.store.data.floors.flatMap(f => f.tables.map(t => Object.assign({ floorId: f.id }, t)));
FE.tableById = (id) => { for (const f of FE.store.data.floors) { const t = f.tables.find(x => x.id === id); if (t) return t; } return null; };
FE.tableLabel = (id) => { const t = FE.tableById(id); return t ? String(t.num) : '?'; };
FE.nextTableNum = () => {
  const nums = FE.allTables().map(t => parseInt(t.num, 10)).filter(n => !isNaN(n));
  return nums.length ? Math.max(...nums) + 1 : 1;
};

/* KLOPA floor plan — geometry + table status logic (no DOM here) */

/* ---------- geometry ---------- */
FE.pointInPoly = function (x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
};
FE.polyBounds = function (pts) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) };
};
/** axis-aligned half extents of a rotated w×h box */
FE.rotExtent = function (w, h, rotDeg) {
  const a = rotDeg * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  return { hx: (w * c + h * s) / 2, hy: (w * s + h * c) / 2 };
};
/** section (top-most) that contains the table centre */
FE.sectionOf = function (floor, table) {
  for (let i = floor.sections.length - 1; i >= 0; i--) {
    if (FE.pointInPoly(table.x, table.y, floor.sections[i].points)) return floor.sections[i];
  }
  return null;
};

/** seat dot positions in table-local coordinates (table centred at 0,0, unrotated) */
FE.seatPositions = function (t) {
  const n = Math.max(0, Math.min(40, t.seats | 0));
  const off = 13, out = [];
  if (!n) return out;
  if (t.shape === 'round') {
    const r = Math.max(t.w, t.h) / 2 + off;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + i * 2 * Math.PI / n;
      out.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return out;
  }
  const horizontal = t.w >= t.h;
  const long = horizontal ? t.w : t.h, short = horizontal ? t.h : t.w;
  const ends = n <= 4 ? 0 : (n % 2 ? 1 : 2);
  const sides = n - ends;
  const a = Math.ceil(sides / 2), b = Math.floor(sides / 2);
  const spread = (k) => {
    const res = []; const len = long * (k <= 2 ? 0.68 : 0.86);
    for (let i = 0; i < k; i++) res.push(-len / 2 + (i + 0.5) * len / k);
    return res;
  };
  spread(a).forEach(p => out.push([p, -(short / 2 + off)]));
  spread(b).forEach(p => out.push([p, short / 2 + off]));
  if (ends >= 1) out.push([long / 2 + off, 0]);
  if (ends === 2) out.push([-(long / 2 + off), 0]);
  return horizontal ? out : out.map(([x, y]) => [y, x]);
};

/* ---------- reservations / status ---------- */
FE.ACTIVE = ['pending', 'booked', 'seated', 'done'];
FE.resEnd = (r) => r.start + r.duration;

/** reference "now" for a date: real clock for today, ±Infinity for other days */
FE.refNow = function (date) {
  const today = FE.todayStr();
  if (date === today) return FE.nowMin();
  return date < today ? Infinity : -Infinity;
};
/** the time the floor is currently shown for */
FE.viewTime = function () {
  const ui = FE.store.ui;
  if (ui.viewMin != null) return ui.viewMin;
  const ref = FE.refNow(ui.viewDate);
  if (isFinite(ref)) return ref;
  const { from } = FE.openRange();
  return from + 4 * 60; // other days: default to opening + 4h
};

FE.resForTable = function (tableId, date) {
  return FE.store.data.reservations
    .filter(r => r.date === date && r.tableIds.includes(tableId) && FE.ACTIVE.includes(r.status))
    .sort((a, b) => a.start - b.start);
};

/**
 * Status of a table at minute T on date.
 * returns { state: 'free'|'occupied'|'reserved', label, current, next, late, overdue }
 */
FE.tableStatus = function (table, date, T) {
  const ref = FE.refNow(date);
  const soon = FE.store.data.settings.soonMinutes;
  const list = FE.resForTable(table.id, date);
  const atNow = T === ref;
  let occupied = null, holding = null, next = null;
  for (const r of list) {
    const end = FE.resEnd(r);
    if (r.status === 'seated' && r.start <= T && (T < end || T <= ref)) occupied = occupied || r;
    else if (r.status === 'done' && r.start <= T && T < end && T < ref) occupied = occupied || r; // finished: only history
    else if (['pending','booked'].includes(r.status) && r.start <= T && T < end) holding = holding || r;
    else if (['pending','booked'].includes(r.status) && r.start > T && !next) next = r;
  }
  if (occupied) {
    const over = atNow && occupied.status === 'seated' ? T - FE.resEnd(occupied) : 0;
    return {
      state: 'occupied', current: occupied, next,
      overdue: over > 0 ? over : 0,
      label: over > 0 ? FE.t('overdue', { m: over }) : null
    };
  }
  if (holding) {
    const late = atNow ? T - holding.start : 0;
    return {
      state: 'reserved', current: holding, next, late: late > 0 ? late : 0,
      label: late > 0 ? FE.t('late', { m: late }) : FE.t('next', { t: FE.hm(holding.start) })
    };
  }
  if (next && next.start - T <= soon) {
    return { state: 'reserved', current: null, next, label: FE.t('next', { t: FE.hm(next.start) }) };
  }
  return { state: 'free', current: null, next, label: next ? FE.t('freeUntil', { t: FE.hm(next.start) }) : null };
};

/** free / total per section on a floor at time T */
FE.sectionStats = function (floor, date, T) {
  const map = {};
  floor.sections.forEach(s => (map[s.id] = { free: 0, total: 0 }));
  floor.tables.forEach(t => {
    const s = FE.sectionOf(floor, t);
    if (!s) return;
    map[s.id].total++;
    if (FE.tableStatus(t, date, T).state === 'free') map[s.id].free++;
  });
  return map;
};

/** other active reservations that overlap r on any of its tables */
FE.conflicts = function (r, ignoreId) {
  const end = FE.resEnd(r);
  return FE.store.data.reservations.filter(o =>
    o.id !== r.id && o.id !== ignoreId && o.date === r.date && FE.ACTIVE.includes(o.status) && o.status !== 'done' &&
    o.tableIds.some(id => r.tableIds.includes(id)) && o.start < end && r.start < FE.resEnd(o));
};
FE.seatsOf = (tableIds) => tableIds.reduce((s, id) => s + ((FE.tableById(id) || {}).seats || 0), 0);

/* KLOPA floor plan — SVG canvas: pan/zoom + drawing the floor */

const SVGNS = 'http://www.w3.org/2000/svg';

FE.canvas = {
  svg: null, world: null, view: { x: 0, y: 0, k: 1 },
  handler: null,        // active mode controller: { pointerDown(e, hit, p), pointerMove(e,p), pointerUp(e,p), dblClick(e,hit,p) }
  pointers: new Map(),
  pan: null, pinch: null,
  preview: null,        // drawing preview, set by editor: { type:'rect', x1,y1,x2,y2 } | { type:'poly', points, cursor }
  _fitted: {},

  init(svg) {
    this.svg = svg;
    svg.innerHTML = `
      <defs>
        <pattern id="fe-grid" width="10" height="10" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="1" fill="var(--grid-dot)"/>
        </pattern>
        <symbol id="fe-guest" viewBox="0 0 24 24"><path fill="currentColor" d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm0 2c-3 0-6 1.6-6 4v1.5h12V17c0-2.4-3-4-6-4Zm7.5-2a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm.6 2.1c1.9.5 3.9 1.7 3.9 3.9v1.5h-4.5V17c0-1.6-.8-2.9-2-3.8.9-.2 1.8-.2 2.6-.1Z"/></symbol>
      </defs>
      <rect class="fe-bg" x="-50000" y="-50000" width="100000" height="100000" fill="transparent"/>
      <g class="fe-world"></g>`;
    this.world = svg.querySelector('.fe-world');
    this.bg = svg.querySelector('.fe-bg'); this.applyView();

    svg.addEventListener('pointerdown', (e) => this._down(e));
    svg.addEventListener('pointermove', (e) => this._move(e));
    svg.addEventListener('pointerup', (e) => this._up(e));
    svg.addEventListener('pointercancel', (e) => this._up(e));
    svg.addEventListener('dblclick', (e) => {
      if (this.handler && this.handler.dblClick) this.handler.dblClick(e, this._hit(e.target), this.toWorld(e.clientX, e.clientY));
    });
    svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      const f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
      this.zoomAt(f, e.clientX, e.clientY);
    }, { passive: false });
    if (!this.wired) { this.wired = true; window.addEventListener('resize', () => { if (this.svg.isConnected) this.applyView(); }); }
  },

  /* ----- coordinates ----- */
  toWorld(cx, cy) {
    const r = this.svg.getBoundingClientRect();
    return { x: (cx - r.left - this.view.x) / this.view.k, y: (cy - r.top - this.view.y) / this.view.k };
  },
  applyView() {
    const v = this.view;
    this.world.setAttribute('transform', `translate(${v.x},${v.y}) scale(${v.k})`);
    const z = FE.el('zoomLabel');
    if (z) z.textContent = Math.round(v.k * 100) + '%';
  },
  zoomAt(f, cx, cy) {
    const r = this.svg.getBoundingClientRect();
    const k = FE.clamp(this.view.k * f, 0.15, 4);
    const px = cx - r.left, py = cy - r.top;
    this.view.x = px - (px - this.view.x) * (k / this.view.k);
    this.view.y = py - (py - this.view.y) * (k / this.view.k);
    this.view.k = k;
    this.applyView(); this.render();
  },
  zoomCenter(f) { const r = this.svg.getBoundingClientRect(); this.zoomAt(f, r.left + r.width / 2, r.top + r.height / 2); },
  bounds() {
    const f = FE.store.floor();
    let b = null;
    const add = (x1, y1, x2, y2) => { b = b ? { x1: Math.min(b.x1, x1), y1: Math.min(b.y1, y1), x2: Math.max(b.x2, x2), y2: Math.max(b.y2, y2) } : { x1, y1, x2, y2 }; };
    f.sections.forEach(s => { const p = FE.polyBounds(s.points); add(p.x1, p.y1 - 20, p.x2, p.y2); });
    f.tables.concat(f.objects).forEach(t => { const e = FE.rotExtent(t.w, t.h, t.rot); add(t.x - e.hx - 20, t.y - e.hy - 20, t.x + e.hx + 20, t.y + e.hy + 30); });
    return b || { x1: 0, y1: 0, x2: 1000, y2: 700 };
  },
  fit() {
    const r = this.svg.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const b = this.bounds(), pad = 30;
    const k = FE.clamp(Math.min((r.width - pad * 2) / (b.x2 - b.x1), (r.height - pad * 2) / (b.y2 - b.y1)), 0.15, 2);
    this.view.k = k;
    this.view.x = (r.width - (b.x2 - b.x1) * k) / 2 - b.x1 * k;
    this.view.y = (r.height - (b.y2 - b.y1) * k) / 2 - b.y1 * k;
    this.applyView(); this.render();
  },
  actualSize() {
    const r = this.svg.getBoundingClientRect(), b = this.bounds();
    this.view.k = 1;
    this.view.x = Math.min(30 - b.x1, (r.width - (b.x2 - b.x1)) / 2 - b.x1);
    this.view.y = Math.min(30 - b.y1, (r.height - (b.y2 - b.y1)) / 2 - b.y1);
    this.applyView(); this.render();
  },
  /** fit each floor the first time it is shown */
  ensureFitted() {
    const id = FE.store.ui.floorId;
    const bounds = this.svg.getBoundingClientRect();
    if (!this._fitted[id] && bounds.width && bounds.height) { this._fitted[id] = true; this.fit(); }
  },

  /* ----- pointer plumbing ----- */
  _hit(target) {
    const el = target.closest && target.closest('[data-kind]');
    if (!el) return null;
    return { kind: el.dataset.kind, id: el.dataset.id, handle: el.dataset.handle || null, index: el.dataset.index != null ? +el.dataset.index : null, el };
  },
  _down(e) {
    this.svg.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) {
      // start pinch; cancel whatever the mode was doing
      if (this.handler && this.handler.cancel) this.handler.cancel();
      this.pan = null;
      const [a, b] = [...this.pointers.values()];
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
      return;
    }
    if (this.pointers.size > 2) return;
    const p = this.toWorld(e.clientX, e.clientY);
    const hit = this._hit(e.target);
    const used = this.handler && this.handler.pointerDown(e, hit, p);
    if (!used) this.pan = { sx: e.clientX, sy: e.clientY, vx: this.view.x, vy: this.view.y, moved: false, hit };
  },
  _move(e) {
    if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pinch && this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      this.view.x += cx - this.pinch.cx; this.view.y += cy - this.pinch.cy;
      this.pinch.cx = cx; this.pinch.cy = cy;
      this.zoomAt(d / (this.pinch.d || d), cx, cy);
      this.pinch.d = d;
      return;
    }
    const p = this.toWorld(e.clientX, e.clientY);
    if (this.pan) {
      const dx = e.clientX - this.pan.sx, dy = e.clientY - this.pan.sy;
      if (Math.abs(dx) + Math.abs(dy) > 8) this.pan.moved = true; // a small shake of the hand is still a tap
      if (this.pan.moved) { this.view.x = this.pan.vx + dx; this.view.y = this.pan.vy + dy; this.applyView(); }
      return;
    }
    if (this.handler && this.handler.pointerMove) this.handler.pointerMove(e, p);
  },
  _up(e) {
    this.pointers.delete(e.pointerId);
    if (this.pinch) { if (this.pointers.size < 2) this.pinch = null; return; }
    const p = this.toWorld(e.clientX, e.clientY);
    if (this.pan) {
      const pan = this.pan; this.pan = null;
      if (!pan.moved && this.handler && this.handler.tap) this.handler.tap(e, pan.hit, p);
      return;
    }
    if (this.handler && this.handler.pointerUp) this.handler.pointerUp(e, p);
  },

  /* ----- drawing ----- */
  el(tag, attrs, parent) {
    const n = document.createElementNS(SVGNS, tag);
    for (const k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  },

  render() {
    if (!this.world) return;
    const st = FE.store, f = st.floor(), ui = st.ui, edit = ui.mode === 'edit';
    const date = ui.viewDate, T = FE.viewTime();
    const W = this.world;
    W.innerHTML = '';
    const k = this.view.k;
    this.svg.classList.toggle('is-edit', edit);
    this.svg.classList.toggle('tool-draw', edit && ui.tool !== 'select');
    this.svg.classList.toggle('is-moving', !!ui.moveFrom);

    if (edit) {
      const gs = st.data.settings.gridSize || 10;
      const pat = this.svg.querySelector('#fe-grid');
      pat.setAttribute('width', gs * 2); pat.setAttribute('height', gs * 2);
      this.el('rect', { x: -5000, y: -5000, width: 12000, height: 12000, fill: 'url(#fe-grid)', 'pointer-events': 'none' }, W);
    }

    const picker = FE.embed?.mode === 'pick';
    const stats = edit || picker ? null : FE.sectionStats(f, date, T);
    const statusById = {};
    if (!edit) f.tables.forEach(t => (statusById[t.id] = picker ? {state: FE.embed.available.has(t.id)?'free':'booked'} : FE.tableStatus(t, date, T)));
    const sel = ui.selection;

    /* sections */
    const gSec = this.el('g', { class: 'layer-sections' }, W);
    f.sections.forEach(s => {
      const g = this.el('g', { class: 'sec' + (sel && sel.kind === 'section' && sel.id === s.id ? ' selected' : ''), 'data-kind': 'section', 'data-id': s.id }, gSec);
      this.el('polygon', {
        points: s.points.map(p => p.join(',')).join(' '),
        fill: s.color, 'fill-opacity': 0.07, stroke: s.color, 'stroke-opacity': 0.55,
        'stroke-width': 1.6, 'stroke-dasharray': '6 5', 'stroke-linejoin': 'round', class: 'sec-poly'
      }, g);
    });

    /* objects */
    const gObj = this.el('g', { class: 'layer-objects' }, W);
    f.objects.forEach(o => this.drawObject(gObj, o, sel && sel.kind === 'object' && sel.id === o.id, edit));

    /* tables */
    const gTbl = this.el('g', { class: 'layer-tables' }, W);
    f.tables.forEach(t => this.drawTable(gTbl, t, edit ? null : statusById[t.id],
      picker ? FE.embed.selected.has(t.id) : sel && sel.kind === 'table' && sel.id === t.id, edit));

    /* section labels (on top) */
    const gLab = this.el('g', { class: 'layer-labels' }, W);
    f.sections.forEach(s => {
      const b = FE.polyBounds(s.points);
      const top = s.points.filter(p => p[1] === b.y1).sort((a, c) => a[0] - c[0])[0] || [b.x1, b.y1];
      let txt;
      if (picker) txt = s.name;
      else if (edit) {
        const ts = f.tables.filter(t => FE.sectionOf(f, t) === s);
        txt = `${s.name} · ${ts.length} / ${ts.reduce((a, t) => a + (t.seats | 0), 0)}${FE.t('seatsShort')}`;
      } else {
        const sv = stats[s.id] || { free: 0, total: 0 };
        txt = `${s.name} · ${sv.free}/${sv.total}`;
      }
      const w = this.textW(txt, 15) + 40;
      const g = this.el('g', { class: 'sec-label', 'data-kind': 'section', 'data-id': s.id, transform: `translate(${top[0] + 18},${top[1] - 16})` }, gLab);
      this.el('rect', { x: 0, y: 0, width: w, height: 32, rx: 16, fill: 'var(--surface)', stroke: s.color, 'stroke-opacity': 0.45 }, g);
      this.el('circle', { cx: 16, cy: 16, r: 5, fill: s.color }, g);
      const tx = this.el('text', { x: 28, y: 21, class: 'sec-label-text' }, g);
      tx.textContent = txt;
    });

    /* edit overlays */
    if (edit && sel) this.drawSelection(W, sel, k);
    if (edit && this.preview) this.drawPreview(W, k);
  },

  textW(s, size) { return String(s).length * size * 0.56; },

  drawTable(parent, t, status, selected, edit) {
    const state = status ? status.state : 'free';
    const ui = FE.store.ui;
    const moveSrc = ui.moveFrom && ui.moveFrom.fromTableId === t.id;
    const moveTo = ui.moveFrom && !moveSrc && !edit ? (FE.live.moveCheck(t.id) ? 'move-no' : 'move-ok') : '';
    const cls = ['tbl', 'st-' + state, selected ? 'selected' : '', moveSrc ? 'move-src' : '', moveTo, status && (status.late || status.overdue) ? 'warn' : '', t.reservable === false ? 'not-res' : ''].join(' ');
    const g = this.el('g', { class: cls, 'data-kind': 'table', 'data-id': t.id, transform: `translate(${t.x},${t.y})` }, parent);
    const r = this.el('g', { transform: `rotate(${t.rot || 0})` }, g);
    const guests = status && status.current && ['occupied', 'reserved'].includes(status.state) ? status.current.guests : 0;
    FE.seatPositions(t).forEach((p, i) => this.el('circle', { cx: p[0], cy: p[1], r: 6.5, class: 'seat' + (i < guests ? ' on' : '') }, r));
    if (t.shape === 'round') this.el('ellipse', { cx: 0, cy: 0, rx: t.w / 2, ry: t.h / 2, class: 'tbl-shape' }, r);
    else this.el('rect', { x: -t.w / 2, y: -t.h / 2, width: t.w, height: t.h, rx: Math.min(12, t.w / 6, t.h / 6), class: 'tbl-shape' }, r);

    const num = this.el('text', { x: 0, y: 7, class: 'tbl-num', 'text-anchor': 'middle' }, g);
    num.textContent = t.num;

    const e = FE.rotExtent(t.w, t.h, t.rot || 0);
    if (edit || FE.embed?.mode === 'pick') {
      const s = this.el('text', { x: 0, y: 28, class: 'tbl-seats', 'text-anchor': 'middle' }, g);
      s.textContent = t.seats + FE.t('seatsShort');
      if (!edit) {
        const free = state === 'free';
        g.setAttribute('role','button');
        g.setAttribute('aria-label', `${FE.t('table')} ${t.num}, ${s.textContent}, ${FE.t(free?'st_free':'st_reserved')}`);
        g.setAttribute('aria-disabled', String(!free));
        g.setAttribute('aria-pressed', String(Boolean(selected)));
        if (free) g.setAttribute('tabindex','0');
        g.addEventListener('keydown',event=>{
          if (event.key==='Enter' || event.key===' ') { event.preventDefault(); FE.embed.pick(t.id); }
        });
      }
      return;
    }
    if (state === 'occupied' || (state === 'reserved' && status.current)) {
      const bx = t.shape === 'round' ? e.hx * 0.72 : e.hx - 2, by = t.shape === 'round' ? -e.hy * 0.72 : -e.hy + 2;
      const b = this.el('g', { class: 'badge', transform: `translate(${bx},${by})` }, g);
      this.el('circle', { r: 13 }, b);
      if (guests) {
        const gt = this.el('text', { y: 4.5, 'text-anchor': 'middle', class: 'badge-txt' }, b); gt.textContent = guests;
      } else this.el('use', { href: '#fe-guest', x: -8, y: -8, width: 16, height: 16 }, b);
    }
    if (status && status.label) {
      const w = this.textW(status.label, 15) + 22;
      const lg = this.el('g', { class: 'tbl-pill', transform: `translate(${-w / 2},${e.hy - 14})` }, g);
      this.el('rect', { width: w, height: 26, rx: 13 }, lg);
      const lt = this.el('text', { x: w / 2, y: 18, 'text-anchor': 'middle' }, lg);
      lt.textContent = status.label;
    }
  },

  drawObject(parent, o, selected, edit) {
    const g = this.el('g', { class: 'obj obj-' + o.type + (selected ? ' selected' : ''), 'data-kind': 'object', 'data-id': o.id, transform: `translate(${o.x},${o.y}) rotate(${o.rot || 0})` }, parent);
    const w = o.w, h = o.h;
    switch (o.type) {
      case 'wall': this.el('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: 2, class: 'o-wall' }, g); break;
      case 'window': this.el('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: 2, class: 'o-window' }, g); break;
      case 'door': {
        this.el('rect', { x: -w / 2, y: -h / 2, width: w, height: h, class: 'o-door-gap' }, g);
        this.el('path', { d: `M ${-w / 2} ${-h / 2} L ${-w / 2} ${-h / 2 - w} A ${w} ${w} 0 0 1 ${w / 2} ${-h / 2}`, class: 'o-door' }, g);
        break;
      }
      case 'bar': this.el('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: 8, class: 'o-bar' }, g); break;
      case 'plant': {
        const r = Math.min(w, h) / 2;
        this.el('circle', { r, class: 'o-pot' }, g);
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3;
          this.el('ellipse', { cx: Math.cos(a) * r * 0.45, cy: Math.sin(a) * r * 0.45, rx: r * 0.42, ry: r * 0.22, transform: `rotate(${i * 60} ${Math.cos(a) * r * 0.45} ${Math.sin(a) * r * 0.45})`, class: 'o-leaf' }, g);
        }
        break;
      }
      case 'text': this.el('rect', { x: -w / 2, y: -h / 2, width: w, height: h, class: 'o-hit' }, g); break;
    }
    if (o.label) {
      const vertical = h > w * 1.5 && o.type !== 'text';
      const ty = o.type === 'door' ? h / 2 + 16 : o.type === 'text' ? 6 : 5;
      const tx = this.el('text', { x: 0, y: ty, 'text-anchor': 'middle', class: 'o-label' + (o.type === 'text' ? ' o-text' : ''), transform: vertical ? 'rotate(-90)' : null }, g);
      tx.textContent = o.label;
    }
  },

  drawSelection(W, sel, k) {
    const item = FE.findItem(sel.kind, sel.id);
    if (!item) return;
    const hs = 8 / k;
    const g = this.el('g', { class: 'sel-layer' }, W);
    if (sel.kind === 'section') {
      const pts = item.points;
      pts.forEach((p, i) => {
        const q = pts[(i + 1) % pts.length];
        // midpoint handle: insert a vertex
        this.el('circle', { cx: (p[0] + q[0]) / 2, cy: (p[1] + q[1]) / 2, r: hs * 0.7, class: 'h-mid', 'data-kind': 'section', 'data-id': item.id, 'data-handle': 'mid', 'data-index': i }, g);
      });
      pts.forEach((p, i) => this.el('rect', { x: p[0] - hs, y: p[1] - hs, width: hs * 2, height: hs * 2, rx: 2 / k, class: 'h-vertex', 'data-kind': 'section', 'data-id': item.id, 'data-handle': 'vertex', 'data-index': i }, g));
      return;
    }
    const pad = sel.kind === 'table' ? 22 : 6;
    const w = item.w + pad * 2, h = item.h + pad * 2;
    const box = this.el('g', { transform: `translate(${item.x},${item.y}) rotate(${item.rot || 0})` }, g);
    this.el('rect', { x: -w / 2, y: -h / 2, width: w, height: h, class: 'sel-box', 'stroke-width': 1.5 / k }, box);
    this.el('line', { x1: 0, y1: -h / 2, x2: 0, y2: -h / 2 - 26 / k, class: 'sel-line', 'stroke-width': 1.5 / k }, box);
    this.el('circle', { cx: 0, cy: -h / 2 - 26 / k, r: hs, class: 'h-rot', 'data-kind': sel.kind, 'data-id': item.id, 'data-handle': 'rotate' }, box);
    this.el('rect', { x: w / 2 - hs, y: h / 2 - hs, width: hs * 2, height: hs * 2, rx: 2 / k, class: 'h-resize', 'data-kind': sel.kind, 'data-id': item.id, 'data-handle': 'resize' }, box);
  },

  drawPreview(W, k) {
    const pv = this.preview;
    const g = this.el('g', { class: 'preview', 'pointer-events': 'none' }, W);
    const color = FE.SECTION_COLORS[FE.store.floor().sections.length % FE.SECTION_COLORS.length];
    if (pv.type === 'rect') {
      this.el('rect', { x: Math.min(pv.x1, pv.x2), y: Math.min(pv.y1, pv.y2), width: Math.abs(pv.x2 - pv.x1), height: Math.abs(pv.y2 - pv.y1), fill: color, 'fill-opacity': 0.08, stroke: color, 'stroke-width': 2 / k, 'stroke-dasharray': `${6 / k} ${5 / k}` }, g);
    } else if (pv.type === 'poly' && pv.points.length) {
      const pts = pv.points.concat(pv.cursor ? [pv.cursor] : []);
      this.el('polyline', { points: pts.map(p => p.join(',')).join(' '), fill: color, 'fill-opacity': 0.06, stroke: color, 'stroke-width': 2 / k, 'stroke-dasharray': `${6 / k} ${5 / k}` }, g);
      pv.points.forEach((p, i) => this.el('circle', { cx: p[0], cy: p[1], r: (i === 0 ? 9 : 5) / k, fill: i === 0 ? color : 'var(--surface)', stroke: color, 'stroke-width': 2 / k }, g));
    }
  }
};

/* KLOPA floor plan — layout editor (sections, tables, objects) */

FE.editor = {
  drag: null,
  poly: null, // points of the free-form section being drawn

  snap(v) { const st = FE.store; const g = st.ui.snap ? (st.data.settings.gridSize || 10) : 1; return Math.round(v / g) * g; },

  setTool(tool) {
    FE.store.ui.tool = tool;
    this.poly = null; FE.canvas.preview = null;
    FE.store.emit('tool');
  },

  /* ---------- canvas handler ---------- */
  pointerDown(e, hit, p) {
    const ui = FE.store.ui;
    if (ui.tool === 'rect') {
      this.drag = { type: 'drawRect', x1: this.snap(p.x), y1: this.snap(p.y) };
      FE.canvas.preview = { type: 'rect', x1: this.drag.x1, y1: this.drag.y1, x2: this.drag.x1, y2: this.drag.y1 };
      return true;
    }
    if (ui.tool === 'poly') {
      const pt = [this.snap(p.x), this.snap(p.y)];
      if (!this.poly) this.poly = [];
      const first = this.poly[0];
      if (first && this.poly.length >= 3 && Math.hypot(first[0] - p.x, first[1] - p.y) < 14 / FE.canvas.view.k) { this.finishPoly(); return true; }
      const last = this.poly[this.poly.length - 1];
      if (!last || last[0] !== pt[0] || last[1] !== pt[1]) this.poly.push(pt);
      FE.canvas.preview = { type: 'poly', points: this.poly, cursor: pt };
      FE.canvas.render();
      return true;
    }
    if (!hit) return false;
    const item = FE.findItem(hit.kind, hit.id);
    if (!item) return false;
    // a section must be selected (tap) before it can be dragged — otherwise dragging pans the view
    const isSel = ui.selection && ui.selection.kind === hit.kind && ui.selection.id === hit.id;
    if (hit.kind === 'section' && !hit.handle && !isSel) return false;
    ui.selection = { kind: hit.kind, id: hit.id };

    if (hit.handle === 'vertex') this.drag = { type: 'vertex', item, index: hit.index };
    else if (hit.handle === 'mid') {
      FE.store.checkpoint();
      const a = item.points[hit.index], b = item.points[(hit.index + 1) % item.points.length];
      item.points.splice(hit.index + 1, 0, [this.snap((a[0] + b[0]) / 2), this.snap((a[1] + b[1]) / 2)]);
      this.drag = { type: 'vertex', item, index: hit.index + 1, started: true };
    }
    else if (hit.handle === 'rotate') this.drag = { type: 'rotate', item, orig: item.rot || 0 };
    else if (hit.handle === 'resize') this.drag = { type: 'resize', item, kind: hit.kind, ow: item.w, oh: item.h };
    else if (hit.kind === 'section') {
      const f = FE.store.floor();
      const inside = (o) => FE.pointInPoly(o.x, o.y, item.points);
      this.drag = {
        type: 'moveSection', item, sx: p.x, sy: p.y,
        pts: FE.clone(item.points),
        kids: f.tables.filter(inside).concat(f.objects.filter(inside)).map(o => ({ o, x: o.x, y: o.y }))
      };
    } else this.drag = { type: 'move', item, sx: p.x, sy: p.y, ox: item.x, oy: item.y };
    FE.store.emit('selection');
    return true;
  },

  pointerMove(e, p) {
    const ui = FE.store.ui;
    if (ui.tool === 'poly' && this.poly) {
      FE.canvas.preview = { type: 'poly', points: this.poly, cursor: [this.snap(p.x), this.snap(p.y)] };
      FE.canvas.render(); return;
    }
    const d = this.drag;
    if (!d) return;
    if (d.type === 'drawRect') {
      FE.canvas.preview = { type: 'rect', x1: d.x1, y1: d.y1, x2: this.snap(p.x), y2: this.snap(p.y) };
      FE.canvas.render(); return;
    }
    if (!d.started) {
      if (d.sx != null && Math.hypot(p.x - d.sx, p.y - d.sy) * FE.canvas.view.k < 3) return;
      FE.store.checkpoint(); d.started = true;
    }
    const it = d.item;
    if (d.type === 'move') { it.x = this.snap(d.ox + p.x - d.sx); it.y = this.snap(d.oy + p.y - d.sy); }
    else if (d.type === 'moveSection') {
      const dx = this.snap(p.x - d.sx), dy = this.snap(p.y - d.sy);
      it.points = d.pts.map(q => [q[0] + dx, q[1] + dy]);
      d.kids.forEach(k => { k.o.x = k.x + dx; k.o.y = k.y + dy; });
    }
    else if (d.type === 'vertex') it.points[d.index] = [this.snap(p.x), this.snap(p.y)];
    else if (d.type === 'rotate') {
      let a = Math.atan2(p.y - it.y, p.x - it.x) * 180 / Math.PI + 90;
      a = e.shiftKey ? Math.round(a) : Math.round(a / 15) * 15;
      it.rot = ((a % 360) + 360) % 360;
    }
    else if (d.type === 'resize') {
      const a = -(it.rot || 0) * Math.PI / 180;
      const lx = (p.x - it.x) * Math.cos(a) - (p.y - it.y) * Math.sin(a);
      const ly = (p.x - it.x) * Math.sin(a) + (p.y - it.y) * Math.cos(a);
      const pad = d.kind === 'table' ? 22 : 6;
      const min = d.kind === 'table' ? 40 : 8;
      let w = Math.max(min, this.snap(Math.abs(lx) * 2 - pad * 2));
      let h = Math.max(min, this.snap(Math.abs(ly) * 2 - pad * 2));
      if (d.kind === 'table' && it.shape !== 'rect') { w = h = Math.max(w, h); }
      it.w = w; it.h = h;
    }
    FE.canvas.render();
    FE.store.emit('panel-live');
  },

  pointerUp() {
    const d = this.drag; this.drag = null;
    if (!d) return;
    if (d.type === 'drawRect') {
      const pv = FE.canvas.preview; FE.canvas.preview = null;
      const x1 = Math.min(pv.x1, pv.x2), x2 = Math.max(pv.x1, pv.x2), y1 = Math.min(pv.y1, pv.y2), y2 = Math.max(pv.y1, pv.y2);
      if (x2 - x1 >= 40 && y2 - y1 >= 40) this.addSection([[x1, y1], [x2, y1], [x2, y2], [x1, y2]]);
      else FE.canvas.render();
      return;
    }
    if (d.started) FE.store.changed();
  },

  cancel() { this.drag = null; },

  tap(e, hit) {
    if (FE.store.ui.tool !== 'select') return;
    FE.store.ui.selection = hit ? { kind: hit.kind, id: hit.id } : null;
    FE.store.emit('selection');
  },

  dblClick(e, hit) {
    if (FE.store.ui.tool === 'poly') { this.finishPoly(); return; }
    if (hit && hit.handle === 'vertex') {
      const s = FE.findItem('section', hit.id);
      if (s && s.points.length > 3) { FE.store.checkpoint(); s.points.splice(hit.index, 1); FE.store.changed(); }
    }
  },

  finishPoly() {
    const pts = this.poly; this.poly = null; FE.canvas.preview = null;
    if (pts && pts.length >= 3) this.addSection(pts);
    else FE.canvas.render();
  },

  /* ---------- creating items ---------- */
  viewCenter() {
    const r = FE.canvas.svg.getBoundingClientRect();
    const c = FE.canvas.toWorld(r.left + r.width / 2, r.top + r.height / 2);
    return { x: this.snap(c.x), y: this.snap(c.y) };
  },
  addSection(points) {
    const f = FE.store.floor();
    FE.store.checkpoint();
    const s = { id: FE.uid('s'), name: FE.t('newSection') + ' ' + (f.sections.length + 1), color: FE.SECTION_COLORS[f.sections.length % FE.SECTION_COLORS.length], points };
    f.sections.push(s);
    FE.store.ui.selection = { kind: 'section', id: s.id };
    FE.store.ui.tool = 'select';
    FE.store.changed();
  },
  addTable(shape) {
    const c = this.viewCenter();
    const dims = { square: [100, 100, 4], rect: [180, 100, 6], round: [110, 110, 4] }[shape];
    const t = { id: FE.uid('t'), num: String(FE.nextTableNum()), shape, x: c.x, y: c.y, w: dims[0], h: dims[1], rot: 0, seats: dims[2], reservable: true };
    this._place(t);
    FE.store.checkpoint();
    FE.store.floor().tables.push(t);
    FE.store.ui.selection = { kind: 'table', id: t.id };
    FE.store.ui.tool = 'select';
    FE.store.changed();
  },
  addObject(type) {
    const c = this.viewCenter();
    const dims = { wall: [300, 10], door: [90, 14], window: [200, 8], bar: [320, 50], plant: [44, 44], text: [160, 30] }[type];
    const label = { bar: FE.t('obj_bar'), text: FE.t('obj_text'), door: '' }[type] || '';
    const o = { id: FE.uid('o'), type, x: c.x, y: c.y, w: dims[0], h: dims[1], rot: 0, label };
    FE.store.checkpoint();
    FE.store.floor().objects.push(o);
    FE.store.ui.selection = { kind: 'object', id: o.id };
    FE.store.ui.tool = 'select';
    FE.store.changed();
  },
  /** nudge a new table so it doesn't land exactly on another one */
  _place(t) {
    const f = FE.store.floor();
    for (let i = 0; i < 30 && f.tables.some(o => Math.abs(o.x - t.x) < 40 && Math.abs(o.y - t.y) < 40); i++) { t.x += 40; t.y += 40; }
  },

  /* ---------- selection actions ---------- */
  listFor(kind) { const f = FE.store.floor(); return kind === 'table' ? f.tables : kind === 'section' ? f.sections : f.objects; },
  deleteSelection() {
    const sel = FE.store.ui.selection; if (!sel) return;
    FE.store.checkpoint();
    const list = this.listFor(sel.kind);
    const i = list.findIndex(x => x.id === sel.id);
    if (i >= 0) list.splice(i, 1);
    if (sel.kind === 'table') { // remove the table from reservations
      FE.store.data.reservations.forEach(r => { r.tableIds = r.tableIds.filter(id => id !== sel.id); });
      FE.store.data.reservations = FE.store.data.reservations.filter(r => r.tableIds.length);
    }
    FE.store.ui.selection = null;
    FE.store.changed();
  },
  duplicateSelection() {
    const sel = FE.store.ui.selection; if (!sel) return;
    const item = FE.findItem(sel.kind, sel.id); if (!item) return;
    FE.store.checkpoint();
    const c = FE.clone(item);
    c.id = FE.uid(sel.kind[0]);
    if (sel.kind === 'section') { c.points = c.points.map(p => [p[0] + 40, p[1] + 40]); c.name += ' 2'; }
    else { c.x += 40; c.y += 40; }
    if (sel.kind === 'table') c.num = String(FE.nextTableNum());
    this.listFor(sel.kind).push(c);
    FE.store.ui.selection = { kind: sel.kind, id: c.id };
    FE.store.changed();
  },
  reorder(dir) {
    const sel = FE.store.ui.selection; if (!sel) return;
    const list = this.listFor(sel.kind);
    const i = list.findIndex(x => x.id === sel.id), j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    FE.store.checkpoint();
    [list[i], list[j]] = [list[j], list[i]];
    FE.store.changed();
  },
  nudge(dx, dy) {
    const sel = FE.store.ui.selection; if (!sel) return;
    const it = FE.findItem(sel.kind, sel.id); if (!it) return;
    FE.store.checkpoint();
    if (sel.kind === 'section') it.points = it.points.map(p => [p[0] + dx, p[1] + dy]);
    else { it.x += dx; it.y += dy; }
    FE.store.changed();
  },

  /* ---------- floors ---------- */
  floorNameDialog(title, value, save) {
    const dialog = FE.dialogs.open(`<form class="dlg-body">
      <label class="fe-field"><span>${title}</span><input name="floorName" required maxlength="80" value="${FE.esc(value)}"></label>
      <div class="dlg-foot"><button type="button" class="fe-btn" data-cancel>${FE.t('cancel')}</button>
      <button type="submit" class="fe-btn primary">${FE.t('save')}</button></div></form>`);
    dialog.querySelector('[data-cancel]').onclick = () => FE.dialogs.close();
    dialog.querySelector('form').onsubmit = event => {
      event.preventDefault();
      const input = event.currentTarget.elements.floorName;
      const name = input.value.trim();
      if (!name) { input.value = ''; input.reportValidity(); return; }
      FE.dialogs.close();
      save(name);
    };
  },
  addFloor() {
    this.floorNameDialog(FE.t('name'), FE.t('newFloorName'), name => {
      FE.store.checkpoint();
      const f = { id: FE.uid('f'), name, sections: [], tables: [], objects: [] };
      FE.store.data.floors.push(f);
      FE.store.ui.floorId = f.id; FE.store.ui.selection = null;
      FE.store.changed('floor');
    });
  },
  renameFloor() {
    const f = FE.store.floor();
    this.floorNameDialog(FE.t('renameFloor'), f.name, name => {
      FE.store.checkpoint(); f.name = name; FE.store.changed();
    });
  },
  deleteFloor() {
    const st = FE.store;
    const canDelete = st.data.floors.length > 1;
    const dialog = FE.dialogs.open(`<div class="dlg-body"><p>${FE.t(canDelete?'confirmDeleteFloor':'cantDeleteLastFloor')}</p>
      <div class="dlg-foot"><button type="button" class="fe-btn" data-cancel>${FE.t('cancel')}</button>
      ${canDelete?`<button type="button" class="fe-btn danger" data-delete>${FE.t('delete')}</button>`:''}</div></div>`);
    dialog.querySelector('[data-cancel]').onclick = () => FE.dialogs.close();
    if (!canDelete) return;
    dialog.querySelector('[data-delete]').onclick = () => {
      FE.dialogs.close();
      st.checkpoint();
      const f = st.floor();
      const ids = f.tables.map(t => t.id);
      st.data.reservations = st.data.reservations.filter(r => !r.tableIds.some(id => ids.includes(id)));
      st.data.floors = st.data.floors.filter(x => x !== f);
      st.ui.floorId = st.data.floors[0].id; st.ui.selection = null;
      st.changed('floor');
    };
  },

  /* ---------- properties panel ---------- */
  renderPanel(el) {
    const st = FE.store, sel = st.ui.selection, t = FE.t;
    const item = sel && FE.findItem(sel.kind, sel.id);
    if (!item) {
      const f = st.floor();
      el.innerHTML = `
        <div class="fe-panel-head"><h3>${t('properties')}</h3></div>
        <p class="fe-muted">${t('editHelp')}</p>
        <div class="stat-row">
          <div class="stat"><b>${f.sections.length}</b><span>${t('sections')}</span></div>
          <div class="stat"><b>${f.tables.length}</b><span>${t('tables')}</span></div>
          <div class="stat"><b>${f.tables.reduce((a, x) => a + (x.seats | 0), 0)}</b><span>${t('seats')}</span></div>
        </div>
        <h4>${t('floors')} — ${FE.esc(f.name)}</h4>
        <div class="btn-col">
          <button type="button" class="fe-btn" data-act="renameFloor">✎ ${t('renameFloor')}</button>
          <button type="button" class="fe-btn" data-act="addFloor">＋ ${t('addFloor')}</button>
          <button type="button" class="fe-btn danger" data-act="deleteFloor">🗑 ${t('deleteFloor')}</button>
        </div>`;
      el.querySelector('[data-act=renameFloor]').onclick = () => this.renameFloor();
      el.querySelector('[data-act=addFloor]').onclick = () => this.addFloor();
      el.querySelector('[data-act=deleteFloor]').onclick = () => this.deleteFloor();
      return;
    }
    const num = (k, label, v, step) => `<label class="fe-field"><span>${label}</span><input type="number" data-k="${k}" value="${Math.round(v)}" step="${step || 1}"></label>`;
    let html = '';
    if (sel.kind === 'table') {
      html = `
        <div class="fe-panel-head"><h3>${t('table')} ${FE.esc(item.num)}</h3></div>
        <label class="fe-field"><span>${t('number')}</span><input type="text" data-k="num" value="${FE.esc(item.num)}" maxlength="6"></label>
        <div class="fe-field"><span>${t('seats')}</span>
          <div class="fe-stepper"><button type="button" class="fe-btn icon" data-step="-1">−</button><b data-seats>${item.seats}</b><button type="button" class="fe-btn icon" data-step="1">＋</button></div></div>
        <div class="fe-field"><span>${t('shape')}</span>
          <div class="seg">${['square', 'rect', 'round'].map(s => `<button type="button" class="${item.shape === s ? 'on' : ''}" data-shape="${s}">${t('shape_' + s)}</button>`).join('')}</div></div>
        <div class="grid2">${num('w', t('width'), item.w, 10)}${num('h', t('height'), item.h, 10)}</div>
        ${num('rot', t('rotation') + ' °', item.rot || 0, 15)}
        <label class="fe-check"><input type="checkbox" data-k="reservable" ${item.reservable !== false ? 'checked' : ''}> ${t('reservable')}</label>`;
    } else if (sel.kind === 'section') {
      html = `
        <div class="fe-panel-head"><h3>${t('section')}</h3></div>
        <label class="fe-field"><span>${t('name')}</span><input type="text" data-k="name" value="${FE.esc(item.name)}"></label>
        <div class="fe-field"><span>${t('color')}</span>
          <div class="fe-swatches">${FE.SECTION_COLORS.map(c => `<button type="button" class="sw ${item.color === c ? 'on' : ''}" data-color="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div></div>
        <p class="fe-muted small">${t('points')}: ${item.points.length}. ${t('pointsHelp')}</p>
        <div class="btn-row"><button type="button" class="fe-btn" data-act="back">↓ ${t('sendBack')}</button><button type="button" class="fe-btn" data-act="front">↑ ${t('bringFront')}</button></div>`;
    } else {
      html = `
        <div class="fe-panel-head"><h3>${t('object')}</h3></div>
        <label class="fe-field"><span>${t('type')}</span><select data-k="type">${['wall', 'door', 'window', 'bar', 'plant', 'text'].map(o => `<option value="${o}" ${item.type === o ? 'selected' : ''}>${t('obj_' + o)}</option>`).join('')}</select></label>
        <label class="fe-field"><span>${t('label')}</span><input type="text" data-k="label" value="${FE.esc(item.label || '')}"></label>
        <div class="grid2">${num('w', t('width'), item.w, 10)}${num('h', t('height'), item.h, 2)}</div>
        ${num('rot', t('rotation') + ' °', item.rot || 0, 15)}
        <div class="btn-row"><button type="button" class="fe-btn" data-act="back">↓ ${t('sendBack')}</button><button type="button" class="fe-btn" data-act="front">↑ ${t('bringFront')}</button></div>`;
    }
    html += `<div class="btn-row end">
      <button type="button" class="fe-btn" data-act="dup">⧉ ${t('duplicate')}</button>
      <button type="button" class="fe-btn danger" data-act="del">🗑 ${t('delete')}</button></div>`;
    el.innerHTML = html;

    const set = (fn) => { st.checkpoint(); fn(); st.changed(); };
    el.querySelectorAll('input[data-k], select[data-k]').forEach(inp => {
      inp.addEventListener('change', () => {
        const k = inp.dataset.k;
        if (k === 'num') {
          const v = inp.value.trim();
          if (!v) { inp.value = item.num; return; }
          if (FE.allTables().some(x => x.id !== item.id && String(x.num) === v)) { alert(t('numberTaken')); inp.value = item.num; return; }
          return set(() => (item.num = v));
        }
        if (k === 'reservable') return set(() => (item.reservable = inp.checked));
        if (inp.type === 'number') {
          let v = parseFloat(inp.value) || 0;
          if (k === 'w' || k === 'h') v = Math.max(sel.kind === 'table' ? 40 : 4, v);
          return set(() => {
            item[k] = k === 'rot' ? ((v % 360) + 360) % 360 : v;
            if (sel.kind === 'table' && item.shape !== 'rect' && (k === 'w' || k === 'h')) item.w = item.h = v;
          });
        }
        set(() => (item[k] = inp.value));
      });
    });
    el.querySelectorAll('[data-step]').forEach(b => b.onclick = () => set(() => { item.seats = FE.clamp((item.seats | 0) + (+b.dataset.step), 0, 40); }));
    el.querySelectorAll('[data-shape]').forEach(b => b.onclick = () => set(() => {
      item.shape = b.dataset.shape;
      if (item.shape !== 'rect') item.w = item.h = Math.max(item.w, item.h);
      else if (item.w === item.h) item.w = Math.round(item.h * 1.7);
    }));
    el.querySelectorAll('[data-color]').forEach(b => b.onclick = () => set(() => (item.color = b.dataset.color)));
    const act = (a, fn) => { const b = el.querySelector(`[data-act=${a}]`); if (b) b.onclick = fn; };
    act('dup', () => this.duplicateSelection());
    act('del', () => this.deleteSelection());
    act('front', () => this.reorder(1));
    act('back', () => this.reorder(-1));
  },

  /** while dragging only refresh numeric fields, so focus/typing isn't lost */
  refreshPanelLive(el) {
    const sel = FE.store.ui.selection; if (!sel) return;
    const item = FE.findItem(sel.kind, sel.id); if (!item) return;
    ['w', 'h', 'rot'].forEach(k => { const i = el.querySelector(`input[data-k=${k}]`); if (i && document.activeElement !== i) i.value = Math.round(item[k] || 0); });
  },

  onKey(e) {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? FE.store.redo() : FE.store.undo(); return; }
    if (ctrl && e.key.toLowerCase() === 'y') { e.preventDefault(); FE.store.redo(); return; }
    if (ctrl && e.key.toLowerCase() === 'd') { e.preventDefault(); this.duplicateSelection(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { if (FE.store.ui.selection) { e.preventDefault(); this.deleteSelection(); } return; }
    if (e.key === 'Escape') { if (this.poly) { this.poly = null; FE.canvas.preview = null; } FE.store.ui.selection = null; this.setTool('select'); return; }
    if (e.key === 'Enter' && this.poly) { this.finishPoly(); return; }
    const step = e.shiftKey ? 1 : (FE.store.data.settings.gridSize || 10);
    const arrows = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (arrows[e.key] && FE.store.ui.selection) { e.preventDefault(); this.nudge(...arrows[e.key]); }
  }
};

/* KLOPA floor plan — live floor: status, staff actions, day list */

FE.live = {
  isLiveNow() { const ui = FE.store.ui; return ui.viewMin == null && ui.viewDate === FE.todayStr(); },
  /** What staff may do with a booking right now. It follows the real clock, also when the time slider shows another time. */
  can(r) {
    const today = FE.store.ui.viewDate === FE.todayStr(), now = FE.nowMin(), booked = r && r.status === 'booked';
    return { seat: today && booked && r.start - now <= 60, noshow: today && booked && r.start <= now, finish: today && r && r.status === 'seated' };
  },
  now() { return FE.nowMin(); },

  /* ---------- canvas handler ---------- */
  pointerDown() { return false; },      // drag always pans in live mode
  tap(e, hit) {
    const ui = FE.store.ui;
    const tableHit = hit && hit.kind === 'table' ? hit.id : null;
    if (ui.moveFrom) {
      if (tableHit) this.finishMove(tableHit);
      return;
    }
    ui.selection = tableHit ? { kind: 'table', id: tableHit } : null;
    FE.store.emit('selection');
  },

  /* ---------- actions ---------- */
  seatWalkIn(table, guests) {
    const st = FE.store, now = this.now();
    const s = FE.tableStatus(table, st.ui.viewDate, now);
    let dur = st.data.settings.defaultDuration;
    if (s.next && s.next.start - now < dur) dur = Math.max(30, s.next.start - now);
    st.data.reservations.push({
      id: FE.uid('r'), tableIds: [table.id], date: st.ui.viewDate, start: now, duration: dur,
      name: FE.t('walkInName'), phone: '', guests, note: '', status: 'seated'
    });
    st.changed();
  },
  seat(res) {
    const now = this.now();
    if (now < res.start) { res.duration += res.start - now; res.start = now; }
    res.status = 'seated';
    FE.store.changed();
  },
  finish(res) {
    const now = this.now();
    res.status = 'done';
    res.duration = Math.max(1, now - res.start);
    FE.store.changed();
  },
  setStatus(res, status) { res.status = status; FE.store.changed(); },
  startMove(res, fromTableId) {
    FE.store.ui.moveFrom = { resId: res.id, fromTableId };
    FE.store.emit('move');
  },
  cancelMove() { FE.store.ui.moveFrom = null; FE.store.emit('move'); },
  /** Can the guests being moved go to this table now? '' = yes, 'same' = the table they sit at, else the text key of the reason. */
  moveCheck(targetId) {
    const st = FE.store, mv = st.ui.moveFrom;
    const res = mv && st.data.reservations.find(r => r.id === mv.resId), table = FE.tableById(targetId);
    if (!res || !table || targetId === mv.fromTableId || res.tableIds.includes(targetId)) return 'same';
    if (table.reservable === false) return 'moveNotReservable';
    const ids = res.tableIds.map(id => id === mv.fromTableId ? targetId : id);
    if (FE.seatsOf(ids) < res.guests) return 'moveTooSmall';
    const test = Object.assign({}, res, { tableIds: ids });
    if (res.status === 'seated') { const now = this.now(); test.start = now; test.duration = Math.max(1, FE.resEnd(res) - now); }
    if (FE.tableStatus(table, st.ui.viewDate, this.now()).state === 'occupied') return 'moveBusy';
    if (FE.conflicts(test, res.id).some(o => o.tableIds.includes(targetId))) return 'moveBusy';
    return '';
  },
  finishMove(targetId) {
    const st = FE.store, mv = st.ui.moveFrom;
    const res = st.data.reservations.find(r => r.id === mv.resId);
    st.ui.moveFrom = null;
    if (!res || targetId === mv.fromTableId || res.tableIds.includes(targetId)) { st.emit('move'); return; }
    const test = Object.assign({}, res, { tableIds: res.tableIds.map(id => id === mv.fromTableId ? targetId : id) });
    if (res.status === 'seated') test.start = Math.max(res.start, this.now()); // only the rest of the stay matters
    const clash = FE.conflicts(test, res.id).filter(o => o.tableIds.includes(targetId));
    if (clash.length && !confirm(FE.t('tableBusy', { t: FE.tableLabel(targetId) }) + '\n' + clash.map(c => FE.hm(c.start) + ' ' + c.name).join('\n'))) { st.emit('move'); return; }
    res.tableIds = test.tableIds;
    st.ui.selection = { kind: 'table', id: targetId };
    st.changed();
  },

  /* ---------- panel ---------- */
  renderPanel(el) {
    const st = FE.store, ui = st.ui, t = FE.t;
    if (ui.moveFrom) {
      el.innerHTML = `<div class="move-banner"><p>${t('pickTargetTable')}</p><button type="button" class="fe-btn" data-act="cm">${t('cancelMove')}</button></div>`;
      el.querySelector('[data-act=cm]').onclick = () => this.cancelMove();
      return;
    }
    const table = ui.selection && ui.selection.kind === 'table' ? FE.findItem('table', ui.selection.id) : null;
    if (table) this.renderTable(el, table);
    else this.renderDay(el);
  },

  /** No-show before the booking time: grey, with the time from when it can be marked. */
  noShowLater(r) {
    const hint = FE.t('noShowFrom', { t: FE.hm(r.start) });
    return `<button type="button" class="fe-btn" disabled title="${hint}">${FE.t('noShow')}</button><span class="fe-muted small no-show-hint">${hint}</span>`;
  },

  resCard(r, opts) {
    const t = FE.t;
    const tables = FE.esc(r.tableIds.map(FE.tableLabel).join(' + '));
    return `<div class="res-card rs-${r.status}" data-res="${r.id}">
      <div class="res-top"><b>${FE.hm(r.start)}–${FE.hm(FE.resEnd(r))}</b><span class="fe-chip rs-${r.status}">${t('rs_' + r.status)}</span></div>
      <div class="res-name">${FE.esc(r.name)} <span class="fe-muted">· ${r.guests} ${t('guestsShort')}${opts && opts.showTables ? ' · ' + t('table') + ' ' + tables : (r.tableIds.length > 1 ? ' · ' + tables : '')}</span></div>
      ${r.phone ? `<div class="fe-muted small">☎ ${FE.esc(r.phone)}</div>` : ''}
      ${r.note ? `<div class="res-note">${FE.esc(r.note)}</div>` : ''}
      ${opts && opts.actions ? `<div class="btn-row">${opts.actions}</div>` : ''}
    </div>`;
  },

  renderTable(el, table) {
    const st = FE.store, ui = st.ui, t = FE.t;
    const date = ui.viewDate, T = FE.viewTime();
    const live = this.isLiveNow();
    const s = FE.tableStatus(table, date, T);
    const f = st.floor(), sec = FE.sectionOf(f, table);
    const all = FE.resForTable(table.id, date);
    const upcoming = all.filter(r => ['pending','booked'].includes(r.status) && r !== s.current && r.start > T);
    const stateLabel = { free: t('st_free'), occupied: t('st_occupied'), reserved: t('st_reserved') }[s.state];

    let html = `<div class="fe-panel-head">
        <h3>${t('table')} ${FE.esc(table.num)}</h3>
        <button type="button" class="fe-btn icon ghost" data-act="close" aria-label="${t('close')}">✕</button></div>
      <div class="fe-muted"><span title="${t('seatsCount', { n: table.seats })}">${table.seats}${t('seatsShort')}</span>${sec ? ' · ' + FE.esc(sec.name) : ''}</div>
      <div class="status-line st-${s.state}"><span class="fe-dot"></span>${stateLabel}${s.label ? ' · ' + FE.esc(s.label) : ''}</div>`;
    if (ui.viewMin != null && date === FE.todayStr()) html += `<p class="preview-note">${t('previewNote', { t: FE.hm(T), now: FE.hm(FE.nowMin()) })} <button type="button" class="fe-btn sm" data-act="now">${t('now')}</button></p>`;

    if (s.current) {
      const r = s.current;
      let actions = '';
      const can = this.can(r);
      if (can.finish) actions += `<button type="button" class="fe-btn primary" data-act="finish">✓ ${t('freeTable')}</button>`;
      if (can.seat) actions += `<button type="button" class="fe-btn primary" data-act="seat">${t('seatBooking')}</button>`;
      if (can.noshow) actions += `<button type="button" class="fe-btn" data-act="noshow">${t('noShow')}</button>`;
      else if (can.seat) actions += this.noShowLater(r);
      if (r.status !== 'done') actions += `<button type="button" class="fe-btn" data-act="move">⇄ ${t('moveTable')}</button>`;
      actions += `<button type="button" class="fe-btn" data-act="edit">✎ ${t('edit')}</button>`;
      html += `<h4>${t('current')}</h4>` + this.resCard(r, { actions });
    } else if (live && table.reservable !== false) {
      const max = FE.embed?.mode==='workspace' ? table.seats : Math.max(table.seats + 2, 4);
      html += `<h4>${t('seatWalkIn')}</h4><p class="fe-muted small">${t('howManyGuests')}</p>
        <div class="guest-pick">${Array.from({ length: max }, (_, i) => `<button type="button" class="fe-btn ${i + 1 === table.seats ? 'soft' : ''}" data-walkin="${i + 1}">${i + 1}</button>`).join('')}</div>`;
    }
    html += `<div class="btn-row"><button type="button" class="fe-btn" data-act="new">＋ ${t('newReservation')}</button></div>`;

    if (upcoming.length) {
      html += `<h4>${t('upcoming')}</h4>` + upcoming.map(r => this.resCard(r, {
        actions: (!s.current && this.can(r).seat ? `<button type="button" class="fe-btn soft" data-seat-res="${r.id}">${t('seatBooking')}</button>` + this.noShowLater(r) : '') +
          `<button type="button" class="fe-btn" data-edit-res="${r.id}">✎ ${t('edit')}</button>`
      })).join('');
    }
    el.innerHTML = html;

    const on = (sel, fn) => { const b = el.querySelector(sel); if (b) b.onclick = fn; };
    on('[data-act=close]', () => { ui.selection = null; st.emit('selection'); });
    on('[data-act=now]', () => { ui.viewMin = null; st.emit('time'); });
    on('[data-act=finish]', () => this.finish(s.current));
    on('[data-act=seat]', () => this.seat(s.current));
    on('[data-act=noshow]', () => this.setStatus(s.current, 'noshow'));
    on('[data-act=move]', () => this.startMove(s.current, table.id));
    on('[data-act=edit]', () => FE.dialogs.reservation(s.current));
    on('[data-act=new]', () => FE.dialogs.reservation(null, { tableIds: [table.id], start: this.suggestStart(table) }));
    el.querySelectorAll('[data-walkin]').forEach(b => b.onclick = () => this.seatWalkIn(table, +b.dataset.walkin));
    el.querySelectorAll('[data-seat-res]').forEach(b => b.onclick = () => this.seat(st.data.reservations.find(r => r.id === b.dataset.seatRes)));
    el.querySelectorAll('[data-edit-res]').forEach(b => b.onclick = () => FE.dialogs.reservation(st.data.reservations.find(r => r.id === b.dataset.editRes)));
  },

  /** next free slot on a table, rounded to the time step */
  suggestStart(table) {
    const st = FE.store, step = st.data.settings.step;
    let T = Math.ceil(FE.viewTime() / step) * step;
    const list = FE.resForTable(table.id, st.ui.viewDate).filter(r => r.status !== 'done');
    for (const r of list) if (r.start <= T && T < FE.resEnd(r)) T = Math.ceil(FE.resEnd(r) / step) * step;
    return T;
  },

  renderDay(el) {
    const st = FE.store, ui = st.ui, t = FE.t;
    const list = st.data.reservations.filter(r => r.date === ui.viewDate && r.status !== 'cancelled').sort((a, b) => a.start - b.start);
    const T = FE.viewTime();
    const f = st.floor();
    const counts = { free: 0, occupied: 0, reserved: 0 };
    f.tables.forEach(tb => counts[FE.tableStatus(tb, ui.viewDate, T).state]++);
    const guestsIn = list.filter(r => r.status === 'seated').reduce((a, r) => a + r.guests, 0);
    let html = `<div class="fe-panel-head"><h3>${t('dayOverview')}</h3></div>
      <div class="stat-row">
        <div class="stat st-free"><b>${counts.free}</b><span>${t('st_free')}</span></div>
        <div class="stat st-occupied"><b>${counts.occupied}</b><span>${t('st_occupied')}</span></div>
        <div class="stat st-reserved"><b>${counts.reserved}</b><span>${t('st_reserved')}</span></div>
      </div>
      <div class="fe-muted small">${t('guests')}: ${guestsIn} · ${t('bookingsToday')}: ${list.filter(r => r.status === 'booked').length}</div>
      <div class="btn-row"><button type="button" class="fe-btn primary" data-act="new">＋ ${t('newReservation')}</button></div>
      <h4>${t('bookingsToday')}</h4>`;
    if (!list.length) html += `<p class="fe-muted">${t('noBookings')}</p>`;
    html += list.map(r => this.resCard(r, {
      showTables: true,
      actions: (this.can(r).seat ? `<button type="button" class="fe-btn soft" data-seat-res="${r.id}">${t('seatBooking')}</button>` : '') +
        (this.can(r).noshow ? `<button type="button" class="fe-btn" data-noshow-res="${r.id}">${t('noShow')}</button>` : '') +
        (this.can(r).finish ? `<button type="button" class="fe-btn soft" data-finish-res="${r.id}">✓ ${t('freeTable')}</button>` : '') +
        (FE.embed ? `<button type="button" class="fe-btn" data-edit-res="${r.id}">${t('edit')}</button>` : '') +
        `<button type="button" class="fe-btn" data-show="${r.id}">◎ ${t('showOnMap')}</button>`
    })).join('');
    el.innerHTML = html;
    el.querySelector('[data-act=new]').onclick = () => FE.dialogs.reservation(null, {});
    el.querySelectorAll('[data-seat-res]').forEach(b => b.onclick = () => this.seat(st.data.reservations.find(r => r.id === b.dataset.seatRes)));
    el.querySelectorAll('[data-edit-res]').forEach(b => b.onclick = () => FE.dialogs.reservation(st.data.reservations.find(r => r.id === b.dataset.editRes)));
    el.querySelectorAll('[data-noshow-res]').forEach(b => b.onclick = () => this.setStatus(st.data.reservations.find(r => r.id === b.dataset.noshowRes), 'noshow'));
    el.querySelectorAll('[data-finish-res]').forEach(b => b.onclick = () => this.finish(st.data.reservations.find(r => r.id === b.dataset.finishRes)));
    el.querySelectorAll('[data-show]').forEach(b => b.onclick = () => {
      const r = st.data.reservations.find(x => x.id === b.dataset.show);
      const fl = st.data.floors.find(fl => fl.tables.some(tb => tb.id === r.tableIds[0]));
      if (fl) ui.floorId = fl.id;
      ui.selection = { kind: 'table', id: r.tableIds[0] };
      st.emit('floor');
    });
    el.querySelectorAll('.res-card').forEach(c => c.addEventListener('dblclick', () => FE.dialogs.reservation(st.data.reservations.find(r => r.id === c.dataset.res))));
  }
};

/* KLOPA floor plan — evening timeline (one row per table, drag to move/resize) */

FE.timeline = {
  el: null, LABEL_W: 132, _scrolledFor: null,

  init(el) { this.el = el; },

  x(min) { const { from } = FE.openRange(); return this.LABEL_W + (min - from) * FE.store.ui.tlZoom; },

  render() {
    const el = this.el; if (!el) return;
    const st = FE.store, ui = st.ui, t = FE.t, z = ui.tlZoom;
    const { from, to } = FE.openRange();
    const step = st.data.settings.step;
    const f = st.floor();
    const date = ui.viewDate;
    const width = this.LABEL_W + (to - from) * z;
    const prevScroll = el.querySelector('.tl-scroll') ? { l: el.querySelector('.tl-scroll').scrollLeft, t: el.querySelector('.tl-scroll').scrollTop } : null;

    // group tables by section
    const groups = [];
    f.sections.forEach(s => groups.push({ sec: s, tables: [] }));
    const none = { sec: null, tables: [] };
    f.tables.forEach(tb => {
      const s = FE.sectionOf(f, tb);
      (s ? groups.find(g => g.sec === s) : none).tables.push(tb);
    });
    if (none.tables.length) groups.push(none);
    groups.forEach(g => g.tables.sort((a, b) => String(a.num).localeCompare(String(b.num), undefined, { numeric: true })));

    let hours = '';
    for (let m = Math.ceil(from / 60) * 60; m <= to; m += 60) hours += `<div class="tl-hour" style="left:${(m - from) * z}px">${FE.hm(m)}</div>`;
    if (z >= 2) for (let m = Math.ceil(from / 30) * 30; m < to; m += 60) if (m % 60) hours += `<div class="tl-half" style="left:${(m - from) * z}px"></div>`;

    const trackBg = `background-image: repeating-linear-gradient(90deg, var(--tl-hour) 0 1px, transparent 1px ${60 * z}px), repeating-linear-gradient(90deg, var(--tl-step) 0 1px, transparent 1px ${step * z}px); background-position: ${((Math.ceil(from / 60) * 60 - from) * z)}px 0, ${((Math.ceil(from / step) * step - from) * z)}px 0;`;
    const blocks=(FE.embed?.blocks || []).filter(block=>block.start<to && block.end>from).map(block=>
      `<span class="tl-block" title="${t('blockedTime')}" style="left:${(Math.max(from,block.start)-from)*z}px;width:${(Math.min(to,block.end)-Math.max(from,block.start))*z}px"></span>`).join('');

    let rows = '';
    groups.forEach(g => {
      if (!g.tables.length) return;
      rows += `<div class="tl-group" style="width:${width}px"><div class="tl-group-name"><i style="background:${g.sec ? g.sec.color : '#94a3b8'}"></i>${FE.esc(g.sec ? g.sec.name : '—')}</div></div>`;
      g.tables.forEach(tb => {
        const list = st.data.reservations.filter(r => r.date === date && r.tableIds.includes(tb.id) && !['cancelled'].includes(r.status));
        const bars = list.map(r => {
          const left = (r.start - from) * z, w = Math.max(r.duration * z, 18);
          const conflict = ['pending','booked','seated'].includes(r.status) && FE.conflicts(r).some(c => c.tableIds.includes(tb.id));
          const joined = r.tableIds.length > 1 ? `<span class="tl-join">⛓ ${FE.esc(r.tableIds.map(FE.tableLabel).join('+'))}</span>` : '';
          return `<div role="button" tabindex="0" class="tl-bar rs-${r.status}${conflict ? ' conflict' : ''}" data-res="${r.id}" data-tid="${tb.id}" style="left:${left}px;width:${w}px" title="${FE.esc(r.name)} · ${FE.hm(r.start)}–${FE.hm(FE.resEnd(r))} · ${r.guests} ${t('guestsShort')}">
            <span class="tl-bar-txt"><b>${FE.esc(r.name)}</b> <span>${r.guests}👤 ${FE.hm(r.start)}</span>${joined}</span>
            ${r.status === 'done' || r.status === 'noshow' || FE.embed && r.status==='seated' ? '' : '<span class="tl-resize" data-resize="1"></span>'}
          </div>`;
        }).join('');
        rows += `<div class="tl-row" style="width:${width}px">
          <div class="tl-label"><b>${FE.esc(tb.num)}</b><span title="${t('seatsCount', { n: tb.seats })}" aria-label="${t('seatsCount', { n: tb.seats })}">${tb.seats}${t('seatsShort')}</span></div>
          <div class="tl-track" data-tid="${tb.id}" style="width:${(to - from) * z}px;${trackBg}">${blocks}${bars}</div>
        </div>`;
      });
    });
    if (!f.tables.length) rows = `<p class="fe-muted pad">${t('noBookings')}</p>`;

    const ref = FE.refNow(date);
    const nowLine = isFinite(ref) && ref >= from && ref <= to ? `<div class="tl-now" style="left:${this.x(ref)}px"><span>${FE.hm(ref)}</span></div>` : '';
    const viewLine = ui.viewMin != null ? `<div class="tl-view" style="left:${this.x(ui.viewMin)}px"><span>${FE.hm(ui.viewMin)}</span></div>` : '';

    el.innerHTML = `
      <div class="tl-toolbar">
        <span class="fe-muted small hide-sm">${t('tapToBook')}</span>
        <div class="btn-row">
          <button type="button" class="fe-btn icon" data-z="-1" title="${t('zoomOut')}">−</button>
          <button type="button" class="fe-btn icon" data-z="1" title="${t('zoomIn')}">＋</button>
          <button type="button" class="fe-btn" data-act="new">＋ ${t('newReservation')}</button>
          <button type="button" class="fe-btn soft" data-act="map">◎ ${t('showOnMap')}</button>
        </div>
      </div>
      <div class="tl-scroll">
        <div class="tl-inner" style="width:${width}px">
          <div class="tl-head" style="width:${width}px"><div class="tl-corner">${FE.esc(f.name)}</div><div class="tl-hours" style="width:${(to - from) * z}px">${hours}</div></div>
          ${rows}
          ${nowLine}${viewLine}
        </div>
      </div>`;

    const scroll = el.querySelector('.tl-scroll');
    const key = date + '|' + ui.floorId + '|' + z;
    if (prevScroll && this._scrolledFor === key) { scroll.scrollLeft = prevScroll.l; scroll.scrollTop = prevScroll.t; }
    else {
      const target = ui.viewMin != null ? ui.viewMin : (isFinite(ref) ? ref : from + 240);
      scroll.scrollLeft = Math.max(0, this.x(target) - this.LABEL_W - 120);
      this._scrolledFor = key;
    }

    el.querySelectorAll('[data-z]').forEach(b => b.onclick = () => {
      const zs = [0.75, 1, 1.5, 2, 3, 4, 6];
      const i = zs.indexOf(ui.tlZoom);
      ui.tlZoom = zs[FE.clamp((i < 0 ? 3 : i) + (+b.dataset.z), 0, zs.length - 1)];
      FE.store.save(); this.render();
    });
    el.querySelector('[data-act=new]').onclick = () => FE.dialogs.reservation(null, {});
    el.querySelector('[data-act=map]').onclick = () => FE.app.setMode('live');
    el.querySelector('.tl-hours').addEventListener('click', (e) => {
      const r = e.currentTarget.getBoundingClientRect();
      const m = from + Math.round((e.clientX - r.left) / z / 5) * 5;
      ui.viewMin = FE.clamp(m, from, to);
      FE.store.emit('time');
    });
    this.bindDrag(scroll);
    scroll.addEventListener('keydown', event=>{
      const id=event.target.closest('.tl-bar')?.dataset.res;
      if (id && ['Enter',' '].includes(event.key)) {
        event.preventDefault(); FE.dialogs.reservation(st.data.reservations.find(r=>r.id===id));
      }
    });
  },

  bindDrag(scroll) {
    const st = FE.store, ui = st.ui;
    const { from } = FE.openRange();
    scroll.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !e.isPrimary) return;
      const bar = e.target.closest('.tl-bar');
      const track = e.target.closest('.tl-track');
      if (!track || e.target.closest('.tl-block')) return;
      const z = ui.tlZoom, step = st.data.settings.step;
      const sx = e.clientX, sy = e.clientY;
      if (!bar) {
        // tap on empty slot -> new booking (only if it was a tap, not a scroll)
        const up = (ev) => {
          if (ev.pointerId !== e.pointerId) return;
          window.removeEventListener('pointerup', up);
          window.removeEventListener('pointercancel', up);
          if (ev.type === 'pointercancel' || Math.hypot(ev.clientX - sx, ev.clientY - sy) > 6) return;
          const r = track.getBoundingClientRect();
          const m = Math.max(Math.ceil(from/step)*step,Math.floor((from+(sx-r.left)/z)/step)*step);
          FE.dialogs.reservation(null, { tableIds: [track.dataset.tid], start: m });
        };
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
        return;
      }
      const res = st.data.reservations.find(r => r.id === bar.dataset.res);
      if (!res) return;
      e.preventDefault();
      const resize = !!e.target.closest('[data-resize]');
      const locked = res.status === 'done' || res.status === 'noshow' || FE.embed && res.status==='seated';
      const d = { res, bar, fromTid: bar.dataset.tid, toTid: bar.dataset.tid, start: res.start, dur: res.duration, moved: false };
      this._dragging = true;
      bar.classList.add('dragging');
      const move = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (!d.moved && Math.hypot(dx, dy) < 5) return;
        if (locked) return;
        d.moved = true;
        const dm = Math.round(dx / z / step) * step;
        if (resize) {
          d.dur = Math.max(step, res.duration + dm);
          bar.style.width = d.dur * z + 'px';
        } else {
          d.start = dm ? Math.round((res.start+dm)/step)*step : res.start;
          bar.style.left = (d.start - from) * z + 'px';
          const under = document.elementFromPoint(ev.clientX, ev.clientY);
          const tr = under && under.closest('.tl-track');
          if (tr && tr.dataset.tid !== d.toTid && (tr.dataset.tid === d.fromTid || !res.tableIds.includes(tr.dataset.tid))) {
            d.toTid = tr.dataset.tid; tr.appendChild(bar);
          }
        }
        const lbl = bar.querySelector('.tl-bar-txt span');
        if (lbl) lbl.textContent = `${res.guests}👤 ${FE.hm(d.start)}${resize ? '–' + FE.hm(d.start + d.dur) : ''}`;
      };
      const up = event => {
        if (event.pointerId !== e.pointerId) return;
        this._dragging = false;
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        bar.classList.remove('dragging');
        if (event.type==='pointercancel') { this.render(); return; }
        if (!d.moved) { FE.dialogs.reservation(res); return; }
        if (FE.embed?.reschedule) {
          const ids=res.tableIds.map(id=>id===d.fromTid?d.toTid:id);
          FE.embed.reschedule(res,d.start,d.dur,ids);
          this.render();
          return;
        }
        res.start = d.start; res.duration = d.dur;
        if (d.toTid !== d.fromTid) res.tableIds = res.tableIds.map(id => id === d.fromTid ? d.toTid : id);
        st.changed();
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    });
  }
};

/* KLOPA floor plan — reservation dialog. Settings are in js/floor/bridge.js. */

FE.dialogs = {
  dlg() { return FE.el('dlg'); },
  open(html, cls) {
    const d = this.dlg();
    d.className = cls || '';
    d.innerHTML = html;
    if (!d.open) d.showModal();
    return d;
  },
  close() { const d = this.dlg(); if (d.open) d.close(); },

  timeOptions(selected, { from, to } = FE.openRange(), keepSelected = true) {
    const step = FE.store.data.settings.step;
    const opts = [];
    let hasSel = false;
    for (let m = Math.ceil(from/step)*step; m < to; m += step) { opts.push(m); if (m === selected) hasSel = true; }
    if (keepSelected && selected != null && !hasSel) { opts.push(selected); opts.sort((a, b) => a - b); }
    return opts.map(m => `<option value="${m}" ${m === selected ? 'selected' : ''}>${FE.hm(m)}${m >= 1440 ? ' (+1)' : ''}</option>`).join('');
  },

  /** open the reservation editor. res = existing reservation or null; preset = { tableIds, start, date } */
  reservation(res, preset) {
    const st = FE.store, t = FE.t, s = st.data.settings;
    const isNew = !res;
    const integrated = Boolean(FE.embed?.saveReservation);
    const readOnly = integrated && res && !['pending','booked'].includes(res.status);
    const r = res ? FE.clone(res) : Object.assign({
      id: FE.uid('r'), tableIds: [], date: st.ui.viewDate, name: '', phone: '', guests: 2, note: '', status: 'booked',
      start: Math.ceil(FE.viewTime() / s.step) * s.step, duration: s.defaultDuration
    }, preset || {});

    const floorsHtml = st.data.floors.map(f => {
      const groups = new Map();
      f.tables.slice().sort((a, b) => String(a.num).localeCompare(String(b.num), undefined, { numeric: true })).forEach(tb => {
        const sec = FE.sectionOf(f, tb); const key = sec ? sec.name : '—';
        if (!groups.has(key)) groups.set(key, { color: sec ? sec.color : '#94a3b8', items: [] });
        groups.get(key).items.push(tb);
      });
      return `<div class="tp-floor"><div class="tp-floor-name">${FE.esc(f.name)}</div>` + [...groups.entries()].map(([name, g]) =>
        `<div class="tp-group"><span class="tp-sec"><i style="background:${g.color}"></i>${FE.esc(name)}</span>
          <div class="tp-chips">${g.items.map(tb => `<button type="button" class="tchip ${r.tableIds.includes(tb.id) ? 'on' : ''}" data-tid="${FE.esc(tb.id)}" ${integrated && tb.reservable===false?'disabled':''}>${FE.esc(tb.num)}<small>${tb.seats}</small></button>`).join('')}</div></div>`).join('') + '</div>';
    }).join('');

    const d = this.open(`
      <form method="dialog" class="dlg-form" novalidate>
        <div class="dlg-head"><h3>${t('reservation')}</h3><button type="button" class="fe-btn icon ghost" data-x>✕</button></div>
        <div class="dlg-body">
          <div class="grid2">
            <label class="fe-field"><span>${t('guestName')}</span><input name="name" value="${FE.esc(r.name)}" autocomplete="off" required></label>
            <label class="fe-field"><span>${t('phone')}</span><input name="phone" type="tel" value="${FE.esc(r.phone)}" autocomplete="off"></label>
          </div>
          <div class="grid4">
            <label class="fe-field"><span>${t('guests')}</span><input name="guests" type="number" min="1" max="200" value="${r.guests}"></label>
            <label class="fe-field"><span>${t('date')}</span><input name="date" type="date" value="${r.date}"></label>
            <label class="fe-field"><span>${t('time')}</span><select name="start">${this.timeOptions(r.start)}</select></label>
            <label class="fe-field"><span>${t('duration')}</span><input name="duration" type="number" min="15" step="15" value="${r.duration}"></label>
          </div>
          <div class="fe-field"><span>${t('tablesJoin')}</span><div class="table-picker">${floorsHtml}</div></div>
          <label class="fe-field"><span>${t('note')}</span><textarea name="note" rows="2">${FE.esc(r.note)}</textarea></label>
          ${isNew ? '' : `<label class="fe-field"><span>${t('status')}</span><select name="status">${(integrated ? (readOnly?[r.status]:r.status==='pending'?['pending','booked']:['booked']) : ['booked','seated','done','noshow','cancelled']).map(x => `<option value="${x}" ${r.status === x ? 'selected' : ''}>${t('rs_' + x)}</option>`).join('')}</select></label>`}
          <div class="warn-box" hidden></div>
        </div>
        <div class="dlg-foot">
          ${isNew || readOnly ? '<span></span>' : `<button type="button" class="fe-btn danger ghost" data-del>${t(integrated?'cancelBooking':'deleteRes')}</button>`}
          <div class="btn-row"><button type="button" class="fe-btn" data-x>${t(readOnly?'close':'cancel')}</button>${readOnly?'':`<button type="submit" class="fe-btn primary">${t('save')}</button>`}</div>
        </div>
      </form>`, 'dlg-res');

    const form = d.querySelector('form');
    const warn = d.querySelector('.warn-box');
    const dateField=form.elements.date, timeField=form.elements.start;
    if (readOnly) form.querySelectorAll('input, select, textarea, .tchip').forEach(field=>field.disabled=true);
    let sending=false;
    const error = text => { warn.hidden=false; warn.textContent=text; };
    const reply = text => {
      if (!form.isConnected || !d.open) return;
      sending=false;
      if (text) error(text); else this.close();
    };
    const read = () => {
      const fd = new FormData(form);
      return Object.assign({}, r, {
        name: fd.get('name').trim(), phone: fd.get('phone').trim(), guests: Math.max(1, parseInt(fd.get('guests'), 10) || 1),
        date: fd.get('date') || r.date, start: parseInt(fd.get('start'), 10), duration: Math.max(15, parseInt(fd.get('duration'), 10) || s.defaultDuration),
        note: fd.get('note').trim(), status: fd.get('status') || r.status,
        tableIds: [...d.querySelectorAll('.tchip.on')].map(b => b.dataset.tid)
      });
    };
    const check = () => {
      const x = read(), msgs = [];
      if (x.tableIds.length) {
        const seats = FE.seatsOf(x.tableIds);
        if (x.guests > seats) msgs.push(t('capacityWarn', { g: x.guests, s: seats }));
        if (['booked', 'seated'].includes(x.status)) {
          FE.conflicts(x).forEach(c => msgs.push(t('conflictWarn', { t: c.tableIds.filter(id => x.tableIds.includes(id)).map(FE.tableLabel).join(', ') }) + ` (${FE.hm(c.start)} ${FE.esc(c.name)})`));
        }
      }
      warn.hidden = !msgs.length;
      warn.innerHTML = msgs.map(m => '⚠ ' + m).join('<br>');
    };
    d.querySelectorAll('.tchip').forEach(b => b.onclick = () => { b.classList.toggle('on'); check(); });
    form.addEventListener('input', check);
    form.addEventListener('change', check);
    if (integrated && !readOnly) {
      const loadHours=()=>{
        const date=dateField.value;
        if (!date) return;
        timeField.disabled=true;
        FE.embed.bookingHours(date,range=>{
          if (!form.isConnected || dateField.value!==date) return;
          const selected=Number(timeField.value);
          timeField.innerHTML=this.timeOptions(selected,range,!isNew && date===r.date);
          timeField.disabled=false;
          check();
        });
      };
      dateField.addEventListener('change',loadHours);
      loadHours();
    }
    if (!readOnly) check(); // switched-off fields cannot be read
    d.querySelectorAll('[data-x]').forEach(b => b.onclick = () => this.close());
    const del = d.querySelector('[data-del]');
    if (del) del.onclick = () => {
      if (integrated) {
        if (del.dataset.confirm!== 'yes') { del.dataset.confirm='yes'; del.textContent=t('confirmCancelBooking'); return; }
        if (!sending) { sending=true; FE.embed.cancelReservation(r.id,reply); }
        return;
      }
      if (!confirm(t('confirmDeleteRes'))) return;
      st.data.reservations = st.data.reservations.filter(x => x.id !== r.id);
      this.close(); st.changed();
    };
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (readOnly || sending || timeField.disabled) return;
      const x = read();
      if (integrated) {
        if (!x.name) return error(t('nameRequired'));
        if (!x.tableIds.length) return error(t('pickAtLeastOneTable'));
        sending=true;
        FE.embed.saveReservation(x,res || null,reply);
        return;
      }
      if (!x.name) { alert(t('nameRequired')); return; }
      if (!x.tableIds.length) { alert(t('pickAtLeastOneTable')); return; }
      const i = st.data.reservations.findIndex(o => o.id === x.id);
      if (i >= 0) st.data.reservations[i] = x; else st.data.reservations.push(x);
      this.close(); st.changed();
    });
    setTimeout(() => { const n = form.querySelector('[name=name]'); if (isNew && n && !('ontouchstart' in window)) n.focus(); }, 30);
  }
};

/* KLOPA floor plan — shell: toolbars, modes and wiring. The page around it is in js/floor/bridge.js. */

FE.ICONS = {
  select: '<path d="M5 3l14 8-6 1.5L10 19z"/>',
  rect: '<rect x="4" y="5" width="16" height="14" rx="2" stroke-dasharray="3 2"/>',
  poly: '<path d="M4 5h9v6h7v8H4z" stroke-dasharray="3 2"/>',
  square: '<rect x="6" y="6" width="12" height="12" rx="2"/><circle cx="12" cy="3" r="1.3"/><circle cx="12" cy="21" r="1.3"/>',
  rectT: '<rect x="3" y="7" width="18" height="10" rx="2"/><circle cx="8" cy="4" r="1.3"/><circle cx="16" cy="4" r="1.3"/><circle cx="8" cy="20" r="1.3"/><circle cx="16" cy="20" r="1.3"/>',
  round: '<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="2.8" r="1.3"/><circle cx="12" cy="21.2" r="1.3"/><circle cx="2.8" cy="12" r="1.3"/><circle cx="21.2" cy="12" r="1.3"/>',
  wall: '<rect x="2" y="10" width="20" height="4" fill="currentColor"/>',
  door: '<path d="M4 20h16M6 20V6a14 14 0 0 1 14 14"/>',
  window: '<rect x="2" y="10" width="20" height="4"/><path d="M12 10v4"/>',
  bar: '<rect x="3" y="8" width="18" height="8" rx="2"/><path d="M7 8v8M12 8v8M17 8v8" opacity=".4"/>',
  plant: '<circle cx="12" cy="13" r="7"/><path d="M12 6c-2 3-2 6 0 9 2-3 2-6 0-9z"/>',
  text: '<path d="M5 6h14M12 6v13"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
  grid: '<path d="M4 4h16v16H4zM4 10h16M4 16h16M10 4v16M16 4v16" opacity=".8"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  full: '<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/><path d="M4 4l6 6M20 4l-6 6M4 20l6-6M20 20l-6-6" opacity=".5"/>',
  actual: '<rect x="5" y="5" width="14" height="14" rx="2" stroke-dasharray="2 2"/>'
};
FE.icon = (n) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${FE.ICONS[n] || ''}</svg>`;

FE.app = {
  init() {
    FE.store.init();
    FE.canvas.init(FE.el('floor'));
    FE.timeline.init(FE.el('timelineView'));
    if (!this.wired) { // once per page: the floor plan is mounted again after every page render
      this.wired = true;
      FE.store.on((what) => this.onChange(what));
      document.addEventListener('keydown', (e) => {
        if (!FE.root?.isConnected || FE.el('dlg').open || document.querySelector('#modal[open]')) return;
        if (FE.store.ui.mode === 'edit') FE.editor.onKey(e);
        else if (e.key === 'Escape' && FE.store.ui.moveFrom) FE.live.cancelMove();
      });
      // keep clock-driven views fresh
      setInterval(() => {
        const ui = FE.store.ui;
        if (FE.root?.isConnected && ui.mode !== 'edit' && ui.viewMin == null && !FE.timeline._dragging) this.onChange('tick');
      }, 30000);
      document.addEventListener('fullscreenchange', () => setTimeout(() => FE.root?.isConnected && FE.canvas.fit(), 60));
    }
    this.setMode(FE.store.ui.mode, true);
  },

  setMode(mode, first) {
    const ui = FE.store.ui;
    ui.mode = mode;
    ui.selection = null; ui.moveFrom = null;
    FE.editor.poly = null; FE.canvas.preview = null; ui.tool = 'select';
    FE.canvas.handler = mode === 'edit' ? FE.editor : FE.live;
    FE.root.dataset.mode = mode;
    FE.store.save();
    this.renderChrome();
    this.renderMain(true);
    if (first) setTimeout(() => FE.canvas.ensureFitted(), 30);
  },

  onChange(what) {
    if (what === 'panel-live') { if (FE.store.ui.mode === 'edit') FE.editor.refreshPanelLive(FE.el('panel')); return; }
    this.renderChrome();
    this.renderMain(what === 'floor');
    if (what === 'selection' || what === 'floor') this.keepSelectionVisible();
  },

  /** phone: the bottom sheet covers the lower part of the map — pan so the picked item stays visible */
  keepSelectionVisible() {
    const sel = FE.store.ui.selection;
    if (!sel || window.innerWidth > 820 || FE.store.ui.mode !== 'live') return;
    const it = FE.findItem(sel.kind, sel.id); if (!it) return;
    const c = sel.kind === 'section' ? (b => ({ x: (b.x1 + b.x2) / 2, y: (b.y1 + b.y2) / 2 }))(FE.polyBounds(it.points)) : it;
    const cv = FE.canvas, r = cv.svg.getBoundingClientRect();
    const visibleBottom = Math.min(r.bottom, window.innerHeight * 0.38) - r.top;
    const sy = c.y * cv.view.k + cv.view.y, sx = c.x * cv.view.k + cv.view.x;
    let moved = false;
    if (sy > visibleBottom - 30 || sy < 20) { cv.view.y += (Math.max(60, visibleBottom / 2)) - sy; moved = true; }
    if (sx < 20 || sx > r.width - 20) { cv.view.x += r.width / 2 - sx; moved = true; }
    if (moved) { cv.applyView(); cv.render(); }
  },

  renderMain(floorChanged) {
    const ui = FE.store.ui;
    const isTl = ui.mode === 'timeline';
    FE.el('stage').hidden = isTl;
    FE.el('timelineView').hidden = !isTl;
    if (isTl) FE.timeline.render();
    else {
      FE.canvas.render();
      if (floorChanged) requestAnimationFrame(() => FE.canvas.ensureFitted());
    }
    this.renderPanel();
  },

  renderPanel() {
    const el = FE.el('panel');
    const mode = FE.store.ui.mode;
    if (mode === 'edit') FE.editor.renderPanel(el);
    else if (mode === 'live') FE.live.renderPanel(el);
    else el.innerHTML = '';
    const hasSel = !!FE.store.ui.selection || !!FE.store.ui.moveFrom;
    if (hasSel && !this._hadSel) FE.root.classList.add('sheet-open');      // phone: open the sheet when something is picked
    if (!hasSel && this._hadSel) FE.root.classList.remove('sheet-open');
    this._hadSel = hasSel;
  },

  renderChrome() {
    const st = FE.store, ui = st.ui, t = FE.t;
    // date
    const dateCtl = FE.el('dateCtl');
    dateCtl.hidden = ui.mode === 'edit';
    const di = FE.el('dateInput');
    di.value = ui.viewDate;
    di.onchange = () => { if (di.value) { ui.viewDate = di.value; ui.viewMin = null; ui.selection = null; st.emit('date'); } };
    dateCtl.querySelectorAll('[data-day]').forEach(b => b.onclick = () => {
      const d = new Date(ui.viewDate + 'T12:00:00'); d.setDate(d.getDate() + (+b.dataset.day));
      ui.viewDate = d.getFullYear() + '-' + FE.pad(d.getMonth() + 1) + '-' + FE.pad(d.getDate());
      ui.viewMin = null; ui.selection = null; st.emit('date');
    });
    const todayBtn = FE.el('todayBtn');
    todayBtn.textContent = t('today');
    todayBtn.hidden = ui.viewDate === FE.todayStr();
    todayBtn.onclick = () => { ui.viewDate = FE.todayStr(); ui.viewMin = null; st.emit('date'); };

    // settings
    const sb = FE.el('settingsBtn');
    sb.innerHTML = FE.icon('gear'); sb.title = t('settings');
    sb.onclick = () => FE.settings();

    // floors
    const ft = FE.el('floorTabs');
    ft.innerHTML = st.data.floors.map(f => `<button type="button" class="${f.id === ui.floorId ? 'on' : ''}" data-floor="${f.id}">${FE.esc(f.name)}</button>`).join('') +
      (ui.mode === 'edit' ? `<button type="button" class="add" data-addfloor title="${t('addFloor')}">＋</button>` : '');
    ft.querySelectorAll('[data-floor]').forEach(b => b.onclick = () => {
      if (ui.floorId === b.dataset.floor) return;
      ui.floorId = b.dataset.floor; ui.selection = null; if (ui.mode !== 'live') ui.moveFrom = null; // guests can move to another floor FE.editor.poly = null; FE.canvas.preview = null;
      st.save(); st.emit('floor');
    });
    const af = ft.querySelector('[data-addfloor]'); if (af) af.onclick = () => FE.editor.addFloor();

    this.renderEditTools();
    this.renderTimeTools();
    this.renderViewCtl();

    // hint
    const hint = FE.el('hint');
    let h = '';
    if (ui.mode === 'edit' && ui.tool === 'rect') h = t('rectHint');
    if (ui.mode === 'edit' && ui.tool === 'poly') h = t('polyHint');
    if (ui.moveFrom) h = t('pickTargetTable');
    hint.textContent = h; hint.hidden = !h;
  },

  renderEditTools() {
    const ui = FE.store.ui, t = FE.t;
    const el = FE.el('editTools');
    el.hidden = ui.mode !== 'edit';
    if (el.hidden) return;
    const tb = (attrs, icon, label, on) => `<button type="button" class="tool ${on ? 'on' : ''}" ${attrs} title="${label}">${FE.icon(icon)}<span>${label}</span></button>`;
    el.innerHTML = `
      <div class="tool-group">
        ${tb('data-tool="select"', 'select', t('tool_select'), ui.tool === 'select')}
        ${tb('data-tool="rect"', 'rect', t('tool_rect'), ui.tool === 'rect')}
        ${tb('data-tool="poly"', 'poly', t('tool_poly'), ui.tool === 'poly')}
      </div>
      <div class="tool-group">
        ${tb('data-table="square"', 'square', t('add_square'))}
        ${tb('data-table="rect"', 'rectT', t('add_rect'))}
        ${tb('data-table="round"', 'round', t('add_round'))}
      </div>
      <div class="tool-group">
        ${['wall', 'door', 'window', 'bar', 'plant', 'text'].map(o => tb(`data-obj="${o}"`, o, t('add_' + o))).join('')}
      </div>
      <div class="tool-group">
        ${tb('data-act="undo"' + (FE.store.undoStack.length ? '' : ' disabled'), 'undo', t('undo'))}
        ${tb('data-act="redo"' + (FE.store.redoStack.length ? '' : ' disabled'), 'redo', t('redo'))}
        ${tb('data-act="snap"', 'grid', t('snap'), ui.snap)}
      </div>`;
    el.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => FE.editor.setTool(b.dataset.tool));
    el.querySelectorAll('[data-table]').forEach(b => b.onclick = () => FE.editor.addTable(b.dataset.table));
    el.querySelectorAll('[data-obj]').forEach(b => b.onclick = () => FE.editor.addObject(b.dataset.obj));
    el.querySelector('[data-act=undo]').onclick = () => FE.store.undo();
    el.querySelector('[data-act=redo]').onclick = () => FE.store.redo();
    el.querySelector('[data-act=snap]').onclick = () => { ui.snap = !ui.snap; FE.store.save(); this.renderEditTools(); };
  },

  renderTimeTools() {
    const st = FE.store, ui = st.ui, t = FE.t;
    const el = FE.el('timeTools');
    el.hidden = ui.mode === 'edit';
    if (el.hidden) return;
    const { from, to } = FE.openRange();
    const T = FE.viewTime();
    const following = ui.viewMin == null;
    const prev = el.querySelector('input[type=range]');
    if (prev && document.activeElement === prev && el.dataset.mode === ui.mode) { // don't rebuild while the user drags the slider
      el.querySelector('.time-val').textContent = FE.hm(T);
      return;
    }
    el.dataset.mode = ui.mode;
    el.innerHTML = `
      <div class="time-ctl">
        <span class="time-val ${following ? 'live' : ''}">${following && isFinite(FE.refNow(ui.viewDate)) ? '● ' : ''}${FE.hm(T)}</span>
        <input type="range" min="${from}" max="${to}" step="5" value="${FE.clamp(T, from, to)}" aria-label="${t('time')}">
        <button type="button" class="fe-btn sm ${following ? 'hidden' : ''}" data-now>${t('now')}</button>
      </div>
      <div class="fe-legend">
        <span class="lg st-free"><i></i>${t('st_free')}</span>
        <span class="lg st-reserved"><i></i>${t('st_reserved')}</span>
        <span class="lg st-occupied"><i></i>${t('st_occupied')}</span>
      </div>`;
    const range = el.querySelector('input[type=range]');
    range.addEventListener('input', () => {
      ui.viewMin = +range.value;
      el.querySelector('.time-val').textContent = FE.hm(ui.viewMin);
      el.querySelector('.time-val').classList.remove('live');
      el.querySelector('[data-now]').classList.remove('hidden');
      if (ui.mode === 'timeline') FE.timeline.render(); else { FE.canvas.render(); this.renderPanel(); }
    });
    el.querySelector('[data-now]').onclick = () => { ui.viewMin = null; st.emit('time'); };
  },

  renderViewCtl() {
    const t = FE.t;
    const el = FE.el('viewCtl');
    el.innerHTML = `
      <button type="button" class="fe-btn icon" data-v="out" title="${t('zoomOut')}">−</button>
      <span id="fe-zoomLabel" class="zoom-label">${Math.round(FE.canvas.view.k * 100)}%</span>
      <button type="button" class="fe-btn icon" data-v="in" title="${t('zoomIn')}">＋</button>
      <button type="button" class="fe-btn" data-v="fit" title="${t('fit')}">${FE.icon('fit')}<span class="hide-sm">${t('fit')}</span></button>
      <button type="button" class="fe-btn" data-v="actual" title="${t('actualSize')}">${FE.icon('actual')}<span class="hide-sm">${t('actualSize')}</span></button>
      <button type="button" class="fe-btn icon" data-v="full" title="${t('fullscreen')}">${FE.icon('full')}</button>`;
    el.querySelector('[data-v=out]').onclick = () => FE.canvas.zoomCenter(1 / 1.2);
    el.querySelector('[data-v=in]').onclick = () => FE.canvas.zoomCenter(1.2);
    el.querySelector('[data-v=fit]').onclick = () => FE.canvas.fit();
    el.querySelector('[data-v=actual]').onclick = () => FE.canvas.actualSize();
    el.querySelector('[data-v=full]').onclick = () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else FE.root.requestFullscreen?.();
    };
  }
};


/* KLOPA floor plan — puts the floor plan into the page and connects it to KLOPA.
   KLOPA draws an empty <div class="fe-root"> (floorEngineFrame in js/core/floor-engine.js); this file fills it after every page render.
   The floor plan asks KLOPA through floorHost(), and KLOPA answers through FE.receive(). Both copy the data,
   so the plan never changes KLOPA's data before KLOPA has checked it.
   Modes: workspace = Reservations (Uživo, Kalendar, Stolovi za rezervacije), pick = a guest picks a table in the booking form. */

FE.el = id => FE.root ? FE.root.querySelector('#fe-' + id) : null;
FE.t = (key, vars) => t('fe.' + key, vars);

FE.markup = () => `
  <header class="topbar">
    <div class="date-ctl" id="fe-dateCtl">
      <button type="button" class="fe-btn icon" data-day="-1" aria-label="-1">‹</button>
      <input type="date" id="fe-dateInput" aria-label="${FE.t('date')}">
      <button type="button" class="fe-btn icon" data-day="1" aria-label="+1">›</button>
      <button type="button" class="fe-btn sm" id="fe-todayBtn"></button>
    </div>
    <div class="top-right"><button type="button" class="fe-btn icon" id="fe-settingsBtn"></button></div>
  </header>
  <div class="subbar">
    <div class="floor-tabs" id="fe-floorTabs"></div>
    <div class="tools" id="fe-editTools" hidden></div>
    <div class="time-tools" id="fe-timeTools"></div>
  </div>
  <div class="main">
    <section class="stage" id="fe-stage">
      <svg id="fe-floor" class="floor" xmlns="http://www.w3.org/2000/svg"></svg>
      <div class="view-ctl" id="fe-viewCtl"></div>
      <div class="hint" id="fe-hint" hidden></div>
    </section>
    <section class="fe-timeline" id="fe-timelineView" hidden></section>
    <aside class="panel-wrap" id="fe-panelWrap">
      <button type="button" class="panel-handle" id="fe-panelHandle" aria-label="${FE.t('properties')}"><span></span></button>
      <div class="fe-panel" id="fe-panel"></div>
    </aside>
  </div>
  <dialog id="fe-dlg"></dialog>`;

(() => {
  const workspace = () => FE.embed.mode === 'workspace';
  /** To KLOPA. Like a message: later, and with a copy of the data. */
  const send = (type, values = {}) => {
    const root = FE.root, message = structuredClone({ floorEngine: type, ...values });
    queueMicrotask(() => floorHost(root, message));
  };
  const start = FE.app.init.bind(FE.app);
  let initialized = false, dirty = false, saving = false, saveStatus = '', requestId = 0;
  const requests = new Map();
  FE.embed = { mode: 'workspace', available: new Set(), selected: new Set(), blocks: [], pick(id) {
    if (FE.embed.available.has(id)) send('select', { id });
  } };

  /** Fills a new .fe-root. The plan keeps its floor, zoom and undo steps while it shows the same venue in the same mode. */
  FE.mount = root => {
    root.dataset.mounted = '';
    const mode = root.dataset.floorMode, key = mode + ':' + root.dataset.venue;
    if (FE.mountKey !== key) {
      FE.mountKey = key;
      Object.assign(FE.store.ui, { floorId: null, selection: null, moveFrom: null, viewMin: null, tool: 'select' });
      FE.store.undoStack = []; FE.store.redoStack = [];
      FE.canvas._fitted = {}; FE.canvas.view = { x: 0, y: 0, k: 1 };
    }
    FE.root = root; FE.embed.mode = mode; initialized = false;
    if (saving) saving = false; // the old plan's answer will not come back to this one
    root.innerHTML = FE.markup();
    root.dataset.mode = FE.store.ui.mode;
    FE.el('panelHandle').onclick = () => root.classList.toggle('sheet-open');
    send('ready');
  };

  function showSaveStatus(text, error = false) {
    saveStatus = text;
    const field = FE.el('layoutSaveStatus');
    if (field) { field.textContent = text; field.classList.toggle('save-error', error); }
  }
  function saveLayout() {
    if (saving || !dirty) return;
    saving = true; dirty = false;
    showSaveStatus(FE.t('layoutSaving'));
    send('dirty');
    send('save', { request: ++requestId, floors: FE.store.data.floors });
  }
  const changed = FE.store.changed.bind(FE.store);
  FE.store.changed = what => {
    changed(what);
    if (!workspace() || FE.store.ui.mode !== 'edit') return;
    dirty = true;
    showSaveStatus(FE.t('layoutSaving'));
    saveLayout();
  };
  const booking = (action, values) => send('booking', { action, ...values });
  function ask(type, values, reply) {
    const request = ++requestId;
    requests.set(request, reply);
    send(type, { ...values, request });
  }
  FE.embed.reschedule = (res, start, duration, tableIds) => booking('reschedule', { id: res.id, start, duration, tableIds, expected: res });
  FE.embed.saveReservation = (reservation, expected, reply) => ask('booking', { action: 'saveReservation', reservation, expected }, reply);
  FE.embed.cancelReservation = (id, reply) => ask('booking', { action: 'cancelReservation', id }, reply);
  FE.embed.bookingHours = (date, reply) => ask('booking-hours', { date }, reply);
  FE.live.seatWalkIn = (table, guests) => booking('walkin', { id: table.id, guests });
  FE.live.seat = res => { if (res) booking('seat', { id: res.id }); };
  FE.live.finish = res => { if (res) booking('finish', { id: res.id }); };
  FE.live.setStatus = (res, status) => { if (res && status === 'noshow') booking('noshow', { id: res.id }); };
  FE.live.finishMove = target => {
    const ui = FE.store.ui, move = ui.moveFrom;
    if (!move) return;
    const problem = FE.live.moveCheck(target);
    if (problem === 'same') return FE.live.cancelMove();
    if (problem) return UI.toast(FE.t(problem, { t: FE.tableLabel(target) })); // stay in move mode, pick another table
    const res = FE.store.data.reservations.find(row => row.id === move.resId);
    ui.moveFrom = null; ui.selection = { kind: 'table', id: target }; FE.store.emit('move');
    booking('move', { id: res.id, expected: res, tableIds: res.tableIds.map(id => id === move.fromTableId ? target : id) });
  };

  const setMode = FE.app.setMode.bind(FE.app);
  FE.app.setMode = (next, first) => {
    if (workspace() && !['edit', 'live', 'timeline'].includes(next)) return;
    setMode(workspace() ? next : 'pick', first);
    if (workspace()) send('view', { view: next });
    else FE.canvas.handler = { tap: (_, hit) => { if (hit?.kind === 'table') FE.embed.pick(hit.id); } };
  };
  const renderChrome = FE.app.renderChrome.bind(FE.app);
  FE.app.renderChrome = () => {
    const previousDate = FE.store.ui.viewDate;
    renderChrome();
    const settings = FE.el('settingsBtn'), ui = FE.store.ui;
    settings.hidden = !workspace();
    if (!workspace()) return;
    FE.el('timeTools').hidden = ui.mode !== 'live';
    for (const control of FE.el('dateCtl').querySelectorAll('button,input')) {
      const key = control.tagName === 'INPUT' ? 'onchange' : 'onclick', handler = control[key];
      control[key] = event => {
        handler?.(event);
        if (ui.viewDate !== previousDate) send('day', { date: ui.viewDate });
      };
    }
    let status = FE.el('layoutSaveStatus');
    if (!status) {
      status = document.createElement('span');
      status.id = 'fe-layoutSaveStatus'; status.setAttribute('role', 'status');
      settings.before(status);
    }
    status.hidden = ui.mode !== 'edit';
    status.textContent = saveStatus;
  };

  /** Settings of the floor plan. They are KLOPA settings of this venue, so the list, the guest form and the plan agree. */
  FE.settings = () => {
    if (!workspace()) return;
    const t = FE.t, s = FE.store.data.settings, hours = FE.embed.hours;
    const options = (list, value, label = n => n) => list.map(n => `<option value="${n}" ${+value === n ? 'selected' : ''}>${label(n)}</option>`).join('');
    const dialog = FE.dialogs.open(`<form class="dlg-form" data-settings>
      <div class="dlg-head"><h3>${t('settings')}</h3><button type="button" class="fe-btn icon ghost" data-close aria-label="${t('close')}">✕</button></div>
      <div class="dlg-body fe-settings-list">
        <h4>${t('setBooking')}</h4>
        <p class="fe-settings-note">${hours ? t('openHours', hours) : t('closedDay')} ${t('openHoursHint')} <a href="${around.settings}">${t('openHoursLink')}</a>.</p>
        <div class="grid2">
          <label class="fe-field"><span>${t('defaultDuration')}</span><select name="hold">${options([60, 90, 120, 150, 180, 240], s.defaultDuration)}</select><small class="fe-muted">${t('holdHint')}</small></label>
          <label class="fe-field"><span>${t('soonWindow')}</span><select name="soon">${options([0, 15, 30, 45, 60, 90, 120], s.soonMinutes)}</select></label>
        </div>
        <p class="fe-settings-note">${t('stepInfo', { n: s.step })}</p>
        <h4>${t('setLayout')}</h4>
        <label class="fe-field"><span>${t('gridSize')}</span><select name="grid">${options([5, 10, 20, 25], s.gridSize)}</select></label>
        <h4>${t('setData')}</h4>
        <p class="fe-settings-note">${t('layoutImportHint')}</p>
        <div class="btn-row wrap">
          <label class="fe-btn">⭱ ${t('importJson')}<input type="file" accept=".json,application/json" hidden></label>
          <button type="button" class="fe-btn" data-export>⭳ ${t('exportJson')}</button>
        </div>
        <p data-error role="status" class="fe-settings-note"></p>
      </div>
      <div class="dlg-foot"><span></span><div class="btn-row"><button type="button" class="fe-btn" data-close>${t('cancel')}</button><button type="submit" class="fe-btn primary">${t('save')}</button></div></div>
    </form>`, 'dlg-settings');
    const form = dialog.querySelector('form'), note = dialog.querySelector('[data-error]');
    dialog.querySelectorAll('[data-close]').forEach(button => button.onclick = () => FE.dialogs.close());
    form.onsubmit = event => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(form));
      ask('settings', values, error => {
        if (error) { note.textContent = error; return; }
        FE.dialogs.close();
      });
    };
    dialog.querySelector('[data-export]').onclick = () => {
      const file = new Blob([JSON.stringify({ floors: FE.store.data.floors }, null, 2)], { type: 'application/json' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file); link.download = 'klopa-floor-plan.json'; link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    };
    dialog.querySelector('input[type=file]').onchange = async event => {
      const file = event.target.files[0];
      if (!file) return;
      try {
        if (file.size > 2_000_000) throw Error('file too large');
        send('import', { floors: JSON.parse(await file.text()).floors });
      } catch { note.textContent = t('importFail'); }
    };
  };

  /** From KLOPA. */
  FE.receive = message => {
    const type = message?.floorEngine;
    if (type === 'init' && !initialized) {
      initialized = true;
      FE.store.init = () => {
        const ui = FE.store.ui, previous = ui.floorId;
        FE.store.data = FE.migrate(message.plan);
        ui.floorId = FE.store.data.floors.some(floor => floor.id === previous) ? previous : FE.store.data.floors[0].id;
        ui.selection = null; ui.moveFrom = null;
        if (workspace()) {
          ui.mode = message.view || 'live';
          ui.viewDate = message.day.date;
          FE.embed.blocks = message.day.blocks;
          FE.embed.hours = message.day.hours;
        }
        FE.store._fixFloor();
      };
      FE.embed.available = new Set(message.available); FE.embed.selected = new Set(message.selected);
      start();
    }
    if (!initialized) return;
    if (type === 'mode' && workspace()) FE.app.setMode(message.view);
    if (type === 'new-dialog' && workspace()) FE.dialogs.reservation(null, {});
    if (type === 'layout-result' && workspace()) {
      saving = false;
      if (message.error) { dirty = true; showSaveStatus(message.error, true); }
      else if (dirty) saveLayout();
      else showSaveStatus(message.notice);
    }
    if (type === 'layout-import' && workspace()) {
      if (message.error) {
        const note = FE.dialogs.dlg().querySelector('[data-error]');
        if (note) note.textContent = message.error;
        return;
      }
      FE.dialogs.close();
      FE.store.checkpoint();
      FE.store.data.floors = message.floors;
      FE.store.ui.floorId = message.floors[0].id;
      FE.store.ui.selection = null; FE.canvas._fitted = {};
      FE.store.changed('floor');
    }
    if (type === 'reply') {
      requests.get(message.request)?.(message.error ?? message.range);
      requests.delete(message.request);
    }
    if (type === 'settings-result') {
      Object.assign(FE.store.data.settings, message.settings);
      FE.store.emit('settings');
    }
    if (type === 'refresh' && workspace() && (message.changeDate || FE.store.ui.viewDate === message.day.date)) {
      if (message.changeDate) { FE.store.ui.viewDate = message.day.date; FE.store.ui.viewMin = null; }
      FE.store.data.reservations = message.day.reservations;
      Object.assign(FE.store.data.settings, message.day.settings);
      FE.embed.blocks = message.day.blocks;
      FE.embed.hours = message.day.hours;
      if (!FE.timeline._dragging && !FE.editor.drag && FE.store.ui.mode !== 'edit') FE.store.emit('refresh');
    }
    if (type === 'selection' && FE.embed.mode === 'pick') {
      FE.embed.selected = new Set(message.selected);
      const focused = document.activeElement?.dataset.id;
      FE.canvas.render();
      if (focused) [...FE.root.querySelectorAll('.tbl[tabindex]')].find(el => el.dataset.id === focused)?.focus();
    }
  };
})();

/* The clock of the shop, not of the tablet. */
const clock = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Sarajevo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const shown = () => Object.fromEntries(clock.formatToParts(new Date()).map((part) => [part.type, part.value]));
FE.todayStr = () => { const now = shown(); return `${now.year}-${now.month}-${now.day}`; };
FE.nowMin = () => { const now = shown(); return Number(now.hour) * 60 + Number(now.minute); };
