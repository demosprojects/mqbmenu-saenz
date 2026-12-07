let menuData = [];
let categoriaActiva = "";

const menuGrid        = document.getElementById('products-grid');
const sectionTitle    = document.getElementById('section-title');

// ─────────────────────────────────────────────
// Carga de datos → render único de TODO el menú
// ─────────────────────────────────────────────
async function cargarDatos() {
    try {
        const response = await fetch('menu.json');
        const dataRaw = await response.json();
        
        // Filtramos para ignorar los que tienen disponible: false
        menuData = dataRaw.filter(producto => producto.disponible !== false);
        
        renderTodo();
        aplicarIconosCategorias();
        aplicarModo();
    } catch (error) {
        console.error("Error cargando el menú:", error);
    }
}

// ─────────────────────────────────────────────
// Badge "Nuevo": el texto sale de "badge_nuevo" en menu.json (true = "Nuevo")
function badgeNuevoHTML(texto, extraClase = '') {
    if (!texto) return '';
    const t = (texto === true ? 'Nuevo' : String(texto).trim());
    if (!t) return '';
    const safe = t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    return `<span class="badge-nuevo ${extraClase}">${safe}</span>`;
}

// Render ÚNICO de todas las cards
// ─────────────────────────────────────────────
function renderTodo() {
    menuGrid.innerHTML = "";

    const categorias = [...new Set(menuData.map(p => p.categoria))];

    // ── Agrupar destacados por ofertaGrupo o nombre para el carousel ──
    const destacadosPorCategoria = {};
    categorias.forEach(cat => {
        const destacados = menuData.filter(p =>
            p.categoria.toLowerCase() === cat.toLowerCase() && p.destacado
        );
        if (destacados.length > 0) {
            // Agrupar por ofertaGrupo si existe, si no por imagen
            const grupos = {};
            destacados.forEach(p => {
                const key = p.ofertaGrupo || p.imagen;
                if (!grupos[key]) grupos[key] = [];
                grupos[key].push(p);
            });
            destacadosPorCategoria[cat] = Object.values(grupos);
        }
    });

    // ── Construir slides del carousel ──
    construirCarousel(destacadosPorCategoria);

    // Cards normales (no destacadas)
    const fragment = document.createDocumentFragment();
    const cardsPorCat = {};

    menuData.filter(p => !p.destacado).forEach(producto => {
        const cat        = producto.categoria;
        const card       = document.createElement('div');
        const nombreSafe = producto.nombre.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

        card.setAttribute('data-category', cat.toLowerCase());
        card.setAttribute('data-name',     producto.nombre);
        card.setAttribute('data-desc',     producto.descripcion);
        card.style.display = "none";
        // Card vertical (foto grande arriba, texto abajo) en mobile y PC.
        card.className = "group relative bg-white p-3 rounded-3xl border border-gray-100 hover:border-mqb-blue/25 hover:shadow-lg transition-all duration-300";

        // Productos recortados (bebidas, agregados) se ven completos; el resto llena el cuadro
        const imgClase = CATS_SIN_OPTIMIZAR.includes(cat.toLowerCase()) ? 'object-contain p-2' : 'object-cover';
        const precioFmt = producto.precio.toLocaleString('es-AR');
        const precioHTML = producto.precioAnterior
            ? `<div class="flex items-baseline gap-2">
                    <span class="font-impact text-2xl text-red-600 leading-none">$${precioFmt}</span>
                    <span class="text-xs text-gray-400 line-through font-impact">$${producto.precioAnterior.toLocaleString('es-AR')}</span>
               </div>`
            : `<span class="nv-price font-impact text-2xl leading-none">$${precioFmt}</span>`;

        card.innerHTML = `
            <span class="nv-card-hat" aria-hidden="true"></span>
            <span class="nv-card-holly" aria-hidden="true"></span>
            <div class="relative aspect-[4/3] mb-3 rounded-2xl overflow-hidden bg-gray-50 cursor-pointer" onclick="openModal('${producto.imagen}', '${nombreSafe}')">
                <img src="${imgUrl(producto.imagen, cat)}" alt="${producto.nombre}" loading="lazy" decoding="async" class="w-full h-full ${imgClase} group-hover:scale-105 transition-transform duration-500">
                ${producto.sumaPuntos ? `
                <div class="absolute top-2 left-2 z-10">
                    <span class="bg-[#014926] text-white text-[10px] font-black px-3 py-1.5 rounded-full uppercase tracking-wider shadow-md flex items-center gap-1.5">
                        <i class="fa-solid fa-star text-[9px]" style="color:#a3f0c4;"></i>
                        Suma puntos
                    </span>
                </div>` : ''}
                ${producto.navideno ? `
                <div class="nv-badge absolute bottom-2 left-2 z-10"><span><i class="fa-solid fa-gift"></i>Navideño</span></div>` : ''}
            </div>
            <div class="px-1 pb-1 space-y-2">
                <div class="space-y-1">
                    ${badgeNuevoHTML(producto.badge_nuevo)}
                    <h4 data-card-title class="font-impact text-xl uppercase leading-tight text-mqb-blue">${producto.nombre}</h4>
                    <p data-card-desc class="text-sm text-gray-600 font-medium leading-snug">${producto.descripcion}</p>
                </div>
                <div>${precioHTML}</div>
            </div>
        `;
        const key = cat.toLowerCase();
        if (!cardsPorCat[key]) cardsPorCat[key] = { label: cat, cards: [] };
        cardsPorCat[key].cards.push(card);
    });

    // Orden de secciones = orden de los botones del menú; las extras van al final
    const orden = ordenCategorias();
    Object.keys(cardsPorCat).forEach(k => { if (!orden.includes(k)) orden.push(k); });
    orden.forEach(key => {
        const grupo = cardsPorCat[key];
        if (!grupo) return;
        const h = document.createElement('div');
        h.setAttribute('data-cat-heading', key);
        h.className = 'col-span-full flex items-center gap-4 pt-4';
        h.style.display = 'none';
        h.innerHTML = `<h2 class="font-impact text-4xl text-mqb-blue tracking-tight uppercase italic">${grupo.label}</h2><div class="h-px flex-1 bg-mqb-blue opacity-10"></div>`;
        fragment.appendChild(h);
        grupo.cards.forEach(c => fragment.appendChild(c));
    });

    menuGrid.appendChild(fragment);

    // Mensajes "próximamente"
    categorias.forEach(cat => {
        const tieneProductos = menuData.some(p => p.categoria.toLowerCase() === cat.toLowerCase());
        if (tieneProductos) return;

        const msg = document.createElement('p');
        msg.setAttribute('data-empty-cat', cat.toLowerCase());
        msg.className = "col-span-full text-center text-gray-400 py-20 italic font-light";
        msg.style.display = "none";
        msg.innerText = "Próximamente más opciones en esta categoría...";
        menuGrid.appendChild(msg);
    });
}

