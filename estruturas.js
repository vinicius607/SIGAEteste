
// 1. TABELA HASH COM ENCADEAMENTO SEPARADO

class NoHash {
    constructor(chave, valor) {
        this.chave = chave;
        this.valor = valor;
        this.proximo = null;
    }
}

class TabelaHash {
    constructor(capacidade = 53) {
        this.capacidade = capacidade;
        this.buckets = new Array(capacidade).fill(null);
        this.totalElementos = 0;
    }

    _hash(chave) {
        return Math.abs(Number(chave)) % this.capacidade;
    }

    inserir(chave, valor) {
        const indice = this._hash(chave);
        let atual = this.buckets[indice];

        while (atual !== null) {
            if (atual.chave === chave) {
                atual.valor = valor;
                return;
            }
            atual = atual.proximo;
        }

        const novoNo = new NoHash(chave, valor);
        novoNo.proximo = this.buckets[indice];
        this.buckets[indice] = novoNo;
        this.totalElementos++;
    }

    buscar(chave) {
        const indice = this._hash(chave);
        let atual = this.buckets[indice];
        while (atual !== null) {
            if (atual.chave === chave) return atual.valor;
            atual = atual.proximo;
        }
        return null;
    }

    listarTodos() {
        const lista = [];
        for (let i = 0; i < this.capacidade; i++) {
            let atual = this.buckets[i];
            while (atual !== null) {
                lista.push(atual.valor);
                atual = atual.proximo;
            }
        }
        return lista;
    }

    inspecionarBuckets() {
        const ocupados = [];
        let totalColisoes = 0;
        for (let i = 0; i < this.capacidade; i++) {
            let atual = this.buckets[i];
            if (atual !== null) {
                const itens = [];
                while (atual !== null) {
                    itens.push(`#${atual.chave}`);
                    atual = atual.proximo;
                }
                if (itens.length > 1) totalColisoes += (itens.length - 1);
                ocupados.push({ bucket: i, itens, colisao: itens.length > 1 });
            }
        }
        return {
            capacidade: this.capacidade,
            totalElementos: this.totalElementos,
            totalColisoes,
            fatorCarga: (this.totalElementos / this.capacidade).toFixed(2),
            ocupados
        };
    }
}


// 2. ÁRVORE AVL PARA FILA DE PRIORIDADE DE PACIENTES Critério: Menor Risco (1=Emergência) -> Menor Horário de Chegada -> Menor ID

class NoAVLPaciente {
    constructor(paciente) {
        this.paciente = paciente;
        this.esquerda = null;
        this.direita = null;
        this.altura = 1;
    }
}

class ArvoreAVLPacientes {
    constructor() {
        this.raiz = null;
        this.total = 0;
    }

    _comparar(a, b) {
        if (a.risco !== b.risco) return a.risco - b.risco;
        if (a.chegadaOrdem !== b.chegadaOrdem) return a.chegadaOrdem - b.chegadaOrdem;
        return a.id - b.id;
    }

    _altura(no) {
        return no ? no.altura : 0;
    }

    _fatorBalanceamento(no) {
        return no ? this._altura(no.esquerda) - this._altura(no.direita) : 0;
    }

    _rotacaoDireita(y) {
        const x = y.esquerda;
        const T2 = x.direita;
        x.direita = y;
        y.esquerda = T2;
        y.altura = Math.max(this._altura(y.esquerda), this._altura(y.direita)) + 1;
        x.altura = Math.max(this._altura(x.esquerda), this._altura(x.direita)) + 1;
        return x;
    }

    _rotacaoEsquerda(x) {
        const y = x.direita;
        const T2 = y.esquerda;
        y.esquerda = x;
        x.direita = T2;
        x.altura = Math.max(this._altura(x.esquerda), this._altura(x.direita)) + 1;
        y.altura = Math.max(this._altura(y.esquerda), this._altura(y.direita)) + 1;
        return y;
    }

    tamanho() {
        return this.total;
    }

    inserir(paciente) {
        this.raiz = this._inserirNo(this.raiz, paciente);
        this.total++;
    }

