import { App, Modal, Setting } from "obsidian";
import { esClaro } from "../pdf/color";
import { EstiloPortada, NOMBRES_ESTILO_PORTADA, OpcionesNuevoPdf } from "../pdf/crear";
import { unirRuta } from "../archivos";
import { FondoPagina, NOMBRES_FONDO, TAMANOS_PAGINA, TamanoPagina } from "../pdf/fondos";

/** Lo que el diálogo recuerda entre usos (se guarda en los ajustes). */
export interface PreferenciasNuevoPdf {
	tamano: TamanoPagina;
	horizontal: boolean;
	fondo: FondoPagina;
	conPortada: boolean;
	colorPortada: string;
	estiloPortada: EstiloPortada;
}

export interface ResultadoNuevoPdf {
	nombre: string;
	/** Carpeta final, con la subcarpeta de recursos si se eligió. */
	carpeta: string;
	/** Valor final del interruptor de recursos, o null si no se mostró. */
	enRecursos: boolean | null;
	opciones: OpcionesNuevoPdf;
	preferencias: PreferenciasNuevoPdf;
}

const COLORES_PORTADA = ["#1e3a8a", "#0f766e", "#7c3aed", "#be123c", "#ea580c", "#facc15", "#334155"];

/**
 * Diálogo "Nuevo PDF a mano": nombre, tamaño, fondo de las páginas y portada
 * opcional con vista previa.
 */
export class NuevoPdfModal extends Modal {
	private nombre = "Sin título";
	private titulo = "";
	private tituloEditado = false;
	private subtitulo = "";
	private conFecha = true;
	private paginas = 1;
	private p: PreferenciasNuevoPdf;
	private vistaPortada: HTMLElement | null = null;
	private seccionPortada: HTMLElement | null = null;
	private creado = false;
	private enRecursos: boolean;

	/**
	 * @param recursos Subcarpeta de recursos que se puede activar en el diálogo,
	 *   o null para guardar siempre en `carpeta`.
	 */
	constructor(
		app: App,
		private carpeta: string,
		private recursos: { nombre: string; activa: boolean } | null,
		preferencias: PreferenciasNuevoPdf,
		private alCrear: (r: ResultadoNuevoPdf) => void | Promise<void>
	) {
		super(app);
		this.p = { ...preferencias };
		this.enRecursos = recursos?.activa ?? false;
	}

	/** Carpeta donde se guardará el PDF ("" = raíz de la bóveda). */
	private get destino(): string {
		return this.recursos && this.enRecursos ? unirRuta(this.carpeta, this.recursos.nombre) : this.carpeta;
	}

	onOpen() {
		this.modalEl.addClass("mp-modal-nuevo");
		this.titleEl.setText("Nuevo PDF a mano");
		const c = this.contentEl;

		// Nombre
		const nombre = new Setting(c).setName("Nombre").addText((t) => {
			t.setValue(this.nombre).onChange((v) => {
				this.nombre = v;
				if (!this.tituloEditado) this.titulo = v;
				this.actualizarPortada();
			});
			t.inputEl.addEventListener("keydown", (e) => {
				if (e.key === "Enter") void this.crear();
			});
			window.setTimeout(() => t.inputEl.select(), 0);
		});
		const mostrarDestino = () => nombre.setDesc(`Se guardará como PDF en: ${this.destino || "/ (raíz de la bóveda)"}`);
		mostrarDestino();

		const recursos = this.recursos;
		if (recursos) {
			new Setting(c)
				.setName(`Guardar en la subcarpeta «${recursos.nombre}»`)
				.setDesc("Útil para tener los PDF de una nota juntos. Se crea si no existe.")
				.addToggle((t) =>
					t.setValue(this.enRecursos).onChange((v) => {
						this.enRecursos = v;
						mostrarDestino();
					})
				);
		}

		// Tamaño
		new Setting(c)
			.setName("Tamaño")
			.addDropdown((d) => {
				for (const [id, t] of Object.entries(TAMANOS_PAGINA)) d.addOption(id, t.nombre);
				d.setValue(this.p.tamano).onChange((v) => (this.p.tamano = v as TamanoPagina));
			})
			.addToggle((t) => t.setTooltip("Horizontal").setValue(this.p.horizontal).onChange((v) => (this.p.horizontal = v)))
			.then((s) => s.controlEl.createSpan({ cls: "mp-etiqueta-control", text: "Horizontal" }));

		new Setting(c)
			.setName("Páginas")
			.setDesc("Páginas para escribir (sin contar la portada). Luego puedes añadir más desde el editor.")
			.addSlider((s) =>
				s
					.setLimits(1, 30, 1)
					.setValue(this.paginas)
					.setDynamicTooltip()
					.onChange((v) => (this.paginas = v))
			);

		// Fondo
		c.createEl("h4", { cls: "mp-subtitulo", text: "Fondo" });
		const fondos = c.createDiv({ cls: "mp-tarjetas" });
		for (const fondo of Object.keys(NOMBRES_FONDO) as FondoPagina[]) {
			this.tarjeta(fondos, NOMBRES_FONDO[fondo], `mp-fondo-${fondo}`, fondo === this.p.fondo, (el) => {
				this.p.fondo = fondo;
				this.marcar(fondos, el);
			});
		}

		// Portada
		new Setting(c)
			.setName("Portada")
			.setDesc("Añade una primera página con título, subtítulo y fecha.")
			.setHeading()
			.addToggle((t) =>
				t.setValue(this.p.conPortada).onChange((v) => {
					this.p.conPortada = v;
					this.seccionPortada?.toggleClass("mp-oculto", !v);
				})
			);
		this.seccionPortada = c.createDiv({ cls: "mp-seccion-portada" });
		this.seccionPortada.toggleClass("mp-oculto", !this.p.conPortada);
		this.construirPortada(this.seccionPortada);

		// Botones
		new Setting(c)
			.addButton((b) => b.setButtonText("Cancelar").onClick(() => this.close()))
			.addButton((b) => b.setButtonText("Crear").setCta().onClick(() => void this.crear()));
	}