// ─────────────────────────────────────────────
// Carousel global de ofertas (siempre visible)
// ─────────────────────────────────────────────
let carouselData    = {};
let carouselState   = { currentIndex: 0, grupos: [], autoplayTimer: null, progressEl: null };

function construirCarousel(destacadosPorCategoria) {
    carouselData = destacadosPorCategoria;
    // Recopilar TODOS los grupos de todas las categorías para el carousel global
    const todosLosGrupos = Object.values(carouselData).flat();
    if (todosLosGrupos.length > 0) {
        montarCarouselGlobal(todosLosGrupos);
    }
}

// ── Build HTML de un slide ──
function buildSlideHTML(grupo, slideIdx) {
    const [simple, doble] = grupo.length >= 2
        ? (grupo[0].precio <= grupo[1].precio ? [grupo[0], grupo[1]] : [grupo[1], grupo[0]])
        : [grupo[0], null];

    const cat      = simple.categoria;
    const imgSrc   = imgUrlFeatured(simple.imagen, cat);
    const nombreSafe = simple.nombre.replace(/'/g, "\\'");
    const ahorroSimple = simple.precioAnterior ? simple.precioAnterior - simple.precio : 0;
    const ahorroDoble  = doble && doble.precioAnterior ? doble.precioAnterior - doble.precio : 0;

    const nombreBase = simple.nombre.replace(/\s*(simple|doble|triple)\s*/gi, '').trim();
    const slug = slugify(nombreBase) + '-' + slideIdx;
    const tieneVariantes = !!doble;

    // Porcentaje de descuento
    const pctSimple = simple.precioAnterior
        ? Math.round((1 - simple.precio / simple.precioAnterior) * 100) : 0;

    return `
    <div class="carousel-slide relative overflow-hidden" style="background:linear-gradient(135deg,#060d09 0%,#0d1f14 55%,#0a1710 100%);">

        <div class="absolute inset-0 opacity-[0.03]" style="background-image:url('data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22200%22 height=%22200%22><filter id=%22n%22><feTurbulence type=%22fractalNoise%22 baseFrequency=%220.9%22 numOctaves=%224%22 stitchTiles=%22stitch%22/></filter><rect width=%22200%22 height=%22200%22 filter=%22url(%23n)%22 opacity=%221%22/></svg>');background-size:200px 200px;"></div>

        <div class="absolute top-0 right-0 w-[280px] h-[280px] rounded-full pointer-events-none" style="background:radial-gradient(circle,rgba(1,73,38,0.35) 0%,transparent 70%);transform:translate(30%,-30%);"></div>
        <div class="absolute bottom-0 left-0 w-[200px] h-[200px] rounded-full pointer-events-none" style="background:radial-gradient(circle,rgba(220,38,38,0.12) 0%,transparent 70%);transform:translate(-30%,30%);"></div>

        <div class="relative z-10 flex flex-col sm:flex-row items-stretch gap-0" style="min-height:220px;">

            <div class="relative w-full sm:w-[45%] shrink-0 cursor-pointer overflow-hidden group aspect-[4/3] sm:aspect-auto"
                 onclick="openModal('${simple.imagen}','${nombreSafe}')"
                 style="min-height:220px;">
                <img src="${imgSrc}"
                     alt="${nombreBase}"
                     loading="lazy"
                     class="w-full h-full object-cover absolute inset-0 transition-transform duration-700 group-hover:scale-105"
                     style="object-position:center;">
                <div class="absolute inset-0 hidden sm:block" style="background:linear-gradient(to right,transparent 40%,#0d1f14 100%);"></div>
                <div class="absolute inset-0 sm:hidden" style="background:linear-gradient(to bottom,transparent 30%,#0a1710 100%);"></div>

                ${pctSimple > 0 ? `
                <div class="absolute top-4 left-4 z-10">
                    <div class="oferta-event-pill text-white text-[12px] font-black px-3 py-1.5 rounded-lg uppercase shadow-lg">
                        −${pctSimple}% OFF
                    </div>
                </div>` : ''}

                ${(simple.sumaPuntos || (doble && doble.sumaPuntos)) ? `
                <div class="absolute top-4 right-4 z-10">
                    <span class="bg-[#014926] text-white text-[10px] font-black px-3 py-1.5 rounded-full uppercase tracking-wider shadow-lg flex items-center gap-1.5">
                        <i class="fa-solid fa-star text-[9px]" style="color:#a3f0c4;"></i> Suma puntos
                    </span>
                </div>` : ''}
            </div>

            <div class="flex-1 flex flex-col justify-center px-6 py-6 sm:py-8 sm:pl-4 sm:pr-8 slide-reveal z-10 relative">

                <div class="flex items-center gap-2 mb-3">
                    <span class="oferta-event-pill text-white text-[10px] font-black px-3 py-1.5 rounded-md uppercase tracking-widest shadow-md flex items-center gap-1.5 w-fit">
                        Día de la Hamburguesa
                    </span>
                    ${badgeNuevoHTML(simple.badge_nuevo || (doble && doble.badge_nuevo), 'badge-nuevo--slide')}
                </div>

                <h3 class="font-impact text-[2.8rem] sm:text-5xl uppercase leading-none tracking-tight text-white mb-2 drop-shadow-lg"
                    style="line-height:0.92;">${nombreBase}</h3>
                <p class="text-white/60 text-xs font-medium leading-relaxed mb-5 line-clamp-2">${simple.descripcion}</p>

                ${tieneVariantes ? `
                <div class="flex gap-2 mb-4 bg-black/40 p-1.5 rounded-2xl w-max border border-white/10 shadow-inner" id="vt-${slug}">
                    <button class="variant-toggle active flex items-center justify-center gap-2 text-[11px] font-black uppercase px-4 py-2.5 rounded-xl tracking-wider cursor-pointer transform hover:scale-[1.02] active:scale-95 transition-all"
                        onclick="setVariant('${slug}',0,this)">
                        Simple
                    </button>
                    <button class="variant-toggle flex items-center justify-center gap-2 text-[11px] font-black uppercase px-4 py-2.5 rounded-xl tracking-wider cursor-pointer transform hover:scale-[1.02] active:scale-95 transition-all"
                        onclick="setVariant('${slug}',1,this)">
                        Doble
                    </button>
                </div>` : ''}

                <div id="ps-${slug}" class="mt-auto">
                    <div class="flex items-end gap-3 flex-wrap">
                        <div class="flex flex-col leading-none">
                            ${simple.precioAnterior ? `<span class="text-white/40 font-impact text-xl line-through mb-1">$${simple.precioAnterior.toLocaleString('es-AR')}</span>` : ''}
                            <span class="precio-oferta-num font-impact leading-none drop-shadow-xl" style="font-size:clamp(2.6rem,8vw,3.8rem);">$${simple.precio.toLocaleString('es-AR')}</span>
                        </div>
                        ${ahorroSimple > 0 ? `<span class="ahorro-chip text-xs font-black px-3 py-1.5 rounded-lg mb-1.5 uppercase tracking-wider shadow-sm">Ahorrás $${ahorroSimple.toLocaleString('es-AR')}</span>` : ''}
                    </div>
                </div>

                ${tieneVariantes ? `
                <div id="pd-${slug}" style="display:none;" class="mt-auto">
                    <div class="flex items-end gap-3 flex-wrap">
                        <div class="flex flex-col leading-none">
                            ${doble.precioAnterior ? `<span class="text-white/40 font-impact text-xl line-through mb-1">$${doble.precioAnterior.toLocaleString('es-AR')}</span>` : ''}
                            <span class="precio-oferta-num font-impact leading-none drop-shadow-xl" style="font-size:clamp(2.6rem,8vw,3.8rem);">$${doble.precio.toLocaleString('es-AR')}</span>
                        </div>
                        ${ahorroDoble > 0 ? `<span class="ahorro-chip text-xs font-black px-3 py-1.5 rounded-lg mb-1.5 uppercase tracking-wider shadow-sm">Ahorrás $${ahorroDoble.toLocaleString('es-AR')}</span>` : ''}
                    </div>
                </div>` : ''}
   
            </div>
        </div>
    </div>`;
}

window.setVariant = function(slug, idx, btn) {
    const vt = document.getElementById('vt-' + slug);
    if (!vt) return;
    vt.querySelectorAll('.variant-toggle').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    
    const ps = document.getElementById('ps-' + slug);
    const pd = document.getElementById('pd-' + slug);
    
    const activePrice = idx === 0 ? ps : pd;
    const hiddenPrice = idx === 0 ? pd : ps;
    
    if (hiddenPrice) hiddenPrice.style.display = 'none';
    if (activePrice) {
        activePrice.style.display = '';
        activePrice.style.animation = 'none';
        activePrice.offsetHeight; // forzar reflow
        activePrice.style.animation = 'slideReveal 0.3s ease forwards';
    }
};

function montarCarouselGlobal(grupos) {
    const track   = document.getElementById('carousel-track-global');
    const dots    = document.getElementById('carousel-dots-global');
    const prevBtn = document.getElementById('carousel-prev-global');
    const nextBtn = document.getElementById('carousel-next-global');
    const progress = document.getElementById('carousel-progress');

    if (!track || !dots) return;

    track.innerHTML = '';
    dots.innerHTML  = '';

    grupos.forEach((grupo, i) => {
        track.insertAdjacentHTML('beforeend', buildSlideHTML(grupo, i));
        const dot = document.createElement('div');
        dot.className = 'carousel-dot' + (i === 0 ? ' active' : '');
        dot.onclick = () => irASlide(i);
        dots.appendChild(dot);
    });

    carouselState.grupos = grupos;
    carouselState.currentIndex = 0;
    carouselState.progressEl = progress;

    function resetProgress() {
        if (!progress) return;
        progress.style.animation = 'none';
        progress.offsetHeight; // reflow
        progress.style.animation = '';
        progress.classList.remove('carousel-progress-bar');
        void progress.offsetWidth;
        progress.classList.add('carousel-progress-bar');
    }

    function irASlide(idx) {
        carouselState.currentIndex = (idx + grupos.length) % grupos.length;
        track.style.transform = `translateX(-${carouselState.currentIndex * 100}%)`;
        dots.querySelectorAll('.carousel-dot').forEach((d, i) => {
            d.classList.toggle('active', i === carouselState.currentIndex);
        });
        resetProgress();
    }

    carouselState.irASlide = irASlide;

    if (prevBtn) prevBtn.onclick = () => irASlide(carouselState.currentIndex - 1);
    if (nextBtn) nextBtn.onclick = () => irASlide(carouselState.currentIndex + 1);

    // Mostrar flechas/dots solo si hay más de 1 slide
    const multi = grupos.length > 1;
    if (prevBtn) prevBtn.style.display = multi ? '' : 'none';
    if (nextBtn) nextBtn.style.display = multi ? '' : 'none';
    dots.style.display = multi ? '' : 'none';

    // Autoplay
    if (carouselState.autoplayTimer) clearInterval(carouselState.autoplayTimer);
    if (multi) {
        resetProgress();
        carouselState.autoplayTimer = setInterval(() => {
            irASlide(carouselState.currentIndex + 1);
        }, 9000);
    }

    // Touch swipe
    const el = document.getElementById('ofertas-carousel-global');
    if (!el) return;

    let tx = 0, ty = 0, dragging = false;

    el.addEventListener('touchstart', e => {
        tx = e.touches[0].clientX;
        ty = e.touches[0].clientY;
        dragging = true;
        if (carouselState.autoplayTimer) clearInterval(carouselState.autoplayTimer);
    }, { passive: true });

    el.addEventListener('touchend', e => {
        if (!dragging) return;
        dragging = false;
        const dx = e.changedTouches[0].clientX - tx;
        const dy = e.changedTouches[0].clientY - ty;
        if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 38) {
            irASlide(carouselState.currentIndex + (dx < 0 ? 1 : -1));
        }
        if (multi) {
            carouselState.autoplayTimer = setInterval(() => {
                irASlide(carouselState.currentIndex + 1);
            }, 9000);
        }
    }, { passive: true });
}

