import test from "node:test";
import assert from "node:assert/strict";
import { cartTotal } from "../src/cart.js";

test("adds up the prices", () => {
  assert.equal(cartTotal([{ price: 1000, qty: 1 }, { price: 500, qty: 1 }]), 1500);
});

test("takes 10% off", () => {
  assert.equal(cartTotal([{ price: 1000, qty: 1 }], 10), 900);
});

test("counts the quantity", () => {
  assert.equal(cartTotal([{ price: 300, qty: 3 }]), 900);
});
