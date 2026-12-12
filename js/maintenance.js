import { db, ref, set, onValue } from './firebase-config.js';

let maintenanceEnabled = false;
let approvedAccessEnabled = false;

function isAdmin() {
  return Boolean(currentUser && currentUser.role === 'admin');
}

function hasApprovedAccess() {
  return Boolean(currentUser && (currentUser.role === 'admin' || currentUser.status === 'Подтвержден'));
}

function renderSiteAccessState() {
  const maintenanceScreen = document.getElementById('maintenanceScreen');
  const accessScreen = document.getElementById('approvedAccessScreen');
  const currentRoute = location.hash.replace('#', '') || 'home';
  const authRouteActive = currentRoute === 'login' || currentRoute === 'register';
  const admin = isAdmin();
  const maintenanceVisible = maintenanceEnabled && !admin && !authRouteActive;
  const accessVisible = approvedAccessEnabled && !hasApprovedAccess() && !authRouteActive && !maintenanceVisible;

  if (maintenanceScreen) maintenanceScreen.style.display = maintenanceVisible ? 'flex' : 'none';
  if (accessScreen) accessScreen.style.display = accessVisible ? 'flex' : 'none';

  const maintenanceStatus = document.getElementById('maintenanceAdminStatus');
  const maintenanceButton = document.getElementById('maintenanceToggleButton');
  const maintenanceDescription = document.getElementById('maintenanceAdminDescription');
  const maintenanceLogin = document.getElementById('maintenanceAdminLogin');
  if (maintenanceLogin) maintenanceLogin.style.display = maintenanceEnabled && !admin ? 'inline-flex' : 'none';
  if (maintenanceStatus) {
    maintenanceStatus.textContent = maintenanceEnabled ? 'Режим технических работ включён' : 'Сайт работает в обычном режиме';
    maintenanceStatus.classList.toggle('is-active', maintenanceEnabled);
  }
  if (maintenanceButton) {
    maintenanceButton.disabled = false;
    maintenanceButton.textContent = maintenanceEnabled ? 'Отключить режим' : 'Включить режим';
    maintenanceButton.classList.toggle('is-active', maintenanceEnabled);
  }
  if (maintenanceDescription) {
    maintenanceDescription.textContent = maintenanceEnabled
      ? 'Посетители видят страницу уведомления. Администратор сохраняет доступ к сайту.'
      : 'При включении посетители увидят страницу уведомления о технических работах.';
  }

  const accessStatus = document.getElementById('approvedAccessAdminStatus');
  const accessButton = document.getElementById('approvedAccessToggleButton');
  const accessDescription = document.getElementById('approvedAccessAdminDescription');
  if (accessStatus) {
    accessStatus.textContent = approvedAccessEnabled ? 'Доступ только для подтверждённых пользователей включён' : 'Доступ открыт для всех посетителей';
    accessStatus.classList.toggle('is-active', approvedAccessEnabled);
  }
  if (accessButton) {
    accessButton.disabled = false;
    accessButton.textContent = approvedAccessEnabled ? 'Отключить ограничение' : 'Включить ограничение';
    accessButton.classList.toggle('is-active', approvedAccessEnabled);
  }
  if (accessDescription) {
    accessDescription.textContent = approvedAccessEnabled
      ? 'Сайт доступен только пользователям со статусом «Подтвержден» и администраторам. Вход и регистрация остаются доступными.'
      : 'При включении посетителям потребуется войти в подтверждённую администратором учётную запись.';
  }

  const accessLogin = document.getElementById('approvedAccessLogin');
  const accessRegister = document.getElementById('approvedAccessRegister');
  const accessLogout = document.getElementById('approvedAccessLogout');
  if (accessLogin) accessLogin.style.display = currentUser ? 'none' : 'inline-flex';
  if (accessRegister) accessRegister.style.display = currentUser ? 'none' : 'inline-flex';
  if (accessLogout) accessLogout.style.display = currentUser ? 'inline-flex' : 'none';
}

onValue(ref(db, 'site_settings/maintenance'), snapshot => {
  const value = snapshot.exists() ? snapshot.val() : false;
  maintenanceEnabled = value === true || value?.enabled === true;
  renderSiteAccessState();
});

onValue(ref(db, 'site_settings/approved_access'), snapshot => {
  const value = snapshot.exists() ? snapshot.val() : false;
  approvedAccessEnabled = value === true || value?.enabled === true;
  renderSiteAccessState();
});

window.updateMaintenanceAccess = renderSiteAccessState;
window.updateSiteAccess = renderSiteAccessState;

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
    renderSiteAccessState();
  }
};

window.toggleApprovedAccessMode = async function() {
  if (!isAdmin()) {
    alert('Изменять режим доступа может только администратор.');
    return;
  }
  const nextState = !approvedAccessEnabled;
  const prompt = nextState
    ? 'Включить ограниченный доступ? Сайт смогут использовать только подтверждённые администратором пользователи и администраторы. Вход и регистрация останутся доступны.'
    : 'Отключить ограниченный доступ и снова открыть сайт для всех посетителей?';
  if (!confirm(prompt)) return;

  const button = document.getElementById('approvedAccessToggleButton');
  if (button) { button.disabled = true; button.textContent = 'Сохранение…'; }
  try {
    await set(ref(db, 'site_settings/approved_access'), {
      enabled: nextState,
      updatedAt: Date.now(),
      updatedBy: currentUser.uid
    });
  } catch (error) {
    alert('Не удалось изменить режим доступа: ' + error.message);
    renderSiteAccessState();
  }
};