    _inserirNo(no, paciente) {
        if (!no) return new NoAVLPaciente(paciente);

        const cmp = this._comparar(paciente, no.paciente);
        if (cmp < 0) no.esquerda = this._inserirNo(no.esquerda, paciente);
        else if (cmp > 0) no.direita = this._inserirNo(no.direita, paciente);
        else return no;

        no.altura = 1 + Math.max(this._altura(no.esquerda), this._altura(no.direita));
        const fb = this._fatorBalanceamento(no);

        if (fb > 1 && this._comparar(paciente, no.esquerda.paciente) < 0) {
            return this._rotacaoDireita(no);
        }
        if (fb < -1 && this._comparar(paciente, no.direita.paciente) > 0) {
            return this._rotacaoEsquerda(no);
        }
        if (fb > 1 && this._comparar(paciente, no.esquerda.paciente) > 0) {
            no.esquerda = this._rotacaoEsquerda(no.esquerda);
            return this._rotacaoDireita(no);
        }
        if (fb < -1 && this._comparar(paciente, no.direita.paciente) < 0) {
            no.direita = this._rotacaoDireita(no.direita);
            return this._rotacaoEsquerda(no);
        }

        return no;
    }

    _menorNo(no) {
        let atual = no;
        while (atual && atual.esquerda !== null) atual = atual.esquerda;
        return atual;
    }

    buscarMaisPrioritario() {
        const no = this._menorNo(this.raiz);
        return no ? no.paciente : null;
    }

    extrairMaisPrioritario() {
        const maisPrioritario = this.buscarMaisPrioritario();
        if (!maisPrioritario) return null;
        this.remover(maisPrioritario);
        return maisPrioritario;
    }

    remover(paciente) {
        if (!this.raiz) return;
        const antes = this.total;
        this.raiz = this._removerNo(this.raiz, paciente);
        if (this.total === antes) this.total--;
    }

    _removerNo(raiz, paciente) {
        if (!raiz) return raiz;

        const cmp = this._comparar(paciente, raiz.paciente);
        if (cmp < 0) {
            raiz.esquerda = this._removerNo(raiz.esquerda, paciente);
        } else if (cmp > 0) {
            raiz.direita = this._removerNo(raiz.direita, paciente);
        } else {
            if (!raiz.esquerda || !raiz.direita) {
                raiz = raiz.esquerda ? raiz.esquerda : raiz.direita;
            } else {
                const temp = this._menorNo(raiz.direita);
                raiz.paciente = temp.paciente;
                raiz.direita = this._removerNo(raiz.direita, temp.paciente);
            }
        }

        if (!raiz) return raiz;

        raiz.altura = 1 + Math.max(this._altura(raiz.esquerda), this._altura(raiz.direita));
        const fb = this._fatorBalanceamento(raiz);

        if (fb > 1 && this._fatorBalanceamento(raiz.esquerda) >= 0) {
            return this._rotacaoDireita(raiz);
        }
        if (fb > 1 && this._fatorBalanceamento(raiz.esquerda) < 0) {
            raiz.esquerda = this._rotacaoEsquerda(raiz.esquerda);
            return this._rotacaoDireita(raiz);
        }
        if (fb < -1 && this._fatorBalanceamento(raiz.direita) <= 0) {
            return this._rotacaoEsquerda(raiz);
        }
        if (fb < -1 && this._fatorBalanceamento(raiz.direita) > 0) {
            raiz.direita = this._rotacaoDireita(raiz.direita);
            return this._rotacaoEsquerda(raiz);
        }

        return raiz;
    }

    listarOrdenado() {
        const resultado = [];
        this._emOrdem(this.raiz, resultado);
        return resultado;
    }

    _emOrdem(no, resultado) {
        if (!no) return;
        this._emOrdem(no.esquerda, resultado);
        resultado.push(no.paciente);
        this._emOrdem(no.direita, resultado);
    }
}


// 3. ÁRVORE RUBRO-NEGRA PARA HISTÓRICO CRONOLÓGICO DE CHEGADA

const VERMELHO = true;
const PRETO = false;

class NoRubroNegro {
    constructor(paciente) {
        this.paciente = paciente;
        this.cor = VERMELHO;
        this.esquerda = null;
        this.direita = null;
        this.pai = null;
    }
}

class ArvoreRubroNegraChegada {
    constructor() {
        this.NIL = new NoRubroNegro(null);
        this.NIL.cor = PRETO;
        this.raiz = this.NIL;
    }

