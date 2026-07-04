let carrito = [];
window.tasaDolar = 1;
let imagenBase64Temporal = "";

const FOTO_POR_DEFECTO = "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?q=80&w=500&auto=format&fit=crop";

window.addEventListener('load', () => {
    try {
        const datosLocales = localStorage.getItem('configuracionHato');
        if (datosLocales) {
            aplicarDatosEnPantalla(JSON.parse(datosLocales));
        }
    } catch (e) { console.error(e); }

    if (typeof db !== 'undefined') {
        db.ref('configuracion').on('value', (snapshot) => {
            const d = snapshot.val();
            if (d) {
                localStorage.setItem('configuracionHato', JSON.stringify(d));
                aplicarDatosEnPantalla(d);
            }
        });
        escucharProductosMenu();
        escucharCategorias();
    }
    
    iniciarLlaneroSorpresa();

    // Evento para procesar el archivo seleccionado localmente
    const fileInput = document.getElementById('p-foto-file');
    if (fileInput) {
        fileInput.addEventListener('change', function(e) {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = function(event) {
                    imagenBase64Temporal = event.target.result;
                };
                reader.readAsDataURL(file);
            }
        });
    }
});

// --- APARICIÓN DEL LLANERO RAMDON ---
function iniciarLlaneroSorpresa() {
    const llanero = document.getElementById('llanero-sorpresa');
    if (!llanero) return;

    function asomarLlanero() {
        const esquina = Math.floor(Math.random() * 4);
        llanero.className = "llanero-random"; 
        
        switch(esquina) {
            case 0: llanero.classList.add('esq-tl'); break;
            case 1: llanero.classList.add('esq-tr'); break;
            case 2: llanero.classList.add('esq-bl'); break;
            case 3: llanero.classList.add('esq-br'); break;
        }
        
        llanero.style.opacity = "1";
        
        setTimeout(() => {
            llanero.style.opacity = "0";
            setTimeout(asomarLlanero, Math.random() * (20000 - 8000) + 8000);
        }, 2500);
    }
    setTimeout(asomarLlanero, 6000);
}

// --- RENDERIZACIÓN DE PRODUCTOS CLIENTE / ADMIN ---
function escucharProductosMenu() {
    db.ref('menu').on('value', (snapshot) => {
        const productos = snapshot.val();
        const gridCliente = document.getElementById('grid-productos');
        const gridInventario = document.getElementById('inventario-grid');
        
        if (gridCliente) gridCliente.innerHTML = "";
        if (gridInventario) gridInventario.innerHTML = "";

        if (!productos) return;

        Object.keys(productos).forEach(id => {
            const prod = productos[id];
            const precioBs = parseFloat(prod.precio) || 0;
            const precioUsd = window.tasaDolar > 0 ? (precioBs / window.tasaDolar) : 0;
            const fotoUrl = prod.foto || FOTO_POR_DEFECTO;

            // Tarjeta del Cliente
            if (prod.disponible && gridCliente) {
                const itemHtml = document.createElement('div');
                itemHtml.className = "producto-card-diseno";
                itemHtml.setAttribute('data-categoria', prod.categoria || '');
                itemHtml.innerHTML = `
                    <div class="prod-img-box">
                        <img src="${fotoUrl}" class="click-foto-det" id="img-click-${id}" alt="${prod.nombre}">
                    </div>
                    <div class="prod-info-wrapper">
                        <h3>${prod.nombre}</h3>
                        <p style="font-size:0.85rem; color:var(--oro); margin-bottom:5px;">📋 ${prod.categoria || 'Sin Categoría'}</p>
                        <p class="limit-lines">${prod.descripcion || ''}</p>
                        <span class="prod-precio">Bs. ${precioBs.toFixed(2)} / <span style="color:var(--oro);">$ ${precioUsd.toFixed(2)}</span></span>
                    </div>
                    <button class="btn-llanero-mini" id="btn-add-${id}">
                        <i class="fas fa-cart-plus"></i> AGREGAR
                    </button>
                `;
                gridCliente.appendChild(itemHtml);

                document.getElementById(`img-click-${id}`).addEventListener('click', () => abrirDetallePlato(prod));
                document.getElementById(`btn-add-${id}`).addEventListener('click', () => agregarAlCarritoDirecto(id, prod.nombre, precioBs));
            }

            // Fila de Administración con Foto y Editar
            if (gridInventario) {
                const itemAdmin = document.createElement('div');
                itemAdmin.className = "item-admin-comida";
                itemAdmin.innerHTML = `
                    <img src="${fotoUrl}" class="mini-foto-admin" alt="thumb">
                    <div class="info-admin-txt">
                        <b>${prod.nombre}</b>
                        <span>Bs. ${precioBs.toFixed(2)} / $ ${precioUsd.toFixed(2)}</span>
                        <small>Cat: ${prod.categoria || 'S/C'}</small>
                    </div>
                    <div class="acciones-admin-row">
                        <label class="disp-check">Disp: 
                            <input type="checkbox" ${prod.disponible ? 'checked' : ''} onchange="actualizarDisponibilidad('${id}', this.checked)">
                        </label>
                        <button class="btn-edit-mini" id="btn-edit-form-${id}"><i class="fas fa-edit"></i></button>
                        <button class="btn-rojo-mini" onclick="eliminarProducto('${id}')"><i class="fas fa-trash"></i></button>
                    </div>
                `;
                gridInventario.appendChild(itemAdmin);

                document.getElementById(`btn-edit-form-${id}`).addEventListener('click', () => cargarProductoEnFormulario(id, prod));
            }
        });
    });
}

