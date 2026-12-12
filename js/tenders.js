import { db, ref, set, get, push, update, onValue } from './firebase-config.js';
import { canCreateTender, canManageTenderStatus } from './utils.js';

const tenderStatuses = ['Подача заявок', 'Работа комиссии', 'Исполнение', 'Исполнение завершено'];

window.toggleTenderForm = function() {
  const form = document.getElementById('tenderFormContainer');
  if(!form) return;
  form.style.display = form.style.display === 'none' ? 'block' : 'none';
};

window.saveTender = async function() {
  const number = document.getElementById('tenNumber').value.trim();
  const law = document.getElementById('tenLaw').value.trim();
  const status = document.getElementById('tenStatus').value;
  const price = document.getElementById('tenPrice').value;
  const obj = document.getElementById('tenObject').value.trim();
  const customer = document.getElementById('tenCustomer').value.trim();
  const pubDate = document.getElementById('tenPubDate').value;
  const endDate = document.getElementById('tenEndDate').value;
  const req = document.getElementById('tenReq').value.trim();
  const contact = document.getElementById('tenContact').value.trim();

  if (!number || !law || !price || !obj) { alert('Заполните обязательные поля!'); return; }

  try {
    await set(push(ref(db, 'tenders')), {
      number, law, status, price: parseFloat(price), object: obj, customer,
      pubDate, endDate, requirements: req, contact,
      createdAt: Date.now()
    });
    alert('Закупка успешно создана!');
    toggleTenderForm();
    document.getElementById('tenNumber').value = '';
    document.getElementById('tenObject').value = '';
  } catch (e) {
    alert('Ошибка: ' + e.message);
  }
};

window.updateTenderAccess = function() {
  document.querySelectorAll('.tender-status-editor').forEach(el => { el.style.display = canManageTenderStatus() ? 'block' : 'none'; });
};

window.changeTenderStatus = async function(id, status) {
  if (!canManageTenderStatus()) { alert('Изменять статус закупок могут только Губернатор и его заместители.'); return; }
  if (!tenderStatuses.includes(status)) return;
  try {
    await update(ref(db, 'tenders/' + id), { status, updatedAt: Date.now(), updatedBy: currentUser.uid });
  } catch (e) { alert('Не удалось изменить статус закупки: ' + e.message); }
};

window.viewTender = async function(id) {
  const snapshot = await get(ref(db, 'tenders/' + id));
  if (!snapshot.exists()) return;
  const ten = snapshot.val();

  const pubD = ten.pubDate ? new Date(ten.pubDate).toLocaleDateString('ru-RU') : '—';
  const endD = ten.endDate ? new Date(ten.endDate).toLocaleDateString('ru-RU') : '—';
  const formattedPrice = ten.price.toLocaleString('ru-RU', { minimumFractionDigits: 2 });

  document.getElementById('tenderDetailContent').innerHTML = `
    <div id="tenderCaptureArea" style="background: #fff; padding: 10px;">
      <div class="tender-detail-header">
        <div>
          <div class="tender-law">${ten.law}</div>
          <div style="margin-bottom: 20px;">
            <span class="tender-number" style="font-size: 24px;">${ten.number}</span>
            <span class="tender-status">${ten.status}</span>
          </div>
          <div class="tender-obj-title">Объект закупки</div>
          <div class="tender-obj-text">${ten.object}</div>
          <div class="tender-obj-title">Заказчик</div>
          <div class="tender-customer">${ten.customer}</div>
        </div>
        <div class="tender-card-right" style="border: 1px solid var(--border-color); border-radius: 4px; padding: 20px;">
          <div class="tender-price-label">Начальная цена</div>
          <div class="tender-price">${formattedPrice} ₽</div>
          <div class="tender-dates" style="margin-bottom: 10px;">
            <div><div class="tender-date-label">Размещено</div><div class="tender-date-val">${pubD}</div></div>
            <div><div class="tender-date-label">Обновлено</div><div class="tender-date-val">${pubD}</div></div>
          </div>
          <div>
            <div class="tender-date-label">Окончание подачи заявок</div>
            <div class="tender-date-val">${endD}</div>
          </div>
        </div>
      </div>

      <div class="tender-detail-section">
        <h3>Общая информация о закупке</h3>
        <div class="tender-detail-row"><div class="tender-detail-label">Способ определения поставщика:</div><div class="tender-detail-value">${ten.law}</div></div>
        <div class="tender-detail-row"><div class="tender-detail-label">Заказчик:</div><div class="tender-detail-value">${ten.customer}</div></div>
        <div class="tender-detail-row"><div class="tender-detail-label">Наименование объекта закупки:</div><div class="tender-detail-value">${ten.object}</div></div>
      </div>

      <div class="tender-detail-section">
        <h3>Преимущества, требования к участникам</h3>
        <div class="tender-detail-row"><div class="tender-detail-label">Требования к участникам:</div><div class="tender-detail-value">${ten.requirements || 'Не установлены'}</div></div>
      </div>

      <div class="tender-detail-section" style="margin-bottom: 0;">
        <h3>Контактная информация</h3>
        <div class="tender-detail-row"><div class="tender-detail-label">Ответственное должностное лицо:</div><div class="tender-detail-value">${ten.contact || 'Не указано'}</div></div>
        <div class="tender-detail-row"><div class="tender-detail-label">Место нахождения:</div><div class="tender-detail-value">603092, г. Южный, ул. Карла Маркса, д. 2</div></div>
      </div>
    </div>

    <div style="margin-top: 30px; border-top: 1px solid var(--border-color); padding-top: 20px; display: flex; gap: 15px;">
      <button class="auth-btn" onclick="downloadTenderJpg('${ten.number}')" style="background: var(--accent-blue);">Скачать в JPG</button>
    </div>
  `;

  navigate('tender-view');
};

