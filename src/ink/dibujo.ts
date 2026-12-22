import { grosorConPresion, ModoBorrador, OPACIDAD_RESALTADOR, PuntoTrazo, Trazo } from "./tipos";

/** Convierte coordenadas PDF en píxeles CSS de la página en pantalla. */
export interface Proyeccion {
	aPantalla(x: number, y: number): [number, number];
	/** Píxeles CSS por punto PDF. */
	escala: number;
}

/** Dibuja un trazo completo en el canvas de tinta de su página. */
export function dibujarTrazo(ctx: CanvasRenderingContext2D, trazo: Trazo, proy: Proyeccion) {
	const pts = trazo.puntos;
	if (pts.length === 0) return;
	ctx.save();
	ctx.strokeStyle = trazo.color;
	ctx.fillStyle = trazo.color;
	ctx.lineCap = "round";
	ctx.lineJoin = "round";

	if (pts.length === 1) {
		const [x, y] = proy.aPantalla(pts[0].x, pts[0].y);
		ctx.globalAlpha = trazo.herramienta === "resaltador" ? OPACIDAD_RESALTADOR : 1;
		ctx.beginPath();
		ctx.arc(x, y, (grosorConPresion(trazo, pts[0].p) * proy.escala) / 2, 0, Math.PI * 2);
		ctx.fill();
		ctx.restore();
		return;
	}

	if (trazo.herramienta === "resaltador") {
		// Un solo camino para que la transparencia no se acumule en las uniones.
		ctx.globalAlpha = OPACIDAD_RESALTADOR;
		ctx.lineWidth = trazo.grosor * proy.escala;
		ctx.beginPath();
		pts.forEach((pt, i) => {
			const [x, y] = proy.aPantalla(pt.x, pt.y);
			if (i === 0) ctx.moveTo(x, y);
			else ctx.lineTo(x, y);
		});
		ctx.stroke();
	} else {
		for (let i = 1; i < pts.length; i++) dibujarSegmento(ctx, trazo, pts[i - 1], pts[i], proy);
	}
	ctx.restore();
}

/** Dibuja solo el último tramo del bolígrafo, para seguir al lápiz sin redibujar todo. */
export function dibujarSegmento(
	ctx: CanvasRenderingContext2D,
	trazo: Trazo,
	a: PuntoTrazo,
	b: PuntoTrazo,
	proy: Proyeccion
) {
	const [x1, y1] = proy.aPantalla(a.x, a.y);
	const [x2, y2] = proy.aPantalla(b.x, b.y);
	ctx.save();
	ctx.strokeStyle = trazo.color;
	ctx.lineCap = "round";
	ctx.lineWidth = grosorConPresion(trazo, (a.p + b.p) / 2) * proy.escala;
	ctx.beginPath();
	ctx.moveTo(x1, y1);
	ctx.lineTo(x2, y2);
	ctx.stroke();
	ctx.restore();
}

/**
 * Aplica el borrador en (x, y) con el radio dado (puntos PDF) sobre un trazo.
 * Devuelve null si no lo toca; si lo toca, los trozos que quedan (una lista
 * vacía si desaparece entero).
 */
export function borrarDeTrazo(
	trazo: Trazo,
	x: number,
	y: number,
	radio: number,
	modo: ModoBorrador,
	nuevoId: () => number
): Trazo[] | null {
	const margen = radio + trazo.grosor / 2;
	// En modo parcial se añaden puntos intermedios a los tramos largos para
	// poder cortarlos justo donde pasa el borrador.
	const pts = modo === "parcial" ? densificar(trazo.puntos, Math.max(radio / 2, 0.5)) : trazo.puntos;
	const dentro = (p: PuntoTrazo) => Math.hypot(p.x - x, p.y - y) <= margen;

	if (pts.length === 1) return dentro(pts[0]) ? [] : null;

	let tocado = false;
	const trozos: PuntoTrazo[][] = [];
	let actual: PuntoTrazo[] = [];
	const cerrar = () => {
		if (actual.length > 1) trozos.push(actual);
		actual = [];
	};

	pts.forEach((p, i) => {
		if (dentro(p)) {
			tocado = true;
			cerrar();
			return;
		}
		// Un tramo largo puede cruzar el borrador aunque sus extremos queden fuera.
		if (i > 0 && actual.length > 0 && distanciaASegmento(x, y, pts[i - 1], p) <= margen) {
			tocado = true;
			cerrar();
		}
		actual.push(p);
	});
	cerrar();

	if (!tocado) return null;
	if (modo === "trazo") return [];
	return trozos.map((puntos) => ({ ...trazo, id: nuevoId(), puntos }));
}

/** Inserta puntos interpolados para que ningún tramo mida más de `maximo`. */
function densificar(puntos: PuntoTrazo[], maximo: number): PuntoTrazo[] {
	const resultado: PuntoTrazo[] = [];
	puntos.forEach((b, i) => {
		if (i > 0) {
			const a = puntos[i - 1];
			const pasos = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / maximo);
			for (let k = 1; k < pasos; k++) {
				const t = k / pasos;
				resultado.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, p: a.p + (b.p - a.p) * t });
			}
		}
		resultado.push(b);
	});
	return resultado;
}

function distanciaASegmento(px: number, py: number, a: PuntoTrazo, b: PuntoTrazo): number {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const largo2 = dx * dx + dy * dy;
	let t = largo2 === 0 ? 0 : ((px - a.x) * dx + (py - a.y) * dy) / largo2;
	t = Math.max(0, Math.min(1, t));
	return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}
