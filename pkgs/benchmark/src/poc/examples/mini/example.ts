import { expect, it } from "vitest";

const bear = 2;
const wolf = 3;
const lion = 4;
const eagle = 5;
const snake = 8;
const zebra = 10;
const deer = 15;
const mole = 26;

it("1", () => {
  expect(bear + bear).toBe(lion);
});

it("2", () => {
  expect(eagle + wolf).toBe(snake);
});

it("3", () => {
  expect(zebra + deer).toBe(mole);
});
