// Импорт модулей (side-effects: регистрируют onValue-слушатели и window.X-функции)
import './auth.js';
import './maintenance.js';
import './org-structure.js';
import './admin.js';
import './news.js';
import './personnel.js';
import './fouo.js';
import './edo.js';
import './tenders.js';
import './cabinet.js';
import './router.js';
import './region-map.js';
import './docs.js';

import { db, auth, ref, get, onValue, onAuthStateChanged } from './firebase-config.js';
import { DEFAULT_ORG, rolesAllowedPersonnel } from './constants.js';

// ---------- СЛУШАТЕЛЬ ПОЛЬЗОВАТЕЛЕЙ ----------
onValue(ref(db, 'users'), (snapshot) => {
  allUsersData = snapshot.exists() ? snapshot.val() : {};

  if (location.hash === '#admin' && currentUser && currentUser.role === 'admin') {
     renderAdminPanel();
  }
  if (document.getElementById('fouoSyncEmployeesBody')) {
     renderFouoSyncEmployees();
  }
  if (document.getElementById('fouoKpiBody') && window.renderFouoKpi) {
     window.renderFouoKpi();
  }
  if (document.getElementById('cabinetKpiContent') && window.renderCabinetKpi) {
     window.renderCabinetKpi();
  }
  if (currentUser && allUsersData[currentUser.uid]) {
     currentUser = { uid: currentUser.uid, ...allUsersData[currentUser.uid] };
     updateAuthUI();
     if (typeof updateSiteAccess === 'function') updateSiteAccess();
  if (document.getElementById('fouoKpiBody') && window.renderFouoKpi) window.renderFouoKpi();
  if (document.getElementById('cabinetKpiContent') && window.renderCabinetKpi) window.renderCabinetKpi();
  if (typeof updateMaintenanceAccess === 'function') updateMaintenanceAccess();
  if (typeof updateGovernorBillsAccess === 'function') updateGovernorBillsAccess();
  if (typeof refreshNewsList === 'function') refreshNewsList();
  if (typeof updateTenderAccess === 'function') updateTenderAccess();
  }
  updateNewsCreatorVisibility();
  loadUsersForSelect();

  if (document.getElementById('fouoEventsBody')) renderFouoEvents();
  if (document.getElementById('cabinetEventsContent')) renderCabinetEvents();
  if (document.getElementById('edoArchiveBody')) renderEdoArchive();

  if (document.getElementById('page-edo') && document.getElementById('page-edo').classList.contains('active')) {
      updateEdoFormTypes();
  }
});

// ---------- СЛУШАТЕЛЬ ОРГСТРУКТУРЫ ----------
onValue(ref(db, 'org_structure'), (snapshot) => {
  if (snapshot.exists()) {
    orgStructureData = snapshot.val();
  } else {
    orgStructureData = DEFAULT_ORG;
    set(ref(db, 'org_structure'), DEFAULT_ORG);
  }
  renderOrgStructure();
});

// ---------- СЛУШАТЕЛЬ АВТОРИЗАЦИИ ----------
onAuthStateChanged(auth, async (user) => {
  if (user) {
    const snapshot = await get(ref(db, 'users/' + user.uid));
    if (snapshot.exists()) currentUser = { uid: user.uid, ...snapshot.val() };
    else currentUser = null;
  } else {
    currentUser = null;
  }

  updateAuthUI();

  // После определения текущего пользователя обновляем KPI:
  // данные рейтинга могли загрузиться раньше авторизации.
  if (document.getElementById('cabinetKpiContent') && window.renderCabinetKpi) {
    window.renderCabinetKpi();
  }
  if (document.getElementById('fouoKpiBody') && window.renderFouoKpi) {
    window.renderFouoKpi();
  }

  if (typeof updateMaintenanceAccess === 'function') updateMaintenanceAccess();
  if (typeof updateGovernorBillsAccess === 'function') updateGovernorBillsAccess();
  if (typeof refreshNewsList === 'function') refreshNewsList();
  if (typeof updateTenderAccess === 'function') updateTenderAccess();

  if (document.getElementById('fouoEventsBody')) renderFouoEvents();
  if (document.getElementById('cabinetEventsContent')) renderCabinetEvents();
  if (document.getElementById('edoArchiveBody')) renderEdoArchive();

  const btnPersonnel = document.getElementById('btnGoToPersonnel');
  if (currentUser && rolesAllowedPersonnel.includes(currentUser.role)) {
    btnPersonnel.style.display = 'block';
  } else {
    btnPersonnel.style.display = 'none';
  }

  const currentRoute = location.hash.replace('#', '') || 'home';
  if (currentRoute === 'fouo' || currentRoute === 'edo') {
     if (!(currentUser && currentUser.role !== 'user')) navigate('home');
  }
  if (currentRoute === 'cabinet' || currentRoute === 'admin' || currentRoute === 'news' || currentRoute === 'personnel' || currentRoute === 'personnel-view' || currentRoute === 'edo') {
    navigate(currentRoute);
  }
});
