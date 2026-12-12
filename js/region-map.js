// Интерактивное выделение территорий на игровой карте области.
const mapViewport = document.getElementById('homeMapViewport');
if (mapViewport) {
  const names = {
    all: { title: 'Вся область', detail: 'Выберите цветную область на карте' },
    lytkarino: { title: 'Городской округ город Лыткарино', detail: 'Границы обозначены жёлтой линией' },
    busaevsky: { title: 'Бусаевский район', detail: 'Границы обозначены синей линией' },
    yuzhny: { title: 'Городской округ город Южный', detail: 'Границы обозначены красной линией' }
  };
  const controls = [...document.querySelectorAll('[data-map-region]')];
  const selection = document.getElementById('homeMapSelection');

  function selectMapRegion(region) {
    if (!names[region]) return;
    mapViewport.dataset.selectedRegion = region;
    controls.forEach((control) => {
      const active = control.dataset.mapRegion === region;
      if (control.classList.contains('map-region-control')) {
        control.classList.toggle('is-active', active);
        control.setAttribute('aria-pressed', String(active));
      }
    });
    selection.innerHTML = '<span class="home-map-selection-kicker">ВЫБРАННАЯ ТЕРРИТОРИЯ</span><strong></strong><span></span>';
    selection.querySelector('strong').textContent = names[region].title;
    selection.querySelector('span:last-child').textContent = names[region].detail;
  }

  controls.forEach((control) => {
    control.addEventListener('click', () => selectMapRegion(control.dataset.mapRegion));
    if (control.tagName.toLowerCase() === 'polygon') {
      control.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          selectMapRegion(control.dataset.mapRegion);
        }
      });
    }
  });
}
