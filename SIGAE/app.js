/**
 * ============================================================================
 * SIGAE WEB - CONTROLADOR DE NEGÓCIOS E NAVEGAÇÃO LATERAL (ZERO BIBLIOTECAS)
 * ============================================================================
 */

const NIVEIS_RISCO = {
    1: { nome: "1 - Emergência", curto: "Emergência", classe: "badge-risco-1" },
    2: { nome: "2 - Muito urgente", curto: "Muito urgente", classe: "badge-risco-2" },
    3: { nome: "3 - Urgente", curto: "Urgente", classe: "badge-risco-3" },
    4: { nome: "4 - Pouco urgente", curto: "Pouco urgente", classe: "badge-risco-4" },
    5: { nome: "5 - Não urgente", curto: "Não urgente", classe: "badge-risco-5" }
};

const INFO_PAGINAS = {
    visao: {
        titulo: "Visão Geral",
        subtitulo: "Resumo operacional da unidade, fila de espera e atendimentos ativos."
    },
    cadastro: {
        titulo: "Novo Cadastro",
        subtitulo: "Admissão de pacientes com registro opcional de horário de chegada."
    },
    triagem: {
        titulo: "Classificação de Risco",
        subtitulo: "Gerencie a fila prioritária e atualize a gravidade dos pacientes aguardando."
    },
    medicos: {
        titulo: "Médicos Clínicos",
        subtitulo: "Cadastro, disponibilidade operacional e distribuição por menor carga de trabalho."
    },
    atendimentos: {
        titulo: "Atendimentos em Andamento",
        subtitulo: "Acompanhe as consultas simultâneas, conclua atendimentos ou desfaça chamadas."
    },
    historico: {
        titulo: "Histórico e Consultas",
        subtitulo: "Pacientes já atendidos, ordem cronológica de chegada e consulta por identificador."
    }
};

class SIGAEController {
    constructor() {
        this.reiniciar();
    }

    reiniciar() {
        this.hashPacientes = new TabelaHash(53);
        this.hashMedicos = new TabelaHash(29);
        this.avlPrioridade = new ArvoreAVLPacientes();
        this.arvoreChegada = new ArvoreRubroNegraChegada();
        this.avlMedicos = new ArvoreAVLMedicos();

        this.seqPacienteId = 100;
        this.seqMedicoId = 10;
        this.relogioLogico = 0;
        this.atendimentosAtivos = [];
    }

    _converterHoraParaOrdem(horaStr) {
        const partes = horaStr.split(":").map(Number);
        const h = partes[0] || 0;
        const m = partes[1] || 0;
        const s = partes[2] || 0;
        return h * 3600 + m * 60 + s;
    }

    // --- GESTÃO DE MÉDICOS ---
    cadastrarMedico(nome, crm, statusInicial = "Disponível", idCustomizado = null) {
        if (!nome.trim() || !crm.trim()) throw new Error("Nome e registro profissional são obrigatórios.");
        
        const id = idCustomizado !== null ? idCustomizado : ++this.seqMedicoId;
        if (id > this.seqMedicoId) this.seqMedicoId = id;

        const medico = {
            id,
            nome: nome.trim(),
            crm: crm.trim().toUpperCase(),
            status: statusInicial,
            concluidas: 0,
            ultimaAtribuicaoOrdem: 0,
            ultimaAtribuicaoTexto: "Nunca atendeu"
        };

        this.hashMedicos.inserir(id, medico);
        if (statusInicial === "Disponível") {
            this.avlMedicos.inserir(medico);
        }

        return medico;
    }

    alterarDisponibilidadeMedico(medicoId, novoStatus) {
        const medico = this.hashMedicos.buscar(Number(medicoId));
        if (!medico) throw new Error("Médico não encontrado.");
        if (medico.status === "Em atendimento") {
            throw new Error(`Dr(a). ${medico.nome} está em atendimento ativo. Conclua ou cancele a consulta antes de alterar.`);
        }
        if (medico.status === novoStatus) return;

        if (medico.status === "Disponível") {
            this.avlMedicos.remover(medico);
        }

        medico.status = novoStatus;

        if (novoStatus === "Disponível") {
            this.avlMedicos.inserir(medico);
        }
    }

