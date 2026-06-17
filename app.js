/* app.js - Versão Final Completa e Corrigida */
const catEmoji = { roupa: '👗', calcado: '👟', bolsa: '👜', acessorio: '💍', casa: '🏠', eletronico: '📱' };
const CLOUDINARY_CLOUD = 'drf2zd8iz';
const CLOUDINARY_PRESET = 'bz_troka';

function formatarPreco(valor) { return 'R$ ' + parseFloat(valor || 0).toFixed(2).replace('.', ','); }

let usuario = { nome: '', bairro: '', bio: '', avatar: '👤', email: '', lat: null, lng: null, uid: null };
let produtos = [];
let savedIds = new Set();
let currentPage = 'page-splash';
let abaAtiva = null;
let catAtiva = 'todas';
let buscaCatAtiva = 'todas';
let detalheAtual = null;
let ordemAtual = 0;
let starAtual = 0;
let paginaAtual = 6;
let chatAtualId = null;
let chatAtualUnsubscribe = null;
let chatAtualVendedorUid = null;
let fotosSelecionadas = [];
let fotosFiles = [];
let filtroMin = 0, filtroMax = Infinity, filtroCondicao = 'todos';
const ordens = ['Mais recentes', 'Menor preço', 'Maior preço'];
const notifs = [];
const PAGES_SEM_HASH = ['page-chat', 'page-detail', 'page-vendedor'];
let debounceTimer;

// Stories
let storiesData = [];
let storyAtualIdx = 0;
let storyTimer = null;
let storiesVistos = new Set(JSON.parse(localStorage.getItem('storiesVistos') || '[]'));

function toast(msg) { const t = document.getElementById('toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2500); }

function toggleDarkMode() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const novo = isDark ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', novo);
  localStorage.setItem('trokaTema', novo);
  const btn = document.getElementById('dark-toggle-btn');
  if (btn) btn.textContent = novo === 'dark' ? '☀️' : '🌙';
}
function aplicarTemaInicial() {
  const tema = localStorage.getItem('trokaTema') || 'light';
  document.documentElement.setAttribute('data-theme', tema);
  const btn = document.getElementById('dark-toggle-btn');
  if (btn) btn.textContent = tema === 'dark' ? '☀️' : '🌙';
}



function pedirLocalizacaoSeNecessario() { 
    if (usuario.lat && usuario.lng) { renderGrid(); return; } 
    if ("geolocation" in navigator) { 
        navigator.geolocation.getCurrentPosition(function(position) { 
            usuario.lat = position.coords.latitude; usuario.lng = position.coords.longitude; 
            if(usuario.uid) db.collection('usuarios').doc(usuario.uid).update({ lat: usuario.lat, lng: usuario.lng }).catch(e => console.log("Erro ao salvar geo", e)); 
            renderGrid(); 
        }, function(error) { console.warn("Usuário negou localização:", error); }); 
    } 
}

function getDistanciaKm(lat1, lon1, lat2, lon2) { 
    if (!lat1 || !lon1 || !lat2 || !lon2) return null; 
    const R = 6371; const dLat = deg2rad(lat2 - lat1); const dLon = deg2rad(lon2 - lon1); 
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) + Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) * Math.sin(dLon/2) * Math.sin(dLon/2); 
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); return (R * c).toFixed(1); 
}
function deg2rad(deg) { return deg * (Math.PI/180); }

function esconderLoading() { const ls = document.getElementById('loading-screen'); if (ls) ls.style.display = 'none'; }
function mostrarErroCarregamento(msg) { 
    const spinner = document.getElementById('main-spinner'); const text = document.getElementById('loading-text'); const retry = document.getElementById('retry-btn'); 
    if(spinner) spinner.style.display = 'none'; if(text) text.textContent = msg || "Erro de conexão."; if(retry) retry.style.display = 'block'; 
}

window.onload = function() {
  aplicarTemaInicial();
  showPage('page-splash');
  if (typeof firebase === 'undefined') { mostrarErroCarregamento("Erro: Firebase não carregou."); return; }
  const splashInicio = Date.now();
  auth.onAuthStateChanged(function (u) {
    const tempoDecorrido = Date.now() - splashInicio;
    const delay = Math.max(0, 600 - tempoDecorrido); // splash mínimo de 600ms
    setTimeout(() => {
      if (u) carregarUsuario(u.uid, u.email);
      else { esconderLoading(); showPage('page-onboarding'); }
    }, delay);
  }, function(error) { console.error("Erro no Auth:", error); mostrarErroCarregamento("Erro de autenticação."); });
};

function carregarUsuario(uid, email) {
  db.collection('usuarios').doc(uid).get().then(function (doc) {
    if (doc.exists) { const d = doc.data(); usuario = { uid, nome: d.nome || 'Usuário', bairro: d.bairro || '', bio: d.bio || '', avatar: d.avatar || '👤', email, lat: d.lat || null, lng: d.lng || null }; }
    else { usuario = { uid, nome: 'Usuário', bairro: '', bio: '', avatar: '👤', email, lat: null, lng: null }; db.collection('usuarios').doc(uid).set({ nome: 'Usuário', bairro: '', bio: '', avatar: '👤', email, criadoEm: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true }); }
    inicializarApp();
  }).catch((err) => { console.error('Erro ao carregar perfil:', err); mostrarErroCarregamento("Não foi possível carregar seus dados."); });
}

function atualizarSaudacao() {
    const el = document.getElementById('saudacao-txt');
    if (!el) return;
    const hora = new Date().getHours();
    let saudacao = 'Olá';
    if (hora >= 5 && hora < 12) saudacao = 'Bom dia';
    else if (hora >= 12 && hora < 18) saudacao = 'Boa tarde';
    else saudacao = 'Boa noite';
    const nome = usuario.nome && usuario.nome.trim() ? usuario.nome.split(' ')[0] : 'vizinho';
    el.innerHTML = `${saudacao}, <strong>${nome}</strong>! 👋`;
}

function inicializarApp() { 
    atualizarTopbar(); carregarProdutos(); carregarSalvos(); 
    const bottomnav = document.getElementById('bottomnav'); if (bottomnav) bottomnav.style.display = 'flex'; 
    renderNotifs(); atualizarBadges(); esconderLoading(); pedirLocalizacaoSeNecessario(); 
    atualizarSaudacao();
    // Restaurar página do hash ao fazer refresh
    const hash = window.location.hash.replace('#', '');
    const paginasValidas = ['page-home','page-busca','page-salvos','page-perfil','page-chat-list','page-notif','page-config','page-carteira'];
    if (hash && paginasValidas.includes(hash)) {
        showPage(hash);
    } else {
        showPage('page-home');
    }
}

function carregarSalvos() { if (!usuario.uid) return; db.collection('usuarios').doc(usuario.uid).collection('salvos').get().then(snap => { savedIds = new Set(); snap.forEach(doc => savedIds.add(doc.id)); renderSalvos(); renderGrid(); }).catch(err => console.error('Erro ao carregar salvos:', err)); }

function carregarProdutos() { 
    db.collection('produtos').orderBy('criadoEm', 'desc').onSnapshot(function (snap) { 
        produtos = []; snap.forEach(doc => { const d = doc.data(); produtos.push({ id: doc.id, emoji: d.emoji || '🛍️', fotos: d.fotos || [], nome: d.nome || '', preco: d.preco || 0, neg: d.neg || false, loc: d.loc || '', tipo: d.tipo || 'venda', cond: d.cond || 'usado', cat: d.cat || 'roupa', desc: d.desc || '', vendedor: d.vendedor || '', vendedorUid: d.vendedorUid || '', vendido: d.vendido || false, criadoEm: d.criadoEm, lat: d.lat || null, lng: d.lng || null }); }); 
        atualizarTopbar();
        if (currentPage === 'page-home') { renderGrid(); renderStories(); }
        else if (currentPage === 'page-busca') filtrarBusca();
        else if (currentPage === 'page-perfil') renderPerfil();
        else if (currentPage === 'page-salvos') renderSalvos();
    }, function (error) { console.error('Erro ao ouvir produtos:', error); }); 
}

function fazerLogin() { const email = document.getElementById('login-email')?.value.trim(); const senha = document.getElementById('login-senha')?.value; if (!email || !senha) { toast('Preencha e-mail e senha!'); return; } auth.signInWithEmailAndPassword(email, senha).then(() => toast('Bem-vindo de volta! 👋')).catch(e => toast(e.code === 'auth/user-not-found' || e.code === 'auth/wrong-password' ? 'E-mail ou senha incorretos.' : 'Erro: ' + e.message)); }
function fazerCadastro() { const nome = document.getElementById('cad-nome')?.value.trim(); const email = document.getElementById('cad-email')?.value.trim(); const bairro = document.getElementById('cad-bairro')?.value.trim(); const senha = document.getElementById('cad-senha')?.value; if (!nome || !email || !senha || senha.length < 6) { toast('Preencha tudo corretamente!'); return; } auth.createUserWithEmailAndPassword(email, senha).then(r => db.collection('usuarios').doc(r.user.uid).set({ nome, bairro, bio: '', avatar: '👤', email, criadoEm: firebase.firestore.FieldValue.serverTimestamp() })).then(() => toast('Conta criada! Bem-vindo! 🎉')).catch(e => toast(e.code === 'auth/email-already-in-use' ? 'E-mail já cadastrado.' : 'Erro: ' + e.message)); }
function fazerLogout() { auth.signOut().then(() => { produtos = []; usuario = { nome: '', bairro: '', bio: '', avatar: '👤', email: '' }; const bottomnav = document.getElementById('bottomnav'); if (bottomnav) bottomnav.style.display = 'none'; toast('Até logo! 👋'); showPage('page-login'); }); }

function _renderPage(id) { 
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active', 'page-enter')); 
    const el = document.getElementById(id); if (!el) return; 
    el.classList.add('active'); 
    if(id !== 'page-splash' && id !== 'page-login' && id !== 'page-cadastro' && id !== 'page-onboarding') el.classList.add('page-enter'); 
    currentPage = id; 
    const semNav = ['page-login', 'page-cadastro', 'page-onboarding', 'page-splash']; 
    const navPages = ['page-home', 'page-perfil', 'page-salvos', 'page-chat-list', 'page-busca']; 
    const nav = document.getElementById('bottomnav'); 
    if (semNav.includes(id)) { if (nav) nav.style.display = 'none'; } 
    else if (usuario.uid) { if (nav) nav.style.display = navPages.includes(id) ? 'flex' : 'none'; } 
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active')); 
    const navMap = { 'page-home': 'nav-home', 'page-busca': 'nav-busca', 'page-salvos': 'nav-salvos', 'page-perfil': 'nav-perfil' }; 
    if (navMap[id]) { const navEl = document.getElementById(navMap[id]); if (navEl) navEl.classList.add('active'); } 
    window.scrollTo(0, 0); 
    if (id === 'page-home') { renderGrid(); atualizarTopbar(); renderStories(); } 
    if (id === 'page-perfil') renderPerfil(); 
    if (id === 'page-salvos') renderSalvos(); 
    if (id === 'page-busca') filtrarBusca(); 
    if (id === 'page-vendedor') renderVendedor(); 
    if (id === 'page-chat-list') renderChatList(); 
    if (id === 'page-notif') renderNotifs(); 
    if (id === 'page-config') carregarConfigs(); 
    if (id === 'page-carteira') carregarCarteira();
}

