import { supabase } from "./supabase";

// O que a tela Planos precisa das Finanças. null se não deu pra ler.
export async function lerFinancasDoPlano(userId) {
  const [inv, metas, cfg] = await Promise.all([
    supabase.from("financeiro_investimentos").select("id, tipo, valor, mes, ano").eq("user_id", userId).order("id"),
    supabase.from("financeiro_metas").select("id, nome, valor_atual, valor_meta").eq("user_id", userId).order("id"),
    supabase.from("financeiro_config").select("*").eq("user_id", userId).maybeSingle(),
  ]);
  if (inv.error || metas.error || cfg.error) return null;
  return { investimentos: inv.data || [], metas: metas.data || [], ligas: cfg.data?.regra?.ligas || {} };
}

// Lê a configuração de novo antes de gravar: ela guarda também o plano do ano
export async function salvarLiga(userId, itemId, fonte) {
  const { data, error } = await supabase.from("financeiro_config").select("*").eq("user_id", userId).maybeSingle();
  if (error) return { error };
  const { [itemId]: _antiga, ...resto } = data?.regra?.ligas || {};
  const ligas = fonte ? { ...resto, [itemId]: fonte } : resto;
  const regra = { ...data?.regra, ligas };
  const r = data
    ? await supabase.from("financeiro_config").update({ regra }).eq("user_id", userId)
    : await supabase.from("financeiro_config").insert([{ user_id: userId, regra }]);
  return r.error ? { error: r.error } : { ligas };
}
