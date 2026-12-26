export interface MousseFlavor {
	/** Ukrainian source text, translated in templates. */
	label: string;
	/** Color of the velvet spray. */
	color: string;
	/** Light background of the row; its text is always dark. */
	ground: string;
}

export interface Mousse {
	/** Used as the `#id` anchor. */
	id: string;
	name: string;
	/**
	 * Binary STL, or PLY with its own normals, in millimetres: Z up, standing on Z = 0 and
	 * facing -Y.
	 */
	model: string;
	/** Same format and coordinates, sprayed dark chocolate: a nose, eyes. */
	details?: string;
	/** Color of the details instead of dark chocolate. */
	detailsColor?: string;
	/** Stands on a flat stone disc instead of a biscuit and a plate. */
	onStone?: boolean;
	/** Coarse cocoa spray with little sheen, instead of soft velvet. */
	coarse?: boolean;
	flavors: [MousseFlavor, ...MousseFlavor[]];
}

/** Shown one per row, in this order. */
export const MOUSSES: Mousse[] = [
	{
		id: 'sofa',
		name: 'Velvet',
		model: '/mousses/sofa.ply',
		details: '/mousses/sofa-details.ply',
		detailsColor: '#b98a35',
		onStone: true,
		flavors: [
			{ label: 'Апельсин', color: '#b5581f', ground: '#dfe6dc' },
			{ label: 'Вишня', color: '#8a1f2d', ground: '#ecdcd8' },
			{ label: 'Фісташка', color: '#8fa653', ground: '#e4e7d6' },
		],
	},
	{
		id: 'fox',
		name: 'Fox',
		model: '/mousses/fox.ply',
		details: '/mousses/fox-details.ply',
		onStone: true,
		coarse: true,
		flavors: [
			{ label: 'Карамель', color: '#8c3a14', ground: '#efdccd' },
			{ label: 'Шоколад', color: '#5a3524', ground: '#e6d9d0' },
		],
	},
];