function showPage(id) { _renderPage(id); if (!PAGES_SEM_HASH.includes(id)) { const hash = '#' + id; if (window.location.hash !== hash) history.replaceState({ page: id }, '', hash); } }

function goPage(id) { 
    _renderPage(id); 
    if (id === 'page-home') history.replaceState({ page: 'page-home' }, '', '#page-home'); 
    else { 
        const hashAtual = window.location.hash || '#page-home'; 
        const novoHash = PAGES_SEM_HASH.includes(id) ? hashAtual : '#' + id; 
        history.pushState({ page: id }, '', novoHash); 
    } 
}

function goBack() { 
    if (currentPage === 'page-chat') { 
        sairDoChat();
        chatAtualId = null; chatAtualVendedorUid = null;
        // Volta pra lista de chats se veio de lá, senão home
        showPage('page-chat-list');
        return;
    }
    if (currentPage === 'page-detail') { showPage('page-home'); return; }
    if (currentPage === 'page-vendedor') { showPage('page-detail'); return; }
    if (window.history.length > 2) {
        window.history.back();
    } else {
        showPage('page-home');
    }
}

window.addEventListener('popstate', function(e) {
    const page = e.state?.page || 'page-home';
    _renderPage(page);
});

function renderGrid() { 
    const gVendas = document.getElementById('grid-vendas'); if (!gVendas) return; 
    if(produtos.length === 0) { renderSkeletons(gVendas); renderSkeletons(document.getElementById('grid-trocas')); renderSkeletons(document.getElementById('grid-doacoes')); return; } 
    const searchInput = document.getElementById('searchInput'); const busca = (searchInput?.value || '').toLowerCase(); 
    let lista = produtos.filter(p => !p.vendido); // nunca mostra vendidos no feed
    if (catAtiva !== 'todas') lista = lista.filter(p => p.cat === catAtiva); 
    if (busca) lista = lista.filter(p => p.nome.toLowerCase().includes(busca) || p.desc.toLowerCase().includes(busca)); 
    if (filtroCondicao !== 'todos') lista = lista.filter(p => p.cond === filtroCondicao || p.tipo === 'doacao'); 
    if (filtroMax < Infinity) lista = lista.filter(p => (p.preco <= filtroMax && p.preco >= filtroMin) || p.tipo === 'doacao'); 
    if (ordemAtual === 1) lista.sort((a, b) => a.preco - b.preco); 
    else if (ordemAtual === 2) lista.sort((a, b) => b.preco - a.preco); 
    const vendas = lista.filter(p => p.tipo === 'venda'); const trocas = lista.filter(p => p.tipo === 'troca'); const doacoes = lista.filter(p => p.tipo === 'doacao'); 
    const secVendas = document.getElementById('secao-vendas'); const secTrocas = document.getElementById('secao-trocas'); const secDoacoes = document.getElementById('secao-doacoes'); 
    if (abaAtiva) { 
        if (secVendas) secVendas.style.display = abaAtiva === 'venda' ? '' : 'none'; 
        if (secTrocas) secTrocas.style.display = abaAtiva === 'troca' ? '' : 'none'; 
        if (secDoacoes) secDoacoes.style.display = abaAtiva === 'doacao' ? '' : 'none'; 
    } else { 
        if (secVendas) secVendas.style.display = ''; if (secTrocas) secTrocas.style.display = ''; if (secDoacoes) secDoacoes.style.display = ''; 
    } 
    // Quando aba ativa filtra apenas um tipo, mostra em grid vertical normal
    // Quando mostra "Todos", cada seção é scroll horizontal independente
    const usarGrid = !!abaAtiva;

    // Total real no banco, sem filtros de categoria/busca/filtro
    const totalVendasBanco = produtos.filter(p => p.tipo === 'venda' && !p.vendido).length;
    const totalTrocasBanco = produtos.filter(p => p.tipo === 'troca' && !p.vendido).length;
    const totalDoacoesBanco = produtos.filter(p => p.tipo === 'doacao' && !p.vendido).length;

    function renderSecao(grid, emptyEl, lista, totalNoBanco, msgVazio, msgFiltro) {
        if (!grid) return;
        grid.innerHTML = '';
        if (emptyEl) {
            if (lista.length === 0) {
                // Sem itens — decide a mensagem certa
                const msg = totalNoBanco === 0 ? (msgVazio || 'Nenhum item ainda.') : (msgFiltro || 'Nenhum resultado para esse filtro.');
                emptyEl.querySelector('p').textContent = msg;
                emptyEl.style.display = 'block';
            } else {
                emptyEl.style.display = 'none';
            }
        }
        if (lista.length === 0) return;
        if (usarGrid) {
            grid.className = 'products-grid';
            lista.forEach(p => grid.appendChild(criarCard(p)));
        } else {
            grid.className = 'products-row';
            lista.forEach(p => grid.appendChild(criarCardRow(p)));
        }
    }

    renderSecao(gVendas, document.getElementById('empty-vendas'), vendas, totalVendasBanco, 'Nenhum item à venda ainda.', 'Nenhuma venda encontrada para esse filtro.');
    renderSecao(document.getElementById('grid-trocas'), document.getElementById('empty-trocas'), trocas, totalTrocasBanco, 'Nenhuma troca disponível ainda.', 'Nenhuma troca encontrada para esse filtro.');
    renderSecao(document.getElementById('grid-doacoes'), document.getElementById('empty-doacoes'), doacoes, totalDoacoesBanco, 'Nenhuma doação disponível ainda.', 'Nenhuma doação encontrada para esse filtro.');
}
function renderSkeletons(container) { if(!container) return; container.innerHTML = ''; for(let i=0; i<4; i++) { const skel = document.createElement('div'); skel.className = 'skeleton-card'; skel.innerHTML = `<div class="skeleton skeleton-img"></div><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-price"></div><div class="skeleton skeleton-loc"></div>`; container.appendChild(skel); } }
function criarCard(p) { 
    const isDoacao = p.tipo === 'doacao'; const isTroca = p.tipo === 'troca'; 
    const safeId = (p.id || '').replace(/[^a-zA-Z0-9_-]/g, ''); 
    const imgHTML = p.fotos && p.fotos.length > 0 ? `<img src="${p.fotos[0]}" alt="${p.nome}" loading="lazy">` : `<div class="emoji">${p.emoji}</div>`; 
    let precoHTML = isDoacao ? '<div class="card-price free">Grátis 💜</div>' : isTroca ? '<div class="card-price troca">Troca 🔄</div>' : `<div class="card-price">${formatarPreco(p.preco)}</div>`; 
    let badge = isDoacao ? '<div class="card-badge doacao">Doação</div>' : isTroca ? '<div class="card-badge troca">Troca</div>' : p.cond === 'novo' ? '<div class="card-badge novo">Novo ✨</div>' : '<div class="card-badge">Usado</div>'; 
    let distText = ''; if(usuario.lat && usuario.lng && p.lat && p.lng) { const dist = getDistanciaKm(usuario.lat, usuario.lng, p.lat, p.lng); distText = `<span style="color:var(--orange); font-weight:700;">• ${dist}km</span>`; } 
    const el = document.createElement('div'); el.className = 'product-card' + (p.vendido ? ' vendido' : ''); 
    el.innerHTML = `<div class="card-image">${imgHTML}${badge}<button class="card-heart ${savedIds.has(p.id) ? 'saved' : ''}" onclick="salvarItem(event,'${safeId}',this)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg></button></div><div class="card-body"><div class="card-name">${p.nome}</div>${precoHTML}<div class="card-location">📍 ${p.loc} ${distText}</div></div>`; 
    el.onclick = () => abrirDetalhe(p); return el; 
}
function criarCardRow(p) {
    const isDoacao = p.tipo === 'doacao'; const isTroca = p.tipo === 'troca';
    const safeId = (p.id || '').replace(/[^a-zA-Z0-9_-]/g, '');
    const imgHTML = p.fotos && p.fotos.length > 0 ? `<img src="${p.fotos[0]}" alt="${p.nome}" loading="lazy">` : `<div class="emoji">${p.emoji}</div>`;
    let precoHTML = isDoacao ? '<div class="card-price free">Grátis 💜</div>' : isTroca ? '<div class="card-price troca">Troca 🔄</div>' : `<div class="card-price">${formatarPreco(p.preco)}</div>`;
    let badge = isDoacao ? '<div class="card-badge doacao">Doação</div>' : isTroca ? '<div class="card-badge troca">Troca</div>' : p.cond === 'novo' ? '<div class="card-badge novo">Novo ✨</div>' : '<div class="card-badge">Usado</div>';
    const el = document.createElement('div');
    el.className = 'product-card-row' + (p.vendido ? ' vendido' : '');
    el.innerHTML = `<div class="card-image">${imgHTML}${badge}<button class="card-heart ${savedIds.has(p.id) ? 'saved' : ''}" onclick="salvarItem(event,'${safeId}',this)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg></button></div><div class="card-body"><div class="card-name">${p.nome}</div>${precoHTML}</div>`;
    el.onclick = () => abrirDetalhe(p);
    return el;
}

