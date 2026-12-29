import { dueMonthsOfYear, type AssetType, type IncomeType, type Interval, type ItemKind, type ItemVersion, type Month } from '#lib/domain.ts';
import type { Texts } from './de.ts';

/**
 * Every English text of the app, with the same keys as de.ts. Plain English for people in Switzerland:
 * pillar 3a, pension fund, 13th salary, amounts in CHF.
 */

const LOCALE = 'en-CH';

const months = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December'
];

/** '2025-03' as "March 2025", or "Mar 2025" */
const month = (value: Month, short = false): string => {
	const [y, m] = value.split('-').map(Number);
	return `${short ? months[m - 1].slice(0, 3) : months[m - 1]} ${y}`;
};

const interval: Record<Interval, string> = {
	monthly: 'monthly',
	quarterly: 'quarterly',
	semiannual: 'half-yearly',
	yearly: 'yearly'
};

const kind: Record<ItemKind, string> = { fixed: 'Fixed', variable: 'Variable', saving: 'Saving' };

const incomeType: Record<IncomeType, string> = {
	salary: 'Salary',
	other: 'Other income',
	bonus: 'Bonus',
	expenses: 'Expense allowance'
};

const assetType: Record<AssetType, string> = {
	account: 'Account / savings account',
	pillar3a: 'Pillar 3a',
	pension: 'Pension fund (2nd pillar)',
	securities: 'Securities account',
	crypto: 'Crypto',
	other: 'Other'
};

/** "due in March" or "due in Feb, May, Aug, Nov"; null without a due month. */
const due = (v: Pick<ItemVersion, 'interval' | 'dueMonth'>): string | null => {
	const list = dueMonthsOfYear(v);
	if (!list.length) return null;
	if (list.length === 1) return `due in ${months[list[0] - 1]}`;
	return `due in ${list.map((m) => months[m - 1].slice(0, 3)).join(', ')}`;
};

/** "this month", "a month ago", "5 months ago", "2 years ago" */
const monthsAgo = (n: number): string => {
	if (n <= 0) return 'this month';
	if (n === 1) return 'a month ago';
	if (n < 24) return `${n} months ago`;
	return `${Math.floor(n / 12)} years ago`;
};

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "29 December 2026" */
const date = (d: Date): string => d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' });

const CONFIRM_WORD = 'DELETE';

