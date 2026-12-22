import { App, PluginSettingTab, Setting } from "obsidian";
import { LIMITES_BORRADOR, LIMITES_GROSOR, ModoBorrador } from "./ink/tipos";
import type MiPlugin from "./main";

/** "auto" sigue el tema de Obsidian. */
export type TemaEditor = "auto" | "claro" | "oscuro";

/** Ajustes que el plugin guarda en data.json. */
export interface MiPluginSettings {
	/** Tema del editor de PDF. */
	temaEditor: TemaEditor;

	/** Colores que aparecen en la barra (hexadecimal). */
	coloresBoligrafo: string[];
	coloresResaltador: string[];
	/** Grosor inicial de cada herramienta, en puntos PDF. */
	grosorBoligrafo: number;
	grosorResaltador: number;

	/** Cómo borra el borrador: solo la parte tocada o el trazo completo. */
	modoBorrador: ModoBorrador;
	/** Radio del borrador en píxeles de pantalla. */
	radioBorrador: number;

	/** Milisegundos tras usar el lápiz durante los que se ignoran los toques. */
	retrasoPalma: number;
	/** Tamaño de contacto (px) a partir del cual un toque se trata como palma. */
	tamanoPalma: number;
	/** Permite dibujar con el dedo (desactiva el desplazamiento con un dedo). */
	dibujarConDedo: boolean;

	/** Guarda una copia del PDF original antes de sobrescribirlo. */
	copiaSeguridad: boolean;
}

export const DEFAULT_SETTINGS: MiPluginSettings = {
	temaEditor: "auto",

	coloresBoligrafo: ["#1e1e1e", "#2563eb", "#dc2626", "#16a34a"],
	coloresResaltador: ["#facc15", "#4ade80", "#f472b6", "#60a5fa"],
	grosorBoligrafo: 1.5,
	grosorResaltador: 12,

	modoBorrador: "parcial",
	radioBorrador: 14,

	retrasoPalma: 500,
	tamanoPalma: 40,
	dibujarConDedo: false,

	copiaSeguridad: true,
};

type ClaveNumero = { [K in keyof MiPluginSettings]: MiPluginSettings[K] extends number ? K : never }[keyof MiPluginSettings];
type ClaveBooleano = { [K in keyof MiPluginSettings]: MiPluginSettings[K] extends boolean ? K : never }[keyof MiPluginSettings];
type ClaveColores = "coloresBoligrafo" | "coloresResaltador";

const COLOR_HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Pestaña de ajustes que aparece en Ajustes → Mi Plugin. */
export class MiPluginSettingTab extends PluginSettingTab {
	constructor(app: App, private plugin: MiPlugin) {
		super(app, plugin);
	}

	display(): void {
		this.containerEl.empty();

		this.titulo("Apariencia");
		new Setting(this.containerEl)
			.setName("Tema del editor")
			.setDesc("Automático sigue el tema de Obsidian. También puedes cambiarlo con el botón sol/luna del editor.")
			.addDropdown((d) =>
				d
					.addOptions({ auto: "Automático", claro: "Claro", oscuro: "Oscuro" })
					.setValue(this.plugin.settings.temaEditor)
					.onChange(async (v) => this.plugin.cambiarTema(v as TemaEditor))
			);

		this.titulo("Lápiz");
		const { boligrafo, resaltador } = LIMITES_GROSOR;
		this.deslizador("grosorBoligrafo", "Grosor del bolígrafo", "Grosor inicial, en puntos. La presión del lápiz lo hace variar.", boligrafo.min, boligrafo.max, boligrafo.paso);
		this.deslizador("grosorResaltador", "Grosor del resaltador", "Grosor inicial, en puntos.", resaltador.min, resaltador.max, resaltador.paso);
		this.colores("coloresBoligrafo", "Colores del bolígrafo");
		this.colores("coloresResaltador", "Colores del resaltador");

		this.titulo("Borrador");
		new Setting(this.containerEl)
			.setName("Modo del borrador")
			.setDesc("Parcial borra solo la parte del trazo que tocas; Trazo borra el trazo completo. También se cambia desde la barra del editor.")
			.addDropdown((d) =>
				d
					.addOptions({ parcial: "Parcial", trazo: "Trazo completo" })
					.setValue(this.plugin.settings.modoBorrador)
					.onChange(async (v) => this.guardar("modoBorrador", v as ModoBorrador))
			);
		this.deslizador("radioBorrador", "Tamaño del borrador", "Radio en píxeles de pantalla.", LIMITES_BORRADOR.min, LIMITES_BORRADOR.max, LIMITES_BORRADOR.paso);

		this.titulo("Rechazo de palma");
		this.deslizador("retrasoPalma", "Tiempo de bloqueo tras usar el lápiz", "Milisegundos durante los que se ignoran los toques después de levantar o acercar el lápiz.", 0, 2000, 100);
		this.deslizador("tamanoPalma", "Tamaño mínimo de la palma", "Los contactos más grandes que esto (en píxeles) se ignoran. Bájalo si la palma todavía mueve la página.", 10, 100, 5);
		this.interruptor("dibujarConDedo", "Dibujar con el dedo", "Para usar el editor sin lápiz. Con esta opción, un dedo dibuja en lugar de desplazar.");

		this.titulo("Guardado");
		this.interruptor("copiaSeguridad", "Copia de seguridad antes de guardar", "Guarda el PDF original en la carpeta del plugin (copias/) antes de sobrescribirlo.");
	}

	private titulo(texto: string) {
		new Setting(this.containerEl).setName(texto).setHeading();
	}

	private deslizador(clave: ClaveNumero, nombre: string, desc: string, min: number, max: number, paso: number) {
		new Setting(this.containerEl)
			.setName(nombre)
			.setDesc(desc)
			.addSlider((s) =>
				s
					.setLimits(min, max, paso)
					.setValue(this.plugin.settings[clave])
					.setDynamicTooltip()
					.onChange(async (v) => this.guardar(clave, v))
			);
	}

	private interruptor(clave: ClaveBooleano, nombre: string, desc: string) {
		new Setting(this.containerEl)
			.setName(nombre)
			.setDesc(desc)
			.addToggle((t) => t.setValue(this.plugin.settings[clave]).onChange(async (v) => this.guardar(clave, v)));
	}

	private colores(clave: ClaveColores, nombre: string) {
		new Setting(this.containerEl)
			.setName(nombre)
			.setDesc("Códigos hexadecimales separados por comas, por ejemplo #1e1e1e, #2563eb.")
			.addText((t) =>
				t.setValue(this.plugin.settings[clave].join(", ")).onChange(async (v) => {
					const validos = v.split(",").map((c) => c.trim()).filter((c) => COLOR_HEX.test(c));
					await this.guardar(clave, validos.length > 0 ? validos : DEFAULT_SETTINGS[clave]);
				})
			);
	}

	private async guardar<K extends keyof MiPluginSettings>(clave: K, valor: MiPluginSettings[K]) {
		this.plugin.settings[clave] = valor;
		await this.plugin.saveSettings();
	}
}
