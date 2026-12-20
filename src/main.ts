import { Notice, Plugin } from "obsidian";
import { DEFAULT_SETTINGS, MiPluginSettings, MiPluginSettingTab } from "./settings";

export default class MiPlugin extends Plugin {
	settings: MiPluginSettings;

	async onload() {
		await this.loadSettings();
		this.log("Cargando plugin");

		// Icono en la barra lateral izquierda
		this.addRibbonIcon("sparkles", "Mi Plugin", () => {
			this.mostrarSaludo();
		});

		// Comando de ejemplo en la paleta de comandos (Ctrl/Cmd + P)
		this.addCommand({
			id: "mostrar-saludo",
			name: "Mostrar saludo",
			callback: () => this.mostrarSaludo(),
		});

		// Pestaña de ajustes
		this.addSettingTab(new MiPluginSettingTab(this.app, this));
	}

	onunload() {
		this.log("Descargando plugin");
	}

	private mostrarSaludo() {
		if (!this.settings.habilitado) {
			new Notice("Mi Plugin está deshabilitado en los ajustes.");
			return;
		}
		new Notice(this.settings.textoEjemplo);
	}

	log(...args: unknown[]) {
		if (this.settings?.modoDepuracion) {
			console.log("[Mi Plugin]", ...args);
		}
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}
