import { App, PluginSettingTab, Setting } from "obsidian";
import type MiPlugin from "./main";

/** Ajustes que el plugin guarda en data.json. */
export interface MiPluginSettings {
	/** Activa o desactiva el plugin sin desinstalarlo. */
	habilitado: boolean;
	/** Texto de ejemplo; se reemplazará cuando se definan las funciones. */
	textoEjemplo: string;
	/** Muestra mensajes de depuración en la consola. */
	modoDepuracion: boolean;
}

export const DEFAULT_SETTINGS: MiPluginSettings = {
	habilitado: true,
	textoEjemplo: "Hola desde Mi Plugin",
	modoDepuracion: false,
};

/** Pestaña de ajustes genérica que aparece en Ajustes → Mi Plugin. */
export class MiPluginSettingTab extends PluginSettingTab {
	plugin: MiPlugin;

	constructor(app: App, plugin: MiPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		new Setting(containerEl).setName("General").setHeading();

		new Setting(containerEl)
			.setName("Habilitar plugin")
			.setDesc("Activa o desactiva las funciones del plugin.")
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.habilitado)
					.onChange(async (value) => {
						this.plugin.settings.habilitado = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Texto de ejemplo")
			.setDesc("Texto que muestra el comando de ejemplo.")
			.addText((text) =>
				text
					.setPlaceholder("Escribe un texto")
					.setValue(this.plugin.settings.textoEjemplo)
					.onChange(async (value) => {
						this.plugin.settings.textoEjemplo = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl).setName("Avanzado").setHeading();

		new Setting(containerEl)
			.setName("Modo depuración")
			.setDesc("Muestra mensajes adicionales en la consola de desarrollador.")
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.modoDepuracion)
					.onChange(async (value) => {
						this.plugin.settings.modoDepuracion = value;
						await this.plugin.saveSettings();
					})
			);
	}
}
