(function () {
	'use strict';

	const cfg = window.ONES_CONFIG;
	const i18n = window.ONES_I18N;

	const state = {
		currentDay: null,
		dates: [],
		datesByLanguage: {},
		dateSet: new Set(),
		date: null,
		calendar: { year: 2026, month: 0 },
		source: '',
		language: (i18n && i18n.locale) || 'ru',
		query: '',
		searchOpen: false,
		searchHistory: [],
		readMap: {},
		favoriteMap: {},
		favorites: false,
		collapsedSections: {},
		feedScrollY: 0,
		keepFeedScroll: false,
	};

	const READ_KEY = 'ones-read';
	const READ_MAX = 500;
	const READ_TTL_MS = 90 * 24 * 60 * 60 * 1000;
	const FAVORITES_KEY = 'ones-favorites';
	const FAVORITES_MAX = 300;
	const SEARCH_HISTORY_KEY = 'ones-search-history';
	const SEARCH_HISTORY_MAX = 8;
	const LAST_DATE_KEY = 'ones-last-date';
	const wideFeedQuery = window.matchMedia('(min-width: 75rem)');

	function calendarPinned() {
		return Boolean(wideFeedQuery.matches);
	}

	const els = {
		datePicker: document.querySelector('#date-picker'),
		dateBtn: document.querySelector('#date-picker-btn'),
		datePanel: document.querySelector('#date-picker-panel'),
		langPicker: document.querySelector('#lang-picker'),
		langBtn: document.querySelector('#lang-picker-btn'),
		langList: document.querySelector('#lang-picker-list'),
		sourcePicker: document.querySelector('#source-picker'),
		sourceBtn: document.querySelector('#source-picker-btn'),
		sourceList: document.querySelector('#source-picker-list'),
		sectionNav: document.querySelector('#section-nav'),
		feed: document.querySelector('#feed'),
		status: document.querySelector('#status'),
		chrome: document.querySelector('.chrome'),
		filtersBar: document.querySelector('.filters-bar'),
		feedTools: document.querySelector('.feed-tools'),
		searchToggle: document.querySelector('#search-toggle'),
		searchBox: document.querySelector('#search-box'),
		searchInput: document.querySelector('#feed-search'),
		searchClear: document.querySelector('#search-clear'),
		searchHistory: document.querySelector('#search-history'),
		favoritesFilter: document.querySelector('#favorites-filter'),
		settingsOverlay: document.querySelector('#settings-overlay'),
		settingsOpen: document.querySelector('#settings-open'),
		settingsClose: document.querySelector('#settings-close'),
		settingsHeading: document.querySelector('#settings-heading'),
		feedMain: document.querySelector('#main'),
		feedFooter: document.querySelector('#feed-footer'),
		anotherDay: document.querySelector('#another-day'),
		anotherDayPrev: document.querySelector('#another-day-prev'),
		anotherDayNext: document.querySelector('#another-day-next'),
		toTop: document.querySelector('#to-top'),
	};

	const GLOBE_SVG =
		'<svg class="globe-icon" viewBox="0 0 24 24" aria-hidden="true">' +
		'<circle cx="12" cy="12" r="9"/>' +
		'<ellipse cx="12" cy="12" rx="4" ry="9"/>' +
		'<path d="M3 12h18M12 3c2.5 2.8 3.8 5.8 3.8 9S14.5 18.2 12 21C9.5 18.2 8.2 15.2 8.2 12S9.5 5.8 12 3z"/>' +
		'</svg>';

	const CALENDAR_SVG =
		'<svg class="picker-icon" viewBox="0 0 24 24" aria-hidden="true">' +
		'<rect x="3.5" y="5.5" width="17" height="15" rx="2"/>' +
		'<path d="M3.5 10.5h17M8 3.5v4M16 3.5v4"/>' +
		'</svg>';

	const TAG_SVG =
		'<svg class="picker-icon" viewBox="0 0 24 24" aria-hidden="true">' +
		'<path d="M20.5 13.2 L11 3.7H4.8v6.2l9.5 9.5 6.2-6.2z"/>' +
		'<circle cx="8.2" cy="8.2" r="1.35"/>' +
		'</svg>';

	const CARET_SVG =
		'<svg class="picker-caret" viewBox="0 0 12 12" aria-hidden="true">' +
		'<path d="M2.5 4.5 L6 8 L9.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' +
		'</svg>';

	const SECTION_CHEVRON =
		'<svg class="section-chevron" viewBox="0 0 12 12" aria-hidden="true" focusable="false">' +
		'<path d="M2.5 4.5 L6 8 L9.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' +
		'</svg>';

	const EXTERNAL_SVG =
		'<svg class="external-icon" viewBox="0 0 24 24" aria-hidden="true">' +
		'<path d="M14 5h5v5M19 5l-9 9M11 6H6.5A1.5 1.5 0 0 0 5 7.5v10A1.5 1.5 0 0 0 6.5 19h10a1.5 1.5 0 0 0 1.5-1.5V13"/>' +
		'</svg>';

	const HEART_SVG =
		'<svg class="fav-icon" viewBox="0 0 24 24" aria-hidden="true">' +
		'<path d="M12 20.4c-.3 0-6.8-4.1-8.8-7.7C1.6 10.2 2.4 6.6 5.5 5.6c1.8-.6 3.6.1 4.7 1.6L12 9.1l1.8-1.9c1.1-1.5 2.9-2.2 4.7-1.6 3.1 1 3.9 4.6 2.3 7.1-2 3.6-8.5 7.7-8.8 7.7z"/>' +
		'</svg>';

	function flagSvg(code) {
		return i18n ? i18n.flagSvg(code) : GLOBE_SVG;
	}

	function t(key, vars) {
		return i18n ? i18n.t(key, vars) : key;
	}

	function sourceTypes() {
		return (cfg.SOURCE_TYPES || []).map((section) => ({
			code: section.code,
			label: i18n ? i18n.sourceTypeLabel(section.code) : section.label || section.code,
		}));
	}

	function localeCode() {
		return (i18n && i18n.locale) || 'ru';
	}

	function allDayItems() {
		return state.currentDay?.items || [];
	}

	function hiddenSourceNames() {
		return window.ONES_PREFS ? window.ONES_PREFS.loadHidden() : new Set();
	}

	function hiddenTypeCodes() {
		return window.ONES_PREFS ? window.ONES_PREFS.loadHiddenTypes() : new Set();
	}

	function hiddenLanguageCodes() {
		if (!window.ONES_PREFS) return new Set();
		const codes = (cfg.LANGUAGES || []).map((lang) => lang.code);
		return window.ONES_PREFS.ensureHiddenLanguages(state.language || (i18n && i18n.locale) || 'ru', codes);
	}

	function hiddenSourceGroups() {
		return window.ONES_PREFS ? window.ONES_PREFS.loadHiddenGroups() : new Set();
	}

	function sourceGroup(name) {
		const catalog = window.ONES_CATALOG;
		if (!catalog || !catalog.groups) return '';
		return catalog.groups[name] || '';
	}

	function dayItems() {
		const hidden = hiddenSourceNames();
		const hiddenTypes = hiddenTypeCodes();
		const hiddenLangs = hiddenLanguageCodes();
		const hiddenGroups = hiddenSourceGroups();
		return allDayItems().filter((item) => {
			const name = String(item.source_name || '').trim();
			const type = String(item.source_type || 'other').trim();
			const language = String(item.language || '').trim();
			if (hiddenLangs.has(language)) return false;
			if (hiddenTypes.has(type)) return false;
			if (type === 'video') {
				const group = sourceGroup(name);
				if (group && hiddenGroups.has(group)) return false;
			}
			return !hidden.has(name);
		});
	}

	function itemsOfCurrentLanguage() {
		if (!state.language) return allDayItems();
		return allDayItems().filter((item) => item.language === state.language);
	}

	function allSourcesHidden() {
		return itemsOfCurrentLanguage().length > 0 && itemsForSources().length === 0;
	}

	function availableLanguages() {
		return cfg.LANGUAGES.slice();
	}

	function itemsForSources() {
		const items = dayItems();
		if (!state.language) return items;
		return items.filter((item) => item.language === state.language);
	}

	function availableSources() {
		const counts = new Map();
		const types = new Map();
		for (const item of itemsForSources()) {
			const name = String(item.source_name || '').trim();
			if (!name) continue;
			counts.set(name, (counts.get(name) || 0) + 1);
			if (!types.has(name)) types.set(name, String(item.source_type || 'other').trim() || 'other');
		}
		return [...counts.entries()]
			.sort((a, b) => a[0].localeCompare(b[0], localeCode(), { sensitivity: 'base' }))
			.map(([name, count]) => ({
				code: name,
				label: name,
				count,
				source_type: types.get(name) || 'other',
			}));
	}

	function languageLabel(code) {
		const found = (cfg.LANGUAGES || []).find((lang) => lang.code === code);
		return found ? found.label : String(code || '');
	}

	function languagePickerOptions() {
		return [{ code: '', label: t('languageAll') }].concat(availableLanguages());
	}

	function currentLanguageOption() {
		const options = languagePickerOptions();
		return (
			options.find((opt) => opt.code === state.language) ||
			options[0] || { code: '', label: t('languageAll') }
		);
	}

	function sourcePickerOptions() {
		const available = availableSources();
		if (available.length > 1) {
			const total = available.reduce((sum, opt) => sum + opt.count, 0);
			return [{ code: '', label: t('sourceAll'), count: total }].concat(available);
		}
		return available;
	}

	function currentSourceOption() {
		const options = sourcePickerOptions();
		return options.find((opt) => opt.code === state.source) || options[0] || { code: '', label: t('sourceAll') };
	}

	function syncSourceToAvailable() {
		const available = availableSources();
		if (available.length === 1) {
			state.source = available[0].code;
			return;
		}
		if (state.source && !available.some((d) => d.code === state.source)) {
			state.source = '';
		}
	}

	function syncFiltersToDay() {
		syncSourceToAvailable();
	}

	function emptyFeedMessage() {
		if (!allDayItems().length || !itemsOfCurrentLanguage().length) return t('empty.noItems');
		if (!itemsForSources().length) return t('empty.hidden');
		const afterFilters = itemsAfterFilters();
		if (!afterFilters.length) return t('empty.filters');
		if (state.query.trim()) {
			return t('empty.query', { query: state.query.trim() });
		}
		return t('empty.filters');
	}

	function emptyFeedHint() {
		if (!allDayItems().length || !itemsOfCurrentLanguage().length) return t('empty.noItemsHint');
		if (!itemsForSources().length) return '';
		const afterFilters = itemsAfterFilters();
		if (!afterFilters.length) return t('empty.filtersHint');
		if (state.query.trim()) return t('empty.queryHint');
		return t('empty.filtersHint');
	}

	function renderEmpty() {
		const hint = allSourcesHidden()
			? t('empty.hiddenHint')
			: escapeHtml(emptyFeedHint());
		return (
			`<p class="empty">` +
			`<span class="empty-lead">${escapeHtml(emptyFeedMessage())}</span>` +
			`<span class="empty-hint">${hint}</span>` +
			`</p>`
		);
	}

	function visibleSections(items) {
		return sourceTypes().filter((section) => items.some((item) => item.source_type === section.code));
	}

	function renderSectionNav(sections, counts) {
		if (!els.sectionNav) return;
		if (sections.length < 2) {
			els.sectionNav.innerHTML = '';
			els.sectionNav.hidden = true;
			return;
		}
		els.sectionNav.hidden = false;
		els.sectionNav.innerHTML = sections
			.map((section) => {
				const count = counts[section.code] || 0;
				return (
					`<a href="#section-${escapeHtml(section.code)}">` +
					`${escapeHtml(section.label)} · ${count}` +
					`</a>`
				);
			})
			.join('');
	}

	function renderDayHero(sections, counts) {
		if (!state.currentDay) {
			if (els.sectionNav) {
				els.sectionNav.innerHTML = '';
				els.sectionNav.hidden = true;
			}
			return;
		}
		renderSectionNav(sections, counts);
	}

	function isSectionCollapsed(code) {
		return Boolean(code && state.collapsedSections[code]);
	}

	function setSectionCollapsed(code, collapsed) {
		if (!code) return;
		if (collapsed) state.collapsedSections[code] = true;
		else delete state.collapsedSections[code];
		const section = document.getElementById(`section-${code}`);
		if (!section) return;
		section.classList.toggle('is-collapsed', collapsed);
		const toggle = section.querySelector('.section-toggle');
		if (toggle) toggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
	}

	function toggleSectionFromEvent(event) {
		const toggle = event.target.closest && event.target.closest('.section-toggle');
		if (!toggle || !els.feed.contains(toggle)) return false;
		const section = toggle.closest('.section');
		const code = section && section.id.startsWith('section-') ? section.id.slice('section-'.length) : '';
		if (!code) return false;
		setSectionCollapsed(code, toggle.getAttribute('aria-expanded') !== 'false');
		return true;
	}

	function applyChromeHeight() {
		const headerH = els.chrome ? els.chrome.offsetHeight : 0;
		document.documentElement.style.setProperty('--chrome-h', `${headerH}px`);
		const toolsStyle = els.feedTools ? getComputedStyle(els.feedTools) : null;
		const toolsMargin = toolsStyle ? parseFloat(toolsStyle.marginTop) || 0 : 0;
		const toolsH = calendarPinned() && els.feedTools ? els.feedTools.offsetHeight + toolsMargin : 0;
		if (toolsH) document.documentElement.style.setProperty('--tools-h', `${toolsH}px`);
		const filtersH = calendarPinned() ? 0 : els.filtersBar ? els.filtersBar.offsetHeight : 0;
		document.documentElement.style.setProperty('--scroll-pad', `${headerH + filtersH}px`);
	}

	function bindChromeHeight() {
		if (!els.chrome && !els.filtersBar && !els.feedTools) return;
		if (window.ResizeObserver) {
			const observer = new ResizeObserver(applyChromeHeight);
			if (els.chrome) observer.observe(els.chrome);
			if (els.filtersBar) observer.observe(els.filtersBar);
			if (els.feedTools) observer.observe(els.feedTools);
		} else {
			window.addEventListener('resize', applyChromeHeight);
		}
		applyChromeHeight();
	}

	function loadReadMap() {
		try {
			const parsed = JSON.parse(localStorage.getItem(READ_KEY) || '{}');
			if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
				state.readMap = parsed;
			}
		} catch (err) {
			state.readMap = {};
		}
		const before = Object.keys(state.readMap).length;
		pruneReadMap();
		if (Object.keys(state.readMap).length !== before) saveReadMap();
	}

	function pruneReadMap() {
		const now = Date.now();
		const entries = Object.entries(state.readMap)
			.filter(([, ts]) => typeof ts === 'number' && now - ts < READ_TTL_MS)
			.sort((a, b) => b[1] - a[1])
			.slice(0, READ_MAX);
		state.readMap = Object.fromEntries(entries);
	}

	function saveReadMap() {
		pruneReadMap();
		try {
			localStorage.setItem(READ_KEY, JSON.stringify(state.readMap));
		} catch (err) {
			/* ignore quota / private mode */
		}
	}

	function isRead(id) {
		return Boolean(id && state.readMap[id]);
	}

	function markRead(id) {
		if (!id || isRead(id)) return false;
		state.readMap[id] = Date.now();
		saveReadMap();
		return true;
	}

	function markCardReadFromEvent(event) {
		const link = event.target.closest && event.target.closest('.card-title a');
		if (!link || !els.feed.contains(link)) return;
		const card = link.closest('.card');
		const id = card && card.getAttribute('data-id');
		if (!id) return;
		markRead(id);
		if (card) card.classList.add('is-read');
	}

	function loadFavorites() {
		try {
			const parsed = JSON.parse(localStorage.getItem(FAVORITES_KEY) || '{}');
			if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
				state.favoriteMap = parsed;
			}
		} catch (err) {
			state.favoriteMap = {};
		}
		const before = Object.keys(state.favoriteMap).length;
		pruneFavorites();
		if (Object.keys(state.favoriteMap).length !== before) saveFavorites();
	}

	function pruneFavorites() {
		const entries = Object.entries(state.favoriteMap).filter(([, item]) => {
			return (
				item &&
				typeof item === 'object' &&
				typeof item.url === 'string' &&
				item.url &&
				typeof item.savedAt === 'number'
			);
		});
		entries.sort((a, b) => b[1].savedAt - a[1].savedAt);
		state.favoriteMap = Object.fromEntries(entries.slice(0, FAVORITES_MAX));
	}

	function saveFavorites() {
		pruneFavorites();
		try {
			localStorage.setItem(FAVORITES_KEY, JSON.stringify(state.favoriteMap));
		} catch (err) {
			/* ignore quota / private mode */
		}
	}

	function isFavorite(url) {
		return Boolean(url && state.favoriteMap[url]);
	}

	function addFavorite(item) {
		const url = String((item && item.url) || '').trim();
		if (!url) return;
		state.favoriteMap[url] = {
			id: String(item.id || ''),
			title: String(item.title || ''),
			summary: String(item.summary || ''),
			url,
			author: String(item.author || ''),
			source_name: String(item.source_name || ''),
			source_type: String(item.source_type || 'other'),
			language: String(item.language || ''),
			date: String(item.date || state.date || ''),
			savedAt: Date.now(),
		};
		pruneFavorites();
		saveFavorites();
	}

	function removeFavorite(url) {
		if (!url || !state.favoriteMap[url]) return;
		delete state.favoriteMap[url];
		saveFavorites();
	}

	function toggleFavoriteFromEvent(event) {
		const btn = event.target.closest && event.target.closest('.fav-btn');
		if (!btn || !els.feed.contains(btn)) return false;
		event.preventDefault();
		const url = btn.getAttribute('data-url') || '';
		if (!url) return true;
		if (isFavorite(url)) {
			removeFavorite(url);
		} else {
			const item = allDayItems().find((entry) => String(entry.url || '') === url);
			if (item) addFavorite(item);
		}
		renderFeed();
		return true;
	}

	function syncFavoritesButton() {
		if (!els.favoritesFilter) return;
		els.favoritesFilter.setAttribute('aria-pressed', state.favorites ? 'true' : 'false');
		els.favoritesFilter.classList.toggle('is-on', state.favorites);
	}

	function setFavoritesMode(on) {
		state.favorites = Boolean(on);
		syncFavoritesButton();
		renderFeed();
		window.scrollTo(0, 0);
	}

	function labelOf(list, code) {
		const found = list.find((x) => x.code === code);
		return found ? found.label : code;
	}

	function escapeHtml(value) {
		return String(value)
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;');
	}

	function setStatus(message, isError) {
		if (!els.status) return;
		els.status.textContent = message || '';
		els.status.hidden = !message;
		els.status.classList.toggle('is-error', Boolean(isError));
	}

	function queryDate() {
		const params = new URLSearchParams(window.location.search);
		return params.get('date');
	}

	function loadLastDates() {
		try {
			const raw = localStorage.getItem(LAST_DATE_KEY);
			if (!raw) return {};
			if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
				const legacy = {};
				legacy[dateStorageKey()] = raw;
				try {
					localStorage.setItem(LAST_DATE_KEY, JSON.stringify(legacy));
				} catch (err) {
					/* ignore */
				}
				return legacy;
			}
			const parsed = JSON.parse(raw);
			if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
			const map = {};
			Object.keys(parsed).forEach((code) => {
				const value = parsed[code];
				if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
					map[code] = value;
				}
			});
			return map;
		} catch (err) {
			return {};
		}
	}

	function dateStorageKey(language) {
		const code = language === undefined ? state.language : language;
		return code || 'all';
	}

	function storedDate(language) {
		return loadLastDates()[dateStorageKey(language)] || '';
	}

	function rememberDate(date, language) {
		if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
		try {
			const map = loadLastDates();
			map[dateStorageKey(language)] = date;
			localStorage.setItem(LAST_DATE_KEY, JSON.stringify(map));
		} catch (err) {
			/* ignore */
		}
	}

	function pickAvailableDate(preferred, language) {
		const remembered = storedDate(language);
		if (remembered && state.dates.includes(remembered)) return remembered;
		if (preferred && state.dates.includes(preferred)) return preferred;
		return state.dates[0] || null;
	}

	function queryLang() {
		const params = new URLSearchParams(window.location.search);
		const value = params.get('lang');
		if (value === 'ru' || value === 'en' || value === 'all') return value;
		return '';
	}

	function isLanguageCode(code) {
		return availableLanguages().some((lang) => lang.code === code);
	}

	function revealAllLanguages() {
		if (!window.ONES_PREFS || !window.ONES_PREFS.revealLanguages) return;
		window.ONES_PREFS.revealLanguages((cfg.LANGUAGES || []).map((lang) => lang.code));
	}

	function persistFeedLanguage() {
		if (!window.ONES_PREFS || !window.ONES_PREFS.saveFeedLanguage) return;
		window.ONES_PREFS.saveFeedLanguage(state.language ? '' : 'all');
	}

	function setUrlState() {
		const url = new URL(window.location.href);
		if (state.date) url.searchParams.set('date', state.date);
		else url.searchParams.delete('date');
		syncLangParam(url);
		window.history.replaceState({}, '', url);
	}

	function syncLangParam(url) {
		if (state.language) url.searchParams.set('lang', state.language);
		else url.searchParams.delete('lang');
	}

	function parseIsoDate(iso) {
		if (i18n && i18n.parseIsoDate) return i18n.parseIsoDate(iso);
		const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
		if (!match) return null;
		return { year: Number(match[1]), month: Number(match[2]) - 1, day: Number(match[3]) };
	}

	function formatDateLabel(iso) {
		return i18n ? i18n.formatDateLabel(iso) : iso || t('date');
	}

	function formatShortDate(iso) {
		return i18n && i18n.formatShortDate ? i18n.formatShortDate(iso) : iso || t('date');
	}

	function formatDateNumeric(iso) {
		return i18n ? i18n.formatDateNumeric(iso) : iso || t('date');
	}

	function monthIndex(year, month) {
		return year * 12 + month;
	}

	function calendarBounds() {
		if (!state.dates.length) return null;
		const newest = parseIsoDate(state.dates[0]);
		const oldest = parseIsoDate(state.dates[state.dates.length - 1]);
		if (!newest || !oldest) return null;
		return {
			min: monthIndex(oldest.year, oldest.month),
			max: monthIndex(newest.year, newest.month),
		};
	}

	function setCalendarToDate(iso) {
		const parsed = parseIsoDate(iso);
		if (!parsed) return;
		state.calendar = { year: parsed.year, month: parsed.month };
	}

	function shiftCalendar(dir) {
		const next = { year: state.calendar.year, month: state.calendar.month };
		if (dir === 'prev') {
			next.month -= 1;
			if (next.month < 0) {
				next.month = 11;
				next.year -= 1;
			}
		} else {
			next.month += 1;
			if (next.month > 11) {
				next.month = 0;
				next.year += 1;
			}
		}
		const bounds = calendarBounds();
		const idx = monthIndex(next.year, next.month);
		if (bounds && (idx < bounds.min || idx > bounds.max)) return;
		state.calendar = next;
		renderDatePicker();
		els.datePanel.hidden = false;
		els.dateBtn.setAttribute('aria-expanded', 'true');
		const nav = els.datePanel.querySelector(`[data-cal="${dir}"]`);
		if (nav) nav.focus();
	}

	function itemsAfterFilters() {
		return dayItems().filter((item) => {
			if (state.source && item.source_name !== state.source) return false;
			if (state.language && item.language !== state.language) return false;
			return true;
		});
	}

	function searchTerms() {
		return String(state.query || '')
			.trim()
			.toLowerCase()
			.split(/\s+/)
			.filter(Boolean);
	}

	function itemMatchesQuery(item, terms) {
		if (!terms.length) return true;
		const hay = `${item.title || ''} ${item.summary || ''}`.toLowerCase();
		return terms.every((term) => hay.includes(term));
	}

	function filteredItems() {
		const terms = searchTerms();
		return itemsAfterFilters().filter((item) => itemMatchesQuery(item, terms));
	}

	function escapeRegExp(value) {
		return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	}

	function highlightText(text, terms) {
		const escaped = escapeHtml(text);
		if (!terms.length) return escaped;
		const pattern = terms.map(escapeRegExp).join('|');
		if (!pattern) return escaped;
		try {
			return escaped.replace(new RegExp(`(${pattern})`, 'gi'), '<mark>$1</mark>');
		} catch (err) {
			return escaped;
		}
	}

	function optionMarkup(value, iconHtml, label, selected, count) {
		const countHtml =
			count == null
				? ''
				: `<span class="picker-count">${escapeHtml(String(count))}</span>`;
		return (
			`<li role="option" tabindex="-1" data-value="${escapeHtml(value)}" ` +
			`aria-selected="${selected}" class="${selected ? 'is-active' : ''}">` +
			iconHtml +
			`<span class="picker-option-label">${escapeHtml(label)}</span>` +
			countHtml +
			`</li>`
		);
	}

	function renderPickerButton(btn, ariaPrefix, iconHtml, visualLabel, spokenLabel, hideLabel) {
		const spoken = spokenLabel || visualLabel;
		const labelHtml = hideLabel
			? ''
			: `<span class="picker-btn-label">${escapeHtml(visualLabel)}</span>`;
		btn.innerHTML = iconHtml + labelHtml + CARET_SVG;
		btn.setAttribute('aria-label', ariaPrefix + ': ' + spoken);
	}

	function isPickerOpen(panel) {
		return !panel.hidden;
	}

	function closePicker(btn, panel) {
		if (panel === els.datePanel && calendarPinned()) {
			panel.hidden = false;
			btn.setAttribute('aria-expanded', 'true');
			return;
		}
		panel.hidden = true;
		btn.setAttribute('aria-expanded', 'false');
	}

	function closeAllPickers() {
		closePicker(els.dateBtn, els.datePanel);
		closePicker(els.langBtn, els.langList);
		if (els.sourceBtn && els.sourceList) closePicker(els.sourceBtn, els.sourceList);
		rememberSearch(state.query);
		closeSearchHistory();
	}

	function closeFilterPickers() {
		closePicker(els.dateBtn, els.datePanel);
		closePicker(els.langBtn, els.langList);
		if (els.sourceBtn && els.sourceList) closePicker(els.sourceBtn, els.sourceList);
	}

	function openPicker(btn, panel) {
		closeAllPickers();
		panel.hidden = false;
		btn.setAttribute('aria-expanded', 'true');
		const selected =
			panel.querySelector('[role="option"][aria-selected="true"], .calendar-day.is-selected') ||
			panel.querySelector('[role="option"]') ||
			panel.querySelector('.calendar-day.has-news') ||
			panel.firstElementChild;
		if (selected) selected.focus();
	}

	function togglePicker(btn, panel) {
		if (isPickerOpen(panel)) closePicker(btn, panel);
		else openPicker(btn, panel);
	}

	function renderCalendarGrid() {
		const year = state.calendar.year;
		const month = state.calendar.month;
		const first = new Date(year, month, 1);
		const startOffset = (first.getDay() + 6) % 7;
		const daysInMonth = new Date(year, month + 1, 0).getDate();
		const cells = [];

		for (let i = 0; i < startOffset; i += 1) {
			cells.push('<span class="calendar-day is-empty"></span>');
		}

		for (let day = 1; day <= daysInMonth; day += 1) {
			const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
			const hasNews = state.dateSet.has(iso);
			const selected = iso === state.date;
			if (hasNews) {
				cells.push(
					`<button type="button" class="calendar-day has-news${selected ? ' is-selected' : ''}" ` +
						`data-date="${iso}" aria-label="${escapeHtml(formatDateLabel(iso))}" ` +
						`aria-pressed="${selected}">${day}</button>`,
				);
			} else {
				cells.push(`<span class="calendar-day">${day}</span>`);
			}
		}

		return cells.join('');
	}

	function renderDatePicker() {
		const current = state.date || state.dates[0] || '';
		renderPickerButton(
			els.dateBtn,
			t('date'),
			CALENDAR_SVG,
			formatDateNumeric(current),
			formatDateLabel(current),
		);

		const bounds = calendarBounds();
		const idx = monthIndex(state.calendar.year, state.calendar.month);
		const canPrev = bounds ? idx > bounds.min : false;
		const canNext = bounds ? idx < bounds.max : false;
		const title = i18n
			? i18n.monthTitle(state.calendar.year, state.calendar.month)
			: `${state.calendar.month + 1} ${state.calendar.year}`;
		const weekdayLabels = i18n ? i18n.weekdays() : [];

		els.datePanel.innerHTML =
			`<div class="calendar-head">` +
			`<button type="button" class="calendar-nav" data-cal="prev" aria-label="${escapeHtml(t('calendarPrev'))}"${canPrev ? '' : ' disabled'}>‹</button>` +
			`<div class="calendar-title">${escapeHtml(title)}</div>` +
			`<button type="button" class="calendar-nav" data-cal="next" aria-label="${escapeHtml(t('calendarNext'))}"${canNext ? '' : ' disabled'}>›</button>` +
			`</div>` +
			`<div class="calendar-weekdays">${weekdayLabels.map((d) => `<span>${d}</span>`).join('')}</div>` +
			`<div class="calendar-grid">${renderCalendarGrid()}</div>`;
		if (calendarPinned()) {
			els.datePanel.hidden = false;
			els.dateBtn.setAttribute('aria-expanded', 'true');
		}
	}

	function renderLangPicker() {
		if (!els.langPicker) return;
		const options = languagePickerOptions();
		if (!options.length) {
			els.langPicker.hidden = true;
			if (els.langList) els.langList.innerHTML = '';
			return;
		}
		els.langPicker.hidden = false;
		const current = currentLanguageOption();
		renderPickerButton(els.langBtn, t('language'), flagSvg(current.code), current.label, current.label, true);
		els.langList.innerHTML = options
			.map((opt) => optionMarkup(opt.code, flagSvg(opt.code), opt.label, opt.code === state.language))
			.join('');
	}

	function renderSourcePicker() {
		if (!els.sourcePicker) return;
		const available = availableSources();
		if (!available.length) {
			els.sourcePicker.hidden = true;
			if (els.sourceList) els.sourceList.innerHTML = '';
			return;
		}

		els.sourcePicker.hidden = false;
		const current = currentSourceOption();
		renderPickerButton(els.sourceBtn, t('source'), TAG_SVG, current.label, current.label);
		const parts = [];
		if (available.length > 1) {
			const total = available.reduce((sum, opt) => sum + opt.count, 0);
			parts.push(optionMarkup('', '', t('sourceAll'), state.source === '', total));
		}
		const known = sourceTypes();
		const knownCodes = new Set(known.map((type) => type.code));
		const extraCodes = [
			...new Set(available.map((opt) => opt.source_type).filter((code) => !knownCodes.has(code))),
		].sort();
		const extra = extraCodes.map((code) => ({
			code,
			label: i18n ? i18n.sourceTypeLabel(code) : code,
		}));
		for (const type of known.concat(extra)) {
			const ofType = available.filter((opt) => opt.source_type === type.code);
			if (!ofType.length) continue;
			parts.push(
				`<li role="presentation" class="picker-group-label">${escapeHtml(type.label)}</li>`,
			);
			for (const opt of ofType) {
				parts.push(optionMarkup(opt.code, '', opt.label, opt.code === state.source, opt.count));
			}
		}
		els.sourceList.innerHTML = parts.join('');
	}

	function syncFilterUi() {
		renderDatePicker();
		renderLangPicker();
		renderSourcePicker();
	}

	function setSource(code) {
		const available = availableSources();
		if (available.length === 1) {
			state.source = available[0].code;
		} else {
			state.source = code;
		}
		if (els.sourceBtn && els.sourceList) closePicker(els.sourceBtn, els.sourceList);
		renderSourcePicker();
		renderFeed();
	}

	function uniqueDates(dates) {
		return Array.from(new Set((dates || []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))));
	}

	function applyLanguageDates() {
		if (state.language) {
			const byLang = state.datesByLanguage[state.language];
			state.dates = Array.isArray(byLang) ? uniqueDates(byLang) : [];
		} else {
			const hidden = hiddenLanguageCodes();
			const merged = [];
			Object.keys(state.datesByLanguage).forEach((code) => {
				if (hidden.has(code)) return;
				const list = state.datesByLanguage[code];
				if (Array.isArray(list)) merged.push(...list);
			});
			state.dates = uniqueDates(merged).sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
		}
		state.dateSet = new Set(state.dates);
	}

	function setLanguage(code) {
		const next = isLanguageCode(code) ? code : '';
		state.language = next;
		if (next) {
			if (window.ONES_PREFS) window.ONES_PREFS.revealLanguage(next);
			if (i18n) i18n.setLocale(next);
		} else {
			revealAllLanguages();
			if (i18n) i18n.setLocale('ru');
		}
		persistFeedLanguage();
		document.dispatchEvent(new CustomEvent('ones-feed-language'));
		applyLanguageDates();
		closePicker(els.langBtn, els.langList);
		const nextDate = pickAvailableDate(null);
		if (!nextDate) {
			state.currentDay = null;
			state.date = null;
			setUrlState();
			syncFilterUi();
			setStatus(t('status.noDates'), true);
			renderFeed();
			return;
		}
		if (nextDate === state.date && state.currentDay) {
			rememberDate(nextDate);
			syncSourceToAvailable();
			setUrlState();
			syncFilterUi();
			renderFeed();
			return;
		}
		loadDay(nextDate).catch((err) => {
			setStatus(err.message || String(err), true);
		});
	}

	function toggleFilter(kind, code) {
		if (kind === 'source') {
			const available = availableSources();
			if (available.length === 1) {
				setSource(available[0].code);
				return;
			}
			setSource(state.source === code ? '' : code);
		}
	}

	function renderCard(item) {
		const showSourceChip = !state.favorites && !state.source && availableSources().length > 1;
		const read = isRead(item.id);
		const saved = isFavorite(item.url);
		const terms = searchTerms();
		const titleHtml = highlightText(item.title, terms);
		const summaryHtml = highlightText(item.summary, terms);
		const sourceName = String(item.source_name || '').trim() || t('source');
		const sourceChip = showSourceChip
			? `<button type="button" class="chip" data-filter="source" ` +
				`data-value="${escapeHtml(sourceName)}" aria-pressed="false" ` +
				`title="${escapeHtml(t('filterSource', { name: sourceName }))}" ` +
				`aria-label="${escapeHtml(t('filterSource', { name: sourceName }))}">${escapeHtml(sourceName)}</button>`
			: '';
		const sourceLabel = state.favorites
			? `<span class="chip card-source">${escapeHtml(sourceName)}</span>`
			: sourceChip;
		const itemLanguage = String(item.language || '').trim();
		const itemLanguageLabel = languageLabel(itemLanguage);
		const languageMark =
			(state.favorites || !state.language) && itemLanguage
				? `<span class="card-lang">${flagSvg(itemLanguage)}` +
					`<span class="card-lang-name">${escapeHtml(itemLanguageLabel)}</span></span>`
				: '';
		const author = String(item.author || '').trim();
		const authorKey = author.toLocaleLowerCase(localeCode());
		const catalogName = String(item.source_name || '').trim();
		const repeatsSource = catalogName
			? authorKey.includes(catalogName.toLocaleLowerCase(localeCode()))
			: authorKey === sourceName.toLocaleLowerCase(localeCode());
		const showAuthor = Boolean(author) && author !== 'Не указан' && !repeatsSource;
		const authorHtml = showAuthor ? `<span>${escapeHtml(author)}</span>` : '';
		const summaryBlock = String(item.summary || '').trim()
			? `<p class="card-summary">${summaryHtml}</p>`
			: '';
		const favLabel = saved ? t('favoriteOn') : t('favoriteAdd');
		const favButton = String(item.url || '').trim()
			? `<button type="button" class="fav-btn" data-url="${escapeHtml(item.url)}" ` +
				`aria-pressed="${saved ? 'true' : 'false'}" ` +
				`aria-label="${escapeHtml(favLabel)}">` +
				HEART_SVG +
				`<span class="fav-btn-label">${escapeHtml(favLabel)}</span>` +
				`</button>`
			: '';
		return (
			`<article class="card${read ? ' is-read' : ''}${saved ? ' is-saved' : ''}" data-id="${escapeHtml(item.id)}" data-url="${escapeHtml(item.url)}">` +
			languageMark +
			`<h3 class="card-title"><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" ` +
			`aria-label="${escapeHtml(t('opensNewTab', { title: item.title }))}">${titleHtml}${EXTERNAL_SVG}</a></h3>` +
			summaryBlock +
			`<div class="card-meta">` +
			sourceLabel +
			authorHtml +
			`<div class="card-actions">` +
			favButton +
			`</div>` +
			`</div>` +
			`</article>`
		);
	}

	function orderedSectionItems(items) {
		const prefs = window.ONES_PREFS;
		if (!prefs || !prefs.orderIsCustom || !prefs.orderedNames) return items;
		const catalog = (window.ONES_CATALOG && window.ONES_CATALOG.sources) || [];
		const seen = new Set();
		const names = [];
		for (const src of catalog) {
			const name = String((src && src.name) || '').trim();
			if (!name || seen.has(name)) continue;
			seen.add(name);
			names.push(name);
		}
		if (!prefs.orderIsCustom(names)) return items;
		const order = prefs.orderedNames(names);
		const rank = new Map(order.map((name, index) => [name, index]));
		const last = rank.size;
		return items.slice().sort((a, b) => {
			const aName = String(a.source_name || '').trim();
			const bName = String(b.source_name || '').trim();
			const ia = rank.has(aName) ? rank.get(aName) : last;
			const ib = rank.has(bName) ? rank.get(bName) : last;
			return ia - ib;
		});
	}

	function groupItemsBySource(items) {
		const groups = [];
		const indexByName = new Map();
		items.forEach((item) => {
			const name = String(item.source_name || '').trim();
			let index = indexByName.get(name);
			if (index === undefined) {
				index = groups.length;
				indexByName.set(name, index);
				groups.push([]);
			}
			groups[index].push(item);
		});
		return groups;
	}

	function renderSourceGroups(items) {
		const groups = groupItemsBySource(items);
		const showBreak = groups.length > 1;
		return groups
			.map((group) => {
				const name = String((group[0] && group[0].source_name) || '').trim() || t('source');
				const breakHtml = showBreak
					? `<p class="source-break"><span class="source-break-name">${escapeHtml(name)}</span></p>`
					: '';
				return `<div class="source-cards">${breakHtml}${group.map(renderCard).join('')}</div>`;
			})
			.join('');
	}

	function renderSections(items, idPrefix) {
		const parts = [];
		sourceTypes().forEach((section) => {
			const sectionItems = orderedSectionItems(items.filter((item) => item.source_type === section.code));
			if (!sectionItems.length) return;
			const slug = idPrefix ? `${idPrefix}-${section.code}` : section.code;
			const code = escapeHtml(slug);
			const collapsed = isSectionCollapsed(slug);
			parts.push(`<section class="section${collapsed ? ' is-collapsed' : ''}" id="section-${code}">`);
			parts.push(
				`<h2 class="section-title">` +
					`<button type="button" class="section-toggle" aria-expanded="${collapsed ? 'false' : 'true'}" ` +
					`aria-controls="section-${code}-cards">` +
					SECTION_CHEVRON +
					`<span class="section-toggle-label">${escapeHtml(section.label)}</span>` +
					`</button></h2>`,
			);
			parts.push(`<div class="cards" id="section-${code}-cards">${renderSourceGroups(sectionItems)}</div>`);
			parts.push(`</section>`);
		});
		return parts.join('');
	}

	function favoriteItems() {
		const terms = searchTerms();
		return Object.values(state.favoriteMap).filter(
			(item) => item && item.url && itemMatchesQuery(item, terms),
		);
	}

	function renderFavoritesEmpty() {
		const hasAny = Object.keys(state.favoriteMap).length > 0;
		if (hasAny && state.query.trim()) {
			return (
				`<p class="empty">` +
				`<span class="empty-lead">${escapeHtml(t('empty.query', { query: state.query.trim() }))}</span>` +
				`<span class="empty-hint">${escapeHtml(t('empty.queryHint'))}</span>` +
				`</p>`
			);
		}
		return (
			`<p class="empty">` +
			`<span class="empty-lead">${escapeHtml(t('empty.favorites'))}</span>` +
			`<span class="empty-hint">${escapeHtml(t('empty.favoritesHint'))}</span>` +
			`</p>`
		);
	}

	function renderFavoritesFeed() {
		const items = favoriteItems();
		renderDayHero([], {});
		if (!items.length) {
			els.feed.innerHTML = renderFavoritesEmpty();
			syncAnotherDay();
			return;
		}
		const byDate = new Map();
		items.forEach((item) => {
			const date = String(item.date || '');
			if (!byDate.has(date)) byDate.set(date, []);
			byDate.get(date).push(item);
		});
		const dates = Array.from(byDate.keys()).sort((a, b) => {
			if (a === b) return 0;
			if (!a) return 1;
			if (!b) return -1;
			return a < b ? 1 : -1;
		});
		els.feed.innerHTML = dates
			.map((date) => {
				const dayItems = byDate
					.get(date)
					.slice()
					.sort((a, b) =>
						String(a.id || '').localeCompare(String(b.id || ''), undefined, { numeric: true }),
					);
				const title = date ? formatDateLabel(date) : t('date');
				const slug = date || 'undated';
				return (
					`<section class="fav-day" id="fav-${escapeHtml(slug)}">` +
					`<h2 class="fav-day-title">${escapeHtml(title)}</h2>` +
					renderSections(dayItems, slug) +
					`</section>`
				);
			})
			.join('');
		syncAnotherDay();
	}

	function renderFeed() {
		syncFavoritesButton();
		if (state.favorites) {
			renderFavoritesFeed();
			return;
		}

		if (!state.currentDay) {
			els.feed.innerHTML = '';
			renderDayHero([], {});
			syncAnotherDay();
			return;
		}

		const items = filteredItems();
		const counts = {};
		const sections = visibleSections(items);
		sections.forEach((section) => {
			counts[section.code] = items.filter((item) => item.source_type === section.code).length;
		});
		renderDayHero(sections, counts);

		if (!items.length) {
			els.feed.innerHTML = renderEmpty();
			syncAnotherDay();
			return;
		}

		els.feed.innerHTML = renderSections(items, '') || renderEmpty();
		syncAnotherDay();
	}

	function neighborArchiveDate(offset) {
		const index = state.dates.indexOf(state.date);
		if (index < 0) return null;
		const next = index + offset;
		if (next < 0 || next >= state.dates.length) return null;
		return state.dates[next];
	}

	function dateHref(iso) {
		const url = new URL(window.location.href);
		url.searchParams.set('date', iso);
		syncLangParam(url);
		return `${url.pathname}?${url.searchParams.toString()}`;
	}

	function fillDayLink(el, iso) {
		if (!el) return;
		const label = el.querySelector('.another-day-label');
		if (!iso) {
			el.hidden = true;
			if (label) label.textContent = '';
			else el.textContent = '';
			el.removeAttribute('href');
			el.removeAttribute('data-date');
			return;
		}
		el.hidden = false;
		const text = formatShortDate(iso);
		if (label) label.textContent = text;
		else el.textContent = text;
		el.setAttribute('href', dateHref(iso));
		el.setAttribute('data-date', iso);
	}

	function syncAnotherDay() {
		if (!els.anotherDay) return;
		if (state.favorites) {
			els.anotherDay.hidden = true;
			return;
		}
		const older = neighborArchiveDate(1);
		const newer = neighborArchiveDate(-1);
		fillDayLink(els.anotherDayPrev, older);
		fillDayLink(els.anotherDayNext, newer);
		els.anotherDay.hidden = !older && !newer;
	}

	function fetchFresh(url) {
		const bust = `${url}${url.includes('?') ? '&' : '?'}_=${Date.now()}`;
		return fetch(bust, {
			cache: 'no-store',
			headers: {
				'Cache-Control': 'no-cache',
				Pragma: 'no-cache',
			},
		});
	}

	async function listAvailableIndex() {
		const indexRes = await fetchFresh('data/index.json');
		if (!indexRes.ok) throw new Error(t('status.indexFail'));
		const data = await indexRes.json();
		const byLanguage = {};
		const raw = data.dates_by_language;
		if (raw && typeof raw === 'object') {
			Object.keys(raw).forEach((code) => {
				byLanguage[code] = uniqueDates(raw[code]);
			});
		}
		return { byLanguage };
	}

	async function refreshCalendarIndex(options) {
		const preferQuery = Boolean(options && options.preferQuery);
		state.datesByLanguage = (await listAvailableIndex()).byLanguage;
		applyLanguageDates();
		if (!state.dates.length) {
			state.currentDay = null;
			state.date = null;
			setUrlState();
			syncFilterUi();
			setStatus(t('status.noDates'), true);
			renderFeed();
			return;
		}
		let nextDate;
		if (preferQuery) {
			nextDate = pickAvailableDate(queryDate());
		} else if (state.date && state.dates.includes(state.date)) {
			nextDate = state.date;
		} else {
			nextDate = pickAvailableDate(null);
		}
		const keepOpen = !preferQuery && nextDate === state.date && state.currentDay;
		if (keepOpen) {
			syncFilterUi();
			syncAnotherDay();
			setStatus('');
			return;
		}
		await loadDay(nextDate);
	}

	let calendarRefresh = null;
	let pageWasHidden = false;

	function requestCalendarRefresh() {
		if (calendarRefresh) return calendarRefresh;
		calendarRefresh = refreshCalendarIndex()
			.catch((err) => {
				console.error(err);
				setStatus(err.message || String(err), true);
			})
			.finally(() => {
				calendarRefresh = null;
			});
		return calendarRefresh;
	}

	function bindLiveCalendar() {
		window.addEventListener('pageshow', (event) => {
			if (!event.persisted) return;
			requestCalendarRefresh();
		});
		document.addEventListener('resume', () => {
			requestCalendarRefresh();
		});
		document.addEventListener('visibilitychange', () => {
			if (document.visibilityState === 'hidden') {
				pageWasHidden = true;
				return;
			}
			if (!pageWasHidden) return;
			pageWasHidden = false;
			requestCalendarRefresh();
		});
	}

	async function loadDay(date) {
		setStatus(t('loading'));
		const res = await fetchFresh(`data/days/${date}.json`);
		if (!res.ok) throw new Error(t('status.dayFail', { date: date }));
		const day = await res.json();
		state.currentDay = day;
		state.date = date;
		rememberDate(date);
		rememberSearch(state.query);
		state.query = '';
		state.source = '';
		syncSearchInput();
		closeSearchHistory();
		setCalendarToDate(date);
		setUrlState();
		syncFiltersToDay();
		renderDatePicker();
		renderLangPicker();
		renderSourcePicker();
		setStatus('');
		renderFeed();
		window.scrollTo(0, 0);
	}

	async function changeDate(date) {
		if (!date || date === state.date) {
			closePicker(els.dateBtn, els.datePanel);
			return;
		}
		closeAllPickers();
		try {
			await loadDay(date);
		} catch (err) {
			setStatus(err.message || String(err), true);
		}
	}

	function optionFromTarget(target) {
		return target && target.closest ? target.closest('[role="option"]') : null;
	}

	function bindListPicker(btn, list, onSelect) {
		if (!btn || !list) return;

		btn.addEventListener('click', (event) => {
			event.stopPropagation();
			togglePicker(btn, list);
		});

		list.addEventListener('click', (event) => {
			event.stopPropagation();
			const option = optionFromTarget(event.target);
			if (!option) return;
			onSelect(option.getAttribute('data-value') || '');
		});

		btn.addEventListener('keydown', (event) => {
			if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
				event.preventDefault();
				openPicker(btn, list);
			}
		});

		list.addEventListener('keydown', (event) => {
			const options = Array.from(list.querySelectorAll('[role="option"]'));
			const current = document.activeElement;
			const index = options.indexOf(current);

			if (event.key === 'Escape') {
				event.preventDefault();
				closePicker(btn, list);
				btn.focus();
				return;
			}
			if (event.key === 'ArrowDown') {
				event.preventDefault();
				(options[Math.min(index + 1, options.length - 1)] || options[0]).focus();
				return;
			}
			if (event.key === 'ArrowUp') {
				event.preventDefault();
				(options[Math.max(index - 1, 0)] || options[0]).focus();
				return;
			}
			if (event.key === 'Enter' || event.key === ' ') {
				event.preventDefault();
				const option = optionFromTarget(current);
				if (option) onSelect(option.getAttribute('data-value') || '');
				btn.focus();
			}
		});
	}

	function loadSearchHistory() {
		try {
			const parsed = JSON.parse(localStorage.getItem(SEARCH_HISTORY_KEY) || '[]');
			if (Array.isArray(parsed)) {
				state.searchHistory = parsed
					.filter((item) => typeof item === 'string' && item.trim())
					.map((item) => item.trim())
					.slice(0, SEARCH_HISTORY_MAX);
				return;
			}
		} catch (err) {
			/* ignore quota / private mode */
		}
		state.searchHistory = [];
	}

	function saveSearchHistory() {
		try {
			localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(state.searchHistory));
		} catch (err) {
			/* ignore quota / private mode */
		}
	}

	function rememberSearch(query) {
		const value = String(query || '').trim();
		if (!value) return;
		const lower = value.toLowerCase();
		state.searchHistory = [value]
			.concat(state.searchHistory.filter((item) => item.toLowerCase() !== lower))
			.slice(0, SEARCH_HISTORY_MAX);
		saveSearchHistory();
	}

	function removeSearchHistory(query) {
		state.searchHistory = state.searchHistory.filter((item) => item !== query);
		saveSearchHistory();
		if (isSearchHistoryOpen()) renderSearchHistory();
	}

	function matchingHistory() {
		const q = String(els.searchInput ? els.searchInput.value : state.query)
			.trim()
			.toLowerCase();
		if (!q) return state.searchHistory.slice();
		return state.searchHistory.filter((item) => item.toLowerCase().includes(q));
	}

	function isSearchHistoryOpen() {
		return Boolean(els.searchHistory && !els.searchHistory.hidden);
	}

	function closeSearchHistory() {
		if (!els.searchHistory) return;
		els.searchHistory.hidden = true;
		els.searchHistory.innerHTML = '';
		if (els.searchInput) els.searchInput.setAttribute('aria-expanded', 'false');
	}

	function openSearchHistory() {
		if (!els.searchHistory || !els.searchInput) return;
		closeFilterPickers();
		const items = matchingHistory();
		if (!items.length) {
			closeSearchHistory();
			return;
		}
		els.searchHistory.hidden = false;
		els.searchInput.setAttribute('aria-expanded', 'true');
		renderSearchHistory();
	}

	function renderSearchHistory() {
		if (!els.searchHistory || els.searchHistory.hidden) return;
		const items = matchingHistory();
		if (!items.length) {
			closeSearchHistory();
			return;
		}
		els.searchHistory.innerHTML = items
			.map((query, index) => {
				return (
					`<li role="option" tabindex="-1" data-query="${escapeHtml(query)}" ` +
					`class="search-history-item${index === 0 ? ' is-active' : ''}">` +
					`<span class="search-history-query">${escapeHtml(query)}</span>` +
					`<button type="button" class="search-history-remove" tabindex="-1" data-remove="${escapeHtml(query)}" ` +
					`aria-label="${escapeHtml(t('search.remove', { query }))}">×</button>` +
					`</li>`
				);
			})
			.join('');
	}

	const mobileSearchQuery = window.matchMedia('(max-width: 44.99rem)');

	function syncSearchClear() {
		if (els.searchClear) els.searchClear.hidden = !String(state.query || '').trim();
		if (!els.searchToggle) return;
		const open = Boolean(state.searchOpen);
		els.searchToggle.setAttribute('aria-pressed', open ? 'true' : 'false');
		els.searchToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
		els.searchToggle.classList.toggle('has-query', Boolean(String(state.query || '').trim()));
		if (els.searchBox) els.searchBox.classList.toggle('is-open', open);
	}

	function setSearchOpen(open, options) {
		state.searchOpen = Boolean(open);
		if (!state.searchOpen) closeSearchHistory();
		syncSearchClear();
		if (state.searchOpen && options && options.focus && els.searchInput) els.searchInput.focus();
	}

	function syncSearchInput() {
		if (els.searchInput && els.searchInput.value !== state.query) {
			els.searchInput.value = state.query;
		}
		syncSearchClear();
	}

	function applyQuery(value, options) {
		const next = String(value || '');
		state.query = next;
		syncSearchInput();
		if (options && options.save) rememberSearch(next);
		renderFeed();
	}

	function selectHistoryQuery(query) {
		applyQuery(query, { save: true });
		closeSearchHistory();
		if (els.searchInput) els.searchInput.focus();
	}

	function clearSearch(reopen) {
		rememberSearch(state.query);
		applyQuery('');
		if (els.searchInput) els.searchInput.focus();
		if (reopen) openSearchHistory();
		else closeSearchHistory();
	}

	function bindSearch() {
		if (!els.searchInput || !els.searchBox) return;
		syncSearchClear();

		if (els.searchToggle) {
			els.searchToggle.addEventListener('click', () => {
				const next = !state.searchOpen;
				setSearchOpen(next, { focus: next });
			});
		}
		if (mobileSearchQuery.addEventListener) {
			mobileSearchQuery.addEventListener('change', () => {
				if (mobileSearchQuery.matches && String(state.query || '').trim()) {
					state.searchOpen = true;
					syncSearchClear();
				}
			});
		}

		els.searchInput.addEventListener('focus', () => {
			openSearchHistory();
		});

		els.searchInput.addEventListener('input', () => {
			state.query = els.searchInput.value;
			syncSearchClear();
			renderFeed();
			openSearchHistory();
		});

		els.searchInput.addEventListener('keydown', (event) => {
			if (event.key === 'Escape') {
				event.preventDefault();
				if (isSearchHistoryOpen()) {
					closeSearchHistory();
					return;
				}
				if (state.query) clearSearch(false);
				return;
			}
			if (event.key === 'ArrowDown') {
				const options = matchingHistory();
				if (!options.length) return;
				event.preventDefault();
				openSearchHistory();
				const first = els.searchHistory.querySelector('[role="option"]');
				if (first) first.focus();
				return;
			}
			if (event.key === 'Enter') {
				event.preventDefault();
				rememberSearch(state.query);
				closeSearchHistory();
				els.searchInput.blur();
			}
		});

		els.searchInput.addEventListener('blur', () => {
			const pending = state.query;
			window.setTimeout(() => {
				if (!els.searchBox.contains(document.activeElement)) {
					rememberSearch(pending);
					closeSearchHistory();
				}
			}, 0);
		});

		if (els.searchClear) {
			const onClearSearch = (event) => {
				event.preventDefault();
				event.stopPropagation();
				clearSearch(true);
			};
			els.searchClear.addEventListener('pointerdown', onClearSearch);
			els.searchClear.addEventListener('click', onClearSearch);
		}

		const field = els.searchBox.querySelector('.search-field');
		if (field) {
			field.addEventListener('click', (event) => {
				if (event.target.closest('button, input')) return;
				els.searchInput.focus();
			});
		}

		els.searchHistory.addEventListener('mousedown', (event) => {
			event.preventDefault();
		});

		els.searchHistory.addEventListener('click', (event) => {
			event.stopPropagation();
			const remove = event.target.closest('[data-remove]');
			if (remove) {
				removeSearchHistory(remove.getAttribute('data-remove') || '');
				if (els.searchInput) els.searchInput.focus();
				return;
			}
			const option = optionFromTarget(event.target);
			if (!option) return;
			selectHistoryQuery(option.getAttribute('data-query') || '');
		});

		els.searchHistory.addEventListener('keydown', (event) => {
			const options = Array.from(els.searchHistory.querySelectorAll('[role="option"]'));
			const current = document.activeElement;
			const index = options.indexOf(current);

			if (event.key === 'Escape') {
				event.preventDefault();
				closeSearchHistory();
				els.searchInput.focus();
				return;
			}
			if (event.key === 'ArrowDown') {
				event.preventDefault();
				(options[Math.min(index + 1, options.length - 1)] || options[0]).focus();
				return;
			}
			if (event.key === 'ArrowUp') {
				event.preventDefault();
				if (index <= 0) {
					els.searchInput.focus();
					return;
				}
				options[index - 1].focus();
				return;
			}
			if (event.key === 'Enter' || event.key === ' ') {
				if (current && current.closest('[data-remove]')) return;
				event.preventDefault();
				const option = optionFromTarget(current);
				if (option) selectHistoryQuery(option.getAttribute('data-query') || '');
				return;
			}
			if (event.key === 'Delete' || event.key === 'Backspace') {
				event.preventDefault();
				const option = optionFromTarget(current);
				if (!option) return;
				removeSearchHistory(option.getAttribute('data-query') || '');
				if (isSearchHistoryOpen()) {
					const first = els.searchHistory.querySelector('[role="option"]');
					if (first) first.focus();
					else els.searchInput.focus();
				} else {
					els.searchInput.focus();
				}
			}
		});
	}

	function syncCalendarPin() {
		if (!els.dateBtn || !els.datePanel) return;
		if (calendarPinned()) {
			els.datePanel.hidden = false;
			els.dateBtn.setAttribute('aria-expanded', 'true');
			return;
		}
		els.datePanel.hidden = true;
		els.dateBtn.setAttribute('aria-expanded', 'false');
	}

	function bindDatePicker() {
		els.dateBtn.addEventListener('click', (event) => {
			event.stopPropagation();
			if (calendarPinned()) return;
			if (isPickerOpen(els.datePanel)) {
				closePicker(els.dateBtn, els.datePanel);
				return;
			}
			openDateCalendar();
		});

		els.datePanel.addEventListener('click', (event) => {
			event.stopPropagation();
			const nav = event.target.closest('[data-cal]');
			if (nav) {
				if (nav.disabled) return;
				shiftCalendar(nav.getAttribute('data-cal'));
				return;
			}
			const day = event.target.closest('[data-date]');
			if (day) changeDate(day.getAttribute('data-date') || '');
		});

		els.dateBtn.addEventListener('keydown', (event) => {
			if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
				event.preventDefault();
				openDateCalendar();
			}
		});

		els.datePanel.addEventListener('keydown', (event) => {
			if (event.key !== 'Escape' || calendarPinned()) return;
			event.preventDefault();
			closePicker(els.dateBtn, els.datePanel);
			els.dateBtn.focus();
		});
	}

	function openDateCalendar() {
		if (!els.dateBtn || !els.datePanel) return;
		setCalendarToDate(state.date || state.dates[0]);
		renderDatePicker();
		openPicker(els.dateBtn, els.datePanel);
	}

	function settingsHashFromHref(href) {
		const value = String(href || '');
		const index = value.indexOf('#');
		if (index === -1) return '';
		return value.slice(index + 1);
	}

	function isSettingsOpen() {
		return Boolean(els.settingsOverlay && !els.settingsOverlay.hidden);
	}

	function setFeedInert(inert) {
		if (els.feedMain) els.feedMain.inert = inert;
		if (els.feedFooter) els.feedFooter.inert = inert;
	}

	function syncSettingsTrigger() {
		if (!els.settingsOpen) return;
		const open = isSettingsOpen();
		els.settingsOpen.setAttribute('aria-expanded', open ? 'true' : 'false');
		els.settingsOpen.setAttribute('aria-label', open ? t('closeSettings') : t('settings'));
	}

	function rememberFeedScroll() {
		if (isSettingsOpen()) return;
		state.feedScrollY = window.scrollY;
		state.keepFeedScroll = true;
	}

	function closeSettingsOverlay() {
		if (!els.settingsOverlay || els.settingsOverlay.hidden) return;
		els.settingsOverlay.hidden = true;
		document.body.classList.remove('settings-open');
		setFeedInert(false);
		syncSettingsTrigger();
		window.scrollTo(0, state.feedScrollY || 0);
		state.keepFeedScroll = false;
		syncToTop();
		if (els.settingsOpen) els.settingsOpen.focus({ preventScroll: true });
	}

	function openSettingsOverlay(hash) {
		if (!els.settingsOverlay) return;
		closeAllPickers();
		if (!state.keepFeedScroll) state.feedScrollY = window.scrollY;
		state.keepFeedScroll = false;
		els.settingsOverlay.hidden = false;
		document.body.classList.add('settings-open');
		setFeedInert(true);
		syncSettingsTrigger();
		syncToTop();
		const targetId = String(hash || '').replace(/^#/, '');
		const target = targetId ? document.getElementById(targetId) : null;
		if (target) {
			if (window.ONES_SETTINGS_FOLD) window.ONES_SETTINGS_FOLD.openAround(target);
			target.scrollIntoView();
		} else {
			window.scrollTo(0, 0);
		}
		const focusEl = target || els.settingsHeading;
		if (focusEl && focusEl.focus) focusEl.focus({ preventScroll: true });
	}

	function toggleSettingsOverlay() {
		if (isSettingsOpen()) closeSettingsOverlay();
		else openSettingsOverlay('');
	}

	function syncToTop() {
		if (!els.toTop) return;
		const show = window.scrollY > window.innerHeight && !document.body.classList.contains('settings-open');
		els.toTop.hidden = !show;
	}

	function bindToTop() {
		if (!els.toTop) return;
		els.toTop.addEventListener('click', () => {
			const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
		});
		window.addEventListener('scroll', syncToTop, { passive: true });
		window.addEventListener('resize', syncToTop);
		syncToTop();
	}

	function refreshFeedFromPrefs() {
		if (!state.language) {
			const previous = state.date;
			applyLanguageDates();
			renderDatePicker();
			if (previous && !state.dates.includes(previous)) {
				const nextDate = pickAvailableDate(null);
				if (!nextDate) {
					state.currentDay = null;
					state.date = null;
					setUrlState();
					syncFilterUi();
					setStatus(t('status.noDates'), true);
					renderFeed();
					return;
				}
				loadDay(nextDate).catch((err) => {
					setStatus(err.message || String(err), true);
				});
				return;
			}
			syncAnotherDay();
		}
		syncSourceToAvailable();
		renderSourcePicker();
		renderFeed();
	}

	function bindSettingsOverlay() {
		if (!els.settingsOverlay) return;

		els.settingsOverlay.querySelectorAll('[data-close-settings]').forEach((btn) => {
			btn.addEventListener('click', (event) => {
				event.preventDefault();
				closeSettingsOverlay();
			});
		});

		document.addEventListener(
			'pointerdown',
			(event) => {
				const link = event.target.closest && event.target.closest('a[href*="settings.html"]');
				if (!link || link.target === '_blank') return;
				if (els.settingsOverlay.contains(link)) return;
				rememberFeedScroll();
			},
			true,
		);

		document.addEventListener('click', (event) => {
			const link = event.target.closest && event.target.closest('a[href*="settings.html"]');
			if (!link || link.target === '_blank') return;
			if (els.settingsOverlay.contains(link)) return;
			event.preventDefault();
			if (link === els.settingsOpen || (els.settingsOpen && els.settingsOpen.contains(link))) {
				toggleSettingsOverlay();
				return;
			}
			if (isSettingsOpen() && !settingsHashFromHref(link.getAttribute('href'))) {
				closeSettingsOverlay();
				return;
			}
			openSettingsOverlay(settingsHashFromHref(link.getAttribute('href')));
		});

		document.addEventListener('keydown', (event) => {
			if (event.key !== 'Escape' || !isSettingsOpen()) return;
			event.preventDefault();
			closeSettingsOverlay();
		});

		document.addEventListener('ones-prefs', refreshFeedFromPrefs);
		document.addEventListener('ones-catalog', refreshFeedFromPrefs);
		document.addEventListener('ones-locale', () => {
			syncChannelLink();
			if (isSettingsOpen()) syncSettingsTrigger();
		});
	}

	function syncChannelLink() {
		const url = (cfg && cfg.TELEGRAM_CHANNEL) || '';
		document.querySelectorAll('a.js-channel').forEach((link) => {
			if (!url) {
				link.hidden = true;
				return;
			}
			link.hidden = false;
			link.href = url;
		});
	}

	async function init() {
		syncChannelLink();
		loadReadMap();
		loadFavorites();
		loadSearchHistory();
		bindChromeHeight();
		bindDatePicker();
		if (wideFeedQuery.addEventListener) {
			wideFeedQuery.addEventListener('change', () => {
				syncCalendarPin();
				applyChromeHeight();
			});
		} else {
			wideFeedQuery.addListener(() => {
				syncCalendarPin();
				applyChromeHeight();
			});
		}
		bindSearch();
		if (els.favoritesFilter) {
			els.favoritesFilter.addEventListener('click', () => {
				setFavoritesMode(!state.favorites);
			});
		}
		bindListPicker(els.langBtn, els.langList, setLanguage);
		bindListPicker(els.sourceBtn, els.sourceList, setSource);
		bindSettingsOverlay();
		bindToTop();
		if (els.anotherDay) {
			els.anotherDay.addEventListener('click', (event) => {
				const control = event.target.closest('#another-day-prev, #another-day-next');
				if (!control || control.hidden) return;
				const iso = control.getAttribute('data-date');
				if (!iso) return;
				event.preventDefault();
				event.stopPropagation();
				changeDate(iso);
			});
		}

		document.addEventListener('click', (event) => {
			const target = event.target;
			if (!(target instanceof Node) || !target.isConnected) return;
			if (!els.datePicker.contains(target)) closePicker(els.dateBtn, els.datePanel);
			if (!els.langPicker.contains(target)) closePicker(els.langBtn, els.langList);
			if (els.sourcePicker && !els.sourcePicker.contains(target)) closePicker(els.sourceBtn, els.sourceList);
			if (els.searchBox && !els.searchBox.contains(target)) {
				rememberSearch(state.query);
				closeSearchHistory();
			}
		});

		if (els.sectionNav) {
			els.sectionNav.addEventListener('click', (event) => {
				const link = event.target.closest && event.target.closest('a[href^="#section-"]');
				if (!link || !els.sectionNav.contains(link)) return;
				const code = (link.getAttribute('href') || '').slice('#section-'.length);
				setSectionCollapsed(code, false);
			});
		}

		els.feed.addEventListener('click', (event) => {
			if (toggleSectionFromEvent(event)) return;
			if (toggleFavoriteFromEvent(event)) return;
			markCardReadFromEvent(event);
			const chip = event.target.closest('.chip[data-filter]');
			if (!chip) return;
			toggleFilter(chip.getAttribute('data-filter'), chip.getAttribute('data-value') || '');
		});

		els.feed.addEventListener('auxclick', (event) => {
			if (event.button === 1) markCardReadFromEvent(event);
		});

		const requestedLang = queryLang();
		const savedAll =
			!requestedLang && window.ONES_PREFS && window.ONES_PREFS.loadFeedLanguage() === 'all';
		if (requestedLang === 'ru' || requestedLang === 'en') {
			state.language = requestedLang;
			if (i18n) i18n.setLocale(state.language, { silent: true });
		} else if (requestedLang === 'all' || savedAll) {
			state.language = '';
			if (i18n) i18n.setLocale('ru');
		} else if (i18n) {
			state.language = i18n.locale;
		}
		syncChannelLink();
		if (window.ONES_PREFS) {
			const codes = (cfg.LANGUAGES || []).map((lang) => lang.code);
			const uiLocale = state.language || (i18n && i18n.locale) || 'ru';
			window.ONES_PREFS.ensureHiddenLanguages(uiLocale, codes);
			if (requestedLang === 'ru' || requestedLang === 'en') {
				window.ONES_PREFS.revealLanguage(state.language);
			} else if (requestedLang === 'all') {
				revealAllLanguages();
			}
			persistFeedLanguage();
		}

		bindLiveCalendar();
		await refreshCalendarIndex({ preferQuery: true });
	}

	init().catch((err) => {
		console.error(err);
		setStatus(err.message || String(err), true);
	});
})();