function salvarItem(e, id, el) { 
    e.stopPropagation(); if (!id) return; const svg = el.querySelector('svg'); 
    if (savedIds.has(id)) { 
        savedIds.delete(id); el.classList.remove('saved'); if(svg) { svg.classList.remove('heart-anim'); } 
        toast('Removido dos salvos'); if (usuario.uid) db.collection('usuarios').doc(usuario.uid).collection('salvos').doc(id).delete(); 
    } else { 
        savedIds.add(id); el.classList.add('saved'); if(svg) { svg.classList.add('heart-anim'); setTimeout(() => svg.classList.remove('heart-anim'), 300); } 
        if(typeof confetti === 'function') { const rect = el.getBoundingClientRect(); confetti({ particleCount: 30, spread: 50, origin: { x: (rect.left + rect.width / 2) / window.innerWidth, y: (rect.top + rect.height / 2) / window.innerHeight }, colors: ['#FF6B35', '#ff0000'] }); } 
        toast('Salvo! ❤️'); if (usuario.uid) db.collection('usuarios').doc(usuario.uid).collection('salvos').doc(id).set({ savedAt: firebase.firestore.FieldValue.serverTimestamp() }); 
    } renderSalvos(); 
}
function renderSalvos() { const g = document.getElementById('grid-salvos'), empty = document.getElementById('salvos-empty'); if (!g) return; g.innerHTML = ''; const saved = produtos.filter(p => savedIds.has(p.id)); if (empty) empty.style.display = saved.length === 0 ? 'block' : 'none'; saved.forEach(p => g.appendChild(criarCard(p))); }
function atualizarTopbar() { if (!usuario || !usuario.uid) return; const le = document.getElementById('topbar-local'); const ne = document.getElementById('topbar-novos'); if (!le) return; le.textContent = usuario.bairro || 'Perto de você'; const agora = Date.now(), h24 = 24 * 60 * 60 * 1000; const novos = (produtos || []).filter(p => { const ts = p.criadoEm && p.criadoEm.toMillis ? p.criadoEm.toMillis() : 0; return (agora - ts) < h24; }).length; if (ne) { ne.innerHTML = novos > 0 ? `· <span style="color:var(--orange)">🔥 ${novos} novo${novos > 1 ? 's' : ''}</span>` : ''; } atualizarSaudacao(); }
function renderPerfil() { 
    const perfilNome = document.getElementById('perfil-nome'); if (perfilNome) perfilNome.textContent = usuario.nome || 'Meu Perfil'; 
    const perfilBio = document.getElementById('perfil-bio'); if (perfilBio) perfilBio.textContent = `📍 ${usuario.bairro}${usuario.bio ? ' · ' + usuario.bio : ''}`; 
    const pa = document.getElementById('perfil-emoji');
    const pai = document.getElementById('perfil-emoji-inner');
    if (pai) { if (usuario.avatar && usuario.avatar.startsWith('http')) { pai.innerHTML = `<img src="${usuario.avatar}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`; pai.style.fontSize = '0'; } else { pai.innerHTML = usuario.avatar || '👤'; pai.style.fontSize = ''; } } 
    const editNome = document.getElementById('edit-nome'); if (editNome) editNome.value = usuario.nome || ''; 
    const editBairro = document.getElementById('edit-bairro'); if (editBairro) editBairro.value = usuario.bairro || ''; 
    const editBio = document.getElementById('edit-bio'); if (editBio) editBio.value = usuario.bio || ''; 
    const ep = document.getElementById('edit-avatar-preview'); 
    if (ep) { if (usuario.avatar && usuario.avatar.startsWith('http')) { ep.innerHTML = `<img src="${usuario.avatar}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;"><div class="avatar-overlay">📷 Foto</div>`; ep.style.fontSize = '0'; } else { ep.innerHTML = ''; ep.style.fontSize = ''; ep.textContent = usuario.avatar || '👤'; ep.innerHTML += `<div class="avatar-overlay">📷 Foto</div>`; } } 
    const statAnuncios = document.getElementById('stat-anuncios'); if (statAnuncios) statAnuncios.textContent = produtos.filter(p => p.vendedorUid === usuario.uid).length; 
    
    const configEmail = document.getElementById('config-email'); if (configEmail) configEmail.textContent = usuario.email || ''; setPTab(0);
    // Card de carteira no perfil — aparece só pra quem tem anúncios
    const temAnuncios = produtos.some(p => p.vendedorUid === usuario.uid);
    const carteiraCard = document.getElementById('perfil-carteira-card');
    if (carteiraCard && temAnuncios && usuario.uid) {
        carteiraCard.style.display = 'flex';
        db.collection('pagamentos').where('vendedorUid', '==', usuario.uid).get().then(snap => {
            let disponivel = 0, pendente = 0;
            snap.forEach(doc => {
                const p = doc.data(); const val = parseFloat(p.produtoPreco) || 0;
                if (p.status === 'concluido') disponivel += val;
                else if (['pendente','aprovado','aguardando_confirmacao'].includes(p.status)) pendente += val;
            });
            const valorEl = document.getElementById('perfil-carteira-valor');
            const pendEl = document.getElementById('perfil-carteira-pendente');
            if (valorEl) valorEl.textContent = 'R$ ' + disponivel.toFixed(2).replace('.', ',');
            if (pendEl) pendEl.textContent = pendente > 0 ? `R$ ${pendente.toFixed(2).replace('.', ',')} pendente` : 'Toque para ver detalhes';
        }).catch(() => {});
    } else if (carteiraCard) { carteiraCard.style.display = 'none'; }
}
function setPTab(idx) { /* tabs removidas do layout — função mantida para compatibilidade futura */ }
async function uploadAvatarFoto(event) { 
    if (!event || !event.target || !event.target.files) return; const file = event.target.files[0]; if (!file) return; 
    const preview = document.getElementById('edit-avatar-preview'); if (!preview) return; preview.innerHTML = '<div style="font-size:12px;color:#fff;text-align:center;padding:10px;">⏳</div>'; 
    try { const formData = new FormData(); formData.append('file', file); formData.append('upload_preset', CLOUDINARY_PRESET); formData.append('folder', 'troka/avatares'); const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD}/image/upload`, { method: 'POST', body: formData }); const data = await res.json(); usuario.avatar = data.secure_url; preview.innerHTML = `<img src="${data.secure_url}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;"><div class="avatar-overlay">📷 Foto</div>`; toast('Foto carregada! Salve o perfil. 📸'); } 
    catch (e) { toast('Erro ao enviar foto.'); preview.textContent = '👤'; } 
}
function setAvatar(e) { usuario.avatar = e; const p = document.getElementById('edit-avatar-preview'); if (!p) return; p.innerHTML = ''; p.textContent = e; p.innerHTML += `<div class="avatar-overlay">📷 Foto</div>`; }
function salvarPerfil() { 
    const editNome = document.getElementById('edit-nome'); const editBairro = document.getElementById('edit-bairro'); const editBio = document.getElementById('edit-bio'); 
    if (!editNome || !editBairro || !editBio) { toast('Erro: campos não encontrados'); return; } 
    const nome = editNome.value.trim() || usuario.nome; const bairro = editBairro.value.trim() || usuario.bairro; const bio = editBio.value.trim() || usuario.bio; 
    if (!usuario.uid) { toast('Erro: usuário não identificado.'); return; } 
    db.collection('usuarios').doc(usuario.uid).set({ nome, bairro, bio, avatar: usuario.avatar, email: usuario.email }, { merge: true }).then(() => { 
        Object.assign(usuario, { nome, bairro, bio }); atualizarTopbar(); 
        const batch = db.batch(); produtos.filter(p => p.vendedorUid === usuario.uid).forEach(p => { batch.update(db.collection('produtos').doc(p.id), { vendedor: nome }); p.vendedor = nome; }); return batch.commit(); 
    }).then(() => { toast('Perfil salvo! ✅'); goBack(); renderPerfil(); renderGrid(); }).catch(e => toast('Erro: ' + e.message)); }

function abrirDetalhe(p) { 
    if (!p) return; detalheAtual = p; const di = document.getElementById('d-img'); if (!di) return; 
    if (p.fotos && p.fotos.length > 0) {
        const fotosDots = p.fotos.length > 1 ? `<div class="foto-dots" id="foto-dots">${p.fotos.map((_,i) => `<div class="foto-dot${i===0?' active':''}"></div>`).join('')}</div>` : '';
        const fotosSlides = p.fotos.map((f,i) => `<div class="foto-slide${i===0?' active':''}" style="background-image:url('${f}')"></div>`).join('');
        di.innerHTML = `<div class="detail-image-container" id="detail-img-slider"><div class="foto-slides-wrap" id="foto-slides-wrap">${fotosSlides}</div>${fotosDots}<div class="detail-overlay"><button class="detail-back" onclick="goBack()"><svg viewBox="0 0 24 24"><path d="M19 12H5M12 19l-7-7 7-7"/></svg></button><div class="detail-actions-top"><button class="detail-action-btn" onclick="abrirCompartilhar()"><svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg></button><button class="detail-action-btn" onclick="abrirDenunciar()"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></button></div></div></div>`;
        iniciarSwipeFotos(p.fotos.length);
    } 
    else { di.innerHTML = `<div class="detail-image-container"><div class="emoji" style="font-size:100px;display:flex;align-items:center;justify-content:center;height:100%;">${p.emoji}</div><div class="detail-overlay"><button class="detail-back" onclick="goBack()"><svg viewBox="0 0 24 24"><path d="M19 12H5M12 19l-7-7 7-7"/></svg></button></div></div>`; } 
    const dTitle = document.getElementById('d-title'); if (dTitle) dTitle.textContent = p.nome; 
    const isDoacao = p.tipo === 'doacao'; const isTroca = p.tipo === 'troca'; 
    const dp = document.getElementById('d-price'); if (dp) { dp.className = 'detail-price' + (isDoacao ? ' free' : isTroca ? ' troca' : ''); dp.textContent = isDoacao ? 'Grátis 💜' : isTroca ? 'Troca 🔄' : `${formatarPreco(p.preco)}${p.neg ? ' (negociável)' : ''}`; } 
    const dTags = document.getElementById('d-tags'); if (dTags) dTags.innerHTML = `<span class="tag">${catEmoji[p.cat] || '🛍️'} ${p.cat}</span><span class="tag">${p.cond === 'novo' ? '✨ Novo' : '♻️ Usado'}</span><span class="tag">📍 ${p.loc}</span>`; 
    const dDesc = document.getElementById('d-desc'); if (dDesc) dDesc.textContent = p.desc || 'Sem descrição.'; 
    const dSeller = document.getElementById('d-seller'); if (dSeller) dSeller.textContent = p.vendedor || 'Vendedor'; 
    const dSellerSince = document.getElementById('d-seller-since'); if (dSellerSince) dSellerSince.textContent = `📍 ${p.loc}`; 
    const selAvEl = document.getElementById('d-seller-avatar'); if (selAvEl) { selAvEl.textContent = '👤'; selAvEl.style.fontSize = '20px'; if (p.vendedorUid) db.collection('usuarios').doc(p.vendedorUid).get().then(doc => { if (doc.exists) { const av = doc.data().avatar || '👤'; if (av.startsWith('http')) { selAvEl.innerHTML = `<img src="${av}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`; selAvEl.style.fontSize = '0'; } else { selAvEl.textContent = av; } } }).catch(() => { }); } 
    const dHeartBtn = document.getElementById('d-heart-btn'); if (dHeartBtn) { dHeartBtn.classList.toggle('saved', savedIds.has(p.id)); } 
    const sellerBox = document.getElementById('seller-box'); if (sellerBox) sellerBox.onclick = () => goPage('page-vendedor'); 
    const mv = document.getElementById('mais-vendedor'); if (mv) { mv.innerHTML = ''; const outros = produtos.filter(x => x.id !== p.id && x.vendedor === p.vendedor).slice(0, 5); const maisVendedorWrap = document.getElementById('mais-vendedor-wrap'); if (maisVendedorWrap) maisVendedorWrap.style.display = outros.length ? 'block' : 'none'; outros.forEach(x => { const mc = document.createElement('div'); mc.className = 'mini-product'; const mImg = x.fotos && x.fotos.length > 0 ? `<img src="${x.fotos[0]}" alt="${x.nome}">` : `<span style="font-size:28px">${x.emoji}</span>`; mc.innerHTML = `<div class="mini-product-img">${mImg}</div><div class="mini-product-name">${x.nome}</div><div class="mini-product-price">${x.tipo === 'doacao' ? 'Grátis' : x.tipo === 'troca' ? 'Troca' : formatarPreco(x.preco)}</div>`; mc.onclick = e => { e.stopPropagation(); abrirDetalhe(x); }; mv.appendChild(mc); }); } 
    const ehDono = usuario.uid && p.vendedorUid && p.vendedorUid === usuario.uid; 
    const actions = document.getElementById('d-actions'); const extra = document.getElementById('d-extra-actions'); 
    if (actions) { if (ehDono) actions.innerHTML = `<button class="btn-secondary" style="flex:1;" onclick="goPage('page-chat-list')">💬 Ver mensagens</button>`; else { const isVenda = p.tipo === 'venda'; actions.innerHTML = `<button class="btn-secondary" style="flex:1;" onclick="abrirChatComProduto(detalheAtual)">💬 Conversar</button>${isVenda && !p.vendido ? `<button class="btn-primary" style="flex:1;" onclick="reservarProduto(detalheAtual)">🤝 Reservar Agora</button>` : ''}`; } } 
    if (extra) { if (ehDono) extra.innerHTML = `<button class="btn-ghost" onclick="marcarVendido()">${p.vendido ? '✅ Marcado como vendido — desfazer' : '✔️ Marcar como vendido'}</button>`; else extra.innerHTML = ''; } 
    goPage('page-detail'); 
}
function toggleSaveDetalhe() { if (!detalheAtual) return; const id = detalheAtual.id; const btn = document.getElementById('d-heart-btn'); if (savedIds.has(id)) { savedIds.delete(id); if (btn) btn.classList.remove('saved'); toast('Removido dos salvos'); if (usuario.uid) db.collection('usuarios').doc(usuario.uid).collection('salvos').doc(id).delete(); } else { savedIds.add(id); if (btn) btn.classList.add('saved'); toast('Salvo! ❤️'); if (usuario.uid) db.collection('usuarios').doc(usuario.uid).collection('salvos').doc(id).set({ savedAt: firebase.firestore.FieldValue.serverTimestamp() }); } renderSalvos(); renderGrid(); }
function marcarVendido() { if (!detalheAtual) return; const novo = !detalheAtual.vendido; db.collection('produtos').doc(detalheAtual.id).update({ vendido: novo }).then(() => { detalheAtual.vendido = novo; toast(novo ? 'Marcado como vendido! ✅' : 'Reativado!'); abrirDetalhe(detalheAtual); renderGrid(); }).catch(e => toast('Erro: ' + e.message)); }

