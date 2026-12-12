/** Inline icon paths on a 24×24 grid. Stroked unless `fill` is set; `stroke` keeps the outline too. */
export interface IconDefinition {
	d: string;
	fill?: boolean;
	stroke?: boolean;
}

const STAR =
	'M12 3.6l2.35 5.96 6.4.4-4.95 4.08 1.61 6.2L12 16.8l-5.41 3.44 1.61-6.2-4.95-4.08 6.4-.4z';

export const icons = {
	play: { d: 'M8 5.5v13l11-6.5z', fill: true },
	pause: { d: 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z', fill: true },
	next: { d: 'M6 5.5v13l9-6.5zM17 5h2.5v14H17z', fill: true },
	close: { d: 'M6 6l12 12M18 6L6 18' },
	fullscreen: { d: 'M8 3H3v5M16 3h5v5M21 16v5h-5M8 21H3v-5' },
	fullscreenExit: { d: 'M3 8h5V3M21 8h-5V3M16 21v-5h5M8 21v-5H3' },
	back: { d: 'M15 5l-7 7 7 7' },
	logout: { d: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9' },
	scan: { d: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M6 12h12' },
	disc: { d: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z' },
	cards: { d: 'M4 8h11v13H4zM9 3h11v13' },
	camera: { d: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z' },
	film: { d: 'M4 4h16v16H4zM4 9h4M4 15h4M16 9h4M16 15h4M8 4v16M16 4v16' },
	music: {
		d: 'M9 18V6l10-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM19 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'
	},
	refresh: { d: 'M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5' },
	download: { d: 'M12 4v12M7 11l5 5 5-5M4 20h16' },
	check: { d: 'M5 12l5 5L20 7' },
	copy: { d: 'M9 9h11v11H9zM4 15V4h11' },
	chevron: { d: 'M6 9l6 6 6-6' },
	forward: { d: 'M9 5l7 7-7 7' },
	info: { d: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 11v5M12 8v.01' },
	external: { d: 'M14 5h5v5M19 5l-8 8M9 6H5v13h13v-4' },
	shuffle: { d: 'M4 7h3l10 10h3M4 17h3l10-10h3M17 4l3 3-3 3M17 14l3 3-3 3' },
	link: {
		d: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'
	},
	flip: { d: 'M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4' },
	star: { d: STAR },
	// Filled and stroked, so it has the same size and rounded tips as the outline.
	starFilled: { d: STAR, fill: true, stroke: true }
} satisfies Record<string, IconDefinition>;

export type IconName = keyof typeof icons;