    // --- GESTÃO DE PACIENTES E TRIAGEM ---
    cadastrarPaciente(nome, risco, horaInformada = "", idCustomizado = null) {
        if (!nome.trim()) throw new Error("Nome do paciente é obrigatório.");
        const nivel = Number(risco);
        if (nivel < 1 || nivel > 5) throw new Error("Classificação de risco inválida (1 a 5).");

        const id = idCustomizado !== null ? idCustomizado : ++this.seqPacienteId;
        if (id > this.seqPacienteId) this.seqPacienteId = id;

        let chegadaHora = "";
        let chegadaOrdem = 0;

        if (horaInformada && horaInformada.trim() !== "") {
            chegadaHora = horaInformada.length === 5 ? `${horaInformada}:00` : horaInformada;
            chegadaOrdem = this._converterHoraParaOrdem(chegadaHora);
        } else {
            const agora = new Date();
            chegadaHora = agora.toLocaleTimeString("pt-BR");
            chegadaOrdem = agora.getHours() * 3600 + agora.getMinutes() * 60 + agora.getSeconds();
        }

        const paciente = {
            id,
            nome: nome.trim(),
            risco: nivel,
            chegadaOrdem,
            chegadaHora,
            situacao: "Aguardando",
            medicoId: null,
            inicioAtendimento: null,
            fimAtendimento: null
        };

        this.hashPacientes.inserir(id, paciente);
        this.arvoreChegada.inserir(paciente);
        this.avlPrioridade.inserir(paciente);

        return paciente;
    }

    reclassificarPaciente(pacienteId, novoRisco) {
        const paciente = this.hashPacientes.buscar(Number(pacienteId));
        if (!paciente) throw new Error("Paciente não encontrado.");
        if (paciente.situacao !== "Aguardando") {
            throw new Error("Apenas pacientes 'Aguardando' podem ser reclassificados.");
        }
        const nivel = Number(novoRisco);
        if (nivel < 1 || nivel > 5) throw new Error("Nível de risco inválido.");

        this.avlPrioridade.remover(paciente);
        paciente.risco = nivel;
        this.avlPrioridade.inserir(paciente);
    }

    cancelarPacienteNaFila(pacienteId) {
        const paciente = this.hashPacientes.buscar(Number(pacienteId));
        if (!paciente) throw new Error("Paciente não encontrado.");
        if (paciente.situacao !== "Aguardando") {
            throw new Error("O paciente não está aguardando na fila.");
        }

        this.avlPrioridade.remover(paciente);
        paciente.situacao = "Cancelado";
    }

    // --- PRÉ-VISUALIZAÇÃO E CHAMADA PRIORITÁRIA ---
    preverProximaChamada() {
        const paciente = this.avlPrioridade.buscarMaisPrioritario();
        if (!paciente) {
            throw new Error("Não há pacientes aguardando na fila.");
        }

        const medico = this.avlMedicos.buscarMaisApto();
        if (!medico) {
            throw new Error("Nenhum médico disponível no momento! O paciente permanece na fila.");
        }

        return { paciente, medico };
    }

    chamarProximoPaciente() {
        const { medico: medicoApto } = this.preverProximaChamada();
        const paciente = this.avlPrioridade.extrairMaisPrioritario();
        this.avlMedicos.remover(medicoApto);

        const ordemAtual = ++this.relogioLogico;
        const horaAtual = new Date().toLocaleTimeString("pt-BR");

        const ultimaAtribuicaoAnterior = {
            ordem: medicoApto.ultimaAtribuicaoOrdem,
            texto: medicoApto.ultimaAtribuicaoTexto
        };

        medicoApto.status = "Em atendimento";
        medicoApto.ultimaAtribuicaoOrdem = ordemAtual;
        medicoApto.ultimaAtribuicaoTexto = `${horaAtual} (Seq #${ordemAtual})`;

        paciente.situacao = "Em atendimento";
        paciente.medicoId = medicoApto.id;
        paciente.inicioAtendimento = horaAtual;

        this.atendimentosAtivos.push({
            paciente,
            medico: medicoApto,
            inicio: horaAtual,
            ultimaAtribuicaoAnterior
        });

        return { paciente, medico: medicoApto };
    }

