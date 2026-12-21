// Contenus de la maquette. Dans le site WordPress, ces données viendront des fiches « Débat » et « Partenaire ».
window.DDD = {
  // La maquette s'affiche comme si nous étions le 14 décembre 2026 au matin,
  // pour montrer un débat « à venir » et les autres déjà passés.
  today: '2026-12-14T09:00',
  links: {
    don: 'https://www.helloasso.com/associations/dauphine-discussion-debat/formulaires/4',
    youtube: 'https://www.youtube.com/@dauphine_debat',
    instagram: 'https://www.instagram.com/dauphine_debat/',
    x: 'https://x.com/dauphine_debat',
    linkedin: 'https://fr.linkedin.com/company/dauphine-discussion-d%C3%A9bat',
    tiktok: 'https://www.tiktok.com/@dauphinedebat',
    lgt: 'https://dauphine.psl.eu/dauphine/media-et-communication/article/ddd-fait-entendre-la-voix-des-jeunes-a-la-grande-tribune-2025'
  },
  email: 'contact@dauphinedebat.fr',

  // Saison en cours : une fiche par débat.
  debates: [
    { slug: 'clemence-guette', name: 'Clémence Guetté', role: "Vice-présidente de l'Assemblée nationale",
      date: '2026-12-17T18:30', place: 'Amphi 8', cat: 'Politique', status: 'Presque complet',
      poster: 'img/affiches/guette.jpg',
      mod: 'Augustin Taverne et Pénélope de Roaldes', pres: 'Simon Baubérot',
      ticket: 'https://my.weezevent.com/ddd-et-luniversite-paris-dauphine-psl-recoivent-clemence-guette' },
    { slug: 'edwy-plenel', name: 'Edwy Plenel', role: 'Co-fondateur de Mediapart',
      date: '2026-12-04T18:30', place: 'Salle Raymond Aron', cat: 'Médias', poster: 'img/affiches/plenel.jpg' },
    { slug: 'david-lisnard', name: 'David Lisnard', role: 'Maire de Cannes',
      date: '2026-12-01T19:00', place: 'Amphi 4', cat: 'Politique', poster: 'img/affiches/lisnard.jpg' },
    { slug: 'alain-duhamel', name: 'Alain Duhamel', role: 'Éditorialiste et journaliste politique',
      date: '2026-11-30T18:30', place: 'Salle Raymond Aron', cat: 'Médias', poster: 'img/affiches/duhamel.jpg' },
    { slug: 'francois-hollande', name: 'François Hollande', role: 'Président de la République (2012-2017)',
      date: '2026-11-19T17:45', place: 'Amphi 8', cat: 'Politique', poster: 'img/affiches/hollande.jpg',
      theme: "Rencontre et débat autour d'Unir",
      photos: ['img/photos/image-6-scaled.jpg', 'img/photos/image-4-855x1024.jpg', 'img/photos/image-5-1024x683.jpg'],
      report: "François Hollande a ouvert la saison des grands invités devant un Amphi 8 plein, autour de son livre Unir. Exemple de compte rendu : le pôle communication écrit ici quelques lignes après chaque débat." }
  ],

  // Archive « Ils sont venus » : liste partielle, reconstituée à partir de sources publiques, à compléter par le bureau.
  archive: [
    { name: 'Rachida Dati', role: 'Candidate à la mairie de Paris', season: '2025-2026', when: 'Février 2026', cat: 'Politique' },
    { name: 'Emmanuel Grégoire', role: 'Candidat à la mairie de Paris', season: '2025-2026', when: 'Février 2026', cat: 'Politique' },
    { name: 'Pierre-Yves Bournazel', role: 'Candidat à la mairie de Paris', season: '2025-2026', when: 'Février 2026', cat: 'Politique' },
    { name: 'Valérie Pécresse', role: 'Présidente de la région Île-de-France', season: '2024-2025', when: '12 février 2025', cat: 'Politique', photo: 'img/photos/IMG_2406-1024x683.jpeg' },
    { name: 'Naïma Moutchou', role: "Vice-présidente de l'Assemblée nationale", season: '2024-2025', when: '4 février 2025', cat: 'Politique' },
    { name: 'Yaël Braun-Pivet', role: "Présidente de l'Assemblée nationale", season: '2024-2025', when: '28 janvier 2025', cat: 'Politique', photo: 'img/photos/IMG_6589-1-1024x729.jpeg' },
    { name: 'Aurélien Pradié', role: 'Député', season: '2024-2025', when: '20 novembre 2024', cat: 'Politique' },
    { name: 'Pierre Moscovici', role: 'Premier président de la Cour des comptes', season: '2024-2025', when: '24 octobre 2024', cat: 'Économie' },
    { name: 'Florent Ménégaux', role: 'Président de Michelin', season: '2024-2025', when: '21 octobre 2024', cat: 'Économie' },
    { name: 'Dominique de Villepin', role: 'Ancien Premier ministre', season: '2024-2025', when: '1er octobre 2024', cat: 'Politique' },
    { name: 'Gérard Araud', role: 'Ancien ambassadeur de France aux États-Unis', season: '2023-2024', when: '1er février 2024', cat: 'International' },
    { name: 'Clémentine Autain', role: 'Députée', season: '2023-2024', when: '27 novembre 2023', cat: 'Politique' },
    { name: 'François Hollande', role: 'Ancien président de la République', season: '2023-2024', when: '13 novembre 2023', cat: 'Politique', photo: 'img/photos/IMG_6597-1-1024x725.jpeg' },
    { name: 'Olivier Véran', role: 'Porte-parole du gouvernement', season: '2023-2024', when: '12 octobre 2023', cat: 'Politique' },
    { name: 'Édouard Philippe', role: 'Ancien Premier ministre', season: '2022-2023', when: 'Novembre 2022', cat: 'Politique' },
    { name: 'Emmanuel Macron', role: 'Président de la République', season: 'Avant 2022', when: '', cat: 'Politique', photo: 'img/photos/IMG_6596-1-1024x737.jpeg' },
    { name: 'Christiane Taubira', role: 'Ancienne garde des Sceaux', season: 'Avant 2022', when: '', cat: 'Politique' },
    { name: 'Xavier Niel', role: 'Fondateur de Free', season: 'Avant 2022', when: '', cat: 'Économie' },
    { name: 'François Villeroy de Galhau', role: 'Gouverneur de la Banque de France', season: 'Avant 2022', when: '', cat: 'Économie' },
    { name: 'Jacques Attali', role: 'Économiste et écrivain', season: 'Avant 2022', when: '', cat: 'Économie' },
    { name: 'Alain Juppé', role: 'Ancien Premier ministre', season: 'Avant 2022', when: '', cat: 'Politique' },
    { name: "Valéry Giscard d'Estaing", role: 'Ancien président de la République', season: 'Avant 2022', when: '', cat: 'Politique' },
    { name: 'Anne Hidalgo', role: 'Maire de Paris', season: 'Avant 2022', when: '', cat: 'Politique' },
    { name: 'Martine Aubry', role: 'Maire de Lille', season: 'Avant 2022', when: '', cat: 'Politique' },
    { name: 'François-Xavier Bellamy', role: 'Député européen', season: 'Avant 2022', when: '', cat: 'Politique' },
    { name: 'Mathilde Panot', role: 'Députée', season: 'Avant 2022', when: '', cat: 'Politique' },
    { name: 'Jean Lassalle', role: 'Député', season: 'Avant 2022', when: '', cat: 'Politique' }
  ],

  // Galerie sans légendes : les noms seront ajoutés par le bureau.
  gallery: ['IMG_6588-1-1024x728.jpeg','MG_1125-1-1024x683.jpeg','IMG_6591-1024x737.jpeg','IMG_6590-1-1024x740.jpeg','IMG_6594-1-1024x736.jpeg','IMG_6592-1024x735.jpeg','IMG_6595-1024x726.jpeg','IMG_6593-1-1024x737.jpeg','MG_2067-3-1024x683.jpeg','IMG_6600-1024x678.jpeg','IMG_6601-1-1024x667.jpeg','IMG_6602-1-1024x668.jpeg','IMG_6039-1024x683.jpeg','MG_1419-2-1024x683.jpeg','IMG_6603-1-1024x680.jpeg','MG_2827-1-1024x683.jpeg'],

  // Chiffres trouvés dans des sources publiques. Le bureau doit les confirmer avant la mise en ligne.
  figures: [
    { n: '2002', t: 'Année de fondation', s: '24 saisons de débats' },
    { n: '1 000', t: 'Spectateurs, au maximum, par débat', s: 'Ancien site de DDD' },
    { n: '≈ 10', t: 'Grands débats par saison', s: 'Ancien site de DDD' },
    { n: '40', t: 'Étudiants bénévoles', s: 'Planète Grandes Écoles, 2023' }
  ],

  bureau: [
    ['Lenny Ngombe', 'Président'], ['Ève Magnouat', 'Vice-présidente'], ['Fiona Kivika Pembe', 'Secrétaire générale'],
    ['Charles Colloc', 'Trésorier'], ['Pénélope de Roaldes', 'Vice-présidente aux relations extérieures']
  ],
  poles: ['Démarchage des invités', 'Sponsors', 'Communication', 'Vidéo', 'Graphisme', 'Vie associative', 'La Grande Tribune'],

  press: [
    { t: 'Municipales 2026 à Paris : DDD reçoit les principaux candidats', s: 'Université Paris Dauphine-PSL', u: 'https://dauphine.psl.eu/dauphine/media-et-communication/article/municipales-2026-a-paris-ddd-recoit-les-principaux-candidats' },
    { t: 'Dauphine Discussion Débat, la tribune étudiante', s: 'Planète Grandes Écoles', u: 'https://www.planetegrandesecoles.com/dauphine-discussion-debat-tribune' },
    { t: "Secrets de fabrication d'une conférence DDD", s: 'La Plume de Dauphine, octobre 2024', u: 'http://laplumedauphine.fr/2024/10/10/secrets-de-fabrication-dune-conference-dauphine-discussion-debat-ddd/' }
  ]
};