// --- GUARDAR Y ASIGNAR VALORES DE COMIDAS ---
function cargarProductoEnFormulario(id, prod) {
    document.getElementById('edit-id').value = id;
    document.getElementById('p-nombre').value = prod.nombre || '';
    document.getElementById('p-desc').value = prod.descripcion || '';
    document.getElementById('p-precio').value = prod.precio || '';
    document.getElementById('p-disponible').checked = prod.disponible !== false;
    document.getElementById('p-categoria-select').value = prod.categoria || '';
    
    document.getElementById('p-foto-file').value = "";
    imagenBase64Temporal = prod.foto || ""; 

    document.getElementById('form-prod-titulo').innerText = "⚡ EDITANDO PLATO";
    document.getElementById('btn-guardar-prod').innerText = "ACTUALIZAR PLATO";
    document.getElementById('btn-cancelar-edit').style.display = "block";
}

function guardarProducto() {
    const id = document.getElementById('edit-id').value;
    const nombre = document.getElementById('p-nombre').value.trim();
    const desc = document.getElementById('p-desc').value.trim();
    const precio = document.getElementById('p-precio').value;
    const categoria = document.getElementById('p-categoria-select').value;
    
    if(!nombre || !precio || !categoria) {
        alert("Epa pariente, complete nombre, precio y categoría.");
        return;
    }

    const item = {
        nombre: nombre,
        descripcion: desc,
        precio: parseFloat(precio),
        categoria: categoria,
        disponible: document.getElementById('p-disponible').checked,
        foto: imagenBase64Temporal || FOTO_POR_DEFECTO
    };

    if (id) {
        if (!imagenBase64Temporal) {
            db.ref('menu/' + id + '/foto').once('value').then((snap) => {
                item.foto = snap.val() || FOTO_POR_DEFECTO;
                db.ref('menu/' + id).set(item).then(() => {
                    alert("¡Plato actualizado!");
                    limpiarForm();
                });
            });
            return;
        }
        db.ref('menu/' + id).set(item).then(() => {
            alert("¡Plato actualizado!");
            limpiarForm();
        });
    } else {
        db.ref('menu').push(item).then(() => {
            alert("¡Plato guardado!");
            limpiarForm();
        });
    }
}

function limpiarForm() {
    document.getElementById('edit-id').value = "";
    document.getElementById('p-nombre').value = "";
    document.getElementById('p-desc').value = "";
    document.getElementById('p-precio').value = "";
    document.getElementById('p-foto-file').value = "";
    imagenBase64Temporal = "";
    document.getElementById('form-prod-titulo').innerText = "AÑADIR NUEVA COMIDA";
    document.getElementById('btn-guardar-prod').innerText = "GUARDAR EN EL MENÚ";
    document.getElementById('btn-cancelar-edit').style.display = "none";
}

function eliminarProducto(id) {
    if(confirm("¿Eliminar este plato definitivamente?")) db.ref('menu/' + id).remove();
}
function actualizarDisponibilidad(id, estado) {
    db.ref('menu/' + id).update({ disponible: estado });
}

