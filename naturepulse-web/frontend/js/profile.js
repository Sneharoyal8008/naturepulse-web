/* NaturePulse — profile management */
(async function init() {
  if (!await mountShell({ title: 'Profile', subtitle: 'Your details, alert preferences and password', active: 'profile.html' })) return;
  try { fill(await API.profile()); } catch (e) { UI.toast(e.message, true); }
  setMode('view');

  document.getElementById('editProfileBtn').addEventListener('click', () => setMode('edit-profile'));
  document.getElementById('editPasswordBtn').addEventListener('click', () => setMode('edit-password'));
  document.getElementById('cancelProfileBtn').addEventListener('click', () => setMode('view'));
  document.getElementById('cancelPasswordBtn').addEventListener('click', () => setMode('view'));

  document.getElementById('avatarUrl').addEventListener('input', e => {
    if (e.target.value) document.getElementById('avatar').src = UI.assetUrl(e.target.value);
  });
  document.getElementById('avatarFile').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const { path } = await API.uploadImage(file);
      document.getElementById('avatarUrl').value = path;
      document.getElementById('avatar').src = UI.assetUrl(path);
      UI.toast('Photo uploaded — remember to save');
    } catch (err) { UI.toast(err.message, true); }
  });

  document.getElementById('profileForm').addEventListener('submit', async e => {
    e.preventDefault();
    const box = document.getElementById('alert');
    box.classList.add('hidden');
    const payload = {
      name: val('name'), phone: val('phone'), city: val('city'), region: val('region'),
      bio: val('bio'), avatar_url: val('avatarUrl'),
      radius_km: Number(val('radius') || 25),
      notify_nearby: document.getElementById('notifyNearby').checked,
      notify_status: document.getElementById('notifyStatus').checked,
    };
    if (payload.name.length < 2) { box.textContent = 'Please enter your full name.'; box.classList.remove('hidden'); return; }
    try { fill(await API.updateProfile(payload)); UI.toast('Profile updated'); setMode('view'); }
    catch (err) { box.textContent = err.message; box.classList.remove('hidden'); }
  });

  document.getElementById('passwordForm').addEventListener('submit', async e => {
    e.preventDefault();
    const box = document.getElementById('pwAlert');
    box.classList.add('hidden');
    const current_password = val('currentPassword'), new_password = val('newPassword');
    if (new_password.length < 6) { box.textContent = 'New password must be at least 6 characters.'; box.classList.remove('hidden'); return; }
    try {
      await API.changePassword({ current_password, new_password });
      e.target.reset(); UI.toast('Password updated'); setMode('view');
    } catch (err) { box.textContent = err.message; box.classList.remove('hidden'); }
  });
})();

const val = id => document.getElementById(id).value.trim();

function fill(p) {
  Store.user = p;
  const avatar = UI.assetUrl(p.avatar_url || 'https://i.pravatar.cc/150?img=12');
  const heroAvatar = document.getElementById('heroAvatar');
  const editAvatar = document.getElementById('avatar');
  if (heroAvatar) heroAvatar.src = avatar;
  if (editAvatar) editAvatar.src = avatar;
  document.getElementById('profileName').textContent = p.name || 'Citizen';
  document.getElementById('profileEmail').textContent = p.email || '';
  document.getElementById('profileRole').textContent = UI.statusLabel(p.role || 'citizen');
  document.getElementById('profileJoined').textContent = UI.dateOf(p.joined_at);
  document.getElementById('profileReports').textContent = `${p.reports_count ?? 0} report${(p.reports_count ?? 0) === 1 ? '' : 's'}`;
  document.getElementById('profileLocation').textContent = [p.city, p.region].filter(Boolean).join(', ') || 'Not set';
  document.getElementById('profileBio').textContent = p.bio || 'Add a short bio so neighbours know who is reporting nearby incidents.';

  document.getElementById('name').value = p.name || '';
  document.getElementById('email').value = p.email || '';
  document.getElementById('phone').value = p.phone || '';
  document.getElementById('city').value = p.city || '';
  document.getElementById('region').value = p.region || '';
  document.getElementById('bio').value = p.bio || '';
  document.getElementById('radius').value = p.radius_km || 25;
  document.getElementById('avatarUrl').value = p.avatar_url || '';
  if (p.avatar_url && editAvatar) editAvatar.src = UI.assetUrl(p.avatar_url);
  document.getElementById('notifyNearby').checked = !!p.notify_nearby;
  document.getElementById('notifyStatus').checked = !!p.notify_status;
  document.getElementById('joined').textContent = UI.dateOf(p.joined_at);
  document.getElementById('role').textContent = UI.statusLabel(p.role || 'citizen');
  document.getElementById('reportsCount').textContent = p.reports_count ?? 0;
}

function setMode(mode) {
  const view = document.getElementById('profileViewCard');
  const profile = document.getElementById('profileEditCard');
  const password = document.getElementById('passwordEditCard');
  view.classList.toggle('hidden', mode !== 'view');
  profile.classList.toggle('hidden', mode !== 'edit-profile');
  password.classList.toggle('hidden', mode !== 'edit-password');
}
