# SIGAE Saúde — Sistema Inteligente de Gerenciamento de Atendimentos de Emergência

Aplicação web desenvolvida como Trabalho Final da disciplina de **Estrutura de Dados Avançados** do curso de **Engenharia de Software** (Universidade de Vassouras). O sistema simula o controle operacional de uma unidade de pronto atendimento hospitalar, abrangendo admissão de pacientes, classificação de risco, fila prioritária, gestão de atendimentos simultâneos e distribuição balanceada de consultas entre médicos clínicos.

Todas as estruturas de dados centrais foram implementadas do zero em JavaScript puro, sem utilização de bibliotecas externas ou estruturas nativas equivalentes (`Map`, `Set`, etc.).

---

## Estrutura do Repositório

```text
├── index.html                    # Interface web, navegação lateral e modais de confirmação
├── style.css                     # Estilização responsiva e identidade visual clínica
├── estruturas.js                 # Implementação própria das estruturas de dados
├── app.js                        # Regras de negócio, sincronização e testes automatizados
├── relatorio_tecnico_sigae.pdf   # Relatório de decisões arquiteturais, complexidade e testes
└── README.md                     # Documentação do projeto e instruções de execução
```

---

## Instruções de Execução Local

A aplicação não exige instalação de dependências, compilação ou servidores externos:

1. Clone ou baixe este repositório para a sua máquina:
   ```bash
   git clone [https://github.com/vinicius607/SIGAE-WEB.git](https://github.com/vinicius607/SIGAE-WEB.git)
   ```
2. Certifique-se de que os arquivos `index.html`, `style.css`, `estruturas.js` e `app.js` estejam no mesmo diretório.
3. Abra o arquivo **`index.html`** diretamente em qualquer navegador moderno (Google Chrome, Microsoft Edge, Mozilla Firefox ou Brave).

---

## Arquitetura e Estruturas de Dados (`estruturas.js`)

| Necessidade do Sistema | Estrutura Adotada | Classe Implementada | Complexidade Esperada |
| :--- | :--- | :--- | :--- |
| **Busca rápida por ID** | Tabela Hash com Encadeamento Separado | `TabelaHash` | $O(1)$ |
| **Fila de prioridade de pacientes** | Árvore AVL (balanceamento estrito) | `ArvoreAVLPacientes` | $O(\log n)$ |
| **Histórico cronológico geral** | Árvore Rubro-Negra | `ArvoreRubroNegraChegada` | $O(\log n)$ |
| **Distribuição de médicos** | Árvore AVL (menor carga) | `ArvoreAVLMedicos` | $O(\log n)$ |

### Regras de Priorização e Desempate
* **Chamada de Pacientes (`ArvoreAVLPacientes`):**
  1. Menor nível numérico de risco (`1 - Emergência`, `2 - Muito urgente`, `3 - Urgente`, `4 - Pouco urgente`, `5 - Não urgente`);
  2. Menor horário de chegada;
  3. Menor identificador (`ID`) de cadastro.
* **Escalonamento de Médicos (`ArvoreAVLMedicos`):**
  1. Menor número de consultas **concluídas**;
  2. Maior tempo sem receber um atendimento;
  3. Menor identificador (`ID`) de cadastro.

---

## Funcionalidades Implementadas

* **Visão Geral:** Painel operacional com totalizadores em tempo real (aguardando, em atendimento, concluídos, cancelados e disponibilidade da equipe médica).
* **Cadastro e Triagem:** Admissão de pacientes com registro opcional de horário de chegada e reclassificação dinâmica de risco sem duplicação ou registros órfãos.
* **Gestão de Médicos Clínicos:** Inclusão de profissionais, consulta, controle de status (`Disponível`, `Em atendimento`, `Indisponível`) e bloqueio de alteração durante consultas ativas.
* **Gestão da Fila e Atendimentos Simultâneos:** Modal de confirmação antes da chamada, vínculo paciente-médico e ações para **Concluir** (incrementa consultas concluídas do médico), **Desfazer** (devolve o paciente à fila sem incrementar o médico) ou **Cancelar** atendimento.
* **Histórico e Consultas:** Listagem de pacientes atendidos, histórico geral em ordem cronológica de chegada, busca rápida por ID e visualização dos *buckets* da Tabela Hash.

---

## Evidências e Roteiro de Testes Executáveis (`Carregar Testes`)

Para validar todas as regras de negócio e casos adversos diretamente no navegador, clique no botão **Carregar Testes** no cabeçalho da aplicação. O script executa automaticamente:

1. **Desempate de Médicos:** Cadastra 4 médicos (`#11` a `#14`) com carga inicial zero, comprovando a seleção pelo menor número de consultas concluídas, tempo sem atender, menor ID e respeito à indisponibilidade.
2. **Ordenação Fora de Sequência e Empates na Fila:** Insere pacientes em horários fora de ordem cronológica e com prioridades repetidas, validando a precedência da gravidade clínica e o desempate por horário.
3. **Atendimentos Simultâneos e Integridade de Contadores:** Realiza chamadas paralelas, conclui um atendimento (incrementando o contador do médico) e desfaz outro (devolvendo o paciente à fila sem alterar o contador médico).
4. **Reclassificação Dinâmica:** Eleva o paciente `#101` de *Pouco urgente (4)* para *Emergência (1)*, reposicionando-o imediatamente no topo da fila sem duplicidades.
5. **Caso Adverso (Colisão na Tabela Hash):** Insere os pacientes `#101` e `#154`, que colidem propositalmente no mesmo índice ($101 \bmod 53 = 48$ e $154 \bmod 53 = 48$), demonstrando a resolução por encadeamento separado na aba **Histórico**.

---
## Autores
* Vinicius Pimentel de Souza
