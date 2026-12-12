import { escapeHtml } from './utils.js';
import { db, ref, update, onValue } from './firebase-config.js';

let pendingGovernorBills = {};

function renderGovernorBills() {
  const card = document.getElementById('governorBillsCard');
  const el = document.getElementById('governorBillsContent');
  if (!card || !el) return;
  const isGovernor = currentUser && currentUser.role === 'governor';
  card.style.display = isGovernor ? 'block' : 'none';
  if (!isGovernor) return;
  const bills = Object.entries(pendingGovernorBills).filter(([, bill]) => bill.type === 'Законопроект' && bill.status === 'На подписи губернатора');
  if (!bills.length) { el.innerHTML = '<p style="color:var(--text-gray);">Законопроектов, ожидающих подписи, нет.</p>'; return; }
  el.innerHTML = bills.map(([id, bill]) => '<div style="padding:12px 0; border-bottom:1px solid var(--border-color);"><strong>' + escapeHtml(bill.title) + '</strong><p style="font-size:13px; color:var(--text-gray); margin:5px 0;">Законопроект № ' + escapeHtml(bill.billNumber || '—') + ' · ' + escapeHtml(bill.author || 'Законодательное Собрание') + '</p><button class="auth-submit" style="background:var(--success); width:auto; padding:9px 16px;" onclick="signGovernorBill(\'' + id + '\')">Подписать электронной подписью</button></div>').join('');
}

window.updateGovernorBillsAccess = renderGovernorBills;

onValue(ref(db, 'legislature/documents'), snapshot => {
  pendingGovernorBills = snapshot.exists() ? snapshot.val() : {};
  renderGovernorBills();
});

window.signGovernorBill = async function(id) {
  if (!currentUser || currentUser.role !== 'governor') { alert('Подписать законопроект может только Губернатор.'); return; }
  const bill = pendingGovernorBills[id];
  if (!bill || bill.status !== 'На подписи губернатора') { alert('Этот законопроект больше не ожидает подписи.'); return; }
  const signature = currentUser.signature;
  if (!signature || !signature.certId) { alert('Сначала создайте электронную подпись в личном кабинете.'); return; }
  const parts = String(signature.validTo || '').split('.');
  if (parts.length === 3) {
    const expiry = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]), 23, 59, 59);
    if (!Number.isNaN(expiry.getTime()) && expiry < new Date()) { alert('Срок действия вашей электронной подписи истёк. Выпустите новую ЭП.'); return; }
  }
  if (!confirm('Подписать законопроект «' + bill.title + '» электронной подписью? После подписания его статус изменится на «Принят закон».')) return;
  try {
    await update(ref(db, 'legislature/documents/' + id), {
      status: 'Принят закон',
      governorSignedAt: Date.now(),
      governorSignedBy: currentUser.uid,
      governorSignerName: currentUser.name,
      governorSignatureCertId: signature.certId,
      governorSignatureValidTo: signature.validTo || ''
    });
    alert('Законопроект подписан. Он считается принятым.');
  } catch (e) { alert('Не удалось подписать законопроект: ' + e.message); }
};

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
