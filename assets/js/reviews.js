// assets/js/reviews.js
// Customer reviews & ratings for business profiles.
//
// Firestore: reviews/{businessId}__{uid}
//   businessId, businessCollection ('listings' | 'business_pages'), rating (1-5 int),
//   comment, reviewerName, reviewerUid, status ('published' | 'hidden'), createdAt, updatedAt
// One review per signed-in customer per business (enforced by the document id in firestore.rules).
// Reviewers sign in with Google so every review is tied to a real, verified account.
(function () {
  'use strict';

  const AUTH_SDK = 'https://www.gstatic.com/firebasejs/10.8.0/firebase-auth-compat.js';
  const MAX_COMMENT = 1000;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const starText = n => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
  const toDate = ts => (ts && typeof ts.toDate === 'function') ? ts.toDate() : (ts ? new Date(ts) : null);
  const fmtDate = ts => { const d = toDate(ts); return d && !isNaN(d) ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };

  let authLoading = null;
  function loadAuth() {
    if (firebase.auth) return Promise.resolve();
    if (!authLoading) {
      authLoading = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = AUTH_SDK;
        s.onload = resolve;
        s.onerror = () => reject(new Error('Could not load sign-in. Check your connection and try again.'));
        document.head.appendChild(s);
      });
    }
    return authLoading;
  }

  function injectStyles() {
    if (document.getElementById('sk-reviews-css')) return;
    const css = document.createElement('style');
    css.id = 'sk-reviews-css';
    css.textContent = `
      .sk-rv-summary{display:flex;gap:24px;align-items:center;flex-wrap:wrap;margin-bottom:18px}
      .sk-rv-avg{text-align:center;min-width:110px}
      .sk-rv-avg b{display:block;font-size:40px;line-height:1;color:var(--sk-ink,#0f172a)}
      .sk-rv-stars{color:#d97706;letter-spacing:1px}
      .sk-rv-bars{flex:1;min-width:200px;font-size:12.5px;color:var(--sk-ink-muted,#64748b)}
      .sk-rv-bar{display:flex;align-items:center;gap:8px;margin:3px 0}
      .sk-rv-bar i{flex:1;height:8px;background:#f1f5f9;border-radius:999px;overflow:hidden;display:block}
      .sk-rv-bar i span{display:block;height:100%;background:#f59e0b;border-radius:999px}
      .sk-rv-item{border-top:1px solid var(--sk-border,#e2e8f0);padding:14px 0}
      .sk-rv-item p{margin:6px 0 0;font-size:14.5px;line-height:1.6;color:var(--sk-ink-body,#334155);white-space:pre-line}
      .sk-rv-meta{font-size:13px;color:var(--sk-ink-muted,#64748b)}
      .sk-rv-form{border-top:1px solid var(--sk-border,#e2e8f0);padding-top:16px;margin-top:6px}
      .sk-rv-pick{display:inline-flex;flex-direction:row-reverse;gap:2px;margin:4px 0 10px}
      .sk-rv-pick input{position:absolute;opacity:0;width:1px;height:1px}
      .sk-rv-pick label{font-size:32px;line-height:1;color:#cbd5e1;cursor:pointer}
      .sk-rv-pick input:checked~label,.sk-rv-pick label:hover,.sk-rv-pick label:hover~label{color:#f59e0b}
      .sk-rv-pick input:focus-visible+label{outline:2px solid var(--sk-emerald,#047857);border-radius:4px}
      .sk-rv-form input[type=text],.sk-rv-form textarea{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;margin:4px 0 12px}
      .sk-rv-msg{font-size:13.5px;margin:8px 0;padding:8px 12px;border-radius:8px}
      .sk-rv-msg.ok{background:#ecfdf5;color:#065f46}.sk-rv-msg.err{background:#fef2f2;color:#991b1b}
    `;
    document.head.appendChild(css);
  }

  function summarize(reviews) {
    const count = reviews.length;
    const dist = [0, 0, 0, 0, 0];
    let total = 0;
    reviews.forEach(r => { total += r.rating; dist[r.rating - 1]++; });
    return { count, average: count ? Math.round((total / count) * 10) / 10 : 0, dist };
  }

  /**
   * Render the reviews section into `el`.
   * opts: { businessId, collectionName, businessName, ownerEmails: [], onSummary(summary) }
   */
  function mount(el, opts) {
    if (!el || !opts || !opts.businessId || typeof firebase === 'undefined' || !firebase.apps.length) return;
    injectStyles();
    const db = firebase.firestore();
    const ownerEmails = (opts.ownerEmails || []).map(e => String(e || '').toLowerCase().trim()).filter(Boolean);
    let reviews = [];
    let currentUser = null;
    let message = null;

    el.innerHTML = `<div class="sk-profile-section-card" id="reviews"><h2 style="margin:0 0 14px;font-size:20px;">Customer Reviews</h2><p class="sk-rv-meta">Loading reviews…</p></div>`;

    function load() {
      return db.collection('reviews')
        .where('businessId', '==', opts.businessId)
        .where('status', '==', 'published')
        .get()
        .then(snap => {
          reviews = [];
          snap.forEach(d => {
            const r = d.data();
            const rating = Number(r.rating);
            if (rating >= 1 && rating <= 5) reviews.push({ id: d.id, ...r, rating });
          });
          reviews.sort((a, b) => (toDate(b.createdAt) || 0) - (toDate(a.createdAt) || 0));
          const summary = summarize(reviews);
          if (typeof opts.onSummary === 'function') opts.onSummary(summary);
          render(summary);
        })
        .catch(err => {
          console.warn('Reviews unavailable:', err);
          el.innerHTML = '';
        });
    }

    function render(summary) {
      const mine = currentUser ? reviews.find(r => r.reviewerUid === currentUser.uid) : null;
      const isOwner = currentUser && ownerEmails.includes(String(currentUser.email || '').toLowerCase());

      const summaryHTML = summary.count
        ? `<div class="sk-rv-summary">
            <div class="sk-rv-avg"><b>${summary.average.toFixed(1)}</b><div class="sk-rv-stars">${starText(Math.round(summary.average))}</div>
              <div class="sk-rv-meta">${summary.count} review${summary.count === 1 ? '' : 's'}</div></div>
            <div class="sk-rv-bars">${[5, 4, 3, 2, 1].map(n => {
              const pct = Math.round((summary.dist[n - 1] / summary.count) * 100);
              return `<div class="sk-rv-bar"><span>${n}★</span><i><span style="width:${pct}%"></span></i><span>${summary.dist[n - 1]}</span></div>`;
            }).join('')}</div>
          </div>`
        : `<p class="sk-rv-meta" style="margin:0 0 12px;">No reviews yet. Have you used ${esc(opts.businessName || 'this business')}? Be the first to share your experience.</p>`;

      const listHTML = reviews.slice(0, 50).map(r => `
        <div class="sk-rv-item">
          <div><span class="sk-rv-stars">${starText(r.rating)}</span> <strong>${esc(r.reviewerName || 'Customer')}</strong>
            <span class="sk-rv-meta">· ${esc(fmtDate(r.createdAt))}${r.updatedAt && r.createdAt && toDate(r.updatedAt) - toDate(r.createdAt) > 60000 ? ' (edited)' : ''}</span></div>
          ${r.comment ? `<p>${esc(r.comment)}</p>` : ''}
        </div>`).join('');

      let formHTML;
      if (isOwner) {
        formHTML = `<div class="sk-rv-form sk-rv-meta">This is your business, so you can't review it. Share this page with your customers and ask them to leave a review.</div>`;
      } else if (!currentUser) {
        formHTML = `<div class="sk-rv-form">
            <button type="button" class="btn btn-outline" data-rv="signin">✍️ Write a review</button>
            <p class="sk-rv-meta" style="margin:8px 0 0;">You'll sign in with Google, so every review comes from a real customer. Your email is never shown.</p>
          </div>`;
      } else {
        const defaultName = mine?.reviewerName || shortName(currentUser.displayName);
        formHTML = `<form class="sk-rv-form" data-rv="form">
            <h3 style="margin:0 0 4px;font-size:16px;">${mine ? 'Update your review' : 'Write a review'}</h3>
            <fieldset style="border:0;padding:0;margin:0;"><legend class="sk-rv-meta">Your rating</legend>
              <div class="sk-rv-pick">${[5, 4, 3, 2, 1].map(n => `
                <input type="radio" name="rating" id="rv-star-${n}" value="${n}" required ${mine && mine.rating === n ? 'checked' : ''}>
                <label for="rv-star-${n}" title="${n} star${n > 1 ? 's' : ''}">★</label>`).join('')}
              </div></fieldset>
            <label class="sk-rv-meta">Your experience (optional)
              <textarea name="comment" rows="3" maxlength="${MAX_COMMENT}" placeholder="Was the work done well and on time? Was the price fair?">${esc(mine?.comment || '')}</textarea></label>
            <label class="sk-rv-meta">Name shown with your review
              <input type="text" name="reviewerName" maxlength="60" required value="${esc(defaultName)}"></label>
            <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
              <button type="submit" class="btn btn-primary">${mine ? 'Update review' : 'Post review'}</button>
              ${mine ? '<button type="button" class="btn btn-outline" data-rv="delete">Delete my review</button>' : ''}
              <button type="button" class="btn-link sk-rv-meta" data-rv="signout" style="background:none;border:0;cursor:pointer;text-decoration:underline;">Sign out</button>
            </div>
          </form>`;
      }

      const msgHTML = message ? `<div class="sk-rv-msg ${message.ok ? 'ok' : 'err'}">${esc(message.text)}</div>` : '';
      el.innerHTML = `<div class="sk-profile-section-card" id="reviews">
          <h2 style="margin:0 0 14px;font-size:20px;">Customer Reviews</h2>
          ${summaryHTML}${listHTML}${msgHTML}${formHTML}
        </div>`;
      bind();
    }

    function shortName(display) {
      const parts = String(display || '').trim().split(/\s+/).filter(Boolean);
      if (!parts.length) return '';
      return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
    }

    function setMessage(text, ok) { message = { text, ok }; render(summarize(reviews)); }

    function bind() {
      const signin = el.querySelector('[data-rv="signin"]');
      if (signin) signin.addEventListener('click', signIn);
      const signout = el.querySelector('[data-rv="signout"]');
      if (signout) signout.addEventListener('click', () => firebase.auth().signOut());
      const del = el.querySelector('[data-rv="delete"]');
      if (del) del.addEventListener('click', deleteMine);
      const form = el.querySelector('[data-rv="form"]');
      if (form) form.addEventListener('submit', submit);
    }

    let watching = false;
    function watchAuth() {
      return loadAuth().then(() => {
        if (watching) return;
        watching = true;
        firebase.auth().onAuthStateChanged(user => {
          currentUser = user;
          message = null;
          render(summarize(reviews));
        });
      });
    }

    function signIn() {
      watchAuth()
        .then(() => {
          if (firebase.auth().currentUser) return null;
          return firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider());
        })
        .catch(err => {
          if (err && err.code === 'auth/popup-closed-by-user') return;
          setMessage(err && err.message ? err.message : 'Sign-in failed. Please try again.', false);
        });
    }

    function submit(e) {
      e.preventDefault();
      const f = e.target;
      const rating = parseInt(f.rating.value, 10);
      const comment = f.comment.value.trim().slice(0, MAX_COMMENT);
      const reviewerName = f.reviewerName.value.trim().slice(0, 60);
      if (!(rating >= 1 && rating <= 5)) return setMessage('Please choose a star rating.', false);
      if (!reviewerName) return setMessage('Please enter the name to show with your review.', false);
      const btn = f.querySelector('button[type=submit]');
      btn.disabled = true;

      const ref = db.collection('reviews').doc(`${opts.businessId}__${currentUser.uid}`);
      const now = firebase.firestore.FieldValue.serverTimestamp();
      const existing = reviews.find(r => r.reviewerUid === currentUser.uid);
      const write = existing
        ? ref.update({ rating, comment, reviewerName, updatedAt: now })
        : ref.set({
          businessId: opts.businessId,
          businessCollection: opts.collectionName === 'business_pages' ? 'business_pages' : 'listings',
          rating, comment, reviewerName,
          reviewerUid: currentUser.uid,
          status: 'published',
          createdAt: now,
          updatedAt: now,
        });
      write
        .then(() => { message = { text: 'Thank you! Your review is now live.', ok: true }; return load(); })
        .catch(err => {
          console.error('Review save failed:', err);
          setMessage(err && err.code === 'permission-denied'
            ? 'We could not save this review. Business owners cannot review their own business, and hidden reviews cannot be edited.'
            : 'Could not save your review. Please try again.', false);
        });
    }

    function deleteMine() {
      if (!confirm('Delete your review?')) return;
      db.collection('reviews').doc(`${opts.businessId}__${currentUser.uid}`).delete()
        .then(() => { message = { text: 'Your review was deleted.', ok: true }; return load(); })
        .catch(() => setMessage('Could not delete your review. Please try again.', false));
    }

    // If the visitor already signed in to ServeKerala in this browser, show their form straight away.
    if (firebase.auth) watchAuth();
    load();
  }

  window.SKReviews = { mount, summarize };
})();
