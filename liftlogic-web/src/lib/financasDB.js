import { supabase } from "./supabase";

// As colunas de "de quem é" existem depois que supabase/financas_pessoas.sql
// é rodado. Só guarda a resposta quando o banco responde de verdade (sem
// internet, tenta de novo na próxima vez).
const CHAVE = "dayforge-fin-colunas";
let resposta = localStorage.getItem(CHAVE) === "1" ? true : null; // coluna criada não some
export async function temColunasPessoa() {
  if (resposta !== null) return resposta;
  const { error } = await supabase.from("financeiro_cartao").select("pessoa").limit(1);
  if (!error) {
    localStorage.setItem(CHAVE, "1");
    return (resposta = true);
  }
  if (["42703", "PGRST204"].includes(error.code)) return (resposta = false);
  return false;
}
