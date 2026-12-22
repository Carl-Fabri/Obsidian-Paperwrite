/** Herramientas disponibles en la barra del editor. */
export type Herramienta = "boligrafo" | "resaltador" | "borrador";

/**
 * Cómo borra el borrador:
 * - "parcial": solo la parte del trazo que toca.
 * - "trazo": el trazo completo.
 */
export type ModoBorrador = "parcial" | "trazo";

/** Herramientas que dejan tinta (el borrador no crea trazos). */
export type HerramientaTinta = Exclude<Herramienta, "borrador">;

/**
 * Punto de un trazo en coordenadas de usuario del PDF (puntos tipográficos,
 * origen abajo a la izquierda). Así el trazo no depende del zoom.
 */
export interface PuntoTrazo {
	x: number;
	y: number;
	/** Presión del lápiz, de 0 a 1. */
	p: number;
}

export interface Trazo {
	id: number;
	/** Índice de página, empezando en 0. */
	pagina: number;
	herramienta: HerramientaTinta;
	/** Color en hexadecimal, por ejemplo "#1e1e1e". */
	color: string;
	/** Grosor base en puntos PDF. */
	grosor: number;
	puntos: PuntoTrazo[];
}

/** Opacidad del resaltador, en pantalla y en el PDF guardado. */
export const OPACIDAD_RESALTADOR = 0.35;

/** Grosor real de un segmento según la presión (solo el bolígrafo varía). */
export function grosorConPresion(trazo: Trazo, presion: number): number {
	if (trazo.herramienta === "resaltador") return trazo.grosor;
	return trazo.grosor * (0.35 + 0.65 * presion);
}

export interface LimitesTamano {
	min: number;
	max: number;
	paso: number;
	/** Tamaños rápidos que aparecen como botones en la barra. */
	rapidos: number[];
}

/** Límites del control de grosor de cada herramienta, en puntos PDF. */
export const LIMITES_GROSOR: Record<HerramientaTinta, LimitesTamano> = {
	boligrafo: { min: 0.5, max: 8, paso: 0.5, rapidos: [1, 2.5, 5] },
	resaltador: { min: 4, max: 30, paso: 1, rapidos: [8, 14, 24] },
};

/** Límites del tamaño del borrador: radio en píxeles de pantalla (no cambia con el zoom). */
export const LIMITES_BORRADOR: LimitesTamano = { min: 4, max: 40, paso: 1, rapidos: [6, 14, 28] };
