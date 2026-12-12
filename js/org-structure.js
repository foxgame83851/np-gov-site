import { db, ref, update } from './firebase-config.js';
import { DEFAULT_ORG } from './constants.js';
import { escapeHtml } from './utils.js';

window.renderOrgStructure = function() {
  const gov = orgStructureData.governor || DEFAULT_ORG.governor;
  const depK = orgStructureData.deputy_kolesnikov || DEFAULT_ORG.deputy_kolesnikov;
  const depP = orgStructureData.deputy_pokrovsky || DEFAULT_ORG.deputy_pokrovsky;

  if(document.getElementById('homeGovInitials')) document.getElementById('homeGovInitials').textContent = gov.initials;
  if(document.getElementById('homeGovName')) document.getElementById('homeGovName').textContent = gov.name;
  if(document.getElementById('homeGovPosition')) document.getElementById('homeGovPosition').textContent = gov.position;

  if(document.getElementById('govInitialsPage')) document.getElementById('govInitialsPage').textContent = gov.initials;
  if(document.getElementById('govNamePage')) document.getElementById('govNamePage').textContent = gov.name;
  if(document.getElementById('govPositionPage')) document.getElementById('govPositionPage').textContent = gov.position;
  if(document.getElementById('govBioPage')) document.getElementById('govBioPage').textContent = gov.bio;
  if(document.getElementById('govAwardsPage')) {
    document.getElementById('govAwardsPage').innerHTML = (gov.awards || '').split('\n').filter(a => a.trim()).map(a => `<li>${escapeHtml(a)}</li>`).join('');
  }

  if(document.getElementById('govInitialsGov')) document.getElementById('govInitialsGov').textContent = gov.initials;
  if(document.getElementById('govNameGov')) document.getElementById('govNameGov').textContent = gov.name;
  if(document.getElementById('govPositionGov')) document.getElementById('govPositionGov').textContent = gov.position;

  if(document.getElementById('depKInitialsGov')) document.getElementById('depKInitialsGov').textContent = depK.initials;
  if(document.getElementById('depKNameGov')) document.getElementById('depKNameGov').textContent = depK.name;

  if(document.getElementById('depPInitialsGov')) document.getElementById('depPInitialsGov').textContent = depP.initials;
  if(document.getElementById('depPNameGov')) document.getElementById('depPNameGov').textContent = depP.name;

  if(document.getElementById('depKInitialsPage')) document.getElementById('depKInitialsPage').textContent = depK.initials;
  if(document.getElementById('depKNamePage')) document.getElementById('depKNamePage').textContent = depK.name;
  if(document.getElementById('depKPositionPage')) document.getElementById('depKPositionPage').textContent = depK.position;
  if(document.getElementById('depKBioPage')) document.getElementById('depKBioPage').textContent = depK.bio;
  if(document.getElementById('depKAwardsPage')) {
    document.getElementById('depKAwardsPage').innerHTML = (depK.awards || '').split('\n').filter(a => a.trim()).map(a => `<li>${escapeHtml(a)}</li>`).join('');
  }

  if(document.getElementById('depPInitialsPage')) document.getElementById('depPInitialsPage').textContent = depP.initials;
  if(document.getElementById('depPNamePage')) document.getElementById('depPNamePage').textContent = depP.name;
  if(document.getElementById('depPPositionPage')) document.getElementById('depPPositionPage').textContent = depP.position;
  if(document.getElementById('depPBioPage')) document.getElementById('depPBioPage').textContent = depP.bio;
  if(document.getElementById('depPAwardsPage')) {
    document.getElementById('depPAwardsPage').innerHTML = (depP.awards || '').split('\n').filter(a => a.trim()).map(a => `<li>${escapeHtml(a)}</li>`).join('');
  }

  const container = document.getElementById('governmentMinistersContainer');
  if (container) {
    container.innerHTML = '';
    const mins = ['min_internal', 'min_finance', 'min_construction', 'min_culture'];
    mins.forEach(key => {
      const min = orgStructureData[key] || DEFAULT_ORG[key];
      if (min) {
        container.innerHTML += `
          <div class="staff-card" onclick="openMinistryPage('${key}')">
            <div class="staff-avatar">${min.initials}</div>
            <div class="staff-info">
              <span class="staff-role">${min.position}</span>
              <span class="staff-name">${min.name}</span>
            </div>
          </div>
        `;
      }
    });
  }
};

window.openMinistryPage = function(key) {
  const data = orgStructureData[key] || DEFAULT_ORG[key];
  if (!data) return;

  document.getElementById('dynMinInitials').textContent = data.initials || 'МН';
  document.getElementById('dynMinName').textContent = data.name;
  document.getElementById('dynMinTitle').textContent = data.position;
  document.getElementById('dynMinBio').textContent = data.bio;
  document.getElementById('dynMinDesc').textContent = data.desc;
  document.getElementById('dynMinAddress').textContent = data.address;

  const awardsList = document.getElementById('dynMinAwards');
  awardsList.innerHTML = '';
  if (data.awards) {
    data.awards.split('\n').filter(a => a.trim()).forEach(a => {
      awardsList.innerHTML += `<li>${escapeHtml(a)}</li>`;
    });
  }

  navigate('ministry');
};

window.loadAdminOrgForm = function() {
  const key = document.getElementById('adminOrgSelect').value;
  const data = orgStructureData[key] || DEFAULT_ORG[key];
  if (!data) return;

  document.getElementById('adminOrgName').value = data.name || '';
  document.getElementById('adminOrgPosition').value = data.position || '';
  document.getElementById('adminOrgInitials').value = data.initials || '';
  document.getElementById('adminOrgBio').value = data.bio || '';
  document.getElementById('adminOrgAwards').value = data.awards || '';

  const isMinistry = key.startsWith('min_');
  document.getElementById('adminOrgDescGroup').style.display = isMinistry ? 'block' : 'none';
  document.getElementById('adminOrgAddressGroup').style.display = isMinistry ? 'block' : 'none';

  document.getElementById('adminOrgDesc').value = data.desc || '';
  document.getElementById('adminOrgAddress').value = data.address || '';
};

window.saveAdminOrg = async function() {
  const key = document.getElementById('adminOrgSelect').value;
  const isMinistry = key.startsWith('min_');

  const data = {
    name: document.getElementById('adminOrgName').value.trim(),
    position: document.getElementById('adminOrgPosition').value.trim(),
    initials: document.getElementById('adminOrgInitials').value.trim().toUpperCase(),
    bio: document.getElementById('adminOrgBio').value.trim(),
    awards: document.getElementById('adminOrgAwards').value.trim(),
    desc: isMinistry ? document.getElementById('adminOrgDesc').value.trim() : '',
    address: isMinistry ? document.getElementById('adminOrgAddress').value.trim() : ''
  };

  try {
    await update(ref(db, 'org_structure/' + key), data);
    alert('Изменения сохранены!');
  } catch (e) {
    alert('Ошибка при сохранении: ' + e.message);
  }
};
