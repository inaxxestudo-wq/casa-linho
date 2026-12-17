const menosMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Leque de tratamentos ----------
const leque = document.querySelector('.leque');
const trilho = document.getElementById('cartas');
const cartas = [...trilho.children];
const botaoPausa = document.getElementById('pausa');
const luzes = [...document.getElementById('aura').children];
const total = cartas.length;
const TEMPO_POR_CARTA = 3200;
const TEMPO_DE_LEITURA = 10000;
let atual = 0;
const parado = { botao: menosMovimento, mouse: false, foco: false, arraste: false, foraDaTela: false, escolha: false };
const posicoes = new Array(total).fill(null);

// puxada: quantas cartas o dedo já arrastou (0.5 = meia carta)
function arrumar(puxada = 0) {
  cartas.forEach((carta, i) => {
    let d = (((i - atual + puxada) % total) + total) % total;
    if (d > total / 2) d -= total;
    const antes = posicoes[i];
    // A carta do fundo sai pelo lado em que já estava, sem atravessar o leque.
    if (Math.abs(d) === total / 2 && antes !== null && antes !== 0) d = Math.sign(antes) * Math.abs(d);
    if (!puxada && antes !== null && Math.abs(d - antes) > total / 2) {
      carta.classList.add('salto');
      posicionar(carta, Math.sign(d) * (total / 2));
      carta.getBoundingClientRect();
      carta.classList.remove('salto');
    }
    posicoes[i] = d;
    posicionar(carta, d);
    const ativa = Math.abs(d) < 0.5;
    carta.classList.toggle('ativa', ativa);
    luzes[i].classList.toggle('acesa', ativa);
    carta.querySelector('.carta__mais').inert = !ativa;
  });
}
function posicionar(carta, d) {
  const a = Math.abs(d);
  carta.style.setProperty('--d', d.toFixed(3));
  carta.style.setProperty('--a', a.toFixed(3));
  carta.style.setProperty('--dx', Math.max(0, Math.min(1, d)).toFixed(3));
  carta.style.setProperty('--o', Math.max(0, Math.min(1, 3 - a)).toFixed(3));
  carta.style.zIndex = 10 - Math.round(a);
}
// Com a descrição escondida, o título desce até a base da carta.
function medir() {
  cartas.forEach((c) => c.style.setProperty('--desce', `${c.querySelector('.carta__mais').offsetHeight}px`));
}
function ir(i) { atual = ((i % total) + total) % total; arrumar(); }

let relogio;
function agendarGiro() {
  clearInterval(relogio);
  if (!Object.values(parado).some(Boolean)) relogio = setInterval(() => ir(atual + 1), TEMPO_POR_CARTA);
  botaoPausa.textContent = parado.botao ? 'Girar' : 'Pausar';
}
function parar(motivo, valor) { parado[motivo] = valor; agendarGiro(); }
// Quem escolhe uma carta ganha um tempo para ler antes de o leque voltar a girar.
let descanso;
function escolher(i) {
  ir(i);
  parar('escolha', true);
  clearTimeout(descanso);
  descanso = setTimeout(() => parar('escolha', false), TEMPO_DE_LEITURA);
}

botaoPausa.addEventListener('click', () => parar('botao', !parado.botao));
document.getElementById('anterior').addEventListener('click', () => escolher(atual - 1));
document.getElementById('proximo').addEventListener('click', () => escolher(atual + 1));
trilho.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') parar('mouse', true); });
trilho.addEventListener('pointerleave', () => parar('mouse', false));
trilho.addEventListener('focusin', () => parar('foco', true));
trilho.addEventListener('focusout', () => parar('foco', false));
new IntersectionObserver(([e]) => parar('foraDaTela', !e.isIntersecting)).observe(trilho);

