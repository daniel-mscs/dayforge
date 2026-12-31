import React, { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "../lib/toast";
import { askConfirm } from "../lib/confirm";
import { useTravado } from "../lib/useTravado";
import { contaDaFatura,
  CATEGORIAS, CORES_CATEGORIA, INVEST_TIPOS, adivinharCategoria, adicionarMeses, calcularMesFatura, chavePessoa,
  comprasParceladas, contaPaga, dataLocal, deIdx, diaFechamentoDe, dividirParcelas, fmtBRL, gerarUUID,
  ehParteDeOutro, grupoDaCategoria, idxDaData, idxMes, limparPessoa, montarCompra, nomeMes, num, paraCampo, r2,
} from "../lib/financas";
import { ehSalario } from "../lib/salario";
import { Botao, Campo, Chips, COR, Folha, Marcar, QuemE, Valor } from "./ui";

const TIPOS = [
  { id: "gasto", nome: "Gasto" },
  { id: "cartao", nome: "Cartão" },
  { id: "entrada", nome: "Entrada" },
  { id: "conta", nome: "Conta" },
  { id: "divida", nome: "Emprestei" },
  { id: "investimento", nome: "Investi" },
];
const NOMES = { gasto: "gasto", cartao: "compra do cartão", entrada: "entrada", conta: "conta", divida: "empréstimo", investimento: "aporte" };
const TABELA = { gasto: "gastos", cartao: "cartao", entrada: "entradas", conta: "contas", divida: "dividas", investimento: "investimentos" };

function inicial({ tipo, item, pessoa, cartaoId, i, cartoes }) {
  const hoje = dataLocal();
  const { ano, mes } = deIdx(i);
  const diaPadrao = i === idxDaData(hoje) ? hoje : `${ano}-${String(mes + 1).padStart(2, "0")}-01`;
  const x = item || {};
  return {
    nome: x.item ?? (tipo === "divida" ? x.descricao : x.nome) ?? "",
    valor: paraCampo(item ? (tipo === "conta" ? x.planejado : x.valor) : ""),
    data: item ? (tipo === "conta" ? x.data_pago : x.data) || "" : tipo === "cartao" ? hoje : diaPadrao,
    categoria: x.categoria || "",
    essencial: x.essencial !== false,
    cartaoId: item ? x.cartao_id || "" : cartaoId || cartoes[0]?.id || "",
    pessoa: x.pessoa || pessoa || "",
    dividir: x.valor_pessoa != null,
    parte: paraCampo(x.valor_pessoa),
    parcelado: false,
    parcelas: "2",
    parcelaInicial: "1",
    valorEhParcela: false,
    ajuste: 0,
    invest: x.tipo || INVEST_TIPOS[0],
    deFora: !!x.deFora,
    somar: true,
    paga: tipo === "conta" && !!item && contaPaga(x),
    valorPago: paraCampo(item && tipo === "conta" ? x.valor_pago ?? x.planejado : ""),
    todas: true,
    passadasPagas: true,
  };
}

// Folha única pra lançar e pra editar. `alvo` = { tipo, item?, pessoa?, cartaoId? }
export default function Lancar({ fin, i, alvo, pessoas, onFechar }) {
  const { d, regra } = fin;
  const { item } = alvo;
  const [tipo, setTipo] = useState(alvo.tipo || "gasto");
  const [f, setF] = useState(() => inicial({ ...alvo, tipo: alvo.tipo || "gasto", i, cartoes: d.cartoes }));
  const [catManual, setCatManual] = useState(!!item);
  const set = (m) => setF((p) => ({ ...p, ...m }));

  const trocarTipo = (t) => {
    setTipo(t);
    if (t === "cartao") set({ data: dataLocal() });
  };
  const categoria = f.categoria || (!catManual && adivinharCategoria(f.nome)) || "Outros";
  const cartaoObj = d.cartoes.find((c) => c.id === f.cartaoId);
  const valor = num(f.valor);
  const parcelas = f.parcelado ? Math.min(99, Math.max(2, parseInt(f.parcelas, 10) || 2)) : 1;
  const parcelaInicial = f.parcelado ? Math.min(parcelas, Math.max(1, parseInt(f.parcelaInicial, 10) || 1)) : 1;
  const total = f.valorEhParcela && f.parcelado ? r2(valor * parcelas) : valor;
  const grupo = item?.grupo_parcela_id
    ? d[TABELA[tipo]].filter((x) => x.grupo_parcela_id === item.grupo_parcela_id)
    : [];
  const pessoa = limparPessoa(f.pessoa);
  const ehParte = f.ehParte ?? ehParteDeOutro(f.nome, regra.partes);

  const ehQuinto = f.quinto ?? ehSalario(f.nome, regra.quinto);

  // Trocou o dono de uma compra que tem parcela de mês anterior
  const passou = (c) => idxMes(c.ano, c.mes) < idxDaData(dataLocal());
  const trocouDono = item && tipo === "cartao" && !!pessoa && chavePessoa(pessoa) !== chavePessoa(item.pessoa);
  const temPassada = trocouDono && (grupo.length > 1 && f.todas ? grupo : [item]).some(passou);

  const fatura = () => {
    const c = calcularMesFatura(f.data, diaFechamentoDe(cartaoObj));
    return idxMes(c.ano, c.mes) + f.ajuste;
  };

  // Fatura já anotada em Contas e ainda não paga: a compra nova soma nela
  const anotada = (cartaoId, x) => {
    const c = contaDaFatura(d.contas, d.cartoes, cartaoId, x);
    return c && !contaPaga(c) ? c : null;
  };
  const jaAnotada = !item && tipo === "cartao" && f.data && cartaoObj
    ? Array.from({ length: parcelas - parcelaInicial + 1 }, (_, k) => anotada(f.cartaoId, fatura() + k)).find(Boolean)
    : null;

  const criar = async () => {
    const base = deIdx(f.data ? idxDaData(f.data) : i);
    if (tipo === "gasto")
      return fin.inserir("gastos", [
        { ...base, nome: f.nome.trim(), valor, data: f.data || null, categoria, essencial: grupoDaCategoria(categoria, regra) === "essenciais" && f.essencial },
      ]);
    if (tipo === "entrada") return fin.inserir("entradas", [{ ...base, nome: f.nome.trim(), valor }]);
    if (tipo === "investimento") return fin.inserir("investimentos", [{ ...base, tipo: f.invest, valor }]);
    if (tipo === "conta")
      return fin.inserir("contas", [
        { ...deIdx(i), nome: f.nome.trim(), planejado: valor, ...(f.paga ? { valor_pago: valor, data_pago: dataLocal() } : {}) },
      ]);
    if (tipo === "divida") {
      const grupoId = parcelas > 1 ? gerarUUID() : null;
      return fin.inserir(
        "dividas",
        dividirParcelas(total, parcelas).map((v, n) => ({
          pessoa, descricao: f.nome.trim() || null, valor: v,
          data: adicionarMeses(f.data || dataLocal(), n),
          parcela_atual: parcelas > 1 ? n + 1 : null,
          total_parcelas: parcelas > 1 ? parcelas : null,
          grupo_parcela_id: grupoId,
        })),
      );
    }
    const grupoId = parcelas > 1 ? gerarUUID() : null;
    const linhas = montarCompra(
      {
        nome: f.nome.trim(), valor, parcelas, parcelaInicial, valorEhParcela: f.valorEhParcela && f.parcelado,
        data: f.data, categoria, pessoa, parte: pessoa && f.dividir ? num(f.parte) : null, ajusteFatura: f.ajuste,
      },
      cartaoObj,
    );
    const ok = await fin.inserir("cartao", linhas.map((l) => ({ ...l, grupo_parcela_id: grupoId, data_compra: f.data })));
    if (ok && f.somar) await fin.salvarNovas(ok.filter((c) => anotada(c.cartao_id, idxMes(c.ano, c.mes))).map((c) => c.id), true);
    if (ok) toast(`Lançado na fatura de ${nomeMes(idxMes(linhas[0].ano, linhas[0].mes))}.`, "success");
    return ok ? "avisado" : false;
  };

  const editar = async () => {
    const nome = f.nome.trim();
    // Só muda de mês se a data foi mexida
    const mudouMes = f.data && f.data !== (item.data || "") ? deIdx(idxDaData(f.data)) : {};
    const chave = TABELA[tipo];
    const nomeAntigo = tipo === "cartao" ? item.item : tipo === "investimento" ? item.tipo : item.nome;
    if (nomeAntigo !== (tipo === "investimento" ? f.invest : nome)) fin.pularRecorrente(chave, item);
    if (tipo === "gasto")
      return fin.atualizar("gastos", item.id, {
        ...mudouMes, nome, valor, data: f.data || null, categoria,
        essencial: grupoDaCategoria(categoria, regra) === "essenciais" ? f.essencial : item.essencial,
      });
    if (tipo === "entrada") return fin.atualizar("entradas", item.id, { nome, valor });
    if (tipo === "investimento") return fin.atualizar("investimentos", item.id, { tipo: f.invest, valor });
    if (tipo === "conta")
      return fin.atualizar("contas", item.id, {
        nome, planejado: valor,
        valor_pago: f.paga ? num(f.valorPago) || valor : null,
        data_pago: f.paga ? f.data || dataLocal() : null,
      });
    if (tipo === "divida") return fin.atualizar("dividas", item.id, { pessoa, descricao: nome || null, valor, data: f.data || null });
    const alvos = grupo.length > 1 && f.todas ? grupo : [item];
    const parte = pessoa && f.dividir ? num(f.parte) : null;
    const mudouValor = Math.abs(valor - Number(item.valor)) > 0.004;
    return fin.atualizarCompras(alvos, (c) => ({
      ...(trocouDono && f.passadasPagas && passou(c) ? { valor_recebido: parte ?? (mudouValor ? valor : c.valor) } : {}),
      nome, pessoa, valor_pessoa: parte,
      extra: { categoria, cartao_id: f.cartaoId || null, ...(mudouValor ? { valor } : {}) },
    }));
  };

  const [salvar, salvando] = useTravado(async () => {
    if (valor <= 0) return toast("Informe o valor!", "error");
    if (tipo === "divida" && !pessoa) return toast("Quem está te devendo?", "error");
    if (!["divida", "investimento"].includes(tipo) && !f.nome.trim()) return toast("Dá um nome pro lançamento!", "error");
    if (tipo === "cartao") {
      if (!item && !cartaoObj) return toast("Cadastre um cartão na aba Cartão antes de lançar.", "error");
      if (!item && !f.data) return toast("Informe a data da compra!", "error");
      const limite = item ? valor : total;
      if (pessoa && f.dividir && (num(f.parte) <= 0 || num(f.parte) > limite))
        return toast(`A parte de ${pessoa} tem que ser entre R$ 0,01 e ${fmtBRL(limite)}.`, "error");
    }
    const ok = item ? await editar() : await criar();
    if (!ok) return;
    if (tipo === "entrada" && ehParte !== ehParteDeOutro(f.nome, regra.partes)) await fin.salvarParte(f.nome, ehParte);
    if (tipo === "entrada" && ehQuinto !== ehSalario(f.nome, regra.quinto)) await fin.salvarQuinto(f.nome, ehQuinto);
    const idAporte = tipo === "investimento" && (item?.id || ok[0]?.id);
    if (idAporte && f.deFora !== !!item?.deFora) await fin.salvarDeFora([idAporte], f.deFora);
    if (ok !== "avisado") toast(item ? "Atualizado!" : "Lançado!", "success");
    onFechar();
  });

  const [apagar, apagando] = useTravado(async (ids) => {
    const n = ids.length;
    if (!(await askConfirm(n > 1 ? `Apagar as ${n} parcelas dessa compra, inclusive as passadas?` : "Apagar esse lançamento?"))) return;
    fin.pularRecorrente(TABELA[tipo], item);
    if (await fin.apagar(TABELA[tipo], ids)) {
      toast("Apagado.", "success");
      onFechar();
    }
  });

  const grupoRegra = grupoDaCategoria(categoria, regra);
  const andamento = item && grupo.length > 1 && tipo === "cartao" ? comprasParceladas(grupo, i)[0] : null;
  const corTipo = tipo === "cartao" ? "#c2570c" : "#6366f1";

  return (
    <Folha
      titulo={item ? `Editar ${NOMES[tipo]}` : "Lançar"}
      sub={
        item?.total_parcelas > 1
          ? `Parcela ${item.parcela_atual} de ${item.total_parcelas}${andamento ? ` · faltam ${fmtBRL(andamento.falta)}` : ""}`
          : tipo === "conta" ? nomeMes(i) : null
      }
      onFechar={onFechar}
      rodape={
        <Botao onClick={salvar} disabled={salvando || apagando} cor={corTipo} style={{ flex: 1 }}>
          {salvando ? "Salvando..." : "Salvar"}
        </Botao>
      }
    >
      {!item && <Chips opcoes={TIPOS} valor={tipo} onChange={trocarTipo} style={{ marginBottom: 14 }} />}

      <Valor grande autoFocus={!item} value={f.valor} onChange={(v) => set({ valor: v })} />

      {tipo === "divida" && (
        <Campo nome="Quem está te devendo?">
          <QuemE semEu valor={f.pessoa} onChange={(p) => set({ pessoa: p })} pessoas={pessoas} />
          {!item && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 10, fontSize: 12, color: COR.sub, lineHeight: 1.45 }}>
              <span>Fica em A receber pra cobrar e não soma no que entra no mês.</span>
              <Botao pequeno tipo="leve" cor="#10b981" onClick={() => { setTipo("entrada"); set({ nome: f.nome.trim() || pessoa }); }}>É entrada do mês</Botao>
            </div>
          )}
        </Campo>
      )}

      {tipo === "investimento" ? (
        <Campo nome="Onde">
          <Chips
            opcoes={[...new Set([...INVEST_TIPOS, f.invest])].map((t) => ({ id: t, nome: t }))}
            valor={f.invest}
            onChange={(v) => set({ invest: v })}
          />
          <Marcar checked={f.deFora} onChange={(v) => set({ deFora: v })}>Já saiu da minha conta ou é de freela: não desconta da sobra</Marcar>
        </Campo>
      ) : (
        <Campo nome={{ divida: "Motivo (opcional)", entrada: "De onde veio", conta: "Nome da conta", cartao: "O que foi comprado" }[tipo] || "O que foi"}>
          <input
            placeholder={{ divida: "Ex: emprestei no Pix", entrada: "Ex: Salário", conta: "Ex: Conta de luz", cartao: "Ex: Geladeira" }[tipo] || "Ex: Mercado"}
            value={f.nome}
            onChange={(e) => set({ nome: e.target.value })}
          />
        </Campo>
      )}

      {tipo === "entrada" && f.nome.trim() && (
        <>
        <Marcar checked={ehParte} onChange={(v) => set({ ehParte: v })}>
          É a parte de outra pessoa no meu cartão. Continua somando nas entradas e separa o que é seu na fatura.
        </Marcar>
        <Marcar checked={ehQuinto} onChange={(v) => set({ quinto: v })}>Cai no 5º dia útil, como o salário</Marcar>
        </>
      )}

      {tipo === "cartao" && (
        <Campo
          nome="De quem é essa compra?"
          dica={pessoa ? `Entra em A receber pra você cobrar de ${pessoa}, e não conta como gasto seu.` : null}
        >
          <QuemE valor={f.pessoa} onChange={(p) => set({ pessoa: p })} pessoas={pessoas} />
          {pessoa && (
            <>
              <Marcar checked={f.dividir} onChange={(v) => set({ dividir: v })}>
                Só uma parte é de {pessoa} (compra dividida)
              </Marcar>
              {f.dividir && (
                <Campo
                  nome={`Quanto é de ${pessoa}${item ? " nessa parcela" : " no total"}`}
                  dica={num(f.parte) > 0 && valor > 0 ? `Sua parte: ${fmtBRL(Math.max(0, (item ? valor : total) - num(f.parte)))}` : null}
                >
                  <Valor value={f.parte} onChange={(v) => set({ parte: v })} />
                </Campo>
              )}
            </>
          )}
        </Campo>
      )}

      {(tipo === "gasto" || tipo === "cartao") && (
        <Campo nome="Categoria">
          <Chips
            opcoes={[...new Set([...CATEGORIAS, categoria])].map((c) => ({ id: c, nome: c, cor: CORES_CATEGORIA[c] }))}
            valor={categoria}
            onChange={(c) => {
              setCatManual(true);
              set({ categoria: c });
            }}
          />
          {tipo === "gasto" && grupoRegra === "essenciais" && (
            <Marcar checked={!f.essencial} onChange={(v) => set({ essencial: !v })}>
              Foi um extra, não era essencial (conta em Desejos)
            </Marcar>
          )}
        </Campo>
      )}

      {tipo === "cartao" && (d.cartoes.length > 1 || item) && (
        <Campo nome="Qual cartão">
          <Chips opcoes={[...(item ? [{ id: "", nome: "Sem cartão" }] : []), ...d.cartoes]} valor={f.cartaoId} onChange={(c) => set({ cartaoId: c })} />
        </Campo>
      )}

      {!item && (tipo === "cartao" || tipo === "divida") && (
        <>
          <Marcar checked={f.parcelado} onChange={(v) => set({ parcelado: v })}>
            {tipo === "cartao" ? "Compra parcelada" : "Vai me pagar em parcelas"}
          </Marcar>
          {f.parcelado && (
            <>
              <div style={{ display: "grid", gridTemplateColumns: tipo === "cartao" ? "1fr 1fr" : "1fr", gap: 10 }}>
                <Campo nome="Em quantas vezes">
                  <input inputMode="numeric" value={f.parcelas} onChange={(e) => set({ parcelas: e.target.value.replace(/\D/g, "") })} />
                </Campo>
                {tipo === "cartao" && (
                  <Campo nome="Começar na parcela">
                    <input inputMode="numeric" value={f.parcelaInicial} onChange={(e) => set({ parcelaInicial: e.target.value.replace(/\D/g, "") })} />
                  </Campo>
                )}
              </div>
              {tipo === "cartao" && (
                <Campo nome={`O valor que digitei (${fmtBRL(valor)}) é`}>
                  <Chips
                    opcoes={[{ id: false, nome: "Total da compra" }, { id: true, nome: "De cada parcela" }]}
                    valor={f.valorEhParcela}
                    onChange={(v) => set({ valorEhParcela: v })}
                  />
                </Campo>
              )}
              <div style={{ fontSize: 12, color: COR.txt2, marginTop: 10 }}>
                {parcelas}x de {fmtBRL(total / parcelas)} · total {fmtBRL(total)}
                {parcelaInicial > 1 && ` · lanço da ${parcelaInicial}ª em diante`}
              </div>
            </>
          )}
        </>
      )}

      {jaAnotada && (
        <Campo nome={`A fatura do ${cartaoObj.nome} de ${nomeMes(idxMes(jaAnotada.ano, jaAnotada.mes))} está anotada em ${fmtBRL(jaAnotada.planejado)}`}>
          <Marcar checked={f.somar} onChange={(v) => set({ somar: v })}>Somar essa compra nela. Desmarque se ela já estava nesse valor.</Marcar>
        </Campo>
      )}

      {tipo === "conta" && (
        <>
          <Marcar checked={f.paga} onChange={(v) => set({ paga: v })}>
            Já paguei
          </Marcar>
          {item && f.paga && (
            <Campo nome="Quanto paguei de verdade">
              <Valor value={f.valorPago} onChange={(v) => set({ valorPago: v })} />
            </Campo>
          )}
        </>
      )}

      {((!item && tipo !== "conta") || ["gasto", "divida"].includes(tipo) || (tipo === "conta" && item && f.paga)) && (
        <Campo
          nome={
            tipo === "cartao" ? (parcelaInicial > 1 ? "Data de uma compra nessa fatura" : "Data da compra")
              : tipo === "divida" ? (f.parcelado ? "Quando vence a primeira" : "Quando vai pagar")
                : tipo === "conta" ? "Data do pagamento" : "Data"
          }
        >
          <input type="date" value={f.data} onChange={(e) => set({ data: e.target.value })} />
          {tipo === "cartao" && f.data && cartaoObj && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 8 }}>
              <span style={{ fontSize: 12, color: COR.txt2, lineHeight: 1.4 }}>
                Cai na fatura de <b style={{ color: COR.txt }}>{nomeMes(fatura())}</b>
                <br />
                <span style={{ color: COR.sub }}>{cartaoObj.nome} fecha dia {diaFechamentoDe(cartaoObj)}</span>
              </span>
              <span style={{ display: "flex", gap: 6 }}>
                <Botao pequeno tipo="leve" aria-label="Fatura anterior" onClick={() => set({ ajuste: f.ajuste - 1 })}>‹</Botao>
                <Botao pequeno tipo="leve" aria-label="Próxima fatura" onClick={() => set({ ajuste: f.ajuste + 1 })}>›</Botao>
              </span>
            </div>
          )}
        </Campo>
      )}

      {item && tipo === "cartao" && grupo.length > 1 && (
        <Marcar checked={f.todas} onChange={(v) => set({ todas: v })}>
          Aplicar nas {grupo.length} parcelas dessa compra
        </Marcar>
      )}

      {temPassada && (
        <Marcar checked={f.passadasPagas} onChange={(v) => set({ passadasPagas: v })}>
          O que é de meses anteriores {pessoa} já me pagou
        </Marcar>
      )}

      {item && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 20 }}>
          <Botao pequeno tipo="leve" cor="#ef4444" disabled={apagando} onClick={() => apagar([item.id])}>
            <Trash2 size={14} /> {grupo.length > 1 ? "Apagar só esta" : "Apagar"}
          </Botao>
          {grupo.length > 1 && (
            <Botao pequeno tipo="leve" cor="#ef4444" disabled={apagando} onClick={() => apagar(grupo.map((g) => g.id))}>
              Apagar as {grupo.length} parcelas
            </Botao>
          )}
        </div>
      )}
    </Folha>
  );
}
