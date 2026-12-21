// Moteur commun aux deux variantes : chaque page est construite à partir de data.js.
{
  const D = window.DDD;
  const V = document.documentElement.dataset.v; // 'a' ou 'b'
  const now = new Date(D.today);
  const $ = s => document.querySelector(s);
  const app = $('#app');

  const MOIS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
  const JOURS = ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
  const dt = s => new Date(s);
  const dayLong = s => { const d = dt(s); return `${JOURS[d.getDay()]} ${d.getDate() === 1 ? '1er' : d.getDate()} ${MOIS[d.getMonth()]}`; };
  const hour = s => { const d = dt(s); return `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`; };
  const isPast = d => dt(d.date) < now;
  const status = d => isPast(d) ? 'Passé' : (d.status || 'Ouvert');
  const upcoming = D.debates.filter(d => !isPast(d)).sort((a, b) => dt(a.date) - dt(b.date));
  const past = D.debates.filter(isPast).sort((a, b) => dt(b.date) - dt(a.date));
  const next = upcoming[0];
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const initials = n => n.split(/[\s-]+/).filter(w => /^[A-ZÀ-Ý]/.test(w)).map(w => w[0]).slice(0, 2).join('');

  // ---------- Morceaux réutilisés ----------
  const btn = (label, href, cls = '') => `<a class="btn ${cls}" href="${href}"${href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${label}</a>`;
  const chip = s => `<span class="chip chip-${s === 'Passé' ? 'past' : s === 'Complet' ? 'full' : s === 'Presque complet' ? 'almost' : 'open'}">${s}</span>`;
  const sectionHead = (title, lead = '') => `<header class="shead"><h2>${title}</h2>${lead ? `<p>${lead}</p>` : ''}</header>`;

  const debateCard = d => `<a class="dcard" href="#debat-${d.slug}">
      <img src="${d.poster}" alt="Affiche du débat avec ${d.name}" loading="lazy">
      <span class="dmeta"><span class="ddate">${cap(dayLong(d.date))}</span>${chip(status(d))}</span>
      <strong>${d.name}</strong><span class="drole">${d.role}</span></a>`;

  const figures = () => `<section class="band figs"><div class="wrap">
      <div class="figgrid">${D.figures.map(f => `<div class="fig"><b>${f.n}</b><span>${f.t}</span><small>${f.s}</small></div>`).join('')}</div>
      <p class="note">Chiffres issus de sources publiques, à confirmer par le bureau avant la mise en ligne.</p></div></section>`;

  const ticker = () => {
    const names = D.archive.map(a => a.name).concat(D.debates.map(d => d.name));
    const uniq = [...new Set(names)];
    const row = uniq.map(n => `<span>${n}</span>`).join('');
    return `<div class="ticker" aria-label="Quelques invités de DDD"><div class="track">${row}${row}</div></div>`;
  };

  const neutral = () => `<section class="band neutral"><div class="wrap">
      ${sectionHead('Des invités de tous les bords, depuis 2002', 'DDD ne soutient aucun parti. Chaque saison donne la parole à des invités de sensibilités différentes, et les questions des étudiants sont libres.')}
      <ul class="names">${['Clémentine Autain','Mathilde Panot','Clémence Guetté','François Hollande','Martine Aubry','Anne Hidalgo','Emmanuel Macron','Édouard Philippe','Yaël Braun-Pivet','Valérie Pécresse','Alain Juppé','David Lisnard','Rachida Dati','François-Xavier Bellamy','Jean Lassalle',"Valéry Giscard d'Estaing"].map(n => `<li>${n}</li>`).join('')}</ul>
      ${btn('Voir tous les invités', '#archives', 'ghost')}</div></section>`;

  // ---------- Pages ----------
  const pages = {};

  pages.accueil = () => `
    <section class="hero">
      <video class="herovid" src="img/video/moments-forts.mp4" poster="img/video/poster.jpg" autoplay muted loop playsinline aria-hidden="true"></video>
      <div class="heroshade"></div>
      <div class="herobody wrap">
        <div class="herotext">
          <p class="kicker">Prochain débat · ${cap(dayLong(next.date))} · ${hour(next.date)} · ${next.place}</p>
          <h1>${next.name}</h1>
          <p class="herorole">${next.role}</p>
          <div class="count" aria-label="Compte à rebours">${countdown(next)}</div>
          <div class="actions">${chip(status(next))}${btn('Réserver ma place', next.ticket, 'primary')}${btn('Tous les débats', '#debats', 'ghost')}</div>
        </div>
        <img class="heroposter" src="${next.poster}" alt="Affiche du débat avec ${next.name}">
      </div>
    </section>
    ${ticker()}
    <section class="band"><div class="wrap">
      ${sectionHead('Les derniers débats', 'Toute la saison 2026-2027 à Dauphine, avec les replays quand ils existent.')}
      <div class="dgrid">${past.slice(0, 4).map(debateCard).join('')}</div>
      ${btn('Voir la saison', '#debats', 'ghost')}</div></section>
    ${figures()}
    ${neutral()}
    <section class="band partner-teaser"><div class="wrap split">
      <div><h2>Associez votre nom au débat public étudiant</h2>
      <p>Jusqu'à 1 000 étudiants par débat, des invités de premier plan, une association neutre depuis 2002. DDD cherche ses partenaires pour la saison 2026-2027.</p>
      ${btn('Devenir partenaire', '#partenaires', 'primary')}</div>
      <img src="img/photos/IMG_6589-1-1024x729.jpeg" alt="Amphithéâtre plein pendant un débat de DDD" loading="lazy">
    </div></section>`;

  function countdown(d) {
    const ms = dt(d.date) - now;
    const j = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60;
    return [[j, 'jours'], [h, 'heures'], [m, 'minutes']].map(([n, l]) => `<span><b>${String(n).padStart(2, '0')}</b>${l}</span>`).join('');
  }

  pages.debats = () => {
    const months = {};
    D.debates.slice().sort((a, b) => dt(a.date) - dt(b.date)).forEach(d => { const k = MOIS[dt(d.date).getMonth()] + ' ' + dt(d.date).getFullYear(); (months[k] ||= []).push(d); });
    return `
    <section class="pagehead band"><div class="wrap"><h1>Débats</h1><p>Saison 2026-2027 · entrée gratuite sur réservation · ouvert aux étudiants et au public extérieur.</p></div></section>
    <section class="band"><div class="wrap">
      ${sectionHead('À venir')}
      ${upcoming.map(d => `<article class="next">
        <img src="${d.poster}" alt="Affiche du débat avec ${d.name}">
        <div><p class="kicker">${cap(dayLong(d.date))} · ${hour(d.date)} · ${d.place}</p><h3>${d.name}</h3><p class="drole">${d.role}</p>
        ${d.mod ? `<p>Modération : ${d.mod}${d.pres ? ` · Présentation : ${d.pres}` : ''}</p>` : ''}
        <div class="actions">${chip(status(d))}${btn('Réserver ma place', d.ticket, 'primary')}${btn('Voir le débat', '#debat-' + d.slug, 'ghost')}</div></div></article>`).join('') || '<p>Les prochains invités seront annoncés bientôt sur Instagram.</p>'}
    </div></section>
    <section class="band alt"><div class="wrap">
      ${sectionHead('Calendrier de la saison')}
      ${Object.entries(months).map(([m, ds]) => `<div class="month"><h3>${cap(m)}</h3><ul>${ds.map(d => `<li><a href="#debat-${d.slug}"><span class="cday">${dt(d.date).getDate()}</span><span class="cname"><strong>${d.name}</strong><small>${d.role} · ${hour(d.date)} · ${d.place}</small></span>${chip(status(d))}</a></li>`).join('')}</ul></div>`).join('')}
    </div></section>`;
  };

  pages.debat = slug => {
    const d = D.debates.find(x => x.slug === slug) || next;
    const p = isPast(d);
    return `
    <section class="band detail"><div class="wrap split">
      <img class="bigposter" src="${d.poster}" alt="Affiche du débat avec ${d.name}">
      <div>
        <p class="kicker"><a href="#debats">Débats</a> · ${d.cat}</p>
        <h1>${d.name}</h1><p class="herorole">${d.role}</p>
        ${d.theme ? `<p class="theme">${d.theme}</p>` : ''}
        <dl class="facts">
          <div><dt>Date</dt><dd>${cap(dayLong(d.date))} ${dt(d.date).getFullYear()}, ${hour(d.date)}</dd></div>
          <div><dt>Lieu</dt><dd>${d.place}, Université Paris Dauphine-PSL</dd></div>
          <div><dt>Entrée</dt><dd>${d.price || 'Gratuite, sur réservation'}</dd></div>
          ${d.mod ? `<div><dt>Modération</dt><dd>${d.mod}</dd></div>` : ''}
          ${d.pres ? `<div><dt>Présentation</dt><dd>${d.pres}</dd></div>` : ''}
        </dl>
        <div class="actions">${chip(status(d))}${p ? btn('Voir la chaîne YouTube', D.links.youtube, 'ghost') : btn('Réserver ma place', d.ticket || '#', 'primary')}</div>
        ${p ? `<p class="report">${d.report || 'Le compte rendu, les photos et le replay de ce débat apparaîtront ici dès que le pôle communication les aura ajoutés à la fiche.'}</p>` : ''}
      </div></div></section>
    ${d.photos ? `<section class="band alt"><div class="wrap">${sectionHead('En images')}<div class="pgrid">${d.photos.map(s => `<img src="${s}" alt="Débat avec ${d.name}" loading="lazy">`).join('')}</div></div></section>` : ''}`;
  };

  pages.archives = () => {
    const seasons = ['Toutes', '2026-2027', ...new Set(D.archive.map(a => a.season))];
    const cats = ['Toutes', ...new Set(D.archive.map(a => a.cat).concat(D.debates.map(d => d.cat)))];
    return `
    <section class="pagehead band"><div class="wrap"><h1>Ils sont venus à Dauphine</h1><p>Responsables politiques, chefs d'entreprise, journalistes : plus de vingt ans d'invités, saison par saison.</p></div></section>
    <section class="band"><div class="wrap">
      <div class="filters" role="group" aria-label="Filtrer par saison">${seasons.map((s, i) => `<button type="button" class="f" data-k="season" data-val="${s}" aria-pressed="${i === 0}">${s}</button>`).join('')}</div>
      <div class="filters" role="group" aria-label="Filtrer par catégorie">${cats.map((s, i) => `<button type="button" class="f" data-k="cat" data-val="${s}" aria-pressed="${i === 0}">${s}</button>`).join('')}</div>
      <div class="agrid" id="agrid"></div>
      <p class="note">Liste partielle, reconstituée à partir de sources publiques. Le bureau la complètera depuis 2002.</p>
    </div></section>
    <section class="band alt"><div class="wrap">${sectionHead('Photos des débats', 'Galerie à légender par le bureau.')}<div class="pgrid">${D.gallery.map(f => `<img src="img/photos/${f}" alt="Photo d'un débat de DDD" loading="lazy">`).join('')}</div>
      ${btn('Tous les replays sur YouTube', D.links.youtube, 'ghost')}</div></section>`;
  };

  const archiveItems = () => D.debates.map(d => ({ name: d.name, role: d.role, season: '2026-2027', when: cap(dayLong(d.date)) + ' 2026', cat: d.cat, photo: d.poster, href: '#debat-' + d.slug }))
    .concat(D.archive);
  const renderArchive = (season = 'Toutes', cat = 'Toutes') => {
    const g = $('#agrid'); if (!g) return;
    const items = archiveItems().filter(a => (season === 'Toutes' || a.season === season) && (cat === 'Toutes' || a.cat === cat));
    g.innerHTML = items.map(a => `<${a.href ? `a href="${a.href}"` : 'div'} class="acard${a.photo ? '' : ' nophoto'}">
      ${a.photo ? `<img src="${a.photo}" alt="${a.name}" loading="lazy">` : `<span class="mono" aria-hidden="true">${initials(a.name)}</span>`}
      <span class="atext"><strong>${a.name}</strong><span>${a.role}</span><small>${a.when || a.season}</small></span></${a.href ? 'a' : 'div'}>`).join('') || '<p>Aucun invité pour ce filtre.</p>';
  };

  pages.association = () => `
    <section class="pagehead band"><div class="wrap"><h1>Qui sommes-nous</h1><p>La tribune étudiante de l'université Paris Dauphine-PSL, depuis 2002.</p></div></section>
    <section class="band"><div class="wrap split">
      <div><h2>Rapprocher les étudiants du débat public</h2>
      <p>Depuis 2002, des générations d'étudiants se relaient à DDD pour faire venir sur le campus des invités de tous horizons : responsables politiques, chefs d'entreprise, économistes, journalistes, écrivains. Ils échangent avec les étudiants et répondent à leurs questions.</p>
      <p>Notre ambition : prendre part à la formation de citoyens conscients et concernés par le débat public.</p></div>
      <img src="img/photos/MG_2723-1-1536x1024.jpeg" alt="Membres de DDD devant le fond de scène de l'association" loading="lazy">
    </div></section>
    <section class="band alt"><div class="wrap">
      ${sectionHead('Notre charte de neutralité')}
      <ol class="charter">
        <li><strong>Aucun bord politique.</strong> DDD ne soutient aucun parti ni aucun candidat, et ses membres ont des opinions différentes.</li>
        <li><strong>Des invités de toutes sensibilités.</strong> Chaque saison équilibre les courants politiques et ouvre aussi la scène à l'économie, aux médias et à la culture.</li>
        <li><strong>Des questions libres.</strong> Les modérateurs et le public posent leurs questions sans validation préalable de l'invité.</li>
      </ol></div></section>
    <section class="band"><div class="wrap">
      ${sectionHead('Sept pôles, une équipe de bénévoles')}
      <ul class="poles">${D.poles.map(p => `<li>${p}</li>`).join('')}</ul></div></section>
    <section class="band alt"><div class="wrap split">
      <div><h2>La Grande Tribune</h2><p>Avec les tribunes étudiantes de huit autres écoles et universités, DDD organise chaque année une journée de rencontre entre lycéens de zones d'éducation prioritaire, étudiants et personnalités, pour l'égalité des chances.</p>${btn('En savoir plus', D.links.lgt, 'ghost')}</div>
      <img src="img/photos/image-5-1024x683.jpg" alt="Photo de groupe des membres de DDD avec un invité" loading="lazy">
    </div></section>
    <section class="band"><div class="wrap">
      ${sectionHead('Le bureau 2026-2027')}
      <img class="wide" src="img/photos/bureau-ddd-2026.jpg" alt="Le bureau de Dauphine Discussion Débat" loading="lazy">
      <ul class="bureau">${D.bureau.map(([n, r]) => `<li><strong>${n}</strong><span>${r}</span></li>`).join('')}</ul></div></section>`;

  pages.partenaires = () => `
    <section class="pagehead band"><div class="wrap"><h1>Devenir partenaire</h1><p>Soutenir DDD, c'est rencontrer chaque saison des milliers d'étudiants de Dauphine-PSL autour des grands sujets de société.</p></div></section>
    ${figures()}
    <section class="band"><div class="wrap">
      ${sectionHead('Ce que vous obtenez')}
      <ul class="offers">
        <li><strong>Votre logo</strong><span>Sur le fond de scène, les affiches et le site, à chaque débat de la saison.</span></li>
        <li><strong>Une prise de parole</strong><span>Une présentation de votre organisation en ouverture d'un débat.</span></li>
        <li><strong>Les réseaux de DDD</strong><span>Des publications sur Instagram, LinkedIn et TikTok, avec les replays sur YouTube.</span></li>
        <li><strong>Des places réservées</strong><span>Pour vos équipes et vos invités, au premier rang.</span></li>
      </ul></div></section>
    ${neutral()}
    <section class="band"><div class="wrap">
      ${sectionHead('Nos partenaires')}
      <div class="logos">${[1, 2, 3, 4].map(() => '<span>Votre logo ici</span>').join('')}</div>
      <p class="note">Emplacements d'exemple : DDD recherche ses premiers partenaires de la saison.</p>
      <div class="actions">${btn('Dossier de partenariat (bientôt)', '#partenaires', 'ghost disabled')}${btn('Écrire au pôle sponsors', '#contact', 'primary')}</div>
    </div></section>
    <section class="band alt"><div class="wrap">
      ${sectionHead('Ils parlent de nous')}
      <ul class="press">${D.press.map(p => `<li><a href="${p.u}" target="_blank" rel="noopener"><strong>${p.t}</strong><span>${p.s}</span></a></li>`).join('')}</ul>
    </div></section>
    <section class="band"><div class="wrap split">
      <div><h2>Un don, même petit</h2><p>Anciens membres, particuliers : votre don aide à faire venir des invités à Dauphine.</p></div>
      <div>${btn('Faire un don sur HelloAsso', D.links.don, 'primary')}</div></div></section>`;

  pages.contact = () => `
    <section class="pagehead band"><div class="wrap"><h1>Contact</h1><p>Une question sur un débat, une proposition d'invité, un partenariat : écrivez-nous.</p></div></section>
    <section class="band"><div class="wrap split">
      <form id="cform" novalidate>
        <label for="c-name">Nom</label><input id="c-name" name="name" autocomplete="name" required>
        <label for="c-mail">Adresse email</label><input id="c-mail" name="email" type="email" autocomplete="email" required>
        <label for="c-topic">Sujet</label><select id="c-topic" name="topic"><option>Un débat</option><option>Un partenariat</option><option>La presse</option><option>Autre chose</option></select>
        <label for="c-msg">Message</label><textarea id="c-msg" name="message" rows="5" required></textarea>
        <button class="btn primary" type="submit">Envoyer</button>
        <p class="note" id="c-note" role="status">Maquette : ce formulaire n'envoie rien.</p>
      </form>
      <div><h2>${D.email}</h2><p>Nous répondons sous quelques jours. Les annonces des débats sont publiées d'abord sur Instagram.</p>${socials()}</div>
    </div></section>`;

  pages.en = () => `
    <section class="pagehead band"><div class="wrap"><h1 lang="en">About DDD</h1></div></section>
    <section class="band" lang="en"><div class="wrap split">
      <div><h2>The student forum of Université Paris Dauphine-PSL</h2>
      <p>Since 2002, Dauphine Discussion Débat has invited political leaders, business leaders and journalists to talk with students on campus. Past guests include Emmanuel Macron, François Hollande, Édouard Philippe and Christiane Taubira.</p>
      <p>DDD is strictly non-partisan. Debates are held in French, are free and open to the public on registration.</p>
      <p>Contact: ${D.email}</p></div>
      <img src="img/photos/IMG_6596-1-1024x737.jpeg" alt="Emmanuel Macron speaking at a DDD debate" loading="lazy">
    </div></section>`;

  function socials() {
    const L = D.links;
    return `<ul class="socials">${[['Instagram', L.instagram], ['LinkedIn', L.linkedin], ['YouTube', L.youtube], ['TikTok', L.tiktok], ['X', L.x]].map(([n, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${n}</a></li>`).join('')}</ul>`;
  }

  // ---------- Navigation et pied de page ----------
  const nav = [['debats', 'Débats'], ['archives', 'Archives'], ['association', 'Qui sommes-nous'], ['partenaires', 'Partenaires'], ['contact', 'Contact'], ['en', 'EN']];
  $('#top').innerHTML = `<div class="wrap topin">
    <a class="brand" href="#accueil" aria-label="Dauphine Discussion Débat, accueil"><span class="logo" aria-hidden="true"></span><span>Dauphine<br>Discussion Débat</span></a>
    <button class="menu" id="menu" type="button" aria-expanded="false" aria-controls="nav">Menu</button>
    <nav id="nav">${nav.map(([h, l]) => `<a href="#${h}" data-h="${h}">${l}</a>`).join('')}${next ? btn('Réserver', next.ticket, 'primary small') : ''}</nav></div>`;
  $('#foot').innerHTML = `<div class="wrap footin">
    <div><span class="logo big" aria-hidden="true"></span><p><strong>Dauphine Discussion Débat</strong><br>La tribune étudiante de l'université Paris Dauphine-PSL, depuis 2002.</p></div>
    <div><p><strong>Le site</strong></p><ul>${nav.map(([h, l]) => `<li><a href="#${h}">${l === 'EN' ? 'About (EN)' : l}</a></li>`).join('')}</ul></div>
    <div><p><strong>Nous suivre</strong></p>${socials()}<p>${D.email}</p></div></div>
    <p class="wrap legal">© 2026 Dauphine Discussion Débat · Association loi 1901</p>`;

  // Logo vectoriel, colorable en CSS.
  fetch('img/logo.svg').then(r => r.text()).then(svg => { document.querySelectorAll('.logo').forEach(e => { e.innerHTML = svg; }); }).catch(() => {});

  // ---------- Routage par ancre ----------
  function route() {
    const h = (location.hash || '#accueil').slice(1);
    const [name, ...rest] = h.split('-');
    const page = name === 'debat' ? pages.debat(rest.join('-')) : (pages[h] || pages.accueil)();
    app.innerHTML = page;
    document.querySelectorAll('#nav a[data-h]').forEach(a => a.toggleAttribute('aria-current', a.dataset.h === h || (h.startsWith('debat-') && a.dataset.h === 'debats')));
    $('#nav').classList.remove('open'); $('#menu').setAttribute('aria-expanded', 'false');
    window.scrollTo(0, 0);
    if (h === 'archives') renderArchive();
    const v = app.querySelector('video');
    if (v && matchMedia('(prefers-reduced-motion: reduce)').matches) { v.removeAttribute('autoplay'); v.pause(); }
  }
  addEventListener('hashchange', route);
  route();

  // ---------- Interactions ----------
  const filt = { season: 'Toutes', cat: 'Toutes' };
  app.addEventListener('click', e => {
    const b = e.target.closest('button.f');
    if (b) {
      filt[b.dataset.k] = b.dataset.val;
      b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      renderArchive(filt.season, filt.cat);
    }
    if (e.target.closest('.disabled')) e.preventDefault();
  });
  app.addEventListener('submit', e => {
    e.preventDefault();
    const n = $('#c-note'); if (n) n.textContent = 'Merci ! Dans le vrai site, ce message partira vers ' + D.email + '. Ici, rien n\'a été envoyé.';
  });
  $('#menu').addEventListener('click', () => {
    const o = $('#nav').classList.toggle('open');
    $('#menu').setAttribute('aria-expanded', o);
  });
}