    _comparar(a, b) {
        if (a.chegadaOrdem !== b.chegadaOrdem) {
            return a.chegadaOrdem - b.chegadaOrdem;
        }
        return a.id - b.id;
    }

    _rotacionarEsquerda(x) {
        const y = x.direita;
        x.direita = y.esquerda;
        if (y.esquerda !== this.NIL) y.esquerda.pai = x;
        y.pai = x.pai;
        if (x.pai === null) this.raiz = y;
        else if (x === x.pai.esquerda) x.pai.esquerda = y;
        else x.pai.direita = y;
        y.esquerda = x;
        x.pai = y;
    }

    _rotacionarDireita(y) {
        const x = y.esquerda;
        y.esquerda = x.direita;
        if (x.direita !== this.NIL) x.direita.pai = y;
        x.pai = y.pai;
        if (y.pai === null) this.raiz = x;
        else if (y === y.pai.direita) y.pai.direita = x;
        else y.pai.esquerda = x;
        x.direita = y;
        y.pai = x;
    }

    inserir(paciente) {
        const novo = new NoRubroNegro(paciente);
        novo.esquerda = this.NIL;
        novo.direita = this.NIL;

        let y = null;
        let x = this.raiz;

        while (x !== this.NIL) {
            y = x;
            if (this._comparar(novo.paciente, x.paciente) < 0) x = x.esquerda;
            else x = x.direita;
        }

        novo.pai = y;
        if (y === null) this.raiz = novo;
        else if (this._comparar(novo.paciente, y.paciente) < 0) y.esquerda = novo;
        else y.direita = novo;

        if (novo.pai === null) {
            novo.cor = PRETO;
            return;
        }
        if (novo.pai.pai === null) return;

        this._corrigirInsercao(novo);
    }

    _corrigirInsercao(k) {
        let u;
        while (k.pai && k.pai.cor === VERMELHO) {
            if (k.pai === k.pai.pai.direita) {
                u = k.pai.pai.esquerda;
                if (u.cor === VERMELHO) {
                    u.cor = PRETO;
                    k.pai.cor = PRETO;
                    k.pai.pai.cor = VERMELHO;
                    k = k.pai.pai;
                } else {
                    if (k === k.pai.esquerda) {
                        k = k.pai;
                        this._rotacionarDireita(k);
                    }
                    k.pai.cor = PRETO;
                    k.pai.pai.cor = VERMELHO;
                    this._rotacionarEsquerda(k.pai.pai);
                }
            } else {
                u = k.pai.pai.direita;
                if (u.cor === VERMELHO) {
                    u.cor = PRETO;
                    k.pai.cor = PRETO;
                    k.pai.pai.cor = VERMELHO;
                    k = k.pai.pai;
                } else {
                    if (k === k.pai.direita) {
                        k = k.pai;
                        this._rotacionarEsquerda(k);
                    }
                    k.pai.cor = PRETO;
                    k.pai.pai.cor = VERMELHO;
                    this._rotacionarDireita(k.pai.pai);
                }
            }
            if (k === this.raiz) break;
        }
        this.raiz.cor = PRETO;
    }

    percursoEmOrdem() {
        const resultado = [];
        this._emOrdem(this.raiz, resultado);
        return resultado;
    }

    _emOrdem(no, resultado) {
        if (no === this.NIL) return;
        this._emOrdem(no.esquerda, resultado);
        resultado.push(no.paciente);
        this._emOrdem(no.direita, resultado);
    }
}


// 4. ÁRVORE AVL PARA DISTRIBUIÇÃO BALANCEADA DE MÉDICOS DISPONÍVEIS

class NoAVL {
    constructor(medico) {
        this.medico = medico;
        this.esquerda = null;
        this.direita = null;
        this.altura = 1;
    }
}

class ArvoreAVLMedicos {
    constructor() {
        this.raiz = null;
    }

    _comparar(a, b) {
        if (a.concluidas !== b.concluidas) return a.concluidas - b.concluidas;
        if (a.ultimaAtribuicaoOrdem !== b.ultimaAtribuicaoOrdem) {
            return a.ultimaAtribuicaoOrdem - b.ultimaAtribuicaoOrdem;
        }
        return a.id - b.id;
    }

