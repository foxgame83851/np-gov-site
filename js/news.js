import { db, ref, set, push, remove, onValue } from './firebase-config.js';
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

window.deleteNews = async function(id) {
  if (!confirm('Удалить новость?')) return;
  try { await remove(ref(db, 'news/' + id)); } catch (e) { alert(e.message); }
};

onValue(ref(db, 'news'), (snapshot) => {
  const container = document.getElementById('newsContainer');
  if (!container) return;
  container.innerHTML = '';

  if (snapshot.exists()) {
    globalNewsData = snapshot.val();
    const entries = Object.entries(globalNewsData).sort((a, b) => b[1].date - a[1].date);

    entries.forEach(([id, news]) => {
      const dateStr = new Date(news.date).toLocaleDateString('ru-RU');
      const canDelete = currentUser && (currentUser.role === 'admin' || currentUser.uid === news.authorUid);
      container.innerHTML += `
        <article class="news-card">
          <div class="news-body">
            <div class="news-header">
              <div class="news-date">${dateStr}</div>
              ${canDelete ? `<button class="btn-delete-news" onclick="deleteNews('${id}')">Удалить</button>` : ''}
            </div>
            <h3>${escapeHtml(news.title)}</h3>
            <p>${escapeHtml(news.text).replace(/\n/g, '<br>')}</p>
            <div class="news-author">Автор: ${escapeHtml(news.author)}</div>
          </div>
        </article>
      `;
    });
  } else {
    container.innerHTML = '<p style="color: var(--text-gray);">Новостей пока нет.</p>';
  }
});
