const vacancies = [
  { company: 'Taller Demostración', title: 'Auxiliar de mantenimiento', description: 'Apoya en la revisión de herramientas y equipos.', experience: 1, education: 'Secundaria', address: 'Sector sur, ubicación de ejemplo', date: '2023-06-06', point: [26.9208, -105.6662] },
  { company: 'Comercio Ejemplo', title: 'Atención al cliente', description: 'Orienta a clientes y apoya en el mostrador.', experience: 0, education: 'Bachillerato', address: 'Zona centro, ubicación de ejemplo', date: '2023-06-12', point: [26.9314, -105.6656] },
  { company: 'Servicios Ficticios', title: 'Auxiliar administrativo', description: 'Organiza documentos y da seguimiento a solicitudes.', experience: 2, education: 'Profesional técnico', address: 'Sector norte, ubicación de ejemplo', date: '2023-06-20', point: [26.9391, -105.6594] }
];

const center = [26.9320130809829, -105.66496417072275];
const views = ['inicio', 'mapa', 'lista', 'empresas'];
const sortField = document.querySelector('#sort-field');
const sortDirection = document.querySelector('#sort-direction');
const rows = document.querySelector('#vacancy-rows');
const notice = document.querySelector('#welcome-notice');
const collator = new Intl.Collator('es-MX', { numeric: true });
const dateFormat = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeZone: 'UTC' });
let ascending = true;
let map;

function vacancyDetails(vacancy) {
  const experience = new Intl.NumberFormat('es-MX', { style: 'unit', unit: 'year', unitDisplay: 'long' });
  return [
    vacancy.company,
    vacancy.title,
    vacancy.description,
    vacancy.experience ? experience.format(vacancy.experience) : 'Sin experiencia',
    vacancy.education,
    vacancy.address,
    dateFormat.format(new Date(vacancy.date))
  ];
}

function renderTable() {
  const field = sortField.value;
  const sorted = [...vacancies].sort((first, second) =>
    collator.compare(first[field], second[field]) * (ascending ? 1 : -1)
  );

  rows.replaceChildren(...sorted.map(vacancy => {
    const row = document.createElement('tr');
    for (const value of vacancyDetails(vacancy)) {
      row.insertCell().textContent = value;
    }
    return row;
  }));

  document.querySelectorAll('th[data-field]').forEach(header => header.removeAttribute('aria-sort'));
  document.querySelector('th[data-field="' + field + '"]').setAttribute('aria-sort', ascending ? 'ascending' : 'descending');
  sortDirection.textContent = ascending ? 'Cambiar a orden descendente' : 'Cambiar a orden ascendente';
}

function createPopup(vacancy) {
  const popup = document.createElement('div');
  popup.className = 'vacancy-popup';
  const [company, ...details] = vacancyDetails(vacancy);
  const heading = document.createElement('strong');
  heading.textContent = company;
  popup.append(heading);
  for (const detail of details) {
    const line = document.createElement('p');
    line.textContent = detail;
    popup.append(line);
  }
  return popup;
}

function showMap() {
  const mapElement = document.querySelector('#map');
  const message = document.querySelector('#map-message');
  if (!window.L) {
    mapElement.hidden = true;
    message.hidden = false;
    return;
  }

  if (!map) {
    map = L.map(mapElement).setView(center, 14);
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    });
    const failedTiles = new Set();
    tiles.on('tileerror', event => {
      failedTiles.add(event.tile);
      message.hidden = false;
      message.firstChild.textContent = 'Algunas calles del mapa no pudieron cargarse. ';
    });
    tiles.on('tileunload', event => {
      failedTiles.delete(event.tile);
      message.hidden = failedTiles.size === 0;
    });
    tiles.addTo(map);

    const icon = L.divIcon({
      className: '',
      html: '<span class="vacancy-pin"></span>',
      iconSize: [20, 20],
      iconAnchor: [10, 20],
      popupAnchor: [0, -20]
    });

    for (const vacancy of vacancies) {
      const title = vacancy.title + ' · ' + vacancy.company;
      L.marker(vacancy.point, { icon, title, alt: title }).addTo(map).bindPopup(createPopup(vacancy));
    }
  }

  map.invalidateSize();
}

function showView() {
  const hash = location.hash.slice(1);
  const view = views.includes(hash) ? hash : 'inicio';
  const vacancyView = view === 'mapa' || view === 'lista';
  if (notice.open && view !== 'inicio') notice.close();

  document.body.dataset.view = view;
  for (const id of views) {
    document.getElementById(id).hidden = id !== view;
  }
  document.querySelector('#site-header').classList.toggle('is-vacancies', vacancyView);
  document.querySelector('#vacancy-nav').hidden = !vacancyView;
  for (const id of ['map', 'list']) {
    const link = document.querySelector('#' + id + '-link');
    if (link.hash === '#' + view) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  }

  const heading = document.querySelector('#' + view + ' h1');
  document.title = view === 'inicio' ? 'SNEMAPS' : heading.textContent + ' | SNEMAPS';
  window.scrollTo(0, 0);
  if (view === 'mapa') showMap();
}

sortField.addEventListener('change', renderTable);
sortDirection.addEventListener('click', () => {
  ascending = !ascending;
  renderTable();
});
window.addEventListener('hashchange', showView);
renderTable();
showView();
if (document.body.dataset.view === 'inicio') notice.showModal();
