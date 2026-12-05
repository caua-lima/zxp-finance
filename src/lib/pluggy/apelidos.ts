import { normalizarTexto } from "@/lib/categoriasGasto";

/**
 * Apelidos: o nome (e a categoria) que você deu a um destinatário de Pix.
 * Ficam em usuarios/{uid}/apelidos/{contraparte}, gravados pelo servidor
 * quando você escolhe "este e os próximos" — nunca adivinhados.
 */
export interface Apelido {
  descricao: string;
  categoria?: string | null;
  categoriaReceita?: string | null;
  /** Entrada: imposto dos próximos recebimentos desse pagador. */
  semImposto?: boolean;
  taxaImposto?: number | null;
  /** Nome que o banco manda pra esse destinatário (pra você reconhecer). */
  nomeBanco?: string | null;
  atualizadoEm: number;
}

/**
 * Chave do apelido. Entrada e saída têm apelidos separados: o nome que você
 * dá a quem te paga ("ZXP Solutions" → "Salário") não pode renomear um Pix
 * que você manda pra mesma empresa, e vice-versa.
 */
export const chaveApelido = (contraparte: string, tipo: "gasto" | "ganho") =>
  tipo === "ganho" ? `entrada_${contraparte}` : contraparte;

/**
 * Maquininha / instituição de pagamento: o Pix vai pro CNPJ dela, não da
 * loja (Cardpay, PagSeguro, Stone...). Vários lugares diferentes caem no
 * mesmo CNPJ, então o nome que você der a um não deve valer pros outros
 * sem você pedir.
 */
const INTERMEDIARIO =
  /instituic[aã]o de pagamento|pagamentos? (ltda|s\.?a)|\b(cardpay|pagseguro|pag seguro|stone|cielo|getnet|sumup|infinitepay|cappta|pagueveloz|shpp|zoop|asaas|gerencianet|pagar\.?me|adyen|ebanx|paypal|picpay|safrapay|rede s\.?a)\b/i;

export function ehIntermediario(nome: string | null | undefined): boolean {
  return !!nome && INTERMEDIARIO.test(normalizarTexto(nome));
}
