/* Μηχανή αντιστοίχισης αιτημάτων με το απόθεμα. Χωρίς LLM: λέξεις-κλειδιά, ελληνικά συνώνυμα, ομάδες ατόμων. */
(function (g) {
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ς/g, 'σ');

  // Ομάδες ατόμων
  const GROUPS = {
    men:   { one: 'άντρα', many: 'άντρες', adj: 'αντρικά' },
    women: { one: 'γυναίκα', many: 'γυναίκες', adj: 'γυναικεία' },
    kids:  { one: 'παιδί', many: 'παιδιά', adj: 'παιδικά' },
    baby:  { one: 'βρέφος', many: 'βρέφη', adj: 'βρεφικά' }
  };
  const GROUP_WORDS = [
    ['men',   /^(αντρ|ανδρ|κυριοσ$|κυριοι$|κυριου|πατερα|μπαμπα|men$|man$|male|gentlem)/],
    ['women', /^(γυναικ|κυρια$|κυριεσ$|κυριων$|κοπελ|μητερα|μαμα|εγκυ|women|woman|female|lad(y|ies))/],
    ['kids',  /^(παιδ|αγορ|κοριτσ|εφηβ|kid|child|boy|girl|teen)/],
    ['baby',  /^(μωρ|βρεφ|νεογν|baby|babies|infant|newborn)/],
    ['adults',/^(ενηλικ|adult)/]
  ];
  // Από κατηγορία του Sheet σε ομάδες
  const CAT_GROUPS = {
    'Αντρικά': ['men'], 'Γυναικεία': ['women'], 'Ενηλίκων': ['men', 'women'],
    'Παιδικά': ['kids'], 'Βρεφικά': ['baby'], 'Λευκά είδη': ['men', 'women', 'kids', 'baby']
  };

  // Είδη (έννοιες). word: ρίζες λέξεων μετά από κανονικοποίηση. like: παρόμοια είδη για πρόταση.
  const CONCEPTS = [
    { id: 'jacket',     label: 'μπουφάν',      word: /^(μπουφαν|παλτ|καμπαρντιν|αντιανεμικ|τζακετ|jacket|coat|parka)/, like: ['cardigan', 'sweatshirt'] },
    { id: 'cardigan',   label: 'ζακέτες',      word: /^(ζακετ|cardigan)/, like: ['sweatshirt', 'jacket'] },
    { id: 'sweatshirt', label: 'φούτερ',       word: /^(φουτερ|πουλοβερ|πλεκτ|hood|sweat)/, like: ['cardigan', 'top'] },
    { id: 'tshirt',     label: 'κοντομάνικα',  word: /^(κοντομανικ|t-?shirt|τισερτ|μακο$|μακω)/, like: ['top'] },
    { id: 'top',        label: 'μπλούζες',     word: /^(μπλουζ|πουκαμισ|τοπ$|top|shirt|blouse)/, like: ['sweatshirt', 'cardigan'] },
    { id: 'pants',      label: 'παντελόνια',   word: /^(παντελον|τζιν|κολαν|pant|trouser|jean|legging)/, like: ['tracksuit', 'shorts', 'summer'] },
    { id: 'tracksuit',  label: 'φόρμες',       word: /^(φορμ|tracksuit|jogger)/, like: ['pants', 'sweatshirt'] },
    { id: 'shorts',     label: 'βερμούδες / σορτσάκια', word: /^(βερμουδ|σορτσ|shorts?$)/, like: ['summer', 'pants'] },
    { id: 'summer',     label: 'καλοκαιρινά',  word: /^(καλοκαιρ|summer)/, like: ['tshirt', 'shorts'] },
    { id: 'dress',      label: 'φορέματα',     word: /^(φορεμ|dress)/, like: ['skirt', 'summer', 'pants'] },
    { id: 'skirt',      label: 'φούστες',      word: /^(φουστ|skirt)/, like: ['dress', 'pants'] },
    { id: 'shoes',      label: 'παπούτσια',    word: /^(παπουτσ|υποδημ|αθλητικ|μποτ|μποτακ|παντοφλ|σαγιοναρ|σανδαλ|shoe|sneaker|boot|slipper|sandal)/, like: [] },
    { id: 'socks',      label: 'κάλτσες',      word: /^(καλτσ|sock)/, like: [] },
    { id: 'gloves',     label: 'γάντια',       word: /^(γαντ|glove)/, like: ['hat', 'scarf'] },
    { id: 'hat',        label: 'σκούφοι',      word: /^(σκουφ|καπελ|hat$|beanie|cap$)/, like: ['gloves', 'scarf'] },
    { id: 'scarf',      label: 'κασκόλ',       word: /^(κασκολ|φουλαρ|scarf)/, like: ['hat', 'gloves'] },
    { id: 'pajamas',    label: 'πιτζάμες',     word: /^(πιτζαμ|πυτζαμ|pajama|pyjama)/, like: ['tracksuit', 'summer'] },
    { id: 'bedding',    label: 'κλινοσκεπάσματα', word: /^(κλινοσκεπασ|κουβερτ|σεντον|παπλωμ|μαξιλαρ|blanket|sheet|bedding|duvet)/, like: [] },
    { id: 'babyitems',  label: 'βρεφικά είδη', word: /^(βρεφικ|πανεσ|πανακ|ζιπουν|φορμακ|diaper|nappy)/, like: [] },
    // Ευρείες ερωτήσεις
    { id: 'winter',     label: 'χειμωνιάτικα', word: /^(χειμων|ζεστ|winter|warm)/, any: ['jacket', 'cardigan', 'sweatshirt', 'gloves', 'hat', 'scarf'] },
    { id: 'clothes',    label: 'ρούχα',        word: /^(ρουχ|ρουχαλακ|clothes|clothing|ενδυμ|σετ$|πληρ|ντυσιμ|outfit|set$)/, any: '*' }
  ];
  const C = Object.fromEntries(CONCEPTS.map(c => [c.id, c]));
  // Ετικέτες που "περιέχουν" άλλες: μια μπλούζα μπορεί να είναι φούτερ ή κοντομάνικο.
  const IMPLIES = { sweatshirt: ['top'], tshirt: ['top'], summer: ['top'], gloves: [], hat: [] };

  const NUMS = {
    ενα: 1, ενασ: 1, μια: 1, μιασ: 1, ενοσ: 1, one: 1, δυο: 2, δυο_: 2, two: 2, τρια: 3, τρεισ: 3, τριων: 3, three: 3,
    τεσσερα: 4, τεσσερισ: 4, τεσσαρων: 4, four: 4, πεντε: 5, five: 5, εξι: 6, six: 6, επτα: 7, εφτα: 7, seven: 7,
    οκτω: 8, οχτω: 8, eight: 8, εννεα: 9, εννια: 9, nine: 9, δεκα: 10, ten: 10, εντεκα: 11, δωδεκα: 12
  };

  function tokens(text) {
    return norm(text).replace(/(\d)\s*\+/g, '$1+').split(/[^a-zα-ω0-9+\-]+/).filter(Boolean);
  }

  // Ετικέτες ενός είδους του Sheet, από το όνομά του (και προαιρετικά tags στο JSON)
  function tagItem(it) {
    const tags = new Set(it.tags || []);
    for (const t of tokens(it.name)) for (const c of CONCEPTS) if (!c.any && c.word.test(t)) tags.add(c.id);
    if (it.cat === 'Βρεφικά') tags.add('babyitems');
    if (/t-?shirt/i.test(it.name)) tags.add('tshirt');
    if (/παντελον/i.test(norm(it.name))) tags.add('pants');
    if (/shorts/i.test(it.name)) tags.add('shorts');
    for (const t of [...tags]) for (const x of IMPLIES[t] || []) tags.add(x);
    const groups = it.groups || CAT_GROUPS[it.cat] || ['men', 'women', 'kids', 'baby'];
    let age = null;
    const m = norm(it.name).match(/(\d+)\s*-\s*(\d+)\s*ετ/), p = norm(it.name).match(/(\d+)\s*\+\s*ετ/);
    if (m) age = [+m[1], +m[2]]; else if (p) age = [+p[1], 99];
    return { ...it, tags, groups, age };
  }

  function parse(text) {
    const tk = tokens(text);
    const groups = [];            // [{g, n}]
    const wanted = [];            // concept ids, in order
    let pendingN = null, lastNIdx = -9, age = null, loose = null;
    tk.forEach((t, i) => {
      let n = null;
      if (/^\d+$/.test(t)) n = +t; else if (NUMS[t]) n = NUMS[t];
      if (n != null) {
        const nx = tk[i + 1] || '';
        if (/^(ετ|χρον|χρονων|year|yr|μην)/.test(nx)) { age = /^μην/.test(nx) ? 0 : n; return; }
        pendingN = n; lastNIdx = i; loose = n; return;
      }
      const ag = t.match(/^(\d+)-(\d+)$/); if (ag) { age = +ag[1]; return; }
      for (const [g, re] of GROUP_WORDS) if (re.test(t)) {
        const n2 = (i - lastNIdx <= 3 && pendingN) ? pendingN : null;
        const list = g === 'adults' ? ['men', 'women'] : [g];
        for (const x of list) { const ex = groups.find(o => o.g === x); if (ex) ex.n = Math.max(ex.n || 0, n2 || 0) || null; else groups.push({ g: x, n: n2 }); }
        if (n2) pendingN = null;
        return;
      }
      for (const c of CONCEPTS) if (c.word.test(t)) { if (!wanted.includes(c.id)) wanted.push(c.id); return; }
    });
    // "βρεφικά" ως είδος σημαίνει και ομάδα βρεφών
    if (wanted.includes('babyitems') && !groups.some(o => o.g === 'baby')) groups.push({ g: 'baby', n: null });
    // Αριθμός χωρίς ομάδα: "παπούτσια για 3"
    if (groups.length && groups.every(o => !o.n) && loose && groups.length === 1) groups[0].n = loose;
    return { groups, wanted, age, loose: groups.length ? null : loose };
  }

  function makeIndex(stock) { return stock.items.filter(it => it.name && String(it.name).trim()).map(tagItem); }

  const has = it => it.qty == null || typeof it.qty !== 'number' || it.qty > 0;
  const amount = it => typeof it.qty === 'number' ? it.qty : Infinity; // "Διάφορα" = υπάρχουν

  function find(index, conceptId, g, age) {
    const c = C[conceptId];
    let ids = c.any === '*' ? null : c.any || [conceptId];
    return index.filter(it => it.groups.includes(g)
      && (conceptId === 'bedding' || it.cat !== 'Λευκά είδη')
      && (ids === null || ids.some(x => it.tags.has(x)))
      && (age == null || g !== 'kids' || !it.age || (age >= it.age[0] && age <= it.age[1])))
      .sort((a, b) => (a.cat === 'Ενηλίκων') - (b.cat === 'Ενηλίκων')); // πρώτα αντρικά/γυναικεία, μετά ενηλίκων
  }

  // Σετ: τι σημαίνει «ρούχα / πλήρες σετ / χειμωνιάτικα» για κάθε ομάδα. [έννοια, ετικέτα γραμμής]
  const SETS = {
    clothes: {
      men:   [['jacket', 'Μπουφάν'], ['top', 'Μπλούζα ή φούτερ'], ['pants', 'Παντελόνι'], ['shoes', 'Παπούτσια'], ['socks', 'Κάλτσες']],
      women: [['jacket', 'Μπουφάν'], ['top', 'Μπλούζα ή φούτερ'], ['pants', 'Παντελόνι'], ['shoes', 'Παπούτσια'], ['socks', 'Κάλτσες']],
      kids:  [['jacket', 'Μπουφάν'], ['top', 'Μπλούζα ή φούτερ'], ['pants', 'Παντελόνι'], ['shoes', 'Παπούτσια']],
      baby:  [['babyitems', 'Βρεφικά είδη']]
    },
    winter: {
      men:   [['jacket', 'Μπουφάν'], ['sweatshirt', 'Φούτερ'], ['gloves', 'Γάντια / σκούφος'], ['scarf', 'Κασκόλ']],
      women: [['jacket', 'Μπουφάν'], ['sweatshirt', 'Φούτερ'], ['gloves', 'Γάντια / σκούφος'], ['scarf', 'Κασκόλ']],
      kids:  [['jacket', 'Μπουφάν'], ['sweatshirt', 'Φούτερ']],
      baby:  [['babyitems', 'Βρεφικά είδη']]
    }
  };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  // Παίρνει έως need τεμάχια από τη λίστα, αφαιρώντας από το κοινό απόθεμα (pool)
  function take(list, need, pool) {
    const out = []; let got = 0;
    for (const it of list) {
      if (got >= need) break;
      const left = pool.get(it);
      if (!(left > 0)) continue;
      const t = Math.min(left, need - got);
      pool.set(it, left - t); got += t; out.push({ it, n: t, various: left === Infinity });
    }
    return { out, got };
  }

  // Κύρια συνάρτηση: επιστρέφει δομημένη απάντηση
  function answer(index, text) { return answerQ(index, parse(text)); }

  // Δομημένη ερώτηση από το Gemini: την ελέγχουμε πριν τη χρησιμοποιήσουμε
  function fromAI(o) {
    if (!o || typeof o !== 'object') return null;
    const groups = (Array.isArray(o.groups) ? o.groups : []).filter(x => x && GROUPS[x.g]).slice(0, 12)
      .map(x => ({ g: x.g, n: Number.isInteger(x.n) && x.n > 0 && x.n <= 500 ? x.n : null, age: Number.isInteger(x.age) && x.age > 0 && x.age < 19 ? x.age : null }));
    const wanted = [...new Set((Array.isArray(o.wanted) ? o.wanted : []).filter(w => C[w]))];
    const other = (Array.isArray(o.other) ? o.other : []).filter(x => typeof x === 'string').slice(0, 5);
    if (!groups.length && !wanted.length && !other.length) return null;
    return { groups, wanted, age: null, loose: null, other };
  }

  function answerQ(index, q) {
    if (!q.wanted.length && q.other && q.other.length) return { kind: 'other', q };
    if (!q.wanted.length && !q.groups.length) return { kind: 'help', q };
    let groups = q.groups.length ? q.groups : ['men', 'women', 'kids'].map(g => ({ g, n: q.loose, assumed: true }));
    if (!q.groups.length && q.wanted.length && q.wanted.every(w => w === 'bedding')) groups = [{ g: 'men', n: q.loose, all: true }];
    const wanted = q.wanted.length ? q.wanted : ['clothes'];
    const pool = new Map(index.map(it => [it, amount(it) > 0 ? amount(it) : 0]));
    const blocks = groups.map(({ g, n, assumed, all, age: gAge }) => {
      const need = n || 1;
      const age = gAge != null ? gAge : q.age;
      // Ανάπτυξη σετ σε γραμμές
      const lines = [];
      for (const cid of wanted) {
        if (SETS[cid]) { for (const [c, l] of SETS[cid][g] || []) if (!lines.some(x => x.cid === c)) lines.push({ cid: c, label: l, set: true }); }
        else if (!lines.some(x => x.cid === cid)) lines.push({ cid, label: cap(C[cid].label) });
      }
      // Πρώτα τα κανονικά είδη για όλες τις γραμμές, μετά τα παρόμοια από ό,τι περισσεύει
      const rows = lines.map(L => {
        const list = find(index, L.cid, g, age);
        const r = take(list, need, pool);
        const total = list.reduce((t, it) => t + amount(it), 0); // σύνολο σε όλες τις κούτες (αντρικά/γυναικεία + ενηλίκων)
        return { ...L, need, main: r.out, got: r.got, alt: [], altGot: 0, total, boxes: list.filter(has).map(it => it.code) };
      });
      for (const r of rows) {
        if (r.got >= need) continue;
        const cands = [];
        for (const lid of C[r.cid].like || []) for (const it of find(index, lid, g, age)) if (!cands.includes(it) && !r.main.some(m => m.it === it)) cands.push(it);
        const a = take(cands, need - r.got, pool);
        r.alt = a.out; r.altGot = a.got;
      }
      for (const r of rows) {
        r.missing = Math.max(0, need - r.got - r.altGot);
        r.status = r.got >= need ? 'yes' : r.missing === 0 ? 'alt' : (r.got + r.altGot) > 0 ? 'part' : 'no';
        r.elsewhere = r.got === 0 ? Object.keys(GROUPS).filter(o => o !== g && find(index, r.cid, o, null).some(has)) : [];
      }
      const full = Math.min(...rows.map(r => r.got));
      const withAlt = Math.min(...rows.map(r => r.got + r.altGot));
      return { g: all ? 'all' : g, n, age, need, assumed: !!assumed && !all, rows, full, withAlt, isSet: wanted.some(w => SETS[w]) };
    });
    return { kind: 'result', q, blocks, other: q.other || [] };
  }

  g.Engine = { norm, parse, makeIndex, answer, answerQ, fromAI, GROUPS, CONCEPTS };
})(typeof window !== 'undefined' ? window : globalThis);