    finalizarAtendimento(pacienteId, acao) {
        const idx = this.atendimentosAtivos.findIndex(a => a.paciente.id === Number(pacienteId));
        if (idx === -1) throw new Error("Atendimento ativo não encontrado.");

        const registro = this.atendimentosAtivos.splice(idx, 1)[0];
        const { paciente, medico, ultimaAtribuicaoAnterior } = registro;

        if (acao === "concluir") {
            paciente.situacao = "Concluído";
            paciente.fimAtendimento = new Date().toLocaleTimeString("pt-BR");
            medico.concluidas += 1;
            medico.status = "Disponível";
            this.avlMedicos.inserir(medico);
        } else if (acao === "cancelar") {
            paciente.situacao = "Cancelado";
            medico.status = "Disponível";
            medico.ultimaAtribuicaoOrdem = ultimaAtribuicaoAnterior.ordem;
            medico.ultimaAtribuicaoTexto = ultimaAtribuicaoAnterior.texto;
            this.avlMedicos.inserir(medico);
        } else if (acao === "desfazer") {
            paciente.situacao = "Aguardando";
            paciente.medicoId = null;
            paciente.inicioAtendimento = null;
            paciente.fimAtendimento = null;
            medico.status = "Disponível";
            medico.ultimaAtribuicaoOrdem = ultimaAtribuicaoAnterior.ordem;
            medico.ultimaAtribuicaoTexto = ultimaAtribuicaoAnterior.texto;

            this.avlPrioridade.inserir(paciente);
            this.avlMedicos.inserir(medico);
        }
    }
}

// ============================================================================
// CONTROLE DE NAVEGAÇÃO LATERAL, MODAL DE CONFIRMAÇÃO E RENDERIZAÇÃO
// ============================================================================
const sigae = new SIGAEController();
let paginaAtual = "visao";
let subAbaHistorico = "concluidos";

function navegarPara(pagina) {
    paginaAtual = pagina;

    document.querySelectorAll(".nav-item").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.page === pagina);
    });

    document.querySelectorAll(".page-section").forEach(sec => {
        sec.style.display = sec.id === `sec-${pagina}` ? "flex" : "none";
    });

    const info = INFO_PAGINAS[pagina];
    document.getElementById("page-title").textContent = info.titulo;
    document.getElementById("page-subtitle").textContent = info.subtitulo;
}

function alternarSubAbaHistorico(aba) {
    subAbaHistorico = aba;
    document.getElementById("subtab-concluidos").classList.toggle("active", aba === "concluidos");
    document.getElementById("subtab-geral").classList.toggle("active", aba === "geral");

    document.getElementById("box-hist-concluidos").style.display = aba === "concluidos" ? "block" : "none";
    document.getElementById("box-hist-geral").style.display = aba === "geral" ? "block" : "none";
}

function selecionarParaReclassificar(pacienteId) {
    const p = sigae.hashPacientes.buscar(Number(pacienteId));
    if (!p) return;
    document.getElementById("reclass-paciente-id").value = p.id;
    document.getElementById("reclass-novo-risco").value = String(p.risco);
}

function mostrarNotificacao(texto, tipo = "info") {
    const box = document.getElementById("notificacao");
    box.className = `toast toast-${tipo}`;
    box.textContent = texto;
    box.style.display = "block";
    setTimeout(() => {
        box.style.display = "none";
    }, 3500);
}

// --- MODAL DE CONFIRMAÇÃO DE CHAMADA ---
function abrirModalChamada() {
    try {
        const { paciente, medico } = sigae.preverProximaChamada();
        const nomeMedico = medico.nome.startsWith("Dr") ? medico.nome : `Dr(a). ${medico.nome}`;

        document.getElementById("modal-chamada-texto").textContent =
            `Deseja chamar ${paciente.nome} para atendimento com ${nomeMedico}? A chamada retirará o paciente da fila de espera e colocará o médico como ocupado.`;

        document.getElementById("modal-chamada-paciente").textContent = `#${paciente.id} - ${paciente.nome}`;
        document.getElementById("modal-chamada-prioridade").textContent = NIVEIS_RISCO[paciente.risco].curto;
        document.getElementById("modal-chamada-medico").textContent = nomeMedico;
        document.getElementById("modal-chamada-concluidas").textContent = medico.concluidas;

        document.getElementById("modal-chamada").style.display = "flex";
    } catch (err) {
        mostrarNotificacao(err.message, "erro");
    }
}

function fecharModalChamada() {
    document.getElementById("modal-chamada").style.display = "none";
}