// ─────────────────────────────────────────────
// Cambio de categoría: show/hide + scroll arriba
// ─────────────────────────────────────────────
function mostrarCategoria(categoria) {
    if (modoScroll()) { irASeccion(categoria); return; }
    if (categoriaActiva.toLowerCase() === categoria.toLowerCase()) return;
    categoriaActiva = categoria;

    sectionTitle.innerText = categoria;
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Resetear buscador
    const searchInput  = document.getElementById('search-input');
    const clearBtn     = document.getElementById('clear-search');
    const resultsCount = document.getElementById('search-results-count');
    const noResults    = document.getElementById('no-results');
    if (searchInput)   searchInput.value = '';
    if (clearBtn)      clearBtn.style.display = 'none';
    if (resultsCount)  resultsCount.style.display = 'none';
    if (noResults)     noResults.classList.add('hidden');

    // Cards
    const catLower = categoria.toLowerCase();
    menuGrid.querySelectorAll('[data-category]').forEach(card => {
        card.style.display = card.dataset.category === catLower ? "" : "none";
    });

    // Mensajes vacíos
    menuGrid.querySelectorAll('[data-empty-cat]').forEach(msg => {
        msg.style.display = msg.dataset.emptyCat === catLower ? "" : "none";
    });
}

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────
function slugify(str) {
    return str.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

const CATS_SIN_OPTIMIZAR = ['con alcohol', 'sin alcohol', 'agregados'];

function imgUrl(url, categoria) {
    if (!url || !url.includes('res.cloudinary.com')) return url;
    if (CATS_SIN_OPTIMIZAR.includes((categoria || '').toLowerCase())) return url;
    return url.replace('/upload/', '/upload/w_600,q_auto,f_auto/');
}

function imgUrlFeatured(url, categoria) {
    if (!url || !url.includes('res.cloudinary.com')) return url;
    if (CATS_SIN_OPTIMIZAR.includes((categoria || '').toLowerCase())) return url;
    return url.replace('/upload/', '/upload/w_900,q_auto,f_auto/');
}

// ─────────────────────────────────────────────
// Activa visualmente un botón
// ─────────────────────────────────────────────
let botonActivo = null;

function activarBoton(btn) {
    // Mobile: si se elige una sub-categoría de Bebidas, resalta el botón Bebidas
    const bebToggle = document.getElementById('bebidas-toggle');
    if (bebToggle) bebToggle.classList.toggle('mqb-parent-active', btn.classList.contains('sub-btn'));
    if (botonActivo && botonActivo !== btn) {
        botonActivo.classList.remove('active');
        botonActivo.classList.add('bg-gray-50/50', 'text-gray-400', 'border-transparent');
    }
    btn.classList.add('active');
    btn.classList.remove('bg-gray-50/50', 'text-gray-400', 'border-transparent');
    botonActivo = btn;
    centrarPillMobile(btn);
}

// Mobile: centra la pill activa en la barra de categorías (scroll horizontal)
function centrarPillMobile(btn) {
    const nav = document.getElementById('category-nav');
    if (!nav) return;
    const target = btn.closest('#category-nav') ? btn : document.getElementById('bebidas-toggle');
    if (!target) return;
    const nr = nav.getBoundingClientRect();
    const br = target.getBoundingClientRect();
    const left = nav.scrollLeft + (br.left - nr.left) - (nav.clientWidth - br.width) / 2;
    nav.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
}

// ─────────────────────────────────────────────
// Dropdown Bebidas
// ─────────────────────────────────────────────
let closeBebidasDropdown = () => {};

function initDropdown() {
    const toggle   = document.getElementById('bebidas-toggle');
    const dropdown = document.getElementById('bebidas-dropdown');
    const chevron  = document.getElementById('bebidas-chevron');

    if (!toggle || !dropdown) return;

    // Lo movemos al body para que position:fixed use siempre el viewport
    document.body.appendChild(dropdown);

    let isOpen = false;

    function openDropdown() {
        const rect      = toggle.getBoundingClientRect();
        const isMobile  = window.innerWidth < 768;
        const dropdownW = 220;
        const margin    = 12;

        dropdown.style.top = (rect.bottom + 8) + 'px';

        if (isMobile) {
            let left = rect.right - dropdownW;
            if (left < margin) left = margin;
            if (left + dropdownW > window.innerWidth - margin) left = window.innerWidth - dropdownW - margin;
            dropdown.style.left = left + 'px';
        } else {
            let left = rect.left;
            if (left + dropdownW > window.innerWidth - margin) left = window.innerWidth - dropdownW - margin;
            dropdown.style.left = left + 'px';
        }
        dropdown.style.right = 'auto';
        dropdown.classList.remove('hidden');
        dropdown.style.display  = 'flex';
        chevron.style.transform = 'rotate(180deg)';
        isOpen = true;
    }

    function closeDropdown() {
        dropdown.classList.add('hidden');
        dropdown.style.display  = 'none';
        chevron.style.transform = 'rotate(0deg)';
        isOpen = false;
    }

    closeBebidasDropdown = closeDropdown;

    toggle.addEventListener('click', (e) => {
        e.stopPropagation();
        isOpen ? closeDropdown() : openDropdown();
    });

    document.addEventListener('click', (e) => {
        if (!dropdown.contains(e.target) && e.target !== toggle) closeDropdown();
    });

    window.addEventListener('resize', () => {
        if (isOpen) openDropdown();
    });
}

// ─────────────────────────────────────────────
// Scroll automático al título en mobile
// ─────────────────────────────────────────────
function scrollToSectionTitleMobile() {
    if (window.innerWidth >= 768 || modoScroll()) return;
    const title = document.getElementById('section-title');
    if (!title) return;
    setTimeout(() => {
        const headerH = (document.getElementById('mqb-cat-bar') || document.querySelector('header'))?.offsetHeight ?? 72;
        const y = title.getBoundingClientRect().top + window.scrollY - headerH - 12;
        window.scrollTo({ top: y, behavior: 'smooth' });
    }, 60);
}

// ─────────────────────────────────────────────
// Listeners de categorías
// ─────────────────────────────────────────────
function initCategoryButtons() {
    document.querySelectorAll('#category-nav .category-btn:not(.sub-btn)').forEach(btn => {
        if (btn.id === 'bebidas-toggle') return;
        btn.addEventListener('click', () => {
            activarBoton(btn);
            mostrarCategoria(btn.innerText.trim());
            scrollToSectionTitleMobile();
        });
    });

    document.querySelectorAll('#bebidas-dropdown .sub-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            closeBebidasDropdown();
            activarBoton(btn);
            mostrarCategoria(btn.innerText.trim());
            scrollToSectionTitleMobile();
        });
    });
}