// Arrastar: o leque acompanha o dedo e encaixa na carta mais próxima ao soltar
let inicioX = null;
let puxada = 0;
let arrastou = false;
trilho.addEventListener('dragstart', (e) => e.preventDefault());
trilho.addEventListener('pointerdown', (e) => { if (e.button === 0) { inicioX = e.clientX; puxada = 0; arrastou = false; } });
window.addEventListener('pointermove', (e) => {
  if (inicioX === null) return;
  const dx = e.clientX - inicioX;
  if (!arrastou && Math.abs(dx) < 8) return;
  if (!arrastou) { arrastou = true; trilho.classList.add('arrastando'); parar('arraste', true); }
  puxada = Math.max(-2, Math.min(2, dx / (cartas[0].offsetWidth * 0.85)));
  arrumar(puxada);
});
function soltar() {
  if (inicioX === null) return;
  inicioX = null;
  if (!arrastou) return;
  trilho.classList.remove('arrastando');
  // Um quinto da carta já basta para virar.
  const passos = Math.sign(puxada) * Math.floor(Math.abs(puxada) + 0.8);
  puxada = 0;
  escolher(atual - passos);
  parar('arraste', false);
  setTimeout(() => { arrastou = false; }, 0);
}
window.addEventListener('pointerup', soltar);
window.addEventListener('pointercancel', soltar);
trilho.addEventListener('click', (e) => {
  if (arrastou) { e.preventDefault(); e.stopPropagation(); return; }
  const i = cartas.indexOf(e.target.closest('.carta'));
  if (i >= 0 && i !== atual) escolher(i);
}, true);

// A foto da carta ativa acompanha o mouse de leve
if (!menosMovimento) {
  const limitar = (v) => Math.max(-1, Math.min(1, v));
  trilho.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const c = cartas[atual];
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', `${limitar(((e.clientX - r.left) / r.width) * 2 - 1) * -5}px`);
    c.style.setProperty('--my', `${limitar(((e.clientY - r.top) / r.height) * 2 - 1) * -5}px`);
  });
}

arrumar();
medir();
window.addEventListener('resize', medir);
document.fonts?.ready.then(medir);
setTimeout(() => leque.classList.add('aberto'), 60);
agendarGiro();

