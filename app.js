const sampleVacancies = [
  { id: 'taller', company: 'Taller Demostración', title: 'Auxiliar de mantenimiento', description: 'Apoya en la revisión de herramientas y equipos.', experience: 1, education: 'Secundaria', address: 'Sector sur, ubicación de ejemplo', date: '2023-06-06', point: [26.9208, -105.6662] },
  { id: 'comercio', company: 'Comercio Ejemplo', title: 'Atención al cliente', description: 'Orienta a clientes y apoya en el mostrador.', experience: 0, education: 'Bachillerato', address: 'Zona centro, ubicación de ejemplo', date: '2023-06-12', point: [26.9314, -105.6656] },
  { id: 'servicios', company: 'Servicios Ficticios', title: 'Auxiliar administrativo', description: 'Organiza documentos y da seguimiento a solicitudes.', experience: 2, education: 'Profesional técnico', address: 'Sector norte, ubicación de ejemplo', date: '2023-06-20', point: [26.9391, -105.6594] }
];

const center = [26.9320130809829, -105.66496417072275];
const views = ['inicio', 'mapa', 'lista', 'empresas'];
const storageKey = 'snemaps-demo-vacancies';
const demoCompany = 'Empresa Demostración';
const search = document.querySelector('#vacancy-search');
const experienceFilter = document.querySelector('#experience-filter');
const vacancyForm = document.querySelector('#vacancy-form');
const locationField = document.querySelector('#job-location');
const publishStatus = document.querySelector('#publish-status');
const publishedLink = document.querySelector('#published-link');
const locations = {
  centro: sampleVacancies[1].point,
  norte: sampleVacancies[2].point,
  sur: sampleVacancies[0].point
};
const markers = new Map();
const sortField = document.querySelector('#sort-field');
const sortDirection = document.querySelector('#sort-direction');
const rows = document.querySelector('#vacancy-rows');
const collator = new Intl.Collator('es-MX', { numeric: true });
const dateFormat = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeZone: 'UTC' });
let ascending = true;
let map;
let locationMap;
let locationPin;
let selectedPoint;
let createdVacancies = readVacancies();

for (const option of Array.from(experienceFilter.options).slice(1)) {
  vacancyForm.elements.experience.add(option.cloneNode(true));
}

function readVacancies() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || '[]');
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

function normalizeSearch(value) {
  return value.toLocaleLowerCase('es-MX').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function filteredVacancies() {
  const terms = normalizeSearch(search.value.trim()).split(/\s+/);
  return [...sampleVacancies, ...createdVacancies].filter(vacancy => {
    const text = normalizeSearch(vacancy.title + ' ' + vacancy.company);
    return terms.every(term => text.includes(term)) &&
      (experienceFilter.value === '' || Number(experienceFilter.value) === vacancy.experience);
  });
}

function mapLink(vacancy) {
  return '#mapa/' + encodeURIComponent(vacancy.id);
}

function refreshResults() {
  const matches = filteredVacancies();
  document.querySelector('#vacancy-count').textContent =
    matches.length === 1 ? '1 vacante' : matches.length + ' vacantes';
  renderTable(matches);
  if (map && document.body.dataset.view === 'mapa') renderMarkers(matches);
}

function vacancyDetails(vacancy) {
  const experience = new Intl.NumberFormat('es-MX', { style: 'unit', unit: 'year', unitDisplay: 'long' });
  return [
    vacancy.company,
    vacancy.title,
    vacancy.description,
    vacancy.experience > 5 ? 'Más de 5 años' : vacancy.experience ? experience.format(vacancy.experience) : 'Sin experiencia',
    vacancy.education,
    vacancy.address,
    dateFormat.format(new Date(vacancy.date))
  ];
}

function renderTable(matches = filteredVacancies()) {
  const field = sortField.value;
  const sorted = [...matches].sort((first, second) =>
    collator.compare(first[field], second[field]) * (ascending ? 1 : -1)
  );

  rows.replaceChildren(...sorted.map(vacancy => {
    const row = document.createElement('tr');
    for (const value of vacancyDetails(vacancy)) {
      row.insertCell().textContent = value;
    }
    const link = document.createElement('a');
    link.href = mapLink(vacancy);
    link.textContent = 'Ver en el mapa';
    link.setAttribute('aria-label', 'Ver en el mapa: ' + vacancy.title + ' · ' + vacancy.company);
    row.insertCell().append(link);
    return row;
  }));

  if (sorted.length === 0) {
    const cell = rows.insertRow().insertCell();
    cell.colSpan = 8;
    cell.textContent = 'No se encontraron vacantes con esos filtros.';
  }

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

function showMap(selectedId) {
  const mapElement = document.querySelector('#map');
  const message = document.querySelector('#map-message');
  if (!window.L) {
    mapElement.hidden = true;
    message.hidden = false;
    return;
  }

  if (!map) {
    map = L.map(mapElement).setView(center, 14);
    const tiles = streetTiles();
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
  }

  map.invalidateSize();
  renderMarkers(filteredVacancies());
  const marker = markers.get(selectedId);
  if (marker) {
    map.setView(marker.getLatLng(), 16);
    marker.openPopup();
  }
}

function streetTiles() {
  return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  });
}