// ─────────────────────────────────────────────
// Modal con zoom
// ─────────────────────────────────────────────
const modal          = document.getElementById('image-modal');
const modalImg       = document.getElementById('modal-img');
const modalContainer = document.getElementById('modal-container');

let zoomLevel   = 1;
const ZOOM_MIN  = 1;
const ZOOM_MAX  = 4;
const ZOOM_STEP = 0.5;

function applyZoom() {
    if (!modalImg) return;
    modalImg.style.transform  = `scale(${zoomLevel})`;
    modalImg.style.cursor     = zoomLevel > 1 ? 'grab' : 'default';
    const valueEl = document.getElementById('modal-zoom-value');
    const outBtn  = document.getElementById('modal-zoom-out');
    const inBtn   = document.getElementById('modal-zoom-in');
    if (valueEl) valueEl.innerText    = Math.round(zoomLevel * 100) + '%';
    if (outBtn)  outBtn.style.opacity = zoomLevel <= ZOOM_MIN ? '0.3' : '1';
    if (inBtn)   inBtn.style.opacity  = zoomLevel >= ZOOM_MAX ? '0.3' : '1';
}

window.openModal = (src, nombre) => {
    if (!modal || !modalImg) return;
    zoomLevel = 1;
    modalImg.src = src;
    modalImg.style.transform = 'scale(1)';
    const nameEl = document.getElementById('modal-product-name');
    if (nameEl) nameEl.innerText = nombre || '';
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    setTimeout(() => {
        modal.classList.remove('opacity-0');
        modalContainer.classList.remove('scale-95');
        modalContainer.classList.add('scale-100');
        applyZoom();
    }, 10);
    document.body.style.overflow = 'hidden';
};

