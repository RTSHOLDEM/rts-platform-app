/* CGWC 2026 replayer (Alexis 2026-12-02): every showdown hand of 20 BB+ from the CoinPoker Cash Game World Championship
   ($50/$100 6-max, ante 17, Dec 1-20), rebuilt from the public stream VODs. Our own replayer, not Paul's iframe:
   smooth steps, big cards and names, each player's stream picture, click a player to read or write your note on him.
   Hands live in the cgwc_hands table (Elite + Supreme + staff, migration 041). Loaded before app.js; uses its helpers. */
Object.assign(STRINGS.en, { cgTitle: "Cash Game World Championship", cgSub: "Every showdown hand of 20 BB+ from the CGWC 2026 streams, replayed.",
  cgHands: "Hands", cgSd: "Showdown", cgNoSd: "No showdown", cgAll: "All", cgDay: "Day", cgSearch: "Player…", cgBig: "Biggest pots", cgOrder: "In order", cgNone: "No hand yet. Day 1 is being read from the stream.",
  cgCopy: "Copy hand history", cgCopied: "Copied", cgStream: "Watch on stream", cgPot: "Pot", cgNote: "Your note", cgNoteSave: "Save note", cgNoteSaved: "Saved",
  cgInHands: "hands in this event", cgCardsOpen: "Cards open", cgCardsHidden: "Cards hidden", cgPlay: "Play", cgPause: "Pause", cgShow: "Showdown", cgWins: "wins",
  cgUncalled: "uncalled bet back", cgBlinds: "Blinds and antes", cgRun2: "Second run", cgRit: "Run twice", cgApprox: "Amounts approximate", cgApproxTip: "Some bet sizes could not be read for sure from the stream: check them on the stream", cgKeys: "← → step · space play · ↑ ↓ hand · N note",
  cgLimp: "Limped", cgSrp: "SRP", cg3b: "3-bet", cg4b: "4-bet+", cgHu: "Heads-up", cgMw: "Multiway", cgFlat: "Flat", cgFlatTip: "Someone cold-called a raise (not the BB)", cgSpots: "All spots", cgBvb: "Blind vs blind", cgBvbLimp: "BvB · Limp pot", cgBvbOpen: "BvB · 2-bet pot", cgBvbIso: "BvB · Iso pot" });
Object.assign(STRINGS.fr, { cgTitle: "Cash Game World Championship", cgSub: "Chaque main à showdown de 20 BB+ des streams du CGWC 2026, rejouée.",
  cgHands: "Mains", cgSd: "Showdown", cgNoSd: "Sans showdown", cgAll: "Toutes", cgDay: "Jour", cgSearch: "Joueur…", cgBig: "Plus gros pots", cgOrder: "Dans l'ordre", cgNone: "Aucune main pour l'instant. Le Jour 1 est en cours de lecture.",
  cgCopy: "Copier l'historique", cgCopied: "Copié", cgStream: "Voir sur le stream", cgPot: "Pot", cgNote: "Ta note", cgNoteSave: "Enregistrer", cgNoteSaved: "Enregistré",
  cgInHands: "mains dans l'event", cgCardsOpen: "Cartes visibles", cgCardsHidden: "Cartes cachées", cgPlay: "Lecture", cgPause: "Pause", cgShow: "Showdown", cgWins: "gagne",
  cgUncalled: "mise non suivie rendue", cgBlinds: "Blindes et antes", cgRun2: "Deuxième run", cgRit: "Run twice", cgApprox: "Montants approximatifs", cgApproxTip: "Certaines mises n'ont pas pu être lues à coup sûr sur le stream : vérifie sur le stream", cgKeys: "← → étape · espace lecture · ↑ ↓ main · N note",
  cgLimp: "Limpé", cgSrp: "SRP", cg3b: "3-bet", cg4b: "4-bet+", cgHu: "Heads-up", cgMw: "Multiway", cgFlat: "Flat", cgFlatTip: "Un joueur a flat une relance (hors BB)", cgSpots: "Tous les spots", cgBvb: "Blinde contre blinde", cgBvbLimp: "BvB · Limp pot", cgBvbOpen: "BvB · 2-bet pot", cgBvbIso: "BvB · Iso pot" });

const CG = { ante: 17, sb: 50, bb: 100 };
const canCgwc = () => isAdmin() || isStaff() || ["master", "supreme"].includes(ME?.team_id);
// Seat spots on the oval (percent of the table box), clockwise from the top, same layout as the stream.
const CG_SEAT = [[50, 9], [86, 26], [86, 73], [50, 90], [14, 73], [14, 26]];
const CG_BET = [[50, 30], [71, 35], [71, 62], [50, 68], [29, 62], [29, 35]];
const CG_POT = [50, 37];
const CG_SUIT = { s: "♠", h: "♥", d: "♦", c: "♣" };
const cgOpts = { bb: true, open: true, speed: 1 };
try { Object.assign(cgOpts, JSON.parse(localStorage.getItem("cg-opts") || "{}")); } catch {}
const cgSave = () => { try { localStorage.setItem("cg-opts", JSON.stringify(cgOpts)); } catch {} };

