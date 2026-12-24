/*
 * Suavizado del trazo con el filtro "1 €" (One Euro Filter, Casiez et al. 2012):
 * a poca velocidad filtra mucho (quita el temblor de la mano y del sensor) y a
 * mucha velocidad casi nada (no se nota retraso). Se aplica en píxeles de
 * pantalla, antes de convertir a coordenadas PDF.
 */

class PasoBajo {
	private valor: number | null = null;

	filtrar(x: number, alfa: number): number {
		this.valor = this.valor === null ? x : alfa * x + (1 - alfa) * this.valor;
		return this.valor;
	}
}

/**
 * Corte mínimo del filtro (Hz) y cuánto sube con la velocidad (beta), con el
 * suavizado al mínimo y al máximo. Más suavizado = menos temblor, algo más de retraso.
 */
const CORTE_MAX = 4;
const CORTE_MIN = 0.5;
const BETA_MAX = 0.02;
const BETA_MIN = 0.007;

function alfa(dt: number, corte: number): number {
	const tau = 1 / (2 * Math.PI * corte);
	return 1 / (1 + tau / dt);
}

/**
 * Filtro 1 € en dos dimensiones. La velocidad se mide en 2D y se comparte entre
 * x e y: con un corte distinto por eje, las curvas se deformarían (un círculo
 * rápido saldría ovalado).
 */
class FiltroUnEuro2D {
	private x = new PasoBajo();
	private y = new PasoBajo();
	private velocidad = new PasoBajo();
	private previo: { t: number; x: number; y: number } | null = null;

	constructor(private corteMin: number, private beta: number, private corteDerivada = 1) {}

	filtrar(x: number, y: number, tMs: number): [number, number] {
		if (!this.previo) {
			this.previo = { t: tMs, x: this.x.filtrar(x, 1), y: this.y.filtrar(y, 1) };
			return [x, y];
		}
		const dt = Math.max((tMs - this.previo.t) / 1000, 1e-3);
		const rapidez = Math.hypot(x - this.previo.x, y - this.previo.y) / dt;
		const v = this.velocidad.filtrar(rapidez, alfa(dt, this.corteDerivada));
		const a = alfa(dt, this.corteMin + this.beta * v);
		const fx = this.x.filtrar(x, a);
		const fy = this.y.filtrar(y, a);
		this.previo = { t: tMs, x: fx, y: fy };
		return [fx, fy];
	}
}

/** Suaviza la posición (px de pantalla) y la presión de un trazo en curso. */
export class SuavizadorTrazo {
	private posicion: FiltroUnEuro2D | null;
	private presion: PasoBajo | null;
	private alfaPresion: number;

	/** `intensidad` va de 0 (sin suavizado) a 1 (máximo). */
	constructor(intensidad: number) {
		const s = Math.max(0, Math.min(1, intensidad));
		this.alfaPresion = 1 - 0.7 * s;
		if (s === 0) {
			this.posicion = this.presion = null;
			return;
		}
		this.posicion = new FiltroUnEuro2D(CORTE_MAX - (CORTE_MAX - CORTE_MIN) * s, BETA_MAX - (BETA_MAX - BETA_MIN) * s);
		this.presion = new PasoBajo();
	}

	/** Devuelve la posición y la presión suavizadas. `t` en milisegundos. */
	filtrar(x: number, y: number, presion: number, t: number): { x: number; y: number; p: number } {
		if (!this.posicion || !this.presion) return { x, y, p: presion };
		const [fx, fy] = this.posicion.filtrar(x, y, t);
		return { x: fx, y: fy, p: this.presion.filtrar(presion, this.alfaPresion) };
	}
}
