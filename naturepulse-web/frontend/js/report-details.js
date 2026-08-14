/* NaturePulse — single report view, reactions, comments and owner replies */
const STATUS_LIST = ['open', 'pending', 'under_review', 'resolved', 'closed'];
let me;

(async function init() {
  me = await mountShell({ title: 'Report details', subtitle: 'Full incident record and status timeline', active: '' });
  if (!me) return;
  const id = Number(new URLSearchParams(location.search).get('id'));
  if (!id) {
    document.getElementById('detail').innerHTML = UI.empty('No report selected');
    return;
  }
  render(id);
})();

function formatFeedbackList(items, isOwner) {
  if (!items?.length) return '<div class="empty-state">No feedback yet.</div>';

  const reactions = items.filter(item => item.kind === 'reaction');
  const comments = items.filter(item => item.kind === 'comment');
  const repliesByParent = items.filter(item => item.kind === 'reply').reduce((acc, item) => {
    (acc[item.parent_id] ||= []).push(item);
    return acc;
  }, {});

  const correctCount = reactions.filter(item => item.reaction !== 'incorrect').length;
  const incorrectCount = reactions.filter(item => item.reaction === 'incorrect').length;
  const reactionSummary = isOwner
    ? `
      <div class="feedback-summary-owner">
        <div class="feedback-summary-line">
          <span class="badge badge-success">${reactions.length} user${reactions.length === 1 ? '' : 's'} reacted</span>
          <span class="badge badge-success">${correctCount} confirmed</span>
          <span class="badge badge-danger">${incorrectCount} not correct</span>
        </div>
        ${reactions.length
          ? `<div class="feedback-reaction-list">${reactions.map(item => `
              <span class="chip ghost">${UI.esc(item.user_name || 'Citizen')} · ${UI.esc(item.reaction === 'incorrect' ? 'not correct' : 'confirm')}</span>
            `).join('')}</div>`
          : '<div class="faint">No reactions yet.</div>'}
      </div>
    `
    : `
      <div class="feedback-summary-user">
        <span class="badge badge-success">${correctCount} confirmed</span>
        <span class="badge badge-danger">${incorrectCount} not correct</span>
        <span class="faint">These counts help you gauge whether the report is supported or disputed.</span>
      </div>
    `;

  const commentThreads = comments.length
    ? comments.map(comment => `
      <div class="feedback-thread" data-feedback-id="${UI.esc(comment.id)}">
        <div class="feedback-item">
          <div class="feedback-head">
            <strong>${UI.esc(comment.user_name || 'Citizen')}</strong>
            <span class="faint">${UI.esc(UI.timeAgo(comment.created_at))}</span>
          </div>
          <p>${UI.esc(comment.message || '')}</p>
          ${isOwner ? `<div class="inline"><button type="button" class="btn ghost sm js-reply-trigger" data-parent-id="${UI.esc(comment.id)}">Reply</button></div>` : ''}
        </div>
        ${(repliesByParent[comment.id] || []).map(reply => `
          <div class="feedback-item feedback-reply">
            <div class="feedback-head">
              <strong>${UI.esc(reply.user_name || 'Owner')}</strong>
              <span class="faint">${UI.esc(UI.timeAgo(reply.created_at))}</span>
            </div>
            <p>${UI.esc(reply.message || '')}</p>
          </div>
        `).join('')}
      </div>
    `).join('')
    : '<div class="empty-state">No comments yet.</div>';

  return `
    <div class="feedback-summary">
      ${reactionSummary}
      <div class="feedback-summary-counts">
        <span class="badge badge-neutral">${comments.length} comments</span>
        <span class="badge badge-neutral">${items.filter(item => item.kind === 'reply').length} replies</span>
      </div>
    </div>
    <div class="feedback-comment-list">${commentThreads}</div>
  `;
}