// --- MODAL DETALLE DE PLATO PREMIUM ---
function abrirDetallePlato(prod) {
    const pBs = parseFloat(prod.precio) || 0;
    const pUsd = window.tasaDolar > 0 ? (pBs / window.tasaDolar) : 0;
    
    document.getElementById('modal-det-img').src = prod.foto || FOTO_POR_DEFECTO;
    document.getElementById('modal-det-nombre').innerText = prod.nombre;
    document.getElementById('modal-det-categoria').innerText = prod.categoria || 'Comida';
    document.getElementById('modal-det-desc').innerText = prod.descripcion || 'Sin descripción disponible por los momentos.';
    document.getElementById('modal-det-precios').innerHTML = `Bs. ${pBs.toFixed(2)} <span style="color:#fff; font-size:1.2rem;">/</span> <span style="color:var(--oro);">$ ${pUsd.toFixed(2)}</span>`;
    
    const btnOld = document.getElementById('modal-det-btn-add');
    const btnNew = btnOld.cloneNode(true);
    btnOld.parentNode.replaceChild(btnNew, btnOld);
    
    btnNew.addEventListener('click', () => {
        agregarAlCarritoDirecto(Date.now(), prod.nombre, pBs);
        cerrarModal('modal-detalle-plato');
    });

    document.getElementById('modal-detalle-plato').style.display = 'block';
}

// --- GESTIÓN DE CATEGORÍAS ---
function escucharCategorias() {
    db.ref('categorias').on('value', (snapshot) => {
        const categorias = snapshot.val();
        const selectProducto = document.getElementById('p-categoria-select');
        const listaAdmin = document.getElementById('lista-categorias-admin');
        const barCliente = document.getElementById('cat-bar-cliente');

        if (selectProducto) selectProducto.innerHTML = '<option value="" disabled selected>Seleccione Categoría</option>';
        if (listaAdmin) listaAdmin.innerHTML = "";
        if (barCliente) {
            barCliente.innerHTML = "";
            const btnTodos = document.createElement('button');
            btnTodos.className = 'nav-btn active';
            btnTodos.innerText = 'TODOS';
            btnTodos.addEventListener('click', (e) => filtrarPorCategoria('todas', e));
            barCliente.appendChild(btnTodos);
        }

        if (!categorias) return;

        Object.keys(categorias).forEach(id => {
            const catNombre = categorias[id].nombre;
            if (selectProducto) {
                const opt = document.createElement('option'); opt.value = catNombre; opt.innerText = catNombre;
                selectProducto.appendChild(opt);
            }
            if (listaAdmin) {
                const item = document.createElement('div'); item.className = 'item-admin'; item.style.justifyContent = 'space-between';
                item.innerHTML = `<span style="color:white; font-weight:bold;">${catNombre}</span>`;
                const btnE = document.createElement('button'); btnE.className = 'btn-rojo-mini'; btnE.innerHTML = '<i class="fas fa-trash"></i>';
                btnE.addEventListener('click', () => { if(confirm("¿Quitar categoría?")) db.ref('categorias/' + id).remove(); });
                item.appendChild(btnE); listaAdmin.appendChild(item);
            }
            if (barCliente) {
                const btn = document.createElement('button'); btn.className = 'nav-btn'; btn.innerText = catNombre.toUpperCase();
                btn.addEventListener('click', (e) => filtrarPorCategoria(catNombre, e));
                barCliente.appendChild(btn);
            }
        });
    });
}

function crearCategoria() {
    const input = document.getElementById('nueva-cat-input');
    if(!input.value.trim()) return;
    db.ref('categorias').push({ nombre: input.value.trim() }).then(() => { input.value = ""; });
}

function filtrarPorCategoria(categoria, event) {
    const cards = document.querySelectorAll('.producto-card-diseno');
    document.querySelectorAll('#cat-bar-cliente .nav-btn').forEach(btn => btn.classList.remove('active'));
    if (event && event.currentTarget) event.currentTarget.classList.add('active');
    cards.forEach(card => {
        const cat = card.getAttribute('data-categoria') || '';
        card.style.display = (categoria === 'todas' || cat.toLowerCase().trim() === categoria.toLowerCase().trim()) ? 'flex' : 'none';
    });
}

// --- CONTROL DEL CARRITO ---
function agregarAlCarritoDirecto(id, nombre, precio) {
    const item = carrito.find(x => x.nombre === nombre);
    if(item) item.cant++; else carrito.push({id, nombre, precio, cant: 1});
    actualizarInterfazCarrito();
}

