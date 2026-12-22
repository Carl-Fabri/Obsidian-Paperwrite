import { App, PluginSettingTab, Setting } from "obsidian";
import type MiPlugin from "./main";

/** Ajustes que el plugin guarda en data.json. */
export interface MiPluginSettings {
	/** Activa o desactiva el plugin sin desinstalarlo. */
	habilitado: boolean;
	/** Texto de ejemplo del comando "Mostrar saludo". */
	textoEjemplo: string;
	/** Muestra mensajes de depuración en la consola. */
	modoDepuracion: boolean;

	/** Colores del bolígrafo en la barra (hexadecimal). */
	coloresBoligrafo: string[];
	/** Colores del resaltador en la barra (hexadecimal). */
	coloresResaltador: string[];
	/** Grosor inicial del bolígrafo, en puntos PDF. */
	grosorBoligrafo: number;
	/** Grosor inicial del resaltador, en puntos PDF. */
	grosorResaltador: number;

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
	habilitado: true,
	textoEjemplo: "Hola desde Mi Plugin",
	modoDepuracion: false,

	coloresBoligrafo: ["#1e1e1e", "#2563eb", "#dc2626", "#16a34a"],
	coloresResaltador: ["#facc15", "#4ade80", "#f472b6", "#60a5fa"],
	grosorBoligrafo: 1.5,
	grosorResaltador: 12,

	retrasoPalma: 500,
	tamanoPalma: 40,
	dibujarConDedo: false,

	copiaSeguridad: true,
};

/** Pestaña de ajustes que aparece en Ajustes → Mi Plugin. */
export class MiPluginSettingTab extends PluginSettingTab {
	plugin: MiPlugin;

	constructor(app: App, plugin: MiPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		const s = this.plugin.settings;
		const guardar = () => this.plugin.saveSettings();

		new Setting(containerEl).setName("General").setHeading();

		new Setting(containerEl)
			.setName("Habilitar plugin")
			.setDesc("Activa o desactiva las funciones del plugin.")
			.addToggle((t) =>
				t.setValue(s.habilitado).onChange(async (v) => {
					s.habilitado = v;
					await guardar();
				})
			);

		new Setting(containerEl).setName("Lápiz").setHeading();

		new Setting(containerEl)
			.setName("Grosor del bolígrafo")
			.setDesc("Grosor inicial, en puntos. La presión del lápiz lo hace variar.")
			.addSlider((sl) =>
				sl
					.setLimits(0.5, 8, 0.5)
					.setValue(s.grosorBoligrafo)
					.setDynamicTooltip()
					.onChange(async (v) => {
						s.grosorBoligrafo = v;
						await guardar();
					})
			);

		new Setting(containerEl)
			.setName("Grosor del resaltador")
			.setDesc("Grosor inicial, en puntos.")
			.addSlider((sl) =>
				sl
					.setLimits(4, 30, 1)
					.setValue(s.grosorResaltador)
					.setDynamicTooltip()
					.onChange(async (v) => {
						s.grosorResaltador = v;
						await guardar();
					})
			);

		this.ajusteColores(
			"Colores del bolígrafo",
			() => s.coloresBoligrafo,
			(c) => (s.coloresBoligrafo = c),
			DEFAULT_SETTINGS.coloresBoligrafo
		);
		this.ajusteColores(
			"Colores del resaltador",
			() => s.coloresResaltador,
			(c) => (s.coloresResaltador = c),
			DEFAULT_SETTINGS.coloresResaltador
		);

		new Setting(containerEl).setName("Rechazo de palma").setHeading();

		new Setting(containerEl)
			.setName("Tiempo de bloqueo tras usar el lápiz")
			.setDesc("Milisegundos durante los que se ignoran los toques después de levantar o acercar el lápiz.")
			.addSlider((sl) =>
				sl
					.setLimits(0, 2000, 100)
					.setValue(s.retrasoPalma)
					.setDynamicTooltip()
					.onChange(async (v) => {
						s.retrasoPalma = v;
						await guardar();
					})
			);

		new Setting(containerEl)
			.setName("Tamaño mínimo de la palma")
			.setDesc("Los contactos más grandes que esto (en píxeles) se ignoran. Bájalo si la palma todavía mueve la página.")
			.addSlider((sl) =>
				sl
					.setLimits(10, 100, 5)
					.setValue(s.tamanoPalma)
					.setDynamicTooltip()
					.onChange(async (v) => {
						s.tamanoPalma = v;
						await guardar();
					})
			);

		new Setting(containerEl)
			.setName("Dibujar con el dedo")
			.setDesc("Para usar el editor sin lápiz. Con esta opción, un dedo dibuja en lugar de desplazar.")
			.addToggle((t) =>
				t.setValue(s.dibujarConDedo).onChange(async (v) => {
					s.dibujarConDedo = v;
					await guardar();
				})
			);

		new Setting(containerEl).setName("Guardado").setHeading();

		new Setting(containerEl)
			.setName("Copia de seguridad antes de guardar")
			.setDesc("Guarda el PDF original en la carpeta del plugin (copias/) antes de sobrescribirlo.")
			.addToggle((t) =>
				t.setValue(s.copiaSeguridad).onChange(async (v) => {
					s.copiaSeguridad = v;
					await guardar();
				})
			);

		new Setting(containerEl).setName("Avanzado").setHeading();

		new Setting(containerEl)
			.setName("Modo depuración")
			.setDesc("Muestra mensajes adicionales en la consola de desarrollador.")
			.addToggle((t) =>
				t.setValue(s.modoDepuracion).onChange(async (v) => {
					s.modoDepuracion = v;
					await guardar();
				})
			);
	}

	private ajusteColores(
		nombre: string,
		leer: () => string[],
		escribir: (c: string[]) => void,
		porDefecto: string[]
	) {
		new Setting(this.containerEl)
			.setName(nombre)
			.setDesc("Códigos hexadecimales separados por comas, por ejemplo #1e1e1e, #2563eb.")
			.addText((t) =>
				t.setValue(leer().join(", ")).onChange(async (v) => {
					const colores = v
						.split(",")
						.map((c) => c.trim())
						.filter((c) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c));
					escribir(colores.length > 0 ? colores : porDefecto);
					await this.plugin.saveSettings();
				})
			);
	}
}