window.closeModal = () => {
    if (!modal) return;
    modal.classList.add('opacity-0');
    modalContainer.classList.remove('scale-100');
    modalContainer.classList.add('scale-95');
    setTimeout(() => {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        if (modalImg) modalImg.src = '';
        zoomLevel = 1;
        document.body.style.overflow = '';
    }, 300);
};

window.zoomIn = () => {
    if (zoomLevel < ZOOM_MAX) {
        zoomLevel = Math.min(ZOOM_MAX, zoomLevel + ZOOM_STEP);
        applyZoom();
    }
};

window.zoomOut = () => {
    if (zoomLevel > ZOOM_MIN) {
        zoomLevel = Math.max(ZOOM_MIN, zoomLevel - ZOOM_STEP);
        applyZoom();
    }
};

if (modal) {
    modal.addEventListener('wheel', (e) => {
        if (modal.classList.contains('hidden')) return;
        e.preventDefault();
        e.deltaY < 0 ? window.zoomIn() : window.zoomOut();
    }, { passive: false });
}

let lastPinchDist = null;

if (modal) {
    modal.addEventListener('touchmove', (e) => {
        if (e.touches.length !== 2) return;
        e.preventDefault();
        const dx   = e.touches[0].clientX - e.touches[1].clientX;
        const dy   = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        if (lastPinchDist !== null) {
            const delta = dist - lastPinchDist;
            if (Math.abs(delta) > 5) {
                zoomLevel = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoomLevel + (delta > 0 ? ZOOM_STEP : -ZOOM_STEP)));
                applyZoom();
            }
        }
        lastPinchDist = dist;
    }, { passive: false });

    modal.addEventListener('touchend', () => { lastPinchDist = null; });
}

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        if (modal && !modal.classList.contains('hidden')) window.closeModal();
        // Permite cerrar el modal promo con ESC también
        const promoModal = document.getElementById('promo-modal');
        if (promoModal && !promoModal.classList.contains('hidden')) window.closePromoModal();
    }
});