function reservarProduto(p) {
    if (!p || !usuario.uid) return;
    if (p.vendedorUid === usuario.uid) { toast('Você não pode reservar seu próprio produto!'); return; }
    abrirChatComProduto(p);
    db.collection('produtos').doc(p.id).update({ reservado: true, reservadoPor: usuario.uid }).catch(() => {});
    toast('Produto reservado! Combine os detalhes no chat. 🤝');
}
function renderVendedor() { if (!detalheAtual) return; const g = document.getElementById('vendedor-grid'); if (!g) return; g.innerHTML = ''; const dono = detalheAtual.vendedor; const lista = produtos.filter(p => p.vendedor === dono); const vendNomeEl = document.getElementById('vend-nome-el'); if (vendNomeEl) vendNomeEl.textContent = dono; const vendBioEl = document.getElementById('vend-bio-el'); if (vendBioEl) vendBioEl.textContent = `📍 ${detalheAtual.loc}`; const vendAnunciosEl = document.getElementById('vend-anuncios-el'); if (vendAnunciosEl) vendAnunciosEl.textContent = lista.length; lista.forEach(p => { const el = document.createElement('div'); el.className = 'product-card' + (p.vendido ? ' vendido' : ''); const img = p.fotos && p.fotos.length > 0 ? `<img src="${p.fotos[0]}" alt="${p.nome}">` : `<div class="emoji" style="font-size:32px;display:flex;align-items:center;justify-content:center;height:100%;">${p.emoji}</div>`; el.innerHTML = `<div class="card-image">${img}</div><div class="card-body"><div class="card-name">${p.nome}</div><div class="card-price">${p.tipo === 'doacao' ? 'Grátis' : p.tipo === 'troca' ? 'Troca' : formatarPreco(p.preco)}</div></div>`; el.onclick = () => abrirDetalhe(p); g.appendChild(el); }); }

function filtrarBusca() { 
    const buscaInput = document.getElementById('busca-input'); const busca = (buscaInput?.value || '').toLowerCase(); 
    let lista = [...produtos]; 
    if (buscaCatAtiva !== 'todas') lista = lista.filter(p => p.cat === buscaCatAtiva); 
    if (busca) lista = lista.filter(p => p.nome.toLowerCase().includes(busca) || p.desc.toLowerCase().includes(busca)); 
    const g = document.getElementById('grid-busca'); if (!g) return; g.innerHTML = ''; 
    lista.forEach(p => g.appendChild(criarCard(p))); 
    const buscaEmpty = document.getElementById('busca-empty'); if (buscaEmpty) buscaEmpty.style.display = lista.length === 0 ? 'block' : 'none'; 
}
function filtrarBuscaDebounce() { clearTimeout(debounceTimer); debounceTimer = setTimeout(filtrarBusca, 300); }

function setBuscaCat(el, cat) { if (!el) return; document.querySelectorAll('#page-busca .cat-chip').forEach(c => c.classList.remove('active')); el.classList.add('active'); buscaCatAtiva = cat; filtrarBusca(); }
function setAba(el, tipo) { if (!el) return; document.querySelectorAll('.tabs-row .tab-btn').forEach(a => a.classList.remove('active')); el.classList.add('active'); abaAtiva = tipo; paginaAtual = 6; renderGrid(); }
function setCat(el, cat) { if (!el) return; document.querySelectorAll('#page-home .category-item').forEach(c => c.classList.remove('active')); el.classList.add('active'); catAtiva = cat; paginaAtual = 6; renderGrid(); }
function cycleOrdem() { ordemAtual = (ordemAtual + 1) % 3; const lbl = document.getElementById('chip-ord-label'); if (lbl) lbl.textContent = ordens[ordemAtual]; renderGrid(); }
function carregarMais() { paginaAtual += 6; renderGrid(); toast('Mais itens carregados!'); }
function abrirModal() { const modal = document.getElementById('modalOverlay'); if (modal) modal.classList.add('open'); }
function abrirFiltros() { const modal = document.getElementById('filtrosOverlay'); if (modal) modal.classList.add('open'); }
function toggleFop(el) { if (!el) return; document.querySelectorAll('#filtrosOverlay .cond-btn').forEach(f => f.classList.remove('active')); el.classList.add('active'); }
function aplicarFiltros() { const fMin = document.getElementById('f-min'); const fMax = document.getElementById('f-max'); filtroMin = parseFloat(fMin?.value) || 0; filtroMax = parseFloat(fMax?.value) || Infinity; const condEl = document.querySelector('#filtrosOverlay .cond-btn.active'); filtroCondicao = condEl?.textContent.includes('Novo') ? 'novo' : condEl?.textContent.includes('Usado') ? 'usado' : 'todos'; const filtrosOverlay = document.getElementById('filtrosOverlay'); if (filtrosOverlay) filtrosOverlay.classList.remove('open'); renderGrid(); toast('Filtros aplicados! ✅'); }
function calcularTaxa() { const inputPreco = document.getElementById('inputPreco'); const inputTipo = document.getElementById('inputTipo'); if (!inputPreco || !inputTipo) return; const v = parseFloat(inputPreco.value) || 0; const tipo = inputTipo.value; const resumo = document.getElementById('taxaResumo'); if (v <= 0 || tipo !== 'venda') { if (resumo) resumo.style.display = 'none'; return; } let taxa = v <= 50 ? 2 : v <= 200 ? v * 0.10 : v * 0.08; const final = v + taxa; const taxaVendedor = document.getElementById('taxaVendedor'); const taxaValor = document.getElementById('taxaValor'); const taxaFinal = document.getElementById('taxaFinal'); if (taxaVendedor) taxaVendedor.textContent = 'R$ ' + v.toFixed(2).replace('.', ','); if (taxaValor) taxaValor.textContent = 'R$ ' + taxa.toFixed(2).replace('.', ','); if (taxaFinal) taxaFinal.textContent = 'R$ ' + final.toFixed(2).replace('.', ','); if (resumo) resumo.style.display = 'block'; }
function handleFotos(e) { if (!e || !e.target) return; const files = Array.from(e.target.files); const restante = 5 - fotosFiles.length; if (restante <= 0) { toast('Máximo 5 fotos!'); return; } files.slice(0, restante).forEach(file => { fotosFiles.push(file); const reader = new FileReader(); reader.onload = ev => { if (ev.target && ev.target.result) { fotosSelecionadas.push(ev.target.result); renderFotosPreview(); } }; reader.readAsDataURL(file); }); e.target.value = ''; }
function renderFotosPreview() { const preview = document.getElementById('uploadPreview'); const area = document.getElementById('uploadArea'); if (!preview) return; preview.innerHTML = ''; fotosSelecionadas.forEach((src, i) => { const wrap = document.createElement('div'); wrap.className = 'preview-thumb'; wrap.innerHTML = `<img src="${src}" alt="foto ${i + 1}"><button class="remove-btn" onclick="removerFoto(${i})">✕</button>`; preview.appendChild(wrap); }); if (fotosSelecionadas.length < 5) { const add = document.createElement('div'); add.className = 'preview-add'; add.textContent = '+'; add.onclick = () => { const fotoInput = document.getElementById('fotoInput'); if (fotoInput) fotoInput.click(); }; preview.appendChild(add); } if (area) area.style.display = fotosSelecionadas.length > 0 ? 'none' : 'flex'; }
function removerFoto(i) { fotosSelecionadas.splice(i, 1); fotosFiles.splice(i, 1); renderFotosPreview(); }
function setPostarLoading(loading) { const btn = document.getElementById('btn-postar'); const prog = document.getElementById('upload-progress'); const lbl = document.getElementById('upload-progress-label'); if (btn) { btn.disabled = loading; btn.textContent = loading ? '⏳ Enviando…' : '✅ Publicar agora'; } if (prog) prog.style.display = loading ? 'block' : 'none'; if (lbl) lbl.style.display = loading ? 'block' : 'none'; }
function updateProgress(pct, label) { const progressBar = document.getElementById('upload-progress-bar'); const progressLabel = document.getElementById('upload-progress-label'); if (progressBar) progressBar.style.width = pct + '%'; if (progressLabel) progressLabel.textContent = label; }
async function comprimirImagem(file, maxWidth = 1080, qualidade = 0.75) { return new Promise(resolve => { const img = new Image(); const url = URL.createObjectURL(file); img.onload = () => { URL.revokeObjectURL(url); let w = img.width, h = img.height; if (w > maxWidth) { h = Math.round(h * maxWidth / w); w = maxWidth; } const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; canvas.getContext('2d').drawImage(img, 0, 0, w, h); canvas.toBlob(blob => resolve(new File([blob], file.name, { type: 'image/jpeg' })), 'image/jpeg', qualidade); }; img.src = url; }); }
async function uploadFotos(arquivos, prefixo, onProgress) { const urls = []; for (let i = 0; i < arquivos.length; i++) { const file = await comprimirImagem(arquivos[i]); const formData = new FormData(); formData.append('file', file); formData.append('upload_preset', CLOUDINARY_PRESET); formData.append('folder', `troka/${prefixo}`); await new Promise((resolve, reject) => { const xhr = new XMLHttpRequest(); xhr.open('POST', `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD}/image/upload`); xhr.upload.onprogress = e => { if (e.lengthComputable) { const pct = Math.round(((i + e.loaded / e.total) / arquivos.length) * 100); if (onProgress) onProgress(pct, `Enviando foto ${i + 1} de ${arquivos.length}…`); } }; xhr.onload = () => { if (xhr.status === 200) { const res = JSON.parse(xhr.responseText); urls.push(res.secure_url); resolve(); } else { reject(new Error('Erro no upload')); } }; xhr.onerror = () => reject(new Error('Erro de conexão')); xhr.send(formData); }); } return urls; }
async function postar() { 
    const inputTitulo = document.getElementById('inputTitulo'); const inputTipo = document.getElementById('inputTipo'); const inputCondicao = document.getElementById('inputCondicao'); const inputPreco = document.getElementById('inputPreco'); const inputBairro = document.getElementById('inputBairro'); const inputCat = document.getElementById('inputCat'); const inputDesc = document.getElementById('inputDesc'); 
    if (!inputTitulo || !inputTipo || !inputCondicao || !inputPreco || !inputBairro || !inputCat || !inputDesc) { toast('Erro: campos não encontrados'); return; } 
    const titulo = inputTitulo.value.trim(); if (!titulo) { toast('Adicione um título!'); return; } 
    if (!usuario.uid) { toast('Você precisa estar logado!'); return; } 
    const tipo = inputTipo.value; const cond = inputCondicao.value; const precoVendedor = tipo === 'doacao' || tipo === 'troca' ? 0 : parseFloat(inputPreco.value) || 0; 
    let taxa = 0; if (precoVendedor > 0 && tipo === 'venda') { taxa = precoVendedor <= 50 ? 2 : precoVendedor <= 200 ? precoVendedor * 0.10 : precoVendedor * 0.08; } 
    const preco = precoVendedor + taxa; const bairro = inputBairro.value || usuario.bairro || ''; const cat = inputCat.value; const desc = inputDesc.value.trim() || 'Sem descrição.'; 
    setPostarLoading(true); let fotos = []; 
    try { if (fotosSelecionadas.length > 0) { fotos = await uploadFotos(fotosFiles, 'prod', (pct, lbl) => updateProgress(pct, lbl)); } 
    await db.collection('produtos').add({ emoji: catEmoji[cat] || '🛍️', fotos, nome: titulo, preco, precoVendedor, taxa, neg: false, loc: bairro, tipo, cond, cat, desc, vendedor: usuario.nome, vendedorUid: usuario.uid, vendido: false, criadoEm: firebase.firestore.FieldValue.serverTimestamp() }); 
    const modalOverlay = document.getElementById('modalOverlay'); if (modalOverlay) modalOverlay.classList.remove('open'); 
    if (inputTitulo) inputTitulo.value = ''; if (inputDesc) inputDesc.value = ''; if (inputPreco) inputPreco.value = ''; 
    const taxaResumo = document.getElementById('taxaResumo'); if (taxaResumo) taxaResumo.style.display = 'none'; 
    fotosSelecionadas = []; fotosFiles = []; renderFotosPreview(); const uploadArea = document.getElementById('uploadArea'); if (uploadArea) uploadArea.style.display = 'flex'; toast('Anúncio publicado! 🎉'); 
    } catch (e) { toast('Erro ao publicar: ' + e.message); } finally { setPostarLoading(false); } 
}

