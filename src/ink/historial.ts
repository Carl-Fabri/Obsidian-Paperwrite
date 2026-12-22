import type { Trazo } from "./tipos";

/** Un cambio deshacible: trazos que se quitan y trazos que se añaden. */
interface Accion {
	quitados: Trazo[];
	agregados: Trazo[];
}

/**
 * Guarda los trazos de un documento y permite deshacer y rehacer.
 */
export class HistorialTrazos {
	private trazos: Trazo[] = [];
	private hechas: Accion[] = [];
	private deshechas: Accion[] = [];
	private siguienteId = 1;

	nuevoId(): number {
		return this.siguienteId++;
	}

	todos(): readonly Trazo[] {
		return this.trazos;
	}

	dePagina(pagina: number): Trazo[] {
		return this.trazos.filter((t) => t.pagina === pagina);
	}

	get hayCambios(): boolean {
		return this.trazos.length > 0;
	}

	get puedeDeshacer(): boolean {
		return this.hechas.length > 0;
	}

	get puedeRehacer(): boolean {
		return this.deshechas.length > 0;
	}

	agregar(trazo: Trazo) {
		this.reemplazar([], [trazo]);
	}

	/** Quita unos trazos y añade otros en un solo paso (por ejemplo, al borrar parte de un trazo). */
	reemplazar(quitados: Trazo[], agregados: Trazo[]) {
		if (quitados.length === 0 && agregados.length === 0) return;
		const accion = { quitados, agregados };
		this.aplicar(accion);
		this.hechas.push(accion);
		this.deshechas = [];
	}

	/** Deshace la última acción y devuelve las páginas afectadas. */
	deshacer(): number[] {
		const accion = this.hechas.pop();
		if (!accion) return [];
		this.aplicar({ quitados: accion.agregados, agregados: accion.quitados });
		this.deshechas.push(accion);
		return paginasDe(accion);
	}

	/** Rehace la última acción deshecha y devuelve las páginas afectadas. */
	rehacer(): number[] {
		const accion = this.deshechas.pop();
		if (!accion) return [];
		this.aplicar(accion);
		this.hechas.push(accion);
		return paginasDe(accion);
	}

	/** Vacía todo (por ejemplo, después de guardar los trazos en el PDF). */
	limpiar() {
		this.trazos = [];
		this.hechas = [];
		this.deshechas = [];
	}

	private aplicar({ quitados, agregados }: Accion) {
		const ids = new Set(quitados.map((t) => t.id));
		this.trazos = this.trazos.filter((t) => !ids.has(t.id)).concat(agregados);
	}
}

function paginasDe({ quitados, agregados }: Accion): number[] {
	return [...new Set([...quitados, ...agregados].map((t) => t.pagina))];
}