// ─────────────────────────────────────────────
// Modal Promocional (App de Puntos) — DESACTIVADO
// El banner del header ya muestra la info de la app
// ─────────────────────────────────────────────
function initPromoModal() {
    // Modal desactivado: la info de la app ahora está en el banner principal
}

window.closePromoModal = () => {
    const promoModal = document.getElementById('promo-modal');
    const promoContent = document.getElementById('promo-modal-content');
    if (!promoModal) return;

    promoModal.classList.add('opacity-0');
    promoContent.classList.remove('scale-100');
    promoContent.classList.add('scale-95');
    
    setTimeout(() => {
        promoModal.classList.add('hidden');
        promoModal.classList.remove('flex');
        // Restaurar scroll
        document.body.style.overflow = '';
    }, 300);
};

// ─────────────────────────────────────────────
// Layout mobile estilo app:
//   header (marca + buscador) → banners → categorías (sticky)
// En PC todo vuelve a su lugar original.
// ─────────────────────────────────────────────
function initMobileLayout() {
    const nav    = document.getElementById('category-nav');
    const search = document.getElementById('search-section');
    const inner  = document.querySelector('.mqb-header-inner');
    const main   = document.querySelector('main');
    const noRes  = document.getElementById('no-results');
    if (!nav || !search || !inner || !main || !noRes) return;

    const bar = document.createElement('div');
    bar.id = 'mqb-cat-bar';
    main.parentNode.insertBefore(bar, main);

    // Categorías: siempre debajo de los banners (mobile y PC).
    // Buscador: en mobile va en el header; en PC queda debajo de las categorías.
    const mq = window.matchMedia('(max-width: 767px)');

    function apply() {
        if (nav.parentNode !== bar) bar.appendChild(nav);
        if (mq.matches) {
            if (search.parentNode !== inner) inner.appendChild(search);
        } else {
            if (search.parentNode !== noRes.parentNode) noRes.parentNode.insertBefore(search, noRes);
        }
    }

    apply();
    if (mq.addEventListener) mq.addEventListener('change', apply);
    else mq.addListener(apply);

    // Pista visual de scroll horizontal: degradé + flecha en el borde con más contenido
    function actualizarPistaScroll() {
        const max = nav.scrollWidth - nav.clientWidth;
        bar.classList.toggle('mqb-can-scroll-right', nav.scrollLeft < max - 4);
        bar.classList.toggle('mqb-can-scroll-left',  nav.scrollLeft > 4);
    }
    // Tocar la flecha (degradé de los bordes) desplaza las categorías
    bar.addEventListener('click', e => {
        if (e.target !== bar) return;
        const r = bar.getBoundingClientRect();
        const x = e.clientX - r.left;
        const paso = nav.clientWidth * 0.7;
        if (x > r.width - 46 && bar.classList.contains('mqb-can-scroll-right')) nav.scrollBy({ left: paso, behavior: 'smooth' });
        else if (x < 46 && bar.classList.contains('mqb-can-scroll-left'))        nav.scrollBy({ left: -paso, behavior: 'smooth' });
    });
    nav.addEventListener('scroll', actualizarPistaScroll, { passive: true });
    window.addEventListener('resize', actualizarPistaScroll);
    window.addEventListener('load', actualizarPistaScroll);
    setTimeout(actualizarPistaScroll, 300);

    // Mini "empujoncito": la primera vez que la barra aparece en pantalla (mobile),
    // se desplaza un poco y vuelve, para mostrar que se puede deslizar.
    try {
        if ('IntersectionObserver' in window
            && !sessionStorage.getItem('mqbNudgeCats')
            && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            const io = new IntersectionObserver(entries => {
                if (!entries.some(e => e.isIntersecting)) return;
                io.disconnect();
                if (!mq.matches || nav.scrollWidth <= nav.clientWidth + 4 || nav.scrollLeft > 0) return;
                sessionStorage.setItem('mqbNudgeCats', '1');
                setTimeout(() => {
                    nav.scrollTo({ left: 56, behavior: 'smooth' });
                    setTimeout(() => nav.scrollTo({ left: 0, behavior: 'smooth' }), 650);
                }, 400);
            }, { threshold: 0.6 });
            io.observe(bar);
        }
    } catch (e) { /* sessionStorage no disponible: sin nudge */ }
}

