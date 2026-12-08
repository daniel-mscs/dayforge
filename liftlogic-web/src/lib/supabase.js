import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    storage: window.localStorage,
    storageKey: "dayforge-auth",
    flowType: "implicit",
  },
});

// ─────────────────────────────────────────────────────────────────────────
// Paginação automática
// O Supabase devolve no máximo 1000 linhas por consulta. Sem isso, telas que
// somam períodos longos (estatísticas, insights, coach, resumo do ano,
// finanças) ficavam com totais incompletos sem avisar — e a Rotina mostrava
// só 3 tarefas por turno. Toda consulta de LISTA (GET) sem .limit()/.range()/
// .single()/.maybeSingle() agora busca as páginas seguintes enquanto a página
// vier cheia. Consultas pequenas continuam sendo uma requisição só.
// ─────────────────────────────────────────────────────────────────────────
const PAGINA = 1000;
const MAX_PAGINAS = 100;

function prototipoComThen(obj) {
  let p = Object.getPrototypeOf(obj);
  while (p && !Object.prototype.hasOwnProperty.call(p, "then")) p = Object.getPrototypeOf(p);
  return p;
}

const protoBuilder = prototipoComThen(supabase.from("perfil").select("*"));

if (protoBuilder && !protoBuilder.__paginacaoDayforge) {
  const thenOriginal = protoBuilder.then;
  protoBuilder.__paginacaoDayforge = true;

  const devePaginar = (b) => {
    if (b.__paginando || b.method !== "GET" || b.isMaybeSingle) return false;
    if (!(b.url instanceof URL)) return false;
    if (b.url.searchParams.has("limit") || b.url.searchParams.has("offset")) return false;
    const accept = b.headers?.get?.("Accept") || "";
    if (/pgrst\.object|text\/csv|pgrst\.plan/.test(accept)) return false; // single() e afins
    return true;
  };

  protoBuilder.then = function (onfulfilled, onrejected) {
    if (!devePaginar(this)) return thenOriginal.call(this, onfulfilled, onrejected);
    const base = this;
    const buscarTudo = async () => {
      let primeira = null;
      const linhas = [];
      for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
        const b = Object.assign(Object.create(Object.getPrototypeOf(base)), base);
        b.url = new URL(base.url.toString());
        b.headers = new Headers(base.headers);
        b.url.searchParams.set("offset", String(pagina * PAGINA));
        b.url.searchParams.set("limit", String(PAGINA));
        b.__paginando = true;
        const r = await thenOriginal.call(b, (x) => x);
        if (!primeira) primeira = r;
        if (r.error || !Array.isArray(r.data)) return pagina === 0 ? r : { ...primeira, error: r.error };
        linhas.push(...r.data);
        if (r.data.length < PAGINA) break;
      }
      return { ...primeira, data: linhas };
    };
    return buscarTudo().then(onfulfilled, onrejected);
  };
}
