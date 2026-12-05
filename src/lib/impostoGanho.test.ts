import { test } from "node:test";
import assert from "node:assert/strict";
import { impostoDoGanho, taxaDoGanho } from "./types";

test("cada recebimento usa a própria taxa, senão a padrão; sem imposto é zero", () => {
  assert.equal(taxaDoGanho({ taxaImposto: 0.04 }, 0.06), 0.04);
  assert.equal(taxaDoGanho({}, 0.06), 0.06);
  assert.equal(taxaDoGanho({ semImposto: true, taxaImposto: 0.04 }, 0.06), 0);
  assert.equal(taxaDoGanho({ taxaImposto: 0.9 }, 0.06), 0.06); // inválida cai na padrão
  assert.equal(impostoDoGanho({ valor: 5000, taxaImposto: 0.04 }, undefined, 0.06), 200);
});