function confirmarChamadaPaciente() {
    fecharModalChamada();
    try {
        const res = sigae.chamarProximoPaciente();
        atualizarTela();
        mostrarNotificacao(`Chamado: ${res.paciente.nome} → Dr(a). ${res.medico.nome}`, "sucesso");
    } catch (err) {
        mostrarNotificacao(err.message, "erro");
    }
}

function atualizarTela() {
    const todosPacientes = sigae.hashPacientes.listarTodos();
    const todosMedicos = sigae.hashMedicos.listarTodos();
    const aguardando = todosPacientes.filter(p => p.situacao === "Aguardando");
    const concluidos = todosPacientes.filter(p => p.situacao === "Concluído");

    // 1. KPIs e Contadores do Menu Lateral
    document.getElementById("kpi-aguardando").textContent = aguardando.length;
    document.getElementById("kpi-atendimento").textContent = sigae.atendimentosAtivos.length;
    document.getElementById("kpi-concluidos").textContent = concluidos.length;
    document.getElementById("kpi-cancelados").textContent = todosPacientes.filter(p => p.situacao === "Cancelado").length;

    document.getElementById("nav-count-triagem").textContent = aguardando.length;
    document.getElementById("nav-count-atendimentos").textContent = sigae.atendimentosAtivos.length;
    document.getElementById("nav-count-historico").textContent = concluidos.length;
    document.getElementById("count-sub-concluidos").textContent = concluidos.length;

    const medDisp = todosMedicos.filter(m => m.status === "Disponível").length;
    const medOcup = todosMedicos.filter(m => m.status === "Em atendimento").length;
    document.getElementById("kpi-medicos").textContent = `${medDisp} Disp. / ${medOcup} Ocup.`;

    // 2. Fila de Prioridade
    const filaOrdenada = sigae.avlPrioridade.listarOrdenado();
    const tbodyFila = document.getElementById("tabela-fila");
    const tbodyFilaResumo = document.getElementById("tabela-fila-resumo");

    if (filaOrdenada.length === 0) {
        tbodyFila.innerHTML = `<tr><td colspan="5" class="empty-msg">Nenhum paciente aguardando na fila.</td></tr>`;
        tbodyFilaResumo.innerHTML = `<tr><td colspan="4" class="empty-msg">Nenhum paciente aguardando na fila.</td></tr>`;
    } else {
        tbodyFila.innerHTML = filaOrdenada.map((p, idx) => `
            <tr>
                <td><strong>${idx + 1}º</strong> <span class="muted">#${p.id}</span></td>
                <td><strong>${p.nome}</strong></td>
                <td><span class="badge ${NIVEIS_RISCO[p.risco].classe}">${NIVEIS_RISCO[p.risco].nome}</span></td>
                <td><strong>${p.chegadaHora}</strong></td>
                <td>
                    <div class="row-actions">
                        <button onclick="selecionarParaReclassificar(${p.id})" class="btn btn-soft btn-sm">Selecionar</button>
                        <button onclick="acaoCancelarFila(${p.id})" class="btn-link-danger">Cancelar</button>
                    </div>
                </td>
            </tr>
        `).join("");

        tbodyFilaResumo.innerHTML = filaOrdenada.slice(0, 5).map((p, idx) => `
            <tr>
                <td><strong>${idx + 1}º</strong> <span class="muted">#${p.id}</span></td>
                <td><strong>${p.nome}</strong></td>
                <td><span class="badge ${NIVEIS_RISCO[p.risco].classe}">${NIVEIS_RISCO[p.risco].nome}</span></td>
                <td><strong>${p.chegadaHora}</strong></td>
            </tr>
        `).join("");
    }

    const selectReclass = document.getElementById("reclass-paciente-id");
    const valorAnterior = selectReclass.value;
    selectReclass.innerHTML = filaOrdenada.length === 0
        ? `<option value="">Nenhum paciente aguardando</option>`
        : filaOrdenada.map(p => `<option value="${p.id}">#${p.id} — ${p.nome} (Risco ${p.risco} • ${p.chegadaHora})</option>`).join("");
    if (valorAnterior && filaOrdenada.some(p => String(p.id) === valorAnterior)) {
        selectReclass.value = valorAnterior;
    }

    // 3. Atendimentos Simultâneos
    const htmlAtivos = sigae.atendimentosAtivos.length === 0
        ? `<p class="empty-msg">Nenhuma consulta em andamento no momento.</p>`
        : sigae.atendimentosAtivos.map(a => `
            <div class="active-card">
                <div>
                    <div class="active-title">
                        <span>Paciente #${a.paciente.id} — ${a.paciente.nome}</span>
                        <span class="badge ${NIVEIS_RISCO[a.paciente.risco].classe}">${NIVEIS_RISCO[a.paciente.risco].nome}</span>
                    </div>
                    <div class="active-meta">
                        Médico: <strong>Dr(a). ${a.medico.nome}</strong> (#${a.medico.id}) • Chegada: ${a.paciente.chegadaHora} • Início consulta: ${a.inicio}
                    </div>
                </div>
                <div class="row-actions">
                    <button onclick="acaoFinalizar(${a.paciente.id}, 'concluir')" class="btn btn-emerald btn-sm">Concluir</button>
                    <button onclick="acaoFinalizar(${a.paciente.id}, 'desfazer')" class="btn btn-amber btn-sm">Desfazer</button>
                    <button onclick="acaoFinalizar(${a.paciente.id}, 'cancelar')" class="btn btn-rose btn-sm">Cancelar</button>
                </div>
            </div>
        `).join("");

    document.getElementById("lista-atendimentos").innerHTML = htmlAtivos;
    document.getElementById("lista-atendimentos-resumo").innerHTML = htmlAtivos;

    // 4. Médicos
    const medicosOrdenados = [...todosMedicos].sort((a, b) => a.id - b.id);
    const proximoMedico = sigae.avlMedicos.buscarMaisApto();
    const tbodyMedicos = document.getElementById("tabela-medicos");
    tbodyMedicos.innerHTML = medicosOrdenados.length === 0
        ? `<tr><td colspan="6" class="empty-msg">Nenhum médico cadastrado.</td></tr>`
        : medicosOrdenados.map(m => {
            const isProximo = proximoMedico && proximoMedico.id === m.id;
            const proximoStatus = m.status === "Disponível" ? "Indisponível" : "Disponível";
            const badgeStatus = m.status === "Disponível"
                ? "status-disp"
                : (m.status === "Em atendimento" ? "status-ocup" : "status-indisp");

            const controleHtml = m.status !== "Em atendimento"
                ? `<button onclick="acaoAlternarMedico(${m.id}, '${proximoStatus}')" class="btn-link">Tornar ${proximoStatus}</button>`
                : `<span class="text-amber">Em consulta</span>`;

            return `
                <tr class="${isProximo ? 'row-highlight' : ''}">
                    <td class="mono muted">#${m.id}</td>
                    <td>
                        <strong>${m.nome}</strong>
                        ${isProximo ? '<span class="tag-proximo">Próximo na escala</span>' : ''}
                    </td>
                    <td class="muted">${m.crm}</td>
                    <td><span class="badge ${badgeStatus}">${m.status}</span></td>
                    <td class="text-center"><strong>${m.concluidas}</strong></td>
                    <td class="muted">
                        <div>${m.ultimaAtribuicaoTexto}</div>
                        ${controleHtml}
                    </td>
                </tr>
            `;
        }).join("");

    // 5. Sub-aba 1: Pacientes Já Atendidos (Concluídos)
    const concluidosOrdenados = [...concluidos].sort((a, b) => b.id - a.id);
    const tbodyConcluidos = document.getElementById("tabela-concluidos");
    tbodyConcluidos.innerHTML = concluidosOrdenados.length === 0
        ? `<tr><td colspan="6" class="empty-msg">Nenhum paciente teve o atendimento concluído ainda.</td></tr>`
        : concluidosOrdenados.map(p => {
            const med = p.medicoId ? sigae.hashMedicos.buscar(p.medicoId) : null;
            return `
                <tr>
                    <td class="mono muted">#${p.id}</td>
                    <td><strong>${p.nome}</strong></td>
                    <td><span class="badge ${NIVEIS_RISCO[p.risco].classe}">${NIVEIS_RISCO[p.risco].nome}</span></td>
                    <td><strong>${med ? `Dr(a). ${med.nome}` : '—'}</strong> <span class="muted">${med ? `(${med.crm})` : ''}</span></td>
                    <td class="muted">${p.chegadaHora} → ${p.inicioAtendimento || '—'}</td>
                    <td><span class="badge status-disp">Concluído às ${p.fimAtendimento || '—'}</span></td>
                </tr>
            `;
        }).join("");

    // 6. Sub-aba 2: Histórico Cronológico Geral
    const cronologico = sigae.arvoreChegada.percursoEmOrdem();
    const tbodyHistorico = document.getElementById("tabela-historico");
    tbodyHistorico.innerHTML = cronologico.length === 0
        ? `<tr><td colspan="6" class="empty-msg">Nenhum registro no histórico.</td></tr>`
        : cronologico.map(p => {
            const med = p.medicoId ? sigae.hashMedicos.buscar(p.medicoId) : null;
            return `
                <tr>
                    <td class="mono muted">#${p.id}</td>
                    <td><strong>${p.chegadaHora}</strong></td>
                    <td><strong>${p.nome}</strong></td>
                    <td><span class="badge ${NIVEIS_RISCO[p.risco].classe}">${NIVEIS_RISCO[p.risco].nome}</span></td>
                    <td><strong>${p.situacao}</strong></td>
                    <td class="muted">${med ? `Dr(a). ${med.nome}` : '—'}</td>
                </tr>
            `;
        }).join("");

    // 7. Inspetor de Índices Internos
    const infoHash = sigae.hashPacientes.inspecionarBuckets();
    const divHash = document.getElementById("raio-x-hash");
    if (divHash) {
        divHash.innerHTML = `
            <div class="hash-stats">
                <span>Capacidade: <strong>${infoHash.capacidade}</strong></span>
                <span>Elementos: <strong>${infoHash.totalElementos}</strong></span>
                <span>Colisões: <strong class="text-amber">${infoHash.totalColisoes}</strong></span>
                <span>Fator de Carga: <strong>${infoHash.fatorCarga}</strong></span>
            </div>
            <div class="bucket-list">
                ${infoHash.ocupados.length === 0
                    ? `<span class="muted">Nenhum registro indexado no momento.</span>`
                    : infoHash.ocupados.map(b => `
                        <span class="bucket-chip ${b.colisao ? 'bucket-colisao' : ''}">
                            [${b.bucket}] → ${b.itens.join(" → ")}
                        </span>
                    `).join("")}
            </div>
        `;
    }
}