function actualizarInterfazCarrito() {
    const count = document.getElementById('cart-count');
    const lista = document.getElementById('carrito-lista');
    const totalEl = document.getElementById('carrito-total');
    
    if(count) count.innerText = carrito.reduce((sum, x) => sum + x.cant, 0);
    if(lista) {
        lista.innerHTML = "";
        carrito.forEach(x => {
            const div = document.createElement('div'); div.className = "item-carrito";
            const uUsd = window.tasaDolar > 0 ? (x.precio / window.tasaDolar) : 0;
            div.innerHTML = `<span>${x.cant}x ${x.nombre}</span> <b>Bs. ${(x.precio*x.cant).toFixed(2)} ($ ${(uUsd*x.cant).toFixed(2)})</b>`;
            lista.appendChild(div);
        });
    }
    const totalBs = carrito.reduce((sum, x) => sum + (x.precio * x.cant), 0);
    const totalUsd = window.tasaDolar > 0 ? (totalBs / window.tasaDolar) : 0;
    if(totalEl) totalEl.innerHTML = `Total: Bs. ${totalBs.toFixed(2)} / $ ${totalUsd.toFixed(2)}`;
}

function enviarPedido() {
    const mp = document.getElementById('metodo-pago-select').value;
    if(!mp) { alert("Seleccione método de pago pariente."); return; }
    if(carrito.length === 0) return;

    const totalBs = carrito.reduce((sum, x) => sum + (x.precio * x.cant), 0);
    const totalUsd = window.tasaDolar > 0 ? (totalBs / window.tasaDolar) : 0;

    let historial = JSON.parse(localStorage.getItem('historialHato_v2')) || [];
    historial.unshift({
        fecha: new Date().toLocaleDateString(), hora: new Date().toLocaleTimeString(),
        totalBs: totalBs, totalUsd: totalUsd, pago: mp,
        detalles: carrito.map(x => `${x.cant}x ${x.nombre}`).join(', ')
    });
    localStorage.setItem('historialHato_v2', JSON.stringify(historial));

    let msg = `*NUEVO PEDIDO*%0A`;
    carrito.forEach(x => { msg += `• ${x.cant}x ${x.nombre}%0A`; });
    msg += `Total: Bs. ${totalBs.toFixed(2)} / $ ${totalUsd.toFixed(2)}%0APago: ${mp}`;
    const tel = document.getElementById('conf-wa')?.value || "584120000000";
    window.open(`https://wa.me/${tel}?text=${msg}`, '_blank');
}

// --- SECCIÓN DE HISTORIAL SUMADO ACUMULATIVO ---
function cargarHistorialVisual() {
    const lista = document.getElementById('lista-historial');
    const cajaG = document.getElementById('caja-ganancias-totales');
    if(!lista) return;

    const historial = JSON.parse(localStorage.getItem('historialHato_v2')) || [];
    lista.innerHTML = historial.length === 0 ? `<p style="color:white; text-align:center;">Historial vacío.</p>` : "";
    
    let sumaBs = 0;
    let sumaUsd = 0;

    historial.forEach(p => {
        sumaBs += parseFloat(p.totalBs) || 0;
        sumaUsd += parseFloat(p.totalUsd) || 0;

        const d = document.createElement('div'); d.className = 'item-admin'; d.style.flexDirection = 'column'; d.style.alignItems = 'flex-start';
        d.innerHTML = `
            <div style="color:var(--oro); font-size:0.85rem;"><i class="far fa-calendar-alt"></i> ${p.fecha} - ${p.hora}</div>
            <div style="color:white; margin:3px 0;">${p.detalles}</div>
            <div style="width:100%; display:flex; justify-content:space-between; font-size:0.8rem;">
                <span>Total: <b>Bs. ${p.totalBs.toFixed(2)} ($ ${p.totalUsd.toFixed(2)})</b></span>
                <span>Pago: <b style="color:var(--oro);">${p.pago}</b></span>
            </div>
        `;
        lista.appendChild(d);
    });

    if(cajaG) {
        cajaG.innerHTML = `📊 Ganancias Totales: Bs. ${sumaBs.toFixed(2)} / <span style="color:var(--oro);">$ ${sumaUsd.toFixed(2)}</span>`;
    }
}

function borrarHistorial() {
    if(confirm("¿Vaciar historial por completo?")) {
        localStorage.removeItem('historialHato_v2');
        cargarHistorialVisual();
    }
}

