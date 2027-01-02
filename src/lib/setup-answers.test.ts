import { describe, expect, it } from 'vitest';
import { ANSWER_KEYS, answerProblem, isHttpsOrigin } from './setup-answers';
import type { AnswerKey } from './setup-types';

const GOOD: Record<AnswerKey, unknown> = {
  name: 'Casa Prueba',
  project: 'casa-prueba',
  address: 'https://casa-prueba.example',
  worker: 'casa-prueba',
  repository: 'someone/casa.prueba',
  skuPrefix: 'CP1',
  orderPrefix: '',
  phone: '593990000000',
  city: 'Cuenca, Ecuador',
  demo: false,
};

describe('answerProblem', () => {
  it('asks for every answer and takes good ones', () => {
    expect(ANSWER_KEYS.toSorted()).toEqual(Object.keys(GOOD).toSorted());
    for (const key of ANSWER_KEYS) {
      expect(answerProblem(key, GOOD[key])).toBeUndefined();
    }
  });

  it.each([
    ['name', ''],
    ['name', ' Casa'],
    ['name', 'Casa\nPrueba'],
    ['name', 'Casa {city}'],
    ['project', 'Casa'],
    ['project', '-casa'],
    ['project', 'casa prueba'],
    ['address', 'http://casa.example'],
    ['address', 'https://casa.example/'],
    ['address', 'casa.example'],
    ['worker', 'casa_prueba'],
    ['worker', 'a'.repeat(64)],
    ['repository', 'casa'],
    ['repository', 'someone/..'],
    ['repository', 'https://github.com/someone/casa'],
    ['skuPrefix', ''],
    ['skuPrefix', 'C-P'],
    ['skuPrefix', 'ABCDEFG'],
    ['orderPrefix', 'eje'],
    ['phone', '0990000000'],
    ['phone', '+593990000000'],
    ['city', ''],
    ['demo', 'yes'],
  ] as const)('refuses %s = %o', (key, value) => {
    expect(answerProblem(key, value)).toEqual(expect.any(String));
  });

  it('says which answer is missing or not a text', () => {
    expect(answerProblem('name', undefined)).toBe('Missing.');
    expect(answerProblem('phone', 593990000000)).toBe('Write it as a text.');
  });
});

describe('isHttpsOrigin', () => {
  it.each([
    ['https://casa.example', true],
    ['https://casa.example:8443', true],
    ['https://casa.example/a', false],
    ['HTTPS://casa.example', false],
    ['', false],
  ])('%o: %o', (address, expected) => {
    expect(isHttpsOrigin(address)).toBe(expected);
  });
});
