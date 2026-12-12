import { TOP_POSITIONS } from './constants.js';

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

export function getVkUrl(raw) {
  if (!raw) return '';
  const trimmed = String(raw).trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/vk\.com/i.test(trimmed)) return 'https://' + trimmed.replace(/^\/+/, '');
  return 'https://vk.com/' + trimmed.replace(/^\/+/, '');
}

export function canPublishNews(user) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const allowedPositions = [
    'Губернатор',
    'Первый заместитель губернатора',
    'Заместитель губернатора',
    'Председатель',
    'Заместитель председателя',
    'Депутат'
  ];
  if (allowedPositions.includes((user.position || '').trim())) return true;
  if (user.department === 'Министерство культуры и информационной политики') return true;
  return false;
}

export function canGiveReprimands(user) {
  if (!user) return false;
  const role = user.role || '';
  if (role === 'admin' || role === 'governor' || role === 'deputy_governor') return true;
  const pos = (user.position || '').trim();
  if (TOP_POSITIONS.includes(pos)) return true;
  return false;
}

export function canReceiveReprimand(targetUser) {
  if (!currentUser || !targetUser) return false;
  if (currentUser.uid === targetUser.uid) return false;
  return true;
}

export function calculateRole(dept, pos) {
  if (pos === 'Губернатор') return 'governor';
  if (pos === 'Первый заместитель губернатора' || pos === 'Заместитель губернатора') return 'deputy_governor';
  if (dept === 'Аппарат Правительства') return 'gov_apparatus';
  if (dept === 'Министерство внутренней региональной и муниципальной политики') return 'min_internal';
  if (dept === 'Министерство культуры и информационной политики') return 'min_culture';
  if (dept === 'Министерство строительства и инфраструктуры') return 'min_construction';
  if (dept === 'Министерство финансов и налогообложения') return 'min_finance';
  if (dept === 'Законодательное Собрание Нижегородской области') return 'legislature';
  if (dept && dept.includes('Администрация')) return 'administration';
  if (dept || pos) return 'civil_servant';
  return 'user';
}

export function canCreateEdo(user) {
  if (!user) return false;
  if (user.role === 'admin' || user.role === 'governor' || user.role === 'deputy_governor') return true;
  if (user.department === 'Аппарат Правительства') return true;

  // В профилях должность министра обычно хранится с названием ведомства,
  // например «Министр финансов и налогообложения», а не ровно «Министр».
  const position = String(user.position || '').trim().toLowerCase();
  return position.includes('министр');
}

export function canManageTenderStatus(user = currentUser) {
  if (!user) return false;
  if (user.role === 'admin' || user.role === 'governor' || user.role === 'deputy_governor') return true;
  const position = String(user.position || '').trim().toLowerCase();
  return ['губернатор', 'первый заместитель губернатора', 'заместитель губернатора'].includes(position);
}

export function canCreateTender() {
  if (!currentUser) return false;
  if (currentUser.role === 'admin') return true;
  const allowedPositions = ['Губернатор', 'Первый заместитель губернатора', 'Заместитель губернатора'];
  return allowedPositions.includes(currentUser.position);
}
