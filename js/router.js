import { rolesAllowedPersonnel } from './constants.js';
import { canCreateTender, canCreateEdo } from './utils.js';

const routes = {
  home: 'Главная', governor: 'Губернатор', government: 'Правительство',
  region: 'О регионе', news: 'Новости', docs: 'Документы', contacts: 'Контакты',
  register: 'Регистрация', login: 'Вход', cabinet: 'Личный кабинет', admin: 'Админ-панель',
  'deputy-kolesnikov': 'Колесников Н.В.', 'deputy-pokrovsky': 'Покровский А.А.',
  ministry: 'Министерство',
  personnel: 'Кадровый учет', 'personnel-view': 'Просмотр дела', fouo: 'ДСП', edo: 'Документооборот',
  legislature: 'Заксобрание',
  privacy: 'Политика конфиденциальности', terms: 'Пользовательское соглашение',
  tenders: 'Госзакупки',
  'tender-view': 'Просмотр закупки'
};

window.navigate = function(route) {
  if (!routes[route]) route = 'home';
  if (route === 'cabinet' && !currentUser) route = 'login';
  if (route === 'admin' && (!currentUser || currentUser.role !== 'admin')) { alert('Доступ запрещен.'); route = 'home'; }
  if ((route === 'personnel' || route === 'personnel-view') && (!currentUser || !rolesAllowedPersonnel.includes(currentUser.role))) { alert('Доступ к личным делам запрещен.'); route = 'home'; }

  if (route === 'fouo' && (!currentUser || currentUser.role === 'user')) {
    alert('Доступ запрещен. Раздел только для госслужащих.');
    route = 'home';
  }

  if (route === 'edo' && (!currentUser || currentUser.role === 'user')) {
    alert('Доступ запрещен. Раздел только для госслужащих.');
    route = 'home';
  }

  if (route === 'tenders') {
    const btn = document.getElementById('btnCreateTender');
    if (btn) btn.style.display = canCreateTender() ? 'block' : 'none';
  }

  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const target = document.getElementById('page-' + route);
  if (target) target.classList.add('active');

  document.querySelectorAll('#navMenu a').forEach(a => { a.classList.toggle('active', a.dataset.route === route); });

  if (route === 'cabinet' && currentUser) {
    document.getElementById('cabinetName').textContent = currentUser.name;
    document.getElementById('cabinetEmail').textContent = currentUser.email;
    document.getElementById('cabinetEditName').value = currentUser.name || '';
    document.getElementById('cabinetEditNickname').value = currentUser.nickname || '';
    document.getElementById('cabinetEditPhone').value    = currentUser.phone    || '';
    document.getElementById('cabinetEditVk').value       = currentUser.vk       || '';

    const deptEl = document.getElementById('cabinetDept');
    if(deptEl) deptEl.textContent = currentUser.department || 'Не назначено';
    const posEl = document.getElementById('cabinetPos');
    if(posEl) posEl.textContent = currentUser.position || 'Не назначена';

    const statusEl = document.getElementById('cabinetStatus');
    statusEl.textContent = 'Статус: ' + currentUser.status;
    statusEl.classList.toggle('approved', currentUser.status === 'Подтвержден');

    document.getElementById('cabinetAvatar').textContent = currentUser.name ? currentUser.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() : 'Г';

    if(typeof renderCabinetAwards === 'function') renderCabinetAwards();
    if(typeof renderCabinetEvents === 'function') renderCabinetEvents();
  }

  if (route === 'admin' && typeof renderAdminPanel === 'function') renderAdminPanel();

  if (route === 'fouo') {
    if(typeof loadUsersForSelect === 'function') loadUsersForSelect();
    if(typeof renderFouoPermissions === 'function') renderFouoPermissions();
    if(typeof renderFouoSyncEmployees === 'function') renderFouoSyncEmployees();
    if(typeof renderFouoEvents === 'function') renderFouoEvents();
  }

  if (route === 'personnel') {
    if(typeof loadUsersForSelect === 'function') loadUsersForSelect();
    if(typeof renderPersonnelLists === 'function') renderPersonnelLists();
  }

  if (route === 'edo') {
    if (typeof canCreateEdo === 'function' && canCreateEdo(currentUser)) {
      const tabBtn = document.getElementById('tabEdoCreate');
      if(tabBtn) tabBtn.style.display = 'inline-block';
      if(typeof switchEdoTab === 'function') switchEdoTab('create');
    } else {
      const tabBtn = document.getElementById('tabEdoCreate');
      if(tabBtn) tabBtn.style.display = 'none';
      if(typeof switchEdoTab === 'function') switchEdoTab('archive');
    }
    const minSelect = document.getElementById('edoMinistry');
    if(minSelect) minSelect.value = '';
    if(typeof updateEdoFormTypes === 'function') updateEdoFormTypes();
    if(typeof renderEdoArchive === 'function') renderEdoArchive();
  }

  if (route === 'news' && typeof updateNewsCreatorVisibility === 'function') updateNewsCreatorVisibility();

  if (route === 'home' || route === 'governor' || route === 'government' || route === 'deputy-kolesnikov' || route === 'deputy-pokrovsky') {
    if(typeof renderOrgStructure === 'function') renderOrgStructure();
  }

  if (route === 'legislature') {
    import('../legislature.js')
      .then(module => {
        module.renderLegislature(currentUser);
      })
      .catch(err => {
        console.error('Ошибка загрузки модуля Заксобрания:', err);
        const container = document.getElementById('page-legislature');
        if (container) {
          container.innerHTML = '<h2 class="section-title">Законодательное Собрание</h2><p style="color: red;">Раздел находится в разработке (модуль legislature.js не найден)</p>';
        }
      });
  }

  if (location.hash !== '#' + route) history.pushState(null, '', '#' + route);
  if (typeof updateMaintenanceAccess === 'function') updateMaintenanceAccess();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

document.querySelectorAll('#navMenu a').forEach(a => {
  a.addEventListener('click', (e) => { e.preventDefault(); navigate(a.dataset.route); });
});

window.addEventListener('popstate', () => navigate(location.hash.replace('#', '') || 'home'));
window.addEventListener('DOMContentLoaded', () => navigate(location.hash.replace('#', '') || 'home'));
