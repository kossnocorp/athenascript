import { expect, it } from "vitest";

const duck = 0;
const tiger = 1;
const bear = 2;
const wolf = 3;
const lion = 4;
const eagle = 5;
const shark = 6;
const whale = 7;
const snake = 8;
const horse = 9;
const zebra = 10;
const panda = 11;
const koala = 12;
const fox = 13;
const owl = 14;
const deer = 15;
const moose = 16;
const otter = 17;
const seal = 18;
const crow = 20;
const hawk = 21;
const lynx = 25;
const mole = 26;
const swan = 27;
const crab = 29;
const frog = 30;
const toad = 31;
const mink = 32;
const goat = 33;
const hare = 36;
const newt = 39;
const dove = 42;
const vole = 44;
const moth = 45;
const wasp = 47;
const slug = 48;
const wren = 49;
const bass = 50;
const finch = 55;
const crane = 56;
const sloth = 60;
const lemur = 63;
const raven = 64;
const gecko = 67;
const bison = 70;
const camel = 72;
const llama = 75;
const squid = 80;
const chimp = 81;
const hyena = 82;
const rhino = 83;
const skunk = 88;
const puma = 90;
const stoat = 91;
const badger = 92;
const walrus = 98;
const salmon = 99;
const parrot = 100;
const toucan = 102;
const jaguar = 111;
const python = 120;
const ferret = 121;
const pelican = 123;
const dolphin = 125;
const penguin = 128;
const gorilla = 144;
const buffalo = 150;
const panther = 169;
const giraffe = 200;
const flamingo = 222;
const elephant = 225;
const antelope = 250;
const kangaroo = 256;
const crocodile = 300;
const armadillo = 333;
const porcupine = 377;
const orangutan = 456;
const wolverine = 500;
const alligator = 544;
const chameleon = 750;
const albatross = 888;
const dragonfly = 999;
const butterfly = 1000;
const hummingbird = 1024;

it("1", () => {
  expect(bear + bear).toBe(lion);
});

it("2", () => {
  expect(eagle + wolf).toBe(snake);
});

it("3", () => {
  expect(zebra + deer).toBe(lynx);
});

it("4", () => {
  expect(whale + snake).toBe(deer);
});

it("5", () => {
  expect(parrot + giraffe).toBe(crocodile);
});

it("6", () => {
  expect(fox + crab).toBe(dove);
});

it("7", () => {
  expect(moth + finch).toBe(parrot);
});

it("8", () => {
  expect(salmon + tiger).toBe(parrot);
});

it("9", () => {
  expect(goat + gecko).toBe(parrot);
});

it("10", () => {
  expect(antelope + chameleon).toBe(butterfly);
});

it("11", () => {
  expect(zebra - eagle).toBe(eagle);
});

it("12", () => {
  expect(parrot - frog).toBe(bison);
});

it("13", () => {
  expect(bass - lynx).toBe(lynx);
});

it("14", () => {
  expect(butterfly - tiger).toBe(dragonfly);
});

it("15", () => {
  expect(llama - bass).toBe(lynx);
});

it("16", () => {
  expect(giraffe - buffalo).toBe(bass);
});

it("17", () => {
  expect(skunk - vole).toBe(vole);
});

it("18", () => {
  expect(wolverine - pelican).toBe(porcupine);
});

it("19", () => {
  expect(dragonfly - jaguar).toBe(albatross);
});

it("20", () => {
  expect(raven - mink).toBe(mink);
});

it("21", () => {
  expect(bear * shark).toBe(koala);
});

it("22", () => {
  expect(wolf * whale).toBe(hawk);
});

it("23", () => {
  expect(lion * lion).toBe(moose);
});

it("24", () => {
  expect(eagle * eagle).toBe(lynx);
});

it("25", () => {
  expect(shark * snake).toBe(slug);
});

it("26", () => {
  expect(horse * horse).toBe(chimp);
});

it("27", () => {
  expect(koala * koala).toBe(gorilla);
});

it("28", () => {
  expect(whale * fox).toBe(badger);
});

it("29", () => {
  expect(panda * panda).toBe(ferret);
});

it("30", () => {
  expect(deer * lion).toBe(sloth);
});

it("31", () => {
  expect(snake * whale).toBe(crane);
});

it("32", () => {
  expect(lynx * lion).toBe(parrot);
});

it("33", () => {
  expect(bass * bear).toBe(parrot);
});

it("34", () => {
  expect(fox * wolf).toBe(newt);
});

it("35", () => {
  expect(otter * shark).toBe(toucan);
});

it("36", () => {
  expect(zebra / bear).toBe(eagle);
});

it("37", () => {
  expect(parrot / lion).toBe(lynx);
});

it("38", () => {
  expect(chimp / horse).toBe(horse);
});

