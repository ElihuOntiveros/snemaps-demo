const vacancies = [
  { id: 1, title: 'Desarrollador Jr.', company: 'Norte Digital', category: 'Tecnología', location: 'Chihuahua, Chih.', type: 'Tiempo completo', salary: '$12k — $16k', lat: 28.6353, lng: -106.0889, description: 'Únete a un equipo que crea soluciones digitales para empresas locales.' },
  { id: 2, title: 'Diseñador UX/UI', company: 'Estudio Nómada', category: 'Diseño', location: 'Zona Centro', type: 'Híbrido', salary: '$14k — $18k', lat: 28.6280, lng: -106.0735, description: 'Diseña experiencias claras, útiles y memorables para nuestros clientes.' },
  { id: 3, title: 'Coordinador administrativo', company: 'Grupo Horizonte', category: 'Administración', location: 'Complejo Industrial', type: 'Tiempo completo', salary: '$11k — $14k', lat: 28.6557, lng: -106.1192, description: 'Organiza proyectos y ayuda a que el equipo llegue más lejos.' },
  { id: 4, title: 'Supervisor de operaciones', company: 'Logística del Norte', category: 'Operaciones', location: 'Chihuahua, Chih.', type: 'Presencial', salary: '$15k — $20k', lat: 28.6170, lng: -106.1008, description: 'Lidera procesos y construye operaciones eficientes todos los días.' }
];

const list = document.querySelector('#vacancyList');
const search = document.querySelector('#searchInput');
const category = document.querySelector('#categoryFilter');
const toast = document.querySelector('#toast');
let map;
const markers = new Map();

function renderVacancies() {
  const term = search.value.trim().toLowerCase();
  const selectedCategory = category.value;
  const filtered = vacancies.filter(v => {
    const matchesText = [v.title, v.company, v.location, v.category].join(' ').toLowerCase().includes(term);
    return matchesText && (selectedCategory === 'all' || v.category === selectedCategory);
  });
  list.innerHTML = filtered.length ? filtered.map(v => `
    <article class="vacancy-card" data-id="${v.id}">
      <div class="vacancy-card-top"><h3>${v.title}</h3><span class="tag">${v.category}</span></div>
      <p class="company">${v.company}</p>
      <div class="meta"><span>● ${v.location}</span><span>${v.type}</span><span>${v.salary}</span></div>
    </article>`).join('') : '<p class="company">No encontramos vacantes con esos filtros.</p>';
  list.querySelectorAll('.vacancy-card').forEach(card => card.addEventListener('click', () => focusVacancy(Number(card.dataset.id))));
  updateMarkers(filtered);
}

function focusVacancy(id) {
  const vacancy = vacancies.find(v => v.id === id);
  if (!vacancy) return;
  map.setView([vacancy.lat, vacancy.lng], 14, { animate: true });
  markers.get(id)?.openPopup();
  document.querySelectorAll('.vacancy-card').forEach(card => card.classList.toggle('selected', Number(card.dataset.id) === id));
}

function updateMarkers(items) {
  markers.forEach(marker => marker.remove());
  items.forEach(v => {
    const marker = L.marker([v.lat, v.lng]).addTo(map).bindPopup(`<div class="popup-title">${v.title}</div><div class="popup-company">${v.company}<br>${v.location}</div>`);
    markers.set(v.id, marker);
  });
}

if (window.L) {
  map = L.map('map', { zoomControl: false }).setView([28.6353, -106.0889], 13);
  L.control.zoom({ position: 'bottomright' }).addTo(map);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
  renderVacancies();
}

search.addEventListener('input', renderVacancies);
category.addEventListener('change', renderVacancies);
document.querySelector('#searchButton').addEventListener('click', renderVacancies);
document.querySelector('#companyButton').addEventListener('click', () => { toast.classList.add('show'); setTimeout(() => toast.classList.remove('show'), 2600); });
