document.addEventListener("DOMContentLoaded", () => {
  const app = document.getElementById("app");
  const STORAGE_KEY = "planejamento_v2";

  const categorias = {
    obras: { nome: "Obras e Serviços", icone: "hard-hat" },
    casa: { nome: "Casa", icone: "sofa", campos: [
      ["nome", "Nome do móvel ou item", "text", true],
      ["valor", "Valor previsto (R$)", "number"],
      ["secao", "Ambiente ou seção"],
      ["loja", "Onde comprar"],
      ["dataCompra", "Data prevista da aquisição", "date"],
      ["valorPago", "Valor efetivamente pago (R$)", "number"],
    ]},
    eletronicos: { nome: "Eletrônicos", icone: "monitor-smartphone", campos: [
      ["nome", "Nome do produto", "text", true],
      ["valor", "Valor previsto (R$)", "number"],
      ["secao", "Ambiente ou seção"],
      ["loja", "Onde comprar"],
      ["dataCompra", "Data prevista da aquisição", "date"],
      ["valorPago", "Valor efetivamente pago (R$)", "number"],
    ]},
    cursos: { nome: "Cursos", icone: "graduation-cap", campos: [
      ["nome", "Nome do curso", "text", true],
      ["local", "Onde fazer"],
      ["valor", "Valor previsto (R$)", "number"],
      ["duracao", "Duração"],
      ["dataConclusao", "Data prevista de conclusão", "date"],
      ["valorPago", "Valor efetivamente pago (R$)", "number"],
    ]},
    automoveis: { nome: "Automóveis", icone: "car-front", campos: [
      ["nome", "Nome", "text", true],
      ["modelo", "Modelo"],
      ["cor", "Cor"],
      ["ano", "Ano", "number"],
      ["valor", "Valor previsto (R$)", "number"],
      ["dataCompra", "Data prevista da aquisição", "date"],
      ["valorPago", "Valor efetivamente pago (R$)", "number"],
    ]},
    pessoal: { nome: "Pessoal", icone: "user-round", campos: [
      ["nome", "Nome do item", "text", true],
      ["descricao", "Do que se trata"],
      ["valor", "Valor previsto (R$)", "number"],
      ["valorPago", "Valor efetivamente pago (R$)", "number"],
    ]}
  };

  let registros = carregarRegistros();
  let categoriaAtual = "obras";
  let viewAtual = "overview";
  let categoriaOrigem = "obras";
  let registroSelecionado = null;

  const dinheiro = valor => Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency", currency: "BRL"
  });
  const numero = valor => Number(valor || 0);
  const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
  const dataHora = valor => new Date(valor).toLocaleString("pt-BR", {
    dateStyle: "short", timeStyle: "short"
  });
  const urlSegura = valor => { try { const u = new URL(valor); return ["http:","https:"].includes(u.protocol) ? u.href : ""; } catch { return ""; } };
  const dataVencida = r => r.lembreteData && r.status !== "Concluído" && r.lembreteData < hoje();
  const dataImagem = async file => new Promise((resolve,reject) => {
    const img = new Image(), reader = new FileReader();
    reader.onload = () => { img.onload = () => { const max=1000, scale=Math.min(1,max/Math.max(img.width,img.height)); const c=document.createElement("canvas"); c.width=Math.round(img.width*scale); c.height=Math.round(img.height*scale); c.getContext("2d").drawImage(img,0,0,c.width,c.height); resolve(c.toDataURL("image/jpeg",.72)); }; img.onerror=reject; img.src=reader.result; };
    reader.onerror=reject; reader.readAsDataURL(file);
  });
  const escapar = valor => String(valor ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);

  function icone(nome, tamanho = 18) {
    return `<i data-lucide="${nome}" width="${tamanho}" height="${tamanho}" aria-hidden="true"></i>`;
  }
  function atualizarIcones() {
    if (window.lucide) window.lucide.createIcons();
  }
  function carregarRegistros() {
    try {
      const dados = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(dados) ? dados : [];
    } catch (erro) {
      console.error("Não foi possível ler os dados salvos:", erro);
      return [];
    }
  }
  function salvar() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(registros));
      atualizarResumo();
      return true;
    } catch (erro) {
      console.error("Falha ao salvar os dados locais:", erro);
      alert("Não foi possível salvar. O armazenamento do navegador pode estar cheio. Exporte um backup e reduza/remova imagens grandes.");
      return false;
    }
  }
  function totalMateriaisPrevistos(r) {
    return (r.materiaisLista || []).reduce((s, m) =>
      s + numero(m.quantidadePrevista) * numero(m.precoPrevisto), 0);
  }
  function totalMateriaisPagos(r) {
    return (r.materiaisLista || []).reduce((s, m) =>
      s + numero(m.quantidadeComprada) * numero(m.precoPago), 0);
  }
  function previsto(r) {
    if (r.categoria === "obras") {
      return totalMateriaisPrevistos(r) + numero(r.valorMaoObraPrevisto) + numero(r.valorPrevistoLegado);
    }
    return numero(r.valorPrevisto);
  }
  function realizado(r) {
    if (r.categoria === "obras") {
      return totalMateriaisPagos(r) + numero(r.valorMaoObraPago) + numero(r.valorPagoLegado);
    }
    return numero(r.valorPago);
  }
  function statusClasse(status) {
    if (status === "Concluído") return "done";
    if (status === "Em andamento") return "progress";
    return "";
  }
  function totais() {
    return {
      previsto: registros.reduce((s,r)=>s+previsto(r),0),
      realizado: registros.reduce((s,r)=>s+realizado(r),0),
      pendente: registros.filter(r=>r.status!=="Concluído").reduce((s,r)=>s+previsto(r),0),
      pendentes: registros.filter(r=>r.status!=="Concluído").length,
      concluidos: registros.filter(r=>r.status==="Concluído").length
    };
  }
  function atualizarResumo() {
    const t=totais();
    const set=(id,v)=>{const el=document.getElementById(id);if(el)el.textContent=v;};
    set("totalProjetos",dinheiro(t.previsto));
    set("concluidosProjetos",dinheiro(t.realizado));
    set("andamentoProjetos",dinheiro(t.pendente));
    set("planejamentoProjetos",t.pendentes);
    set("completedCount",t.concluidos);
    set("completedCountCard",t.concluidos);
    set("pendingNavCount",t.pendentes);
  }
  function atualizarNavegacao() {
    document.querySelectorAll("[data-view]").forEach(link => {
      link.classList.toggle("active", link.dataset.view === viewAtual);
    });
    const titulos = {
      overview: ["Visão geral", "Transforme suas ideias em realizações."],
      projects: ["Projetos", "Todas as categorias e todos os seus registros."],
      pending: ["Pendentes", "Acompanhe o que ainda precisa ser realizado."],
      completed: ["Concluídos", "Consulte o que já foi realizado."]
    };
    const titulo = titulos[viewAtual] || ["Planos e Projetos", ""];
    document.getElementById("pageTitle").textContent = titulo[0];
    document.getElementById("pageSubtitle").textContent = titulo[1];
  }
  function irPara(view) {
    viewAtual = view;
    registroSelecionado = null;
    atualizarNavegacao();
    renderizarView();
  }
  function iniciar() {
    // Migração compatível: preserva os dados da versão anterior.
    registros.forEach(r => {
      if (r.categoria === "obras" && !Array.isArray(r.materiaisLista)) {
        r.materiaisLista = [];
        r.valorPrevistoLegado = numero(r.orcamento) + numero(r.valorMateriais);
        r.valorPagoLegado = numero(r.valorPago);
        r.valorMaoObraPrevisto = numero(r.valorMaoObraPrevisto);
        r.valorMaoObraPago = numero(r.valorMaoObraPago);
      }
      if (!r.status) r.status = "Pendente";
      if (!r.dataInclusao) r.dataInclusao = (r.criadoEm || new Date().toISOString()).slice(0,10);
      if (!r.historico) r.historico = [];
      if (r.status === "Concluído" && !r.concluidoEm) r.concluidoEm = r.dataRealizacao || r.atualizadoEm || r.criadoEm || new Date().toISOString();
      if (!r.planejamentoInicial) {
        r.planejamentoInicial = {
          data: r.criadoEm || new Date().toISOString(),
          previsto: previsto(r),
          dados: JSON.parse(JSON.stringify(r))
        };
      }
      if (!r.id) r.id = gerarId();
    });
    salvar();
    atualizarNavegacao();
    renderizarView();
    atualizarIcones();
  }
  function gerarId() {
    return "ms-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function snapshot(r) {
    const copia = JSON.parse(JSON.stringify(r));
    delete copia.historico;
    delete copia.planejamentoInicial;
    return copia;
  }
  function registrarHistorico(r, titulo, descricao) {
    if (!Array.isArray(r.historico)) r.historico = [];
    r.historico.unshift({
      data: new Date().toISOString(),
      titulo,
      descricao,
      previsto: previsto(r),
      realizado: realizado(r)
    });
  }
  function resumoMudancas(antes, depois) {
    const mudancas = [];
    const campos = {
      nome: "Nome", descricao: "Descrição", status: "Status",
      responsavel: "Responsável", valorPrevisto: "Valor previsto",
      valorPago: "Valor pago", secao: "Ambiente/seção", loja: "Loja",
      local: "Local", modelo: "Modelo", cor: "Cor", ano: "Ano",
      dataCompra: "Data prevista", dataConclusao: "Data de conclusão",
      dataRealizacao: "Data de realização", duracao: "Duração",
      linkProduto: "Link de referência", prioridade: "Prioridade", lembreteData: "Data desejada"
    };
    Object.entries(campos).forEach(([chave, rotulo]) => {
      if (String(antes[chave] ?? "") !== String(depois[chave] ?? "")) mudancas.push(rotulo);
    });
    if (JSON.stringify(antes.materiaisLista || []) !== JSON.stringify(depois.materiaisLista || [])) {
      mudancas.push("Materiais, quantidades ou preços");
    }
    if (numero(antes.valorMaoObraPrevisto) !== numero(depois.valorMaoObraPrevisto) ||
        numero(antes.valorMaoObraPago) !== numero(depois.valorMaoObraPago)) mudancas.push("Mão de obra");
    return mudancas;
  }
  function renderizarView() {
    atualizarResumo();
    if (viewAtual === "overview") return renderOverview();
    if (viewAtual === "projects") return renderProjetos();
    if (viewAtual === "pending") return renderPendentes();
    if (viewAtual === "completed") return renderConcluidos();
  }
  function renderOverview() {
    const recentes = [...registros].sort((a,b) =>
      new Date(b.atualizadoEm || b.criadoEm || 0) - new Date(a.atualizadoEm || a.criadoEm || 0)
    ).slice(0, 4);
    app.innerHTML = `
      <div class="section-heading">
        <div><h2>Minhas categorias</h2><p class="section-intro">Escolha uma categoria para organizar seus planos e acompanhar os projetos.</p></div>
        <button class="primary-button" id="addFromOverview">${icone("plus",16)} Novo projeto</button>
      </div>
      ${gradeCategorias()}
      <div class="detail-section">
        <div class="section-heading"><div><h2>Projetos recentes</h2></div></div>
        ${recentes.length ? listaProjetos(recentes) : estadoVazio("folder-open", "Nenhum projeto cadastrado", "Use Novo projeto para começar.")}
      </div>`;
    document.getElementById("addFromOverview").onclick = () => escolherCategoriaNovo();
    ligarCategorias();
    ligarDetalhes();
    atualizarIcones();
  }
  function gradeCategorias() {
    return `<div class="category-grid">${Object.entries(categorias).map(([id,c]) => {
      const qtd = registros.filter(r => r.categoria === id).length;
      return `<button class="category-button" data-category="${id}">
        <span class="category-icon">${icone(c.icone,20)}</span>
        <strong>${c.nome}</strong><span class="category-meta">${qtd} ${qtd === 1 ? "projeto cadastrado" : "projetos cadastrados"}</span>
      </button>`;
    }).join("")}</div>`;
  }
  function ligarCategorias() {
    app.querySelectorAll("[data-category]").forEach(btn => btn.onclick = () => {
      categoriaAtual = btn.dataset.category;
      renderCategoria(categoriaAtual, viewAtual);
    });
  }
  function escolherCategoriaNovo() {
    app.innerHTML = `<button class="secondary-button back-button" id="backOverview">${icone("arrow-left",15)} Voltar</button>
      <h2>Escolha uma categoria</h2><p class="section-intro">Selecione onde deseja cadastrar seu novo projeto.</p>${gradeCategorias()}`;
    document.getElementById("backOverview").onclick = () => irPara(viewAtual);
    ligarCategorias(); atualizarIcones();
  }
  function renderProjetos() {
    app.innerHTML = `<div class="section-heading"><div><h2>Todas as categorias</h2><p class="section-intro">Selecione uma categoria para visualizar os projetos cadastrados.</p></div><button class="primary-button" id="addProject">${icone("plus",16)} Novo projeto</button></div>${gradeCategorias()}`;
    document.getElementById("addProject").onclick = escolherCategoriaNovo;
    ligarCategorias(); atualizarIcones();
  }
  function renderPendentes() {
    const pendentes = registros.filter(r => r.status !== "Concluído");
    app.innerHTML = `<div class="section-heading"><div><h2>Pendentes</h2><p class="section-intro">Primeiro escolha uma categoria. Depois, selecione um projeto para consultar todos os detalhes.</p></div></div>
      ${gradeCategoriasFiltrada(pendentes, "pendente")}`;
    ligarCategoriasFiltradas(pendentes, "pendente");
    atualizarIcones();
  }
  function renderConcluidos() {
    const concluidos = registros.filter(r => r.status === "Concluído");
    app.innerHTML = `<div class="section-heading"><div><h2>Projetos concluídos</h2><p class="section-intro">Consulte os itens finalizados e os valores efetivamente realizados.</p></div></div>
      ${gradeCategoriasFiltrada(concluidos, "concluido")}`;
    ligarCategoriasFiltradas(concluidos, "concluido");
    atualizarIcones();
  }
  function gradeCategoriasFiltrada(base, tipo) {
    return `<div class="category-grid">${Object.entries(categorias).map(([id,c]) => {
      const qtd = base.filter(r => r.categoria === id).length;
      return `<button class="category-button" data-filter-category="${id}">
        <span class="category-icon">${icone(c.icone,20)}</span><strong>${c.nome}</strong>
        <span class="category-meta">${qtd} ${qtd === 1 ? "projeto" : "projetos"} ${tipo === "pendente" ? "em aberto" : "concluídos"}</span>
      </button>`;
    }).join("")}</div>`;
  }
  function ligarCategoriasFiltradas(base, tipo) {
    app.querySelectorAll("[data-filter-category]").forEach(btn => btn.onclick = () => {
      const cat = btn.dataset.filterCategory;
      const itens = base.filter(r => r.categoria === cat);
      const c = categorias[cat];
      app.innerHTML = `<button class="secondary-button back-button" id="backCategories">${icone("arrow-left",15)} Categorias</button>
        <div class="category-heading"><div><h2>${icone(c.icone,22)} ${c.nome}</h2><p class="section-intro">${tipo === "pendente" ? "Projetos que ainda precisam ser realizados." : "Projetos já finalizados."}</p></div>
        ${tipo === "pendente" ? `<button class="primary-button" id="addInCategory">${icone("plus",15)} Adicionar</button>` : ""}</div>
        ${itens.length ? listaProjetos(itens) : estadoVazio("inbox", "Nenhum projeto nesta categoria", tipo === "pendente" ? "Não há itens pendentes nesta categoria." : "Ainda não há projetos concluídos nesta categoria.")}`;
      document.getElementById("backCategories").onclick = () => renderizarView();
      const add = document.getElementById("addInCategory");
      if (add) add.onclick = () => formulario(cat);
      ligarDetalhes(); atualizarIcones();
    });
  }
  function listaProjetos(itens) {
    if (!itens.length) return "";
    return `<div class="project-list">${itens.map(r => `
      <article class="project-card">
        <div class="section-heading"><span class="status-pill ${statusClasse(r.status)}">${escapar(r.status || "Pendente")}</span>${icone(categorias[r.categoria]?.icone || "folder",17)}</div>
        <h3 style="margin-top:12px">${escapar(r.nome || "Sem nome")}</h3>
        <p>${escapar(categorias[r.categoria]?.nome || "Categoria")}</p>
        <p class="project-value">${r.status === "Concluído" ? "Gasto" : "Previsto"}: ${dinheiro(r.status === "Concluído" ? realizado(r) : previsto(r))}</p>
        ${dataVencida(r) ? `<p class="overdue">${icone("alert-circle",13)} Prazo vencido · ${formatarData(r.lembreteData)}</p>` : ""}
        <div class="card-actions">
          <button class="action-button" data-detail-id="${escapar(r.id)}">${icone("eye",14)} Detalhes</button>
          <button class="action-button" data-edit-id="${escapar(r.id)}">${icone("pencil",14)} Editar</button>
          ${r.status === "Concluído" ? "" : `<button class="action-button" data-done-id="${escapar(r.id)}">${icone("check",14)} Concluir</button>`}
          <button class="danger-button" data-delete-id="${escapar(r.id)}">${icone("trash-2",14)} Excluir</button>
        </div>
      </article>`).join("")}</div>`;
  }
  function ligarDetalhes() {
    const localizar=id=>registros.findIndex(r=>r.id===id);
    app.querySelectorAll("[data-detail-id]").forEach(btn=>btn.onclick=()=>{const i=localizar(btn.dataset.detailId);if(i>=0)detalhes(i);});
    app.querySelectorAll("[data-edit-id]").forEach(btn=>btn.onclick=()=>{const i=localizar(btn.dataset.editId);if(i>=0)formulario(registros[i].categoria,i);});
    app.querySelectorAll("[data-done-id]").forEach(btn=>btn.onclick=()=>{const i=localizar(btn.dataset.doneId);if(i>=0)concluirRegistro(i);});
    app.querySelectorAll("[data-delete-id]").forEach(btn=>btn.onclick=()=>{const i=localizar(btn.dataset.deleteId);if(i>=0)excluirRegistro(i);});
  }
  function estadoVazio(icon, titulo, texto) {
    return `<div class="empty-state"><span class="empty-icon">${icone(icon,22)}</span><h3>${titulo}</h3><p>${texto}</p></div>`;
  }
  function renderCategoria(cat, origem = viewAtual) {
    categoriaAtual = cat; categoriaOrigem = origem;
    const itens = registros.filter(r => r.categoria === cat);
    const c = categorias[cat];
    app.innerHTML = `<button class="secondary-button back-button" id="backHome">${icone("arrow-left",15)} Voltar</button>
      <div class="category-heading"><div><h2>${icone(c.icone,22)} ${c.nome}</h2><p class="section-intro">Organize e acompanhe os registros desta categoria.</p></div>
      <button class="primary-button" id="addCategory">${icone("plus",15)} Adicionar</button></div>
      ${itens.length ? listaProjetos(itens) : estadoVazio("folder-plus", "Categoria vazia", "Adicione o primeiro projeto desta categoria.")}`;
    document.getElementById("backHome").onclick = () => {
      if (origem === "overview") irPara("overview");
      else if (origem === "projects") irPara("projects");
      else irPara(origem);
    };
    document.getElementById("addCategory").onclick = () => formulario(cat);
    ligarDetalhes(); atualizarIcones();
  }
  function campo(id, titulo, valor = "", tipo = "text", required = false, full = false) {
    const step = tipo === "number" ? 'min="0" step="0.01"' : "";
    return `<div class="field ${full ? "full" : ""}"><label for="f_${id}">${titulo}</label>
      <input id="f_${id}" name="${id}" type="${tipo}" value="${escapar(valor)}" ${step} ${required ? "required" : ""}></div>`;
  }
  function campoArea(id, titulo, valor = "") {
    return `<div class="field full"><label for="f_${id}">${titulo}</label><textarea id="f_${id}" name="${id}">${escapar(valor)}</textarea></div>`;
  }
  function formulario(cat, indice = null) {
    categoriaAtual = cat;
    const r = indice !== null ? registros[indice] : {};
    const c = categorias[cat];
    const valores = cat === "obras" ? "" : "";
    let camposHtml = "";
    if (cat === "obras") {
      camposHtml = `<div class="form-grid">
        ${campo("nome","Nome da obra ou serviço",r.nome || "", "text",true,true)}
        ${campoArea("descricao","Descrição",r.descricao || "")}
        ${campo("responsavel","Responsável pelo serviço",r.responsavel || "")}
        ${campo("dataConclusao","Previsão de conclusão",r.dataConclusao || "", "date")}
      </div>
      <div class="form-section">
        <div class="form-section-head"><div><h3>Materiais necessários</h3><p>Registre o planejamento e atualize a compra realizada quando necessário.</p></div>
          <button type="button" class="secondary-button" id="addMaterial">${icone("plus",14)} Material</button></div>
        <div id="listaMateriais">${(r.materiaisLista || []).map(linhaMaterial).join("")}</div>
      </div>
      <div class="form-section"><h3>Mão de obra</h3><div class="form-grid">
        ${campo("valorMaoObraPrevisto","Valor previsto (R$)",r.valorMaoObraPrevisto ?? "", "number")}
        ${campo("valorMaoObraPago","Valor efetivamente pago (R$)",r.valorMaoObraPago ?? "", "number")}
      </div></div>`;
    } else {
      camposHtml = `<div class="form-grid">${c.campos.map(([id,titulo,tipo,required]) => {
        const valor = id === "valor" ? (r.valorPrevisto ?? "") : (r[id] ?? "");
        return campo(id,titulo,valor,tipo || "text",!!required);
      }).join("")}</div>`;
    }
    camposHtml += `<div class="form-section"><h3>Complementos</h3><div class="form-grid">
      ${cat !== "obras" ? `<div class="field full"><label for="f_linkProduto">Link do produto ou referência (opcional)</label><input id="f_linkProduto" name="linkProduto" type="url" placeholder="https://..." value="${escapar(r.linkProduto || "")}"></div>` : ""}
      <div class="field"><label for="f_prioridade">Prioridade</label><select id="f_prioridade" name="prioridade"><option value="Média" ${(r.prioridade||"Média")==="Média"?"selected":""}>Média</option><option value="Alta" ${r.prioridade==="Alta"?"selected":""}>Alta</option><option value="Baixa" ${r.prioridade==="Baixa"?"selected":""}>Baixa</option></select></div>
      <div class="field"><label for="f_lembreteData">Data desejada / lembrete</label><input id="f_lembreteData" name="lembreteData" type="date" value="${escapar(r.lembreteData||"")}"></div>
      <div class="field full"><label for="f_imagemProduto">Foto do produto (opcional)</label><input id="f_imagemProduto" type="file" accept="image/*"><small class="field-help">Imagem reduzida automaticamente para economizar espaço.</small>${r.imagemProduto ? `<div class="image-preview-wrap"><img class="image-preview" src="${r.imagemProduto}" alt="Imagem do projeto"><label class="checkline"><input type="checkbox" id="removerImagem"> Remover imagem atual</label></div>` : ""}</div>
    </div></div>`;
    app.innerHTML = `<div class="form-shell">
      <button class="secondary-button back-button" id="cancelForm">${icone("arrow-left",15)} Voltar</button>
      <div class="form-top"><span class="category-icon">${icone(c.icone,21)}</span><div><h2>${indice !== null ? "Editar projeto" : "Novo projeto"}</h2><p class="section-intro">${c.nome} · ${indice !== null ? "Atualize as informações salvas" : "Preencha os dados do planejamento"}</p></div></div>
      <form id="cadastro">
        ${camposHtml}
        <div class="form-actions"><button class="primary-button" type="submit">${icone("save",15)} Salvar ${indice !== null ? "alterações" : "projeto"}</button>
          <button class="secondary-button" type="button" id="cancelFormBottom">Cancelar</button></div>
      </form></div>`;
    if (cat === "obras") {
      document.getElementById("addMaterial").onclick = () => adicionarLinhaMaterial();
      atualizarRemocoes();
    }
    const voltar = () => {
      if (indice !== null) detalhes(indice);
      else renderCategoria(cat, categoriaOrigem);
    };
    document.getElementById("cancelForm").onclick = voltar;
    document.getElementById("cancelFormBottom").onclick = voltar;
    document.getElementById("cadastro").onsubmit = async e => {
      e.preventDefault();
      const form = e.currentTarget;
      const dados = Object.fromEntries(new FormData(form));
      const arquivoImagem = document.getElementById("f_imagemProduto")?.files?.[0];
      if (arquivoImagem && arquivoImagem.size > 12*1024*1024) { alert("A imagem deve ter até 12 MB."); return; }
      let novo;
      if (cat === "obras") {
        const materiaisLista = [...form.querySelectorAll(".material-row")].map(row => ({
          nome: row.querySelector('[name="materialNome"]').value.trim(),
          unidade: row.querySelector('[name="materialUnidade"]').value.trim(),
          quantidadePrevista: numero(row.querySelector('[name="quantidadePrevista"]').value),
          precoPrevisto: numero(row.querySelector('[name="precoPrevisto"]').value),
          quantidadeComprada: numero(row.querySelector('[name="quantidadeComprada"]').value),
          precoPago: numero(row.querySelector('[name="precoPago"]').value)
        })).filter(m => m.nome);
        novo = {
          ...dados, materiaisLista,
          valorMaoObraPrevisto: numero(dados.valorMaoObraPrevisto),
          valorMaoObraPago: numero(dados.valorMaoObraPago),
          valorPrevistoLegado: numero(r.valorPrevistoLegado),
          valorPagoLegado: numero(r.valorPagoLegado)
        };
      } else {
        novo = { ...dados, valorPrevisto: numero(dados.valor), valorPago: numero(dados.valorPago) };
        delete novo.valor;
      }
      novo.categoria = cat;
      novo.status = r.status || "Pendente";
      novo.prioridade = dados.prioridade || r.prioridade || "Média";
      novo.lembreteData = dados.lembreteData || "";
      novo.linkProduto = cat === "obras" ? "" : (urlSegura(dados.linkProduto || "") || "");
      if (arquivoImagem) { try { novo.imagemProduto = await dataImagem(arquivoImagem); } catch { alert("Não foi possível processar a imagem."); return; } }
      else if (document.getElementById("removerImagem")?.checked) novo.imagemProduto = "";
      else novo.imagemProduto = r.imagemProduto || "";
      delete novo.prioridade; delete novo.lembreteData; delete novo.linkProduto;
      novo.prioridade = dados.prioridade || r.prioridade || "Média";
      novo.lembreteData = dados.lembreteData || "";
      novo.linkProduto = cat === "obras" ? "" : (urlSegura(dados.linkProduto || "") || "");
      const agora = new Date().toISOString();

      if (indice !== null) {
        const anterior = registros[indice];
        const mudancas = resumoMudancas(anterior, novo);
        const atualizado = {
          ...anterior, ...novo,
          id: anterior.id,
          criadoEm: anterior.criadoEm || agora,
          atualizadoEm: agora,
          planejamentoInicial: anterior.planejamentoInicial || {
            data: anterior.criadoEm || agora,
            previsto: previsto(anterior),
            dados: snapshot(anterior)
          },
          historico: [...(anterior.historico || [])]
        };
        if (mudancas.length || anterior.status !== novo.status) {
          const descricao = mudancas.length ? "Campos atualizados: " + mudancas.join(", ") + "." : "Status atualizado.";
          registrarHistorico(atualizado, "Projeto atualizado", descricao);
        }
        registros[indice] = atualizado;
        salvar();
        detalhes(indice);
      } else {
        novo.id = gerarId();
        novo.criadoEm = agora;
        novo.dataInclusao = hoje();
        novo.atualizadoEm = agora;
        novo.status = "Pendente";
        novo.planejamentoInicial = {
          data: agora,
          previsto: cat === "obras" ? (
            (novo.materiaisLista || []).reduce((s,m) => s + m.quantidadePrevista*m.precoPrevisto,0) +
            numero(novo.valorMaoObraPrevisto) + numero(novo.valorPrevistoLegado)
          ) : numero(novo.valorPrevisto),
          dados: snapshot(novo)
        };
        novo.historico = [{
          data: agora, titulo: "Projeto criado",
          descricao: "Planejamento inicial cadastrado.",
          previsto: cat === "obras" ? (
            (novo.materiaisLista || []).reduce((s,m) => s + m.quantidadePrevista*m.precoPrevisto,0) +
            numero(novo.valorMaoObraPrevisto) + numero(novo.valorPrevistoLegado)
          ) : numero(novo.valorPrevisto),
          realizado: cat === "obras" ? (
            (novo.materiaisLista || []).reduce((s,m) => s + m.quantidadeComprada*m.precoPago,0) +
            numero(novo.valorMaoObraPago) + numero(novo.valorPagoLegado)
          ) : numero(novo.valorPago)
        }];
        registros.push(novo);
        salvar();
        detalhes(registros.length - 1);
      }
    };
    atualizarIcones();
  }
  function linhaMaterial(m = {}) {
    return `<div class="material-row">
      <div class="material-row-head"><strong>Material</strong><button type="button" class="danger-button remove-material">${icone("trash-2",13)} Remover</button></div>
      <div class="material-grid">
        <div class="field full"><label>Nome do material</label><input name="materialNome" required placeholder="Ex.: Cimento, tijolos, areia" value="${escapar(m.nome || "")}"></div>
        <div class="field"><label>Unidade</label><input name="materialUnidade" placeholder="Saco, unidade, metro..." value="${escapar(m.unidade || "")}"></div>
        <div class="field"><label>Quantidade prevista</label><input name="quantidadePrevista" type="number" min="0" step="0.01" value="${m.quantidadePrevista ?? ""}"></div>
        <div class="field"><label>Preço unitário previsto (R$)</label><input name="precoPrevisto" type="number" min="0" step="0.01" value="${m.precoPrevisto ?? ""}"></div>
        <div class="field"><label>Quantidade comprada</label><input name="quantidadeComprada" type="number" min="0" step="0.01" value="${m.quantidadeComprada ?? ""}"></div>
        <div class="field"><label>Preço unitário pago (R$)</label><input name="precoPago" type="number" min="0" step="0.01" value="${m.precoPago ?? ""}"></div>
      </div></div>`;
  }
  function adicionarLinhaMaterial() {
    const lista = document.getElementById("listaMateriais");
    lista.insertAdjacentHTML("beforeend", linhaMaterial());
    atualizarRemocoes(); atualizarIcones();
  }
  function atualizarRemocoes() {
    document.querySelectorAll(".remove-material").forEach(btn => {
      btn.onclick = () => btn.closest(".material-row").remove();
    });
  }
  function detalhes(i) {
    const r = registros[i];
    if (!r) return;
    registroSelecionado = r.id;
    const c = categorias[r.categoria] || { nome: "Projeto", icone: "folder" };
    const ehObra = r.categoria === "obras";
    const inicial = r.planejamentoInicial || { previsto: previsto(r), data: r.criadoEm };
    const campos = ehObra ? [
      ["Responsável",r.responsavel],["Previsão de conclusão",formatarData(r.dataConclusao)]
    ] : Object.entries(r).filter(([k,v]) =>
      !["id","categoria","status","valorPrevisto","valorPago","historico","planejamentoInicial","materiaisLista","criadoEm","atualizadoEm","valor","valorPrevistoLegado","valorPagoLegado","valorMaoObraPrevisto","valorMaoObraPago","imagemProduto","linkProduto","prioridade","lembreteData","concluidoEm","dataInclusao","dataRealizacao"].includes(k) &&
      v !== "" && v !== null && v !== undefined
    ).map(([k,v]) => [rotuloCampo(k), k.toLowerCase().includes("data") ? formatarData(v) : v]);
    app.innerHTML = `<button class="secondary-button back-button" id="backDetails">${icone("arrow-left",15)} Voltar aos projetos</button>
      <div class="detail-heading"><div><span class="status-pill ${statusClasse(r.status)}">${escapar(r.status)}</span>
        <h2 class="detail-title">${escapar(r.nome || "Sem nome")}</h2><p class="section-intro">${c.nome}</p></div>
        <button class="primary-button" id="editRecord">${icone("pencil",15)} Editar</button></div>
      ${r.descricao ? `<p class="detail-description">${escapar(r.descricao)}</p>` : ""}
      <div class="detail-grid">
        <div class="detail-box"><span>${r.status === "Concluído" ? "Valor efetivamente gasto" : "Valor previsto"}</span><strong>${dinheiro(r.status === "Concluído" ? realizado(r) : previsto(r))}</strong></div>
        <div class="detail-box"><span>Data de inclusão</span><strong>${formatarData(r.dataInclusao || (r.criadoEm||"").slice(0,10)) || "—"}</strong></div>
        ${r.status === "Concluído" ? `<div class="detail-box"><span>Concluído em</span><strong>${formatarData((r.concluidoEm||"").slice(0,10)) || "—"}</strong></div>` : ""}
        <div class="detail-box"><span>Prioridade</span><strong>${escapar(r.prioridade || "Média")}</strong></div>
        ${r.lembreteData ? `<div class="detail-box"><span>Data desejada</span><strong>${formatarData(r.lembreteData)}</strong></div>` : ""}
      </div>
      ${r.imagemProduto ? `<div class="detail-section"><img class="detail-image" src="${r.imagemProduto}" alt="Imagem de ${escapar(r.nome)}"></div>` : ""}
      ${r.linkProduto && urlSegura(r.linkProduto) ? `<div class="detail-section"><a class="secondary-button" href="${escapar(urlSegura(r.linkProduto))}" target="_blank" rel="noopener noreferrer">${icone("external-link",14)} Abrir link de referência</a></div>` : ""}
      ${dataVencida(r) ? `<p class="overdue overdue-banner">${icone("alert-circle",14)} A data desejada já passou.</p>` : ""}
      ${ehObra ? renderDetalhesObra(r) : ""}
      ${campos.length ? `<div class="detail-section"><h3>Informações do projeto</h3><div class="detail-grid">${campos.map(([k,v]) => `<div class="detail-box"><span>${escapar(k)}</span><strong>${escapar(v)}</strong></div>`).join("")}</div></div>` : ""}
      <details class="detail-section history-disclosure"><summary>Histórico de alterações</summary>${renderHistorico(r)}</details>
      <div class="form-actions">
        <button class="primary-button" id="editRecordBottom">${icone("pencil",15)} Editar informações</button>
        <button class="secondary-button" id="toggleDone">${icone("check-circle",15)} ${r.status === "Concluído" ? "Reabrir projeto" : "Marcar como concluído"}</button>
        <button class="danger-button" id="deleteRecord">${icone("trash-2",15)} Excluir</button>
      </div>`;
    document.getElementById("backDetails").onclick = () => renderizarView();
    document.getElementById("editRecord").onclick = () => formulario(r.categoria, i);
    document.getElementById("editRecordBottom").onclick = () => formulario(r.categoria, i);
    document.getElementById("toggleDone").onclick = () => {
      if (r.status === "Concluído") { r.status="Pendente"; r.atualizadoEm=new Date().toISOString(); registrarHistorico(r,"Projeto reaberto","O projeto voltou para a lista de pendentes."); salvar(); detalhes(i); }
      else { concluirRegistro(i); }
    };
    document.getElementById("deleteRecord").onclick = () => excluirRegistro(i);
    atualizarIcones();
  }
  function concluirRegistro(i) {
    const r=registros[i]; if(!r)return;
    r.status="Concluído"; r.concluidoEm=new Date().toISOString(); r.dataRealizacao=hoje(); r.atualizadoEm=r.concluidoEm;
    registrarHistorico(r,"Projeto concluído",`Concluído em ${formatarData(r.dataRealizacao)}.`);
    salvar(); if(registroSelecionado===r.id) detalhes(i); else renderizarView();
  }
  function excluirRegistro(i) {
    if(!registros[i])return;
    if(!confirm("Deseja excluir este projeto? Esta ação não poderá ser desfeita sem um backup."))return;
    registros.splice(i,1); salvar(); renderizarView();
  }
  function renderDetalhesObra(r) {
    const materiais = r.materiaisLista || [];
    return `<div class="detail-section"><h3>Materiais e compras</h3>
      ${materiais.length ? materiais.map(m => {
        const prev = numero(m.quantidadePrevista)*numero(m.precoPrevisto);
        const pago = numero(m.quantidadeComprada)*numero(m.precoPago);
        return `<article class="material-detail"><h4>${escapar(m.nome)}</h4>
          <p>Planejado: ${numero(m.quantidadePrevista)} ${escapar(m.unidade)} × ${dinheiro(m.precoPrevisto)} = <strong>${dinheiro(prev)}</strong></p>
          <p>Comprado: ${numero(m.quantidadeComprada)} ${escapar(m.unidade)} × ${dinheiro(m.precoPago)} = <strong>${dinheiro(pago)}</strong></p>
        </article>`;
      }).join("") : `<p class="section-intro">Nenhum material cadastrado.</p>`}
      <div class="detail-grid">
        <div class="detail-box"><span>Materiais previstos</span><strong>${dinheiro(totalMateriaisPrevistos(r))}</strong></div>
        <div class="detail-box"><span>Materiais pagos</span><strong>${dinheiro(totalMateriaisPagos(r))}</strong></div>
        <div class="detail-box"><span>Mão de obra prevista</span><strong>${dinheiro(r.valorMaoObraPrevisto)}</strong></div>
        <div class="detail-box"><span>Mão de obra paga</span><strong>${dinheiro(r.valorMaoObraPago)}</strong></div>
      </div></div>`;
  }
  function renderHistorico(r) {
    const itens = r.historico || [];
    if (!itens.length) return estadoVazio("history", "Sem alterações registradas", "As próximas edições aparecerão aqui com data e descrição.");
    return `<div class="history-list">${itens.map(h => `<article class="history-item">
      <strong>${escapar(h.titulo || "Atualização")}</strong><time>${dataHora(h.data)}</time>
      <p>${escapar(h.descricao || "Informações atualizadas.")}</p>
    </article>`).join("")}</div>`;
  }
  function formatarData(valor) {
    if (!valor) return "";
    const partes = String(valor).split("-");
    return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : valor;
  }
  function rotuloCampo(k) {
    const mapa = {
      nome:"Nome", modelo:"Modelo", cor:"Cor", ano:"Ano", secao:"Ambiente ou seção",
      loja:"Onde comprar", dataCompra:"Data prevista da aquisição", dataRealizacao:"Data realizada",
      local:"Local", duracao:"Duração", dataConclusao:"Data de conclusão",
      dataInclusao:"Data de inclusão", descricao:"Descrição", responsavel:"Responsável"
    };
    return mapa[k] || k;
  }

  document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", e => {
      e.preventDefault();
      irPara(link.dataset.view);
    });
  });
  document.querySelector(".brand").addEventListener("click", e => {
    e.preventDefault(); irPara("overview");
  });
  document.getElementById("quickAdd").onclick = () => {
    irPara("projects");
    escolherCategoriaNovo();
  };

  const searchInput=document.getElementById("globalSearch");
  if(searchInput) searchInput.addEventListener("input",()=>{
    const q=searchInput.value.trim().toLocaleLowerCase("pt-BR");
    const box=document.getElementById("searchResults"); if(!box)return;
    if(!q){box.innerHTML="";return;}
    const achados=registros.filter(r=>[r.nome,r.descricao,r.responsavel,r.loja,r.secao,...(r.materiaisLista||[]).map(m=>m.nome)].some(v=>String(v||"").toLocaleLowerCase("pt-BR").includes(q)));
    box.innerHTML=achados.length?`<div class="search-results">${achados.slice(0,12).map(r=>`<button class="search-result" data-search-id="${escapar(r.id)}"><strong>${escapar(r.nome||"Sem nome")}</strong><span>${escapar(categorias[r.categoria]?.nome||"")} · ${escapar(r.status||"Pendente")}</span></button>`).join("")}</div>`:`<p class="search-empty">Nenhum resultado encontrado.</p>`;
    box.querySelectorAll("[data-search-id]").forEach(b=>b.onclick=()=>{const i=registros.findIndex(r=>r.id===b.dataset.searchId);if(i>=0){irPara("projects");detalhes(i);}});
  });
  document.getElementById("exportBackup")?.addEventListener("click",()=>{
    const blob=new Blob([JSON.stringify({app:"My Space",versao:1,exportadoEm:new Date().toISOString(),registros},null,2)],{type:"application/json"});
    const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=`my-space-backup-${hoje()}.json`;a.click();URL.revokeObjectURL(a.href);
  });
  document.getElementById("importBackup")?.addEventListener("change",async e=>{
    const file=e.target.files?.[0];if(!file)return;
    try{const data=JSON.parse(await file.text());const lista=Array.isArray(data)?data:data.registros;
      if(!Array.isArray(lista)||!lista.every(r=>r&&typeof r==="object"&&r.categoria&&categorias[r.categoria]))throw new Error("Formato inválido");
      if(!confirm(`Restaurar ${lista.length} projetos? Os dados atuais serão substituídos. Faça um backup antes, se necessário.`))return;
      registros=lista.map(r=>({...r,id:r.id||gerarId(),status:r.status||"Pendente",historico:r.historico||[]}));salvar();renderizarView();alert("Backup restaurado.");
    }catch(err){alert("Não foi possível restaurar: arquivo inválido ou incompatível.");}finally{e.target.value="";}
  });
  iniciar();
});