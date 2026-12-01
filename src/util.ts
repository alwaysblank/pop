export function isHtmlElement( obj: unknown ): obj is HTMLElement {
	return obj instanceof HTMLElement;
}

export type NestedRecord<T> = {
	[key: string]: T | NestedRecord<T>;
};