function renderMarkers(matches) {
  for (const marker of markers.values()) marker.remove();
  markers.clear();
  const icon = L.divIcon({
    className: '',
    html: '<span class="vacancy-pin"></span>',
    iconSize: [20, 20],
    iconAnchor: [10, 20],
    popupAnchor: [0, -20]
  });

  for (const vacancy of matches) {
    const title = vacancy.title + ' · ' + vacancy.company;
    const marker = L.marker(vacancy.point, { icon, title, alt: title })
      .addTo(map).bindPopup(createPopup(vacancy));
    markers.set(vacancy.id, marker);
  }
}

function showLocationPicker() {
  if (!window.L) return;
  const container = document.querySelector('#location-map');
  container.hidden = false;
  if (!locationMap) {
    locationMap = L.map(container).setView(center, 14);
    streetTiles().addTo(locationMap);
    locationMap.on('click', ({ latlng }) => {
      locationField.value = 'custom';
      choosePoint([latlng.lat, latlng.lng]);
    });
  }
  locationMap.invalidateSize();
}

function choosePoint(point) {
  selectedPoint = point;
  if (!locationMap) return;
  if (locationPin) locationPin.remove();
  locationPin = point ? L.circleMarker(point, { radius: 8, color: '#c52828', fillOpacity: 0.9 }).addTo(locationMap) : null;
  if (point) locationMap.panTo(point);
}

function setCompanySession(active) {
  document.querySelector('#company-entry').hidden = active;
  vacancyForm.hidden = !active;
  if (active) {
    showLocationPicker();
    vacancyForm.elements.title.focus();
  } else {
    vacancyForm.reset();
    choosePoint(null);
    publishStatus.textContent = '';
    publishedLink.hidden = true;
    document.querySelector('#company-login').focus();
  }
}

function publishVacancy(event) {
  event.preventDefault();
  const form = new FormData(vacancyForm);
  const title = form.get('title').trim();
  const description = form.get('description').trim();
  if (!title || !description || !selectedPoint) {
    publishStatus.textContent = 'Completa el puesto, la descripción y la ubicación.';
    return;
  }

  const date = new Date();
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  const vacancy = {
    id: 'demo-' + Array.from(crypto.getRandomValues(new Uint32Array(2))).join('-'),
    company: demoCompany,
    title,
    description,
    experience: Number(form.get('experience')),
    education: form.get('education'),
    address: locationField.selectedOptions[0].textContent + ' · Hidalgo del Parral',
    date: localDate.toISOString().slice(0, 10),
    point: selectedPoint
  };

  const updated = [...readVacancies(), vacancy];
  try {
    localStorage.setItem(storageKey, JSON.stringify(updated));
  } catch {
    publishStatus.textContent = 'El navegador no permitió guardar la vacante.';
    return;
  }

  createdVacancies = updated;
  vacancyForm.reset();
  choosePoint(null);
  search.value = '';
  experienceFilter.value = '';
  refreshResults();
  publishStatus.textContent = 'Vacante de ejemplo guardada en este navegador.';
  publishedLink.href = mapLink(vacancy);
  publishedLink.hidden = false;
}

function showView() {
  const [hash, selectedId] = location.hash.slice(1).split('/');
  const view = views.includes(hash) ? hash : 'inicio';
  const vacancyView = view === 'mapa' || view === 'lista';

  document.body.dataset.view = view;
  for (const id of views) {
    document.getElementById(id).hidden = id !== view;
  }
  document.querySelector('#site-header').classList.toggle('is-vacancies', vacancyView);
  document.querySelector('#vacancy-nav').hidden = !vacancyView;
  document.querySelector('#vacancy-filters').hidden = !vacancyView;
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
  if (view === 'mapa') showMap(selectedId);
  if (view === 'empresas' && !vacancyForm.hidden) showLocationPicker();
}

sortField.addEventListener('change', renderTable);
sortDirection.addEventListener('click', () => {
  ascending = !ascending;
  renderTable();
});
search.addEventListener('input', refreshResults);
experienceFilter.addEventListener('change', refreshResults);
document.querySelector('#company-login').addEventListener('click', () => setCompanySession(true));
document.querySelector('#company-logout').addEventListener('click', () => setCompanySession(false));
locationField.addEventListener('change', () => choosePoint(locations[locationField.value]));
vacancyForm.addEventListener('submit', publishVacancy);
window.addEventListener('storage', event => {
  if (event.key === storageKey || event.key === null) {
    createdVacancies = readVacancies();
    refreshResults();
  }
});
window.addEventListener('hashchange', showView);
refreshResults();
showView();