it("39", () => {
  expect(gorilla / koala).toBe(koala);
});

it("40", () => {
  expect(lemur / whale).toBe(horse);
});

it("41", () => {
  expect(camel / snake).toBe(horse);
});

it("42", () => {
  expect(crane / whale).toBe(snake);
});

it("43", () => {
  expect(puma / horse).toBe(zebra);
});

it("44", () => {
  expect(python / zebra).toBe(koala);
});

it("45", () => {
  expect(slug / shark).toBe(horse);
});

it("46", () => {
  expect(zebra % wolf).toBe(tiger);
});

it("47", () => {
  expect(otter % eagle).toBe(bear);
});

it("48", () => {
  expect(parrot % whale).toBe(bear);
});

it("49", () => {
  expect(lynx % lion).toBe(tiger);
});

it("50", () => {
  expect(salmon % zebra).toBe(horse);
});

it("51", () => {
  expect(bass % snake).toBe(bear);
});

it("52", () => {
  expect(goat % shark).toBe(wolf);
});

it("53", () => {
  expect(wasp % horse).toBe(bear);
});

it("54", () => {
  expect(chimp % panda).toBe(lion);
});

it("55", () => {
  expect(raven % whale).toBe(tiger);
});

it("56", () => {
  expect(bear ** wolf).toBe(snake);
});

it("57", () => {
  expect(wolf ** wolf).toBe(swan);
});

it("58", () => {
  expect(lion ** bear).toBe(moose);
});

it("59", () => {
  expect(eagle ** wolf).toBe(dolphin);
});

it("60", () => {
  expect(bear ** zebra).toBe(hummingbird);
});

it("61", () => {
  expect(zebra ** bear).toBe(parrot);
});

it("62", () => {
  expect(shark ** bear).toBe(hare);
});

it("63", () => {
  expect(whale ** bear).toBe(wren);
});

it("64", () => {
  expect(bear ** snake).toBe(kangaroo);
});

it("65", () => {
  expect(wolf ** lion).toBe(hyena);
});

it("66", () => {
  expect((bear + wolf) * lion).toBe(crow);
});

it("67", () => {
  expect((zebra - eagle) * wolf).toBe(deer);
});

it("68", () => {
  expect((snake + bear) / bear).toBe(eagle);
});

it("69", () => {
  expect(parrot / zebra + eagle).toBe(deer);
});

it("70", () => {
  expect(shark * whale - koala).toBe(frog);
});

it("71", () => {
  expect((deer + eagle) / lion).toBe(eagle);
});

it("72", () => {
  expect(horse * horse - tiger).toBe(squid);
});

it("73", () => {
  expect((bass / eagle) * wolf).toBe(frog);
});

it("74", () => {
  expect((whale + snake) * bear).toBe(toad);
});

it("75", () => {
  expect((parrot - bass) / eagle).toBe(zebra);
});

it("76", () => {
  expect(jaguar + flamingo).toBe(armadillo);
});

it("77", () => {
  expect(orangutan + alligator).toBe(butterfly);
});

it("78", () => {
  expect(otter + rhino).toBe(parrot);
});

it("79", () => {
  expect(hare + raven).toBe(parrot);
});

it("80", () => {
  expect(penguin + penguin).toBe(kangaroo);
});

it("81", () => {
  expect(moose * moose).toBe(kangaroo);
});

it("82", () => {
  expect(crow * eagle).toBe(parrot);
});

it("83", () => {
  expect(goat * wolf).toBe(salmon);
});

it("84", () => {
  expect(owl * whale).toBe(walrus);
});

it("85", () => {
  expect(seal * eagle).toBe(puma);
});

it("86", () => {
  expect(giraffe / snake).toBe(lynx);
});

it("87", () => {
  expect(buffalo / shark).toBe(mole);
});

it("88", () => {
  expect(kangaroo / moose).toBe(moose);
});

it("89", () => {
  expect(panther / fox).toBe(fox);
});

it("90", () => {
  expect(elephant / deer).toBe(deer);
});

it("91", () => {
  expect(tiger + tiger).toBe(bear);
});

it("92", () => {
  expect(duck + duck).toBe(duck);
});

it("93", () => {
  expect(tiger * tiger).toBe(tiger);
});

it("94", () => {
  expect(duck * parrot).toBe(duck);
});

it("95", () => {
  expect(butterfly / butterfly).toBe(tiger);
});

it("96", () => {
  expect(wolf + wolf).toBe(shark);
});

it("97", () => {
  expect(crocodile / wolf).toBe(parrot);
});

it("98", () => {
  expect(armadillo / wolf).toBe(jaguar);
});

it("99", () => {
  expect(hummingbird / snake).toBe(penguin);
});

it("100", () => {
  expect(butterfly / lion).toBe(antelope);
});
