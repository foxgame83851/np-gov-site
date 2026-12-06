// legislature.js

export function renderLegislature() {
  const container = document.getElementById('page-legislature');
  if (!container) return;

  // Если уже отрисовано, просто обновляем или ничего не делаем
  if (container.dataset.rendered === 'true') return;

  // Каркас страницы
  container.innerHTML = `
    <h2 class="section-title">Законодательное Собрание Нижегородской области</h2>
    
    <div class="card" style="border-top-color: var(--primary-blue); padding: 20px;">
      <div class="tabs" style="margin-bottom: 25px; flex-wrap: wrap;">
        <button class="tab-btn active" id="tabLegisChairman" onclick="window.switchLegisTab('chairman')">Председатель</button>
        <button class="tab-btn" id="tabLegisDeputies" onclick="window.switchLegisTab('deputies')">Депутаты</button>
        <button class="tab-btn" id="tabLegisCommittees" onclick="window.switchLegisTab('committees')">Комитеты</button>
        <button class="tab-btn" id="tabLegisSessions" onclick="window.switchLegisTab('sessions')">Заседания</button>
      </div>

      <!-- Секция 1: Председатель -->
      <div id="legisSection-chairman" class="legis-section">
        <div class="governor-block" style="border-left-color: #0d47a1; margin-bottom: 20px;">
          <div class="avatar-circle" style="background: #e3f2fd; color: #0d47a1; border-color: #90caf9;">ИО</div>
          <div class="governor-info">
            <h2>Иванов Иван Иванович</h2>
            <p>Председатель Законодательного Собрания Нижегородской области</p>
          </div>
        </div>
        <div class="grid-3">
          <div class="card" style="grid-column: 1 / -1;">
            <h3>Биография</h3>
            <p>Здесь будет размещена подробная биография председателя.</p>
          </div>
          <div class="card" style="grid-column: 1 / -1;">
            <h3>Ведомственные награды</h3>
            <ul class="awards-list">
              <li>Орден «За заслуги перед Отечеством»</li>
              <li>Почетная грамота Государственной Думы</li>
            </ul>
          </div>
        </div>
      </div>

      <!-- Секция 2: Депутаты -->
      <div id="legisSection-deputies" class="legis-section" style="display: none;">
        <p style="color: var(--text-gray); margin-bottom: 20px;">Список депутатов Законодательного Собрания.</p>
        <div class="staff-grid" id="legisDeputiesContainer">
          <!-- Сюда можно рендерить карточки депутатов из Firebase -->
          <div class="staff-card">
            <div class="staff-avatar">ПП</div>
            <div class="staff-info">
              <span class="staff-role">Депутат по округу №1</span>
              <span class="staff-name">Петров Петр Петрович</span>
            </div>
          </div>
          <div class="staff-card">
            <div class="staff-avatar">СС</div>
            <div class="staff-info">
              <span class="staff-role">Депутат по округу №2</span>
              <span class="staff-name">Сидоров Сидор Сидорович</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Секция 3: Комитеты -->
      <div id="legisSection-committees" class="legis-section" style="display: none;">
        <p style="color: var(--text-gray); margin-bottom: 20px;">Список комитетов и их состав.</p>
        <div class="structure-list">
          <h3>Комитет по бюджету и налогам</h3>
          <ul class="deputy-list">
            <li><span>■</span> Иванов И.И. (Председатель)</li>
            <li><span>■</span> Петров П.П. (Заместитель)</li>
          </ul>
        </div>
      </div>

      <!-- Секция 4: Заседания -->
      <div id="legisSection-sessions" class="legis-section" style="display: none;">
        <p style="color: var(--text-gray); margin-bottom: 20px;">График ближайших заседаний.</p>
        <div class="admin-table-wrapper">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Дата</th>
                <th>Тема заседания</th>
                <th>Статус</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>25.10.2026</td>
                <td>Об утверждении областного бюджета</td>
                <td><span style="color:var(--success); font-weight:bold;">Запланировано</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

    </div>
  `;

  container.dataset.rendered = 'true';
}

// Функция для переключения вкладок внутри модуля
window.switchLegisTab = function(tab) {
  // Скрываем все секции
  document.querySelectorAll('.legis-section').forEach(el => el.style.display = 'none');
  
  // Убираем активный класс со всех кнопок
  document.querySelectorAll('#page-legislature .tab-btn').forEach(el => el.classList.remove('active'));

  // Показываем нужную секцию и активируем кнопку
  const section = document.getElementById(`legisSection-${tab}`);
  const button = document.getElementById(`tabLegis${tab.charAt(0).toUpperCase() + tab.slice(1)}`);
  
  if (section) section.style.display = 'block';
  if (button) button.classList.add('active');
};