function gerarChatId(u1, u2) { return [u1, u2].sort().join('_'); }
function renderChatList() { 
    const el = document.getElementById('chat-list-items'); if (!el) return; 
    // Skeleton loading
    el.innerHTML = [1,2,3].map(() => `<div class="list-item"><div class="list-thumb skeleton" style="border-radius:12px;"></div><div class="list-info"><div class="skeleton skeleton-title" style="height:14px;width:60%;margin-bottom:8px;"></div><div class="skeleton skeleton-loc" style="height:12px;width:80%;"></div></div></div>`).join('');
    if (!usuario.uid) return; 
    db.collection('chats').where('participantes', 'array-contains', usuario.uid).onSnapshot(snap => { 
        el.innerHTML = ''; if (snap.empty) { el.innerHTML = '<div class="empty-state"><div class="empty-icon">💬</div><p>Nenhuma conversa ainda.</p></div>'; return; } 
        const docs = []; snap.forEach(d => docs.push(d)); 
        docs.sort((a, b) => { const ta = a.data().ultimaMsg?.criadoEm?.toMillis() || 0; const tb = b.data().ultimaMsg?.criadoEm?.toMillis() || 0; return tb - ta; }); 
        docs.forEach(doc => { 
            const c = doc.data(); const outroUid = c.participantes.find(u => u !== usuario.uid); const outroNome = c.nomes?.[outroUid] || 'Usuário'; const outroAvatar = c.avatares?.[outroUid] || '👤'; 
            const preview = c.ultimaMsg?.texto || 'Toque para ver a conversa'; const hora = c.ultimaMsg?.criadoEm ? formatarHora(c.ultimaMsg.criadoEm.toDate()) : ''; const naoLidas = (c.naoLidas?.[usuario.uid]) || 0; 
            const d = document.createElement('div'); d.className = 'list-item'; 
            const avatarHtml = outroAvatar && outroAvatar.startsWith('http') ? `<img src="${outroAvatar}" style="width:100%;height:100%;object-fit:cover;border-radius:12px;">` : `<span style="font-size:24px;">${outroAvatar || '👤'}</span>`; d.innerHTML = `<div class="list-thumb">${avatarHtml}</div><div class="list-info"><h5>${outroNome}</h5><div class="preview">${preview}</div></div><div class="list-meta"><div class="list-time">${hora}</div>${naoLidas > 0 ? `<div class="list-badge">${naoLidas}</div>` : ''}</div>`; 
            d.onclick = () => { chatAtualVendedorUid = outroUid; detalheAtual = null; abrirChatPorId(doc.id, outroNome, outroAvatar); }; el.appendChild(d); 
        }); 
    }, err => { console.error('Erro ao carregar chats:', err); el.innerHTML = '<div class="empty-state"><div class="empty-icon">💬</div><p>Nenhuma conversa ainda.</p></div>'; }); 
}
async function abrirChatComProduto(p) { 
    if (!usuario.uid) { toast('Você precisa estar logado!'); return; } 
    if (!p.vendedorUid) { 
        try { 
            const doc = await db.collection('produtos').doc(p.id).get(); 
            if (doc.exists && doc.data().vendedorUid) { p.vendedorUid = doc.data().vendedorUid; await abrirChatComProduto(p); } 
            else toast('Não foi possível identificar o vendedor.'); 
        } catch { toast('Erro ao carregar dados do vendedor.'); } 
        return; 
    } 
    if (p.vendedorUid === usuario.uid) { toast('Você não pode conversar consigo mesmo!'); return; } 
    detalheAtual = p; chatAtualVendedorUid = p.vendedorUid; 
    const chatId = gerarChatId(usuario.uid, p.vendedorUid); 
    const chatRef = db.collection('chats').doc(chatId); 
    try {
        const doc = await chatRef.get();
        if (!doc.exists) { 
            await chatRef.set({ participantes: [usuario.uid, p.vendedorUid], nomes: { [usuario.uid]: usuario.nome, [p.vendedorUid]: p.vendedor || 'Vendedor' }, avatares: { [usuario.uid]: usuario.avatar || '👤', [p.vendedorUid]: '👤' }, ultimaMsg: null, naoLidas: { [usuario.uid]: 0, [p.vendedorUid]: 0 }, criadoEm: firebase.firestore.FieldValue.serverTimestamp() }); 
        } else { 
            await chatRef.update({ [`nomes.${usuario.uid}`]: usuario.nome, [`avatares.${usuario.uid}`]: usuario.avatar || '👤' }); 
        }
        const previewTxt = `📦 ${p.nome} — ${p.tipo === 'doacao' ? 'Grátis' : p.tipo === 'troca' ? 'Troca' : formatarPreco(p.preco)}`;
        await chatRef.collection('messages').add({ tipo: 'produto_card', produtoId: p.id, produtoNome: p.nome, produtoPreco: p.preco, produtoTipo: p.tipo, produtoEmoji: p.emoji, produtoFoto: p.fotos && p.fotos.length > 0 ? p.fotos[0] : '', produtoLoc: p.loc, senderUid: usuario.uid, senderNome: usuario.nome, criadoEm: firebase.firestore.FieldValue.serverTimestamp() });
        chatRef.update({ 'ultimaMsg.texto': previewTxt, 'ultimaMsg.criadoEm': firebase.firestore.FieldValue.serverTimestamp(), 'ultimaMsg.senderUid': usuario.uid, [`naoLidas.${p.vendedorUid}`]: firebase.firestore.FieldValue.increment(1) }).catch(() => {});
        let av = '👤';
        try { const uDoc = await db.collection('usuarios').doc(p.vendedorUid).get(); if (uDoc.exists) av = uDoc.data().avatar || '👤'; } catch {}
        abrirChatPorId(chatId, p.vendedor || 'Vendedor', av);
    } catch(e) { toast('Erro ao abrir chat: ' + e.message); }
}
function abrirChatPorId(chatId, nomePartner, avatarPartner) { 
    if (chatAtualUnsubscribe) { chatAtualUnsubscribe(); chatAtualUnsubscribe = null; } 
    chatAtualId = chatId; goPage('page-chat'); 
    const chatPartnerName = document.getElementById('chat-partner-name'); if (chatPartnerName) chatPartnerName.textContent = nomePartner; 
    const chatPartnerAvatar = document.getElementById('chat-partner-avatar'); if (chatPartnerAvatar) { if (avatarPartner && avatarPartner.startsWith('http')) { chatPartnerAvatar.innerHTML = `<img src="${avatarPartner}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`; chatPartnerAvatar.style.fontSize = '0'; } else { chatPartnerAvatar.textContent = avatarPartner || '👤'; chatPartnerAvatar.style.fontSize = ''; } }
    // Mostrar botão "Cobrar" apenas para vendedores com produtos ativos
    const solicitarBtn = document.getElementById('chat-solicitar-btn');
    if (solicitarBtn) { const temProdutos = produtos.some(p => p.vendedorUid === usuario.uid && !p.vendido && p.tipo === 'venda'); solicitarBtn.style.display = temProdutos ? 'block' : 'none'; }
    // Botão "+" para enviar produto — sempre visível, avisa se não tiver produtos
    const plusBtn = document.getElementById('chat-plus-btn');
    if (plusBtn) { plusBtn.style.display = 'flex'; }
    const msgs = document.getElementById('chat-msgs'); if (!msgs) return; 
    msgs.innerHTML = '<div style="text-align:center;padding:20px;color:var(--text3);font-size:13px;">Carregando…</div>'; 
    db.collection('chats').doc(chatId).update({ [`naoLidas.${usuario.uid}`]: 0 }).catch(() => { }); 
    chatAtualUnsubscribe = db.collection('chats').doc(chatId).collection('messages').onSnapshot(snap => { 
        msgs.innerHTML = ''; if (snap.empty) { msgs.innerHTML = '<div style="text-align:center;padding:32px;color:var(--text3);font-size:13px;">👋 Diga olá!</div>'; return; } 
        const docs = []; snap.forEach(d => docs.push(d)); 
        docs.sort((a, b) => (a.data().criadoEm?.toMillis() || 0) - (b.data().criadoEm?.toMillis() || 0)); 
        docs.forEach(d => { 
            const m = d.data(); const isMeu = m.senderUid === usuario.uid; const hora = m.criadoEm ? formatarHora(m.criadoEm.toDate()) : ''; 
            const el = document.createElement('div'); 
            if (m.tipo === 'produto_card') { 
                el.className = 'message ' + (isMeu ? 'sent' : 'received');
                const preco = m.produtoTipo === 'doacao' ? 'Grátis 💜' : m.produtoTipo === 'troca' ? 'Troca 🔄' : 'R$ ' + m.produtoPreco; 
                const imgHtml = m.produtoFoto ? `<img src="${m.produtoFoto}" alt="${escapeHtml(m.produtoNome)}" style="width:100%;height:80px;object-fit:cover;border-radius:10px;margin-bottom:8px;">` : `<div style="font-size:36px;text-align:center;margin-bottom:8px;">${m.produtoEmoji || '🛍️'}</div>`; 
                el.innerHTML = `<div class="produto-card-chat">${imgHtml}<div style="font-size:13px;font-weight:700;margin-bottom:2px;">${escapeHtml(m.produtoNome)}</div><div style="font-size:12px;font-weight:700;color:var(--orange);">${preco}</div><button class="btn-ver-produto" onclick="verProdutoDoChat('${m.produtoId}')">Ver produto →</button><div style="font-size:10px;color:var(--text3);margin-top:6px;text-align:right;">${hora}${isMeu ? ' ✓✓' : ''}</div></div>`;
            } else if (m.tipo === 'checkout') {
                el.className = 'message ' + (isMeu ? 'sent' : 'received');
                const ehComprador = !isMeu;
                const fotoHtml = m.produtoFoto
                    ? `<img src="${m.produtoFoto}" style="width:100%;height:72px;object-fit:cover;border-radius:10px;margin-bottom:10px;">`
                    : `<div style="font-size:32px;text-align:center;margin-bottom:10px;">${m.produtoEmoji || '🛍️'}</div>`;
                el.innerHTML = `<div class="checkout-card-chat">${fotoHtml}<div style="font-size:11px;font-weight:800;color:#22c55e;letter-spacing:0.5px;margin-bottom:3px;">💳 COBRANÇA</div><div style="font-size:13px;font-weight:700;margin-bottom:4px;">${escapeHtml(m.produtoNome)}</div><div style="font-size:20px;font-weight:900;color:#22c55e;margin-bottom:10px;">R$ ${parseFloat(m.produtoPreco).toFixed(2).replace('.',',')}</div>${ehComprador ? `<button class="btn-pagar-agora" onclick="pagarAgora('${m.checkoutUrl}','${m.pagamentoId}')">💰 Pagar Agora</button>` : '<div style="font-size:11px;color:var(--text3);text-align:center;">Aguardando pagamento do comprador…</div>'}<div style="font-size:10px;color:var(--text3);margin-top:8px;text-align:right;">${hora}</div></div>`;
            } else if (m.tipo === 'sistema') {
                el.className = 'message-sistema';
                el.textContent = m.texto;
            } else { el.className = 'message ' + (isMeu ? 'sent' : 'received'); el.innerHTML = `${escapeHtml(m.texto)}<div class="message-time">${hora}${isMeu ? ' ✓✓' : ''}</div>`; } 
            msgs.appendChild(el); 
        }); setTimeout(() => { msgs.scrollTop = msgs.scrollHeight; }, 50); 
    }, e => { console.error('Erro no chat:', e); toast('Erro: ' + e.message); }); 
}
function enviarMsg() { 
    const input = document.getElementById('chat-input'); if (!input) return; const txt = input.value.trim(); if (!txt || !usuario.uid || !chatAtualId) return; 
    input.value = ''; input.disabled = true; const chatRef = db.collection('chats').doc(chatAtualId); 
    chatRef.collection('messages').add({ texto: txt, senderUid: usuario.uid, senderNome: usuario.nome, criadoEm: firebase.firestore.FieldValue.serverTimestamp() }).then(() => { 
        input.disabled = false; input.focus(); const updates = { 'ultimaMsg.texto': txt, 'ultimaMsg.criadoEm': firebase.firestore.FieldValue.serverTimestamp(), 'ultimaMsg.senderUid': usuario.uid }; 
        if (chatAtualVendedorUid && chatAtualVendedorUid !== usuario.uid) updates[`naoLidas.${chatAtualVendedorUid}`] = firebase.firestore.FieldValue.increment(1); return chatRef.update(updates); 
    }).catch(e => { toast('Erro: ' + e.message); input.value = txt; input.disabled = false; }); 
}
function formatarHora(date) { if (!date) return ''; const h = date.getHours().toString().padStart(2, '0'); const m = date.getMinutes().toString().padStart(2, '0'); return h + ':' + m; }
function escapeHtml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function sairDoChat() { if (chatAtualUnsubscribe) { chatAtualUnsubscribe(); chatAtualUnsubscribe = null; } fecharChatMenu(); }