// --- AJUSTES DE SINO ALMACENAMIENTO ---
function aplicarDatosEnPantalla(d) {
    if(!d) return;
    window.tasaDolar = parseFloat(d.tasaDolar) || 1;
    const sT = (id, v) => { if(document.getElementById(id)) document.getElementById(id).innerText = v || ""; };
    sT('main-name', d.nombre); sT('main-slogan', d.eslogan); sT('main-desc', d.desc);
    sT('tasa-cliente', window.tasaDolar.toFixed(2)); sT('tab-title', d.nombre);
    if(document.getElementById('loc-txt')) document.getElementById('loc-txt').innerText = `${d.ciudad || 'Pueblo'}, ${d.state || 'Venezuela'}`;
    
    if(document.getElementById('link-fb')) document.getElementById('link-fb').href = d.facebook || "#";
    if(document.getElementById('link-ig')) document.getElementById('link-ig').href = d.instagram || "#";
    if(document.getElementById('link-tk')) document.getElementById('link-tk').href = d.tiktok || "#";

    const sV = (id, v) => { if(document.getElementById(id)) document.getElementById(id).value = v || ""; };
    sV('conf-nombre', d.nombre); sV('conf-eslogan', d.eslogan); sV('conf-desc', d.desc);
    sV('conf-ciudad', d.ciudad); sV('conf-wa', d.whatsapp); sV('conf-ig', d.instagram);
    sV('conf-fb', d.facebook); sV('conf-tk', d.tiktok); sV('conf-tasa', d.tasaDolar);
}

function guardarAjustes() {
    const nuevosDatos = {
        nombre: document.getElementById('conf-nombre').value,
        eslogan: document.getElementById('conf-eslogan').value,
        desc: document.getElementById('conf-desc').value,
        ciudad: document.getElementById('conf-ciudad').value,
        whatsapp: document.getElementById('conf-wa').value,
        instagram: document.getElementById('conf-ig').value,
        facebook: document.getElementById('conf-fb').value,
        tiktok: document.getElementById('conf-tk').value,
        tasaDolar: document.getElementById('conf-tasa').value
    };
    db.ref('configuracion').set(nuevosDatos).then(() => alert("Ajustes Sincronizados."));
}

async function sincronizarTasaAutomatica() {
    try {
        const res = await fetch('https://ve.dolarapi.com/v1/dolares/oficial');
        const data = await res.json();
        if(data?.promedio) { document.getElementById('conf-tasa').value = data.promedio; }
    } catch(e) { alert("Error BCV API."); }
}

function accesoAdmin() {
    if(localStorage.getItem('auth_perm') === 'true') switchMainTab('admin');
    else {
        if(prompt("Clave:") === "magdielomar19") { localStorage.setItem('auth_perm', 'true'); switchMainTab('admin'); }
    }
}
function cerrarSesionAdmin() { localStorage.removeItem('auth_perm'); switchMainTab('cliente'); }
function switchMainTab(t) {
    document.getElementById('seccion-cliente').style.display = (t==='cliente')?'block':'none';
    document.getElementById('seccion-admin').style.display = (t==='admin')?'block':'none';
}
function switchAdminTab(e, id) {
    document.querySelectorAll('.admin-content').forEach(x => x.style.display='none');
    document.querySelectorAll('.sub-tab').forEach(x => x.classList.remove('active'));
    document.getElementById(id).style.display='block'; e.currentTarget.classList.add('active');
}
function filtrarProductos() {
    const q = document.getElementById('busqueda').value.toLowerCase();
    document.querySelectorAll('.producto-card-diseno').forEach(x => {
        x.style.display = x.innerText.toLowerCase().includes(q) ? 'flex' : 'none';
    });
}
function abrirChatDirectoWA() {
    const num = document.getElementById('conf-wa')?.value || "584120000000";
    window.open(`https://wa.me/${num}`, '_blank');
}
function abrirCarrito() { document.getElementById('modal-carrito').style.display = 'block'; }
function cerrarModal(id) { document.getElementById(id).style.display = 'none'; }
function vaciarCarrito() { carrito = []; actualizarInterfazCarrito(); cerrarModal('modal-carrito'); }
function copiarLink() { navigator.clipboard.writeText(window.location.href); alert("Enlace copiado pariente."); }
function generarQR() {
    document.getElementById('modal-qr').style.display = 'block';
    new QRious({ element: document.getElementById('qr-canvas'), value: window.location.href, size: 220 });
}