// --- EVENTOS DE FORMULÁRIOS E BOTÕES ---
document.getElementById("form-paciente").addEventListener("submit", (e) => {
    e.preventDefault();
    try {
        const nome = document.getElementById("pac-nome").value;
        const risco = document.getElementById("pac-risco").value;
        const horaChegada = document.getElementById("pac-hora").value;
        sigae.cadastrarPaciente(nome, risco, horaChegada);
        e.target.reset();
        atualizarTela();
        mostrarNotificacao("Paciente adicionado à fila!", "sucesso");
        navegarPara("triagem");
    } catch (err) {
        mostrarNotificacao(err.message, "erro");
    }
});

document.getElementById("form-reclassificar").addEventListener("submit", (e) => {
    e.preventDefault();
    try {
        const id = document.getElementById("reclass-paciente-id").value;
        const novoRisco = document.getElementById("reclass-novo-risco").value;
        if (!id) throw new Error("Selecione um paciente na fila.");
        sigae.reclassificarPaciente(id, novoRisco);
        atualizarTela();
        mostrarNotificacao("Classificação de risco atualizada!", "alerta");
    } catch (err) {
        mostrarNotificacao(err.message, "erro");
    }
});

document.getElementById("form-medico").addEventListener("submit", (e) => {
    e.preventDefault();
    try {
        const nome = document.getElementById("med-nome").value;
        const crm = document.getElementById("med-crm").value;
        const status = document.getElementById("med-status").value;
        sigae.cadastrarMedico(nome, crm, status);
        e.target.reset();
        atualizarTela();
        mostrarNotificacao("Médico cadastrado!", "sucesso");
    } catch (err) {
        mostrarNotificacao(err.message, "erro");
    }
});

