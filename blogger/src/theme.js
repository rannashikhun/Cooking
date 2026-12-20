/* রান্না শিখুন — Blogger theme script. Plain JS, no libraries. */
(function () {
  'use strict';
  var C = window.RS_CONFIG || {};
  var PLAY = C.playUrl || 'https://play.google.com/store/apps/details?id=com.rannashikhun.app';
  var PREMIUM = 'প্রিমিয়াম';
  var META_LABELS = [PREMIUM, 'টিপস', 'ব্লগ'];
  var HOME = (C.homeUrl || '/').replace(/\/?$/, '/');

  var ICONS = {
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 14.3c2 .3 3.5 1.8 4 4.2"/>',
    hat: '<path d="M7 18h10v2.5H7z"/><path d="M7 18c-2.5-1-4-3-4-5.2A4 4 0 0 1 8.2 9 4.5 4.5 0 0 1 15.8 9 4 4 0 0 1 21 12.8c0 2.2-1.5 4.2-4 5.2"/>',
    basket: '<path d="M3 10h18l-1.8 9.2a1.5 1.5 0 0 1-1.5 1.3H6.3a1.5 1.5 0 0 1-1.5-1.3z"/><path d="M8 10l3-6M16 10l-3-6M9 14v3M12 14v3M15 14v3"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
    zoom: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2M11 8.5v5M8.5 11h5"/>',
    leaf: '<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19l7-7"/>',
    crown: '<path d="M4 8l4 4 4-6 4 6 4-4-2 10H6z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    right: '<path d="M9 6l6 6-6 6"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>'
  };
  function icon(name) {
    return '<svg class="rs-svg" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  }
  function bn(n) {
    return String(n).replace(/\d/g, function (d) { return '০১২৩৪৫৬৭৮৯'[d]; });
  }
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function catIcon(name) {
    var map = [
      [/মাছ|চিংড়ি|ইলিশ/, '🐟'], [/মাংস|গরু|খাসি|মুরগি|চিকেন|বিফ|মাটন/, '🍖'],
      [/ভাত|পোলাও|বিরিয়ানি|খিচুড়ি/, '🍚'], [/সবজি|শাক|ভর্তা/, '🥦'], [/ডাল/, '🥣'],
      [/নাস্তা|স্ন্যাক|সিঙ্গারা|কচুরি|পিঠা/, '🥟'], [/মিষ্টি|মিষ্টান্ন|ডেজার্ট|কেক|পায়েস/, '🍮'],
      [/পানীয়|জুস|শরবত|চা|কফি/, '🥤'], [/চাইনিজ|নুডলস/, '🥡'], [/ডিম/, '🍳'],
      [/মসলা|মশলা/, '🌶️'], [/সালাদ/, '🥗'], [/স্যুপ/, '🍲'], [/রুটি|পরোটা|আটা/, '🫓']
    ];
    for (var i = 0; i < map.length; i++) if (map[i][0].test(name)) return map[i][1];
    return '🍽️';
  }

  /* ---------- Drawer, search, nav ---------- */
  function initChrome() {
    var body = document.body;
    $$('[data-rs="drawer"]').forEach(function (b) {
      b.addEventListener('click', function () { body.classList.add('rs-drawer-open'); });
    });
    $$('[data-rs="drawer-close"]').forEach(function (b) {
      b.addEventListener('click', function () { body.classList.remove('rs-drawer-open'); });
    });
    $$('[data-rs="search"]').forEach(function (b) {
      b.addEventListener('click', function () {
        body.classList.add('rs-search-open');
        var i = $('.rs-msearch input');
        if (i) i.focus();
      });
    });
    $$('[data-rs="search-close"]').forEach(function (b) {
      b.addEventListener('click', function () { body.classList.remove('rs-search-open'); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') body.classList.remove('rs-drawer-open', 'rs-search-open');
    });
    $$('a[data-rs-play]').forEach(function (a) { a.href = PLAY; });

    var path = decodeURIComponent(location.pathname);
    var hasQ = /[?&]q=/.test(location.search);
    var key = 'home';
    if (/\/search\/label\//.test(path)) {
      var lab = path.split('/search/label/')[1] || '';
      key = lab === PREMIUM ? 'premium' : lab === 'টিপস' ? 'tips' : lab === 'ব্লগ' ? 'blog' : 'recipes';
    } else if (/\/search/.test(path) || hasQ || /^\/\d{4}\/\d{2}\//.test(path)) key = 'recipes';
    else if (/\/p\//.test(path)) key = /contact/.test(path) ? 'contact' : 'page';
    else if (path !== '/') key = 'recipes';
    $$('[data-nav]').forEach(function (a) {
      if (a.getAttribute('data-nav') === key) a.classList.add('on');
    });
  }

  /* ---------- Categories (from the Label widget in the drawer) ---------- */
  function categories() {
    return $$('.rs-cat-list a').map(function (a) {
      var name = a.getAttribute('data-name') || a.textContent.trim();
      var ico = $('.rs-cat-ico', a);
      if (ico) ico.textContent = catIcon(name);
      var cnt = $('.rs-cnt', a);
      if (cnt) cnt.textContent = bn(cnt.textContent.replace(/[()]/g, '').trim()) + 'টি';
      return { name: name, url: a.href };
    });
  }
  function fillCategoryUi(cats) {
    var tiles = $('#rs-tiles');
    if (tiles) {
      if (!cats.length) tiles.style.display = 'none';
      cats.forEach(function (c) {
        var a = el('a', 'rs-tile', '<span class="rs-cat-ico">' + catIcon(c.name) + '</span><span>' + esc(c.name) + '</span>');
        a.href = c.url;
        tiles.appendChild(a);
      });
    }
    var chips = $('#rs-chips');
    if (chips) {
      var current = decodeURIComponent((location.pathname.split('/search/label/')[1] || '').replace(/\+/g, ' '));
      var all = el('a', 'rs-chip' + (current ? '' : ' on'), '<span class="rs-cat-ico">🍽️</span>সব রেসিপি');
      all.href = HOME + 'search';
      chips.appendChild(all);
      cats.forEach(function (c) {
        var a = el('a', 'rs-chip' + (c.name === current ? ' on' : ''), '<span class="rs-cat-ico">' + catIcon(c.name) + '</span>' + esc(c.name));
        a.href = c.url;
        chips.appendChild(a);
      });
      var on = $('.rs-chip.on', chips);
      if (on && on.scrollIntoView) chips.scrollLeft = on.offsetLeft - 20;
    }
  }

  /* ---------- Feeds ---------- */
  function feed(label, max) {
    var url = HOME + 'feeds/posts/default' + (label ? '/-/' + encodeURIComponent(label) : '') +
      '?alt=json&max-results=' + (max || 8);
    return fetch(url, { credentials: 'omit' }).then(function (r) { return r.json(); }).then(function (j) {
      return ((j.feed && j.feed.entry) || []).map(function (e) {
        var link = (e.link || []).filter(function (l) { return l.rel === 'alternate'; })[0];
        var html = (e.content && e.content.$t) || (e.summary && e.summary.$t) || '';
        var img = e.media$thumbnail && e.media$thumbnail.url;
        if (img) img = img.replace(/\/s72(-c)?\//, '/w640-h480-c/').replace(/=s72(-c)?$/, '=w640-h480-c');
        else {
          var m = html.match(/<img[^>]+src="([^"]+)"/);
          img = m ? m[1] : '';
        }
        var labels = (e.category || []).map(function (c) { return c.term; });
        var sm = html.match(/class="rs-summary"[^>]*>([^<]*)</);
        return {
          title: e.title.$t,
          url: link ? link.href : '#',
          img: img,
          labels: labels,
          premium: labels.indexOf(PREMIUM) >= 0,
          cat: labels.filter(function (l) { return META_LABELS.indexOf(l) < 0; })[0] || '',
          summary: sm ? sm[1] : ''
        };
      });
    });
  }
  function cardHtml(p) {
    var badge = p.premium
      ? '<span class="rs-badge premium">' + icon('crown') + 'প্রিমিয়াম</span>'
      : '<span class="rs-badge free">' + icon('leaf') + 'ফ্রি</span>';
    return '<article class="rs-card"><a class="rs-card-img" href="' + esc(p.url) + '">' +
      (p.img ? '<img loading="lazy" src="' + esc(p.img) + '" alt="' + esc(p.title) + '">' : '') + badge +
      (p.cat ? '<span class="rs-cat-tag">' + esc(p.cat) + '</span>' : '') +
      '</a><div class="rs-card-body"><h3><a href="' + esc(p.url) + '">' + esc(p.title) + '</a></h3>' +
      (p.summary ? '<p class="rs-card-snip">' + p.summary + '</p>' : '') + '</div></article>';
  }

  /* ---------- Ads: HTML gadgets put their code in <template data-rs-ad="..."> ---------- */
  function adBox(key) {
    var t = $('template[data-rs-ad="' + key + '"]');
    if (!t || !t.innerHTML.replace(/<!--[\s\S]*?-->/g, '').trim()) return null;
    var box = el('div', 'rs-ad-box', '<span class="rs-ad-label">বিজ্ঞাপন</span>');
    box.appendChild(t.content.cloneNode(true));
    return box;
  }
  function runScripts(box) {
    $$('script', box).forEach(function (old) {
      var s = document.createElement('script');
      for (var i = 0; i < old.attributes.length; i++) s.setAttribute(old.attributes[i].name, old.attributes[i].value);
      s.text = old.text;
      old.parentNode.replaceChild(s, old);
    });
  }
  function placeAd(key, ref, where) {
    if (!ref) return;
    var box = adBox(key);
    if (!box) return;
    if (where === 'append-first') ref.insertBefore(box, ref.firstChild);
    else if (where === 'before') ref.parentNode.insertBefore(box, ref);
    else if (where === 'append') ref.appendChild(box);
    else ref.parentNode.insertBefore(box, ref.nextSibling);
    runScripts(box);
  }

  /* ---------- Home & lists ---------- */
  function initLists() {
    var prow = $('#rs-premium-row');
    if (prow) {
      feed(PREMIUM, 10).then(function (list) {
        if (!list.length) return;
        prow.innerHTML = list.map(cardHtml).join('');
        $('#rs-premium-wrap').hidden = false;
      }).catch(function () {});
    }
    var grid = $('.rs-list .rs-grid');
    if (grid) {
      var cards = $$('.rs-card', grid);
      if (cards.length > 4) placeAd('feed', cards[3], 'after');
      placeAd('bottom', grid.parentNode.querySelector('.rs-pager') || grid, 'after');
    }
  }

  /* ---------- Recipe page ---------- */
  function metaVal(rec, key) {
    var li = $('.rs-meta li[data-key="' + key + '"]', rec);
    if (!li) return '';
    var v = $('.rs-v', li);
    return (v ? v.textContent : li.textContent.replace(/^[^:]*:/, '')).trim();
  }
  function enhancePost() {
    var post = $('.rs-post');
    if (!post) return;
    var share = $('.rs-share', post);
    if (share) share.addEventListener('click', function () {
      var data = { title: document.title, url: location.href.split('?')[0] };
      if (navigator.share) navigator.share(data).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(data.url).then(function () {
        share.lastChild.textContent = ' লিংক কপি হয়েছে';
      });
    });

    var grid = $('.rs-post-grid', post);
    var aside = $('.rs-aside', post);
    var rec = $('.rs-recipe', post);
    var head = $('.rs-post-head', post);
    var catLink = $('.rs-crumb-cat', post);
    var catName = catLink ? catLink.textContent.trim() : '';

    if (!rec) {
      if (grid) grid.classList.add('no-aside');
      if (aside) aside.remove();
      placeAd('bottom', $('.rs-body', post), 'after');
      return;
    }
    document.body.classList.add('rs-on');
    var id = rec.getAttribute('data-rs-id') || '';
    var premium = rec.getAttribute('data-premium') === 'true';
    var cover = $('.rs-cover', rec);
    var summary = $('.rs-summary', rec);
    var ings = $$('.rs-ingredients > li', rec);
    var steps = $$('.rs-steps > .rs-step', rec);

    /* header: cover + title card + "এক নজরে" */
    var card = el('div', 'rs-head-card');
    var title = $('.rs-title', head);
    card.appendChild(title);
    if (summary && summary.textContent.trim()) card.appendChild(el('p', 'rs-lead', esc(summary.textContent.trim())));
    var rows = [
      ['clock', 'রান্নার সময়', metaVal(rec, 'cookTime')],
      ['users', 'পরিবেশন', metaVal(rec, 'servings')],
      ['hat', 'কাঠিন্য', metaVal(rec, 'difficulty')],
      ['grid', 'ক্যাটাগরি', catName]
    ];
    if (ings.length) rows.push(['basket', 'উপকরণ', bn(ings.length) + 'টি']);
    if (steps.length) rows.push(['list', 'ধাপ', bn(steps.length) + 'টি']);
    var glance = el('div', 'rs-glance', '<h4>এক নজরে</h4>');
    var ul = el('ul');
    rows.forEach(function (r) {
      if (!r[2]) return;
      ul.appendChild(el('li', '', icon(r[0]) + '<span class="t"><small>' + r[1] + '</small><span><span class="k">' +
        r[1] + ': </span>' + esc(r[2]) + '</span></span>'));
    });
    glance.appendChild(ul);
    var start = el('a', 'rs-start');
    if (premium) { start.href = PLAY; start.innerHTML = 'অ্যাপে দেখুন ' + icon('right'); }
    else { start.href = '#rs-ingredients'; start.innerHTML = 'রান্না শুরু করুন ' + icon('right'); }
    glance.appendChild(start);
    card.appendChild(glance);
    head.innerHTML = '';
    if (cover) {
      var cb = el('div', 'rs-cover-box');
      cb.appendChild(cover);
      cb.insertAdjacentHTML('beforeend', premium
        ? '<span class="rs-badge premium">' + icon('crown') + 'প্রিমিয়াম</span>'
        : '<span class="rs-badge free">' + icon('leaf') + 'বিনামূল্যে</span>');
      head.appendChild(cb);
      head.classList.add('has-top');
    }
    head.appendChild(card);

    /* ingredients */
    var ingHead = $('#rs-ingredients', rec);
    if (ingHead && ings.length) ingHead.insertAdjacentHTML('beforeend', '<span class="rs-count">' + bn(ings.length) + 'টি</span>');
    var store = 'rs-ing:' + id;
    var done = [];
    try { done = JSON.parse(localStorage.getItem(store) || '[]'); } catch (e) {}
    ings.forEach(function (li, i) {
      if (done.indexOf(i) >= 0) li.classList.add('done');
      li.addEventListener('click', function () {
        li.classList.toggle('done');
        var d = ings.map(function (x, j) { return x.classList.contains('done') ? j : -1; }).filter(function (j) { return j >= 0; });
        try { localStorage.setItem(store, JSON.stringify(d)); } catch (e) {}
      });
    });

    /* steps */
    var stepsHead = $('#rs-steps', rec);
    if (stepsHead && steps.length) stepsHead.insertAdjacentHTML('beforeend', '<span class="rs-count">' + bn(steps.length) + 'টি</span>');
    var toc = [];
    if (ings.length) toc.push({ id: 'rs-ingredients', label: 'উপকরণ', n: icon('basket') });
    steps.forEach(function (st, i) {
      if (!st.id) st.id = 'rs-step-' + (i + 1);
      var t = $('.rs-step-title', st);
      if (!t) { t = el('h3', 'rs-step-title', 'ধাপ ' + bn(i + 1)); }
      var h = el('div', 'rs-step-head');
      h.appendChild(el('span', 'rs-num', bn(i + 1)));
      h.appendChild(t);
      st.insertBefore(h, st.firstChild);
      var img = $('.rs-step-img', st);
      if (img) {
        var w = el('div', 'rs-step-imgwrap');
        img.parentNode.insertBefore(w, img);
        w.appendChild(img);
        w.insertAdjacentHTML('beforeend', '<span class="rs-zoom">' + icon('zoom') + 'বড় করে দেখুন</span>');
        img.loading = 'lazy';
      } else st.classList.add('no-img');
      toc.push({ id: st.id, label: t.textContent.trim(), n: bn(i + 1) });
    });
    var tip = $('.rs-tip', rec);
    if (tip) { tip.id = 'rs-tip'; toc.push({ id: 'rs-tip', label: 'রাঁধুনির টিপস', n: '★' }); }

    /* table of contents */
    if (aside && toc.length > 1) {
      var box = el('nav', 'rs-toc', '<div class="rs-toc-h">' + icon('list') + 'সূচিপত্র</div>');
      var ol = el('ol');
      toc.forEach(function (t) {
        ol.insertAdjacentHTML('beforeend', '<li><a href="#' + t.id + '" data-to="' + t.id + '"><span class="n">' + t.n +
          '</span><span>' + esc(t.label) + '</span></a></li>');
      });
      box.appendChild(ol);
      aside.appendChild(box);
      var links = $$('a', ol);
      var targets = toc.map(function (t) { return document.getElementById(t.id); });
      var ticking = false;
      var setActive = function () {
        ticking = false;
        var y = 150, idx = 0;
        targets.forEach(function (tg, i) { if (tg && tg.getBoundingClientRect().top < y) idx = i; });
        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
          var last = targets[targets.length - 1];
          if (last && last.getBoundingClientRect().top < window.innerHeight) idx = targets.length - 1;
        }
        links.forEach(function (a, i) { a.classList.toggle('on', i === idx); });
        var on = links[idx];
        if (on && ol.scrollHeight > ol.clientHeight) {
          var r = on.offsetTop - ol.clientHeight / 2;
          ol.scrollTop = r;
        }
      };
      window.addEventListener('scroll', function () {
        if (!ticking) { ticking = true; requestAnimationFrame(setActive); }
      }, { passive: true });
      setActive();
    } else if (premium && aside) {
      aside.appendChild(el('div', 'rs-toc', '<div class="rs-toc-h">' + icon('phone') + 'অ্যাপে পড়ুন</div>' +
        '<p style="margin:0 0 14px;font-size:15px">প্রিমিয়াম রেসিপির পুরো উপকরণ আর ধাপ রান্না শিখুন অ্যাপে আছে।</p>' +
        '<a class="rs-start" href="' + esc(PLAY) + '">অ্যাপ ডাউনলোড ' + icon('right') + '</a>'));
    } else if (grid) {
      grid.classList.add('no-aside');
      if (aside) aside.remove();
    }

    /* lightbox */
    var lb = el('div', 'rs-lb', '<img alt="">');
    document.body.appendChild(lb);
    lb.addEventListener('click', function () { lb.classList.remove('on'); });
    $$('.rs-step-imgwrap, .rs-cover-box', post).forEach(function (w) {
      w.addEventListener('click', function (e) {
        var im = $('img', w);
        if (!im || e.target.closest('.rs-badge')) return;
        $('img', lb).src = im.currentSrc || im.src;
        lb.classList.add('on');
      });
    });

    /* ads */
    var ingList = $('.rs-ingredients', rec);
    placeAd('inpost', ingList || $('.rs-premium-box', rec) || head, ingList ? 'after' : 'before');
    if (aside && window.innerWidth > 900) placeAd('side', aside, 'append');
    placeAd('bottom', $('.rs-body', post), 'after');

    /* related recipes */
    var rel = $('.rs-related', post);
    if (rel && catName) {
      feed(catName, 9).then(function (list) {
        var here = location.href.split(/[?#]/)[0];
        list = list.filter(function (p) { return p.url.split(/[?#]/)[0] !== here; }).slice(0, window.innerWidth > 900 ? 6 : 4);
        if (!list.length) return;
        $('.rs-grid', rel).innerHTML = list.map(cardHtml).join('');
        rel.hidden = false;
      }).catch(function () {});
    }
  }

  function init() {
    initChrome();
    fillCategoryUi(categories());
    placeAd('top', $('.rs-main'), 'append-first');
    initLists();
    enhancePost();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
