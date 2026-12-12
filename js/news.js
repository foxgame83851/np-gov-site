import { db, ref, set, push, update, remove, onValue } from './firebase-config.js';
import { escapeHtml, canPublishNews } from './utils.js';

window.updateNewsCreatorVisibility = function() {
  const creator = document.getElementById('newsCreator');
  if (!creator) return;
  creator.style.display = (currentUser && canPublishNews(currentUser)) ? 'block' : 'none';
};

window.publishNews = async function() {
  if (!currentUser || !canPublishNews(currentUser)) {
    alert('У вас нет прав на публикацию новостей.');
    return;
  }
  const title = document.getElementById('newsTitle').value.trim();
  const text  = document.getElementById('newsText').value.trim();
  if (!title || !text) { alert('Заполните заголовок и текст новости.'); return; }

  try {
    await set(push(ref(db, 'news')), {
      title, text,
      date: Date.now(),
      author: currentUser.name,
      authorUid: currentUser.uid
    });
    document.getElementById('newsTitle').value = '';
    document.getElementById('newsText').value = '';
    alert('Новость опубликована!');
  } catch (e) { alert('Ошибка: ' + e.message); }
};

window.editNews = async function(id) {
  const news = globalNewsData && globalNewsData[id];
  if (!news || !currentUser || !(currentUser.role === 'admin' || currentUser.uid === news.authorUid)) {
    alert('Редактировать эту новость может только её автор или администратор.');
    return;
  }
  const title = prompt('Изменить заголовок новости:', news.title || '');
  if (title === null) return;
  const text = prompt('Изменить текст новости:', news.text || '');
  if (text === null) return;
  if (!title.trim() || !text.trim()) { alert('Заголовок и текст не должны быть пустыми.'); return; }
  try {
    await update(ref(db, 'news/' + id), { title: title.trim(), text: text.trim(), editedAt: Date.now(), editedBy: currentUser.uid });
  } catch (e) { alert('Не удалось сохранить изменения: ' + e.message); }
};

window.deleteNews = async function(id) {
  const news = globalNewsData && globalNewsData[id];
  if (!news || !currentUser || !(currentUser.role === 'admin' || currentUser.uid === news.authorUid)) { alert('Удалить эту новость может только её автор или администратор.'); return; }
  if (!confirm('Удалить новость?')) return;
  try { await remove(ref(db, 'news/' + id)); } catch (e) { alert(e.message); }
};

function renderNewsList() {
  const container = document.getElementById('newsContainer');
  if (!container) return;
  container.innerHTML = '';
  if (globalNewsData && Object.keys(globalNewsData).length) {
    const entries = Object.entries(globalNewsData).sort((a, b) => b[1].date - a[1].date);
    entries.forEach(([id, news]) => {
      const dateStr = new Date(news.date).toLocaleDateString('ru-RU');
      const canManage = currentUser && (currentUser.role === 'admin' || currentUser.uid === news.authorUid);
      container.innerHTML += `
        <article class="news-card"><div class="news-body">
          <div class="news-header"><div class="news-date">${dateStr}</div>
            ${canManage ? `<div style="display:flex; gap:8px;"><button class="btn-view" onclick="editNews('${id}')">Редактировать</button><button class="btn-delete-news" onclick="deleteNews('${id}')">Удалить</button></div>` : ''}
          </div>
          <h3>${escapeHtml(news.title)}</h3><p>${escapeHtml(news.text).replace(/\\n/g, '<br>')}</p>
          <div class="news-author">Автор: ${escapeHtml(news.author)}</div>
          ${news.editedAt ? '<div style="font-size:11px;color:var(--text-gray);margin-top:5px;">Изменено: ' + new Date(news.editedAt).toLocaleString('ru-RU') + '</div>' : ''}
        </div></article>`;
    });
  } else {
    container.innerHTML = '<p style="color: var(--text-gray);">Новостей пока нет.</p>';
  }
}
window.refreshNewsList = renderNewsList;
onValue(ref(db, 'news'), snapshot => {
  globalNewsData = snapshot.exists() ? snapshot.val() : {};
  renderNewsList();
});
