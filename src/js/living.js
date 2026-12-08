  /* ------------------------------- healthy living -------------------------------
     A page under Learn with four tabs. Recipes: each has a page of its own, with servings that
     scale the amounts, ingredients and steps to tick off as you go, and the screen kept on while
     you cook. Supplements: each is a card that opens to what the trials found, how strong that
     is, the amounts studied, what to check first and the sources. Routines: healthy sleep habits,
     a morning, the day and an evening, each step with the practices that fit. Light: a light box
     and red and near-infrared light, as cards like the supplements'. Cold and heat: cold water and
     plunges, and saunas and hot baths, as cards too, with links to the practices that fit.
     #living opens the tab you had last, #living/<tab> opens a tab, #living/<recipe> a recipe's
     page, #living/<supplement, light or temperature card> its card, opened, and #living/<routine>
     that routine.
  -------------------------------------------------------------------------------- */

  var LV = { tab: "", rid: "", n: 0, base: 0, cook: false };
  var LV_UNITS = { g: "g", ml: "ml", tsp: "tsp", tbsp: "tbsp", cm: "cm", tin: ["tin", "tins"], handful: ["handful", "handfuls"],
    slice: ["slice", "slices"], pinch: ["pinch", "pinches"] };
  var LV_MAX = 12;                         // servings
  var LV_TABS = [["recipes", "Recipes"], ["supplements", "Supplements"], ["routines", "Routines"], ["light", "Light"], ["cold-heat", "Cold and heat"]];
  var LV_SHORT = { "sleep-habits": "Sleep habits", morning: "Morning", daytime: "Through the day", evening: "Evening" };

  function routineById(id) { for (var i = 0; i < ROUTINES.length; i++) if (ROUTINES[i].id === id) return ROUTINES[i]; return null; }
  function recipeById(id) { for (var i = 0; i < RECIPES.length; i++) if (RECIPES[i].id === id) return RECIPES[i]; return null; }
  function suppById(id) {                  // a supplement's card, a light's, cold's or heat's, or coffee's
    var all = SUPPS.concat(SUPPS_MORE, LIGHTS, TEMPS, [COFFEE]);
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }
  // a number keeps its unit on the same line: "1 to 2\u00a0g", "80\u00a0minutes"
  function lvNb(s) { return String(s).replace(/(\d) (?=(?:g|mg|µg|kg|IU|ml|L|cm|mmol\/L|min|minutes|hours|weeks|days|years)\b)/g, "$1\u00a0"); }
  function lvMins(m) { return m >= 60 ? Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : "") : m + " min"; }
  function lvTime(r) { return lvMins(r.prep + r.cook) + (r.rest ? ", " + r.rest : ""); }

  /* ----- amounts, scaled to the servings ----- */
  // spoons, counts and tins to the nearest quarter or half, as a cook would say them
  function lvFrac(x, step) {
    var q = Math.max(step, Math.round(x / step) * step), w = Math.floor(q + 1e-9), f = Math.round((q - w) * 100) / 100;
    var s = { 0.25: "¼", 0.5: "½", 0.75: "¾" }[f] || "";
    return w ? w + s : s || String(q);
  }
  // grams and millilitres rounded more coarsely the more there is; a litre or more in litres
  function lvMetric(x, u) {
    var r = x < 20 ? Math.max(1, Math.round(x)) : x < 250 ? Math.round(x / 5) * 5 : x < 1000 ? Math.round(x / 10) * 10 : Math.round(x / 50) * 50;
    if (u === "ml" && r >= 1000) return r / 1000 + " L";
    return r + " " + u;
  }
  // [amount, unit, name, note] at k times the recipe's servings: the amount to show, and the name in
  // the singular or the plural to go with it
  function lvAmt(it, k) {
    var q = it[0], u = it[1], one = Array.isArray(it[2]) ? it[2][0] : it[2], many = Array.isArray(it[2]) ? it[2][1] : it[2];
    if (q === null) return { a: "", n: many };
    var x = q * k, v;
    if (u === "g" || u === "ml") return { a: lvMetric(x, u), n: one };
    if (u === "cm") return { a: Math.max(0.5, Math.round(x * 2) / 2) + " cm", n: one };
    if (u === "tsp" || u === "tbsp") return { a: lvFrac(x, 0.25) + " " + u, n: one };
    if (LV_UNITS[u]) {                     // tins by the half, handfuls, slices and pinches whole
      var st = u === "tin" ? 0.5 : 1;
      v = Math.max(st, Math.round(x / st) * st);
      return { a: lvFrac(v, st) + " " + LV_UNITS[u][v > 1 ? 1 : 0], n: v > 1 ? many : one };
    }
    v = Math.max(0.5, Math.round(x * 2) / 2);   // a count: half an onion is still an onion
    return { a: lvFrac(v, 0.5), n: v > 1 ? many : one };
  }
  function lvIngLi(it, i, k, grp) {
    var m = lvAmt(it, k);
    return '<li><label><input type="checkbox" data-ing="' + grp + i + '"><span><b class="lv-q" data-q="' + grp + i + '">' + esc(m.a) + "</b> " +
      '<span class="lv-n" data-n="' + grp + i + '">' + esc(m.n) + "</span>" + (it[3] ? "<small>" + esc(it[3]) + "</small>" : "") + "</span></label></li>";
  }

  /* ----- the list: two tabs ----- */
  function libRecipe(r) {
    return { key: "r:" + r.id, type: "recipe", name: r.name, blurb: r.why, goal: "", also: [], method: "", posture: [], nopos: true, needs: [],
      mins: [r.prep + r.cook, r.prep + r.cook], minsTxt: lvTime(r), label: "Recipe · serves " + r.serves, href: "#living/" + r.id,
      icon: "bowl", col: "var(--food)", strength: 0, badges: r.tags.map(function (t) { return ["", t]; }) };
  }
  function lvBest(s) {                     // a supplement's best-supported use
    if (!s.uses) return [s.ev, s.what];
    var b = s.uses[0];
    s.uses.forEach(function (u) { if (u[0] > b[0]) b = u; });
    return [b[0], b[1]];
  }
  function lvRefs(refs) {
    return '<details class="ev lv-refs"><summary>Sources (' + refs.length + ")</summary><ol class=\"lv-refl\">" + refs.map(function (r) {
      return "<li>" + esc(r[0]) + ' <a href="' + esc(r[1]) + '" target="_blank" rel="noopener">' + esc(r[2] || "Link") + "</a></li>";
    }).join("") + "</ol></details>";
  }
  /* How much of a cup's caffeine is still in the body, hour by hour: taken up with a peak at about
     45 minutes, then cleared with the average half-life of 4 hours (the line) or anything from 2 to 8
     (the band), the range EFSA gives for healthy adults. A one-compartment model, drawn to show what a
     half-life means; real levels vary with the person and the cup. */
  function lvCaffeineSvg() {
    var W = 340, Hh = 176, L = 38, R = 12, T = 14, B = 40, pw = W - L - R, ph = Hh - T - B, TM = 24, KA = 4.5;
    var X = function (t) { return (L + t / TM * pw).toFixed(1); }, Y = function (f) { return (T + (1 - f) * ph).toFixed(1); };
    var amt = function (half, t) { var ke = Math.LN2 / half; return KA / (KA - ke) * (Math.exp(-ke * t) - Math.exp(-KA * t)); };
    var pts = function (half) { var a = []; for (var i = 0; i <= TM * 4; i++) a.push([i / 4, amt(half, i / 4)]); return a; };
    var line = function (a) { return a.map(function (p, i) { return (i ? "L" : "M") + X(p[0]) + " " + Y(p[1]); }).join(""); };
    var band = line(pts(8)) + pts(2).reverse().map(function (p) { return "L" + X(p[0]) + " " + Y(p[1]); }).join("") + "Z";
    var g = "";
    [0, 0.5, 1].forEach(function (f) {
      g += '<line class="lv-cv-grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(f) + '" y2="' + Y(f) + '"/>' +
        '<text class="lv-cv-t" x="' + (L - 7) + '" y="' + Y(f) + '" text-anchor="end" dominant-baseline="middle">' + (f ? f * 100 + "%" : "0") + "</text>";
    });
    [0, 4, 8, 12, 16, 20, 24].forEach(function (t) {
      g += '<text class="lv-cv-t" x="' + X(t) + '" y="' + (T + ph + 15) + '" text-anchor="middle">' + t + "</text>";
    });
    g += '<text class="lv-cv-t" x="' + (L + pw / 2) + '" y="' + (T + ph + 32) + '" text-anchor="middle">hours after the cup</text>';
    var dot = function (t, lab) {
      var f = amt(4, t);
      return '<circle class="lv-cv-dot" cx="' + X(t) + '" cy="' + Y(f) + '" r="4.5"/>' +
        '<text class="lv-cv-lab" x="' + (+X(t) + 9) + '" y="' + (+Y(f) - 7) + '">' + lab + "</text>";
    };
    return '<figure class="lv-curve"><svg viewBox="0 0 ' + W + " " + Hh + '" role="img" aria-labelledby="lvCvT">' +
      '<title id="lvCvT">How much of a cup\'s caffeine is still in your body, hour by hour</title>' + g +
      '<path class="lv-cv-band" d="' + band + '"/><path class="lv-cv-line" d="' + line(pts(4)) + '"/>' +
      dot(4, "half at 4 h") + dot(8, "a quarter at 8 h") + "</svg>" +
      "<figcaption>How much of a cup's caffeine is still in your body, hour by hour. The line is the average, a half-life of 4 hours: " +
        "a coffee at 2 pm still has a quarter of its caffeine in you at 10 pm. The band is the usual range between people, half-lives from 2 to 8 hours: " +
        "someone who clears it slowly still has half of it at 10 pm.</figcaption></figure>";
  }
  function lvSupCard(s) {
    var b = lvBest(s), brief = !s.uses;
    var h = '<details class="lv-sup' + (brief ? " lv-brief" : "") + '" id="lv-' + s.id + '">' +
      '<summary><span class="pc-ic"><svg class="i" aria-hidden="true"><use href="#i-' + (s.icon || "pill") + '"/></svg></span>' +
        '<span class="lv-sum"><span class="pc-top"><b>' + esc(s.name) + "</b>" + dots(b[0]) + "</span>" +
          '<span class="lv-best">' + (brief ? "" : "Best evidence: ") + esc(brief ? b[1] : b[1].charAt(0).toLowerCase() + b[1].slice(1)) + "</span>" +
          (brief ? "" : '<span class="pc-blurb">' + esc(s.lead) + "</span>") + "</span>" +
        '<svg class="i lv-chev" aria-hidden="true"><use href="#i-up"/></svg></summary><div class="lv-body">';
    if (brief) {
      h += "<p>" + esc(lvNb(s.text)) + "</p>" +
        '<p class="lv-care1"><svg class="i" aria-hidden="true"><use href="#i-warn"/></svg><span>' + esc(lvNb(s.care)) + "</span></p>";
    } else {
      if (s.body) h += "<h3>What it does in your body</h3><ul class=\"lv-fx\">" + s.body.map(function (x) {
          return "<li><b>" + esc(x[0]) + "</b><p>" + esc(lvNb(x[1])) + "</p>" + (x[2] === "curve" ? lvCaffeineSvg() : "") + "</li>";
        }).join("") + "</ul><h3 class=\"lv-h3-gap\">What it may help</h3>";
      else h += "<h3>What it may help</h3>";
      h += "<ul class=\"lv-uses\">" + s.uses.map(function (u) {
          return '<li><span class="lv-use-h"><b>' + esc(u[1]) + "</b>" + dots(u[0]) + "</span><p>" + esc(lvNb(u[2])) + "</p></li>";
        }).join("") + "</ul>" +
        '<dl class="lv-facts">' + (s.facts || [[s.light ? "Doses studied" : "Amounts studied", s.amount], [s.light ? "How to use it" : "How to take it", s.how],
          [s.food ? "In food" : "What to buy", s.food || s.buy]]).map(function (f) { return "<div><dt>" + esc(f[0]) + "</dt><dd>" + esc(lvNb(f[1])) + "</dd></div>"; }).join("") + "</dl>" +
        '<div class="lv-care"><h3><svg class="i" aria-hidden="true"><use href="#i-warn"/></svg>Check first</h3><ul>' +
          s.care.map(function (c) { return "<li>" + esc(lvNb(c)) + "</li>"; }).join("") + "</ul></div>";
      if (s.go) h += '<p class="lv-go lv-card-go"><span>In Entrain</span>' + s.go.map(lvChip).join("") + "</p>";
    }
    return h + lvRefs(s.refs) + "</div></details>";
  }
  /* What a step's links lead to, named on the button that shows them: practices, recipes, both,
     or other pages (another routine, a light or coffee card). */
  function lvGoLabel(go) {
    var pr = 0, rc = 0, ot = 0;
    go.forEach(function (g) {
      if (/^#(practice\/|breathe\/|sleep-sounds$)/.test(g[0])) pr++;
      else if (recipeById(g[0].replace(/^#living\//, ""))) rc++;
      else ot++;
    });
    return ot ? "See also" : rc && pr ? "Suggested recipes and practices" : rc ? "Suggested recipes" : "Suggested practices";
  }
  // a link to a practice or a page, with the cup while it's a new technique this device hasn't unlocked
  function lvChip(g) { return '<a class="lv-chip" href="' + esc(g[0]) + '">' + esc(g[1]) + (supLocked(lnItem(g[0])) ? supTag(true) : "") + "</a>"; }
  // after an unlock: the cups go from the links on the page, without drawing it again (supRefresh)
  function lvMark() {
    var el = $("#lvBody");
    if (!el) return;
    el.querySelectorAll("a.lv-chip").forEach(function (a) {
      var tag = a.querySelector(".sup-tag"), lk = supLocked(lnItem(a.getAttribute("href")));
      if (lk && !tag) a.insertAdjacentHTML("beforeend", supTag(true));
      else if (!lk && tag) tag.parentNode.removeChild(tag);
    });
  }
  // a routine: its steps, each with when (if it has a time), what and why, and the practices that fit behind a button
  function lvRoutine(r) {
    var timed = r.steps.some(function (x) { return x.w; });
    return '<section class="lv-rt" id="lv-' + r.id + '" aria-labelledby="lvh-' + r.id + '">' +
      '<h2 class="lv-rt-h" id="lvh-' + r.id + '"><span class="pc-ic"><svg class="i" aria-hidden="true"><use href="#i-' + r.icon + '"/></svg></span>' + esc(r.name) + "</h2>" +
      '<p class="lv-rt-lede">' + esc(lvNb(r.lead)) + "</p>" +
      '<ol class="lv-rsteps' + (timed ? " lv-timed" : "") + '">' + r.steps.map(function (x) {
        return "<li>" + (x.w ? '<span class="lv-when">' + esc(x.w) + "</span>" : "") + "<b>" + esc(x.t) + "</b><p>" + esc(lvNb(x.p)) + "</p>" +
          (x.go ? '<details class="lv-sugg"><summary>' + esc(lvGoLabel(x.go)) + '<span class="lv-sugg-n" aria-hidden="true">' + x.go.length + "</span>" +
            '<svg class="i lv-chev" aria-hidden="true"><use href="#i-up"/></svg></summary>' +
            '<p class="lv-go">' + x.go.map(lvChip).join("") + "</p></details>" : "") + "</li>";
      }).join("") + "</ol>" + lvRefs(r.refs) + "</section>";
  }
  var LV_LEGEND = '<p class="pr-legend">Evidence' +
    '<span><span class="strength" aria-hidden="true"><i class="on"></i><i class="on"></i><i class="on"></i></span>strong</span>' +
    '<span><span class="strength" aria-hidden="true"><i class="on"></i><i class="on"></i><i></i></span>moderate</span>' +
    '<span><span class="strength" aria-hidden="true"><i class="on"></i><i></i><i></i></span>limited</span></p>';
  function lvList() {
    var tabs = '<div class="g-tabs lv-tabs" role="tablist" aria-label="Healthy living">' + LV_TABS.map(function (t, i) {
      return '<button class="g-tab" role="tab" id="lvt-' + t[0] + '" data-tab="' + t[0] + '" aria-controls="lvp-' + t[0] + '" aria-selected="' + !i + '"' + (i ? ' tabindex="-1"' : "") + ">" + t[1] + "</button>";
    }).join("") + "</div>";
    var rec = '<div class="lv-panel" role="tabpanel" id="lvp-recipes" aria-labelledby="lvt-recipes">' +
      '<p class="lv-lede">Simple, nourishing food, most of it from one pot. Each recipe scales to the number you\'re cooking for, and keeps the screen on while you cook.</p>' +
      '<ul class="pr-list lv-rlist">' + RECIPES.map(function (r) { return libRow(libRecipe(r)); }).join("") + "</ul></div>";
    var sup = '<div class="lv-panel" role="tabpanel" id="lvp-supplements" aria-labelledby="lvt-supplements" hidden>' +
      '<p class="lv-lede">What the research says about the supplements people ask about most, and about coffee: what each may help and how strong the evidence is, the amounts studied, and what to check before you start. Food comes first; supplements fill gaps.</p>' +
      safeBox([SAFE_SUPPS]) + LV_LEGEND +
      '<h2 class="visually-hidden">The supplements asked about most</h2><div class="lv-sups">' + SUPPS.map(lvSupCard).join("") + "</div>" +
      '<h2 class="lv-h2">Coffee</h2>' +
      '<div class="lv-sups">' + lvSupCard(COFFEE) + "</div>" +
      '<h2 class="lv-h2">Also asked about</h2>' +
      '<div class="lv-sups">' + SUPPS_MORE.map(lvSupCard).join("") + "</div>" +
      '<p class="pr-note">Not medical advice, and no substitute for a blood test where one would tell you more: vitamin D, B12 and iron are better tested than guessed. ' +
        'Choose products tested by a third party. The sources were checked in October 2026, coffee\'s in November, and each card lists its own.</p></div>';
    var rtn = '<div class="lv-panel" role="tabpanel" id="lvp-routines" aria-labelledby="lvt-routines" hidden>' +
      '<p class="lv-lede">Healthy sleep habits, and a morning, a day and an evening built around them: suggestions to make your own, with the research behind each and the practices that fit.</p>' +
      '<nav class="lv-jump" aria-label="Routines">' + ROUTINES.map(function (r) { return '<a class="lv-chip" href="#living/' + r.id + '">' + esc(LV_SHORT[r.id] || r.name) + "</a>"; }).join("") + "</nav>" +
      ROUTINES.map(lvRoutine).join("") +
      '<p class="pr-note">Not medical advice: for sleep problems that last, see a doctor. The sources were checked in October 2026, and each routine lists its own.</p></div>';
    var lit = '<div class="lv-panel" role="tabpanel" id="lvp-light" aria-labelledby="lvt-light" hidden>' +
      '<p class="lv-lede">Light at the right time is the body clock\'s strongest signal. Here is what the research says about two kinds of light therapy you can use at home: what each may help, how strong the evidence is, how to use it and what to check first.</p>' +
      safeBox([SAFE_LIGHT]) + LV_LEGEND +
      '<div class="lv-sups">' + LIGHTS.map(lvSupCard).join("") + "</div>" +
      '<p class="pr-note">Not medical advice. The sources were checked in October 2026, and each card lists its own.</p></div>';
    var tmp = '<div class="lv-panel" role="tabpanel" id="lvp-cold-heat" aria-labelledby="lvt-cold-heat" hidden>' +
      '<p class="lv-lede">Cold water wakes you up, and heat helps you wind down. Here is what the research says about each: what it may help, how strong the evidence is, the amounts studied, how to start and what to check first.</p>' +
      safeBox([SAFE_TEMP]) + hcBox(["cold", "heat"]) + LV_LEGEND +
      '<div class="lv-sups">' + TEMPS.map(lvSupCard).join("") + "</div>" +
      '<p class="pr-note">Not medical advice. The sources were checked in November 2026, and each card lists its own.</p></div>';
    return '<a class="si-back" href="#learn"><svg class="i" aria-hidden="true"><use href="#i-back"/></svg>Learn</a>' +
      '<p class="v-lede lv-intro">Food, sleep and daily routines that look after you, and an honest look at supplements and light.</p>' + tabs + rec + sup + rtn + lit + tmp;
  }
  function lvTab(tab, focus) {
    if (!LV_TABS.some(function (t) { return t[0] === tab; })) tab = "recipes";
    LV.tab = tab;
    store.set("livTab", tab);
    LV_TABS.forEach(function (t) {
      var b = $("#lvt-" + t[0]), on = t[0] === tab;
      if (!b) return;
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
      $("#lvp-" + t[0]).hidden = !on;
      if (on && focus) b.focus();
    });
  }

  /* ----- a recipe's page ----- */
  function lvRecipe(r) {
    LV.rid = r.id; LV.base = r.serves; LV.n = r.serves;
    var serve = r.serve || [];
    var h = '<a class="si-back" href="#living/recipes"><svg class="i" aria-hidden="true"><use href="#i-back"/></svg>Healthy living</a>' +
      '<div class="si-head">' +
        '<div class="si-top"><span class="si-kind">' + esc("Recipe · " + lvTime(r)) + "</span>" + favBtn("r:" + r.id, r.name) + "</div>" +
        "<h2>" + esc(r.name) + "</h2>" +
        '<p class="si-blurb">' + esc(r.why) + "</p>" +
        '<p class="lv-tags">' + r.tags.map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("") + "</p>" +
      "</div>" +
      '<div class="si-grid"><div class="si-main lv-recipe">' +
        '<h3 id="lvIngH">Ingredients</h3><ul class="lv-ing" aria-labelledby="lvIngH">' + r.ing.map(function (it, i) { return lvIngLi(it, i, 1, "i"); }).join("") + "</ul>" +
        (serve.length ? '<h4 id="lvSrvH">To serve</h4><ul class="lv-ing" aria-labelledby="lvSrvH">' + serve.map(function (it, i) { return lvIngLi(it, i, 1, "s"); }).join("") + "</ul>" : "") +
        '<h3 id="lvStepH">Method</h3><ol class="lv-steps" aria-labelledby="lvStepH">' + r.steps.map(function (s, i) {
          return '<li><label><input type="checkbox" data-step="' + i + '"><span>' + esc(lvNb(s)) + "</span></label></li>";
        }).join("") + "</ol>" +
        (r.tips && r.tips.length ? "<h3>Good to know</h3><ul class=\"lv-tips\">" + r.tips.map(function (t) { return "<li>" + esc(lvNb(t)) + "</li>"; }).join("") + "</ul>" : "") +
        (r.keep ? '<p class="lv-keep"><b>Keeping it.</b> ' + esc(lvNb(r.keep)) + "</p>" : "") +
        (r.drink ? "" : '<div class="note-card lv-eat"><p><b>When it\'s ready,</b> eat it slowly: the Mindful Meal starts with a few slow breaths and a moment of gratitude, then takes you through the first bites.</p>' +
          '<a class="btn" href="#practice/meal">Mindful Meal</a></div>') +                // a dish, not a drink
      "</div>" +
      '<div class="si-side"><div class="si-opts lv-opts">' +
        '<div class="so-row"><span class="so-l">Servings<small id="lvServNote">' + esc(lvServNote()) + "</small></span>" +
          '<span class="so-step lv-serv"><button data-d="-1" aria-label="One serving fewer">−</button><b id="lvServ" aria-live="polite">' + LV.n + "</b>" +
          '<button data-d="1" aria-label="One serving more">+</button></span></div>' +
        pToggle("lvWake", "Keep the screen on", LV.cook, "While this recipe is open, so it's there when your hands are busy.") +
      "</div></div></div>";
    return h;
  }
  function lvServNote() { return LV.n === LV.base ? "As written. The amounts change to match." : "Scaled from " + LV.base + ". Cooking times stay the same; a bigger pot may need longer to come to the boil."; }
  function lvServ(d) {
    var r = recipeById(LV.rid);
    if (!r) return;
    var n = Math.max(1, Math.min(LV_MAX, LV.n + d));
    if (n === LV.n) return;
    LV.n = n;
    var k = n / r.serves;
    [["i", r.ing], ["s", r.serve || []]].forEach(function (g) {
      g[1].forEach(function (it, i) {
        var m = lvAmt(it, k), q = document.querySelector('[data-q="' + g[0] + i + '"]'), nm = document.querySelector('[data-n="' + g[0] + i + '"]');
        if (q && q.textContent !== m.a) q.textContent = m.a;
        if (nm && nm.textContent !== m.n) nm.textContent = m.n;
      });
    });
    bSetT("#lvServ", String(n));
    bSetT("#lvServNote", lvServNote());
    lvServSync();
  }
  function lvServSync() {
    document.querySelectorAll(".lv-serv button").forEach(function (b) {
      var off = b.dataset.d < 0 ? LV.n <= 1 : LV.n >= LV_MAX;
      b.setAttribute("aria-disabled", off ? "true" : "false");
    });
  }

  /* ----- opening it: the list, a tab, a recipe, or a supplement's card ----- */
  function lvOpen(rest) {
    var el = $("#lvBody"), r = recipeById(rest), s = r ? null : suppById(rest), rt = r || s ? null : routineById(rest);
    if (r) {
      window.scrollTo(0, 0);
      el.innerHTML = lvRecipe(r);
      el.style.setProperty("--pcol", "var(--food)");
      bSetT("#viewTitle", r.name);
      document.title = r.name + " | Entrain";
      lvServSync();
      wlKick();
      return;
    }
    if (LV.rid) { lvLeave(); window.scrollTo(0, 0); }
    if (rest && !s && !rt && !LV_TABS.some(function (t) { return t[0] === rest; })) { location.replace("#living"); return; }
    el.innerHTML = lvList();
    el.style.setProperty("--pcol", "var(--food)");
    lvTab(s ? (s.light ? "light" : s.temp ? "cold-heat" : "supplements") : rt ? "routines" : rest || store.get("livTab") || "recipes");
    var card = s || rt ? document.getElementById("lv-" + (s || rt).id) : null;
    if (card) {                            // a card opens; a routine is scrolled to
      if (s) card.open = true;
      setTimeout(function () {
        jumpTo(card);
        fdHit(card);
      }, 40);
    }
  }
  // leaving a recipe lets the screen sleep again
  function lvLeave() {
    if (!LV.rid && !LV.cook) return;
    LV.rid = ""; LV.cook = false;
    wlKick();
  }

  /* ----- search: the page, each recipe and each supplement ----- */
  function fdLiving(out) {
    out.push(fdEntry("living", "Healthy living", "Learn · recipes, supplements, routines, light, cold and heat",
      ["Simple, nourishing recipes such as congee, kitchari and dal, what the research says about omega-3, coenzyme Q10, creatine, vitamin D, magnesium, B12 and more, healthy sleep habits and a morning and evening routine, light therapy, and cold water and saunas."], "#living",
      { ic: "leaf", col: "var(--food)", w: 1.1, tags: "healthy living food nutrition diet eating recipes cooking supplements vitamins routine habits sleep light cold heat sauna" }));
    ROUTINES.forEach(function (r) {
      out.push(fdEntry("living", r.name, "Healthy living · routines", [r.lead].concat(r.steps.map(function (x) { return x.t + ": " + x.p; })), "#living/" + r.id,
        { ic: r.icon, col: "var(--food)", w: 1.1, tags: "routine habits " + r.tags }));
    });
    LIGHTS.forEach(function (s) {
      var b = lvBest(s);
      out.push(fdEntry("living", s.name, "Light therapy · best evidence: " + b[1].toLowerCase(), [s.lead].concat(s.uses.map(function (u) { return u[1] + ": " + u[2]; }), [s.amount, s.care.join(" ")]),
        "#living/" + s.id, { ic: "sun", col: "var(--food)", w: 1.1, alias: s.alias || "", tags: "light therapy " + s.tags }));
    });
    TEMPS.forEach(function (s) {
      var b = lvBest(s);
      out.push(fdEntry("living", s.name, "Cold and heat · best evidence: " + b[1].toLowerCase(), [s.lead].concat(s.uses.map(function (u) { return u[1] + ": " + u[2]; }), s.facts.map(function (f) { return f[0] + ": " + f[1]; }), [s.care.join(" ")]),
        "#living/" + s.id, { ic: s.icon, col: "var(--food)", w: 1.1, alias: s.alias || "", tags: "temperature " + s.tags }));
    });
    RECIPES.forEach(function (r) {
      out.push(fdEntry("living", r.name, "Recipe · " + lvTime(r) + " · serves " + r.serves,
        [r.sub, r.why, r.ing.concat(r.serve || []).map(function (it) { return Array.isArray(it[2]) ? it[2][0] : it[2]; }).join(", ")], "#living/" + r.id,
        { ic: "bowl", col: "var(--food)", w: 1.1, alias: r.also, tags: "recipe cook food " + r.tags.join(" ") }));
    });
    out.push(fdEntry("living", COFFEE.name, "Healthy living · what a cup does in your body",
      [COFFEE.lead].concat(COFFEE.body.map(function (x) { return x[0] + ": " + x[1]; }), COFFEE.uses.map(function (u) { return u[1] + ": " + u[2]; }),
        COFFEE.facts.map(function (f) { return f[0] + ": " + f[1]; }), [COFFEE.care.join(" ")]), "#living/coffee",
      { ic: "cup", col: "var(--food)", w: 1.2, alias: COFFEE.alias, tags: COFFEE.tags }));
    SUPPS.concat(SUPPS_MORE).forEach(function (s) {
      var b = lvBest(s);
      out.push(fdEntry("living", s.name, "Supplement · " + (s.uses ? "best evidence: " + b[1].toLowerCase() : b[1]),
        s.uses ? [s.lead].concat(s.uses.map(function (u) { return u[1] + ": " + u[2]; }), [s.amount, s.care.join(" ")]) : [s.text, s.care], "#living/" + s.id,
        { ic: "pill", col: "var(--food)", w: 1.1, alias: s.alias || "", tags: "supplement " + s.tags }));
    });
  }

  function lvInit() {
    var body = $("#lvBody");
    body.addEventListener("click", function (e) {
      var t = e.target.closest("[data-tab]");
      if (t) {
        lvTab(t.dataset.tab);
        try { history.replaceState(null, "", "#living/" + t.dataset.tab); } catch (x) {}
        return;
      }
      var d = e.target.closest(".lv-serv button");
      if (d) { if (d.getAttribute("aria-disabled") !== "true") lvServ(+d.dataset.d); }
    });
    body.addEventListener("keydown", function (e) {
      var t = e.target.closest("[data-tab]"), dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!t || !dir) return;
      e.preventDefault();
      var i = LV_TABS.map(function (x) { return x[0]; }).indexOf(t.dataset.tab), nx = LV_TABS[(i + dir + LV_TABS.length) % LV_TABS.length][0];
      lvTab(nx, true);
      try { history.replaceState(null, "", "#living/" + nx); } catch (x) {}
    });
    body.addEventListener("change", function (e) {
      if (e.target.id === "lvWake") { LV.cook = e.target.checked; wlKick(); return; }
      var li = e.target.closest(".lv-ing li, .lv-steps li");
      if (li) li.classList.toggle("done", e.target.checked);
    });
  }
