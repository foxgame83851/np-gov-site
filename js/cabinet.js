import { escapeHtml } from './utils.js';
import { db, ref, update, set, push, onValue } from './firebase-config.js';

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
    const signedAt = Date.now();
    const publicDocRef = bill.publicDocumentId
      ? ref(db, 'public_docs/' + bill.publicDocumentId)
      : push(ref(db, 'public_docs'));
    const publicDocumentId = bill.publicDocumentId || publicDocRef.key;
    const lawHtml = '<article class="published-law"><h1>Закон Нижегородской области</h1><h2>' + escapeHtml(bill.title || 'Без названия') + '</h2><p>Закон № ' + escapeHtml(bill.billNumber || '—') + ' от ' + escapeHtml(bill.date ? new Date(bill.date).toLocaleDateString('ru-RU') : '—') + '</p>' + (bill.htmlText || '<p>Текст закона не приложен к карточке законопроекта.</p>') + '<div style="margin-top:32px;border-top:1px solid #bbb;padding-top:12px;">Подписан Губернатором Нижегородской области ' + escapeHtml(currentUser.name || '') + '<br>Сертификат ЭП: ' + escapeHtml(signature.certId) + '</div></article>';
    await set(publicDocRef, {
      type: 'Закон Нижегородской области',
      category: 'laws',
      title: bill.title || 'Закон Нижегородской области',
      number: bill.billNumber || '',
      date: bill.date || signedAt,
      department: 'Законодательное Собрание Нижегородской области',
      signerName: currentUser.name || '',
      signerPosition: 'Губернатор Нижегородской области',
      signerUid: currentUser.uid,
      html: lawHtml,
      createdAt: signedAt,
      isPublic: true,
      sourceBillId: id
    });
    await update(ref(db, 'legislature/documents/' + id), {
      status: 'Принят закон',
      governorSignedAt: signedAt,
      governorSignedBy: currentUser.uid,
      governorSignerName: currentUser.name,
      governorSignatureCertId: signature.certId,
      governorSignatureValidTo: signature.validTo || '',
      publicDocumentId
    });
    alert('Закон подписан электронной подписью и опубликован в разделе «Законы Нижегородской области».');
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

onValue(ref(db, 'fouo/kpi'), snapshot => {
  window.cabinetKpiData = snapshot.exists() ? snapshot.val() : {};
  if (document.getElementById('cabinetKpiContent')) window.renderCabinetKpi();
});

window.renderCabinetKpi = function() {
  const el = document.getElementById('cabinetKpiContent');
  if (!el) return;
  if (!currentUser) {
    el.innerHTML = '<p style="color:var(--text-gray);">Войдите в личный кабинет.</p>';
    return;
  }

  const data = window.cabinetKpiData || {};
  const users = allUsersData || {};
  // Используем тот же набор сотрудников и ту же формулу, что и в общей таблице ДСП.
  const rows = Object.entries(data)
    .filter(([uid, stats]) => !!users[uid] && !!stats && typeof stats === 'object')
    .map(([uid, stats]) => ({
      uid,
      name: users[uid].name || 'Без имени',
      position: users[uid].position || users[uid].department || '',
      s: Math.max(0, Number(stats.s) || 0),
      e: Math.max(0, Number(stats.e) || 0),
      p: Math.max(0, Number(stats.p) || 0)
    }));

  const maxS = Math.max(0, ...rows.map(x => x.s));
  const maxE = Math.max(0, ...rows.map(x => x.e));
  const maxP = Math.max(0, ...rows.map(x => x.p));

  rows.forEach(x => {
    x.kpi = (maxS ? x.s / maxS * 40 : 0)
      + (maxE ? x.e / maxE * 40 : 0)
      + (maxP ? x.p / maxP * 20 : 0);
  });
  rows.sort((a, b) => b.kpi - a.kpi || a.name.localeCompare(b.name, 'ru'));

  const mine = rows.findIndex(x => x.uid === currentUser.uid);
  if (mine < 0) {
    el.innerHTML = '<p style="color:var(--text-gray);margin:0;">Вы пока не включены в рейтинг KPI.</p>';
    return;
  }

  const x = rows[mine];
  const level = x.kpi >= 80
    ? '<span class="pos-pill green">Отличник</span>'
    : x.kpi >= 50
      ? '<span class="pos-pill orange">Хорошист</span>'
      : '<span class="pos-pill red">Отстающий</span>';

  el.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
      <div>
        <div style="font-size:13px;color:var(--text-gray);">Ваше место в рейтинге</div>
        <strong style="display:block;font-size:30px;line-height:1.25;color:var(--primary-blue);">№ ${mine + 1}</strong>
        <div style="font-size:13px;color:var(--text-gray);margin-top:3px;">из ${rows.length} сотрудников</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:13px;color:var(--text-gray);">Итоговый показатель</div>
        <strong style="display:block;font-size:28px;line-height:1.25;color:var(--primary-blue);">${x.kpi.toFixed(1)}%</strong>
        <div style="margin-top:5px;">${level}</div>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:16px;">
      <div style="padding:10px 8px;background:var(--light-blue);border-radius:8px;text-align:center;">
        <div style="font-size:12px;color:var(--text-gray);">Скриншоты (S)</div>
        <strong style="display:block;font-size:20px;color:var(--primary-blue);">${x.s}</strong>
      </div>
      <div style="padding:10px 8px;background:var(--light-blue);border-radius:8px;text-align:center;">
        <div style="font-size:12px;color:var(--text-gray);">Мероприятия (E)</div>
        <strong style="display:block;font-size:20px;color:var(--primary-blue);">${x.e}</strong>
      </div>
      <div style="padding:10px 8px;background:var(--light-blue);border-radius:8px;text-align:center;">
        <div style="font-size:12px;color:var(--text-gray);">Участие (P)</div>
        <strong style="display:block;font-size:20px;color:var(--primary-blue);">${x.p}</strong>
      </div>
    </div>
    <p style="font-size:12px;color:var(--text-gray);margin:12px 0 0;">Показатели обновляются автоматически при изменении рейтинга в разделе ДСП.</p>
  `;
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
