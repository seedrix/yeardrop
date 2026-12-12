import { untrack } from 'svelte';

export type ToastKind = 'info' | 'error';

export interface Toast {
	id: number;
	kind: ToastKind;
	text: string;
}

const DEFAULT_TIMEOUT = 6000;

class ToastStore {
	items = $state<Toast[]>([]);
	#nextId = 0;

	show(text: string, kind: ToastKind = 'info', timeout = DEFAULT_TIMEOUT) {
		// Effects show toasts too. Reading the list here must not make them depend on it, or the
		// toast would come back every time it disappears.
		untrack(() => {
			// The same message twice in a row is noise.
			if (this.items.some((toast) => toast.text === text)) {
				return;
			}
			const id = this.#nextId++;
			this.items.push({ id, kind, text });
			setTimeout(() => this.dismiss(id), timeout);
		});
	}

	error(text: string) {
		this.show(text, 'error', 8000);
	}

	dismiss(id: number) {
		this.items = this.items.filter((toast) => toast.id !== id);
	}
}

export const toasts = new ToastStore();