function verProdutoDoChat(produtoId) {
    const p = produtos.find(x => x.id === produtoId);
    if (p) abrirDetalhe(p);
    else toast('Produto não encontrado.');
}

async function pagarAgora(checkoutUrl, pagamentoId) {
    if (!checkoutUrl) { toast('Link de pagamento inválido.'); return; }
    if (pagamentoId) {
        db.collection('pagamentos').doc(pagamentoId).update({ status: 'aprovado', pagoEm: firebase.firestore.FieldValue.serverTimestamp() }).catch(() => {});
    }
    window.location.href = checkoutUrl;
}
function abrirAlterarSenha() { const overlay = document.getElementById('senhaOverlay'); if (overlay) overlay.classList.add('open'); }
function salvarSenha() { const senhaNova = document.getElementById('senha-nova'); const senhaConf = document.getElementById('senha-conf'); if (!senhaNova || !senhaConf) return; const nova = senhaNova.value; const conf = senhaConf.value; if (!nova || nova.length < 6) { toast('Senha muito curta!'); return; } if (nova !== conf) { toast('Senhas não coincidem!'); return; } const overlay = document.getElementById('senhaOverlay'); if (overlay) overlay.classList.remove('open'); ['senha-atual', 'senha-nova', 'senha-conf'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; }); toast('Senha alterada! 🔑'); }
function toggleSwitch(el) { if (!el) return; el.classList.toggle('on'); const key = el.getAttribute('data-key'); if (!key || !usuario.uid) return; const val = el.classList.contains('on'); db.collection('usuarios').doc(usuario.uid).set({ configs: { [key]: val } }, { merge: true }).catch(() => toast('Erro ao salvar configuração.')); }
function carregarConfigs() { if (!usuario.uid) return; db.collection('usuarios').doc(usuario.uid).get().then(doc => { const configs = (doc.exists && doc.data().configs) || {}; const defaults = { notif_mensagens: true, notif_curtidas: true, notif_novidades: false, priv_publico: true, priv_bairro: true }; const merged = Object.assign({}, defaults, configs); document.querySelectorAll('#page-config .toggle[data-key]').forEach(el => { const key = el.getAttribute('data-key'); if (key && merged[key] !== undefined) el.classList.toggle('on', !!merged[key]); }); }).catch(() => { }); }
function renderNotifs() { const el = document.getElementById('notif-list'); if (!el) return; if (!notifs.length) { el.innerHTML = '<div class="empty-state"><div class="empty-icon">🔔</div><p>Nenhuma notificação ainda.</p></div>'; return; } el.innerHTML = ''; notifs.forEach(n => { const d = document.createElement('div'); d.className = 'list-item'; d.innerHTML = `${n.unread ? '<div class="badge-dot" style="position:relative;top:0;right:0;"></div>' : ''}<div class="list-info"><h5>${n.texto}</h5></div><div class="list-meta"><div class="list-time">${n.hora}</div></div>`; el.appendChild(d); }); }
function lerTodas() { notifs.forEach(n => n.unread = false); renderNotifs(); atualizarBadges(); toast('Tudo lido ✓'); }
function atualizarBadges() { const unread = notifs.filter(n => n.unread).length; const dot = document.getElementById('notif-dot'); if (dot) dot.style.display = unread > 0 ? 'block' : 'none'; }
function abrirCompartilhar() { if (!detalheAtual) return; const shareEmoji = document.getElementById('share-emoji'); const shareNome = document.getElementById('share-nome'); const sharePreco = document.getElementById('share-preco'); if (shareEmoji) shareEmoji.textContent = detalheAtual.emoji; if (shareNome) shareNome.textContent = detalheAtual.nome; if (sharePreco) sharePreco.textContent = detalheAtual.tipo === 'doacao' ? 'Grátis' : detalheAtual.tipo === 'troca' ? 'Troca' : 'R$ ' + detalheAtual.preco; const overlay = document.getElementById('compartilharOverlay'); if (overlay) overlay.classList.add('open'); }
function shareWhatsApp() { if(!detalheAtual) return; const url = `${window.location.origin}/index.html#page-detail?id=${detalheAtual.id}`; const msg = `Olha esse item no Troka! 👀\n${detalheAtual.nome} - R$ ${detalheAtual.preco}\n${url}`; window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank'); const overlay = document.getElementById('compartilharOverlay'); if (overlay) overlay.classList.remove('open'); }
function simShare(p) { const overlay = document.getElementById('compartilharOverlay'); if (overlay) overlay.classList.remove('open'); toast(`Compartilhado no ${p}! 🚀`); }
function copiarLink() { const overlay = document.getElementById('compartilharOverlay'); if (overlay) overlay.classList.remove('open'); toast('Link copiado! 🔗'); }
function abrirDenunciar() { const overlay = document.getElementById('denunciarOverlay'); if (overlay) overlay.classList.add('open'); }
function enviarDenuncia() { const overlay = document.getElementById('denunciarOverlay'); if (overlay) overlay.classList.remove('open'); toast('Denúncia enviada. Obrigado! 🙏'); }
function abrirAvaliar() { const overlay = document.getElementById('avaliarOverlay'); if (overlay) overlay.classList.add('open'); }
function setStar(n) { starAtual = n; }
function enviarAvaliacao() { if (!starAtual) { toast('Selecione uma nota!'); return; } const overlay = document.getElementById('avaliarOverlay'); if (overlay) overlay.classList.remove('open'); const avComentario = document.getElementById('av-comentario'); if (avComentario) avComentario.value = ''; starAtual = 0; toast('Avaliação enviada! ⭐'); }
// =============================================
// SISTEMA DE PAGAMENTO — NOVO FLUXO MVP
// =============================================

let solicitarPagChatId = null;
let confirmarRecebPagId = null;
let chatMenuAberto = false;

function toggleChatMenu() {
    const popup = document.getElementById('chat-menu-popup');
    const overlay = document.getElementById('chat-menu-overlay');
    if (!popup) return;
    chatMenuAberto = !chatMenuAberto;
    popup.style.display = chatMenuAberto ? 'block' : 'none';
    if (overlay) overlay.style.display = chatMenuAberto ? 'block' : 'none';
    if (chatMenuAberto) renderChatMenuProdutos();
}

function fecharChatMenu() {
    chatMenuAberto = false;
    const popup = document.getElementById('chat-menu-popup');
    const overlay = document.getElementById('chat-menu-overlay');
    if (popup) popup.style.display = 'none';
    if (overlay) overlay.style.display = 'none';
}

function renderChatMenuProdutos() {
    const lista = document.getElementById('chat-menu-produtos');
    if (!lista) return;
    const meusProdutos = produtos.filter(p => p.vendedorUid === usuario.uid && !p.vendido);
    if (meusProdutos.length === 0) {
        lista.innerHTML = `<div style="padding:24px 12px;text-align:center;"><div style="font-size:36px;margin-bottom:8px;">📦</div><div style="font-size:14px;font-weight:700;color:var(--text);margin-bottom:4px;">Nenhum produto ativo</div><div style="font-size:12px;color:var(--text3);">Publique um anúncio para enviar produtos no chat.</div></div>`;
        return;
    }
    lista.innerHTML = '';
    meusProdutos.forEach(p => {
        const d = document.createElement('div');
        d.className = 'chat-menu-produto-item';
        const img = p.fotos && p.fotos.length > 0 ? `<img src="${p.fotos[0]}" style="width:40px;height:40px;object-fit:cover;border-radius:8px;flex-shrink:0;">` : `<div style="width:40px;height:40px;display:flex;align-items:center;justify-content:center;font-size:22px;flex-shrink:0;">${p.emoji}</div>`;
        const preco = p.tipo === 'doacao' ? 'Grátis' : p.tipo === 'troca' ? 'Troca' : formatarPreco(p.preco);
        d.innerHTML = `${img}<div style="flex:1;min-width:0;"><div style="font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p.nome}</div><div style="font-size:12px;color:var(--orange);font-weight:600;">${preco}</div></div>`;
        d.onclick = () => { enviarProdutoNoChat(p); fecharChatMenu(); };
        lista.appendChild(d);
    });
}

function enviarProdutoNoChat(p) {
    if (!chatAtualId || !usuario.uid) return;
    const chatRef = db.collection('chats').doc(chatAtualId);
    chatRef.collection('messages').add({
        tipo: 'produto_card',
        produtoId: p.id,
        produtoNome: p.nome,
        produtoPreco: p.preco,
        produtoTipo: p.tipo,
        produtoEmoji: p.emoji,
        produtoFoto: p.fotos && p.fotos.length > 0 ? p.fotos[0] : '',
        produtoLoc: p.loc,
        senderUid: usuario.uid,
        senderNome: usuario.nome,
        criadoEm: firebase.firestore.FieldValue.serverTimestamp()
    }).then(() => {
        const previewTxt = `📦 ${p.nome} — ${p.tipo === 'doacao' ? 'Grátis' : p.tipo === 'troca' ? 'Troca' : formatarPreco(p.preco)}`;
        chatRef.update({ 'ultimaMsg.texto': previewTxt, 'ultimaMsg.criadoEm': firebase.firestore.FieldValue.serverTimestamp(), 'ultimaMsg.senderUid': usuario.uid }).catch(() => {});
        toast('Produto enviado! 📦');
    }).catch(e => toast('Erro: ' + e.message));
}

let produtoParaCobrar = null;

function abrirSolicitarPagamento() {
    if (!chatAtualId || !usuario.uid) return;
    const overlay = document.getElementById('solicitarPagOverlay');
    const lista = document.getElementById('solicitar-pag-lista');
    if (!overlay || !lista) return;
    const meusProdutos = produtos.filter(p => p.vendedorUid === usuario.uid && !p.vendido && p.tipo === 'venda' && p.preco > 0);
    if (meusProdutos.length === 0) { toast('Nenhum produto à venda disponível para cobrar.'); return; }
    lista.innerHTML = '';
    meusProdutos.forEach(p => {
        const d = document.createElement('div');
        d.className = 'solicitar-pag-item';
        const img = p.fotos && p.fotos.length > 0
            ? `<img src="${p.fotos[0]}" style="width:48px;height:48px;object-fit:cover;border-radius:10px;flex-shrink:0;">`
            : `<div style="width:48px;height:48px;display:flex;align-items:center;justify-content:center;font-size:28px;flex-shrink:0;">${p.emoji}</div>`;
        d.innerHTML = `${img}<div style="flex:1;min-width:0;"><div style="font-weight:700;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${p.nome}</div><div style="font-size:13px;color:#22c55e;font-weight:800;">R$ ${parseFloat(p.preco).toFixed(2).replace('.',',')}</div></div><button class="btn-cobrar-item" onclick="abrirConfirmarValor('${p.id}')">Selecionar</button>`;
        lista.appendChild(d);
    });
    overlay.classList.add('open');
}

function abrirConfirmarValor(produtoId) {
    const overlay1 = document.getElementById('solicitarPagOverlay');
    if (overlay1) overlay1.classList.remove('open');
    produtoParaCobrar = produtos.find(p => p.id === produtoId);
    if (!produtoParaCobrar) return;
    const overlay2 = document.getElementById('confirmarValorOverlay');
    const infoEl = document.getElementById('confirmar-valor-produto-info');
    const inputEl = document.getElementById('confirmar-valor-input');
    if (!overlay2 || !infoEl || !inputEl) return;
    const img = produtoParaCobrar.fotos && produtoParaCobrar.fotos.length > 0
        ? `<img src="${produtoParaCobrar.fotos[0]}" style="width:52px;height:52px;object-fit:cover;border-radius:10px;flex-shrink:0;">`
        : `<div style="width:52px;height:52px;display:flex;align-items:center;justify-content:center;font-size:30px;flex-shrink:0;">${produtoParaCobrar.emoji}</div>`;
    infoEl.innerHTML = `${img}<div><div style="font-weight:800;font-size:14px;margin-bottom:4px;">${produtoParaCobrar.nome}</div><div style="font-size:12px;color:var(--text3);">Preço do anúncio: <strong style="color:#22c55e;">R$ ${parseFloat(produtoParaCobrar.preco).toFixed(2).replace('.',',')}</strong></div></div>`;
    inputEl.value = parseFloat(produtoParaCobrar.preco).toFixed(2);
    overlay2.classList.add('open');
}

async function confirmarEGerarCheckout() {
    if (!produtoParaCobrar || !chatAtualId || !usuario.uid) return;
    const inputEl = document.getElementById('confirmar-valor-input');
    const valorFinal = parseFloat(inputEl?.value);
    if (!valorFinal || valorFinal <= 0) { toast('Informe um valor válido.'); return; }
    const overlay2 = document.getElementById('confirmarValorOverlay');
    if (overlay2) overlay2.classList.remove('open');
    toast('Gerando cobrança...');
    try {
        const response = await fetch('https://troka2-production.up.railway.app/pagar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: String(produtoParaCobrar.nome), price: valorFinal })
        });
        const data = await response.json();
        if (!data.init_point) { toast('Erro ao gerar cobrança.'); return; }
        const pagamentoId = db.collection('pagamentos').doc().id;
        await db.collection('pagamentos').doc(pagamentoId).set({
            chatId: chatAtualId,
            produtoId: produtoParaCobrar.id,
            produtoNome: produtoParaCobrar.nome,
            produtoPreco: valorFinal,
            precoOriginal: produtoParaCobrar.preco,
            vendedorUid: usuario.uid,
            compradorUid: chatAtualVendedorUid,
            status: 'pendente',
            checkoutUrl: data.init_point,
            criadoEm: firebase.firestore.FieldValue.serverTimestamp()
        });
        const chatRef = db.collection('chats').doc(chatAtualId);
        await chatRef.collection('messages').add({
            tipo: 'checkout',
            pagamentoId,
            produtoNome: produtoParaCobrar.nome,
            produtoPreco: valorFinal,
            produtoFoto: produtoParaCobrar.fotos?.[0] || '',
            produtoEmoji: produtoParaCobrar.emoji,
            checkoutUrl: data.init_point,
            vendedorUid: usuario.uid,
            senderUid: usuario.uid,
            senderNome: usuario.nome,
            criadoEm: firebase.firestore.FieldValue.serverTimestamp()
        });
        await chatRef.update({
            'ultimaMsg.texto': `💳 Cobrança de R$ ${valorFinal.toFixed(2).replace('.',',')} enviada`,
            'ultimaMsg.criadoEm': firebase.firestore.FieldValue.serverTimestamp(),
            'ultimaMsg.senderUid': usuario.uid
        });
        produtoParaCobrar = null;
        toast('Cobrança enviada! 💳');
    } catch(e) { console.error(e); toast('Erro ao gerar cobrança: ' + e.message); }
}

