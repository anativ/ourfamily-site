(() => {
  const escape = value => String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('"', '&quot;');

  const personHref = person => {
    if (person?.href) return person.href;
    if (person?.id) return `../person/${encodeURIComponent(person.id)}/`;
    return null;
  };

  const peopleHtml = people => {
    if (!people?.length) return '';
    return `<div class="people-row">
      <h4>אנשים קשורים</h4>
      <ul class="people-list">${people.map(p => {
        const href = personHref(p);
        const name = escape(p.name || p.id || '');
        return href
          ? `<li><a href="${escape(href)}">${name}</a></li>`
          : `<li><span>${name}</span></li>`;
      }).join('')}</ul>
    </div>`;
  };

  const imagesHtml = images => {
    if (!images?.length) return '';
    return `<div class="images-grid">
      <h4>תצלומים ומסמכים</h4>
      <div class="images-row">${images.map(image => {
        const src = image.file || '';
        const full = image.full || src;
        const alt = escape(image.alt || '');
        const credit = image.credit ? `<figcaption>${escape(image.credit)}</figcaption>` : '';
        return `<figure class="question-image">
          <a href="${escape(full)}" target="_blank" rel="noopener">
            <img src="${escape(src)}" alt="${alt}" loading="lazy">
          </a>
          ${credit}
        </figure>`;
      }).join('')}</div>
    </div>`;
  };

  const sourcesHtml = sources => {
    if (!sources?.length) return '';
    return `<div class="sources-block">
      <h4>מקורות</h4>
      <ul class="sources-list">${sources.map(s => s.url
        ? `<li><a href="${escape(s.url)}" target="_blank" rel="noopener">${escape(s.title || s.url)}</a></li>`
        : `<li><span>${escape(s.title || '')}</span></li>`
      ).join('')}</ul>
    </div>`;
  };

  const answerHtml = q => {
    if (!q.answer) return '';
    return `<div class="answer-block">
      <h4>תשובה</h4>
      <p class="answer">${escape(q.answer)}</p>
    </div>`;
  };

  const questionHtml = q => `
    <article class="question-card" id="${escape(q.id)}" data-status="${escape(q.status || 'open')}">
      <header>
        <h3>${escape(q.question)}</h3>
      </header>
      ${q.context ? `<p class="context">${escape(q.context)}</p>` : ''}
      ${answerHtml(q)}
      ${peopleHtml(q.people)}
      ${imagesHtml(q.images)}
      ${sourcesHtml(q.sources)}
    </article>`;

  const groupHtml = (group, questions) => {
    if (!questions.length) return '';
    return `<section class="family-block" id="${escape(group.id)}" data-family="${escape(group.id)}">
      <header>
        <h2>${escape(group.family)}</h2>
        ${group.side ? `<p class="family-side">${escape(group.side)}</p>` : ''}
      </header>
      <div class="question-list">${questions.map(questionHtml).join('')}</div>
    </section>`;
  };

  const searchable = (group, q) => [
    group.family,
    group.side,
    q.question,
    q.context,
    q.answer,
    ...(q.people || []).map(p => p.name),
    ...(q.sources || []).map(s => s.title)
  ].filter(Boolean).join(' ').toLowerCase();

  let data = null;
  let activeFamily = 'all';
  let query = '';

  const openQuestions = groups => groups.flatMap(g =>
    (g.questions || []).filter(q => (q.status || 'open') !== 'answered')
      .map(q => ({ group: g, question: q }))
  );

  const answeredQuestions = groups => groups.flatMap(g =>
    (g.questions || []).filter(q => q.status === 'answered')
      .map(q => ({ group: g, question: q }))
  );

  const filtered = items => items.filter(({ group, question }) => {
    if (activeFamily !== 'all' && group.id !== activeFamily) return false;
    if (!query) return true;
    return searchable(group, question).includes(query);
  });

  const byGroup = items => {
    const map = new Map();
    for (const item of items) {
      if (!map.has(item.group.id)) map.set(item.group.id, { group: item.group, questions: [] });
      map.get(item.group.id).questions.push(item.question);
    }
    return [...map.values()];
  };

  const renderChips = () => {
    const chips = document.getElementById('family-chips');
    const open = openQuestions(data.groups || []);
    const counts = new Map();
    for (const { group } of open) counts.set(group.id, (counts.get(group.id) || 0) + 1);
    const total = open.length;
    const options = [
      { id: 'all', label: 'הכול', count: total },
      ...(data.groups || []).map(g => ({ id: g.id, label: g.family, count: counts.get(g.id) || 0 }))
        .filter(o => o.count > 0 || activeFamily === o.id)
    ];
    chips.innerHTML = options.map(o => `
      <button type="button" class="chip" data-family="${escape(o.id)}" aria-pressed="${activeFamily === o.id}">
        ${escape(o.label)}<span class="count">${o.count}</span>
      </button>`).join('');
  };

  const render = () => {
    const openItems = filtered(openQuestions(data.groups || []));
    const answeredItems = filtered(answeredQuestions(data.groups || []));
    const groupsEl = document.getElementById('groups');
    const answeredSection = document.getElementById('answered');
    const answeredGroups = document.getElementById('answered-groups');
    const answeredSummary = document.getElementById('answered-summary');
    const count = document.getElementById('question-count');

    renderChips();

    const openGrouped = byGroup(openItems);
    groupsEl.innerHTML = openGrouped.length
      ? openGrouped.map(({ group, questions }) => groupHtml(group, questions)).join('')
      : '<p class="empty">לא נמצאו שאלות פתוחות לסינון הזה.</p>';

    if (answeredItems.length) {
      answeredSection.hidden = false;
      const n = answeredItems.length;
      answeredSummary.textContent = n === 1 ? 'שאלה אחת שנענתה' : `${n} שאלות שנענו`;
      answeredGroups.innerHTML = byGroup(answeredItems)
        .map(({ group, questions }) => groupHtml(group, questions)).join('');
    } else {
      answeredSection.hidden = true;
      answeredGroups.innerHTML = '';
    }

    if (count) {
      const n = openItems.length;
      count.textContent = n === 1 ? 'שאלה פתוחה אחת' : `${n} שאלות פתוחות`;
    }
  };

  const scrollToHash = () => {
    const hash = location.hash.slice(1);
    if (!hash) return;
    const target = document.getElementById(hash);
    if (!target) return;
    const answeredHost = target.closest('#answered');
    if (answeredHost) {
      const fold = answeredHost.querySelector('details');
      if (fold) fold.open = true;
    }
    requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
  };

  fetch('questions.json', { cache: 'no-cache' })
    .then(r => {
      if (!r.ok) throw new Error('questions.json missing');
      return r.json();
    })
    .then(json => {
      data = json;
      const latest = document.getElementById('latest-stamp');
      if (latest) {
        const raw = data.updated || '';
        latest.textContent = raw
          ? raw.split('-').reverse().join('.')
          : '—';
      }

      document.getElementById('family-chips').addEventListener('click', e => {
        const button = e.target.closest('[data-family]');
        if (!button) return;
        activeFamily = button.dataset.family;
        render();
      });

      const search = document.getElementById('question-search');
      search.addEventListener('input', () => {
        query = search.value.trim().toLowerCase();
        render();
      });

      render();
      scrollToHash();
    })
    .catch(() => {
      document.getElementById('groups').innerHTML =
        '<p class="empty">לא ניתן לטעון את קובץ השאלות כרגע.</p>';
    });

  addEventListener('hashchange', scrollToHash);
})();
