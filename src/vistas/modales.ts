import { App, FuzzySuggestModal, Modal, Setting, TFile } from "obsidian";

/** Lista los PDF de la bóveda para abrir uno en el editor. */
export class SelectorPdfModal extends FuzzySuggestModal<TFile> {
	constructor(app: App, private alElegir: (archivo: TFile) => void) {
		super(app);
		this.setPlaceholder("Elige un PDF para editar con el lápiz");
	}

	getItems(): TFile[] {
		return this.app.vault.getFiles().filter((f) => f.extension.toLowerCase() === "pdf");
	}

	getItemText(archivo: TFile): string {
		return archivo.path;
	}

	onChooseItem(archivo: TFile): void {
		this.alElegir(archivo);
	}
}

export type RespuestaCambios = "guardar" | "descartar";

/**
 * Pregunta qué hacer con los trazos sin guardar al cerrar el editor.
 * Si el usuario cierra el aviso sin elegir, se guarda (para no perder trabajo).
 */
export class CambiosSinGuardarModal extends Modal {
	private respuesta: RespuestaCambios = "guardar";
	private resolver: ((r: RespuestaCambios) => void) | null = null;

	constructor(app: App, private nombreArchivo: string) {
		super(app);
	}

	preguntar(): Promise<RespuestaCambios> {
		return new Promise((resolve) => {
			this.resolver = resolve;
			this.open();
		});
	}

	onOpen() {
		this.titleEl.setText("Cambios sin guardar");
		this.contentEl.createEl("p", {
			text: `"${this.nombreArchivo}" tiene trazos sin guardar. Si cierras este aviso sin elegir, se guardarán.`,
		});
		new Setting(this.contentEl)
			.addButton((b) =>
				b.setButtonText("Descartar").setWarning().onClick(() => {
					this.respuesta = "descartar";
					this.close();
				})
			)
			.addButton((b) =>
				b.setButtonText("Guardar").setCta().onClick(() => {
					this.respuesta = "guardar";
					this.close();
				})
			);
	}

	onClose() {
		this.contentEl.empty();
		this.resolver?.(this.respuesta);
		this.resolver = null;
	}
}