function solicitarSaque() {
    if (!usuario.uid) return;
    const disponivel = document.getElementById('carteira-disponivel')?.textContent || 'R$ 0,00';
    if (disponivel === 'R$ 0,00') { toast('Nenhum saldo disponível para saque.'); return; }
    db.collection('saques').add({
        vendedorUid: usuario.uid,
        vendedorNome: usuario.nome,
        valor: disponivel,
        status: 'solicitado',
        criadoEm: firebase.firestore.FieldValue.serverTimestamp()
    }).then(() => toast('Solicitação de saque enviada! Enviaremos via Pix em breve. 💸')).catch(e => toast('Erro: ' + e.message));
}

function abrirConfirmarRecebimento(pagamentoId) {
    confirmarRecebPagId = pagamentoId;
    const overlay = document.getElementById('confirmarRecebOverlay');
    if (overlay) overlay.classList.add('open');
}

function confirmarRecebimento() {
    const overlay = document.getElementById('confirmarRecebOverlay');
    if (overlay) overlay.classList.remove('open');
    if (!confirmarRecebPagId) return;
    db.collection('pagamentos').doc(confirmarRecebPagId).update({
        status: 'concluido',
        concluidoEm: firebase.firestore.FieldValue.serverTimestamp()
    }).then(() => {
        toast('Recebimento confirmado! O vendedor será notificado. ✅');
        confirmarRecebPagId = null;
        if (chatAtualId) {
            db.collection('chats').doc(chatAtualId).collection('messages').add({
                tipo: 'sistema',
                texto: '✅ Comprador confirmou o recebimento. Pagamento liberado!',
                criadoEm: firebase.firestore.FieldValue.serverTimestamp()
            });
        }
    }).catch(e => toast('Erro: ' + e.message));
}