function acaoCancelarFila(id) {
    if (!confirm(`Confirma o cancelamento do atendimento #${id}?`)) return;
    try {
        sigae.cancelarPacienteNaFila(id);
        atualizarTela();
        mostrarNotificacao("Atendimento cancelado.", "info");
    } catch (err) {
        mostrarNotificacao(err.message, "erro");
    }
}

function acaoFinalizar(pacienteId, acao) {
    const textos = {
        concluir: "Concluir esta consulta e incrementar o contador do médico?",
        cancelar: "Cancelar esta consulta? O contador do médico NÃO será incrementado.",
        desfazer: "Desfazer a chamada e devolver o paciente para a fila?"
    };
    if (!confirm(textos[acao])) return;
    try {
        sigae.finalizarAtendimento(pacienteId, acao);
        atualizarTela();
        if (acao === "concluir") {
            navegarPara("historico");
            alternarSubAbaHistorico("concluidos");
        }
        mostrarNotificacao("Atendimento atualizado com sucesso.", "sucesso");
    } catch (err) {
        mostrarNotificacao(err.message, "erro");
    }
}

function acaoAlternarMedico(id, novoStatus) {
    try {
        sigae.alterarDisponibilidadeMedico(id, novoStatus);
        atualizarTela();
    } catch (err) {
        mostrarNotificacao(err.message, "erro");
    }
}

