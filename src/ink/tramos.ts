import type { PuntoTrazo } from "./tipos";

/** Tramo de curva cuadrática (en coordenadas PDF) entre dos puntos medios del trazo. */
export interface Tramo {
	desde: [number, number];
	control: [number, number];
	hasta: [number, number];
	/** Presión del tramo, de 0 a 1. */
	p: number;
}

const medio = (a: PuntoTrazo, b: PuntoTrazo): [number, number] => [(a.x + b.x) / 2, (a.y + b.y) / 2];

/**
 * Convierte los puntos de un trazo en tramos curvos: cada punto pasa a ser el
 * control de una curva que une los puntos medios de sus vecinos. Así el trazo
 * sale redondeado en lugar de quebrado, sin alejarse de lo que se dibujó.
 */
export function tramosSuaves(puntos: readonly PuntoTrazo[]): Tramo[] {
	const n = puntos.length;
	if (n < 2) return [];
	const tramos: Tramo[] = [];
	const recta = (a: [number, number], b: [number, number], p: number): Tramo => ({
		desde: a,
		control: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
		hasta: b,
		p,
	});
	const primero = puntos[0];
	tramos.push(recta([primero.x, primero.y], medio(primero, puntos[1]), primero.p));
	for (let i = 1; i < n - 1; i++) tramos.push(tramoEn(puntos, i));
	const ultimo = puntos[n - 1];
	tramos.push(recta(medio(puntos[n - 2], ultimo), [ultimo.x, ultimo.y], ultimo.p));
	return tramos;
}

/**
 * Último tramo que ya no cambiará al llegar más puntos (para dibujar el trazo
 * en curso sin repintarlo entero). null si todavía no hay ninguno.
 */
export function tramoTerminado(puntos: readonly PuntoTrazo[]): Tramo | null {
	const n = puntos.length;
	if (n < 2) return null;
	if (n === 2) return tramosSuaves(puntos)[0];
	return tramoEn(puntos, n - 2);
}

function tramoEn(puntos: readonly PuntoTrazo[], i: number): Tramo {
	const p = puntos[i];
	return { desde: medio(puntos[i - 1], p), control: [p.x, p.y], hasta: medio(p, puntos[i + 1]), p: p.p };
}