function carregarCarteira() {
    if (!usuario.uid) return;
    const dispEl = document.getElementById('carteira-disponivel');
    const pendEl = document.getElementById('carteira-pendente');
    const totalEl = document.getElementById('carteira-total');
    const histEl = document.getElementById('carteira-historico');
    db.collection('pagamentos').where('vendedorUid', '==', usuario.uid).orderBy('criadoEm', 'desc').get().then(snap => {
        let disponivel = 0, pendente = 0, total = 0;
        const historico = [];
        snap.forEach(doc => {
            const p = doc.data();
            const preco = parseFloat(p.produtoPreco) || 0;
            if (p.status === 'concluido') { disponivel += preco; total += preco; historico.push({ ...p, id: doc.id }); }
            else if (p.status === 'pendente' || p.status === 'aprovado' || p.status === 'aguardando_confirmacao') { pendente += preco; total += preco; }
        });
        if (dispEl) dispEl.textContent = 'R$ ' + disponivel.toFixed(2).replace('.', ',');
        if (pendEl) pendEl.textContent = 'R$ ' + pendente.toFixed(2).replace('.', ',');
        if (totalEl) totalEl.textContent = 'R$ ' + total.toFixed(2).replace('.', ',');
        if (histEl) {
            if (historico.length === 0) { histEl.innerHTML = '<div class="empty-state"><div class="empty-icon">💰</div><p>Nenhuma venda concluída ainda.</p></div>'; return; }
            histEl.innerHTML = '';
            historico.forEach(p => {
                const d = document.createElement('div');
                d.className = 'carteira-hist-item';
                const data = p.concluidoEm ? formatarHora(p.concluidoEm.toDate()) : '';
                d.innerHTML = `<div style="flex:1;"><div style="font-weight:700;font-size:14px;">${p.produtoNome}</div><div style="font-size:12px;color:var(--text3);">${data}</div></div><div style="font-weight:800;color:#22c55e;font-size:15px;">+R$ ${parseFloat(p.produtoPreco).toFixed(2).replace('.', ',')}</div>`;
                histEl.appendChild(d);
            });
        }
    }).catch(e => console.error('Erro carteira:', e));
}
function renderStories() {
  const scroll = document.getElementById('stories-scroll');
  const container = document.getElementById('stories-container');
  if (!scroll || !container) return;

  // Limpar vistos expirados (48h ou vendidos) — só quando produtos já carregaram
  if (produtos.length > 0) {
    const QUARENTA_OITO_H = 48 * 60 * 60 * 1000;
    const agora = Date.now();
    [...storiesVistos].forEach(id => {
      const p = produtos.find(x => x.id === id);
      if (!p || p.vendido) { storiesVistos.delete(id); return; }
      const ts = p.criadoEm && p.criadoEm.toMillis ? p.criadoEm.toMillis() : 0;
      if (ts > 0 && (agora - ts) > QUARENTA_OITO_H) storiesVistos.delete(id);
    });
    localStorage.setItem('storiesVistos', JSON.stringify([...storiesVistos]));
  }

  // Pegar os 20 produtos mais recentes não vendidos
  const recentes = produtos
    .filter(p => !p.vendido)
    .slice(0, 20);

  if (recentes.length === 0) { container.style.display = 'none'; return; }
  container.style.display = 'block';

  storiesData = recentes;

  scroll.innerHTML = '';
  recentes.forEach((p, i) => {
    const visto = storiesVistos.has(p.id);
    const item = document.createElement('div');
    item.className = 'story-item';
    item.setAttribute('data-story-id', p.id);
    item.onclick = () => abrirStory(i);

    const temFoto = p.fotos && p.fotos.length > 0;
    const innerContent = temFoto
      ? `<img src="${p.fotos[0]}" alt="${p.nome}">`
      : `<span class="story-emoji">${p.emoji}</span>`;

    item.innerHTML = `
      <div class="story-ring ${visto ? 'visto' : ''}">
        <div class="story-ring-inner">${innerContent}</div>
      </div>
      <span class="story-label">${p.nome}</span>
    `;
    scroll.appendChild(item);
  });
}

function abrirStory(idx) {
  storyAtualIdx = idx;
  const viewer = document.getElementById('story-viewer');
  if (!viewer) return;
  viewer.style.display = 'flex';
  viewer.style.flexDirection = 'column';
  renderStoryAtual();
}

function renderStoryAtual() {
  const p = storiesData[storyAtualIdx];
  if (!p) { fecharStory(); return; }

  // Se o produto foi vendido enquanto o viewer estava aberto, pula
  const produtoAtualizado = produtos.find(x => x.id === p.id);
  if (!produtoAtualizado || produtoAtualizado.vendido) {
    // Remove da lista e tenta o próximo
    storiesData.splice(storyAtualIdx, 1);
    if (storiesData.length === 0) { fecharStory(); return; }
    if (storyAtualIdx >= storiesData.length) storyAtualIdx = storiesData.length - 1;
    renderStoryAtual();
    return;
  }

  // Marcar como visto
  storiesVistos.add(p.id);
  localStorage.setItem('storiesVistos', JSON.stringify([...storiesVistos]));

  // Atualiza o anel diretamente no DOM sem recriar a lista toda
  const storyItemEl = document.querySelector(`.story-item[data-story-id="${p.id}"] .story-ring`);
  if (storyItemEl) {
    storyItemEl.classList.add('visto');
    const imgInner = storyItemEl.querySelector('img');
    if (imgInner) imgInner.style.filter = 'grayscale(40%) brightness(0.92)';
  }

  // Progress bar
  const progressBar = document.getElementById('story-progress-bar');
  if (progressBar) {
    progressBar.innerHTML = storiesData.map((_, i) => `
      <div class="story-progress-seg ${i < storyAtualIdx ? 'completo' : i === storyAtualIdx ? 'ativo' : ''}">
        <div class="fill"></div>
      </div>
    `).join('');
  }

  // Avatar e nome
  const svAvatar = document.getElementById('sv-avatar');
  const svNome = document.getElementById('sv-nome');
  const svTempo = document.getElementById('sv-tempo');
  if (svNome) svNome.textContent = p.vendedor || 'Vizinho';
  if (svTempo) svTempo.textContent = formatarHora(p.criadoEm?.toDate ? p.criadoEm.toDate() : new Date());
  if (svAvatar) svAvatar.innerHTML = `<span>${p.emoji}</span>`;

  // Mídia
  const media = document.getElementById('story-media');
  if (media) {
    const temFoto = p.fotos && p.fotos.length > 0;
    media.innerHTML = temFoto
      ? `<img src="${p.fotos[0]}" alt="${p.nome}"><div class="story-overlay-gradient"></div>`
      : `<div class="story-emoji-big">${p.emoji}</div>`;
  }

  // Info produto
  const info = document.getElementById('story-produto-info');
  const ctaBtn = document.getElementById('story-cta-btn');
  if (info) {
    let precoStr = '';
    if (p.tipo === 'doacao') precoStr = `<div class="story-produto-preco free">Grátis 💜</div>`;
    else if (p.tipo === 'troca') precoStr = `<div class="story-produto-preco troca">Troca 🔄</div>`;
    else precoStr = `<div class="story-produto-preco">${formatarPreco(p.preco)}</div>`;
    info.innerHTML = `
      <div class="story-produto-nome">${p.nome}</div>
      ${precoStr}
      <div class="story-produto-vendedor">por ${p.vendedor} · ${p.loc || ''}</div>
    `;
  }
  if (ctaBtn) {
    ctaBtn.className = 'story-cta-btn' + (p.tipo === 'doacao' ? ' doado' : p.tipo === 'troca' ? ' troca' : '');
    ctaBtn.textContent = p.tipo === 'doacao' ? 'Ver doação' : p.tipo === 'troca' ? 'Ver troca' : 'Ver produto';
    ctaBtn.onclick = () => { fecharStory(); abrirDetalhe(p); };
  }

  // Timer
  if (storyTimer) clearTimeout(storyTimer);
  storyTimer = setTimeout(() => storyProximo(), 5000);
}

function storyProximo() {
  if (storyAtualIdx < storiesData.length - 1) {
    storyAtualIdx++;
    renderStoryAtual();
  } else {
    fecharStory();
  }
}

function storyAnterior() {
  if (storyAtualIdx > 0) {
    storyAtualIdx--;
    renderStoryAtual();
  }
}

function fecharStory() {
  if (storyTimer) clearTimeout(storyTimer);
  const viewer = document.getElementById('story-viewer');
  if (viewer) viewer.style.display = 'none';
  // Garante que todos os anéis vistos estão com estilo correto
  storiesVistos.forEach(id => {
    const ringEl = document.querySelector(`.story-item[data-story-id="${id}"] .story-ring`);
    if (ringEl) {
      ringEl.classList.add('visto');
      const imgInner = ringEl.querySelector('img');
      if (imgInner) imgInner.style.filter = 'grayscale(40%) brightness(0.92)';
    }
  });
}

/* ===== SWIPE DE FOTOS NO DETALHE ===== */
function iniciarSwipeFotos(total) {
  if (total <= 1) return;
  const wrap = document.getElementById('foto-slides-wrap');
  if (!wrap) return;
  let fotoIdx = 0;
  let touchStartX = 0;
  let touchStartY = 0;

  function irParaFoto(idx) {
    fotoIdx = Math.max(0, Math.min(idx, total - 1));
    const slides = wrap.querySelectorAll('.foto-slide');
    slides.forEach((s, i) => s.classList.toggle('active', i === fotoIdx));
    const dots = document.querySelectorAll('#foto-dots .foto-dot');
    dots.forEach((d, i) => d.classList.toggle('active', i === fotoIdx));
  }

  wrap.addEventListener('touchstart', e => {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });

  wrap.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 40) {
      irParaFoto(dx < 0 ? fotoIdx + 1 : fotoIdx - 1);
    }
  }, { passive: true });
}


