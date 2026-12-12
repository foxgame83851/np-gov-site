import { escapeHtml } from './utils.js';

window.renderCabinetAwards = function() {
  const el = document.getElementById('cabinetAwardsContent');
  if (!el) return;
  if (!currentUser) { el.innerHTML = ''; return; }

  const persFile = activePersonnelData[currentUser.uid];
  if (persFile && persFile.awards && persFile.awards.trim()) {
    const awards = persFile.awards.split(/\r?\n/).map(a => a.trim()).filter(a => a);
    if (awards.length > 0) {
      el.innerHTML = `<ul class="awards-list">${awards.map(a => `<li>${escapeHtml(a)}</li>`).join('')}</ul>`;
      return;
    }
  }
  el.innerHTML = '<p style="color: var(--text-gray);">Наград и поощрений пока нет.</p>';
};

window.renderCabinetEvents = function() {
  const el = document.getElementById('cabinetEventsContent');
  if (!el) return;
  if (!currentUser) { el.innerHTML = ''; return; }

  const myEvents = Object.entries(fouoEventsData).filter(([id, ev]) => {
    const isPart = ev.participants && ev.participants[currentUser.uid];
    const isOrg = ev.organizerUid === currentUser.uid;
    const isCoOrg = ev.coOrganizerUid === currentUser.uid;
    return isPart || isOrg || isCoOrg;
  }).sort((a, b) => new Date(a[1].date) - new Date(b[1].date));

  if (myEvents.length === 0) {
    el.innerHTML = '<p style="color: var(--text-gray);">Вы не участвуете ни в каких мероприятиях.</p>';
    return;
  }

  let html = '<div style="display:flex; flex-direction:column; gap:10px;">';
  myEvents.forEach(([id, ev]) => {
    const isOrg = ev.organizerUid === currentUser.uid;
    const isCoOrg = ev.coOrganizerUid === currentUser.uid;
    let roleStr = isOrg ? ' <span style="color:var(--danger);font-weight:bold;">(Организатор)</span>' : (isCoOrg ? ' <span style="color:#e67e22;font-weight:bold;">(Соорганизатор)</span>' : '');

    html += `
      <div style="background:var(--light-blue); padding:10px; border-radius:4px; border-left:3px solid var(--primary-blue);">
        <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
          <strong>${new Date(ev.date).toLocaleDateString('ru-RU')}</strong>
          ${roleStr}
        </div>
        <div style="font-size:14px;">${escapeHtml(ev.info)}</div>
        <div style="font-size:12px; color:#666; margin-top:5px;">Подразделение: ${escapeHtml(ev.dept)}</div>
      </div>
    `;
  });
  html += '</div>';
  el.innerHTML = html;
};