	onClose() {
		this.contentEl.empty();
	}

	private construirPortada(el: HTMLElement) {
		const fila = el.createDiv({ cls: "mp-portada-fila" });
		const campos = fila.createDiv({ cls: "mp-portada-campos" });
		this.vistaPortada = fila.createDiv({ cls: "mp-vista-portada" });

		new Setting(campos).setName("Título").addText((t) =>
			t
				.setPlaceholder("Igual que el nombre")
				.setValue(this.titulo)
				.onChange((v) => {
					this.titulo = v;
					this.tituloEditado = v.length > 0;
					if (!this.tituloEditado) this.titulo = this.nombre;
					this.actualizarPortada();
				})
		);
		new Setting(campos).setName("Subtítulo").addText((t) =>
			t
				.setPlaceholder("Asignatura, autor…")
				.setValue(this.subtitulo)
				.onChange((v) => {
					this.subtitulo = v;
					this.actualizarPortada();
				})
		);
		new Setting(campos).setName("Mostrar la fecha").addToggle((t) =>
			t.setValue(this.conFecha).onChange((v) => {
				this.conFecha = v;
				this.actualizarPortada();
			})
		);

		const color = new Setting(campos).setName("Color");
		const muestras = color.controlEl.createDiv({ cls: "mp-grupo" });
		for (const hex of COLORES_PORTADA) {
			const b = muestras.createEl("button", { cls: "mp-color", attr: { "aria-label": hex, "data-color": hex } });
			b.style.setProperty("--mp-color", hex);
			b.addEventListener("click", () => this.elegirColor(hex));
		}
		color.addColorPicker((cp) => cp.setValue(this.p.colorPortada).onChange((v) => this.elegirColor(v)));

		el.createEl("h4", { cls: "mp-subtitulo", text: "Estilo de la portada" });
		const estilos = el.createDiv({ cls: "mp-tarjetas" });
		for (const estilo of Object.keys(NOMBRES_ESTILO_PORTADA) as EstiloPortada[]) {
			this.tarjeta(estilos, NOMBRES_ESTILO_PORTADA[estilo], `mp-portada mp-portada-${estilo}`, estilo === this.p.estiloPortada, (t) => {
				this.p.estiloPortada = estilo;
				this.marcar(estilos, t);
				this.actualizarPortada();
			});
		}
		this.titulo = this.nombre;
		this.actualizarPortada();
	}

	private elegirColor(hex: string) {
		this.p.colorPortada = hex;
		this.actualizarPortada();
	}

	/** Vista previa de la portada con los valores actuales. */
	private actualizarPortada() {
		const v = this.vistaPortada;
		if (!v) return;
		v.empty();
		v.className = `mp-vista-portada mp-portada mp-portada-${this.p.estiloPortada}`;
		v.style.setProperty("--mp-portada", this.p.colorPortada);
		v.style.setProperty("--mp-portada-texto", esClaro(this.p.colorPortada) ? "#222226" : "#ffffff");
		v.createDiv({ cls: "mp-portada-titulo", text: this.titulo || "Sin título" });
		if (this.subtitulo) v.createDiv({ cls: "mp-portada-subtitulo", text: this.subtitulo });
		if (this.conFecha) v.createDiv({ cls: "mp-portada-fecha", text: fechaDeHoy() });
		this.contentEl.querySelectorAll<HTMLElement>(".mp-seccion-portada .mp-color").forEach((b) => {
			b.toggleClass("is-active", b.dataset.color === this.p.colorPortada);
		});
		this.contentEl.querySelectorAll<HTMLElement>(".mp-tarjeta .mp-portada").forEach((b) => {
			b.style.setProperty("--mp-portada", this.p.colorPortada);
		});
	}

	private tarjeta(padre: HTMLElement, nombre: string, clsVista: string, activa: boolean, alElegir: (el: HTMLElement) => void) {
		const t = padre.createEl("button", { cls: "mp-tarjeta" });
		t.createDiv({ cls: `mp-tarjeta-vista ${clsVista}` });
		t.createDiv({ cls: "mp-tarjeta-nombre", text: nombre });
		if (activa) t.addClass("is-active");
		t.addEventListener("click", () => alElegir(t));
	}

	private marcar(grupo: HTMLElement, elegida: HTMLElement) {
		grupo.querySelectorAll(".mp-tarjeta").forEach((t) => t.removeClass("is-active"));
		elegida.addClass("is-active");
	}

	private async crear() {
		if (this.creado) return;
		const nombre = this.nombre.trim().replace(/[\\/:*?"<>|#^[\]]/g, "-") || "Sin título";
		this.creado = true;
		await this.alCrear({
			nombre,
			carpeta: this.destino,
			enRecursos: this.recursos ? this.enRecursos : null,
			preferencias: this.p,
			opciones: {
				tamano: this.p.tamano,
				horizontal: this.p.horizontal,
				fondo: this.p.fondo,
				paginas: this.paginas,
				portada: this.p.conPortada
					? {
							titulo: this.titulo || nombre,
							subtitulo: this.subtitulo,
							fecha: this.conFecha ? fechaDeHoy() : null,
							color: this.p.colorPortada,
							estilo: this.p.estiloPortada,
					  }
					: null,
			},
		});
		this.close();
	}
}

function fechaDeHoy(): string {
	return new Date().toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" });
}
