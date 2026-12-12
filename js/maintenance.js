import { db, ref, set, onValue } from './firebase-config.js';

let maintenanceEnabled = false;

function isAdmin() {
  return Boolean(currentUser && currentUser.role === 'admin');
}

function renderMaintenanceState() {
  const screen = document.getElementById('maintenanceScreen');
  const currentRoute = location.hash.replace('#', '') || 'home';
  const loginRouteActive = currentRoute === 'login' || currentRoute === 'register';
  if (screen) screen.style.display = maintenanceEnabled && !isAdmin() && !loginRouteActive ? 'flex' : 'none';

  const status = document.getElementById('maintenanceAdminStatus');
  const button = document.getElementById('maintenanceToggleButton');
  const description = document.getElementById('maintenanceAdminDescription');
  const loginButton = document.getElementById('maintenanceAdminLogin');
  if (loginButton) loginButton.style.display = maintenanceEnabled && !isAdmin() ? 'inline-flex' : 'none';
  if (status) {
    status.textContent = maintenanceEnabled ? 'Режим технических работ включён' : 'Сайт работает в обычном режиме';
    status.classList.toggle('is-active', maintenanceEnabled);
  }
  if (button) {
    button.disabled = false;
    button.textContent = maintenanceEnabled ? 'Отключить режим' : 'Включить режим';
    button.classList.toggle('is-active', maintenanceEnabled);
  }
  if (description) {
    description.textContent = maintenanceEnabled
      ? 'Посетители видят страницу уведомления. Администратор сохраняет доступ к сайту.'
      : 'При включении посетители увидят страницу уведомления о технических работах.';
  }
}

onValue(ref(db, 'site_settings/maintenance'), snapshot => {
  const value = snapshot.exists() ? snapshot.val() : false;
  maintenanceEnabled = value === true || value?.enabled === true;
  renderMaintenanceState();
});

window.updateMaintenanceAccess = renderMaintenanceState;

window.toggleMaintenanceMode = async function() {
  if (!isAdmin()) {
    alert('Изменять режим технических работ может только администратор.');
    return;
  }
  const nextState = !maintenanceEnabled;
  const prompt = nextState
    ? 'Включить режим технических работ? Все посетители увидят страницу уведомления.'
    : 'Отключить режим технических работ и открыть сайт для посетителей?';
  if (!confirm(prompt)) return;

  const button = document.getElementById('maintenanceToggleButton');
  if (button) { button.disabled = true; button.textContent = 'Сохранение…'; }
  try {
    await set(ref(db, 'site_settings/maintenance'), {
      enabled: nextState,
      updatedAt: Date.now(),
      updatedBy: currentUser.uid
    });
  } catch (error) {
    alert('Не удалось изменить режим технических работ: ' + error.message);
    renderMaintenanceState();
  }
};
