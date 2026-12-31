import React, { useState } from "react";
import { Plus, Ruler, Trash2 } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { supabase } from "./lib/supabase";
import { salvou } from "./lib/salvou";
import { toast } from "./lib/toast";
import { askConfirm } from "./lib/confirm";
import { useTravado } from "./lib/useTravado";
import { CAMPOS_MEDIDA, fmtCm, fmtDia, medidasEm } from "./lib/medidas";
import Corpo3D from "./Corpo3D";

const VAZIO = Object.fromEntries(CAMPOS_MEDIDA.map((c) => [c.id, ""]));
const numero = (v) => parseFloat(String(v).replace(",", ".")) || 0;

export default function Medidas({ user, perfil, medidas, setMedidas, hoje }) {
  const [form, setForm] = useState(VAZIO);
  const [abrir, setAbrir] = useState(false);
  const [sel, setSel] = useState("cintura");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [vendo, setVendo] = useState("agora");

  const dias = [...new Set(medidas.map((m) => m.data))].sort(); // mais antigo primeiro
  const diaA = dias.includes(de) ? de : dias[0];
  const diaB = dias.includes(ate) ? ate : dias[dias.length - 1];
  const antes = diaA ? medidasEm(medidas, diaA) : {};
  const agora = diaB ? medidasEm(medidas, diaB) : {};
  const compara = dias.length > 1;
  const digitadas = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, numero(v)]).filter(([, v]) => v > 0));
  const projeta = abrir && Object.keys(digitadas).length > 0;
  const ultimas = dias.length ? medidasEm(medidas, dias[dias.length - 1]) : {};
  const mostra = projeta ? { ...ultimas, ...digitadas } : compara && vendo === "antes" ? antes : agora;
  const base = projeta ? ultimas : compara && vendo === "agora" ? antes : null;
  const campo = CAMPOS_MEDIDA.find((c) => c.id === sel);
  const serie = dias
    .map((d) => ({ data: fmtDia(d, false), valor: Number(medidas.find((m) => m.data === d && Number(m[sel]) > 0)?.[sel]) || null }))
    .filter((x) => x.valor);

  const [salvar, salvando] = useTravado(async () => {
    if (!Object.keys(digitadas).length) return toast("Preencha ao menos uma medida!", "warning");
    if (Object.values(digitadas).some((v) => v < 10 || v > 250)) return toast("Confira os valores: a medida é em centímetros.", "warning");
    // Medir de novo no mesmo dia completa a medição de hoje, sem criar outra
    const deHoje = medidas.find((m) => m.data === hoje);
    const tabela = supabase.from("medidas_registro");
    const { data, error } = deHoje
      ? await tabela.update(digitadas).eq("id", deHoje.id).select()
      : await tabela.insert([{ user_id: user.id, data: hoje, ...digitadas }]).select();
    if (error || !data?.length) return toast("Não consegui salvar. Tente de novo.", "error");
    setMedidas((l) => (deHoje ? l.map((m) => (m.id === deHoje.id ? data[0] : m)) : [data[0], ...l]));
    setForm(VAZIO);
    setAbrir(false);
    setDe("");
    setAte("");
    setVendo("agora");
    toast("Medidas salvas!", "success");
  });
  const apagar = async (m) => {
    if (!(await askConfirm(`Apagar a medição de ${fmtDia(m.data)}?`))) return;
    if (!(await salvou(supabase.from("medidas_registro").delete().eq("id", m.id)))) return;
    setMedidas((l) => l.filter((x) => x.id !== m.id));
  };

  return (
    <div className="medidas">
      <section className="med-corpo">
        <header>
          <div>
            <h3>{projeta ? "Como vai ficar" : "Seu corpo"}</h3>
            <p>{projeta ? "O corpo muda enquanto você digita" : diaB ? compara && vendo === "antes" ? fmtDia(diaA) : compara && diaA !== diaB ? `Mudança desde ${fmtDia(diaA, false)}` : fmtDia(diaB) : "Registre a primeira medição pra ver o seu"}</p>
          </div>
          {compara && !projeta && (
            <div className="med-troca" role="group" aria-label="Qual medição mostrar">
              {[["antes", "Antes"], ["agora", "Agora"]].map(([id, nome]) => (
                <button key={id} type="button" aria-pressed={vendo === id} onClick={() => setVendo(id)}>{nome}</button>
              ))}
            </div>
          )}
        </header>
        <Corpo3D sexo={perfil?.sexo} alturaCm={perfil?.altura} medidas={mostra} antes={base} sel={sel} onSel={setSel} />
        {!abrir && <button type="button" className="med-botao" onClick={() => setAbrir(true)}><Plus size={18} /> Nova medição</button>}
        {abrir && (
          <form onSubmit={(e) => { e.preventDefault(); salvar(); }}>
            <div className="med-campos">
              {CAMPOS_MEDIDA.map((c) => (
                <label key={c.id} style={{ "--cor": c.cor }}>
                  <b>{c.label}</b>
                  <small>{c.dica}</small>
                  <span>
                    <input
                      inputMode="decimal" aria-label={`${c.label} em cm`} value={form[c.id]}
                      placeholder={ultimas[c.id] ? fmtCm(ultimas[c.id]) : "0"}
                      onFocus={() => setSel(c.id)}
                      onChange={(e) => setForm({ ...form, [c.id]: e.target.value.replace(/[^\d.,]/g, "") })}
                    />
                    cm
                  </span>
                </label>
              ))}
            </div>
            <p className="med-dica"><Ruler size={14} /> Fita encostada na pele, sem apertar. De preferência de manhã, em jejum e sempre no mesmo horário. Pode deixar em branco o que não mediu.</p>
            <div className="med-acoes">
              <button type="button" className="med-botao leve" onClick={() => { setAbrir(false); setForm(VAZIO); }}>Cancelar</button>
              <button type="submit" className="med-botao" disabled={salvando}>{salvando ? "Salvando..." : "Salvar medidas"}</button>
            </div>
          </form>
        )}
      </section>

      {dias.length > 0 && (
        <div className="med-lado">
          <section>
            <h3>Evolução</h3>
            <div className="med-chips">
              {CAMPOS_MEDIDA.map((c) => (
                <button key={c.id} type="button" aria-pressed={sel === c.id} style={{ "--cor": c.cor }} onClick={() => setSel(c.id)}>{c.label}</button>
              ))}
            </div>
            {serie.length > 1 ? (
              <ResponsiveContainer width="100%" height={190}>
                <LineChart data={serie} margin={{ top: 8, right: 10, left: -14, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#ffffff0f" />
                  <XAxis dataKey="data" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={18} />
                  <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} domain={["dataMin - 1", "dataMax + 1"]} tickFormatter={fmtCm} width={48} />
                  <Tooltip contentStyle={{ background: "#151a24", border: "1px solid #ffffff1a", borderRadius: 10, color: "#f8fafc" }} itemStyle={{ color: "#f8fafc" }} formatter={(v) => [`${fmtCm(v)} cm`, campo.label]} />
                  <Line type="monotone" dataKey="valor" stroke={campo.cor} strokeWidth={2} dot={{ fill: campo.cor, r: 4, strokeWidth: 0 }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="med-vazio">Meça {campo.label.toLowerCase()} mais uma vez pra ver a linha.</p>
            )}
          </section>

          {compara && (
            <section>
              <h3>Antes e agora</h3>
              <div className="med-datas">
                {[["Antes", diaA, setDe], ["Agora", diaB, setAte]].map(([nome, v, muda]) => (
                  <label key={nome}>
                    {nome}
                    <select value={v} onChange={(e) => muda(e.target.value)}>{dias.map((d) => <option key={d} value={d}>{fmtDia(d)}</option>)}</select>
                  </label>
                ))}
              </div>
              {CAMPOS_MEDIDA.filter((c) => antes[c.id] || agora[c.id]).map((c) => {
                const dif = antes[c.id] && agora[c.id] ? Math.round((agora[c.id] - antes[c.id]) * 10) / 10 : null;
                return (
                  <div key={c.id} className="med-linha" style={{ "--cor": c.cor }}>
                    <b>{c.label}</b>
                    <span>{antes[c.id] ? fmtCm(antes[c.id]) : "—"} → <strong>{agora[c.id] ? fmtCm(agora[c.id]) : "—"}</strong> cm</span>
                    <em>{dif === null ? "" : dif === 0 ? "igual" : `${dif > 0 ? "+" : "−"}${fmtCm(Math.abs(dif))}`}</em>
                  </div>
                );
              })}
            </section>
          )}

          <section>
            <h3>Histórico</h3>
            {medidas.map((m) => (
              <div key={m.id} className="med-registro">
                <div>
                  <b>{fmtDia(m.data)}</b>
                  <span>{CAMPOS_MEDIDA.filter((c) => m[c.id]).map((c) => `${c.label} ${fmtCm(m[c.id])}`).join(" · ")}</span>
                </div>
                <button type="button" aria-label={`Apagar medição de ${fmtDia(m.data)}`} onClick={() => apagar(m)}><Trash2 size={17} /></button>
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