// ---------- Movimento ligado à rolagem ----------
const observador = new IntersectionObserver((itens) => itens.forEach((i) => {
  if (i.isIntersecting) { i.target.classList.add('visivel'); observador.unobserve(i.target); }
}), { rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('[data-surge]').forEach((el) => observador.observe(el));

if (!menosMovimento) {
  const imersao = document.getElementById('imersao');
  imersao.classList.add('viva');
  const frase = document.getElementById('frase');
  const palavras = frase.textContent.trim().split(' ').map((t) => Object.assign(document.createElement('span'), { textContent: t }));
  frase.replaceChildren(...palavras.flatMap((p, i) => (i ? [' ', p] : [p])));
  const passos = [...document.querySelectorAll('.passo')];
  const entre = (v) => Math.max(0, Math.min(1, v));
  let pedido = false;
  const quadro = () => {
    pedido = false;
    const alto = window.innerHeight;
    const r = imersao.getBoundingClientRect();
    // A foto termina de abrir quando encosta no topo; a frase acende logo em seguida.
    const abre = entre((alto - r.top) / (alto * 1.05));
    imersao.style.setProperty('--fecha', ((1 - abre) ** 1.4).toFixed(4));
    const avanco = entre((alto * 0.15 - r.top) / (alto * 0.65));
    palavras.forEach((p, i) => p.style.setProperty('--luz', entre(avanco * (palavras.length + 4) - i).toFixed(2)));
    const topos = passos.map((p) => p.getBoundingClientRect().top);
    passos.slice(0, -1).forEach((p, i) => {
      const perto = entre(1 - (topos[i + 1] - 104) / (alto * 0.7));
      p.style.setProperty('--s', (1 - perto * 0.04 * (passos.length - 1 - i)).toFixed(4));
    });
  };
  const pedir = () => { if (!pedido) { pedido = true; requestAnimationFrame(quadro); } };
  window.addEventListener('scroll', pedir, { passive: true });
  window.addEventListener('resize', pedir);
  quadro();
}

// ---------- Depoimentos no celular: setas e contador ----------
const lista = document.getElementById('relatos-lista');
const relatos = [...lista.children];
const voltar = document.getElementById('relato-anterior');
const avancar = document.getElementById('relato-proximo');
const conta = document.getElementById('relato-conta');
let relatoAtual = 0;
let fimDaRolagem;
const larguraRelato = () => relatos[1].offsetLeft - relatos[0].offsetLeft;
function mostrarRelato(i) {
  relatoAtual = Math.max(0, Math.min(relatos.length - 1, i));
  conta.textContent = `${relatoAtual + 1} de ${relatos.length}`;
  voltar.disabled = relatoAtual === 0;
  avancar.disabled = relatoAtual === relatos.length - 1;
}
// O contador responde na hora ao toque; a lista vai atrás.
function irRelato(i) {
  mostrarRelato(i);
  lista.scrollTo({ left: relatoAtual * larguraRelato(), behavior: menosMovimento ? 'auto' : 'smooth' });
}
voltar.addEventListener('click', () => irRelato(relatoAtual - 1));
avancar.addEventListener('click', () => irRelato(relatoAtual + 1));
// Ao passar com o dedo, confere a posição quando a lista para.
lista.addEventListener('scroll', () => {
  clearTimeout(fimDaRolagem);
  fimDaRolagem = setTimeout(() => {
    const noFim = lista.scrollLeft >= lista.scrollWidth - lista.clientWidth - 2;
    mostrarRelato(noFim ? relatos.length - 1 : Math.round(lista.scrollLeft / larguraRelato()));
  }, 140);
}, { passive: true });
voltar.disabled = true;

// ---------- Agendamento ----------
// Para publicar, preencha data-whatsapp no formulário só com números: 55 + DDD + telefone.
const form = document.getElementById('form-agenda');
const nome = document.getElementById('nome');
const interesse = document.getElementById('interesse');
const ajuda = document.getElementById('nome-ajuda');
const estado = document.getElementById('estado');
const previa = document.getElementById('mensagem');
const balao = document.getElementById('balao');
let espera;

function montarMensagem() {
  const n = nome.value.trim();
  const abertura = n ? `Olá! Meu nome é ${n} e gostaria de agendar uma avaliação.` : 'Olá! Gostaria de agendar uma avaliação.';
  const assunto = interesse.value ? `Tenho interesse em ${interesse.value.toLowerCase()}.` : 'Ainda não sei qual tratamento procurar.';
  return `${abertura} ${assunto} Prefiro ${form.elements.periodo.value}.`;
}
function atualizar() {
  estado.textContent = '';
  if (nome.value.trim()) { nome.removeAttribute('aria-invalid'); ajuda.textContent = ''; }
  clearTimeout(espera);
  if (menosMovimento) { previa.textContent = montarMensagem(); return; }
  balao.classList.add('escrevendo');
  espera = setTimeout(() => { previa.textContent = montarMensagem(); balao.classList.remove('escrevendo'); }, 650);
}
form.addEventListener('input', atualizar);
document.querySelectorAll('[data-interesse]').forEach((link) => {
  link.addEventListener('click', () => { interesse.value = link.dataset.interesse; atualizar(); });
});
form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!nome.value.trim()) {
    nome.setAttribute('aria-invalid', 'true');
    ajuda.textContent = 'Escreva seu nome para a clínica saber quem está chamando.';
    nome.focus();
    return;
  }
  const numero = form.dataset.whatsapp.replace(/\D/g, '');
  if (!numero) {
    estado.textContent = 'Demonstração: nada foi enviado. Na página real, o WhatsApp abre com a mensagem pronta.';
    return;
  }
  window.open(`https://wa.me/${numero}?text=${encodeURIComponent(montarMensagem())}`, '_blank', 'noopener');
});