    _altura(no) {
        return no ? no.altura : 0;
    }

    _fatorBalanceamento(no) {
        return no ? this._altura(no.esquerda) - this._altura(no.direita) : 0;
    }

    _rotacaoDireita(y) {
        const x = y.esquerda;
        const T2 = x.direita;
        x.direita = y;
        y.esquerda = T2;
        y.altura = Math.max(this._altura(y.esquerda), this._altura(y.direita)) + 1;
        x.altura = Math.max(this._altura(x.esquerda), this._altura(x.direita)) + 1;
        return x;
    }

    _rotacaoEsquerda(x) {
        const y = x.direita;
        const T2 = y.esquerda;
        y.esquerda = x;
        x.direita = T2;
        x.altura = Math.max(this._altura(x.esquerda), this._altura(x.direita)) + 1;
        y.altura = Math.max(this._altura(y.esquerda), this._altura(y.direita)) + 1;
        return y;
    }

    inserir(medico) {
        this.raiz = this._inserirNo(this.raiz, medico);
    }

    _inserirNo(no, medico) {
        if (!no) return new NoAVL(medico);

        const cmp = this._comparar(medico, no.medico);
        if (cmp < 0) no.esquerda = this._inserirNo(no.esquerda, medico);
        else if (cmp > 0) no.direita = this._inserirNo(no.direita, medico);
        else return no;

        no.altura = 1 + Math.max(this._altura(no.esquerda), this._altura(no.direita));
        const fb = this._fatorBalanceamento(no);

        if (fb > 1 && this._comparar(medico, no.esquerda.medico) < 0) {
            return this._rotacaoDireita(no);
        }
        if (fb < -1 && this._comparar(medico, no.direita.medico) > 0) {
            return this._rotacaoEsquerda(no);
        }
        if (fb > 1 && this._comparar(medico, no.esquerda.medico) > 0) {
            no.esquerda = this._rotacaoEsquerda(no.esquerda);
            return this._rotacaoDireita(no);
        }
        if (fb < -1 && this._comparar(medico, no.direita.medico) < 0) {
            no.direita = this._rotacaoDireita(no.direita);
            return this._rotacaoEsquerda(no);
        }

        return no;
    }

    _menorNo(no) {
        let atual = no;
        while (atual && atual.esquerda !== null) atual = atual.esquerda;
        return atual;
    }

    buscarMaisApto() {
        const no = this._menorNo(this.raiz);
        return no ? no.medico : null;
    }

    remover(medico) {
        this.raiz = this._removerNo(this.raiz, medico);
    }

    _removerNo(raiz, medico) {
        if (!raiz) return raiz;

        const cmp = this._comparar(medico, raiz.medico);
        if (cmp < 0) {
            raiz.esquerda = this._removerNo(raiz.esquerda, medico);
        } else if (cmp > 0) {
            raiz.direita = this._removerNo(raiz.direita, medico);
        } else {
            if (!raiz.esquerda || !raiz.direita) {
                raiz = raiz.esquerda ? raiz.esquerda : raiz.direita;
            } else {
                const temp = this._menorNo(raiz.direita);
                raiz.medico = temp.medico;
                raiz.direita = this._removerNo(raiz.direita, temp.medico);
            }
        }

        if (!raiz) return raiz;

        raiz.altura = 1 + Math.max(this._altura(raiz.esquerda), this._altura(raiz.direita));
        const fb = this._fatorBalanceamento(raiz);

        if (fb > 1 && this._fatorBalanceamento(raiz.esquerda) >= 0) {
            return this._rotacaoDireita(raiz);
        }
        if (fb > 1 && this._fatorBalanceamento(raiz.esquerda) < 0) {
            raiz.esquerda = this._rotacaoEsquerda(raiz.esquerda);
            return this._rotacaoDireita(raiz);
        }
        if (fb < -1 && this._fatorBalanceamento(raiz.direita) <= 0) {
            return this._rotacaoEsquerda(raiz);
        }
        if (fb < -1 && this._fatorBalanceamento(raiz.direita) > 0) {
            raiz.direita = this._rotacaoDireita(raiz.direita);
            return this._rotacaoEsquerda(raiz);
        }

        return raiz;
    }
}