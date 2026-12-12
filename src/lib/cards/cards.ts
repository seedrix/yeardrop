/**
 * Printable QR cards: each song becomes one card with the year, artist and title on the front and a
 * QR code on the back. Cards are laid out as a Word document with mirrored front and back pages so
 * they line up when printed double-sided.
 */
import QRCode from 'qrcode';
import {
	AlignmentType,
	Document,
	HeadingLevel,
	ImageRun,
	Packer,
	Paragraph,
	SectionType,
	Table,
	TableCell,
	TableRow,
	TextRun,
	VerticalAlign,
	type ISectionOptions
} from 'docx';
import type { GameTrack } from '$lib/game/tracks';

export type CardKind = 'music' | 'movie';

export interface Card {
	track: GameTrack;
	qrDataUrl: string;
}

const COLUMNS = 4;
const ROWS_PER_PAGE = 6;
const CELL_WIDTH = 2500; // twips
const ROW_HEIGHT = 2500; // twips

/** The URL printed in the QR code. `type=movie` tells the scanner to show the film backdrop. */
export const cardUrl = (track: GameTrack, kind: CardKind) => {
	const url = new URL(track.url);
	url.search = '';
	if (kind === 'movie') {
		url.searchParams.set('type', 'movie');
	}
	return url.toString();
};

export const buildCards = async (tracks: GameTrack[], kind: CardKind): Promise<Card[]> =>
	Promise.all(
		tracks.map(async (track) => ({
			track,
			qrDataUrl: await QRCode.toDataURL(cardUrl(track, kind), { margin: 1, width: 300 })
		}))
	);

export const sortByYear = (cards: Card[]) =>
	[...cards].sort((a, b) => (parseInt(a.track.year, 10) || 0) - (parseInt(b.track.year, 10) || 0));

const base64Payload = (dataUrl: string) => dataUrl.replace(/^data:image\/\w+;base64,/, '');

/** Renders an emoji or short text into a PNG so Word shows it the same everywhere. */
const glyphImage = (text: string) => {
	const canvas = document.createElement('canvas');
	canvas.width = 100;
	canvas.height = 100;
	const ctx = canvas.getContext('2d');
	if (!ctx) {
		return '';
	}
	ctx.font = '80px sans-serif';
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	ctx.fillText(text, 50, 55);
	return base64Payload(canvas.toDataURL('image/png'));
};

const textSizeFor = (length: number) => {
	if (length > 55) return 16;
	if (length > 35) return 18;
	if (length > 30) return 20;
	if (length > 25) return 22;
	return 24;
};

const frontCell = (card: Card, glyph: string) => {
	const { year, artists, title } = card.track;
	const size = textSizeFor(artists.length + title.length);
	return new TableCell({
		width: { size: CELL_WIDTH, type: 'dxa' },
		verticalAlign: VerticalAlign.CENTER,
		children: [
			new Paragraph({
				alignment: AlignmentType.RIGHT,
				children: [
					new ImageRun({
						data: glyph,
						type: 'png',
						transformation: { width: 24, height: 24 }
					})
				]
			}),
			new Paragraph({
				alignment: AlignmentType.CENTER,
				heading: HeadingLevel.HEADING_1,
				children: [new TextRun({ text: year, size: 48 })]
			}),
			new Paragraph({
				alignment: AlignmentType.CENTER,
				children: [new TextRun({ text: artists, size })]
			}),
			new Paragraph({
				alignment: AlignmentType.CENTER,
				children: [new TextRun({ text: title, size })]
			})
		]
	});
};

const backCell = (card: Card) =>
	new TableCell({
		width: { size: CELL_WIDTH, type: 'dxa' },
		verticalAlign: VerticalAlign.CENTER,
		children: [
			new Paragraph({
				alignment: AlignmentType.CENTER,
				children: [
					new ImageRun({
						data: base64Payload(card.qrDataUrl),
						type: 'png',
						transformation: { width: 150, height: 150 }
					})
				]
			})
		]
	});

const emptyCell = () => new TableCell({ width: { size: CELL_WIDTH, type: 'dxa' }, children: [] });

const row = (cells: TableCell[]) =>
	new TableRow({ height: { rule: 'exact', value: ROW_HEIGHT }, children: cells });

const cmToTwips = (cm: number) => Math.round(cm * 567);

const pageSection = (rows: TableRow[]): ISectionOptions => {
	const margin = cmToTwips(0.5);
	return {
		properties: {
			type: SectionType.NEXT_PAGE,
			page: { margin: { top: margin, right: margin, bottom: margin, left: margin } }
		},
		children: [
			new Table({
				alignment: AlignmentType.CENTER,
				width: { size: CELL_WIDTH * COLUMNS, type: 'dxa' },
				rows
			})
		]
	};
};

const chunk = <T>(items: T[], size: number) => {
	const chunks: T[][] = [];
	for (let i = 0; i < items.length; i += size) {
		chunks.push(items.slice(i, i + size));
	}
	return chunks;
};

/**
 * Builds the document: for every page of cards a front page and a back page. Back rows are
 * mirrored so that, printed double-sided along the long edge, each QR lands behind its card.
 */
export const buildCardsDocument = async (cards: Card[], glyphText: string) => {
	const glyph = glyphImage(glyphText);
	const sections: ISectionOptions[] = [];

	for (const page of chunk(cards, COLUMNS * ROWS_PER_PAGE)) {
		const frontRows: TableRow[] = [];
		const backRows: TableRow[] = [];

		for (const cardsInRow of chunk(page, COLUMNS)) {
			const fronts = cardsInRow.map((card) => frontCell(card, glyph));
			const backs = cardsInRow.map(backCell);
			while (fronts.length < COLUMNS) {
				fronts.push(emptyCell());
				backs.push(emptyCell());
			}
			frontRows.push(row(fronts));
			backRows.push(row(backs.toReversed()));
		}

		sections.push(pageSection(frontRows), pageSection(backRows));
	}

	const document = new Document({
		styles: {
			default: {
				heading1: { run: { font: 'Calibri' } },
				document: { run: { font: 'Calibri' } }
			}
		},
		sections
	});

	return Packer.toBlob(document);
};

export const downloadBlob = (blob: Blob, filename: string) => {
	const link = document.createElement('a');
	link.href = URL.createObjectURL(blob);
	link.download = filename;
	link.click();
	setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
};