export const en: Texts = {
	locale: LOCALE,

	months,
	month,
	date,
	dateShort: (d) => d.toLocaleDateString(LOCALE),
	time: (d) => d.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' }),
	interval,
	kind,
	incomeType,
	assetType,
	due,
	monthsAgo,
	period: { month: 'per month', year: 'per year' },
	defaultCategories: [
		'Housing',
		'Taxes',
		'Insurance & health',
		'Food & everyday',
		'Transport',
		'Subscriptions & media',
		'Leisure',
		'Savings & retirement'
	],

	common: {
		save: 'Save',
		saved: 'Saved',
		saveFailed: 'Could not save.',
		cancel: 'Cancel',
		close: 'Close',
		change: 'Change',
		add: 'Add',
		name: 'Name',
		note: 'Note',
		noNote: 'No note',
		kind: 'Type',
		category: 'Category',
		details: 'Details',
		row: 'Row',
		income: 'Income',
		spending: 'Spending',
		fixed: 'Fixed costs',
		variable: 'Variable costs',
		saving: 'Saving',
		free: 'Left over',
		savingsRate: 'Savings rate',
		freelyAvailable: 'Available',
		tied: 'Tied up',
		emergencyFund: 'Emergency fund',
		market: 'Market',
		total: 'Total',
		difference: 'Difference',
		today: 'Today',
		itemsLink: 'Items',
		contributionsAndMarket: 'Contributions and market',
		biggestChanges: 'Biggest changes',
		byCategory: 'By category',
		firstItem: 'Add your first item',
		noFigures: 'No figures yet',
		left: 'left',
		tooMuch: 'short',
		myShare: (percent) => `your share ${percent} %`,
		thirteenTimes: '13 times',
		thirteenTimesAYear: '13 times a year',
		notInBudget: 'not in the budget',
		new: (amount) => `new, ${amount}`,
		dropped: (amount) => `gone, ${amount}`,
		fromTo: (before, after) => `${before} to ${after}`,
		points: (value) => `${value} pts`,
		months: (value) => `${value} months`,
		sinceEndOf: (delta, year) => `${delta} since the end of ${year}`,
		chfPer: (period) => `CHF ${period}`
	},

	nav: {
		label: 'Main navigation',
		skip: 'Skip to content',
		home: 'Batzen, to the overview',
		overview: 'Overview',
		items: 'Items',
		assets: 'Assets',
		history: 'History',
		planning: 'Planning',
		checkIn: 'Check-in',
		settings: 'Settings',
		more: 'More',
		due: ', due',
		backTo: (page) => `Back to ${page}`
	},

	privacy: { hide: 'Hide amounts', show: 'Show amounts' },

	theme: {
		label: 'Appearance',
		system: 'System',
		light: 'Light',
		dark: 'Dark',
		useLight: 'Use the light theme',
		useDark: 'Use the dark theme'
	},

	language: { label: 'Language / Sprache', name: 'English' },

	unsaved: 'Discard unsaved changes?',

	undo: {
		button: 'Undo',
		close: 'Close message',
		restored: 'Restored',
		conflict: 'Not restored: something it belongs to has changed since.',
		gone: 'Not restored: this only works shortly after deleting.',
		failed: 'Not restored. Try a backup instead.'
	},

	login: {
		title: 'Log in',
		intro: 'Log in to see your figures.',
		username: 'Username',
		password: 'Password',
		submit: 'Log in'
	},

	session: {
		title: 'Please log in again',
		text: 'Your login has expired. After logging in you continue right here, nothing is lost.',
		other: (now, before) => `“${now}” is now logged in in this browser. Log in as “${before}” to continue right here.`,
		otherHint: 'With another user the page is loaded again. Anything you have not saved here is then lost.',
		later: 'Later',
		unreachable: 'The server does not answer. Please try again.'
	},

	setup: {
		title: 'Set up your account',
		intro: 'You will use it to log in from now on. Any entries you already have are kept.',
		code: 'One-time code from the server',
		codePlaceholder: 'ABCD-2345',
		codeHint: 'It is in the file “setup-code” next to the database and only works for the first account.',
		passwordHint: 'At least 10 characters.',
		repeat: 'Repeat password',
		submit: 'Create account'
	},

	periodLabel: 'Period',

	monthField: { month: 'Month', year: 'Year' },

	yearSwitch: { label: 'Choose a year', year: (year) => `Year ${year}` },

	amount: {
		amount: 'Amount in CHF',
		balance: 'Balance in CHF',
		interval: 'How often',
		due: 'Due in',
		noDue: 'Not specified',
		dueHint: 'Optional. With a month, the bill appears in the calendar in the overview.',
		dueOnce: 'The bill then appears in the calendar in the overview.',
		dueSeveral: (list) => {
			const names = list.map((m) => months[m - 1]);
			return `That is ${names.slice(0, -1).join(', ')} and ${names.at(-1)}.`;
		},
		shared: 'Shared costs',
		share: 'Your share in %',
		thirteenth: 'With a 13th salary',
		notePlaceholder: 'Provider, contract number, what is included …',
		noteHint: 'Optional. Applies from the chosen month until a later entry replaces it.',
		preview: (amount, mine) => `That is ${amount} francs per month${mine ? ' for you' : ''}.`
	},

	version: {
		end: { item: 'Mark as ended', income: 'Mark as ended', asset: 'Mark as closed' },
		ended: { item: 'ended', income: 'ended', asset: 'closed' },
		endedMessage: { item: 'Ended', income: 'Ended', asset: 'Closed' },
		endFrom: { item: 'Ended from', income: 'Ended from', asset: 'Closed from' },
		validFrom: 'Applies from',
		balanceOf: (from) => `Balance from ${month(from)}`,
		mineMonthly: 'per month for you',
		noAmount: 'No amount applies today.',
		noBalance: 'No balance applies today.',
		newAmount: 'New amount',
		newBalance: 'New balance',
		history: 'History',
		entries: (n) => count(n, 'entry', 'entries'),
		edit: (from) => `Edit entry from ${month(from)}`,
		from: (from) => `from ${month(from)}`,
		remove: 'Delete entry',
		hint: 'Each entry applies from its month until the next one. You can add older ones later.'
	},

	band: { label: (segments) => `How your income is split: ${segments}` },

	flow: {
		label: 'Flow of your income into spending, saving and what is left over. The list shows the same amounts.',
		deficit: 'Shortfall',
		ofIncome: (percent) => `${percent} of income`
	},

	categoryList: {
		ofSalary: (percent) => `${percent} of income`,
		approx: (amount) => `about ${amount}`,
		inactive: 'no longer active',
		sort: 'Sort',
		order: 'Default',
		amount: 'Amount',
		ascending: (key) => `${key}, ascending`,
		descending: (key) => `${key}, descending`
	},

	performance: {
		row: (change, paidIn) => `Balance ${change}, paid in ${paidIn}`,
		total: 'Together',
		hint: 'The amount on the right is the market: how the balance changed without your contributions. That means interest, dividends, gains and losses, minus fees.'
	},

	yearChart: {
		label: 'Spending by category and income per year. The table below shows the same figures.',
		income: (year) => `Income ${year}`
	},

	verdict: {
		spendingSame: 'your spending stayed about the same',
		spendingUp: (amount) => `your spending went up by ${amount} francs`,
		spendingDown: (amount) => `your spending went down by ${amount} francs`,
		incomeUp: (amount, spending) => `Your income went up by ${amount} francs per month, ${spending}.`,
		incomeDown: (amount, spending) => `Your income went down by ${amount} francs per month, ${spending}.`,
		incomeSame: (spending) => `Your income stayed about the same, ${spending}.`,
		faster: 'Your spending is growing faster than your income.',
		almostAll: 'Almost all of the increase goes into higher spending.',
		part: (percent) => `About ${percent} % of the increase goes into higher spending.`,
		mostStays: 'You keep most of the increase.'
	},

	overview: {
		title: 'Overview',
		emptyIntro:
			'Enter your regular costs and your income once. After that, a short check-in a few times a year is enough.',
		trySample: 'Try it with sample data',
		state: 'As of',
		wholeYear: 'Whole year',
		checkInOf: (asOf) => `Check-in ${month(asOf)}`,
		stateAt: (asOf) => `As of the check-in in ${month(asOf)}`,
		budgetOf: (year) => `Budget ${year}`,
		noIncomeThen: 'There was no income entered at that time.',
		noIncome: (year) => `There is no income entered for ${year} yet.`,
		addIncome: 'Add income',
		ofIncome: (amount) => `of ${amount} francs`,
		variable: 'Variable',
		aside: 'Savings rate and what is not counted',
		rateBefore: 'You save',
		rateSplit: (planned, leftover) => `: ${planned} % on purpose and ${leftover} % is simply left over`,
		thirteenth: (amount) => `On top of that comes the 13th salary of ${amount} a year. It is not part of the monthly budget.`,
		excluded: (list) => `Not counted: ${list} per year.`,
		checkInDue: 'Check-in due',
		where: 'Where it goes',
		mostFor: (category) => `most for ${category}`,
		view: 'View',
		list: 'List',
		flow: 'Flow',
		assets: 'Assets',
		sinceCheckIn: (delta) => `${delta} since the last check-in`,
		tiedHint: 'Pillar 3a and pension fund',
		emergencyHint: 'Accounts divided by spending',
		allAccounts: 'All accounts',
		marketSince: (asOf) => `Market since ${month(asOf)}`,
		bills: 'Bills',
		nextBill: (name) => `next: ${name}`,
		setAsideBefore: 'Put aside',
		setAsideAmount: (amount) => `${amount} francs`,
		setAsideAfter: 'every month, and every bill that is not monthly is covered.',
		showYear: 'Show the whole year',
		comparison: 'Comparison',
		comparedTo: (year) => `Compared with ${year}`,
		comparedToCheckIn: (asOf) => `Compared with the check-in in ${month(asOf)}`,
		comparedToPrevious: 'Compared with the previous check-in',
		sameLeft: 'the same left over',
		moreLeft: (amount) => `${amount} more left over`,
		lessLeft: (amount) => `${amount} less left over`,
		firstCheckIn: 'This is the first check-in. From the next one on, you will see here what has changed in between.',
		noComparison: (year) =>
			`Once there are figures for ${year}, you will see here whether your spending is growing faster than your income. You can add earlier years with a check-in.`,
		topItems: 'Your biggest items',
		topItemsHint: 'And how many days a year you work for them.',
		workdays: (days) => `${days} working days`,
		workdaysHint: (days) => `Based on ${days} working days a year and your net income.`,
		review: 'Looking back',
		reviewAnswer: 'Check-ins and year review',
		yearReview: (year) => `Year review ${year}`,
		printable: 'One page to print'
	},

	bills: {
		label: 'Bills due per month and the amount you put aside every month. The list below shows the same bills.',
		monthLabel: (name, due, setAside) =>
			`${name}: ${due === null ? 'nothing due' : `CHF ${due} due`}, CHF ${setAside} put aside`,
		due: (amount) => `CHF ${amount} due`,
		nothingDue: 'Nothing due',
		more: (n) => `and ${n} more`,
		legend: 'Bills due, your share',
		setAside: 'Put aside every month',
		target: (name) => `Should be set aside by the end of ${name}`,
		targetWithout: (n) => `Without ${count(n, 'item', 'items')} that ${n === 1 ? 'has' : 'have'} no due month`,
		peak: 'Most expensive month',
		myShareOf: (total) => `your share of ${total}`,
		notReserved: 'not put aside for',
		undated: (names) => `Not in the calendar, because they have no due month: ${names}.`,
		addMonth: 'Add a month'
	},

	items: {
		title: 'Items',
		new: 'New item',
		newIncome: 'New income',
		addIncomeShort: 'Income',
		view: 'View',
		share: 'Share',
		mineShort: 'my share',
		totalShort: 'total',
		mine: 'My share',
		total: 'Total',
		dueIn: (interval, m) => `${interval} in ${months[m - 1]}`,
		changesFrom: (from) => `changes from ${month(from)}`,
		none: 'No items yet.',
		inactive: (n) => `No longer active (${n})`,
		startsIn: (from) => `starts ${month(from)}`,
		since: (from) => `since ${month(from)}`,
		noAmount: 'no amount',
		noIncome: 'No income entered yet. With your salary, the overview shows what is left over.',
		addIncome: 'Add income'
	},

	item: {
		created: 'Item added',
		kindHint: {
			fixed: 'Fixed amounts such as rent, subscriptions or insurance.',
			variable: 'Estimates such as groceries or going out. A rough figure is enough.',
			saving: 'Money you put aside: pillar 3a, ETF, savings account.'
		},
		namePlaceholder: 'e.g. Health insurance',
		asset: 'Goes into',
		noAsset: 'No asset',
		assetHint: 'The check-in then asks how much you paid in and shows how much the market added.',
		since: 'Since when',
		reserve: 'Put money aside for it every month',
		reserveHint: 'Turn this off if you pay for it another way, for example with your bonus.',
		create: 'Add item',
		remove: 'Delete item'
	},

	income: {
		created: 'Income added',
		namePlaceholder: 'e.g. Salary',
		counted: 'Count it in the budget',
		countedHint: 'Part of the income that your spending is taken from.',
		notCountedHint: 'Shown separately, for example a bonus you do not rely on.',
		since: 'Since when',
		create: 'Add income',
		remove: 'Delete income'
	},

	assets: {
		title: 'Assets',
		new: 'New asset',
		empty: 'No accounts or investments yet',
		emptyIntro:
			'Enter your accounts, pillar 3a, pension fund and investments with their current balance. You confirm the balances at each check-in, so a history builds up over time.',
		first: 'Add your first asset',
		at: (m) => `Assets ${month(m)}`,
		noBalance: (m) => `There is no balance entered for ${month(m)}.`,
		freePart: (amount) => `${amount} francs of it available`,
		allFree: 'francs, all of it available',
		cash: 'In accounts',
		otherFree: 'Other available',
		free: 'Available',
		list: 'Accounts and investments',
		newBalanceFrom: (from) => `new balance from ${month(from)}`,
		split: 'Breakdown',
		mostly: (type) => `mostly ${type}`,
		byType: 'By type',
		tied: 'tied up',
		byProvider: 'By provider',
		noProvider: 'No provider',
		noEmergencyFund: 'none yet',
		emergencyNoSpending: 'Once you have entered your spending, you will see here how long the money in your accounts would last.',
		emergencyNoCash: 'There is no money in your accounts. Only accounts and savings accounts count towards the emergency fund.',
		emergency: (spending) =>
			`This is how long the money in your accounts and savings accounts lasts if you keep spending ${spending} francs per month and save nothing.`,
		fromMarket: (delta) => `${delta} from the market`,
		between: (from, to) => `From the check-in in ${month(from)} to ${month(to)}`,
		yearEnd: 'Assets at year end',
		state: 'Date',
		endOfYear: (year) => `31.12.${year}`,
		yearEndHint:
			'As of 31 December, for example for your tax return. The current year shows today’s balances. If a balance is missing, the last one before it counts.',
		inactive: 'Closed or not opened yet',
		opensIn: (from) => `from ${month(from)}`,
		closedIn: (from) => `closed ${month(from)}`
	},

	asset: {
		created: 'Asset added',
		tiedHint: 'Tied up: part of your assets, but not available.',
		cashHint: 'Counts towards the emergency fund.',
		freeHint: 'Available, but does not count towards the emergency fund.',
		namePlaceholder: 'e.g. Savings account',
		provider: 'Where is the money?',
		providerPlaceholder: 'e.g. Kantonalbank, VIAC, Swissquote',
		note: 'Note on what is inside',
		notePlaceholder: 'e.g. Global ETF, Gold ETF',
		balanceAt: 'Balance as of',
		create: 'Add asset',
		remove: 'Delete asset',
		feeds: (list) =>
			`Fed by ${list
				.map((f, i) => {
					const separator = i === 0 ? '' : i === list.length - 1 ? ' and ' : ', ';
					return `${separator}${f.name} (${f.monthly === null ? 'nothing at the moment' : `${f.monthly} francs per month`})`;
				})
				.join('')}. At the check-in you confirm how much was actually paid in.`,
		linkBefore: 'Do you pay in regularly? Open the saving item under',
		linkAfter: 'and choose this asset there. The check-in then shows how much the market added.'
	},

	history: {
		title: 'History',
		empty: 'Once you have items and income, you will see here how they develop over the years.',
		headline: 'Your figures over the years',
		spendingFaster: (year) => `Since ${year}, your spending has grown faster than your income.`,
		incomeFaster: (year) => `Since ${year}, your income has grown faster than your spending.`,
		samePace: (year) => `Since ${year}, income and spending have grown at about the same pace.`,
		spendingFasterHint: 'So part of every pay rise disappears again.',
		incomeFasterHint: 'That gives you room.',
		chart: 'Chart',
		legend: 'Legend',
		figures: 'Figures per year',
		rateOf: (year, rate) => `Savings rate ${year}: ${rate} %`,
		figuresHint: (period) => `CHF ${period}. Changes during a year are counted pro rata.`,
		planned: 'of which saved on purpose',
		leftover: 'of which simply left over',
		myShare: 'your share',
		byCategoryLabel: 'By category, your share',
		review: 'Year review',
		toPrint: 'to print'
	},

	review: {
		title: (year) => `Year review ${year}`,
		print: 'Print',
		noIncome: (year) => `There is no income entered for ${year}.`,
		income: (year, amount, running) =>
			running ? `In ${year}, ${amount} francs are coming in.` : `In ${year}, ${amount} francs came in.`,
		overspent: (amount) => `You spend ${amount} francs more than comes in.`,
		saved: (rate, running) => (running ? `You save ${rate} % of it.` : `You saved ${rate} % of it.`),
		stateRunning: (today) => `As of ${month(today)}. The remaining months are based on today’s budget.`,
		stateDone: 'All amounts are per year and your share. Changes during the year are counted pro rata.',
		figures: 'Figures of the year',
		comparedTo: (delta, year) => `${delta} vs. ${year}`,
		rateSplit: (planned, leftover) => `${planned} % on purpose, ${leftover} % left over`,
		excluded: (list) => `Not counted: ${list}.`,
		perYear: 'CHF per year',
		amount: 'Amount',
		ofSalary: 'of income',
		versus: (year) => `vs. ${year}`,
		noComparison: (year) => `There are no figures for ${year} to compare with.`,
		noChanges: (year) => `No item has changed by more than 24 francs a year compared with ${year}.`,
		assets: 'Assets',
		assetsAt: (m) => `As of ${month(m)}.`,
		assetsAtEnd: (year) => `As of 31 December ${year}.`,
		paidIn: (amount, since) => `with ${amount} paid in, since ${month(since, true)}`,
		checkIns: 'Check-ins',
		printedOn: (day) => `Batzen, printed on ${day}`
	},

	planning: {
		title: 'Planning',
		newGoal: 'New goal',
		noGoals: 'What are you saving for?',
		oneReached: (name) => `You have reached your goal “${name}”.`,
		oneOnTrack: (name) => `You are on track with “${name}”.`,
		oneTooSlow: (name) => `You are not saving fast enough for “${name}” yet.`,
		allOnTrack: (n) => `All ${n} goals are on track.`,
		noneOnTrack: (n) => `None of your ${n} goals is on track.`,
		someOnTrack: (some, n) => `${some} of ${n} goals ${some === 1 ? 'is' : 'are'} on track.`,
		state: { reached: 'Reached', onTrack: 'On track', missed: 'Missed', behind: 'Too slow' },
		progress: (name) => `Progress of ${name}`,
		of: (target) => `of ${target}`,
		until: (due) => `, by ${month(due)}`,
		reached: (current, target) => `Reached: ${current} of ${target} francs.`,
		missed: (due, remaining) => `${month(due)} is over and ${remaining} francs are still missing.`,
		need: (due, remaining, monthly) => `You need ${remaining} more francs by ${month(due)}, which is ${monthly} per month.`,
		noPace: 'Nothing goes into this goal at the moment.',
		paceLeft: (amount) => `You have ${amount} left over for it`,
		paceSaved: (amount) => `You are saving ${amount}`,
		early: (reachedBy) => `, so you will get there as early as ${month(reachedBy)}`,
		late: (reachedBy) => `, so it will take until ${month(reachedBy)}`,
		how: 'How this is calculated',
		basis: (today) => `Based on your budget of ${month(today)}, without market gains.`,
		sharedPace: 'Goals without a saving item of their own share what is left over; the earlier goal comes first.',
		goalsIntro:
			'Give an amount a date, for example 8’000 francs for a trip by next summer. Batzen works out whether you are saving fast enough and when you will get there.',
		stateBalance: (asset) => `Progress: balance of ${asset}`,
		stateByHand: 'Progress entered by hand',
		pace: (source) => `. Saving: ${source}`,
		paceItems: (asset) => `saving items for ${asset}`,
		paceShare: 'your goal’s share of what is left over',
		paceFree: 'what is left over, plus saving items without an asset',
		scenarios: 'What if',
		changes: (n) => count(n, 'change', 'changes'),
		left: (amount) => `${amount} left`,
		missing: (amount) => `${amount} short`,
		perMonth: (delta) => `${delta} per month`,
		scenariosIntro: 'Try out changes such as working fewer hours or moving house. Your budget stays as it is.',
		newScenario: 'New scenario',
		scenarioPlaceholder: 'e.g. Working 80 %',
		create: 'Create'
	},

	goal: {
		created: 'Goal added',
		name: 'What for',
		namePlaceholder: 'e.g. Trip to Japan',
		target: 'Target amount in CHF',
		due: 'By when',
		progress: 'Progress',
		byHand: 'Enter by hand',
		balanceOf: (asset) => `Balance of ${asset}`,
		balanceHint:
			'The balance counts as progress. If a saving item goes into this asset, that is your saving pace; otherwise it is what is left over every month.',
		byHandHint: 'Compared with what is left over every month, plus saving items that do not go into an asset.',
		saved: 'Already saved in CHF',
		create: 'Add goal',
		remove: 'Delete goal'
	},

	scenario: {
		copyName: (name) => `${name} (copy)`,
		rename: 'Rename scenario',
		renameShort: 'Rename',
		whatIsLeft: 'What is left',
		today: (amount, delta) => `today ${amount}, ${delta}`,
		noChanges: 'no changes yet, same as today',
		withScenario: 'With this scenario',
		changes: 'Changes',
		dropped: 'dropped',
		percent: (value) => `${value} % of today’s amount`,
		newAmount: (amount) => `new amount ${amount}`,
		deletedEntry: 'Deleted entry',
		deletedItem: 'Item that no longer exists',
		deletedIncome: 'Income that no longer exists',
		inactive: 'not active at the moment, no effect',
		addChange: 'Add change',
		removeChange: 'Remove change',
		newChange: 'New change',
		editChange: 'Edit change',
		comparison: 'Comparison',
		comparisonAnswer: 'Line by line',
		scenario: 'Scenario',
		months: (value) => `${value} mo.`,
		comparisonHint: (period) => `CHF ${period}. Emergency fund: today’s money in accounts divided by spending.`,
		copy: 'Copy scenario',
		remove: 'Delete scenario'
	},

	change: {
		added: 'Change added',
		what: 'What changes',
		choose: 'Please choose',
		addGroup: 'Add new',
		mode: 'Type of change',
		percent: 'In percent',
		amount: 'New amount',
		remove: 'Drop it',
		today: (amount) => `Today ${amount}`,
		percentLabel: 'Percent of today’s amount',
		amountLabel: (interval) => `New amount in CHF, ${interval}`,
		previewRemove: (before) => `Dropped: ${before} francs per month.`,
		preview: (after, before, mine) => `That is ${after} instead of ${before} francs per month${mine ? ' for you' : ''}.`,
		itemPlaceholder: 'e.g. GA travelcard 2nd class',
		incomePlaceholder: 'e.g. Side job'
	},

	checkIn: {
		title: 'Check-in',
		last: (ago, asOf) => `The last one was ${monthsAgo(ago)}, in ${month(asOf)}.`,
		first: 'Check your figures in a few minutes.',
		intro: 'Go through your items and accounts once and confirm or correct them. What you change applies from the chosen month.',
		asOf: 'As of',
		asOfHint: 'Choose an earlier month, for example January 2021, to add past years.',
		start: (n) => `Go through ${count(n, 'entry', 'entries')}`,
		noItemsBefore: 'First add a few',
		noItemsAfter: '.',
		previous: 'Previous check-ins',
		back: 'Back',
		backTitle: 'Back (Esc)',
		heading: (asOf) => `Check-in ${month(asOf, true)}`,
		position: (i, n) => `, ${i} of ${n}`,
		assetGroup: (type) => `Assets, ${type}`,
		estimated: (text) => `Estimated ${text}`,
		balance: (amount) => `Balance ${amount}`,
		thisMonth: ', entered this month',
		since: (from) => `, from ${month(from)}`,
		noAmount: 'There is no amount entered for this month.',
		noBalance: 'There is no balance entered for this month.',
		apply: 'Apply',
		keep: 'Still correct',
		enterKey: 'Enter',
		otherAmount: 'Different amount',
		newBalance: 'New balance',
		enterAmount: 'Enter amount',
		enterBalance: 'Enter balance',
		didNotExist: 'Did not exist then',
		skip: 'Skip',
		allFine: 'Everything is correct',
		changes: (n, from) => `${count(n, 'change', 'changes')} from ${month(from)}`,
		sinceMonth: (since) => `since ${month(since)}`,
		note: 'Note on this check-in',
		notePlaceholder: 'For example: lowered the health insurance deductible to 300, so the premium is higher.',
		doneBefore: (year) => `You will find this check-in in the overview for ${year}. Is an item missing? Add new ones under`,
		doneAfter: '.',
		finish: 'Finish check-in',
		finished: 'Check-in finished',
		paidInQuestion: (since) => `How much have you paid in since the check-in in ${month(since)}?`,
		paidIn: 'Paid in, in CHF',
		paidInHint: (planned) =>
			`According to your budget it would be about ${planned} francs. Enter what you actually paid in, even if it is 0.`,
		marketBefore: (change) => `Balance ${change}, market`,
		next: 'Next',
		editNotePlaceholder: 'For example: lowered the health insurance deductible to 300.',
		remove: 'Delete check-in',
		noNote: 'No note.',
		recordedOn: (day) => `Recorded on ${day}`,
		editNote: 'Edit note'
	},

	more: {
		title: 'More',
		historyHint: 'Compare years, year review',
		planningHint: 'Savings goals and what-if scenarios',
		settingsHint: 'Categories, data, account, users',
		account: (username, version) => `Logged in as ${username}. Version ${version}`
	},

	settings: {
		title: 'Settings',
		logout: 'Log out',
		themeAnswer: { system: 'same as the device', light: 'light', dark: 'dark' },
		themeHint: 'System follows the setting of your device.',

		categories: 'Categories',
		categoriesHint: 'The order here is the order in the income band.',
		chooseColor: 'Choose colour',
		color: 'Colour',
		colorNumber: (n) => `Colour ${n}`,
		categoryName: 'Category name',
		itemCount: (n) => count(n, 'item', 'items'),
		up: 'Move up',
		down: 'Move down',
		removeCategory: 'Delete category',
		newCategory: 'New category',

		data: 'Data',
		dataIntro: 'Everything is in one file on your server. The export is a backup to take with you, which you can restore here.',
		backupCheck: 'check the backup',
		backupOn: (day) => `backed up on ${day}`,
		backupNone: 'no backup yet',
		backupRule: (hour, keep) => `The database is backed up every night from ${hour}:00. The last ${keep} backups are kept.`,
		backupLatest: (day, time, n) => `Last backup on ${day} at ${time}, ${count(n, 'backup', 'backups')} available.`,
		backupMissing: 'There is no backup yet.',
		backupFailed: (reason) => `The last backup failed (${reason}). Check whether the backup folder can be reached.`,
		backupStale: 'The last backup is more than two days old. Is the server running, and can the backup folder be reached?',
		backupNow: 'Back up now',
		backupOff: 'Automatic backups are not set up. Turn them on with the setting BACKUP_DIR on the server.',
		export: 'Export as JSON',
		restoreIntro:
			'Restoring replaces all categories, items, income, assets, check-ins, goals and scenarios with those in an export file. Users and passwords stay as they are.',
		chooseFile: 'Choose export file',
		restore: 'Restore',
		restoreConfirm: (file) => `Replace all entries with those from “${file}”?`,
		sampleIntro: 'Sample data replaces all your entries with made-up figures from 2023 to 2026. The names in it are in German.',
		sample: 'Load sample data',
		sampleConfirm: 'Replace all entries with sample data?',
		confirmWord: CONFIRM_WORD,
		resetLabel: `Delete all data. Type ${CONFIRM_WORD} to confirm.`,
		reset: 'Delete all data',

		account: 'Account',
		loggedInAs: (username) => `Logged in as ${username}.`,
		stayHint: (days) => `You stay logged in as long as you open Batzen at least every ${days} days.`,
		signOutOthers: (n) => `Log out ${count(n, 'other device', 'other devices')}`,
		othersSignedOut: 'Other devices logged out',
		currentPassword: 'Current password',
		newPassword: 'New password',
		newPasswordHint: 'At least 10 characters. Other devices are logged out afterwards, API keys stay valid.',
		repeatPassword: 'Repeat new password',
		changePassword: 'Change password',

		users: 'Users',
		usersIntro: 'All users see and edit the same budget.',
		you: 'you',
		lastLogin: (day) => `Last logged in on ${day}`,
		neverLoggedIn: 'Never logged in',
		removeUser: (username) => `Delete user ${username}`,
		removeUserConfirm: (username) => `Delete “${username}”? The budget data is kept, API keys of this user end. Confirm with your password.`,
		remove: 'Delete',
		username: 'Username',
		startPassword: 'First password',
		ownPassword: 'Your password',
		ownPasswordLabel: 'Your password to confirm',
		addUserHint:
			'The person can change the first password (at least 10 characters) afterwards. Your own password is needed to confirm.'
	},

	keys: {
		title: 'API keys',
		intro: 'For other programs. Each gets its own, and none learns your password.',
		used: (day, time) => `last used on ${day}, ${time}`,
		unused: 'never used',
		details: (day, other, name) =>
			`Created on ${day}${other ? ` by “${other}”` : ''}. Once you revoke it, “${name}” can no longer read your figures.`,
		revoke: 'Revoke key',
		revoked: (name) => `“${name}” revoked`,
		new: 'New key',
		name: 'For which program?',
		namePlaceholder: 'e.g. life-hub',
		sees: 'Sees: what is left per month, the next bills and whether a check-in is due. It cannot change anything.',
		never: 'Never: income, assets, notes, check-ins, account.',
		create: 'Create key',
		createdTitle: (name) => `Key “${name}”`,
		createdHint: 'Copy it now. It is shown only this once.',
		copy: 'Copy',
		copied: 'Copied',
		copyFailed: 'Copying does not work here. Select the key and copy it by hand.',
		done: 'Done'
	},

	messages: {
		nameMissing: 'Enter a name.',
		entryNotFound: 'Entry not found.',
		monthInvalid: 'Choose a valid month.',
		amountInvalid: ({ example }) => `Enter an amount, for example ${example}.`,
		shareInvalid: 'Enter your share as a whole number from 0 to 100.',
		percentInvalid: 'Enter a percentage, for example 80.',
		changeMissing: 'Choose what changes.',
		targetMissing: 'Enter a target amount, for example 8000.',
		assetGone: 'This asset no longer exists.',
		categoryGone: 'This category no longer exists.',
		entryGone: 'This entry no longer exists.',
		scenarioGone: 'This scenario no longer exists.',
		scenarioNotFound: 'This scenario does not exist.',
		yearNotFound: 'There are no figures for this year.',
		asOfInvalid: 'Invalid month for the check-in.',
		changesUnreadable: 'The changes could not be read.',
		checkInNotFound: 'Check-in not found.',
		categoryNameMissing: 'Give the category a name.',
		categoryInUse: 'This category is still used by items or a scenario. Change those first.',

		tooManyAttempts: ({ seconds }) => `Too many failed attempts. Try again in ${count(seconds, 'second', 'seconds')}.`,
		signedOut: 'Not saved, because you are not logged in. Everything is still here.',
		loginWrong: 'Wrong username or password.',
		setupCodeWrong: 'The one-time code is wrong.',
		usernameInvalid: 'The username needs 2 to 32 characters: letters a–z, digits, full stop, hyphen or underscore.',
		passwordTooShort: ({ min }) => `The password needs at least ${min} characters.`,
		passwordTooLong: 'The password can have at most 200 characters.',
		passwordsDiffer: 'The two passwords do not match.',
		currentPasswordWrong: 'The current password is wrong.',
		ownPasswordWrong: 'Your password is wrong.',
		passwordChanged: 'Password changed. Other devices are now logged out.',
		userExists: ({ username }) => `There is already a user called “${username}”.`,
		userAdded: ({ username }) => `User “${username}” added.`,
		ownAccount: 'You cannot delete your own account.',
		lastAccount: 'The last account cannot be deleted.',

		tooManyKeys: 'There are already very many keys. First revoke one you no longer need.',
		keyGone: 'This key no longer exists.',
		backedUp: ({ file }) => `Backed up as ${file}.`,
		fileMissing: 'Choose an export file.',
		notAnExport: 'This file is not a Batzen export.',
		exportDamaged: ({ at }) => `The export is incomplete or damaged (${at}).`,
		dataRestored: ({ day, items, incomes, checkIns }) =>
			`Restored${day ? ` the export of ${date(new Date(`${day}T12:00`))}` : ''}: ${count(items, 'item', 'items')}, ${count(incomes, 'income', 'incomes')} and ${count(checkIns, 'check-in', 'check-ins')}.`,
		confirmWordMissing: `Type ${CONFIRM_WORD} to delete all data.`,

		deletedNamed: ({ name }) => `“${name}” deleted`,
		deletedVersion: ({ from }) => `Entry from ${month(from)} deleted`,
		deletedCheckIn: ({ asOf }) => `Check-in ${month(asOf)} deleted`,
		deleted: 'Deleted',
		changeRemoved: 'Change removed'
	}
};
