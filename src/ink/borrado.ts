import { borrarDeTrazo } from "./dibujo";
import type { HistorialTrazos } from "./historial";
import type { ModoBorrador, Trazo } from "./tipos";

/**
 * Pasada del borrador, desde que se apoya el lápiz hasta que se levanta. Los
 * trazos tocados se ocultan y se muestran los trozos que quedan de ellos; al
 * terminar, todo se guarda en el historial como un solo cambio.
 */
export class GestoBorrado {
	private quitados = new Map<number, Trazo>();
	private trozos: Trazo[] = [];

	constructor(private historial: HistorialTrazos) {}

	/** Trazos que se ven en una página mientras se borra. */
	visibles(pagina: number): Trazo[] {
		return [
			...this.historial.dePagina(pagina).filter((t) => !this.quitados.has(t.id)),
			...this.trozos.filter((t) => t.pagina === pagina),
		];
	}

	/** Borra alrededor de (x, y), con el radio en puntos PDF. Devuelve true si tocó algo. */
	borrar(pagina: number, x: number, y: number, radio: number, modo: ModoBorrador): boolean {
		const borrarDe = (t: Trazo) => borrarDeTrazo(t, x, y, radio, modo, () => this.historial.nuevoId());
		let cambio = false;

		// Trazos del historial que este gesto aún no ha tocado.
		for (const t of this.historial.dePagina(pagina)) {
			if (this.quitados.has(t.id)) continue;
			const resto = borrarDe(t);
			if (!resto) continue;
			this.quitados.set(t.id, t);
			this.trozos.push(...resto);
			cambio = true;
		}

		// Trozos que quedaron de pasadas anteriores del mismo gesto.
		this.trozos = this.trozos.flatMap((t) => {
			const resto = t.pagina === pagina ? borrarDe(t) : null;
			if (resto) cambio = true;
			return resto ?? [t];
		});
		return cambio;
	}

	/** Guarda el resultado en el historial, si se borró algo. */
	terminar() {
		this.historial.reemplazar([...this.quitados.values()], this.trozos);
		this.cancelar();
	}

	cancelar() {
		this.quitados.clear();
		this.trozos = [];
	}
}