// ─────────────────────────────────────────────
// Iconos de categoría con foto (mobile)
// Prioridad: ICONOS_CATEGORIA → campo "iconoCategoria" de un
// producto de esa categoría → imagen del primer producto.
// Si no hay imagen, queda el ícono de Font Awesome.
// ─────────────────────────────────────────────
const ICONOS_CATEGORIA = {
    'burgers': 'https://res.cloudinary.com/dl2tftoum/image/upload/v1771375253/u676h7nh4dzokypxengm.webp',
     'papas':   'https://res.cloudinary.com/dl2tftoum/image/upload/v1771211990/lwurul1tnm1tkx3uieoz.webp',
    'bebidas':   'https://res.cloudinary.com/dloroyhev/image/upload/v1796269230/lcqziz7qughwwp4d8juj.webp',
    'agregados':   'https://res.cloudinary.com/dloroyhev/image/upload/v1796269585/b8d105d42sblp30vvsmu.webp',
    'para compartir':   'https://res.cloudinary.com/dl2tftoum/image/upload/v1792796356/ugbfwfqwj3dn1ynjjkpa.webp',
};

function imgUrlIcono(url, categoria) {
    if (!url || !url.includes('res.cloudinary.com')) return url;
    if (CATS_SIN_OPTIMIZAR.includes((categoria || '').toLowerCase())) return url;
    return url.replace('/upload/', '/upload/w_140,h_140,c_fill,g_auto,q_auto,f_auto/');
}

function urlIconoDeCategoria(key) {
    if (ICONOS_CATEGORIA[key]) return { url: ICONOS_CATEGORIA[key], contain: false };
    const prods = menuData.filter(p => p.categoria.toLowerCase() === key);
    const conIcono = prods.find(p => p.iconoCategoria);
    if (conIcono) return { url: conIcono.iconoCategoria, contain: false };
    const conImg = prods.find(p => p.imagen);
    if (!conImg) return null;
    return {
        url: imgUrlIcono(conImg.imagen, conImg.categoria),
        contain: CATS_SIN_OPTIMIZAR.includes(key)
    };
}

function aplicarIconosCategorias() {
    const nav = document.getElementById('category-nav');
    if (!nav) return;
    nav.querySelectorAll('.category-btn').forEach(btn => {
        let key = textoBtn(btn);
        if (btn.id === 'bebidas-toggle') {
            const subs = Array.from(document.querySelectorAll('#bebidas-dropdown .sub-btn')).map(textoBtn);
            key = ICONOS_CATEGORIA['bebidas']
                ? 'bebidas'
                : (subs.find(k => menuData.some(p => p.categoria.toLowerCase() === k)) || '');
        }
        const info = key ? urlIconoDeCategoria(key) : null;
        const span = btn.querySelector('.mqb-cat-icon');
        if (!info || !span) return;

        const fallback = span.innerHTML;
        const img = new Image();
        img.alt = '';
        // Sin loading='lazy': una imagen que aún no está en el DOM nunca se descargaría
        img.decoding = 'async';
        img.draggable = false;
        img.onload = () => {
            span.innerHTML = '';
            span.appendChild(img);
            span.classList.add('has-img');
            if (info.contain) span.classList.add('img-contain');
        };
        img.onerror = () => { span.innerHTML = fallback; };
        img.src = info.url;
    });
}