window.downloadTenderJpg = function(tenderNumber) {
  const element = document.getElementById('tenderCaptureArea');
  if (!element) return;

  const originalBoxShadow = element.style.boxShadow;
  element.style.boxShadow = 'none';

  html2canvas(element, { scale: 2, useCORS: true, backgroundColor: '#ffffff' }).then(canvas => {
    const link = document.createElement('a');
    link.download = `Закупка_${tenderNumber}.jpg`;
    link.href = canvas.toDataURL('image/jpeg', 0.95);
    link.click();
    element.style.boxShadow = originalBoxShadow;
  }).catch(err => {
    alert('Ошибка при создании картинки: ' + err.message);
    element.style.boxShadow = originalBoxShadow;
  });
};

onValue(ref(db, 'tenders'), (snapshot) => {
  const container = document.getElementById('tendersContainer');
  if (!container) return;
  container.innerHTML = '';

  const btnCreate = document.getElementById('btnCreateTender');
  if (btnCreate) btnCreate.style.display = canCreateTender() ? 'block' : 'none';

  if (snapshot.exists()) {
    const tenders = Object.entries(snapshot.val()).sort((a, b) => b[1].createdAt - a[1].createdAt);

    tenders.forEach(([id, ten]) => {
      const pubD = ten.pubDate ? new Date(ten.pubDate).toLocaleDateString('ru-RU') : '—';
      const endD = ten.endDate ? new Date(ten.endDate).toLocaleDateString('ru-RU') : '—';
      const formattedPrice = ten.price.toLocaleString('ru-RU', { minimumFractionDigits: 2 });
      const canEditStatus = canManageTenderStatus();
      const statusOptions = tenderStatuses.map(status => '<option value="' + status + '" ' + (ten.status === status ? 'selected' : '') + '>' + status + '</option>').join('');
      const statusControl = '<select class="tender-status-editor" aria-label="Изменить статус закупки" onchange="changeTenderStatus(&quot;' + id + '&quot;, this.value)" style="display:' + (canEditStatus ? 'block' : 'none') + '; margin-top:8px; max-width:220px; padding:7px; border:1px solid var(--border-color); border-radius:6px;">' + statusOptions + (!tenderStatuses.includes(ten.status) ? '<option value="' + ten.status + '" selected>' + ten.status + '</option>' : '') + '</select>';

      container.innerHTML += `
        <div class="tender-card">
          <div class="tender-card-left">
            <div class="tender-law">${ten.law}</div>
            <div>
              <span class="tender-number">${ten.number}</span>
              <span class="tender-status" style="color: ${ten.status === 'Завершена' ? 'var(--danger)' : 'var(--success)'};">${ten.status}</span>
              ${statusControl}
            </div>
            <div class="tender-obj-title">Объект закупки</div>
            <div class="tender-obj-text">${ten.object}</div>
            <div class="tender-obj-title">Заказчик</div>
            <div class="tender-customer">${ten.customer}</div>
          </div>
          <div class="tender-card-right">
            <div class="tender-price-label">Начальная цена</div>
            <div class="tender-price">${formattedPrice} ₽</div>
            <div class="tender-dates">
              <div><div class="tender-date-label">Размещено</div><div class="tender-date-val">${pubD}</div></div>
              <div><div class="tender-date-label">Обновлено</div><div class="tender-date-val">${pubD}</div></div>
            </div>
            <div>
              <div class="tender-date-label">Окончание подачи заявок</div>
              <div class="tender-date-val">${endD}</div>
            </div>
            <div style="margin-top: 20px;">
              <button class="tender-action-btn" onclick="viewTender('${id}')">
                <svg width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="M16 8s-3-5.5-8-5.5S0 8 0 8s3 5.5 8 5.5S16 8 16 8zM1.173 8a10.01 10.01 0 0 1 6.827-4.5C11.923 4.6 14.39 7.3 14.827 8c-.437.7-2.904 3.4-6.827 4.5A10.01 10.01 0 0 1 1.173 8z"/><path d="M8 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"/></svg>
                Подробнее
              </button>
            </div>
          </div>
        </div>
      `;
    });
  } else {
    container.innerHTML = '<p style="color: var(--text-gray);">Активных закупок нет.</p>';
  }
});
