import { dueMonthsOfYear, type AssetType, type IncomeType, type Interval, type ItemKind, type ItemVersion, type Month } from '#lib/domain.ts';

/**
 * Every German text of the app (Swiss spelling: "ss", informal "du"). A text with values or plurals is
 * a function; amounts arrive formatted, so the privacy mode applies. `...Before` and `...After` are the
 * two halves around a link or an emphasised value.
 */

const LOCALE = 'de-CH';

const months = [
	'Januar',
	'Februar',
	'März',
	'April',
	'Mai',
	'Juni',
	'Juli',
	'August',
	'September',
	'Oktober',
	'November',
	'Dezember'
];

/** '2025-03' as "März 2025", or "Mär 2025" */
const month = (value: Month, short = false): string => {
	const [y, m] = value.split('-').map(Number);
	return `${short ? months[m - 1].slice(0, 3) : months[m - 1]} ${y}`;
};

const interval: Record<Interval, string> = {
	monthly: 'monatlich',
	quarterly: 'vierteljährlich',
	semiannual: 'halbjährlich',
	yearly: 'jährlich'
};

const kind: Record<ItemKind, string> = { fixed: 'Fix', variable: 'Variabel', saving: 'Sparen' };

const incomeType: Record<IncomeType, string> = {
	salary: 'Lohn',
	other: 'Weiteres Einkommen',
	bonus: 'Bonus',
	expenses: 'Spesen'
};

const assetType: Record<AssetType, string> = {
	account: 'Konto / Sparkonto',
	pillar3a: 'Säule 3a',
	pension: 'Pensionskasse (2. Säule)',
	securities: 'Wertschriftendepot',
	crypto: 'Krypto',
	other: 'Weiteres'
};

/** "fällig im März" or "fällig im Feb, Mai, Aug, Nov"; null without a due month. */
const due = (v: Pick<ItemVersion, 'interval' | 'dueMonth'>): string | null => {
	const list = dueMonthsOfYear(v);
	if (!list.length) return null;
	if (list.length === 1) return `fällig im ${months[list[0] - 1]}`;
	return `fällig im ${list.map((m) => months[m - 1].slice(0, 3)).join(', ')}`;
};

/** "diesen Monat", "vor einem Monat", "vor 5 Monaten", "vor 2 Jahren" */
const monthsAgo = (n: number): string => {
	if (n <= 0) return 'diesen Monat';
	if (n === 1) return 'vor einem Monat';
	if (n < 24) return `vor ${n} Monaten`;
	return `vor ${Math.floor(n / 12)} Jahren`;
};

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "29. Dezember 2026" */
const date = (d: Date): string => d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' });

const CONFIRM_WORD = 'LÖSCHEN';