// ─────────────────────────────────────────────
// Modo "una sola página" (mobile): todas las categorías en
// secciones seguidas + scroll-spy que marca la categoría activa.
// En PC se mantiene el modo pestañas.
// ─────────────────────────────────────────────
// 'all' = siempre activo (mobile y PC). Para volver al modo pestañas en PC: '(max-width: 767px)'
const mqScroll = window.matchMedia('all');
const modoScroll = () => mqScroll.matches;
let scrollLock = false;
let scrollLockTimer = null;
let spyTicking = false;
let botonPorCat = null;

function textoBtn(b) { return b.innerText.trim().toLowerCase(); }

function ordenCategorias() {
    const out = [];
    const nav = document.getElementById('category-nav');
    if (!nav) return out;
    nav.querySelectorAll('.category-btn').forEach(b => {
        if (b.id === 'bebidas-toggle') {
            document.querySelectorAll('#bebidas-dropdown .sub-btn').forEach(s => out.push(textoBtn(s)));
        } else {
            out.push(textoBtn(b));
        }
    });
    return out;
}

function getBotonPorCat() {
    if (botonPorCat) return botonPorCat;
    botonPorCat = {};
    document.querySelectorAll('#category-nav .category-btn:not(#bebidas-toggle), #bebidas-dropdown .sub-btn')
        .forEach(b => { botonPorCat[textoBtn(b)] = b; });
    return botonPorCat;
}

function alturaBarra() {
    const bar = document.getElementById('mqb-cat-bar');
    return bar ? bar.offsetHeight : 0;
}

function marcarActiva(key) {
    const btn = getBotonPorCat()[key];
    if (!btn) return;
    const head = menuGrid.querySelector(`[data-cat-heading="${CSS.escape(key)}"]`);
    categoriaActiva = head ? head.querySelector('h2').innerText : btn.innerText.trim();
    activarBoton(btn);
}

function bloquearSpy(ms) {
    scrollLock = true;
    clearTimeout(scrollLockTimer);
    scrollLockTimer = setTimeout(() => { scrollLock = false; }, ms);
}

function irASeccion(categoria) {
    const key = categoria.trim().toLowerCase();

    // Si había una búsqueda activa, la limpiamos para volver a mostrar todo
    const si = document.getElementById('search-input');
    if (si && si.value) { si.value = ''; si.dispatchEvent(new Event('input')); }

    let y = null;
    const head = menuGrid.querySelector(`[data-cat-heading="${CSS.escape(key)}"]`);
    if (head) {
        y = head.getBoundingClientRect().top + window.scrollY - alturaBarra() - 8;
    }
    if (y === null) return;

    marcarActiva(key);
    bloquearSpy(150);
    // 'instant' ignora el scroll-smooth global del <html> → salto directo, sin recorrer la página
    window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
}

function actualizarSpy() {
    spyTicking = false;
    if (!modoScroll() || scrollLock) return;
    const heads = Array.from(menuGrid.querySelectorAll('[data-cat-heading]')).filter(h => h.offsetParent !== null);
    if (!heads.length) return;
    const linea = alturaBarra() + 24;
    let actual = heads[0];
    for (const h of heads) {
        if (h.getBoundingClientRect().top <= linea) actual = h; else break;
    }
    const key = actual.dataset.catHeading;
    if (key !== categoriaActiva.toLowerCase()) marcarActiva(key);
}

function aplicarModo() {
    const scroll = modoScroll();
    window.mqbScrollMode = scroll;
    const titleRow = sectionTitle ? sectionTitle.parentElement : null;
    menuGrid.querySelectorAll('[data-cat-heading]').forEach(h => { h.style.display = scroll ? '' : 'none'; });
    if (titleRow) titleRow.style.display = scroll ? 'none' : '';

    const si = document.getElementById('search-input');
    if (scroll) {
        menuGrid.querySelectorAll('[data-category]').forEach(c => { c.style.display = ''; });
        menuGrid.querySelectorAll('[data-empty-cat]').forEach(m => { m.style.display = 'none'; });
        if (si && si.value) si.dispatchEvent(new Event('input'));
        actualizarSpy();
    } else {
        const previa = categoriaActiva || 'Burgers';
        categoriaActiva = '';
        mostrarCategoria(previa);
    }
}

function initScrollSpy() {
    const onScroll = () => {
        if (spyTicking) return;
        spyTicking = true;
        requestAnimationFrame(actualizarSpy);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    // Si la persona scrollea a mano, el spy vuelve a funcionar enseguida
    const liberar = () => { scrollLock = false; };
    window.addEventListener('touchstart', liberar, { passive: true });
    window.addEventListener('wheel', liberar, { passive: true });
    window.addEventListener('scrollend', liberar);
    if (mqScroll.addEventListener) mqScroll.addEventListener('change', aplicarModo);
    else mqScroll.addListener(aplicarModo);
}

// ─────────────────────────────────────────────
// Init
// ─────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    botonActivo = document.querySelector('.category-btn.active') || null;
    initMobileLayout();
    initScrollSpy();
    initDropdown();
    initCategoryButtons();
    cargarDatos();
    initPromoModal(); // Inicializa el modal de promo
});