const cgAmt = (v, plain) => {
  if (v == null) return "";
  if (cgOpts.bb) { const b = v / CG.bb; return (Math.abs(b) >= 100 ? Math.round(b) : Math.round(b * 10) / 10).toLocaleString("en-US") + (plain ? "" : " BB"); }
  return "$" + (Math.round(v * 100) / 100).toLocaleString("en-US", { maximumFractionDigits: 2 });
};
const cgCard = (c, cls = "") => {
  if (!c || c.length < 2 || c[0] === "?") return `<span class="cgc back ${cls}"></span>`;
  const r = c[0] === "T" ? "10" : c[0], s = c[1].toLowerCase();
  return `<span class="cgc s-${s} ${cls}"><b>${r}</b><i>${CG_SUIT[s] || ""}</i></span>`;
};
const cgSlug = (n) => String(n || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "player";
let CG_AV = {};
const cgAvatar = (h, name) => CG_AV[name] || null; // stream pictures, from cgwc_players (data URLs)

/* Spot of a hand (Alexis 2026-12-03): positions (6-max names counted back from the button), pot type from the number of
   preflop raises, who is in the pot (aggressor first, like "BTN vs BB"), multiway (3+ players), flat (a player other than
   the BB calls a raise without having raised before: cold call). Computed from the actions, so every new day gets it. */
const CG_RANK = { SB: 0, BB: 1, UTG: 2, HJ: 3, CO: 4, BTN: 5 };
const CG_PRE = ["UTG", "HJ", "CO", "BTN", "SB", "BB"];
function cgPos(h) {
  const occ = h.seats.map((s) => s.seat).sort((a, b) => a - b), i = occ.indexOf(h.button);
  const order = [...occ.slice(i + 1), ...occ.slice(0, i + 1)].filter((s) => s !== h.sb && s !== h.bb);
  const pos = { [h.sb]: "SB", [h.bb]: "BB" };
  const lab = ["UTG", "HJ", "CO", "BTN"].slice(Math.max(0, 4 - order.length));
  order.forEach((s, k) => { pos[s] = lab[k] || "UTG"; });
  return pos;
}
function cgSpot(h) {
  if (h._spot) return h._spot;
  const pos = cgPos(h), pre = h.actions[0] || [], vol = new Set(), folded = new Set();
  let raises = 0, last = null, flat = false;
  for (const a of pre) {
    if (a.act === "raise" || a.act === "bet") { raises++; last = a.seat; vol.add(a.seat); }
    else if (a.act === "call") { if (raises && !vol.has(a.seat) && a.seat !== h.bb) flat = true; vol.add(a.seat); }
    else if (a.act === "fold") folded.add(a.seat);
  }
  const flop = h.actions.length > 1;
  let inn = flop ? h.seats.map((s) => s.seat).filter((s) => !folded.has(s)) : [...vol, ...(raises ? [] : [h.bb])];
  inn = [...new Set(inn)].sort((a, b) => CG_RANK[pos[a]] - CG_RANK[pos[b]]);
  if (inn.includes(last)) inn = [last, ...inn.filter((s) => s !== last)];
  const names = inn.map((s) => pos[s]);
  const kind = ["limp", "srp", "3b", "4b"][Math.min(raises, 3)];
  // pair = the 2 positions in preflop order (BTN vs BB), whoever raised: one spot holds its SRP, 3-bet and 4-bet pots,
  // the pot-type and flat buttons narrow it down (Alexis 2026-12-04). m = last aggressor first, for the label.
  const pair = names.length === 2 ? [...names].sort((a, b) => CG_PRE.indexOf(a) - CG_PRE.indexOf(b)).join(" vs ") : "";
  const bvb = names.length === 2 && names.includes("SB") && names.includes("BB");
  // blind vs blind by line (Alexis 2026-12-08): limp pot, 2-bet pot (SB opens), iso pot (SB limps, BB raises)
  const line = !bvb ? "" : kind === "limp" ? "bvb-limp" : kind === "srp" ? (last === h.sb ? "bvb-open" : "bvb-iso") : "";
  return (h._spot = { pos, kind, line, mw: inn.length > 2, m: names.join(" vs "), pair, flat, bvb });
}

/* One hand -> list of full table states, one per step (so jumping anywhere is instant). */
function cgSteps(h) {
  const seats = h.seats.map((s) => s.seat), name = Object.fromEntries(h.seats.map((s) => [s.seat, s.name]));
  const S = { stack: {}, bet: {}, pot: 0, board: 0, folded: [], label: {}, active: null, reveal: false, win: null, street: 0, say: t("cgBlinds"), last: null };
  for (const s of h.seats) { S.stack[s.seat] = s.start - CG.ante; S.pot += CG.ante; }
  const post = (s, v) => { const x = Math.min(v, S.stack[s]); S.stack[s] -= x; S.bet[s] = x; };
  post(h.sb, CG.sb); post(h.bb, CG.bb); S.label = { [h.sb]: "SB", [h.bb]: "BB" };
  const out = [];
  const push = (patch) => { const n = JSON.parse(JSON.stringify({ ...S, ...patch })); out.push(n); return n; };
  const flat = h.actions.flatMap((st, k) => st.map((a) => ({ ...a, k })));
  S.active = flat[0]?.seat ?? null; push({});
  const collect = () => { const sum = Object.values(S.bet).reduce((a, b) => a + b, 0); if (sum > 0) { S.pot += sum; S.bet = {}; S.collected = true; } };
  const word = { fold: "Fold", check: "Check", call: "Call", bet: "Bet", raise: "Raise" };
  const nBoard = [0, 3, 4, 5];
  for (let k = 0; k < h.actions.length; k++) {
    if (k > 0) { collect(); S.board = nBoard[k]; S.street = k; S.label = {}; S.active = h.actions[k][0]?.seat ?? null; S.say = ["Preflop", "Flop", "Turn", "River"][k]; S.last = null; push({}); S.collected = false; }
    h.actions[k].forEach((a, i) => {
      if (a.act === "fold") { S.folded.push(a.seat); S.label[a.seat] = "Fold"; }
      else if (a.act === "check") S.label[a.seat] = "Check";
      else { const add = Math.max(0, a.to - (S.bet[a.seat] || 0)); S.stack[a.seat] = Math.max(0, S.stack[a.seat] - add); S.bet[a.seat] = a.to;
        S.label[a.seat] = a.allin ? "All-in" : word[a.act]; }
      const nxt = h.actions[k][i + 1];
      S.active = nxt ? nxt.seat : null; S.last = a.seat;
      S.say = `${name[a.seat]} ${a.allin ? "all-in" : (word[a.act] || a.act).toLowerCase()}${a.to && a.act !== "check" && a.act !== "fold" ? " " + cgAmt(a.to) : ""}`;
      push({});
    });
  }
  S.last = null;
  if (h.uncalled) { S.bet[h.uncalled.seat] -= h.uncalled.amount; S.stack[h.uncalled.seat] += h.uncalled.amount; S.say = `${name[h.uncalled.seat]}: ${cgAmt(h.uncalled.amount)} ${t("cgUncalled")}`; push({}); }
  collect(); S.label = {}; S.active = null;
  const live = seats.filter((s) => !S.folded.includes(s));
  if (live.length > 1) {
    S.reveal = true; S.say = t("cgShow");
    for (const s of h.seats) if (live.includes(s.seat) && !s.cards) S.label[s.seat] = "Muck";
    push({}); S.collected = false;
    while (S.board < (h.board || []).length) { S.board = S.board === 0 ? 3 : S.board + 1; S.say = ["", "", "", "Flop", "Turn", "River"][S.board]; push({}); }
    if (h.board2) { S.board2 = true; S.say = t("cgRun2"); push({}); }
  } else if (S.board < h.actions.length - 1) S.board = nBoard[h.actions.length - 1];
  const wins = (h.winners || []).length ? h.winners : live.length === 1 ? [{ seat: live[0], amount: S.pot }] : [];
  if (wins.length) {
    for (const w of wins) S.stack[w.seat] += w.amount;
    S.win = wins.map((w) => w.seat); S.say = wins.map((w) => `${name[w.seat]} ${t("cgWins")} ${cgAmt(w.amount)}`).join(" · ");
    const start = Object.fromEntries(h.seats.map((s) => [s.seat, s.start]));
    S.wonAmt = Object.fromEntries(wins.map((w) => [w.seat, w.amount])); S.potBefore = S.pot; S.pot = 0;
    S.net = Object.fromEntries(wins.map((w) => [w.seat, S.stack[w.seat] - start[w.seat]])); push({});
  }
  return out;
}

/* PokerStars-style text so the hand drops into GTO Wizard or any tracker. */
function cgHH(h) {
  const nm = Object.fromEntries(h.seats.map((s) => [s.seat, s.name])), $ = (v) => "$" + (Math.round(v * 100) / 100);
  const L = [`PokerStars Hand #${h.id.replace(/\D/g, "")}: Hold'em No Limit ($50/$100 USD) - CGWC 2026 Day ${h.day}`,
    `Table 'CGWC ${h.table || ""}' 6-max Seat #${h.button + 1} is the button`];
  for (const s of h.seats) L.push(`Seat ${s.seat + 1}: ${s.name} (${$(s.start)} in chips)`);
  for (const s of h.seats) L.push(`${s.name}: posts the ante $${CG.ante}`);
  L.push(`${nm[h.sb]}: posts small blind $${CG.sb}`, `${nm[h.bb]}: posts big blind $${CG.bb}`, "*** HOLE CARDS ***");
  const B = h.board || [], heads = ["", `*** FLOP *** [${B.slice(0, 3).join(" ")}]`, `*** TURN *** [${B.slice(0, 3).join(" ")}] [${B[3] || ""}]`, `*** RIVER *** [${B.slice(0, 4).join(" ")}] [${B[4] || ""}]`];
  h.actions.forEach((st, k) => {
    if (k) L.push(heads[k]);
    const bet = {}; let max = k ? 0 : CG.bb; if (!k) { bet[h.sb] = CG.sb; bet[h.bb] = CG.bb; }
    for (const a of st) {
      const n = nm[a.seat], ai = a.allin ? " and is all-in" : "";
      if (a.act === "fold") L.push(`${n}: folds`);
      else if (a.act === "check") L.push(`${n}: checks`);
      else if (a.act === "call") L.push(`${n}: calls ${$(a.to - (bet[a.seat] || 0))}${ai}`);
      else if (a.act === "bet") L.push(`${n}: bets ${$(a.to)}${ai}`);
      else L.push(`${n}: raises ${$(a.to - max)} to ${$(a.to)}${ai}`);
      if (a.to) { bet[a.seat] = a.to; max = Math.max(max, a.to); }
    }
  });
  for (let k = h.actions.length; k < 4 && B.length > [0, 3, 4, 5][k - 1]; k++) L.push(heads[k]);
  if (h.uncalled) L.push(`Uncalled bet (${$(h.uncalled.amount)}) returned to ${nm[h.uncalled.seat]}`);
  const live = h.seats.filter((s) => !h.actions.flat().some((a) => a.seat === s.seat && a.act === "fold"));
  if (live.length > 1) { L.push("*** SHOW DOWN ***"); for (const s of live) if (s.cards) L.push(`${s.name}: shows [${s.cards.join(" ")}]`); }
  for (const w of h.winners || []) L.push(`${nm[w.seat]} collected ${$(w.amount)} from pot`);
  L.push("*** SUMMARY ***", `Total pot ${$(h.pot)} | Rake $0`, B.length ? `Board [${B.join(" ")}]` : "");
  return L.filter((x) => x !== "").join("\n");
}

/* The hand stays where you left it (Alexis 2026-12-08): hand + step are saved at every step, a redraw, reload or return
   opens the same step, paused. Leaving the window or tab (GTO Wizard...) pauses autoplay, so no showdown is spoiled. */
const cgPlace = { get() { for (const k of ["sessionStorage", "localStorage"]) try { const p = JSON.parse(window[k].getItem("cg-place")); if (p?.id) return p; } catch {} return null; },
  set(p) { for (const k of ["sessionStorage", "localStorage"]) try { window[k].setItem("cg-place", JSON.stringify(p)); } catch {} } };
const cgLeave = () => viewCgwc.leave?.();
window.addEventListener("blur", cgLeave); window.addEventListener("pagehide", cgLeave);
document.addEventListener("visibilitychange", () => { if (document.hidden) cgLeave(); });

/* Player search (2026-12-16): every pause while typing went through route(), which wiped the page, downloaded all the
   hands again (3 MB) and dropped the rest of the letters. Now typing redraws from memory and keeps the box, its text and
   the cursor. Hands + pictures stay in memory 10 min. Spaces, dots and case don't matter ("harry half" finds him). */
const cgNorm = (x) => String(x || "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const cgData = async () => { const c = cgData.c; if (c && c.who === ME.id && Date.now() - c.at < 6e5) return c;
  const [rows, pics] = await Promise.all([db.cgwcHands(), db.cgwcPlayers().catch(() => [])]);
  return (cgData.c = { who: ME.id, at: Date.now(), rows, pics }); };

async function viewCgwc(id, typing = false) {
  const my = RENDER, inside = viewCgwc.last === my - 1; // inside = the screen before this one was the replayer too
  viewCgwc.last = my; viewCgwc.leave = null;
  if (!canCgwc()) { location.replace("#/replayer"); return; }
  const place = cgPlace.get();
  if (!id && !inside && place && !location.hash.includes("?")) { location.replace(place.hash); return; } // back from another page: same hand, same filters
  const [{ rows, pics }, notes] = await Promise.all([cgData(), typing && viewCgwc.notes || db.notes().catch(() => [])]);
  CG_AV = Object.fromEntries(pics.map((p) => [p.name, p.img]));
  if (my !== RENDER) return;
  viewCgwc.notes = notes;
  const hands = rows.map((r) => ({ ...r.data, id: r.id, day: r.day, n: r.n, yt: r.yt, video_t: r.video_t, pot_bb: r.pot_bb }));
  const q = new URLSearchParams(location.hash.split("?")[1] || "");
  const fDay = q.get("d") || "", fWho = (q.get("p") || "").toLowerCase(), fSort = q.get("s") || "pot", fKind = q.get("k") || "";
  const fPot = q.get("t") || "", fWay = q.get("w") || "", fFlat = q.get("f") || "", fSpot = q.get("m") || "";
  const spotOk = (h) => { const sp = cgSpot(h); return (!fPot || sp.kind === fPot) && (!fWay || (fWay === "mw") === sp.mw) && (!fFlat || sp.flat) && (!fSpot || (fSpot === "bvb" ? sp.bvb : fSpot.startsWith("bvb-") ? sp.line === fSpot : sp.pair === fSpot)); };
  const base = hands.filter((h) => (!fDay || String(h.day) === fDay) && (!cgNorm(fWho) || h.seats.some((s) => cgNorm(s.name).includes(cgNorm(fWho)))) && (!fKind || (fKind === "sd") === (h.sd !== false)));
  let list = base.filter(spotOk);
  list = fSort === "pot" ? list.sort((a, b) => b.pot - a.pot) : list.sort((a, b) => a.day - b.day || a.n - b.n);
  const cur = hands.find((h) => h.id === id) || list[0] || null;
  const qs = (patch) => { const p = new URLSearchParams({ ...(fDay && { d: fDay }), ...(fWho && { p: fWho }), ...(fSort !== "pot" && { s: fSort }), ...(fKind && { k: fKind }), ...(fPot && { t: fPot }), ...(fWay && { w: fWay }), ...(fFlat && { f: fFlat }), ...(fSpot && { m: fSpot }), ...patch }); [...p].forEach(([k, v]) => !v && p.delete(k)); const s = p.toString(); return s ? "?" + s : ""; };
  const days = [...new Set(hands.map((h) => h.day))].sort((a, b) => a - b);
  const kindLbl = { limp: t("cgLimp"), srp: t("cgSrp"), "3b": t("cg3b"), "4b": t("cg4b") };
  const spotCount = {}, lineN = { "bvb-limp": 0, "bvb-open": 0, "bvb-iso": 0 }; let bvbN = 0;
  base.filter((h) => { const sp = cgSpot(h); return (!fPot || sp.kind === fPot) && (!fFlat || sp.flat); }).forEach((h) => { const sp = cgSpot(h); if (sp.pair) spotCount[sp.pair] = (spotCount[sp.pair] || 0) + 1; if (sp.bvb) bvbN++; if (sp.line) lineN[sp.line]++; });
  const spotOpts = Object.entries(spotCount).filter(([m]) => m !== "SB vs BB").sort((a, b) => b[1] - a[1]);   // SB vs BB = the BvB entry
  const spotLine = (h) => { const sp = cgSpot(h); return `${sp.mw ? t("cgMw") : esc(sp.m)} · ${sp.line === "bvb-iso" ? "Iso" : kindLbl[sp.kind]}`; };
  const sdNames = (h) => h.seats.filter((s) => !h.actions.flat().some((a) => a.seat === s.seat && a.act === "fold")).map((s) => s.name);
  const item = (h) => `<a class="cg-item ${h === cur ? "on" : ""}" href="#/cgwc/${h.id}${qs({})}">
      <span class="cg-ipot">${cgAmt(h.pot)}</span>
      <span class="cg-imeta"><b>${sdNames(h).map(esc).join(" <i>vs</i> ")}</b><small>${t("cgDay")} ${h.day} · #${h.n} · ${spotLine(h)}${h.sd === false ? ` · ${t("cgNoSd")}` : ""}</small></span>
      <span class="cg-iboard">${(h.board || []).map((c) => cgCard(c, "xs")).join("")}</span></a>`;
  const box = typing && $("#cgwho"), kept = box && { v: box.value, on: document.activeElement === box, a: box.selectionStart, b: box.selectionEnd };
  $("#main").innerHTML = `<section class="cg ${cgOpts.open ? "" : "closed"}">
    <aside class="cg-side">
      <div class="cg-brand"><span class="cg-crown">♛</span><div><b>CGWC 2026</b><small>CoinPoker · $50/$100 · 6-max</small></div></div>
      <div class="cg-filters">
        <div class="cg-days"><a class="${!fDay ? "on" : ""}" href="#/cgwc${qs({ d: "" })}">${t("cgAll")}</a>${days.map((d) => `<a class="${fDay === String(d) ? "on" : ""}" href="#/cgwc${qs({ d: String(d) })}">D${d}</a>`).join("")}</div>
        <input id="cgwho" class="cg-search" placeholder="${t("cgSearch")}" value="${esc(q.get("p") || "")}">
        <div class="cg-days"><a class="${fSort === "pot" ? "on" : ""}" href="#/cgwc${qs({ s: "" })}">${t("cgBig")}</a><a class="${fSort === "n" ? "on" : ""}" href="#/cgwc${qs({ s: "n" })}">${t("cgOrder")}</a></div>
        <div class="cg-days"><a class="${!fKind ? "on" : ""}" href="#/cgwc${qs({ k: "" })}">${t("cgAll")}</a><a class="${fKind === "sd" ? "on" : ""}" href="#/cgwc${qs({ k: "sd" })}">${t("cgSd")}</a><a class="${fKind === "nosd" ? "on" : ""}" href="#/cgwc${qs({ k: "nosd" })}">${t("cgNoSd")}</a></div>
        <div class="cg-days"><a class="${!fPot ? "on" : ""}" href="#/cgwc${qs({ t: "" })}">${t("cgAll")}</a>${["limp", "srp", "3b", "4b"].map((k) => `<a class="${fPot === k ? "on" : ""}" href="#/cgwc${qs({ t: fPot === k ? "" : k })}">${kindLbl[k]}</a>`).join("")}</div>
        <div class="cg-days"><a class="${fWay === "hu" ? "on" : ""}" href="#/cgwc${qs({ w: fWay === "hu" ? "" : "hu" })}">${t("cgHu")}</a><a class="${fWay === "mw" ? "on" : ""}" href="#/cgwc${qs({ w: fWay === "mw" ? "" : "mw", m: "" })}">${t("cgMw")}</a><a class="${fFlat ? "on" : ""}" title="${t("cgFlatTip")}" href="#/cgwc${qs({ f: fFlat ? "" : "1" })}">${t("cgFlat")}</a></div>
        <select id="cgspot" class="cg-search">${[["", t("cgSpots")], ["bvb", `${t("cgBvb")} (${bvbN})`], ...[["bvb-limp", "cgBvbLimp"], ["bvb-open", "cgBvbOpen"], ["bvb-iso", "cgBvbIso"]].map(([v, k]) => [v, `${t(k)} (${lineN[v]})`]), ...spotOpts.map(([m, n]) => [m, `${m} (${n})`]), ...(fSpot && !fSpot.startsWith("bvb") && !spotCount[fSpot] ? [[fSpot, `${fSpot} (0)`]] : [])].map(([v, l]) => `<option value="${esc(v)}" ${v === fSpot ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>
      </div>
      <div class="cg-list">${list.map(item).join("") || `<p class="muted cg-empty">${t("cgNone")}</p>`}</div>
      <p class="cg-count muted">${list.length} ${t("cgHands").toLowerCase()}</p>
    </aside>
    <div class="cg-stage">${cur ? `
      <div class="cg-bar"><div class="cg-title"><b>${t("cgDay")} ${cur.day} · #${cur.n}</b><span>${sdNames(cur).map(esc).join(" vs ")}</span><em class="cg-tag">${spotLine(cur)}</em>${cgSpot(cur).flat ? `<em class="cg-tag" title="${t("cgFlatTip")}">${t("cgFlat")}</em>` : ""}${cur.sd === false ? `<em class="cg-tag">${t("cgNoSd")}</em>` : ""}${cur.board2 ? `<em class="cg-tag">${t("cgRit")}</em>` : ""}${cur.approx ? `<em class="cg-tag warn" title="${t("cgApproxTip")}">≈ ${t("cgApprox")}</em>` : ""}</div>
        <div class="cg-tools">
          <span class="cg-seg" id="cgunit" title="BB / $"><button class="${cgOpts.bb ? "on" : ""}" data-bb="1">BB</button><button class="${cgOpts.bb ? "" : "on"}" data-bb="0">$</button></span>
          <button class="cg-chip" id="cgopen">${cgOpts.open ? "👁 " + t("cgCardsOpen") : "🂠 " + t("cgCardsHidden")}</button>
          <button class="cg-chip" id="cgcopy">📋 ${t("cgCopy")}</button>
          <button class="cg-chip gold" id="cggto">GTO Wizard ↗</button>
          ${cur.yt ? `<a class="cg-chip" target="_blank" rel="noopener" href="https://youtu.be/${esc(cur.yt)}?t=${Math.max(0, Math.floor((cur.video_t || cur.t0 || 0) - 3))}">▶ ${t("cgStream")}</a>` : ""}
        </div></div>
      <div class="cg-tw"><div class="cg-table" id="cgt">
        <div class="cg-felt"><div class="cg-mark"><span>♛</span>CASH GAME WORLD CHAMPIONSHIP<small>2026</small></div></div>
        <div class="cg-pot" id="cgpot" style="left:${CG_POT[0]}%;top:${CG_POT[1]}%"></div>
        <div class="cg-board ${cur.board2 ? "rit" : ""}" id="cgboard">${[0, 1, 2, 3, 4].map((i) => `<span class="cg-slot" data-i="${i}"></span>`).join("")}</div>
        ${cur.board2 ? `<div class="cg-board b2" id="cgboard2">${[0, 1, 2, 3, 4].map((i) => `<span class="cg-slot" data-i="${i}"></span>`).join("")}</div>` : ""}
        ${cur.seats.map((s) => { const [x, y] = CG_SEAT[s.seat], [bx, by] = CG_BET[s.seat], av = cgAvatar(cur, s.name), pos = cgSpot(cur).pos[s.seat] || "";
          return `<div class="cg-seat" data-s="${s.seat}" style="left:${x}%;top:${y}%" title="${esc(s.name)}">
            <div class="cg-hole">${cgCard(cgOpts.open ? s.cards?.[0] : null)}${cgCard(cgOpts.open ? s.cards?.[1] : null)}</div>
            <div class="cg-plate"><span class="cg-av">${av ? `<img src="${av}" alt="">` : `<em>${esc(s.name[0] || "?")}</em>`}</span>
              <span class="cg-who"><b>${esc(s.name)}</b><span class="cg-stack"></span></span>${pos ? `<span class="cg-pos p-${pos}">${pos}</span>` : ""}
              ${notes.some((n) => n.nick === s.name) ? `<span class="cg-hasnote" title="${t("cgNote")}">✎</span>` : ""}</div>
            <span class="cg-act"></span></div>
            <div class="cg-bet" data-b="${s.seat}" style="left:${bx}%;top:${by}%"></div>`; }).join("")}
      </div></div>
      <div class="cg-say" id="cgsay"></div>
      <div class="cg-ctl">
        <button class="cg-btn" id="cgfirst" title="Home">⏮</button><button class="cg-btn" id="cgprev" title="←">◀</button>
        <button class="cg-btn play" id="cgplay">▶</button>
        <button class="cg-btn" id="cgnext" title="→">▶</button><button class="cg-btn" id="cglast" title="End">⏭</button>
        <div class="cg-track" id="cgtrack"></div>
        <button class="cg-chip" id="cgspeed">${cgOpts.speed}×</button>
      </div>
      <p class="cg-keys muted">${t("cgKeys")}</p>
      <aside class="cg-drawer" id="cgdrawer" hidden></aside>` : `<div class="cg-emptystage"><span class="cg-crown big">♛</span><h2>${t("cgTitle")}</h2><p class="muted">${t("cgNone")}</p></div>`}
    </div></section>`;

  $("#cgspot").onchange = (e) => { location.hash = `#/cgwc${qs({ m: e.target.value, ...(e.target.value && { w: "" }) })}`; };
  const who = $("#cgwho");
  if (kept) { who.value = kept.v; if (kept.on) { who.focus(); who.setSelectionRange(kept.a, kept.b); } }
  who.oninput = () => { clearTimeout(viewCgwc.tw); viewCgwc.tw = setTimeout(() => {
    if (my !== RENDER || !who.isConnected) return; // another page or filter was opened meanwhile
    cgLeave(); RENDER++;
    history.replaceState(history.state, "", `#/cgwc${qs({ p: who.value.trim().toLowerCase() })}`); viewCgwc(undefined, true); }, 200); };
  if (!cur) return;
  const here = `#/cgwc/${cur.id}${qs({})}`;
  if (cur.id !== id) history.replaceState(history.state, "", here); // the address always names the hand: new hands never swap it

  const steps = cgSteps(cur);
  let at = 0, timer = null;
  const seatEl = (s) => $(`.cg-seat[data-s="${s}"]`), betEl = (s) => $(`.cg-bet[data-b="${s}"]`);
  // a chip stack flying from one spot of the table to another (bets, the pot, the payout)
  const fly = (from, to, amt, cls = "") => {
    const tb = $("#cgt"); if (!tb) return;
    const c = document.createElement("div"); c.className = "cg-fly " + cls; c.innerHTML = `<i></i>${cgAmt(amt)}`;
    c.style.left = from[0] + "%"; c.style.top = from[1] + "%"; tb.appendChild(c);
    requestAnimationFrame(() => requestAnimationFrame(() => { c.style.left = to[0] + "%"; c.style.top = to[1] + "%"; c.classList.add("go"); }));
    setTimeout(() => c.remove(), 520 / cgOpts.speed + 80);
  };
  $("#cgtrack").innerHTML = steps.map((st, i) => `<button class="cg-tick s${st.street}" data-i="${i}" title="${esc(st.say || "")}"></button>`).join("");
  const draw = (i, anim) => {
    const prev = steps[at], S = steps[i]; at = i; cgPlace.set({ id: cur.id, at: i, hash: here });
    for (const s of cur.seats) {
      const el = seatEl(s.seat), b = betEl(s.seat), lab = S.label[s.seat];
      el.classList.toggle("fold", S.folded.includes(s.seat));
      el.classList.toggle("active", S.active === s.seat);
      el.classList.toggle("win", !!S.win?.includes(s.seat));
      el.classList.toggle("shown", (S.reveal || cgOpts.open) && !!s.cards);
      $(".cg-stack", el).textContent = S.stack[s.seat] <= 0 && !S.win ? "All-in" : cgAmt(S.stack[s.seat]);
      const a = $(".cg-act", el);
      const txt = S.win?.includes(s.seat) ? `+${cgAmt(S.net[s.seat])}` : lab || "";
      if (a.textContent !== txt) { a.textContent = txt; a.className = "cg-act " + (txt ? "on " : "") + (S.win?.includes(s.seat) ? "k-win" : "k-" + String(lab || "").toLowerCase().replace(/[^a-z]/g, "")); if (anim && txt) { a.classList.remove("pop"); void a.offsetWidth; a.classList.add("pop"); } }
      const v = S.bet[s.seat] || 0;
      if (anim && v > (prev.bet[s.seat] || 0) + 0.01 && i === prev_i + 1) fly(CG_SEAT[s.seat], CG_BET[s.seat], v - (prev.bet[s.seat] || 0));
      b.innerHTML = v ? `<i></i>${cgAmt(v)}` : ""; b.classList.toggle("on", !!v);
      if (anim && !v && prev.bet[s.seat] && i === prev_i + 1 && S.collected) fly(CG_BET[s.seat], CG_POT, prev.bet[s.seat], "small");
      // hole cards: face up when cards are open or at showdown
      const show = (S.reveal || cgOpts.open) && s.cards;
      const hole = $(".cg-hole", el), want = show ? s.cards.join("") : "";
      if (hole.dataset.c !== want) { hole.dataset.c = want; hole.innerHTML = cgCard(show ? s.cards[0] : null, anim ? "flip" : "") + cgCard(show ? s.cards[1] : null, anim ? "flip d1" : ""); }
    }
    const pot = S.win ? S.potBefore : S.pot;
    $("#cgpot").innerHTML = S.win ? "" : `<span>${t("cgPot")}</span><b>${cgAmt(pot + Object.values(S.bet).reduce((a, b) => a + b, 0))}</b>${Object.values(S.bet).some(Boolean) ? `<small>${cgAmt(S.pot)}</small>` : ""}`;
    if (anim && S.win && !prev.win) for (const w of S.win) fly(CG_POT, CG_SEAT[w], S.wonAmt[w], "big");
    $$(".cg-slot", $("#cgboard")).forEach((sl, k) => {
      const c = k < S.board ? (cur.board || [])[k] : null, want = c || "";
      if (sl.dataset.c === want) return;
      const fresh = anim && c && !sl.dataset.c;
      sl.dataset.c = want; sl.innerHTML = c ? cgCard(c, fresh ? `deal d${Math.max(0, k - (prev.board || 0))}` : "") : "";
    });
    if (cur.board2) $$(".cg-slot", $("#cgboard2")).forEach((sl, k) => {
      const c = S.board2 && cur.board2[k] !== cur.board[k] ? cur.board2[k] : null, want = c || "";
      if (sl.dataset.c === want) return; sl.dataset.c = want; sl.innerHTML = c ? cgCard(c, anim ? `deal d${k % 3}` : "") : "";
    });
    $("#cgsay").textContent = S.say || "";
    $("#cgsay").classList.remove("pop"); void $("#cgsay").offsetWidth; $("#cgsay").classList.add("pop");
    $$(".cg-tick").forEach((x) => x.classList.toggle("on", +x.dataset.i <= i));
    prev_i = i;
  };
  let prev_i = 0;
  const go = (i, anim = false) => { i = Math.max(0, Math.min(steps.length - 1, i)); draw(i, anim); };
  const stop = () => { clearInterval(timer); timer = null; if (my !== RENDER) return; $("#cgplay").textContent = "▶"; $("#cgplay").classList.remove("on"); };
  const play = () => {
    if (timer) return stop();
    if (at >= steps.length - 1) go(0);
    $("#cgplay").textContent = "❚❚"; $("#cgplay").classList.add("on");
    timer = setInterval(() => { if (my !== RENDER || at >= steps.length - 1 || !$("#cgt")) return stop(); go(at + 1, true); }, 1100 / cgOpts.speed);
    TICKS.push(timer);
  };
  viewCgwc.leave = () => { if (timer) stop(); };
  const back = place?.id === cur.id ? Math.max(0, Math.min(steps.length - 1, +place.at || 0)) : null;
  prev_i = back || 0; draw(back || 0, false);
  $("#cgnext").onclick = () => { stop(); go(at + 1, true); };
  $("#cgprev").onclick = () => { stop(); go(at - 1); };
  $("#cgfirst").onclick = () => { stop(); go(0); };
  $("#cglast").onclick = () => { stop(); go(steps.length - 1); };
  $("#cgplay").onclick = play;
  $("#cgtrack").onclick = (e) => { const b = e.target.closest(".cg-tick"); if (b) { stop(); go(+b.dataset.i); } };
  $("#cgspeed").onclick = (e) => { cgOpts.speed = { 0.5: 1, 1: 2, 2: 0.5 }[cgOpts.speed] || 1; cgSave(); e.currentTarget.textContent = cgOpts.speed + "×"; if (timer) { stop(); play(); } };
  $("#cgunit").onclick = (e) => { const b = e.target.closest("button"); if (!b || +b.dataset.bb === +cgOpts.bb) return; cgOpts.bb = !cgOpts.bb; cgSave(); route(); };
  $("#cgopen").onclick = () => { cgOpts.open = !cgOpts.open; cgSave(); route(); };
  const hh = cgHH(cur);
  const flash = (b, txt) => { const o = b.innerHTML; b.innerHTML = "✓ " + txt; setTimeout(() => (b.innerHTML = o), 1600); };
  $("#cgcopy").onclick = async (e) => { try { await navigator.clipboard.writeText(hh); flash(e.currentTarget, t("cgCopied")); } catch {} };
  $("#cggto").onclick = () => { navigator.clipboard.writeText(hh).catch(() => {}); window.open("https://app.gtowizard.com/", "_blank", "noopener"); hqToast(`✓ ${t("gtoCopied")}`, 9000); };
  if (back === null) setTimeout(() => { if (my === RENDER && $("#cgt") && at === 0 && !timer && document.hasFocus() && !document.hidden) play(); }, 500); // a hand just picked plays by itself

  // Click a player: his stream picture, the hands he played here, your note on him (reg / fish), saved for every session.
  const drawer = $("#cgdrawer");
  const openNote = (s) => {
    stop();
    const n = notes.find((x) => x.nick === s.name) || {}, av = cgAvatar(cur, s.name);
    const his = hands.filter((h) => h.seats.some((x) => x.name === s.name));
    drawer.innerHTML = `<button class="cg-x" id="cgx">×</button>
      <div class="cg-dhead"><span class="cg-av big">${av ? `<img src="${av}" alt="">` : `<em>${esc(s.name[0])}</em>`}</span><div><h3>${esc(s.name)}</h3><small class="muted">${his.length} ${t("cgInHands")}</small></div></div>
      <form id="cgnote"><label class="cg-lab">${t("cgNote")}</label>${kindPick(n.kind)}
        <textarea name="note" rows="7" class="sensitive" placeholder="${t("oppNote")}">${esc(n.note || "")}</textarea>
        <button class="btn btn-sm btn-red">${t("cgNoteSave")}</button><span class="saved" id="cgnsaved"></span></form>
      <div class="cg-dlist">${his.slice(0, 40).map((h) => `<a href="#/cgwc/${h.id}${qs({})}" class="${h === cur ? "on" : ""}"><span>${t("cgDay")} ${h.day} · #${h.n}</span><b>${cgAmt(h.pot)}</b></a>`).join("")}</div>`;
    drawer.hidden = false; requestAnimationFrame(() => drawer.classList.add("open"));
    const f = $("#cgnote"); bindKind(f);
    const saveIt = async () => { const row = { nick: s.name, note: f.note.value.trim(), kind: kindOf(f), site: "cgwc" }; await db.saveNote(row);
      const i = notes.findIndex((x) => x.nick === s.name); i >= 0 ? (notes[i] = { ...notes[i], ...row }) : notes.push(row);
      $("#cgnsaved").textContent = "✓ " + t("cgNoteSaved");
      const pl = $(".cg-plate", seatEl(s.seat)); if (pl && !$(".cg-hasnote", pl)) pl.insertAdjacentHTML("beforeend", `<span class="cg-hasnote">✎</span>`); };
    f.onsubmit = async (ev) => { ev.preventDefault(); await saveIt(); };
    f.note.onblur = () => { if (f.note.value.trim() !== (notes.find((x) => x.nick === s.name)?.note || "")) saveIt(); };
    $("#cgx").onclick = closeNote; setTimeout(() => f.note.focus(), 250);
  };
  const closeNote = () => { drawer.classList.remove("open"); setTimeout(() => { drawer.hidden = true; }, 260); };
  for (const s of cur.seats) $(".cg-plate", seatEl(s.seat)).onclick = () => openNote(s);

  const idx = list.indexOf(cur);
  document.onkeydown = (e) => {
    if (!location.hash.startsWith("#/cgwc")) { document.onkeydown = null; return; }
    if (e.target.closest?.("input,textarea,select")) { if (e.key === "Escape") e.target.blur(); return; }
    const k = e.key;
    if (k === "ArrowRight") { e.preventDefault(); stop(); go(at + 1, true); }
    else if (k === "ArrowLeft") { e.preventDefault(); stop(); go(at - 1); }
    else if (k === " ") { e.preventDefault(); play(); }
    else if (k === "ArrowDown" && list[idx + 1]) { e.preventDefault(); location.hash = `#/cgwc/${list[idx + 1].id}${qs({})}`; }
    else if (k === "ArrowUp" && list[idx - 1]) { e.preventDefault(); location.hash = `#/cgwc/${list[idx - 1].id}${qs({})}`; }
    else if (k === "Escape") closeNote();
    else if (k.toLowerCase() === "n") { const s = cur.seats.find((x) => x.seat === (steps[at].active ?? steps[at].last)) || cur.seats[0]; e.preventDefault(); openNote(s); }
  };
  $(".cg-item.on")?.scrollIntoView({ block: "nearest" });
}
