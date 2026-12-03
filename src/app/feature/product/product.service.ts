import { inject, Service } from '@angular/core';
import {
	byOrderAndName,
	FirebaseService,
	readNumber,
	readString,
	readStringArray,
} from '../firebase/firebase.service';
import { Category, Filling, Product, Shape } from './product.interface';

const CATEGORIES = 'categories';
const SHAPES = 'shapes';
const FILLINGS = 'fillings';
const PRODUCTS = 'products';

/** Catalog collections; each name is also its Firestore path. */
export type CatalogCollection = 'categories' | 'shapes' | 'fillings' | 'products';

/** Gap between saved `order` values. */
const ORDER_STEP = 10;

export interface Catalog {
	categories: Category[];
	shapes: Shape[];
	fillings: Filling[];
	products: Product[];
}

/** Catalog in Firestore: `categories`, `shapes`, `fillings`, `products`; public read, admin write. */
@Service()
export class ProductService {
	private readonly _firebase = inject(FirebaseService);

	async listCatalog(): Promise<Catalog> {
		const [categories, shapes, fillings, products] = await Promise.all([
			this._firebase.list(CATEGORIES),
			this._firebase.list(SHAPES),
			this._firebase.list(FILLINGS),
			this._firebase.list(PRODUCTS),
		]);

		return {
			categories: categories.map(_normalizeCategory).sort(byOrderAndName),
			shapes: shapes.map(_normalizeShape).sort(byOrderAndName),
			fillings: fillings.map(_normalizeFilling).sort(byOrderAndName),
			products: products.map(_normalizeProduct).sort(byOrderAndName),
		};
	}

	saveCategory(category: Category) {
		return this._firebase.save(CATEGORIES, category);
	}

	deleteCategory(id: string) {
		return this._firebase.remove(CATEGORIES, id);
	}

	saveShape(shape: Shape) {
		return this._firebase.save(SHAPES, shape);
	}

	deleteShape(id: string) {
		return this._firebase.remove(SHAPES, id);
	}

	saveFilling(filling: Filling) {
		return this._firebase.save(FILLINGS, filling);
	}

	deleteFilling(id: string) {
		return this._firebase.remove(FILLINGS, id);
	}

	saveProduct(product: Product) {
		return this._firebase.save(PRODUCTS, product);
	}

	deleteProduct(id: string) {
		return this._firebase.remove(PRODUCTS, id);
	}

	/**
	 * Saves `items` in the given order (10, 20, 30...). Every item is written, so a list that was
	 * read before an earlier reorder finished cannot leave two items with the same order.
	 */
	reorder(collection: CatalogCollection, items: { _id: string }[]) {
		const changes = items.map((item, index) => ({
			id: item._id,
			order: (index + 1) * ORDER_STEP,
		}));

		return this._firebase.setOrder(collection, changes);
	}
}

/** `order` for a new item, so it goes to the end of the list. */
export function nextOrder(items: { order: number }[]): number {
	return Math.max(0, ...items.map((item) => item.order)) + ORDER_STEP;
}

export function emptyCategory(): Category {
	return { _id: '', name: '', description: '', order: 0 };
}

export function emptyShape(): Shape {
	return {
		_id: '',
		name: '',
		description: '',
		categoryId: '',
		unit: 'kg',
		price: 0,
		minQuantity: 1,
		step: 0.5,
		image: '',
		active: true,
		order: 0,
	};
}

export function emptyFilling(): Filling {
	return {
		_id: '',
		name: '',
		description: '',
		price: 0,
		shapeIds: [],
		image: '',
		active: true,
		order: 0,
	};
}

export function emptyProduct(): Product {
	return {
		_id: '',
		name: '',
		description: '',
		categoryId: '',
		shapeId: '',
		fillingId: '',
		image: '',
		active: true,
		order: 0,
	};
}

function _normalizeCategory(raw: Record<string, unknown>): Category {
	return {
		_id: readString(raw['_id']),
		name: readString(raw['name']),
		description: readString(raw['description']),
		order: readNumber(raw['order'], 0),
	};
}

function _normalizeShape(raw: Record<string, unknown>): Shape {
	const base = emptyShape();

	return {
		_id: readString(raw['_id']),
		name: readString(raw['name']),
		description: readString(raw['description']),
		categoryId: readString(raw['categoryId']),
		unit: raw['unit'] === 'piece' ? 'piece' : 'kg',
		price: readNumber(raw['price'], base.price),
		minQuantity: readNumber(raw['minQuantity'], base.minQuantity),
		step: readNumber(raw['step'], base.step) || base.step,
		image: readString(raw['image']),
		active: raw['active'] !== false,
		order: readNumber(raw['order'], 0),
	};
}

function _normalizeFilling(raw: Record<string, unknown>): Filling {
	return {
		_id: readString(raw['_id']),
		name: readString(raw['name']),
		description: readString(raw['description']),
		price: readNumber(raw['price'], 0),
		shapeIds: readStringArray(raw['shapeIds']),
		image: readString(raw['image']),
		active: raw['active'] !== false,
		order: readNumber(raw['order'], 0),
	};
}

function _normalizeProduct(raw: Record<string, unknown>): Product {
	return {
		_id: readString(raw['_id']),
		name: readString(raw['name']),
		description: readString(raw['description']),
		categoryId: readString(raw['categoryId']),
		shapeId: readString(raw['shapeId']),
		fillingId: readString(raw['fillingId']),
		image: readString(raw['image']),
		active: raw['active'] !== false,
		order: readNumber(raw['order'], 0),
	};
}