export const de = {
	/** For `lang` and the formats of `Intl` */
	locale: LOCALE,

	// Formats and names used on several pages
	months,
	month,
	date,
	/** "29.12.2026" */
	dateShort: (d: Date) => d.toLocaleDateString(LOCALE),
	time: (d: Date) => d.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' }),
	interval,
	kind,
	incomeType,
	assetType,
	due,
	monthsAgo,
	period: { month: 'im Monat', year: 'im Jahr' },
	/** Created with a new budget; from then on they belong to the user and are never translated */
	defaultCategories: [
		'Wohnen',
		'Steuern',
		'Versicherungen & Gesundheit',
		'Essen & Alltag',
		'Mobilität',
		'Abos & Medien',
		'Freizeit',
		'Sparen & Vorsorge'
	],

	common: {
		save: 'Speichern',
		saved: 'Gespeichert',
		saveFailed: 'Speichern fehlgeschlagen.',
		cancel: 'Abbrechen',
		close: 'Schliessen',
		change: 'Ändern',
		add: 'Hinzufügen',
		name: 'Name',
		note: 'Notiz',
		noNote: 'Keine Notiz',
		kind: 'Art',
		category: 'Kategorie',
		details: 'Angaben',
		row: 'Zeile',
		income: 'Einkommen',
		spending: 'Ausgaben',
		fixed: 'Fixkosten',
		variable: 'Variable Kosten',
		saving: 'Sparen',
		free: 'Frei',
		savingsRate: 'Sparquote',
		freelyAvailable: 'Frei verfügbar',
		tied: 'Gebunden',
		emergencyFund: 'Notgroschen',
		market: 'Markt',
		total: 'Total',
		difference: 'Differenz',
		today: 'Heute',
		itemsLink: 'Posten',
		contributionsAndMarket: 'Einzahlungen und Markt',
		biggestChanges: 'Grösste Veränderungen',
		byCategory: 'Nach Kategorie',
		firstItem: 'Ersten Posten erfassen',
		noFigures: 'Noch keine Zahlen',
		/** After the large number */
		left: 'frei',
		tooMuch: 'zu viel',
		myShare: (percent: number) => `dein Anteil ${percent} %`,
		thirteenTimes: '13 Mal',
		thirteenTimesAYear: '13 Mal im Jahr',
		notInBudget: 'nicht im Budget',
		new: (amount: string) => `neu, ${amount}`,
		dropped: (amount: string) => `weggefallen, ${amount}`,
		fromTo: (before: string, after: string) => `${before} auf ${after}`,
		points: (value: string) => `${value} Pkt.`,
		months: (value: string) => `${value} Monate`,
		sinceEndOf: (delta: string, year: number) => `${delta} seit Ende ${year}`,
		chfPer: (period: string) => `CHF ${period}`
	},

	nav: {
		label: 'Hauptnavigation',
		skip: 'Zum Inhalt springen',
		home: 'Batzen, zur Übersicht',
		overview: 'Übersicht',
		items: 'Posten',
		assets: 'Vermögen',
		history: 'Verlauf',
		planning: 'Planen',
		checkIn: 'Check-in',
		settings: 'Einstellungen',
		more: 'Mehr',
		due: ', fällig',
		backTo: (page: string) => `Zurück zu ${page}`
	},

	privacy: { hide: 'Beträge ausblenden', show: 'Beträge zeigen' },

	theme: {
		label: 'Darstellung',
		system: 'System',
		light: 'Hell',
		dark: 'Dunkel',
		useLight: 'Helles Design verwenden',
		useDark: 'Dunkles Design verwenden'
	},

	/** The label in both languages, for people who do not understand the current one */
	language: { label: 'Sprache / Language', name: 'Deutsch' },

	unsaved: 'Ungespeicherte Änderungen verwerfen?',

	undo: {
		button: 'Rückgängig',
		close: 'Meldung schliessen',
		restored: 'Wiederhergestellt',
		conflict: 'Nicht wiederhergestellt: Dazu hat sich inzwischen etwas geändert.',
		gone: 'Nicht wiederhergestellt: Das geht nur kurz nach dem Löschen.',
		failed: 'Nicht wiederhergestellt. Versuche es mit einer Sicherung.'
	},

	login: {
		title: 'Anmelden',
		intro: 'Melde dich an, um deine Zahlen zu sehen.',
		username: 'Benutzername',
		password: 'Passwort',
		submit: 'Anmelden'
	},

	/** Over the open page, when the login has expired */
	session: {
		title: 'Kurz neu anmelden',
		text: 'Deine Anmeldung ist abgelaufen. Danach geht es genau hier weiter, nichts geht verloren.',
		other: (now: string, before: string) =>
			`In diesem Browser ist jetzt «${now}» angemeldet. Melde dich als «${before}» an, dann geht es genau hier weiter.`,
		otherHint: 'Mit einem anderen Benutzer wird die Seite neu geladen. Was du hier noch nicht gespeichert hast, geht dann verloren.',
		later: 'Später',
		unreachable: 'Der Server antwortet nicht. Versuche es nochmals.'
	},

	setup: {
		title: 'Konto einrichten',
		intro: 'Damit meldest du dich künftig an. Deine bisherigen Einträge bleiben erhalten.',
		code: 'Einmal-Code vom Server',
		codePlaceholder: 'ABCD-2345',
		codeHint: 'Er steht in der Datei «setup-code» neben der Datenbank und gilt nur für das erste Konto.',
		passwordHint: 'Mindestens 10 Zeichen.',
		repeat: 'Passwort wiederholen',
		submit: 'Konto erstellen'
	},

	// Fields and charts shared by several pages

	periodLabel: 'Zeitraum',

	monthField: { month: 'Monat', year: 'Jahr' },

	yearSwitch: { label: 'Jahr wählen', year: (year: number) => `Jahr ${year}` },

	amount: {
		amount: 'Betrag in CHF',
		balance: 'Saldo in CHF',
		interval: 'Wie oft',
		due: 'Fällig im',
		noDue: 'Keine Angabe',
		dueHint: 'Freiwillig. Mit dem Monat erscheint die Rechnung im Kalender in der Übersicht.',
		dueOnce: 'Dann erscheint die Rechnung im Kalender in der Übersicht.',
		/** Several due months (1-12) */
		dueSeveral: (list: number[]) => {
			const names = list.map((m) => months[m - 1]);
			return `Also im ${names.slice(0, -1).join(', ')} und ${names.at(-1)}.`;
		},
		shared: 'Geteilte Kosten',
		share: 'Dein Anteil in %',
		thirteenth: 'Mit 13. Monatslohn',
		notePlaceholder: 'Anbieter, Vertragsnummer, enthaltene Leistungen …',
		noteHint: 'Freiwillig. Gilt ab dem gewählten Monat, ein späterer Eintrag kann sie ersetzen.',
		preview: (amount: string, mine: boolean) => `Entspricht ${amount} Franken im Monat${mine ? ' für dich' : ''}.`
	},

	version: {
		end: { item: 'Kündigen', income: 'Beenden', asset: 'Auflösen' },
		ended: { item: 'gekündigt', income: 'beendet', asset: 'aufgelöst' },
		endedMessage: { item: 'Gekündigt', income: 'Beendet', asset: 'Aufgelöst' },
		endFrom: { item: 'Gekündigt ab', income: 'Beendet ab', asset: 'Aufgelöst ab' },
		validFrom: 'Gilt ab',
		balanceOf: (from: Month) => `Saldo von ${month(from)}`,
		mineMonthly: 'für dich im Monat',
		noAmount: 'Heute gilt kein Betrag.',
		noBalance: 'Heute gilt kein Saldo.',
		newAmount: 'Neuer Betrag',
		newBalance: 'Neuer Saldo',
		history: 'Verlauf',
		entries: (n: number) => count(n, 'Eintrag', 'Einträge'),
		edit: (from: Month) => `Eintrag ab ${month(from)} bearbeiten`,
		from: (from: Month) => `ab ${month(from)}`,
		remove: 'Eintrag löschen',
		hint: 'Jeder Eintrag gilt ab seinem Monat bis zum nächsten. Ältere kannst du nachtragen.'
	},

	band: { label: (segments: string) => `Aufteilung des Einkommens: ${segments}` },

	flow: {
		label: 'Fluss des Einkommens in Ausgaben, Sparen und was frei bleibt. Die Beträge stehen auch in der Liste.',
		deficit: 'Fehlbetrag',
		ofIncome: (percent: string) => `${percent} des Einkommens`
	},

	categoryList: {
		ofSalary: (percent: string) => `${percent} vom Lohn`,
		approx: (amount: string) => `ca. ${amount}`,
		inactive: 'nicht mehr aktiv',
		sort: 'Sortieren',
		order: 'Reihenfolge',
		amount: 'Betrag',
		ascending: (key: string) => `${key}, aufsteigend`,
		descending: (key: string) => `${key}, absteigend`
	},

	performance: {
		row: (change: string, paidIn: string) => `Saldo ${change}, eingezahlt ${paidIn}`,
		total: 'Zusammen',
		hint: 'Der Betrag rechts ist der Markt: die Veränderung des Saldos ohne deine Einzahlungen, also Zinsen, Dividenden, Kursgewinne und -verluste, abzüglich Gebühren.'
	},

	yearChart: {
		label: 'Ausgaben pro Kategorie und Einkommen pro Jahr. Die Werte stehen auch in der Tabelle darunter.',
		income: (year: number) => `Einkommen ${year}`
	},

	/** How income and spending moved against each other; monthly amounts */
	verdict: {
		spendingSame: 'deine Ausgaben sind etwa gleich geblieben',
		spendingUp: (amount: string) => `deine Ausgaben um ${amount} Franken gestiegen`,
		spendingDown: (amount: string) => `deine Ausgaben um ${amount} Franken gesunken`,
		incomeUp: (amount: string, spending: string) => `Dein Einkommen ist um ${amount} Franken im Monat gestiegen, ${spending}.`,
		incomeDown: (amount: string, spending: string) => `Dein Einkommen ist um ${amount} Franken im Monat gesunken, ${spending}.`,
		incomeSame: (spending: string) => `Dein Einkommen ist etwa gleich geblieben, ${spending}.`,
		faster: 'Die Ausgaben wachsen schneller als der Lohn.',
		almostAll: 'Fast die ganze Erhöhung fliesst in höhere Ausgaben.',
		part: (percent: number) => `Rund ${percent} % der Erhöhung fliessen in höhere Ausgaben.`,
		mostStays: 'Der grösste Teil der Erhöhung bleibt dir.'
	},

	// Pages

	overview: {
		title: 'Übersicht',
		emptyIntro:
			'Erfasse deine wiederkehrenden Kosten und dein Einkommen einmal. Danach reicht ein kurzer Check-in ein paar Mal im Jahr.',
		trySample: 'Mit Beispieldaten ausprobieren',
		state: 'Stand',
		wholeYear: 'Ganzes Jahr',
		checkInOf: (asOf: Month) => `Check-in ${month(asOf)}`,
		stateAt: (asOf: Month) => `Stand beim Check-in ${month(asOf)}`,
		budgetOf: (year: number) => `Budget ${year}`,
		noIncomeThen: 'Zu diesem Zeitpunkt war kein Einkommen erfasst.',
		noIncome: (year: number) => `Für ${year} ist noch kein Einkommen erfasst.`,
		addIncome: 'Einkommen erfassen',
		ofIncome: (amount: string) => `von ${amount} Franken`,
		variable: 'Variabel',
		aside: 'Sparquote und was nicht mitzählt',
		rateBefore: 'Du sparst',
		rateSplit: (planned: string, leftover: string) => `, davon ${planned} % gezielt und ${leftover} % bleiben übrig`,
		thirteenth: (amount: string) => `Dazu kommt im Jahr der 13. Monatslohn von ${amount}. Er zählt nicht zum Monatsbudget.`,
		excluded: (list: string) => `Nicht eingerechnet: ${list} im Jahr.`,
		checkInDue: 'Check-in fällig',
		where: 'Wohin es fliesst',
		mostFor: (category: string) => `am meisten für ${category}`,
		view: 'Darstellung',
		list: 'Liste',
		flow: 'Fluss',
		assets: 'Vermögen',
		sinceCheckIn: (delta: string) => `${delta} seit letztem Check-in`,
		tiedHint: '3a und Pensionskasse',
		emergencyHint: 'Konten geteilt durch Ausgaben',
		allAccounts: 'Alle Konten',
		marketSince: (asOf: Month) => `Markt seit ${month(asOf)}`,
		bills: 'Rechnungen',
		nextBill: (name: string) => `als Nächstes ${name}`,
		setAsideBefore: 'Leg jeden Monat',
		setAsideAmount: (amount: string) => `${amount} Franken`,
		setAsideAfter: 'zur Seite, dann ist jede Rechnung gedeckt, die nicht monatlich kommt.',
		showYear: 'Ganzes Jahr zeigen',
		comparison: 'Vergleich',
		comparedTo: (year: number) => `Gegenüber ${year}`,
		comparedToCheckIn: (asOf: Month) => `Gegenüber Check-in ${month(asOf)}`,
		comparedToPrevious: 'Gegenüber dem vorherigen Check-in',
		sameLeft: 'gleich viel frei',
		moreLeft: (amount: string) => `${amount} mehr frei`,
		lessLeft: (amount: string) => `${amount} weniger frei`,
		firstCheckIn: 'Das ist der erste Check-in. Ab dem nächsten siehst du hier, was sich dazwischen verändert hat.',
		noComparison: (year: number) =>
			`Sobald es Zahlen für ${year} gibt, siehst du hier, ob deine Ausgaben schneller wachsen als dein Einkommen. Ältere Jahre kannst du im Check-in nacherfassen.`,
		topItems: 'Die grössten Posten',
		topItemsHint: 'Und wie viele Tage im Jahr du dafür arbeitest.',
		workdays: (days: string) => `${days} Arbeitstage`,
		workdaysHint: (days: number) => `Gerechnet mit ${days} Arbeitstagen im Jahr und deinem Nettolohn.`,
		review: 'Rückblick',
		reviewAnswer: 'Check-ins und Jahresrückblick',
		yearReview: (year: number) => `Jahresrückblick ${year}`,
		printable: 'Eine Seite zum Drucken'
	},

	bills: {
		label:
			'Fällige Rechnungen pro Monat und der Betrag, den du jeden Monat zur Seite legst. Die Rechnungen stehen auch in der Liste darunter.',
		monthLabel: (name: string, due: string | null, setAside: string) =>
			`${name}: ${due === null ? 'nichts fällig' : `CHF ${due} fällig`}, CHF ${setAside} zur Seite`,
		due: (amount: string) => `CHF ${amount} fällig`,
		nothingDue: 'Nichts fällig',
		more: (n: number) => `und ${n} weitere`,
		legend: 'Fällige Rechnungen, dein Anteil',
		setAside: 'Jeden Monat zur Seite',
		target: (name: string) => `Soll Ende ${name} bereitliegen`,
		targetWithout: (n: number) => `Ohne ${n} Posten ohne Fälligkeit`,
		peak: 'Teuerster Monat',
		myShareOf: (total: string) => `dein Anteil von ${total}`,
		notReserved: 'nicht in der Rückstellung',
		undated: (names: string) => `Ohne Fälligkeitsmonat, deshalb nicht im Kalender: ${names}.`,
		addMonth: 'Monat ergänzen'
	},

	items: {
		title: 'Posten',
		new: 'Neuer Posten',
		newIncome: 'Neues Einkommen',
		addIncomeShort: 'Einkommen',
		view: 'Ansicht',
		share: 'Anteil',
		mineShort: 'mein Anteil',
		totalShort: 'gesamt',
		mine: 'Mein Anteil',
		total: 'Gesamt',
		dueIn: (interval: string, month: number) => `${interval} im ${months[month - 1]}`,
		changesFrom: (from: Month) => `ändert ab ${month(from)}`,
		none: 'Noch keine Posten.',
		inactive: (n: number) => `Nicht mehr aktiv (${n})`,
		startsIn: (from: Month) => `startet ${month(from)}`,
		since: (from: Month) => `seit ${month(from)}`,
		noAmount: 'ohne Betrag',
		noIncome: 'Noch kein Einkommen erfasst. Mit deinem Lohn zeigt die Übersicht, was frei bleibt.',
		addIncome: 'Einkommen erfassen'
	},

	item: {
		created: 'Posten erfasst',
		kindHint: {
			fixed: 'Feste Beträge wie Miete, Abos oder Versicherungen.',
			variable: 'Schätzungen wie Lebensmittel oder Ausgang. Ein ungefährer Wert reicht.',
			saving: 'Geld, das du zur Seite legst: 3. Säule, ETF, Sparkonto.'
		},
		namePlaceholder: 'z. B. Krankenkasse',
		asset: 'Fliesst in',
		noAsset: 'Keine Anlage',
		assetHint: 'Der Check-in fragt dann, wie viel du eingezahlt hast, und zeigt, wie viel der Markt dazu beigetragen hat.',
		since: 'Seit wann',
		reserve: 'Monatlich zurücklegen',
		reserveHint: 'Ausschalten, wenn du es anders bezahlst, zum Beispiel mit dem Bonus.',
		create: 'Posten erfassen',
		remove: 'Posten löschen'
	},

	income: {
		created: 'Einkommen erfasst',
		namePlaceholder: 'z. B. Lohn',
		counted: 'Ins Budget einrechnen',
		countedHint: 'Zählt zum Einkommen, von dem deine Ausgaben abgehen.',
		notCountedHint: 'Wird separat gezeigt, zum Beispiel ein Bonus, der nicht fest eingeplant ist.',
		since: 'Seit wann',
		create: 'Einkommen erfassen',
		remove: 'Einkommen löschen'
	},

	assets: {
		title: 'Vermögen',
		new: 'Neue Anlage',
		empty: 'Noch keine Konten und Anlagen',
		emptyIntro:
			'Erfasse deine Konten, die 3. Säule, die Pensionskasse und dein Depot mit dem aktuellen Saldo. Beim Check-in bestätigst du die Salden, so entsteht mit der Zeit ein Verlauf.',
		first: 'Erste Anlage erfassen',
		at: (m: Month) => `Vermögen ${month(m)}`,
		noBalance: (m: Month) => `Für ${month(m)} ist kein Saldo erfasst.`,
		freePart: (amount: string) => `davon ${amount} Franken frei verfügbar`,
		allFree: 'Franken, alles frei verfügbar',
		cash: 'Auf Konten',
		otherFree: 'Übrige frei',
		free: 'Frei',
		list: 'Konten und Anlagen',
		newBalanceFrom: (from: Month) => `neuer Saldo ab ${month(from)}`,
		split: 'Aufteilung',
		mostly: (type: string) => `am meisten ${type}`,
		byType: 'Nach Art',
		tied: 'gebunden',
		byProvider: 'Nach Anbieter',
		noProvider: 'Ohne Anbieter',
		noEmergencyFund: 'noch keiner',
		emergencyNoSpending: 'Sobald du Ausgaben erfasst hast, siehst du hier, wie lange dein Geld auf Konten reichen würde.',
		emergencyNoCash: 'Auf Konten liegt nichts. Für den Notgroschen zählt nur Geld auf Konten und Sparkonten.',
		emergency: (spending: string) =>
			`So lange reicht dein Geld auf Konten und Sparkonten, wenn du weiter ${spending} Franken im Monat ausgibst, ohne zu sparen.`,
		fromMarket: (delta: string) => `${delta} vom Markt`,
		between: (from: Month, to: Month) => `Vom Check-in ${month(from)} bis ${month(to)}`,
		yearEnd: 'Vermögen per Jahresende',
		state: 'Stand',
		endOfYear: (year: number) => `31.12.${year}`,
		yearEndHint:
			'Stand am 31. Dezember, zum Beispiel für die Steuererklärung. Das laufende Jahr zeigt den heutigen Stand. Fehlt ein Saldo, zählt der letzte davor.',
		inactive: 'Aufgelöst oder noch nicht eröffnet',
		opensIn: (from: Month) => `ab ${month(from)}`,
		closedIn: (from: Month) => `aufgelöst ${month(from)}`
	},

	asset: {
		created: 'Anlage erfasst',
		tiedHint: 'Gebunden: zählt zum Vermögen, ist aber nicht frei verfügbar.',
		cashHint: 'Zählt für den Notgroschen.',
		freeHint: 'Frei verfügbar, zählt aber nicht zum Notgroschen.',
		namePlaceholder: 'z. B. Sparkonto',
		provider: 'Wo liegt das Geld?',
		providerPlaceholder: 'z. B. Kantonalbank, VIAC, Swissquote',
		note: 'Notiz zu den Positionen',
		notePlaceholder: 'z. B. Global ETF, Gold ETF',
		balanceAt: 'Saldo per',
		create: 'Anlage erfassen',
		remove: 'Anlage löschen',
		/** `monthly` is null when nothing is paid in at the moment */
		feeds: (list: { name: string; monthly: string | null }[]) =>
			`Gespeist von ${list
				.map((f, i) => {
					const separator = i === 0 ? '' : i === list.length - 1 ? ' und ' : ', ';
					return `${separator}${f.name} (${f.monthly === null ? 'zurzeit nichts' : `${f.monthly} Franken im Monat`})`;
				})
				.join('')}. Beim Check-in bestätigst du, wie viel wirklich eingezahlt wurde.`,
		linkBefore: 'Zahlst du regelmässig ein? Wähle beim Sparposten unter',
		linkAfter: 'diese Anlage aus. Dann zeigt der Check-in, wie viel der Markt dazu beigetragen hat.'
	},

	history: {
		title: 'Verlauf',
		empty: 'Sobald du Posten und Einkommen hast, siehst du hier, wie sie sich über die Jahre entwickeln.',
		headline: 'Deine Zahlen über die Jahre',
		spendingFaster: (year: number) => `Seit ${year} wachsen deine Ausgaben schneller als dein Einkommen.`,
		incomeFaster: (year: number) => `Seit ${year} wächst dein Einkommen schneller als deine Ausgaben.`,
		samePace: (year: number) => `Seit ${year} wachsen Einkommen und Ausgaben etwa im gleichen Takt.`,
		spendingFasterHint: 'Ein Teil jeder Lohnerhöhung verschwindet so wieder.',
		incomeFasterHint: 'Das schafft Spielraum.',
		chart: 'Diagramm',
		legend: 'Legende',
		figures: 'Zahlen pro Jahr',
		rateOf: (year: number, rate: string) => `Sparquote ${year}: ${rate} %`,
		figuresHint: (period: string) => `CHF ${period}, Änderungen unter dem Jahr sind anteilig eingerechnet`,
		planned: 'davon gezielt gespart',
		leftover: 'davon übrig geblieben',
		myShare: 'dein Anteil',
		byCategoryLabel: 'Nach Kategorie, dein Anteil',
		review: 'Jahresrückblick',
		toPrint: 'zum Drucken'
	},

	review: {
		title: (year: number) => `Jahresrückblick ${year}`,
		print: 'Drucken',
		noIncome: (year: number) => `Für ${year} ist kein Einkommen erfasst.`,
		/** `running`: the year is not over yet */
		income: (year: number, amount: string, running: boolean) =>
			running ? `${year} kommen ${amount} Franken rein.` : `${year} sind ${amount} Franken reingekommen.`,
		overspent: (amount: string) => `Du gibst ${amount} Franken mehr aus, als reinkommt.`,
		saved: (rate: string, running: boolean) => `${rate} % davon ${running ? 'sparst du' : 'hast du gespart'}.`,
		stateRunning: (today: Month) =>
			`Stand ${month(today)}. Die restlichen Monate sind mit dem heutigen Budget gerechnet.`,
		stateDone: 'Alle Beträge pro Jahr und dein Anteil. Änderungen unter dem Jahr sind anteilig eingerechnet.',
		figures: 'Zahlen des Jahres',
		comparedTo: (delta: string, year: number) => `${delta} gegenüber ${year}`,
		rateSplit: (planned: string, leftover: string) => `${planned} % gezielt, ${leftover} % übrig`,
		excluded: (list: string) => `Nicht eingerechnet: ${list}.`,
		perYear: 'CHF pro Jahr',
		amount: 'Betrag',
		ofSalary: 'vom Lohn',
		versus: (year: number) => `zu ${year}`,
		noComparison: (year: number) => `Für ${year} gibt es keine Zahlen zum Vergleichen.`,
		noChanges: (year: number) => `Gegenüber ${year} hat sich kein Posten um mehr als 24 Franken im Jahr verändert.`,
		assets: 'Vermögen',
		assetsAt: (m: Month) => `Stand ${month(m)}.`,
		assetsAtEnd: (year: number) => `Stand am 31. Dezember ${year}.`,
		paidIn: (amount: string, since: Month) => `bei ${amount} eingezahlt, seit ${month(since, true)}`,
		checkIns: 'Check-ins',
		printedOn: (day: string) => `Batzen, gedruckt am ${day}`
	},

	planning: {
		title: 'Planen',
		newGoal: 'Neues Ziel',
		noGoals: 'Wofür sparst du?',
		oneReached: (name: string) => `Dein Ziel «${name}» ist erreicht.`,
		oneOnTrack: (name: string) => `Du bist mit «${name}» auf Kurs.`,
		oneTooSlow: (name: string) => `Für «${name}» reicht das Spartempo noch nicht.`,
		allOnTrack: (n: number) => `Alle ${n} Ziele sind auf Kurs.`,
		noneOnTrack: (n: number) => `Für keines deiner ${n} Ziele reicht das Spartempo.`,
		someOnTrack: (some: number, n: number) => `${some} von ${n} Zielen ${some === 1 ? 'ist' : 'sind'} auf Kurs.`,
		state: { reached: 'Erreicht', onTrack: 'Auf Kurs', missed: 'Verpasst', behind: 'Zu langsam' },
		progress: (name: string) => `Fortschritt ${name}`,
		of: (target: string) => `von ${target}`,
		until: (due: Month) => `, bis ${month(due)}`,
		reached: (current: string, target: string) => `Erreicht: ${current} von ${target} Franken.`,
		missed: (due: Month, remaining: string) => `Der ${month(due)} ist vorbei, es fehlen noch ${remaining} Franken.`,
		need: (due: Month, remaining: string, monthly: string) =>
			`Bis ${month(due)} fehlen ${remaining} Franken, also ${monthly} im Monat.`,
		noPace: 'Im Moment fliesst nichts in dieses Ziel.',
		paceLeft: (amount: string) => `Dafür bleiben ${amount}`,
		paceSaved: (amount: string) => `Du sparst ${amount}`,
		early: (reachedBy: Month) => `, damit ist es schon im ${month(reachedBy)} erreicht`,
		late: (reachedBy: Month) => `, damit dauert es bis ${month(reachedBy)}`,
		how: 'So wird gerechnet',
		basis: (today: Month) => `Gerechnet mit deinem Budget von ${month(today)}, ohne Marktgewinne.`,
		sharedPace: 'Ziele ohne eigenen Sparposten teilen sich, was frei bleibt; das frühere Ziel geht vor.',
		goalsIntro:
			'Gib einem Betrag ein Datum, zum Beispiel 8’000 Franken für eine Reise bis nächsten Sommer. Batzen rechnet aus, ob dein Spartempo reicht und wann du das Ziel erreichst.',
		stateBalance: (asset: string) => `Stand: Saldo von ${asset}`,
		stateByHand: 'Stand von Hand eingetragen',
		pace: (source: string) => `. Spartempo: ${source}`,
		paceItems: (asset: string) => `Sparposten für ${asset}`,
		paceShare: 'dein Anteil an dem, was frei bleibt',
		paceFree: 'was frei bleibt, plus Sparposten ohne Anlage',
		scenarios: 'Was wäre wenn',
		changes: (n: number) => count(n, 'Änderung', 'Änderungen'),
		left: (amount: string) => `${amount} frei`,
		missing: (amount: string) => `${amount} fehlen`,
		perMonth: (delta: string) => `${delta} im Monat`,
		scenariosIntro: 'Spiel Änderungen durch, etwa ein kleineres Pensum oder einen Umzug. Dein Budget bleibt, wie es ist.',
		newScenario: 'Neues Szenario',
		scenarioPlaceholder: 'z. B. 80 % Pensum',
		create: 'Anlegen'
	},

	goal: {
		created: 'Ziel erfasst',
		name: 'Wofür',
		namePlaceholder: 'z. B. Reise nach Japan',
		target: 'Zielbetrag in CHF',
		due: 'Bis wann',
		progress: 'Fortschritt',
		byHand: 'Von Hand eintragen',
		balanceOf: (asset: string) => `Saldo von ${asset}`,
		balanceHint:
			'Der Saldo zählt als Stand. Fliesst ein Sparposten in diese Anlage, ist er das Spartempo, sonst das, was jeden Monat frei bleibt.',
		byHandHint: 'Verglichen wird mit dem, was jeden Monat frei bleibt, plus Sparposten, die in keine Anlage fliessen.',
		saved: 'Bereits gespart in CHF',
		create: 'Ziel erfassen',
		remove: 'Ziel löschen'
	},

	scenario: {
		copyName: (name: string) => `${name} (Kopie)`,
		rename: 'Szenario umbenennen',
		renameShort: 'Umbenennen',
		whatIsLeft: 'Was frei bleibt',
		today: (amount: string, delta: string) => `heute ${amount}, ${delta}`,
		noChanges: 'noch keine Änderungen, gleich wie heute',
		withScenario: 'Mit diesem Szenario',
		changes: 'Änderungen',
		dropped: 'fällt weg',
		percent: (value: number) => `${value} % des heutigen Betrags`,
		newAmount: (amount: string) => `neuer Betrag ${amount}`,
		deletedEntry: 'Gelöschter Eintrag',
		deletedItem: 'Posten, gibt es nicht mehr',
		deletedIncome: 'Einkommen, gibt es nicht mehr',
		inactive: 'im Moment nicht aktiv, ohne Wirkung',
		addChange: 'Änderung hinzufügen',
		removeChange: 'Änderung entfernen',
		newChange: 'Neue Änderung',
		editChange: 'Änderung bearbeiten',
		comparison: 'Im Vergleich',
		comparisonAnswer: 'Zeile für Zeile',
		scenario: 'Szenario',
		months: (value: string) => `${value} Mt.`,
		comparisonHint: (period: string) => `CHF ${period}. Notgroschen: heutiges Geld auf Konten geteilt durch die Ausgaben.`,
		copy: 'Szenario kopieren',
		remove: 'Szenario löschen'
	},

	change: {
		added: 'Änderung hinzugefügt',
		what: 'Was ändert sich',
		choose: 'Bitte wählen',
		addGroup: 'Neu dazu',
		mode: 'Art der Änderung',
		percent: 'In Prozent',
		amount: 'Neuer Betrag',
		remove: 'Fällt weg',
		today: (amount: string) => `Heute ${amount}`,
		percentLabel: 'Prozent vom heutigen Betrag',
		amountLabel: (interval: string) => `Neuer Betrag in CHF, ${interval}`,
		previewRemove: (before: string) => `Fällt weg: ${before} Franken im Monat.`,
		preview: (after: string, before: string, mine: boolean) =>
			`Entspricht ${after} statt ${before} Franken im Monat${mine ? ' für dich' : ''}.`,
		itemPlaceholder: 'z. B. GA 2. Klasse',
		incomePlaceholder: 'z. B. Nebenjob'
	},

	checkIn: {
		title: 'Check-in',
		last: (ago: number, asOf: Month) => `Der letzte war ${monthsAgo(ago)}, im ${month(asOf)}.`,
		first: 'Prüfe deine Zahlen in ein paar Minuten.',
		intro:
			'Geh deine Posten und Konten einmal durch und bestätige oder korrigiere sie. Was du änderst, gilt ab dem gewählten Monat.',
		asOf: 'Stand per',
		asOfHint: 'Ein früherer Monat, zum Beispiel Januar 2021, erfasst vergangene Jahre nach.',
		start: (n: number) => `${n} Einträge durchgehen`,
		noItemsBefore: 'Erfasse zuerst ein paar',
		noItemsAfter: '.',
		previous: 'Bisherige Check-ins',
		back: 'Zurück',
		backTitle: 'Zurück (Esc)',
		heading: (asOf: Month) => `Check-in ${month(asOf, true)}`,
		position: (i: number, n: number) => `, ${i} von ${n}`,
		assetGroup: (type: string) => `Vermögen, ${type}`,
		estimated: (text: string) => `Geschätzt ${text}`,
		balance: (amount: string) => `Saldo ${amount}`,
		thisMonth: ', diesen Monat erfasst',
		since: (from: Month) => `, von ${month(from)}`,
		noAmount: 'Für diesen Monat ist kein Betrag erfasst.',
		noBalance: 'Für diesen Monat ist kein Saldo erfasst.',
		apply: 'Übernehmen',
		keep: 'Stimmt so',
		enterKey: 'Enter',
		otherAmount: 'Anderer Betrag',
		newBalance: 'Neuer Saldo',
		enterAmount: 'Betrag eintragen',
		enterBalance: 'Saldo eintragen',
		didNotExist: 'Gab es damals nicht',
		skip: 'Überspringen',
		allFine: 'Alles stimmt',
		changes: (n: number, from: Month) => `${count(n, 'Änderung', 'Änderungen')} ab ${month(from)}`,
		sinceMonth: (since: Month) => `seit ${month(since)}`,
		note: 'Notiz zu diesem Check-in',
		notePlaceholder: 'Zum Beispiel: Franchise Krankenkasse auf 300 gesenkt, deshalb höhere Prämie.',
		doneBefore: (year: string) =>
			`Du findest den Stand danach in der Übersicht beim Jahr ${year}. Fehlt ein Posten? Neue erfasst du unter`,
		doneAfter: '.',
		finish: 'Check-in abschliessen',
		finished: 'Check-in abgeschlossen',
		paidInQuestion: (since: Month) => `Wie viel hast du seit dem Check-in im ${month(since)} eingezahlt?`,
		paidIn: 'Eingezahlt in CHF',
		paidInHint: (planned: string) =>
			`Laut Budget wären es ca. ${planned} Franken. Trag ein, was du wirklich eingezahlt hast, auch wenn es 0 ist.`,
		marketBefore: (change: string) => `Saldo ${change}, davon Markt`,
		next: 'Weiter',
		editNotePlaceholder: 'Zum Beispiel: Franchise Krankenkasse auf 300 gesenkt.',
		remove: 'Check-in löschen',
		noNote: 'Keine Notiz.',
		recordedOn: (day: string) => `Erfasst am ${day}`,
		editNote: 'Notiz bearbeiten'
	},

	more: {
		title: 'Mehr',
		historyHint: 'Jahre vergleichen, Jahresrückblick',
		planningHint: 'Sparziele und Was wäre wenn',
		settingsHint: 'Kategorien, Daten, Konto, Benutzer',
		account: (username: string, version: string) => `Angemeldet als ${username}. Version ${version}`
	},

	settings: {
		title: 'Einstellungen',
		logout: 'Abmelden',
		themeAnswer: { system: 'wie das Gerät', light: 'hell', dark: 'dunkel' },
		themeHint: 'System folgt der Einstellung deines Geräts.',

		categories: 'Kategorien',
		categoriesHint: 'Die Reihenfolge bestimmt die Anordnung im Einkommensband.',
		chooseColor: 'Farbe wählen',
		color: 'Farbe',
		colorNumber: (n: number) => `Farbe ${n}`,
		categoryName: 'Name der Kategorie',
		itemCount: (n: number) => `${n} Posten`,
		up: 'Nach oben',
		down: 'Nach unten',
		removeCategory: 'Kategorie löschen',
		newCategory: 'Neue Kategorie',

		data: 'Daten',
		dataIntro:
			'Alles liegt in einer Datei auf deinem Server. Der Export ist eine Sicherung zum Mitnehmen, die du hier wiederherstellen kannst.',
		backupCheck: 'Sicherung prüfen',
		backupOn: (day: string) => `gesichert am ${day}`,
		backupNone: 'noch keine Sicherung',
		backupRule: (hour: number, keep: number) =>
			`Jede Nacht ab ${hour}:00 Uhr entsteht eine Sicherung der Datenbank. Die letzten ${keep} bleiben erhalten.`,
		backupLatest: (day: string, time: string, n: number) =>
			`Letzte Sicherung am ${day} um ${time} Uhr, ${n === 1 ? 'eine Sicherung' : `${n} Sicherungen`} vorhanden.`,
		backupMissing: 'Noch keine Sicherung vorhanden.',
		backupFailed: (reason: string) =>
			`Die letzte Sicherung ist fehlgeschlagen (${reason}). Prüfe, ob der Sicherungsordner erreichbar ist.`,
		backupStale: 'Die letzte Sicherung ist älter als zwei Tage. Läuft der Server und ist der Sicherungsordner erreichbar?',
		backupNow: 'Jetzt sichern',
		backupOff:
			'Automatische Sicherungen sind nicht eingerichtet. Sie werden auf dem Server mit der Einstellung BACKUP_DIR eingeschaltet.',
		export: 'Als JSON exportieren',
		restoreIntro:
			'Wiederherstellen ersetzt alle Kategorien, Posten, Einkommen, Anlagen, Check-ins, Ziele und Szenarien durch den Stand einer Exportdatei. Benutzer und Passwörter bleiben, wie sie sind.',
		chooseFile: 'Exportdatei wählen',
		restore: 'Wiederherstellen',
		restoreConfirm: (file: string | undefined) => `Alle Einträge durch den Stand aus «${file}» ersetzen?`,
		sampleIntro: 'Beispieldaten ersetzen alle deine Einträge durch erfundene Zahlen von 2023 bis 2026.',
		sample: 'Beispieldaten laden',
		sampleConfirm: 'Alle Einträge durch Beispieldaten ersetzen?',
		/** Typed to confirm; the server compares it as well */
		confirmWord: CONFIRM_WORD,
		resetLabel: `Alle Daten löschen. Tippe ${CONFIRM_WORD} ein, um zu bestätigen.`,
		reset: 'Alle Daten löschen',

		account: 'Konto',
		loggedInAs: (username: string) => `Angemeldet als ${username}.`,
		stayHint: (days: number) => `Du bleibst angemeldet, solange du Batzen mindestens alle ${days} Tage öffnest.`,
		signOutOthers: (n: number) => `${count(n, 'anderes Gerät', 'andere Geräte')} abmelden`,
		othersSignedOut: 'Andere Geräte abgemeldet',
		currentPassword: 'Aktuelles Passwort',
		newPassword: 'Neues Passwort',
		newPasswordHint: 'Mindestens 10 Zeichen. Andere Geräte werden danach abgemeldet, API-Schlüssel bleiben gültig.',
		repeatPassword: 'Neues Passwort wiederholen',
		changePassword: 'Passwort ändern',

		users: 'Benutzer',
		usersIntro: 'Alle Benutzer sehen und bearbeiten dasselbe Budget.',
		you: 'du',
		lastLogin: (day: string) => `Zuletzt angemeldet am ${day}`,
		neverLoggedIn: 'Noch nie angemeldet',
		removeUser: (username: string) => `Benutzer ${username} löschen`,
		removeUserConfirm: (username: string) =>
			`«${username}» löschen? Die Budgetdaten bleiben erhalten, seine API-Schlüssel enden. Bestätige mit deinem Passwort.`,
		remove: 'Löschen',
		username: 'Benutzername',
		startPassword: 'Startpasswort',
		ownPassword: 'Dein Passwort',
		ownPasswordLabel: 'Dein Passwort zur Bestätigung',
		addUserHint:
			'Das Startpasswort (mindestens 10 Zeichen) kann die Person danach selbst ändern. Zur Bestätigung braucht es dein eigenes Passwort.'
	},

	/** Keys with which other programs read */
	keys: {
		title: 'API-Schlüssel',
		intro: 'Für andere Programme. Jedes bekommt einen eigenen, dein Passwort erfährt keines.',
		used: (day: string, time: string) => `zuletzt benutzt am ${day}, ${time}`,
		unused: 'noch nie benutzt',
		/** `other` is the user who created it, unless it was the own one */
		details: (day: string, other: string | null, name: string) =>
			`Erstellt am ${day}${other ? ` von «${other}»` : ''}. Nach dem Widerrufen kommt «${name}» sofort nicht mehr an deine Zahlen.`,
		revoke: 'Schlüssel widerrufen',
		revoked: (name: string) => `«${name}» widerrufen`,
		new: 'Neuer Schlüssel',
		name: 'Für welches Programm?',
		namePlaceholder: 'z. B. life-hub',
		sees: 'Sieht: was im Monat frei bleibt, die nächsten Rechnungen und ob ein Check-in fällig ist. Ändern kann er nichts.',
		never: 'Nie: Einkommen, Vermögen, Notizen, Check-ins, Konto.',
		create: 'Schlüssel erstellen',
		createdTitle: (name: string) => `Schlüssel «${name}»`,
		createdHint: 'Kopiere ihn jetzt. Er wird nur dieses eine Mal gezeigt.',
		copy: 'Kopieren',
		copied: 'Kopiert',
		copyFailed: 'Kopieren geht hier nicht. Markiere den Schlüssel und kopiere ihn von Hand.',
		done: 'Fertig'
	},

	/**
	 * What the server reports. It sends only the code (the key here) and the values, see `Message` in
	 * index.ts; values are a single object.
	 */
	messages: {
		// Input
		nameMissing: 'Der Name fehlt.',
		entryNotFound: 'Eintrag nicht gefunden.',
		monthInvalid: 'Wähle einen gültigen Monat.',
		amountInvalid: ({ example }: { example: string }) => `Gib einen Betrag ein, zum Beispiel ${example}.`,
		shareInvalid: 'Gib deinen Anteil als ganze Zahl von 0 bis 100 ein.',
		percentInvalid: 'Gib eine Prozentzahl ein, zum Beispiel 80.',
		changeMissing: 'Wähle aus, was sich ändert.',
		targetMissing: 'Gib einen Zielbetrag ein, zum Beispiel 8000.',
		assetGone: 'Diese Anlage gibt es nicht mehr.',
		categoryGone: 'Diese Kategorie gibt es nicht mehr.',
		entryGone: 'Diesen Eintrag gibt es nicht mehr.',
		scenarioGone: 'Dieses Szenario gibt es nicht mehr.',
		scenarioNotFound: 'Dieses Szenario gibt es nicht.',
		yearNotFound: 'Für dieses Jahr gibt es keine Zahlen.',
		asOfInvalid: 'Ungültiger Stichtag.',
		changesUnreadable: 'Die Änderungen konnten nicht gelesen werden.',
		checkInNotFound: 'Check-in nicht gefunden.',
		categoryNameMissing: 'Gib der Kategorie einen Namen.',
		categoryInUse: 'Diese Kategorie wird noch von Posten oder einem Szenario verwendet. Ändere diese zuerst.',

		// Accounts
		tooManyAttempts: ({ seconds }: { seconds: number }) => `Zu viele Fehlversuche. Versuche es in ${seconds} Sekunden wieder.`,
		signedOut: 'Nicht gespeichert, weil du nicht angemeldet bist. Es steht noch alles da.',
		loginWrong: 'Benutzername oder Passwort ist falsch.',
		setupCodeWrong: 'Der Einmal-Code stimmt nicht.',
		usernameInvalid: 'Der Benutzername braucht 2 bis 32 Zeichen: Buchstaben a–z, Ziffern, Punkt, Binde- oder Unterstrich.',
		passwordTooShort: ({ min }: { min: number }) => `Das Passwort braucht mindestens ${min} Zeichen.`,
		passwordTooLong: 'Das Passwort darf höchstens 200 Zeichen lang sein.',
		passwordsDiffer: 'Die beiden Passwörter stimmen nicht überein.',
		currentPasswordWrong: 'Das aktuelle Passwort stimmt nicht.',
		ownPasswordWrong: 'Dein Passwort stimmt nicht.',
		passwordChanged: 'Passwort geändert. Andere Geräte sind jetzt abgemeldet.',
		userExists: ({ username }: { username: string }) => `Den Benutzer «${username}» gibt es schon.`,
		userAdded: ({ username }: { username: string }) => `Benutzer «${username}» hinzugefügt.`,
		ownAccount: 'Du kannst dein eigenes Konto nicht löschen.',
		lastAccount: 'Das letzte Konto kann nicht gelöscht werden.',

		tooManyKeys: 'Es gibt schon sehr viele Schlüssel. Widerrufe zuerst einen, den du nicht mehr brauchst.',
		keyGone: 'Diesen Schlüssel gibt es nicht mehr.',

		// Data
		backedUp: ({ file }: { file: string }) => `Gesichert als ${file}.`,
		fileMissing: 'Wähle eine Exportdatei aus.',
		notAnExport: 'Diese Datei ist kein Batzen-Export.',
		/** `at` is the path in the file, e.g. "items[3].name" */
		exportDamaged: ({ at }: { at: string }) => `Der Export ist unvollständig oder beschädigt (${at}).`,
		/** `day` is the day of the export ('YYYY-MM-DD'), null when the file does not say */
		dataRestored: ({ day, items, incomes, checkIns }: { day: string | null; items: number; incomes: number; checkIns: number }) =>
			`Stand${day ? ` vom ${date(new Date(`${day}T12:00`))}` : ''} wiederhergestellt: ${count(items, 'Posten', 'Posten')}, ${count(incomes, 'Einkommen', 'Einkommen')} und ${count(checkIns, 'Check-in', 'Check-ins')}.`,
		confirmWordMissing: `Tippe ${CONFIRM_WORD} ein, um alle Daten zu entfernen.`,

		// Deleted, with the offer to undo
		deletedNamed: ({ name }: { name: string }) => `«${name}» gelöscht`,
		deletedVersion: ({ from }: { from: Month }) => `Eintrag ab ${month(from)} gelöscht`,
		deletedCheckIn: ({ asOf }: { asOf: Month }) => `Check-in ${month(asOf)} gelöscht`,
		deleted: 'Gelöscht',
		changeRemoved: 'Änderung entfernt'
	}
};

/** The shape every other language has to fill completely */
export type Texts = typeof de;
