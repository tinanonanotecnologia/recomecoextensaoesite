import { cleanDuration } from './cleanTiming.js'

const storageKey = 'recomeco:tempo-limpo-site:v1'
const units = ['anos', 'meses', 'dias', 'h', 'min', 's']

class CleanTunnel extends HTMLElement {
  static observedAttributes = ['start-time']
  #timer
  #start

  constructor() {
    super()
    this.attachShadow({ mode: 'open' }).innerHTML = `
      <style>
        :host { display:block; container-type:inline-size; min-width:0; font: inherit; color:#103b20; }
        *, *::before, *::after { box-sizing:border-box; }
        button, input { font:inherit; }
        button { cursor:pointer; }
        button:focus-visible, input:focus-visible { outline:3px solid #ed9b11; outline-offset:3px; }
        .scene {
          container-type:inline-size; position:relative; isolation:isolate; overflow:hidden;
          display:grid; align-content:end; justify-items:center; gap:clamp(6px, 1.3cqw, 13px);
          min-height:clamp(170px, 52cqw, 440px); padding:38px 7px 12px;
          background:var(--recomeco-tunnel-image) center top / cover no-repeat, #134827;
          border:1px solid #d5ad50; border-radius:14px;
          box-shadow:0 3px 7px #20371834, inset 0 1px 0 #fff6b7;
        }
        .scene::before { content:''; position:absolute; inset:0; z-index:-1; background:linear-gradient(transparent 15%, #07351d25 55%, #061d10aa); }
        .edit, .readout, .unit {
          border:1px solid #e6ac30; background:linear-gradient(#fffdf0,#ffe7ad);
          color:#143b1c; box-shadow:inset 0 2px 0 #fff, 0 3px 10px #05241289;
        }
        .edit { position:absolute; top:8px; right:8px; border-radius:999px; padding:5px 10px; font-size:clamp(11px, 2.1cqw, 16px); font-weight:800; }
        .edit::after { content:''; position:absolute; right:18px; bottom:-5px; width:9px; height:9px; background:#ffe7ad; border-right:1px solid #e6ac30; border-bottom:1px solid #e6ac30; transform:rotate(45deg); }
        .readout { display:grid; justify-items:center; min-width:min(100%, 180px); padding:6px 14px; border:2px solid #e4a525; border-radius:16px; line-height:1.04; }
        .readout span { font-size:clamp(10px, 2.4cqw, 19px); font-weight:900; letter-spacing:.05em; text-transform:uppercase; }
        .readout strong { font-size:clamp(24px, 7cqw, 65px); font-weight:950; }
        .units { display:grid; grid-template-columns:repeat(6,minmax(0,1fr)); gap:3px; width:min(100%, 450px); text-align:center; }
        .unit { display:grid; border-radius:7px; padding:3px 1px; font-size:clamp(9px, 2.3cqw, 16px); line-height:1.12; }
        .unit strong, .readout strong { font-variant-numeric:tabular-nums; }
        dialog { width:min(calc(100% - 24px), 410px); max-height:calc(100% - 16px); overflow:auto; color:#143b1c; background:#fff8e5; border:1px solid #dab565; border-radius:16px; padding:18px; box-shadow:0 12px 35px #0e2b225c; }
        dialog::backdrop { background:#10271e75; }
        h2 { margin:0 0 8px; font-size:1.25rem; line-height:1.1; }
        p { margin:0 0 10px; }
        .inputs { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; }
        label { display:grid; gap:3px; font-weight:700; }
        input { width:100%; min-width:0; border:1px solid #bfbf9c; border-radius:7px; padding:5px; background:white; color:inherit; }
        .actions { display:flex; justify-content:flex-end; gap:8px; margin-top:10px; }
        .actions button { border:1px solid #94a568; border-radius:8px; padding:6px 10px; background:#eaf1d1; color:inherit; font-weight:800; }
        .actions button[type=submit] { background:#176032; color:white; }
        .feedback { margin-top:8px; color:#861d14; }
      </style>
      <section class="scene" aria-label="Túnel do tempo limpo">
        <button class="edit" type="button">Defina aqui o seu tempo limpo</button>
        <button class="readout" type="button" aria-label="Editar o tempo limpo"><span>Tempo limpo</span><strong>— dias</strong></button>
        <div class="units">${units.map((unit) => `<span class="unit"><strong>—</strong><small>${unit}</small></span>`).join('')}</div>
      </section>
      <dialog aria-labelledby="clean-tunnel-title">
        <form>
          <h2 id="clean-tunnel-title">Defina seu tempo limpo</h2>
          <p>Informe quanto tempo já passou desde o início da sua contagem.</p>
          <div class="inputs">
            <label>Dias completos<input name="days" type="number" min="0" max="365000" step="1" required autofocus></label>
            <label>Horas<input name="hours" type="number" min="0" max="23" step="1" required></label>
            <label>Minutos<input name="minutes" type="number" min="0" max="59" step="1" required></label>
            <label>Segundos<input name="seconds" type="number" min="0" max="59" step="1" required></label>
          </div>
          <p class="feedback" role="alert" hidden></p>
          <div class="actions"><button type="button" class="cancel">Cancelar</button><button type="submit">Salvar tempo</button></div>
        </form>
      </dialog>`
    const dialog = this.shadowRoot.querySelector('dialog')
    const form = dialog.querySelector('form')
    const feedback = form.querySelector('.feedback')
    for (const button of this.shadowRoot.querySelectorAll('.edit, .readout')) {
      button.addEventListener('click', () => {
        const elapsed = this.#elapsed()
        form.elements.days.value = Math.floor(elapsed / 86400)
        form.elements.hours.value = Math.floor(elapsed / 3600) % 24
        form.elements.minutes.value = Math.floor(elapsed / 60) % 60
        form.elements.seconds.value = elapsed % 60
        feedback.hidden = true
        dialog.showModal()
      })
    }
    form.querySelector('.cancel').addEventListener('click', () => dialog.close())
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      const fields = new FormData(form)
      const elapsed = Number(fields.get('days')) * 86400 + Number(fields.get('hours')) * 3600 +
        Number(fields.get('minutes')) * 60 + Number(fields.get('seconds'))
      const since = Date.now() - elapsed * 1000
      try {
        if (this.hasAttribute('standalone')) {
          localStorage.setItem(storageKey, String(since))
          this.#start = since
          this.#render()
        } else if (!this.dispatchEvent(new CustomEvent('clean-start', { detail: since, cancelable: true }))) {
          throw new Error('Falha ao salvar')
        }
        dialog.close()
      } catch {
        feedback.textContent = 'Não foi possível salvar o tempo neste navegador.'
        feedback.hidden = false
      }
    })
  }

  connectedCallback() {
    if (this.hasAttribute('standalone')) {
      this.#refreshStorage()
      window.addEventListener('storage', this.#refreshStorage)
    }
    this.#render()
    this.#timer = window.setInterval(() => this.#render(), 1000)
  }

  disconnectedCallback() {
    window.clearInterval(this.#timer)
    window.removeEventListener('storage', this.#refreshStorage)
  }

  attributeChangedCallback(_name, _oldValue, value) {
    this.#start = value === null ? undefined : Number(value)
    this.#render()
  }

  #refreshStorage = () => {
    try {
      const saved = localStorage.getItem(storageKey)
      this.#start = saved === null ? undefined : Number(saved)
      this.#render()
    } catch { /* The editor will report an error if storage is unavailable. */ }
  }

  #elapsed(now = Date.now()) {
    return Number.isFinite(this.#start) ? Math.max(0, Math.floor((now - this.#start) / 1000)) : 0
  }

  #render() {
    const now = Date.now()
    const active = Number.isFinite(this.#start)
    const days = Math.floor(this.#elapsed(now) / 86400)
    this.shadowRoot.querySelector('.readout strong').textContent = active ? `${days.toLocaleString('pt-BR')} ${days === 1 ? 'dia' : 'dias'}` : '— dias'
    const parts = active ? cleanDuration(this.#start, now) : []
    this.shadowRoot.querySelectorAll('.unit strong').forEach((label, index) => {
      label.textContent = active ? String(parts[index]).padStart(2, '0') : '—'
    })
  }
}

customElements.define('recomeco-clean-tunnel', CleanTunnel)
