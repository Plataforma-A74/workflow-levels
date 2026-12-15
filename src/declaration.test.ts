import { assert, test } from 'orca/testing'
import { buildInjection, detectLevel, hasContractMarker } from './declaration'

test('detectLevel aceita as formas usadas pelo workflow', () => {
  assert.equal(detectLevel('Nível 1 — execução direta: responda'), 1)
  assert.equal(detectLevel('Nível: 2'), 2)
  assert.equal(detectLevel('declaração de nível = 3'), 3)
  assert.equal(detectLevel('**Nível 2 (Spec Kit)**'), 2)
  assert.equal(detectLevel('Nível de execução 2'), 2)
})

test('detectLevel rejeita nível inexistente, plural e ausência', () => {
  assert.equal(detectLevel('Nível 4'), null)
  assert.equal(detectLevel('Níveis 1/2/3'), null)
  assert.equal(detectLevel('sem declaração nenhuma'), null)
  assert.equal(detectLevel('nível 0'), null)
})

test('detectLevel prefere a primeira declaração válida quando há ruído', () => {
  assert.equal(detectLevel('Nível 4 no texto e Nível 2 na conclusão'), 2)
})

test('hasContractMarker reconhece o marcador em qualquer posição', () => {
  assert.equal(hasContractMarker('texto\n<!-- workflow-levels:v1 -->\nmais'), true)
  assert.equal(hasContractMarker('texto sem marcador'), false)
})

test('buildInjection anexa enquadramento, sugestão e contrato com marcador', () => {
  const injection = buildInjection('<!-- workflow-levels:v1 -->\n# Contrato\n', 2)
  assert.match(injection, /Workflow de níveis — contrato aplicável/)
  assert.match(injection, /Nível sugerido para começar: 2/)
  assert.match(injection, /<!-- workflow-levels:v1 -->/)
  assert.match(injection, /# Contrato/)
})