function acaoLimparTudo() {
    if (!confirm("Deseja apagar todos os pacientes, médicos e atendimentos?")) return;
    sigae.reiniciar();
    atualizarTela();
    mostrarNotificacao("Sistema limpo!", "info");
}

function buscarPorIdUI() {
    const tipo = document.getElementById("busca-tipo").value;
    const id = Number(document.getElementById("busca-id").value);
    const resDiv = document.getElementById("resultado-busca");

    if (!id) {
        resDiv.innerHTML = `<span class="text-rose">Informe um ID válido.</span>`;
        return;
    }

    const tabela = tipo === "paciente" ? sigae.hashPacientes : sigae.hashMedicos;
    const bucket = tabela._hash(id);
    const item = tabela.buscar(id);

    if (!item) {
        resDiv.innerHTML = `<span class="text-rose">ID #${id} não encontrado (Índice [${bucket}]).</span>`;
        return;
    }

    let extraMedico = "";
    if (tipo === "medico") {
        const atendidos = sigae.hashPacientes.listarTodos().filter(p => p.medicoId === item.id);
        extraMedico = `\nAtendimentos vinculados: ${atendidos.length} (${atendidos.map(p => `#${p.id} ${p.nome} [${p.situacao}]`).join(", ") || "nenhum"})`;
    }

    resDiv.innerHTML = `
        <div class="hash-found">Registro localizado no índice [${bucket}]:</div>
        <pre class="code-box">${JSON.stringify(item, null, 2)}${extraMedico}</pre>
    `;
}

function executarBateriaTestes() {
    sigae.reiniciar();

    // 4 Médicos com carga inicial 0 para demonstrar todos os desempates e indisponibilidade
    const m1 = sigae.cadastrarMedico("Ana Silva", "CRM-RJ 1001");
    const m2 = sigae.cadastrarMedico("Bruno Costa", "CRM-RJ 1002");
    const m3 = sigae.cadastrarMedico("Carla Dias", "CRM-RJ 1003");
    const m4 = sigae.cadastrarMedico("Diego Moura", "CRM-RJ 1004");

    // Pacientes fora de ordem cronológica e com prioridades repetidas
    sigae.cadastrarPaciente("João Silva", 4, "09:15");      // ID 101 -> bucket 48
    sigae.cadastrarPaciente("Maria Oliveira", 3, "09:30");  // ID 102 -> bucket 49
    sigae.cadastrarPaciente("Pedro Santos", 3, "08:45");    // ID 103 -> bucket 50
    sigae.cadastrarPaciente("Lucas Pereira", 1, "09:20");   // ID 104 -> bucket 51

    // Caso adverso: ID 154 colide propositalmente com ID 101 no mesmo bucket (154 % 53 === 48)
    sigae.cadastrarPaciente("Fernanda Costa", 2, "09:10", 154);

    // Chamadas simultâneas, conclusão (incrementa m1) e desfazimento (não incrementa m2)
    const c1 = sigae.chamarProximoPaciente();
    const c2 = sigae.chamarProximoPaciente();

    sigae.finalizarAtendimento(c1.paciente.id, "concluir");
    sigae.finalizarAtendimento(c2.paciente.id, "desfazer");

    // Deixa m3 indisponível e reclassifica #101 para Emergência (1)
    sigae.alterarDisponibilidadeMedico(m3.id, "Indisponível");
    sigae.reclassificarPaciente(101, 1);

    atualizarTela();
    mostrarNotificacao("Cenário de testes e caso adverso carregados!", "sucesso");
}

// Inicia 100% VAZIO na Visão Geral
atualizarTela();
navegarPara("visao");