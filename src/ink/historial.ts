import type { Trazo } from "./tipos";

type Accion =
	| { tipo: "agregar"; trazo: Trazo }
	| { tipo: "borrar"; trazos: Trazo[] };

/**
 * Guarda los trazos de un documento y permite deshacer y rehacer.
 */
export class HistorialTrazos {
	private trazos: Trazo[] = [];
	private deshechas: Accion[] = [];
	private hechas: Accion[] = [];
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
		this.trazos.push(trazo);
		this.registrar({ tipo: "agregar", trazo });
	}

	borrar(trazos: Trazo[]) {
		if (trazos.length === 0) return;
		const ids = new Set(trazos.map((t) => t.id));
		this.trazos = this.trazos.filter((t) => !ids.has(t.id));
		this.registrar({ tipo: "borrar", trazos });
	}

	/** Deshace la última acción y devuelve las páginas afectadas. */
	deshacer(): number[] {
		const accion = this.hechas.pop();
		if (!accion) return [];
		this.invertir(accion);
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

	private registrar(accion: Accion) {
		this.hechas.push(accion);
		this.deshechas = [];
	}

	private aplicar(accion: Accion) {
		if (accion.tipo === "agregar") {
			this.trazos.push(accion.trazo);
		} else {
			const ids = new Set(accion.trazos.map((t) => t.id));
			this.trazos = this.trazos.filter((t) => !ids.has(t.id));
		}
	}

	private invertir(accion: Accion) {
		if (accion.tipo === "agregar") {
			this.trazos = this.trazos.filter((t) => t.id !== accion.trazo.id);
		} else {
			this.trazos.push(...accion.trazos);
		}
	}
}

function paginasDe(accion: Accion): number[] {
	const trazos = accion.tipo === "agregar" ? [accion.trazo] : accion.trazos;
	return [...new Set(trazos.map((t) => t.pagina))];
}