async function render(id) {
  const host = document.getElementById('detail');
  let r;
  try {
    r = await API.report(id);
  } catch (e) {
    host.innerHTML = UI.empty(e.message);
    return;
  }

  const isOwner = r.reporter_id === me.id;
  const location = NPMap.getStoredLocation();
  const distanceKm = location ? NPMap.distanceKm(location.lat, location.lng, r.latitude, r.longitude) : r.distance_km;
  const feedback = Array.isArray(r.feedback) ? r.feedback : [];
  const correctCount = r.feedback_summary?.correct_count ?? 0;
  const incorrectCount = r.feedback_summary?.incorrect_count ?? 0;
  const reactionCount = feedback.filter(item => item.kind === 'reaction').length;

  host.innerHTML = `
    <div class="split">
      <section class="grid">
        <div class="image-frame detail-hero-frame">
          <img class="detail-hero" src="${UI.esc(UI.assetUrl(r.image_path || UI.fallbackImage(r.type)))}" alt="${UI.esc(r.title)}">
        </div>
        <div class="card pad">
          <div class="meta-line">
            ${UI.chip('type', r.type)} ${UI.chip('st', r.status)} ${UI.chip('sev', r.severity)}
            ${r.category ? `<span class="chip ghost">${UI.esc(r.category)}</span>` : ''}
          </div>
          <h1 style="margin-top:10px">${UI.esc(r.title)}</h1>
          <p class="muted">${UI.esc(r.description)}</p>
          <div class="meta-line">${(r.tags || []).map(t => `<span class="chip ghost">#${UI.esc(t)}</span>`).join(' ')}</div>
          <hr style="border:0;border-top:1px solid var(--line);margin:14px 0">
          <div class="faint">📍 <strong>${UI.esc(r.location_name || 'Unnamed location')}</strong></div>
          ${distanceKm !== null && distanceKm !== undefined ? UI.distanceBlock(distanceKm, 'Distance from you') : ''}
          <div class="faint">🧭 ${r.latitude.toFixed(5)}, ${r.longitude.toFixed(5)}</div>
          <div class="faint">🕒 Reported ${UI.esc(UI.dateOf(r.created_at))} (${UI.esc(UI.timeAgo(r.created_at))})</div>
          <div class="faint">🔄 Last updated ${UI.esc(UI.timeAgo(r.updated_at))}</div>
          <div class="faint">👤 ${UI.esc(r.reporter_name || 'Citizen')}</div>
          <div class="meta-line" style="margin-top:8px">
            <span class="badge badge-success">${correctCount} confirmed</span>
            <span class="badge badge-danger">${incorrectCount} not correct</span>
            ${isOwner ? `<span class="badge badge-neutral">${reactionCount} user${reactionCount === 1 ? '' : 's'} reacted</span>` : ''}
          </div>
          <div class="inline" style="margin-top:14px">
            <a class="btn ghost sm" href="dashboard.html">Back to map</a>
          </div>
        </div>
        <div class="card"><div class="card-head"><h3>Status timeline</h3></div>
          <div class="card-body timeline">
            ${(r.history || []).map(h => `<div class="timeline-item"><span class="bullet"></span><div>
              <div><strong>${UI.esc(UI.statusLabel(h.new_status))}</strong>
                ${h.old_status ? `<span class="faint">from ${UI.esc(UI.statusLabel(h.old_status))}</span>` : ''}</div>
              <div class="faint">${UI.esc(h.actor_name || 'System')} · ${UI.esc(UI.timeAgo(h.created_at))}</div>
              ${h.note ? `<div class="muted">${UI.esc(h.note)}</div>` : ''}
            </div></div>`).join('') || '<p class="faint">No status changes yet.</p>'}
          </div>
        </div>
        <div class="card"><div class="card-head"><h3>Community feedback</h3></div>
          <div class="card-body feedback-stack">
            <div class="faint">Other users can confirm the report, mark it as not correct, and add comments. The owner can reply to comments.</div>
            ${isOwner ? '' : `
              <div class="feedback-actions feedback-actions-grid" style="margin-top:12px">
                <button class="btn btn-primary" id="confirmBtn" type="button">Confirm report</button>
                <button class="btn btn-secondary" id="incorrectBtn" type="button">Not correct</button>
              </div>
              <div class="field" style="margin-top:12px">
                <label for="feedbackText">Add comment</label>
                <textarea id="feedbackText" rows="3" maxlength="500" placeholder="Share extra details or a correction"></textarea>
              </div>
              <button class="btn sm" id="commentBtn" type="button">Post comment</button>
            `}
            ${isOwner ? `
              <div class="field" style="margin-top:12px">
                <label for="replyText">Owner reply</label>
                <textarea id="replyText" rows="3" maxlength="500" placeholder="Select Reply under a comment, then post your response here."></textarea>
              </div>
              <button class="btn sm" id="replyBtn" type="button">Post reply</button>
              <div class="faint" id="replyHint" style="margin-top:8px">Pick a comment to reply to.</div>
            ` : ''}
            <div id="feedbackList" class="feedback-list" style="margin-top:16px">${formatFeedbackList(feedback, isOwner)}</div>
          </div>
        </div>
      </section>

      <aside class="grid">
        <div class="card map-wrap"><div id="map" class="map-canvas" style="height:280px"></div></div>
        ${isOwner ? `<div class="card pad">
          <h3>Take action</h3>
          <div class="field"><label for="statusSel">Update status</label>
            <select id="statusSel">${STATUS_LIST.map(s => `<option value="${s}" ${s === r.status ? 'selected' : ''}>${UI.statusLabel(s)}</option>`).join('')}</select></div>
          <div class="field"><label for="note">Note (optional)</label><input id="note" type="text" maxlength="255" placeholder="Action taken, team notified…"></div>
          <button class="btn block" id="saveStatus">Save status</button>
        </div>
        <div class="card pad">
          <h3>Edit report</h3>
          <div class="field"><label for="eTitle">Title</label><input id="eTitle" value="${UI.esc(r.title)}"></div>
          <div class="field"><label for="eDesc">Description</label><textarea id="eDesc">${UI.esc(r.description)}</textarea></div>
          <div class="field"><label for="eSev">Severity</label>
            <select id="eSev">${['low', 'medium', 'high', 'critical'].map(s => `<option ${s === r.severity ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
          <button class="btn ghost block" id="saveEdit">Save changes</button>
        </div>` : ''}
      </aside>
    </div>`;

  const map = NPMap.create('map', [r.latitude, r.longitude], 15);
  L.marker([r.latitude, r.longitude], { icon: NPMap.icon(r.type) }).addTo(map).bindPopup(UI.esc(r.title));
  if (location) NPMap.showUserLocation(map, [location.lat, location.lng]);

  document.getElementById('confirmBtn')?.addEventListener('click', async () => {
    try {
      await API.reportFeedback(r.id, 'reaction', 'correct');
      UI.toast('Confirmation recorded');
      render(r.id);
    } catch (e) {
      UI.toast(e.message, true);
    }
  });

  document.getElementById('incorrectBtn')?.addEventListener('click', async () => {
    try {
      await API.reportFeedback(r.id, 'reaction', 'incorrect');
      UI.toast('Marked as not correct');
      render(r.id);
    } catch (e) {
      UI.toast(e.message, true);
    }
  });

  document.getElementById('commentBtn')?.addEventListener('click', async () => {
    const feedbackText = document.getElementById('feedbackText');
    const message = (feedbackText?.value || '').trim();
    if (!message) return UI.toast('Please write a comment first', true);
    try {
      await API.reportFeedback(r.id, 'comment', message);
      if (feedbackText) feedbackText.value = '';
      UI.toast('Comment saved');
      render(r.id);
    } catch (e) {
      UI.toast(e.message, true);
    }
  });

  const replyState = { parentId: null };
  const replyHint = document.getElementById('replyHint');
  const replyText = document.getElementById('replyText');
  document.querySelectorAll('.js-reply-trigger').forEach(button => {
    button.addEventListener('click', () => {
      replyState.parentId = button.dataset.parentId || null;
      if (replyHint) replyHint.textContent = replyState.parentId ? 'Replying to comment ' + replyState.parentId : 'Pick a comment to reply to.';
      replyText?.focus();
    });
  });

  document.getElementById('replyBtn')?.addEventListener('click', async () => {
    const message = (replyText?.value || '').trim();
    if (!replyState.parentId) return UI.toast('Choose a comment to reply to first', true);
    if (!message) return UI.toast('Please write a reply first', true);
    try {
      await API.reportFeedback(r.id, 'reply', message, { parent_id: replyState.parentId });
      if (replyText) replyText.value = '';
      replyState.parentId = null;
      if (replyHint) replyHint.textContent = 'Pick a comment to reply to.';
      UI.toast('Reply saved');
      render(r.id);
    } catch (e) {
      UI.toast(e.message, true);
    }
  });

  document.getElementById('saveStatus')?.addEventListener('click', async () => {
    try {
      await API.updateStatus(r.id, document.getElementById('statusSel').value, document.getElementById('note').value.trim());
      UI.toast('Status updated');
      render(r.id);
    } catch (e) {
      UI.toast(e.message, true);
    }
  });

  document.getElementById('saveEdit')?.addEventListener('click', async () => {
    const title = document.getElementById('eTitle').value.trim();
    const description = document.getElementById('eDesc').value.trim();
    if (title.length < 3 || description.length < 5) return UI.toast('Title and description are too short', true);
    try {
      await API.updateReport({ id: r.id, title, description, severity: document.getElementById('eSev').value });
      UI.toast('Report updated');
      render(r.id);
    } catch (e) {
      UI.toast(e.message, true);
    }
  });
}
